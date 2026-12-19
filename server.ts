import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface OtpRecord {
  hash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const otpStore = new Map<string, OtpRecord>();
const OTP_SECRET = process.env.OTP_HMAC_SECRET || crypto.randomBytes(32).toString('hex');
const adminAttemptsMap = new Map<string, { count: number; lockUntil: number }>();

const GEONAMES_ID_ZIP_URL = 'https://download.geonames.org/export/dump/ID.zip';
const MAX_ZIP_BYTES = 25 * 1024 * 1024;
const MAX_TXT_BYTES = 120 * 1024 * 1024;
const OWNER_ADMIN_EMAIL = 'alibinsukardi72@gmail.com';

interface WilayahRow {
  id: number;
  nama: string;
  tipe: 'Provinsi' | 'Kota' | 'Kecamatan';
  latitude: number;
  longitude: number;
  induk_id: number | null;
}

interface WilayahCache {
  fetchedAt: number;
  rows: WilayahRow[];
  counts: { provinsi: number; kota: number; kecamatan: number; total: number };
  csvSizeBytes: number;
  csvText: string;
}

let wilayahCache: WilayahCache | null = null;
let wilayahImportInFlight: Promise<WilayahCache> | null = null;

function readFirebaseClientConfig(): { apiKey: string; projectId: string; databaseId: string } {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as Record<string, string>;
      return {
        apiKey: (parsed.apiKey || process.env.VITE_FIREBASE_API_KEY || '').trim(),
        projectId: (parsed.projectId || process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
        databaseId: (parsed.firestoreDatabaseId || '(default)').trim(),
      };
    }
  } catch {
    // Fallback to env vars below
  }
  return {
    apiKey: (process.env.VITE_FIREBASE_API_KEY || '').trim(),
    projectId: (process.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
    databaseId: '(default)',
  };
}

async function verifyAdminBearerToken(req: Request): Promise<{ ok: true; uid: string; email: string } | { ok: false; status: number; message: string }> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, message: 'Login admin diperlukan untuk menjalankan aksi ini.' };
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return { ok: false, status: 401, message: 'Token autentikasi admin tidak ditemukan.' };
  }

  const fbCfg = readFirebaseClientConfig();
  if (!fbCfg.apiKey) {
    return { ok: false, status: 503, message: 'Konfigurasi Firebase Auth server belum lengkap.' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbCfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) {
      return { ok: false, status: 401, message: 'Sesi login admin tidak valid atau sudah kedaluwarsa.' };
    }
    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    if (!user?.localId || !user.email) {
      return { ok: false, status: 401, message: 'Akun admin tidak dikenali.' };
    }
    if (!user.emailVerified) {
      return { ok: false, status: 403, message: 'Email administrator belum terverifikasi.' };
    }
    if (user.email.toLowerCase() === OWNER_ADMIN_EMAIL) {
      return { ok: true, uid: user.localId, email: user.email };
    }

    // Check active admin_users/{uid} via Firestore REST API using caller's verified ID token
    if (fbCfg.projectId) {
      const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/admin_users/${encodeURIComponent(user.localId)}`;
      const docRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (docRes.ok) {
        const docJson = (await docRes.json()) as {
          fields?: { status?: { stringValue?: string } };
        };
        if (docJson.fields?.status?.stringValue === 'active') {
          return { ok: true, uid: user.localId, email: user.email };
        }
      }
    }

    return { ok: false, status: 403, message: 'Akses Ditolak - Hanya Admin.' };
  } catch {
    return { ok: false, status: 500, message: 'Gagal memverifikasi otorisasi admin.' };
  }
}

function extractEntryFromZip(zipBuf: Buffer, targetFileName: string): Buffer {
  // Locate End of Central Directory record (0x06054b50) scanning backwards
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuf.length - 65558);
  for (let i = zipBuf.length - 22; i >= minOffset; i -= 1) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Format file ZIP GeoNames tidak valid (EOCD tidak ditemukan).');
  }

  const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i += 1) {
    if (ptr + 46 > zipBuf.length || zipBuf.readUInt32LE(ptr) !== 0x02014b50) break;
    const method = zipBuf.readUInt16LE(ptr + 10);
    const compressedSize = zipBuf.readUInt32LE(ptr + 20);
    const uncompressedSize = zipBuf.readUInt32LE(ptr + 24);
    const nameLen = zipBuf.readUInt16LE(ptr + 28);
    const extraLen = zipBuf.readUInt16LE(ptr + 30);
    const commentLen = zipBuf.readUInt16LE(ptr + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(ptr + 42);
    const fileName = zipBuf.toString('utf8', ptr + 46, ptr + 46 + nameLen);

    if (fileName === targetFileName) {
      if (compressedSize > MAX_ZIP_BYTES || uncompressedSize > MAX_TXT_BYTES) {
        throw new Error('Ukuran file hasil ekstrak melebihi batas keamanan server.');
      }
      if (localHeaderOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
        throw new Error('Header lokal ZIP untuk ID.txt rusak.');
      }
      const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > zipBuf.length) {
        throw new Error('Data ID.txt di dalam ZIP terpotong.');
      }
      const slice = zipBuf.subarray(dataStart, dataEnd);
      if (method === 0) return Buffer.from(slice);
      if (method === 8) {
        return zlib.inflateRawSync(slice, { maxOutputLength: MAX_TXT_BYTES });
      }
      throw new Error(`Metode kompresi ZIP tidak didukung (${method}).`);
    }

    ptr += 46 + nameLen + extraLen + commentLen;
  }

  throw new Error(`File ${targetFileName} tidak ditemukan di dalam arsip ID.zip.`);
}

function escapeCsvCell(val: string | number | null): string {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function fetchAndParseWilayah(): Promise<WilayahCache> {
  if (wilayahCache && Date.now() - wilayahCache.fetchedAt < 30 * 60 * 1000) {
    return wilayahCache;
  }
  if (wilayahImportInFlight) return wilayahImportInFlight;

  wilayahImportInFlight = (async () => {
    const res = await fetch(GEONAMES_ID_ZIP_URL, {
      headers: { 'User-Agent': 'JIVLAY-Admin-Wilayah-Importer/1.0' },
    });
    if (!res.ok) {
      throw new Error(`Gagal mengunduh ID.zip dari GeoNames (HTTP ${res.status}).`);
    }
    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength > MAX_ZIP_BYTES) {
      throw new Error('Ukuran arsip ID.zip melebihi batas 25 MB.');
    }

    const txtBuf = extractEntryFromZip(Buffer.from(arrayBuf), 'ID.txt');
    const text = txtBuf.toString('utf8');
    const lines = text.split('\n');

    interface RawEntry {
      id: number;
      nama: string;
      latitude: number;
      longitude: number;
      code: 'ADM1' | 'ADM2' | 'ADM3';
      adm1: string;
      adm2: string;
    }

    const rawAdm1: RawEntry[] = [];
    const rawAdm2: RawEntry[] = [];
    const rawAdm3: RawEntry[] = [];
    const adm1Map = new Map<string, number>();
    const adm2Map = new Map<string, number>();

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line) continue;
      // Quick pre-filter before splitting all columns
      if (!line.includes('\tADM1\t') && !line.includes('\tADM2\t') && !line.includes('\tADM3\t')) {
        continue;
      }
      const cols = line.split('\t');
      if (cols.length < 13) continue;
      const code = cols[7];
      if (code !== 'ADM1' && code !== 'ADM2' && code !== 'ADM3') continue;

      const id = Number(cols[0]);
      const nama = (cols[1] || '').trim();
      const latitude = Number(cols[4]);
      const longitude = Number(cols[5]);
      const adm1 = (cols[10] || '').trim();
      const adm2 = (cols[11] || '').trim();
      if (!Number.isInteger(id) || id <= 0 || !nama || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        continue;
      }

      const entry: RawEntry = { id, nama, latitude, longitude, code, adm1, adm2 };
      if (code === 'ADM1') {
        rawAdm1.push(entry);
        if (adm1) adm1Map.set(adm1, id);
      } else if (code === 'ADM2') {
        rawAdm2.push(entry);
        if (adm1 && adm2) adm2Map.set(`${adm1}.${adm2}`, id);
      } else {
        rawAdm3.push(entry);
      }
    }

    const rows: WilayahRow[] = [];
    for (const r of rawAdm1) {
      rows.push({
        id: r.id,
        nama: r.nama,
        tipe: 'Provinsi',
        latitude: Number(r.latitude.toFixed(6)),
        longitude: Number(r.longitude.toFixed(6)),
        induk_id: null,
      });
    }
    for (const r of rawAdm2) {
      rows.push({
        id: r.id,
        nama: r.nama,
        tipe: 'Kota',
        latitude: Number(r.latitude.toFixed(6)),
        longitude: Number(r.longitude.toFixed(6)),
        induk_id: r.adm1 ? (adm1Map.get(r.adm1) ?? null) : null,
      });
    }
    for (const r of rawAdm3) {
      const parentId =
        (r.adm1 && r.adm2 ? adm2Map.get(`${r.adm1}.${r.adm2}`) : undefined) ??
        (r.adm1 ? adm1Map.get(r.adm1) : undefined) ??
        null;
      rows.push({
        id: r.id,
        nama: r.nama,
        tipe: 'Kecamatan',
        latitude: Number(r.latitude.toFixed(6)),
        longitude: Number(r.longitude.toFixed(6)),
        induk_id: parentId,
      });
    }

    const csvLines = ['id,nama,tipe,latitude,longitude,induk_id'];
    for (const row of rows) {
      csvLines.push(
        [
          row.id,
          escapeCsvCell(row.nama),
          row.tipe,
          row.latitude,
          row.longitude,
          row.induk_id ?? '',
        ].join(',')
      );
    }
    const csvText = csvLines.join('\n');

    const result: WilayahCache = {
      fetchedAt: Date.now(),
      rows,
      counts: {
        provinsi: rawAdm1.length,
        kota: rawAdm2.length,
        kecamatan: rawAdm3.length,
        total: rows.length,
      },
      csvSizeBytes: Buffer.byteLength(csvText, 'utf8'),
      csvText,
    };
    wilayahCache = result;
    return result;
  })();

  try {
    return await wilayahImportInFlight;
  } finally {
    wilayahImportInFlight = null;
  }
}

function safeComparePasscode(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function verifyTotp(secretBase32: string, code: string): boolean {
  const cleanCode = code.replace(/\D/g, '');
  if (cleanCode.length !== 6) return false;

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleanSecret = secretBase32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = '';
  for (const ch of cleanSecret) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) return false;
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  const key = Buffer.from(bytes);
  const nowStep = Math.floor(Date.now() / 1000 / 30);

  for (const delta of [-1, 0, 1]) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(nowStep + delta));
    const hmac = crypto.createHmac('sha1', key).update(counter).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binCode =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    const otp = String(binCode % 1_000_000).padStart(6, '0');
    if (otp === cleanCode) return true;
  }
  return false;
}

function normalizeIndonesianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) return null;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

function hashOtp(phone: string, code: string): string {
  return crypto.createHmac('sha256', OTP_SECRET).update(`${phone}:${code}`).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const adminPasscodeConfigured = Boolean(
      (process.env.ADMIN_SECURITY_PASSCODE || process.env.ADMIN_GATE_PASSCODE || '').trim()
    );
    res.json({
      ok: true,
      service: 'jivlay',
      fonnteConfigured: Boolean(process.env.FONNTE_TOKEN?.trim()),
      adminPasscodeConfigured,
    });
  });

  // Wilayah Indonesia (ADM1, ADM2, ADM3 only) proxy endpoints for Firebase Firestore import
  app.get('/api/admin/wilayah/status', (_req: Request, res: Response) => {
    return res.json({
      ok: true,
      target: 'firebase',
      collection: 'wilayah',
      cached: wilayahCache
        ? {
            counts: wilayahCache.counts,
            csvSizeMb: Number((wilayahCache.csvSizeBytes / (1024 * 1024)).toFixed(2)),
          }
        : null,
    });
  });

  app.get('/api/admin/wilayah/data', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ ok: false, message: authCheck.message });
    }

    try {
      const parsed = await fetchAndParseWilayah();
      return res.json({
        ok: true,
        counts: parsed.counts,
        rows: parsed.rows,
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        message: err instanceof Error ? err.message : 'Gagal mengunduh dan memproses data wilayah Indonesia.',
      });
    }
  });

  app.get('/api/admin/wilayah/export-csv', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({ ok: false, message: authCheck.message });
    }
    try {
      const parsed = await fetchAndParseWilayah();
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="wilayah_indonesia_simple.csv"');
      return res.send(parsed.csvText);
    } catch (err) {
      return res.status(500).json({
        ok: false,
        message: err instanceof Error ? err.message : 'Gagal membuat CSV wilayah.',
      });
    }
  });

  // Server-side admin passcode & optional TOTP verification gate for /admin
  app.post('/api/admin/verify-gate', (req: Request, res: Response) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const rec = adminAttemptsMap.get(key) ?? { count: 0, lockUntil: 0 };

    if (rec.lockUntil > now) {
      const waitSec = Math.ceil((rec.lockUntil - now) / 1000);
      return res.status(429).json({
        ok: false,
        message: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitSec} detik.`,
        lockUntil: rec.lockUntil,
      });
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim() : '';
    const totpSecret = typeof req.body?.totpSecret === 'string' ? req.body.totpSecret.trim() : '';

    const expectedPasscode = (process.env.ADMIN_SECURITY_PASSCODE || process.env.ADMIN_GATE_PASSCODE || '').trim();
    if (!expectedPasscode) {
      return res.status(503).json({
        ok: false,
        needsCloudFunctionOrSecret: true,
        message: 'ADMIN_SECURITY_PASSCODE belum dikonfigurasi di server Cloud Run / Cloud Functions.',
      });
    }

    if (!passcode || !safeComparePasscode(passcode, expectedPasscode)) {
      const nextCount = rec.count + 1;
      const locked = nextCount >= 5 ? now + 15 * 60 * 1000 : 0;
      adminAttemptsMap.set(key, { count: nextCount >= 5 ? 0 : nextCount, lockUntil: locked });
      return res.status(401).json({
        ok: false,
        attemptsRemaining: Math.max(0, 5 - nextCount),
        message: 'Security Passcode administrator tidak cocok.',
      });
    }

    if (totpSecret && !verifyTotp(totpSecret, otpCode)) {
      return res.status(401).json({
        ok: false,
        message: 'Kode Authenticator / OTP 6 digit tidak valid.',
      });
    }

    adminAttemptsMap.delete(key);
    return res.json({ ok: true, verifiedAt: new Date().toISOString() });
  });

  // WhatsApp OTP via Fonnte (never Firebase SMS)
  app.post('/api/otp/send', async (req: Request, res: Response) => {
    try {
      const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
      const normalized = normalizeIndonesianPhone(rawPhone);
      if (!normalized) {
        return res.status(400).json({ ok: false, message: 'Nomor WhatsApp tidak valid (contoh: 081234567890).' });
      }

      const now = Date.now();
      const existing = otpStore.get(normalized);
      if (existing && now - existing.lastSentAt < 45_000) {
        const waitSec = Math.ceil((45_000 - (now - existing.lastSentAt)) / 1000);
        return res.status(429).json({
          ok: false,
          message: `Tunggu ${waitSec} detik sebelum meminta kode OTP WhatsApp baru.`,
        });
      }

      const code = String(crypto.randomInt(100000, 1000000));
      otpStore.set(normalized, {
        hash: hashOtp(normalized, code),
        expiresAt: now + 5 * 60 * 1000,
        lastSentAt: now,
        attempts: 0,
      });

      const fonnteToken = process.env.FONNTE_TOKEN?.trim() || '';
      if (!fonnteToken) {
        return res.json({
          ok: true,
          provider: 'fonnte',
          sandbox: true,
          phone: normalized,
          message:
            'FONNTE_TOKEN belum diisi di Secrets server. Gunakan kode uji sandbox di layar untuk melanjutkan.',
          ...(IS_PROD ? {} : { sandboxCode: code }),
        });
      }

      const form = new URLSearchParams();
      form.set('target', normalized);
      form.set(
        'message',
        `Kode OTP JIVLAY Anda: *${code}*\nBerlaku selama 5 menit. Jangan bagikan kode ini kepada siapa pun.`
      );

      const fonnteRes = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: fonnteToken,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });

      const fonnteBody = (await fonnteRes.json().catch(() => ({}))) as {
        status?: boolean;
        reason?: string;
      };

      if (!fonnteRes.ok || fonnteBody.status === false) {
        return res.status(502).json({
          ok: false,
          provider: 'fonnte',
          message: fonnteBody.reason || 'Gagal mengirim OTP WhatsApp melalui gateway Fonnte.',
        });
      }

      return res.json({
        ok: true,
        provider: 'fonnte',
        sandbox: false,
        phone: normalized,
        message: 'Kode OTP WhatsApp berhasil dikirim via Fonnte.',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat memproses OTP WhatsApp.' });
    }
  });

  app.post('/api/otp/verify', (req: Request, res: Response) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.replace(/\D/g, '') : '';
    const normalized = normalizeIndonesianPhone(rawPhone);

    if (!normalized || rawCode.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Masukkan nomor WhatsApp dan 6 digit kode OTP.' });
    }

    const record = otpStore.get(normalized);
    if (!record) {
      return res.status(404).json({ ok: false, message: 'Kode OTP belum diminta atau sudah kedaluwarsa.' });
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(normalized);
      return res.status(410).json({ ok: false, message: 'Kode OTP sudah kedaluwarsa. Kirim ulang OTP.' });
    }

    if (record.attempts >= 5) {
      otpStore.delete(normalized);
      return res.status(429).json({ ok: false, message: 'Batas percobaan terlampaui. Minta kode OTP baru.' });
    }

    const valid = safeEqualHex(hashOtp(normalized, rawCode), record.hash);
    if (!valid) {
      record.attempts += 1;
      otpStore.set(normalized, record);
      return res.status(401).json({ ok: false, message: 'Kode OTP WhatsApp tidak cocok.' });
    }

    otpStore.delete(normalized);
    return res.json({ ok: true, provider: 'fonnte', phone: normalized, message: 'WhatsApp berhasil diverifikasi via Fonnte.' });
  });

  // Layer-1 Automated AI Moderation Screening matched against 30 Jivlo Community Guidelines
  app.post('/api/moderation/analyze', (req: Request, res: Response) => {
    const allowedCategories = new Set([
      'dangerous_content',
      'harassment',
      'fraud',
      'privacy_violation',
      'prohibited_sexual_content',
      'violence',
      'copyright_infringement',
      'other_violation',
    ]);
    const allowedTargets = new Set(['post', 'video', 'user', 'product', 'comment', 'general']);

    const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim() : 'other_violation';
    const category = allowedCategories.has(rawCategory) ? rawCategory : 'other_violation';
    const rawTarget = typeof req.body?.targetType === 'string' ? req.body.targetType.trim() : 'general';
    const targetType = allowedTargets.has(rawTarget) ? rawTarget : 'general';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 2000) : '';

    if (description.length < 6) {
      return res.status(400).json({
        ok: false,
        message: 'Deskripsi laporan minimal 6 karakter untuk dianalisis sistem moderasi.',
      });
    }

    const lower = description.toLowerCase();
    const categoryGuidelineMap: Record<string, { nums: number[]; baseRisk: 'low' | 'medium' | 'high' | 'critical'; baseScore: number }> = {
      dangerous_content: { nums: [2, 3, 9, 10], baseRisk: 'critical', baseScore: 93 },
      violence: { nums: [1, 3, 4], baseRisk: 'critical', baseScore: 94 },
      harassment: { nums: [1, 5, 6], baseRisk: 'high', baseScore: 87 },
      fraud: { nums: [8, 12, 23, 24], baseRisk: 'high', baseScore: 90 },
      privacy_violation: { nums: [13, 14, 15], baseRisk: 'high', baseScore: 89 },
      prohibited_sexual_content: { nums: [2, 7], baseRisk: 'critical', baseScore: 95 },
      copyright_infringement: { nums: [16, 17], baseRisk: 'medium', baseScore: 84 },
      other_violation: { nums: [18, 25, 29, 30], baseRisk: 'medium', baseScore: 78 },
    };

    const spec = categoryGuidelineMap[category];
    let riskLevel = spec.baseRisk;
    let confidencePct = spec.baseScore;
    const matched = new Set<number>(spec.nums);

    const criticalSignals = ['bunuh', 'ancam', 'senjata', 'anak', 'eksploitasi', 'bom', 'bunuh diri', 'darah', 'minor', 'kill', 'weapon', 'csam'];
    const fraudSignals = ['otp', 'transfer', 'phishing', 'slot', 'judi', 'scam', 'penipuan', 'link palsu', 'pinjam', 'rekening'];
    const privacySignals = ['ktp', 'alamat', 'nik', 'doxxing', 'nomor pribadi', 'sebar foto', 'rekam diam'];

    if (criticalSignals.some((w) => lower.includes(w))) {
      riskLevel = 'critical';
      confidencePct = Math.min(99, confidencePct + 5);
      matched.add(2);
      matched.add(3);
    }
    if (fraudSignals.some((w) => lower.includes(w))) {
      matched.add(12);
      matched.add(23);
      if (riskLevel === 'medium') riskLevel = 'high';
      confidencePct = Math.min(97, confidencePct + 4);
    }
    if (privacySignals.some((w) => lower.includes(w))) {
      matched.add(13);
      matched.add(14);
      if (riskLevel === 'low' || riskLevel === 'medium') riskLevel = 'high';
    }
    if (targetType === 'product') {
      matched.add(23);
      matched.add(24);
    } else if (targetType === 'video') {
      matched.add(21);
      matched.add(22);
    }

    const matchedGuidelineNumbers = Array.from(matched).sort((a, b) => a - b).slice(0, 4);
    const summaryMap: Record<string, string> = {
      critical: `Prioritas Tinggi: Indikasi pelanggaran serius terkait keselamatan/kekerasan/eksploitasi (Pasal ${matchedGuidelineNumbers.join(', ')}). Eskalasi langsung ke antrean Moderator Senior.`,
      high: `Risiko Tinggi: Terdeteksi kecocokan kuat dengan pelanggaran keamanan, privasi, atau penipuan (Pasal ${matchedGuidelineNumbers.join(', ')}). Diteruskan ke peninjauan Moderator Manusia.`,
      medium: `Risiko Sedang: Memerlukan verifikasi konteks oleh Moderator Manusia berdasarkan Pasal ${matchedGuidelineNumbers.join(', ')}.`,
      low: `Risiko Rendah: Catatan dicatat untuk evaluasi kepatuhan standar komunitas (Pasal ${matchedGuidelineNumbers.join(', ')}).`,
    };

    return res.json({
      ok: true,
      riskLevel,
      confidencePct,
      matchedGuidelineNumbers,
      summary: summaryMap[riskLevel],
      engine: 'Jivlo Shield AI v2 (Server Rule & Context Engine)',
      checkedAt: new Date().toISOString(),
    });
  });

  const adminRootDir = path.resolve(process.cwd(), 'jivlay-admin');
  const adminDistDir = path.join(adminRootDir, 'dist');
  const distDir = path.resolve(process.cwd(), 'dist');
  const publicDir = path.resolve(process.cwd(), 'public');

  // Shared static assets (icons, splash, manifest, sw.js) and downloadable admin package
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, { index: false }));
    app.use('/downloads', express.static(publicDir, { index: false }));
    app.get('/jivlay-admin.zip', (_req: Request, res: Response) => {
      const zipPath = path.join(publicDir, 'jivlay-admin.zip');
      if (fs.existsSync(zipPath)) {
        res.sendFile(zipPath);
      } else {
        res.status(404).send('Archive not found.');
      }
    });
  }

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');

    // Area 2: JIVLAY ADMIN exclusively under /admin and /admin/*
    const adminVite = await createViteServer({
      configFile: path.join(adminRootDir, 'vite.config.ts'),
      root: adminRootDir,
      base: '/admin/',
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });

    app.use((req, res, next) => {
      if (req.path === '/admin' || req.path.startsWith('/admin/')) {
        if (req.path === '/admin') {
          req.url = req.url.replace(/^\/admin(?=\?|$)/, '/admin/');
        }
        return adminVite.middlewares(req, res, next);
      }
      return next();
    });

    // Area 1: Main JIVLAY App at / and all consumer/driver routes
    const mainVite = await createViteServer({
      configFile: path.resolve(process.cwd(), 'vite.config.ts'),
      root: process.cwd(),
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });

    app.use((req, res, next) => {
      if (req.path.startsWith('/api/') || req.path === '/admin' || req.path.startsWith('/admin/')) {
        return next();
      }
      return mainVite.middlewares(req, res, next);
    });
  } else {
    // Production Area 2: JIVLAY ADMIN exclusively under /admin and /admin/*
    app.use('/admin', express.static(adminDistDir));
    app.get(['/admin', '/admin/{*splat}'], (_req: Request, res: Response) => {
      const adminIndex = path.join(adminDistDir, 'index.html');
      if (fs.existsSync(adminIndex)) {
        res.sendFile(adminIndex);
      } else {
        res.status(404).send('Build output JIVLAY ADMIN tidak ditemukan.');
      }
    });

    // Production Area 1: Main JIVLAY App at /
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output JIVLAY tidak ditemukan.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JIVLAY server listening on http://0.0.0.0:${PORT} (Main: /, Admin: /admin)`);
  });
}

void startServer();
