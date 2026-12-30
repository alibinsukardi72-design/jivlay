import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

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

interface WhitelistOtpRecord {
  uid: string;
  mode: 'add' | 'update';
  whitelistId: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  hash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  used: boolean;
}

const whitelistOtpStore = new Map<string, WhitelistOtpRecord>();
const whitelistOtpCooldowns = new Map<string, number>();
const lockedAdminUids = new Set<string>();

const GITHUB_WILAYAH_BASE_URL =
  'https://raw.githubusercontent.com/yusufsyaifudin/wilayah-indonesia/master/data/list_of_area';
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

function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '****';
  return `${digits.slice(0, 5)}****${digits.slice(-2)}`;
}

function isSafeFirestoreId(val: string): boolean {
  return /^[a-zA-Z0-9_\-]{1,128}$/.test(val);
}

function normalizeBankText(val: string): string {
  return val.trim().replace(/\s+/g, ' ');
}

function normalizeBankDigits(val: string): string {
  return val.replace(/\D/g, '');
}

function hashWhitelistOtp(challengeId: string, uid: string, code: string): string {
  return crypto
    .createHmac('sha256', OTP_SECRET)
    .update(`whitelist:${challengeId}:${uid}:${code}`)
    .digest('hex');
}

type FsFieldValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { mapValue: { fields: Record<string, FsFieldValue> } };

function toFirestoreValue(val: unknown): FsFieldValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isFinite(val) && Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: Number.isFinite(val) ? val : 0 };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'object' && !Array.isArray(val)) {
    const fields: Record<string, FsFieldValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreFields(obj: Record<string, unknown>): Record<string, FsFieldValue> {
  const fields: Record<string, FsFieldValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return fields;
}

function fromFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return null;
  const v = val as Record<string, unknown>;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('mapValue' in v && v.mapValue && typeof v.mapValue === 'object') {
    const m = (v.mapValue as { fields?: Record<string, unknown> }).fields || {};
    return fromFirestoreFields(m);
  }
  return null;
}

function fromFirestoreFields(fields?: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

function firestoreDocPath(fbCfg: { projectId: string; databaseId: string }, relPath: string): string {
  return `projects/${fbCfg.projectId}/databases/${fbCfg.databaseId}/documents/${relPath}`;
}

async function firestoreGetDoc(
  fbCfg: { projectId: string; databaseId: string },
  idToken: string,
  collectionName: string,
  docId: string
): Promise<{ exists: boolean; data: Record<string, unknown> | null }> {
  const url = `https://firestore.googleapis.com/v1/${firestoreDocPath(fbCfg, `${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`)}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${idToken}` } });
  if (res.status === 404) return { exists: false, data: null };
  if (!res.ok) return { exists: false, data: null };
  const json = (await res.json()) as { fields?: Record<string, unknown> };
  return { exists: true, data: fromFirestoreFields(json.fields) };
}

async function firestoreListCollection(
  fbCfg: { projectId: string; databaseId: string },
  idToken: string,
  collectionName: string
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const url = `https://firestore.googleapis.com/v1/${firestoreDocPath(fbCfg, encodeURIComponent(collectionName))}?pageSize=200`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${idToken}` } });
  if (!res.ok) return [];
  const json = (await res.json()) as { documents?: Array<{ name?: string; fields?: Record<string, unknown> }> };
  return (json.documents || []).map((docObj) => {
    const parts = (docObj.name || '').split('/');
    return {
      id: parts[parts.length - 1] || '',
      data: fromFirestoreFields(docObj.fields),
    };
  });
}

async function firestoreCommitWrites(
  fbCfg: { projectId: string; databaseId: string },
  idToken: string,
  writes: Array<Record<string, unknown>>
): Promise<{ ok: boolean; status: number; error?: string }> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents:commit`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });
  if (!res.ok) {
    const raw = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: raw.slice(0, 240) };
  }
  return { ok: true, status: res.status };
}

function buildAuditLogWrites(
  fbCfg: { projectId: string; databaseId: string },
  entry: {
    action: string;
    actorUid: string;
    actorEmail: string;
    actorRole: string;
    targetCollection: string;
    targetId: string;
    oldValue: Record<string, unknown> | null;
    newValue: Record<string, unknown> | null;
    reason: string;
    extra?: Record<string, unknown>;
  }
): Array<Record<string, unknown>> {
  const logId = `log_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const payload: Record<string, unknown> = {
    action: entry.action.slice(0, 100),
    actorUid: entry.actorUid,
    actorEmail: entry.actorEmail.slice(0, 160),
    actorRole: entry.actorRole.slice(0, 40),
    targetCollection: entry.targetCollection.slice(0, 80),
    targetId: entry.targetId.slice(0, 128),
    oldValue: entry.oldValue,
    newValue: entry.newValue,
    reason: entry.reason.slice(0, 500),
    ...(entry.extra || {}),
  };
  return ['admin_logs', 'audit_logs'].map((col) => ({
    update: {
      name: firestoreDocPath(fbCfg, `${col}/${logId}`),
      fields: toFirestoreFields(payload),
    },
    updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
  }));
}

async function isAdminSecurityLocked(
  fbCfg: { projectId: string; databaseId: string },
  idToken: string,
  uid: string
): Promise<boolean> {
  if (lockedAdminUids.has(uid)) return true;
  if (!fbCfg.projectId) return false;
  const lockDoc = await firestoreGetDoc(fbCfg, idToken, 'admin_security_locks', uid);
  if (lockDoc.exists && lockDoc.data?.locked === true) {
    lockedAdminUids.add(uid);
    return true;
  }
  return false;
}

async function verifyAdminBearerToken(
  req: Request,
  allowedRoles?: string[]
): Promise<
  | { ok: true; uid: string; email: string; role: string; idToken: string }
  | { ok: false; status: number; message: string; locked?: boolean }
> {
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

    if (await isAdminSecurityLocked(fbCfg, idToken, user.localId)) {
      return {
        ok: false,
        status: 403,
        locked: true,
        message: 'Akun dikunci karena percobaan penarikan ke rekening di luar whitelist.',
      };
    }

    if (user.email.toLowerCase() === OWNER_ADMIN_EMAIL) {
      return { ok: true, uid: user.localId, email: user.email, role: 'super_admin', idToken };
    }

    // Check active admin_users/{uid} via Firestore REST API using caller's verified ID token
    if (fbCfg.projectId) {
      const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/admin_users/${encodeURIComponent(user.localId)}`;
      const docRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (docRes.ok) {
        const docJson = (await docRes.json()) as {
          fields?: { status?: { stringValue?: string }; role?: { stringValue?: string } };
        };
        const status = docJson.fields?.status?.stringValue || '';
        const role = docJson.fields?.role?.stringValue || '';
        if (status !== 'active') {
          return { ok: false, status: 403, message: 'Akun dinonaktifkan. Hubungi Super Admin.' };
        }
        if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
          return { ok: false, status: 403, message: 'Akses ditolak: role Anda tidak memiliki izin untuk aksi ini.' };
        }
        return { ok: true, uid: user.localId, email: user.email, role, idToken };
      }
    }

    return { ok: false, status: 403, message: 'Akses Ditolak - Hanya Admin.' };
  } catch {
    return { ok: false, status: 500, message: 'Gagal memverifikasi otorisasi admin.' };
  }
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
    interface GhProv {
      id: string | number;
      name: string;
      latitude: number | string;
      longitude: number | string;
    }
    interface GhReg {
      id: string | number;
      province_id: string | number;
      name: string;
      latitude: number | string;
      longitude: number | string;
    }
    interface GhDist {
      id: string | number;
      regency_id: string | number;
      name: string;
      latitude: number | string;
      longitude: number | string;
    }

    const [provRes, regRes, distRes] = await Promise.all([
      fetch(`${GITHUB_WILAYAH_BASE_URL}/provinces.json`),
      fetch(`${GITHUB_WILAYAH_BASE_URL}/regencies.json`),
      fetch(`${GITHUB_WILAYAH_BASE_URL}/districts.json`),
    ]);
    if (!provRes.ok) throw new Error(`Gagal memuat provinces.json (HTTP ${provRes.status}).`);
    if (!regRes.ok) throw new Error(`Gagal memuat regencies.json (HTTP ${regRes.status}).`);
    if (!distRes.ok) throw new Error(`Gagal memuat districts.json (HTTP ${distRes.status}).`);

    const [provinces, regencies, districts] = (await Promise.all([
      provRes.json(),
      regRes.json(),
      distRes.json(),
    ])) as [GhProv[], GhReg[], GhDist[]];

    const rows: WilayahRow[] = [];
    let provCount = 0;
    let kotaCount = 0;
    let kecCount = 0;

    for (const p of provinces) {
      const id = Number(p.id);
      const nama = String(p.name || '').trim().slice(0, 200);
      const latitude = Number(p.latitude);
      const longitude = Number(p.longitude);
      if (!Number.isInteger(id) || id <= 0 || !nama || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      rows.push({
        id,
        nama,
        tipe: 'Provinsi',
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        induk_id: null,
      });
      provCount += 1;
    }
    for (const r of regencies) {
      const id = Number(r.id);
      const induk = Number(r.province_id);
      const nama = String(r.name || '').trim().slice(0, 200);
      const latitude = Number(r.latitude);
      const longitude = Number(r.longitude);
      if (!Number.isInteger(id) || id <= 0 || !nama || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      rows.push({
        id,
        nama,
        tipe: 'Kota',
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        induk_id: Number.isInteger(induk) && induk > 0 ? induk : null,
      });
      kotaCount += 1;
    }
    for (const d of districts) {
      const id = Number(d.id);
      const induk = Number(d.regency_id);
      const nama = String(d.name || '').trim().slice(0, 200);
      const latitude = Number(d.latitude);
      const longitude = Number(d.longitude);
      if (!Number.isInteger(id) || id <= 0 || !nama || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      rows.push({
        id,
        nama,
        tipe: 'Kecamatan',
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        induk_id: Number.isInteger(induk) && induk > 0 ? induk : null,
      });
      kecCount += 1;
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
        provinsi: provCount,
        kota: kotaCount,
        kecamatan: kecCount,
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
  if (digits.length < 9 || digits.length > 16) return null;
  let normalized = digits;
  if (digits.startsWith('620')) normalized = `62${digits.slice(3)}`;
  else if (digits.startsWith('0')) normalized = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) normalized = `62${digits}`;
  if (normalized.length < 10 || normalized.length > 15) return null;
  return normalized;
}

function sanitizeFonnteError(raw: string, secret: string): string {
  let clean = raw.replace(/\s+/g, ' ').trim();
  if (secret) {
    clean = clean.split(secret).join('[redacted]');
  }
  return clean.slice(0, 300);
}

function hashOtp(phone: string, code: string): string {
  return crypto.createHmac('sha256', OTP_SECRET).update(`${phone}:${code}`).digest('hex');
}

function signOtpChallenge(payload: {
  phone: string;
  hash: string;
  expiresAt: number;
  lastSentAt: number;
}): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', OTP_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyOtpChallenge(
  token: string
): { phone: string; hash: string; expiresAt: number; lastSentAt: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', OTP_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      phone?: unknown;
      hash?: unknown;
      expiresAt?: unknown;
      lastSentAt?: unknown;
    };
    if (
      typeof parsed.phone === 'string' &&
      typeof parsed.hash === 'string' &&
      typeof parsed.expiresAt === 'number'
    ) {
      return {
        phone: parsed.phone,
        hash: parsed.hash,
        expiresAt: parsed.expiresAt,
        lastSentAt: typeof parsed.lastSentAt === 'number' ? parsed.lastSentAt : 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const VALID_DRIVER_SERVICE_CLASSES = new Set([
  'motor',
  'mobil_l',
  'mobil_xl',
  'pickup_bak',
  'pickup_box',
  'mobil_van',
  'engkel',
  'van_besar',
]);

const SERVICE_CLASS_LABELS: Record<string, string> = {
  motor: 'Motor',
  mobil_l: 'Mobil L',
  mobil_xl: 'Mobil XL',
  pickup_bak: 'Pickup Bak',
  pickup_box: 'Pickup Box',
  mobil_van: 'Mobil Van',
  engkel: 'Engkel',
  van_besar: 'Van Besar',
};

interface ParsedImageDataUrl {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string;
}

function parseSafeImageDataUrl(raw: unknown): ParsedImageDataUrl | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(trimmed);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType: ParsedImageDataUrl['mimeType'] =
    rawMime === 'image/jpg' ? 'image/jpeg' : (rawMime as ParsedImageDataUrl['mimeType']);
  const base64Data = match[2].replace(/\s+/g, '');
  // Cap each uploaded photo at ~4MB decoded
  if (base64Data.length < 100 || base64Data.length > 5_600_000) return null;
  return { mimeType, data: base64Data };
}

function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isValidIndonesianPlate(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  return /^[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{0,3}$/.test(cleaned) && normalizePlate(cleaned).length >= 3;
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
    const authCheck = await verifyAdminBearerToken(req, ['super_admin', 'security_admin', 'operational_admin']);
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
    const authCheck = await verifyAdminBearerToken(req, ['super_admin', 'security_admin', 'operational_admin']);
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
  const handleSendOtp = async (req: Request, res: Response) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
    const normalized = normalizeIndonesianPhone(rawPhone);
    if (!normalized) {
      return res.status(400).json({
        ok: false,
        provider: 'fonnte',
        message: 'Nomor WhatsApp tidak valid (contoh: +62 81234567890 atau 6281234567890).',
      });
    }

    const fonnteToken = process.env.FONNTE_TOKEN?.trim() || '';
    if (!fonnteToken) {
      return res.status(503).json({
        ok: false,
        provider: 'fonnte',
        message: 'FONNTE_TOKEN belum terbaca di Environment Variables server. Pastikan variabel FONNTE_TOKEN tersedia di server lalu coba lagi.',
      });
    }

    const now = Date.now();
    const cooldownMs = 60_000;
    const existing = otpStore.get(normalized);
    if (existing && now - existing.lastSentAt < cooldownMs) {
      const waitSec = Math.ceil((cooldownMs - (now - existing.lastSentAt)) / 1000);
      return res.status(429).json({
        ok: false,
        provider: 'fonnte',
        retryAfterSec: waitSec,
        message: `Tunggu ${waitSec} detik sebelum mengirim ulang kode OTP WhatsApp.`,
      });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashOtp(normalized, code);
    const expiresAt = now + 5 * 60 * 1000;
    otpStore.set(normalized, {
      hash: codeHash,
      expiresAt,
      lastSentAt: now,
      attempts: 0,
    });

    try {
      const form = new URLSearchParams();
      form.set('target', normalized);
      form.set('countryCode', '62');
      form.set(
        'message',
        `Kode OTP JIVLAY Anda: ${code}. Jangan berikan kode ini kepada siapa pun, termasuk pihak JIVLAY.`
      );

      const fonnteRes = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: fonnteToken,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: AbortSignal.timeout(15_000),
      });

      const rawText = await fonnteRes.text();
      let fonnteBody: {
        status?: boolean | string;
        reason?: unknown;
        detail?: unknown;
        error?: unknown;
        message?: unknown;
      } = {};
      try {
        const parsed = JSON.parse(rawText);
        if (parsed && typeof parsed === 'object') {
          fonnteBody = parsed as typeof fonnteBody;
        }
      } catch {
        // Non-JSON response body from Fonnte; rawText will be surfaced safely below.
      }

      const failedStatus = fonnteBody.status === false || fonnteBody.status === 'false';
      if (!fonnteRes.ok || failedStatus) {
        otpStore.delete(normalized);
        const candidates = [
          fonnteBody.reason,
          fonnteBody.detail,
          fonnteBody.error,
          fonnteBody.message,
        ]
          .map((value) => {
            if (typeof value === 'string') return value;
            if (Array.isArray(value)) return value.join(', ');
            return '';
          })
          .filter(Boolean);
        const extracted =
          candidates.join(' — ') ||
          sanitizeFonnteError(rawText, fonnteToken) ||
          `HTTP ${fonnteRes.status} ${fonnteRes.statusText}`.trim();
        const safeError = sanitizeFonnteError(extracted, fonnteToken);
        const statusCode =
          !fonnteRes.ok && fonnteRes.status >= 400 && fonnteRes.status < 600
            ? fonnteRes.status
            : 502;
        return res.status(statusCode).json({
          ok: false,
          provider: 'fonnte',
          fonnteStatus: fonnteRes.status,
          phone: normalized,
          reason: safeError,
          message: safeError,
        });
      }

      const challengeToken = signOtpChallenge({
        phone: normalized,
        hash: codeHash,
        expiresAt,
        lastSentAt: now,
      });

      return res.json({
        ok: true,
        provider: 'fonnte',
        sandbox: false,
        phone: normalized,
        cooldownSec: 60,
        challengeToken,
        message: 'Kode OTP WhatsApp berhasil dikirim via Fonnte.',
      });
    } catch (err) {
      otpStore.delete(normalized);
      const rawErr = err instanceof Error ? err.message : String(err);
      const safeErr = sanitizeFonnteError(rawErr, fonnteToken) || 'Koneksi ke gateway Fonnte gagal.';
      return res.status(502).json({
        ok: false,
        provider: 'fonnte',
        phone: normalized,
        reason: safeErr,
        message: `Gagal menghubungi Fonnte: ${safeErr}`,
      });
    }
  };

  app.post('/api/otp/send', handleSendOtp);
  app.post('/api/send-otp', handleSendOtp);

  app.post('/api/otp/verify', (req: Request, res: Response) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone : '';
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.replace(/\D/g, '') : '';
    const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken.trim() : '';
    const normalized = normalizeIndonesianPhone(rawPhone);

    if (!normalized || rawCode.length !== 6) {
      return res.status(400).json({ ok: false, message: 'Masukkan nomor WhatsApp dan 6 digit kode OTP.' });
    }

    if (challengeToken) {
      const challenge = verifyOtpChallenge(challengeToken);
      if (!challenge || challenge.phone !== normalized) {
        return res.status(401).json({ ok: false, message: 'Kode OTP tidak valid. Silakan kirim ulang kode.' });
      }
      if (Date.now() > challenge.expiresAt) {
        return res.status(410).json({ ok: false, message: 'Kode OTP sudah kedaluwarsa. Kirim ulang OTP.' });
      }
      if (!safeEqualHex(hashOtp(normalized, rawCode), challenge.hash)) {
        return res.status(401).json({ ok: false, message: 'Kode OTP WhatsApp tidak cocok.' });
      }
      otpStore.delete(normalized);
      return res.json({ ok: true, provider: 'fonnte', phone: normalized, message: 'WhatsApp berhasil diverifikasi via Fonnte.' });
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

  // =========================================================================
  // SUPER ADMIN FINANCIAL SECURITY: WHITELIST REKENING + WHATSAPP OTP + AUTO-LOCK
  // Strictly Super Admin ONLY. OTP is NEVER returned in responses or logged.
  // =========================================================================
  app.get('/api/admin/whitelist/config', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req, ['super_admin']);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({
        ok: false,
        locked: authCheck.locked || false,
        message: authCheck.message,
      });
    }
    const fonnteConfigured = Boolean(process.env.FONNTE_TOKEN?.trim());
    const rawWa = process.env.SUPER_ADMIN_WHATSAPP_NUMBER?.trim() || '';
    const normalizedWa = rawWa ? normalizeIndonesianPhone(rawWa) : null;
    return res.json({
      ok: true,
      fonnteConfigured,
      whatsappConfigured: Boolean(normalizedWa),
      maskedWhatsapp: normalizedWa ? maskPhoneNumber(normalizedWa) : null,
    });
  });

  app.post('/api/admin/whitelist/otp/send', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req, ['super_admin']);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({
        ok: false,
        locked: authCheck.locked || false,
        message: authCheck.message,
      });
    }

    const fonnteToken = process.env.FONNTE_TOKEN?.trim() || '';
    if (!fonnteToken) {
      return res.status(503).json({
        ok: false,
        message: 'FONNTE_TOKEN belum dikonfigurasi di server Secrets. Kode OTP tidak dapat dikirim.',
      });
    }

    const rawSuperAdminWa = process.env.SUPER_ADMIN_WHATSAPP_NUMBER?.trim() || '';
    const superAdminWa = normalizeIndonesianPhone(rawSuperAdminWa);
    if (!superAdminWa) {
      return res.status(503).json({
        ok: false,
        message:
          'SUPER_ADMIN_WHATSAPP_NUMBER belum dikonfigurasi di server Secrets (format 628xxxxxxxxxx). Kode OTP tidak dapat dikirim.',
      });
    }

    const mode = req.body?.mode === 'update' ? 'update' : req.body?.mode === 'add' ? 'add' : null;
    const whitelistId = typeof req.body?.whitelistId === 'string' ? req.body.whitelistId.trim() : '';
    const bankName = typeof req.body?.bankName === 'string' ? normalizeBankText(req.body.bankName) : '';
    const accountNumber =
      typeof req.body?.accountNumber === 'string' ? normalizeBankDigits(req.body.accountNumber) : '';
    const accountHolder =
      typeof req.body?.accountHolder === 'string' ? normalizeBankText(req.body.accountHolder) : '';

    if (!mode) {
      return res.status(400).json({ ok: false, message: 'Mode operasi whitelist tidak valid.' });
    }
    if (mode === 'update' && !isSafeFirestoreId(whitelistId)) {
      return res.status(400).json({ ok: false, message: 'ID rekening whitelist yang akan diganti tidak valid.' });
    }
    if (bankName.length < 2 || bankName.length > 80) {
      return res.status(400).json({ ok: false, message: 'Nama bank harus 2-80 karakter.' });
    }
    if (!/^[0-9]{4,40}$/.test(accountNumber)) {
      return res.status(400).json({ ok: false, message: 'Nomor rekening harus berupa angka (4-40 digit).' });
    }
    if (accountHolder.length < 2 || accountHolder.length > 100) {
      return res.status(400).json({ ok: false, message: 'Nama pemilik rekening harus 2-100 karakter.' });
    }

    const now = Date.now();
    const cooldownMs = 60_000;
    const lastSent = whitelistOtpCooldowns.get(authCheck.uid) || 0;
    if (now - lastSent < cooldownMs) {
      const waitSec = Math.ceil((cooldownMs - (now - lastSent)) / 1000);
      return res.status(429).json({
        ok: false,
        retryAfterSec: waitSec,
        message: `Tunggu ${waitSec} detik sebelum meminta kode OTP WhatsApp baru.`,
      });
    }

    const challengeId = `wlotp_${crypto.randomBytes(16).toString('hex')}`;
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashWhitelistOtp(challengeId, authCheck.uid, code);
    const expiresAt = now + 5 * 60 * 1000;

    whitelistOtpStore.set(challengeId, {
      uid: authCheck.uid,
      mode,
      whitelistId: mode === 'update' ? whitelistId : '',
      bankName,
      accountNumber,
      accountHolder,
      hash: codeHash,
      expiresAt,
      lastSentAt: now,
      attempts: 0,
      used: false,
    });
    whitelistOtpCooldowns.set(authCheck.uid, now);

    // Opportunistic cleanup of expired challenges
    for (const [k, v] of whitelistOtpStore.entries()) {
      if (v.used || now > v.expiresAt) whitelistOtpStore.delete(k);
    }

    const actionLabel = mode === 'add' ? 'PENAMBAHAN' : 'PERUBAHAN';
    const maskedAcct =
      accountNumber.length > 6
        ? `${accountNumber.slice(0, 3)}****${accountNumber.slice(-3)}`
        : '****';

    try {
      const form = new URLSearchParams();
      form.set('target', superAdminWa);
      form.set('countryCode', '62');
      form.set(
        'message',
        `[KEAMANAN JIVLAY] Kode OTP ${actionLabel} Rekening Whitelist (${bankName} ${maskedAcct} a.n. ${accountHolder}): ${code}. Berlaku 5 menit, sekali pakai. JANGAN bagikan kode ini kepada siapa pun.`
      );

      const fonnteRes = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: fonnteToken,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: AbortSignal.timeout(15_000),
      });
      const rawText = await fonnteRes.text();
      let failedStatus = !fonnteRes.ok;
      let errDetail = '';
      try {
        const parsed = JSON.parse(rawText) as { status?: boolean | string; reason?: unknown; message?: unknown };
        if (parsed.status === false || parsed.status === 'false') failedStatus = true;
        if (typeof parsed.reason === 'string') errDetail = parsed.reason;
        else if (typeof parsed.message === 'string') errDetail = parsed.message;
      } catch {
        // Non-JSON response
      }

      if (failedStatus) {
        whitelistOtpStore.delete(challengeId);
        whitelistOtpCooldowns.delete(authCheck.uid);
        const safeErr = sanitizeFonnteError(errDetail || `HTTP ${fonnteRes.status}`, fonnteToken);
        return res.status(502).json({
          ok: false,
          message: `Gagal mengirim OTP ke WhatsApp Super Admin: ${safeErr}`,
        });
      }

      // SECURITY: NEVER include OTP code in HTTP response or server logs!
      return res.json({
        ok: true,
        challengeId,
        maskedWhatsapp: maskPhoneNumber(superAdminWa),
        expiresInSec: 300,
        cooldownSec: 60,
        message: `Kode OTP telah dikirim ke WhatsApp Super Admin (${maskPhoneNumber(superAdminWa)}).`,
      });
    } catch (err) {
      whitelistOtpStore.delete(challengeId);
      whitelistOtpCooldowns.delete(authCheck.uid);
      const rawErr = err instanceof Error ? err.message : String(err);
      const safeErr = sanitizeFonnteError(rawErr, fonnteToken);
      return res.status(502).json({
        ok: false,
        message: `Gagal menghubungi gateway WhatsApp Fonnte: ${safeErr}`,
      });
    }
  });

  app.post('/api/admin/whitelist/commit', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req, ['super_admin']);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({
        ok: false,
        locked: authCheck.locked || false,
        message: authCheck.message,
      });
    }

    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const rawOtp = typeof req.body?.otpCode === 'string' ? req.body.otpCode.replace(/\D/g, '') : '';
    const mode = req.body?.mode === 'update' ? 'update' : req.body?.mode === 'add' ? 'add' : null;
    const whitelistId = typeof req.body?.whitelistId === 'string' ? req.body.whitelistId.trim() : '';
    const bankName = typeof req.body?.bankName === 'string' ? normalizeBankText(req.body.bankName) : '';
    const accountNumber =
      typeof req.body?.accountNumber === 'string' ? normalizeBankDigits(req.body.accountNumber) : '';
    const accountHolder =
      typeof req.body?.accountHolder === 'string' ? normalizeBankText(req.body.accountHolder) : '';
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';

    if (!challengeId || rawOtp.length !== 6 || !mode) {
      return res.status(400).json({ ok: false, message: 'Data verifikasi OTP 6 digit tidak lengkap.' });
    }

    const record = whitelistOtpStore.get(challengeId);
    if (!record || record.used) {
      return res.status(404).json({
        ok: false,
        message: 'Sesi OTP tidak ditemukan atau sudah pernah digunakan. Minta kode OTP baru.',
      });
    }
    if (record.uid !== authCheck.uid) {
      return res.status(403).json({ ok: false, message: 'Sesi OTP tidak cocok dengan akun Anda.' });
    }
    if (Date.now() > record.expiresAt) {
      whitelistOtpStore.delete(challengeId);
      return res.status(410).json({ ok: false, message: 'Kode OTP sudah kedaluwarsa. Minta kode OTP baru.' });
    }
    if (record.attempts >= 5) {
      whitelistOtpStore.delete(challengeId);
      return res.status(429).json({
        ok: false,
        message: 'Batas percobaan OTP terlampaui. Minta kode OTP baru.',
      });
    }

    // Bind OTP strictly to the exact account details requested during OTP send
    const targetMatches =
      record.mode === mode &&
      (mode === 'add' || record.whitelistId === whitelistId) &&
      record.bankName.toLowerCase() === bankName.toLowerCase() &&
      record.accountNumber === accountNumber &&
      record.accountHolder.toLowerCase() === accountHolder.toLowerCase();
    if (!targetMatches) {
      return res.status(400).json({
        ok: false,
        message: 'Detail rekening berubah setelah OTP diminta. Silakan kirim OTP baru untuk rekening ini.',
      });
    }

    const validOtp = safeEqualHex(hashWhitelistOtp(challengeId, authCheck.uid, rawOtp), record.hash);
    if (!validOtp) {
      record.attempts += 1;
      if (record.attempts >= 5) {
        whitelistOtpStore.delete(challengeId);
        return res.status(429).json({
          ok: false,
          message: 'Kode OTP salah terlalu banyak kali. Sesi OTP dibatalkan.',
        });
      }
      whitelistOtpStore.set(challengeId, record);
      return res.status(401).json({
        ok: false,
        attemptsRemaining: 5 - record.attempts,
        message: 'Kode OTP WhatsApp tidak valid.',
      });
    }

    // Strict single-use: invalidate immediately BEFORE committing to Firestore
    record.used = true;
    whitelistOtpStore.delete(challengeId);

    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi project Firestore belum lengkap.' });
    }

    const targetId =
      mode === 'update'
        ? whitelistId
        : `wl_${bankName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) || 'bank'}_${accountNumber.slice(-8)}_${crypto.randomBytes(4).toString('hex')}`;

    if (!isSafeFirestoreId(targetId)) {
      return res.status(400).json({ ok: false, message: 'ID dokumen whitelist tidak valid.' });
    }

    let oldValue: Record<string, unknown> | null = null;
    if (mode === 'update') {
      const existingDoc = await firestoreGetDoc(fbCfg, authCheck.idToken, 'withdrawal_whitelist', targetId);
      if (!existingDoc.exists || !existingDoc.data) {
        return res.status(404).json({ ok: false, message: 'Rekening whitelist yang akan diganti tidak ditemukan.' });
      }
      oldValue = {
        bankName: existingDoc.data.bankName ?? null,
        accountNumber: existingDoc.data.accountNumber ?? null,
        accountHolder: existingDoc.data.accountHolder ?? null,
        active: existingDoc.data.active ?? true,
      };
    }

    const otpApprovalId = `otp_${crypto.randomBytes(12).toString('hex')}`;
    const docFields: Record<string, unknown> = {
      id: targetId,
      bankName,
      accountNumber,
      accountHolder,
      active: true,
      otpVerified: true,
      otpApprovalId,
      updatedBy: authCheck.uid,
      updatedByEmail: authCheck.email,
      ...(mode === 'add'
        ? { addedBy: authCheck.uid, addedByEmail: authCheck.email }
        : {}),
    };

    const transforms: Array<Record<string, string>> = [
      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
      { fieldPath: 'otpVerifiedAt', setToServerValue: 'REQUEST_TIME' },
    ];
    if (mode === 'add') {
      transforms.push({ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' });
    }

    const newValue = { bankName, accountNumber, accountHolder, active: true };
    const auditWrites = buildAuditLogWrites(fbCfg, {
      action: mode === 'add' ? 'WHITELIST_ADDED' : 'WHITELIST_UPDATED',
      actorUid: authCheck.uid,
      actorEmail: authCheck.email,
      actorRole: authCheck.role,
      targetCollection: 'withdrawal_whitelist',
      targetId,
      oldValue,
      newValue,
      reason:
        reason ||
        (mode === 'add'
          ? `Tambah rekening whitelist ${bankName} ${accountNumber} (OTP WhatsApp terverifikasi)`
          : `Ganti rekening whitelist menjadi ${bankName} ${accountNumber} (OTP WhatsApp terverifikasi)`),
    });

    const commitRes = await firestoreCommitWrites(fbCfg, authCheck.idToken, [
      {
        update: {
          name: firestoreDocPath(fbCfg, `withdrawal_whitelist/${targetId}`),
          fields: toFirestoreFields(docFields),
        },
        updateTransforms: transforms,
      },
      ...auditWrites,
    ]);

    if (!commitRes.ok) {
      return res.status(commitRes.status || 500).json({
        ok: false,
        message: 'Gagal menyimpan rekening whitelist ke Firestore. Pastikan aturan keamanan sudah aktif.',
      });
    }

    return res.json({
      ok: true,
      whitelistId: targetId,
      action: mode === 'add' ? 'WHITELIST_ADDED' : 'WHITELIST_UPDATED',
      message:
        mode === 'add'
          ? 'Rekening berhasil ditambahkan ke whitelist dengan verifikasi OTP WhatsApp.'
          : 'Rekening whitelist berhasil diperbarui dengan verifikasi OTP WhatsApp.',
    });
  });

  app.post('/api/admin/whitelist/delete', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req, ['super_admin']);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({
        ok: false,
        locked: authCheck.locked || false,
        message: authCheck.message,
      });
    }

    const whitelistId = typeof req.body?.whitelistId === 'string' ? req.body.whitelistId.trim() : '';
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';

    if (!isSafeFirestoreId(whitelistId)) {
      return res.status(400).json({ ok: false, message: 'ID rekening whitelist tidak valid.' });
    }
    if (reason.length < 3) {
      return res.status(400).json({ ok: false, message: 'Alasan penghapusan rekening wajib diisi (min. 3 karakter).' });
    }

    const fbCfg = readFirebaseClientConfig();
    const existingDoc = await firestoreGetDoc(fbCfg, authCheck.idToken, 'withdrawal_whitelist', whitelistId);
    if (!existingDoc.exists || !existingDoc.data) {
      return res.status(404).json({ ok: false, message: 'Rekening whitelist tidak ditemukan.' });
    }

    const oldValue = {
      bankName: existingDoc.data.bankName ?? null,
      accountNumber: existingDoc.data.accountNumber ?? null,
      accountHolder: existingDoc.data.accountHolder ?? null,
      active: existingDoc.data.active ?? true,
    };

    const auditWrites = buildAuditLogWrites(fbCfg, {
      action: 'WHITELIST_DELETED',
      actorUid: authCheck.uid,
      actorEmail: authCheck.email,
      actorRole: authCheck.role,
      targetCollection: 'withdrawal_whitelist',
      targetId: whitelistId,
      oldValue,
      newValue: null,
      reason,
    });

    const commitRes = await firestoreCommitWrites(fbCfg, authCheck.idToken, [
      {
        delete: firestoreDocPath(fbCfg, `withdrawal_whitelist/${whitelistId}`),
      },
      ...auditWrites,
    ]);

    if (!commitRes.ok) {
      return res.status(commitRes.status || 500).json({
        ok: false,
        message: 'Gagal menghapus rekening whitelist dari Firestore.',
      });
    }

    return res.json({
      ok: true,
      whitelistId,
      message: 'Rekening whitelist berhasil dihapus dan tercatat permanen di Audit Log.',
    });
  });

  app.post('/api/admin/withdrawal/verify-and-log', async (req: Request, res: Response) => {
    const authCheck = await verifyAdminBearerToken(req, ['super_admin']);
    if (!authCheck.ok) {
      return res.status(authCheck.status).json({
        ok: false,
        locked: authCheck.locked || false,
        message: authCheck.message,
      });
    }

    const bankName = typeof req.body?.bankName === 'string' ? normalizeBankText(req.body.bankName) : '';
    const accountNumber =
      typeof req.body?.accountNumber === 'string' ? normalizeBankDigits(req.body.accountNumber) : '';
    const accountHolder =
      typeof req.body?.accountHolder === 'string' ? normalizeBankText(req.body.accountHolder) : '';
    const amount = Number(req.body?.amount ?? 0);

    if (!bankName || !accountNumber || !accountHolder) {
      return res.status(400).json({
        ok: false,
        message: 'Nama Bank, Nomor Rekening, dan Nama Pemilik Rekening wajib diisi.',
      });
    }

    const fbCfg = readFirebaseClientConfig();
    const entries = await firestoreListCollection(fbCfg, authCheck.idToken, 'withdrawal_whitelist');

    const matched = entries.find((item) => {
      if (item.data.active !== true) return false;
      const itemBank = normalizeBankText(String(item.data.bankName || '')).toLowerCase();
      const itemNum = normalizeBankDigits(String(item.data.accountNumber || ''));
      const itemHolder = normalizeBankText(String(item.data.accountHolder || '')).toLowerCase();
      return (
        itemBank === bankName.toLowerCase() &&
        itemNum === accountNumber &&
        itemHolder === accountHolder.toLowerCase()
      );
    });

    if (matched) {
      return res.json({
        ok: true,
        whitelisted: true,
        whitelistId: matched.id,
        account: {
          bankName: String(matched.data.bankName || bankName),
          accountNumber: String(matched.data.accountNumber || accountNumber),
          accountHolder: String(matched.data.accountHolder || accountHolder),
        },
      });
    }

    // =========================================================================
    // OUT-OF-WHITELIST WITHDRAWAL ATTEMPT:
    // 1. DO NOT deduct balance.
    // 2. Write permanent immutable audit log (cannot be deleted even by Super Admin).
    // 3. Immediately lock attempting account & terminate session.
    // =========================================================================
    const lockReason = `Percobaan penarikan ke rekening di luar whitelist (${bankName} · ${accountNumber} a.n. ${accountHolder})`;

    // Write immutable audit logs FIRST (while isActiveAdmin() is still true in Firestore Rules)
    const auditWrites = buildAuditLogWrites(fbCfg, {
      action: 'UNAUTHORIZED_WITHDRAWAL_ATTEMPT',
      actorUid: authCheck.uid,
      actorEmail: authCheck.email,
      actorRole: authCheck.role,
      targetCollection: 'platform_wallets',
      targetId: 'main',
      oldValue: null,
      newValue: {
        attemptedBankName: bankName.slice(0, 80),
        attemptedAccountNumber: accountNumber.slice(0, 40),
        attemptedAccountHolder: accountHolder.slice(0, 100),
        attemptedAmount: Number.isFinite(amount) ? amount : 0,
        status: 'BLOCKED_AND_ACCOUNT_LOCKED',
      },
      reason: lockReason,
      extra: {
        attemptedBankName: bankName.slice(0, 80),
        attemptedAccountNumber: accountNumber.slice(0, 40),
        attemptedAccountHolder: accountHolder.slice(0, 100),
        attemptedAmount: Number.isFinite(amount) ? amount : 0,
        permanentSecurityEvent: true,
      },
    });
    await firestoreCommitWrites(fbCfg, authCheck.idToken, auditWrites);

    // Lock account in server memory immediately AND persist lockout document in Firestore
    lockedAdminUids.add(authCheck.uid);
    const lockWrites: Array<Record<string, unknown>> = [
      {
        update: {
          name: firestoreDocPath(fbCfg, `admin_security_locks/${authCheck.uid}`),
          fields: toFirestoreFields({
            uid: authCheck.uid,
            email: authCheck.email,
            role: authCheck.role,
            locked: true,
            reason: lockReason.slice(0, 500),
            attemptedBankName: bankName.slice(0, 80),
            attemptedAccountNumber: accountNumber.slice(0, 40),
            attemptedAccountHolder: accountHolder.slice(0, 100),
            attemptedAmount: Number.isFinite(amount) ? amount : 0,
          }),
        },
        updateTransforms: [
          { fieldPath: 'lockedAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
    ];

    if (authCheck.email.toLowerCase() !== OWNER_ADMIN_EMAIL) {
      lockWrites.push({
        update: {
          name: firestoreDocPath(fbCfg, `admin_users/${authCheck.uid}`),
          fields: toFirestoreFields({
            status: 'blocked',
            role: 'revoked',
            blockedReason: lockReason.slice(0, 500),
            blockedBy: 'SYSTEM_SECURITY_GUARD',
            blockedByEmail: 'system-security@jivlay',
          }),
        },
        updateMask: { fieldPaths: ['status', 'role', 'blockedReason', 'blockedBy', 'blockedByEmail'] },
        updateTransforms: [
          { fieldPath: 'blockedAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      });
    }

    await firestoreCommitWrites(fbCfg, authCheck.idToken, lockWrites);

    return res.status(403).json({
      ok: false,
      whitelisted: false,
      locked: true,
      message:
        'TRANSAKSI DITOLAK: Rekening tujuan tidak ada di whitelist. Saldo tidak berkurang, akun Anda dikunci otomatis, sesi diputus, dan percobaan ini telah dicatat permanen di Audit Log.',
    });
  });

  // Layer-1 Automated AI Moderation Screening matched against 30 JIVLAY Community Guidelines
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
      engine: 'JIVLAY Shield AI v2 (Server Rule & Context Engine)',
      checkedAt: new Date().toISOString(),
    });
  });

  // --- Video Actions API (Owner/Admin DELETE, Owner/Admin Edit Caption, Report Video) ---
  const VIDEO_REPORT_REASONS = new Set([
    'Spam',
    'Kekerasan',
    'Konten seksual',
    'Ujaran kebencian',
    'Penipuan',
    'Pelanggaran hak cipta',
    'Lainnya',
  ]);

  async function verifyFirebaseUserBearer(req: Request): Promise<
    | { ok: true; uid: string; email: string; emailVerified: boolean; idToken: string; isAdmin: boolean }
    | { ok: false; status: number; message: string }
  > {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk melakukan tindakan ini.' };
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      return { ok: false, status: 401, message: 'Token autentikasi tidak ditemukan.' };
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
        return { ok: false, status: 401, message: 'Sesi login tidak valid atau sudah kedaluwarsa.' };
      }
      const lookupData = (await lookupRes.json()) as {
        users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
      };
      const user = lookupData.users?.[0];
      if (!user?.localId) {
        return { ok: false, status: 401, message: 'Akun pengguna tidak dikenali.' };
      }
      const email = user.email || '';
      const emailVerified = Boolean(user.emailVerified);
      let isAdmin = emailVerified && email.toLowerCase() === OWNER_ADMIN_EMAIL;
      if (!isAdmin && fbCfg.projectId) {
        try {
          const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/admin_users/${encodeURIComponent(user.localId)}`;
          const adminRes = await fetch(adminDocUrl, {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (adminRes.ok) {
            const adminJson = (await adminRes.json()) as {
              fields?: { status?: { stringValue?: string } };
            };
            isAdmin = adminJson.fields?.status?.stringValue === 'active';
          }
        } catch {
          // Non-admin fallback
        }
      }
      return { ok: true, uid: user.localId, email, emailVerified, idToken, isAdmin };
    } catch {
      return { ok: false, status: 500, message: 'Gagal memverifikasi sesi pengguna.' };
    }
  }

  async function tryDeleteSupabaseVideoObject(rawUrl: string): Promise<boolean> {
    const supabaseUrl = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!supabaseUrl || !serviceRoleKey || !rawUrl || !rawUrl.startsWith('http')) {
      return false;
    }
    try {
      const parsed = new URL(rawUrl);
      const supaOrigin = new URL(supabaseUrl).origin;
      if (parsed.origin !== supaOrigin) return false;
      const match = /^\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/.exec(
        parsed.pathname
      );
      if (!match) return false;
      const bucket = decodeURIComponent(match[1]);
      const objectPath = match[2];
      const delRes = await fetch(
        `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            apikey: serviceRoleKey,
          },
          signal: AbortSignal.timeout(10_000),
        }
      );
      return delRes.ok;
    } catch {
      return false;
    }
  }

  async function tryDeleteFirebaseStorageObject(rawUrl: string, idToken: string): Promise<boolean> {
    if (!rawUrl || !rawUrl.startsWith('http')) return false;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.hostname !== 'firebasestorage.googleapis.com') return false;
      const match = /^\/v0\/b\/([^/]+)\/o\/(.+)$/.exec(parsed.pathname);
      if (!match) return false;
      const bucket = match[1];
      const encodedPath = match[2];
      const delRes = await fetch(
        `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
          signal: AbortSignal.timeout(10_000),
        }
      );
      return delRes.ok;
    } catch {
      return false;
    }
  }

  // DELETE /api/videos/:videoId — strictly owner or admin only
  app.delete('/api/videos/:videoId', async (req: Request, res: Response) => {
    const videoId = String(req.params.videoId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId)) {
      return res.status(400).json({ ok: false, message: 'ID video tidak valid.' });
    }
    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/videos/${encodeURIComponent(videoId)}`;

    try {
      const getRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${authUser.idToken}` },
      });
      if (getRes.status === 404) {
        return res.json({
          ok: true,
          deleted: true,
          videoId,
          storageDeleted: false,
          source: 'not_found',
          message: 'Video terhapus',
        });
      }
      if (!getRes.ok) {
        return res.status(getRes.status).json({
          ok: false,
          message: 'Gagal memeriksa kepemilikan video di database.',
        });
      }
      const docJson = (await getRes.json()) as {
        fields?: {
          creatorId?: { stringValue?: string };
          localVideoUrl?: { stringValue?: string };
          videoUrl?: { stringValue?: string };
          video_url?: { stringValue?: string };
          storageUrl?: { stringValue?: string };
          thumbnailUrl?: { stringValue?: string };
        };
      };
      const creatorId = docJson.fields?.creatorId?.stringValue || '';
      if (creatorId !== authUser.uid && !authUser.isAdmin) {
        return res.status(403).json({
          ok: false,
          message: 'Hanya pemilik video atau admin yang boleh menghapus video ini.',
        });
      }

      // Delete media file(s) from storage first (Supabase Storage or Firebase Storage)
      const mediaUrls = Array.from(
        new Set(
          [
            docJson.fields?.storageUrl?.stringValue,
            docJson.fields?.videoUrl?.stringValue,
            docJson.fields?.video_url?.stringValue,
            docJson.fields?.localVideoUrl?.stringValue,
            docJson.fields?.thumbnailUrl?.stringValue,
          ].filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        )
      );
      let storageDeleted = false;
      for (const url of mediaUrls) {
        const supaOk = await tryDeleteSupabaseVideoObject(url);
        const fbOk = supaOk ? false : await tryDeleteFirebaseStorageObject(url, authUser.idToken);
        if (supaOk || fbOk) storageDeleted = true;
      }

      // Delete Firestore video document
      const delRes = await fetch(docUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authUser.idToken}` },
      });
      if (!delRes.ok) {
        return res.status(delRes.status).json({
          ok: false,
          message: 'Gagal menghapus video dari database.',
        });
      }

      // Best-effort cleanup of linked postingan docs referencing this videoId
      let linkedPostsDeleted = 0;
      try {
        const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents:runQuery`;
        const qRes = await fetch(queryUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authUser.idToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'postingan' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'videoId' },
                  op: 'EQUAL',
                  value: { stringValue: videoId },
                },
              },
              limit: 20,
            },
          }),
        });
        if (qRes.ok) {
          const rows = (await qRes.json()) as Array<{ document?: { name?: string } }>;
          for (const row of rows) {
            const docName = row.document?.name;
            if (!docName) continue;
            const pDel = await fetch(`https://firestore.googleapis.com/v1/${docName}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${authUser.idToken}` },
            });
            if (pDel.ok) linkedPostsDeleted += 1;
          }
        }
      } catch {
        // Non-blocking cleanup
      }

      return res.json({
        ok: true,
        deleted: true,
        videoId,
        storageDeleted,
        linkedPostsDeleted,
        message: 'Video terhapus',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat menghapus video.' });
    }
  });

  // PATCH /api/videos/:videoId — edit video caption (strictly owner or admin only)
  app.patch('/api/videos/:videoId', async (req: Request, res: Response) => {
    const videoId = String(req.params.videoId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId)) {
      return res.status(400).json({ ok: false, message: 'ID video tidak valid.' });
    }
    const rawCaption = typeof req.body?.caption === 'string' ? req.body.caption.trim() : null;
    if (rawCaption === null) {
      return res.status(400).json({ ok: false, message: 'Caption video wajib diisi.' });
    }
    const caption = rawCaption.slice(0, 500);
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 120)
        : undefined;

    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/videos/${encodeURIComponent(videoId)}`;

    try {
      const getRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${authUser.idToken}` },
      });
      if (getRes.status === 404) {
        return res.json({ ok: true, videoId, caption, title, source: 'local_only' });
      }
      if (!getRes.ok) {
        return res.status(getRes.status).json({
          ok: false,
          message: 'Gagal memeriksa kepemilikan video di database.',
        });
      }
      const docJson = (await getRes.json()) as {
        fields?: { creatorId?: { stringValue?: string } };
      };
      const creatorId = docJson.fields?.creatorId?.stringValue || '';
      if (creatorId !== authUser.uid && !authUser.isAdmin) {
        return res.status(403).json({
          ok: false,
          message: 'Hanya pemilik video atau admin yang boleh mengedit video ini.',
        });
      }

      const maskParams = ['caption', 'updatedAt'];
      const fields: Record<string, unknown> = {
        caption: { stringValue: caption },
        updatedAt: { timestampValue: new Date().toISOString() },
      };
      if (title) {
        maskParams.push('title');
        fields.title = { stringValue: title };
      }
      const queryMask = maskParams.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&');
      const patchRes = await fetch(`${docUrl}?${queryMask}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${authUser.idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields }),
      });
      if (!patchRes.ok) {
        return res.status(patchRes.status).json({
          ok: false,
          message: 'Gagal menyimpan perubahan caption video.',
        });
      }
      return res.json({
        ok: true,
        videoId,
        caption,
        title,
        message: 'Caption video berhasil diperbarui.',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat mengedit video.' });
    }
  });

  // POST /api/videos/:videoId/report — save video report to /video_reports for Admin review
  app.post('/api/videos/:videoId/report', async (req: Request, res: Response) => {
    const videoId = String(req.params.videoId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId)) {
      return res.status(400).json({ ok: false, message: 'ID video tidak valid.' });
    }
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!VIDEO_REPORT_REASONS.has(reason)) {
      return res.status(400).json({
        ok: false,
        message: 'Pilih alasan laporan yang valid.',
      });
    }
    const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 1000) : '';
    const videoTitle = typeof req.body?.videoTitle === 'string' ? req.body.videoTitle.trim().slice(0, 160) : '';
    const creatorId = typeof req.body?.creatorId === 'string' ? req.body.creatorId.trim().slice(0, 128) : '';

    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }
    const reportId = `vr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const reportUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/video_reports/${encodeURIComponent(reportId)}`;

    try {
      const writeRes = await fetch(reportUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${authUser.idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            id: { stringValue: reportId },
            videoId: { stringValue: videoId },
            videoTitle: { stringValue: videoTitle },
            creatorId: { stringValue: creatorId },
            reporterId: { stringValue: authUser.uid },
            reporterEmail: { stringValue: authUser.email.slice(0, 160) },
            reason: { stringValue: reason },
            details: { stringValue: details },
            status: { stringValue: 'pending' },
            createdAt: { timestampValue: new Date().toISOString() },
          },
        }),
      });
      if (!writeRes.ok) {
        return res.status(writeRes.status).json({
          ok: false,
          message: 'Gagal menyimpan laporan video ke server.',
        });
      }
      return res.status(201).json({
        ok: true,
        reportId,
        videoId,
        reason,
        status: 'pending',
        message: 'Laporan berhasil dikirim untuk ditinjau admin.',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat mengirim laporan.' });
    }
  });

  // --- Post Actions API (Owner/Admin DELETE, Owner/Admin Edit Content, Report POST) ---
  const REPORT_TARGET_TYPES = new Set(['post', 'video', 'user', 'comment']);

  async function findPostDoc(
    fbCfg: { projectId: string; databaseId: string },
    postId: string,
    idToken: string
  ): Promise<
    | { ok: true; collection: 'postingan' | 'posts'; docUrl: string; fields: Record<string, { stringValue?: string }> }
    | { ok: false; status: number; notFound?: boolean }
  > {
    for (const col of ['postingan', 'posts'] as const) {
      const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/${col}/${encodeURIComponent(postId)}`;
      const getRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (getRes.ok) {
        const json = (await getRes.json()) as { fields?: Record<string, { stringValue?: string }> };
        return { ok: true, collection: col, docUrl, fields: json.fields || {} };
      }
      if (getRes.status !== 404) {
        return { ok: false, status: getRes.status };
      }
    }
    return { ok: false, status: 404, notFound: true };
  }

  // DELETE /api/posts/:postId — strictly owner or admin only; removes DB doc + Supabase/Firebase media
  app.delete('/api/posts/:postId', async (req: Request, res: Response) => {
    const postId = String(req.params.postId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(postId)) {
      return res.status(400).json({ ok: false, message: 'ID postingan tidak valid.' });
    }
    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }

    try {
      const found = await findPostDoc(fbCfg, postId, authUser.idToken);
      if (!found.ok) {
        if (found.notFound) {
          return res.json({
            ok: true,
            deleted: true,
            postId,
            storageDeleted: false,
            source: 'not_found',
            message: 'Postingan terhapus',
          });
        }
        return res.status(found.status).json({
          ok: false,
          message: 'Gagal memeriksa kepemilikan postingan di database.',
        });
      }

      const authorId = found.fields.authorId?.stringValue || '';
      if (authorId !== authUser.uid && !authUser.isAdmin) {
        return res.status(403).json({
          ok: false,
          message: 'Hanya pemilik postingan atau admin yang boleh menghapus postingan ini.',
        });
      }

      const mediaUrls = new Set<string>();
      for (const key of ['imageUrl', 'videoUrl', 'video_url', 'storageUrl', 'localVideoUrl', 'thumbnailUrl']) {
        const val = found.fields[key]?.stringValue;
        if (typeof val === 'string' && val.trim().length > 0) {
          mediaUrls.add(val.trim());
        }
      }

      // Best-effort cleanup of linked video doc & its storage media if present and owned/admin
      const linkedVideoId = found.fields.videoId?.stringValue?.trim() || '';
      let linkedVideoDeleted = false;
      if (linkedVideoId && /^[a-zA-Z0-9_-]{1,128}$/.test(linkedVideoId)) {
        try {
          const videoUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/videos/${encodeURIComponent(linkedVideoId)}`;
          const vGet = await fetch(videoUrl, {
            headers: { Authorization: `Bearer ${authUser.idToken}` },
          });
          if (vGet.ok) {
            const vJson = (await vGet.json()) as {
              fields?: Record<string, { stringValue?: string }>;
            };
            const vCreator = vJson.fields?.creatorId?.stringValue || '';
            if (vCreator === authUser.uid || authUser.isAdmin) {
              for (const key of ['storageUrl', 'videoUrl', 'video_url', 'localVideoUrl', 'thumbnailUrl']) {
                const val = vJson.fields?.[key]?.stringValue;
                if (typeof val === 'string' && val.trim().length > 0) {
                  mediaUrls.add(val.trim());
                }
              }
              const vDel = await fetch(videoUrl, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${authUser.idToken}` },
              });
              linkedVideoDeleted = vDel.ok;
            }
          }
        } catch {
          // Non-blocking linked video cleanup
        }
      }

      let storageDeleted = false;
      for (const url of mediaUrls) {
        const supaOk = await tryDeleteSupabaseVideoObject(url);
        const fbOk = supaOk ? false : await tryDeleteFirebaseStorageObject(url, authUser.idToken);
        if (supaOk || fbOk) storageDeleted = true;
      }

      const delRes = await fetch(found.docUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authUser.idToken}` },
      });
      if (!delRes.ok) {
        return res.status(delRes.status).json({
          ok: false,
          message: 'Gagal menghapus postingan dari database.',
        });
      }

      return res.json({
        ok: true,
        deleted: true,
        postId,
        storageDeleted,
        linkedVideoDeleted,
        message: 'Postingan terhapus',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat menghapus postingan.' });
    }
  });

  // PATCH /api/posts/:postId — edit post content/caption (strictly owner or admin only)
  app.patch('/api/posts/:postId', async (req: Request, res: Response) => {
    const postId = String(req.params.postId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(postId)) {
      return res.status(400).json({ ok: false, message: 'ID postingan tidak valid.' });
    }
    const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : null;
    if (!rawContent) {
      return res.status(400).json({ ok: false, message: 'Isi postingan tidak boleh kosong.' });
    }
    const content = rawContent.slice(0, 2000);

    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }

    try {
      const found = await findPostDoc(fbCfg, postId, authUser.idToken);
      if (!found.ok) {
        if (found.notFound) {
          return res.json({ ok: true, postId, content, source: 'local_only' });
        }
        return res.status(found.status).json({
          ok: false,
          message: 'Gagal memeriksa kepemilikan postingan di database.',
        });
      }

      const authorId = found.fields.authorId?.stringValue || '';
      if (authorId !== authUser.uid && !authUser.isAdmin) {
        return res.status(403).json({
          ok: false,
          message: 'Hanya pemilik postingan atau admin yang boleh mengedit postingan ini.',
        });
      }

      const queryMask = ['content', 'updatedAt']
        .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
        .join('&');
      const patchRes = await fetch(`${found.docUrl}?${queryMask}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${authUser.idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            content: { stringValue: content },
            updatedAt: { timestampValue: new Date().toISOString() },
          },
        }),
      });
      if (!patchRes.ok) {
        return res.status(patchRes.status).json({
          ok: false,
          message: 'Gagal menyimpan perubahan postingan.',
        });
      }

      return res.json({
        ok: true,
        postId,
        content,
        message: 'Postingan berhasil diperbarui.',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat mengedit postingan.' });
    }
  });

  // POST /api/reports — save post/video/user/comment report to /user_reports for Admin review
  app.post('/api/reports', async (req: Request, res: Response) => {
    const targetType = typeof req.body?.targetType === 'string' ? req.body.targetType.trim().toLowerCase() : 'post';
    if (!REPORT_TARGET_TYPES.has(targetType)) {
      return res.status(400).json({ ok: false, message: 'Jenis target laporan tidak valid.' });
    }
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetId)) {
      return res.status(400).json({ ok: false, message: 'ID konten laporan tidak valid.' });
    }
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!VIDEO_REPORT_REASONS.has(reason)) {
      return res.status(400).json({ ok: false, message: 'Pilih alasan laporan yang valid.' });
    }
    const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 1000) : '';
    const targetTitle = typeof req.body?.targetTitle === 'string' ? req.body.targetTitle.trim().slice(0, 160) : '';
    const targetAuthorId = typeof req.body?.targetAuthorId === 'string' ? req.body.targetAuthorId.trim().slice(0, 128) : '';

    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }

    const reportId = `rp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const reportUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/user_reports/${encodeURIComponent(reportId)}`;

    try {
      const writeRes = await fetch(reportUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${authUser.idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            id: { stringValue: reportId },
            targetType: { stringValue: targetType },
            targetId: { stringValue: targetId },
            targetTitle: { stringValue: targetTitle },
            targetAuthorId: { stringValue: targetAuthorId },
            reporterId: { stringValue: authUser.uid },
            reporterEmail: { stringValue: authUser.email.slice(0, 160) },
            category: { stringValue: reason },
            reason: { stringValue: reason },
            details: { stringValue: details },
            status: { stringValue: 'pending' },
            createdAt: { timestampValue: new Date().toISOString() },
          },
        }),
      });
      if (!writeRes.ok) {
        return res.status(writeRes.status).json({
          ok: false,
          message: 'Gagal menyimpan laporan ke server.',
        });
      }
      return res.status(201).json({
        ok: true,
        reportId,
        targetType,
        targetId,
        reason,
        status: 'pending',
        message: 'Laporan berhasil dikirim untuk ditinjau admin.',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat mengirim laporan.' });
    }
  });

  // --- Comment Actions API (Owner Edit PATCH, Owner/Post-Owner/Admin DELETE) ---
  // PATCH /api/comments/:commentId — strictly comment owner only
  app.patch('/api/comments/:commentId', async (req: Request, res: Response) => {
    const commentId = String(req.params.commentId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(commentId)) {
      return res.status(400).json({ ok: false, message: 'ID komentar tidak valid.' });
    }
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!rawText) {
      return res.status(400).json({ ok: false, message: 'Isi komentar tidak boleh kosong.' });
    }
    const text = rawText.slice(0, 800);

    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/komentar/${encodeURIComponent(commentId)}`;

    try {
      const getRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${authUser.idToken}` },
      });
      if (getRes.status === 404) {
        return res.json({
          ok: true,
          commentId,
          text,
          isEdited: true,
          source: 'local_only',
          message: 'Komentar diperbarui',
        });
      }
      if (!getRes.ok) {
        return res.status(getRes.status).json({
          ok: false,
          message: 'Gagal memeriksa kepemilikan komentar di database.',
        });
      }
      const docJson = (await getRes.json()) as {
        fields?: { authorId?: { stringValue?: string } };
      };
      const authorId = docJson.fields?.authorId?.stringValue || '';
      if (authorId !== authUser.uid) {
        return res.status(403).json({
          ok: false,
          message: 'Hanya pemilik komentar yang boleh mengedit komentar ini.',
        });
      }

      const nowIso = new Date().toISOString();
      const queryMask = ['text', 'isEdited', 'editedAt', 'updatedAt']
        .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
        .join('&');
      const patchRes = await fetch(`${docUrl}?${queryMask}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${authUser.idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fields: {
            text: { stringValue: text },
            isEdited: { booleanValue: true },
            editedAt: { timestampValue: nowIso },
            updatedAt: { timestampValue: nowIso },
          },
        }),
      });
      if (!patchRes.ok) {
        return res.status(patchRes.status).json({
          ok: false,
          message: 'Gagal menyimpan perubahan komentar.',
        });
      }
      return res.json({
        ok: true,
        commentId,
        text,
        isEdited: true,
        editedAt: nowIso,
        message: 'Komentar diperbarui',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat mengedit komentar.' });
    }
  });

  // DELETE /api/comments/:commentId — strictly comment owner, post/video owner, or admin
  app.delete('/api/comments/:commentId', async (req: Request, res: Response) => {
    const commentId = String(req.params.commentId || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(commentId)) {
      return res.status(400).json({ ok: false, message: 'ID komentar tidak valid.' });
    }

    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const fbCfg = readFirebaseClientConfig();
    if (!fbCfg.projectId) {
      return res.status(503).json({ ok: false, message: 'Konfigurasi Firestore server belum lengkap.' });
    }
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/komentar/${encodeURIComponent(commentId)}`;

    try {
      const getRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${authUser.idToken}` },
      });
      if (getRes.status === 404) {
        return res.json({
          ok: true,
          deleted: true,
          commentId,
          deletedReplyIds: [],
          source: 'not_found',
          message: 'Komentar terhapus',
        });
      }
      if (!getRes.ok) {
        return res.status(getRes.status).json({
          ok: false,
          message: 'Gagal memeriksa komentar di database.',
        });
      }
      const docJson = (await getRes.json()) as {
        fields?: {
          authorId?: { stringValue?: string };
          postId?: { stringValue?: string };
        };
      };
      const authorId = docJson.fields?.authorId?.stringValue || '';
      const postId = docJson.fields?.postId?.stringValue || '';

      let allowed = authorId === authUser.uid || authUser.isAdmin;
      if (!allowed && postId && /^[a-zA-Z0-9_-]{1,128}$/.test(postId)) {
        // Allow post owner or video owner to delete comments on their own post/video
        const foundPost = await findPostDoc(fbCfg, postId, authUser.idToken);
        if (foundPost.ok && foundPost.fields.authorId?.stringValue === authUser.uid) {
          allowed = true;
        }
        if (!allowed) {
          const videoUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents/videos/${encodeURIComponent(postId)}`;
          const vGet = await fetch(videoUrl, {
            headers: { Authorization: `Bearer ${authUser.idToken}` },
          });
          if (vGet.ok) {
            const vJson = (await vGet.json()) as { fields?: { creatorId?: { stringValue?: string } } };
            if (vJson.fields?.creatorId?.stringValue === authUser.uid) {
              allowed = true;
            }
          }
        }
      }

      if (!allowed) {
        return res.status(403).json({
          ok: false,
          message: 'Hanya pemilik komentar, pemilik postingan, atau admin yang boleh menghapus komentar ini.',
        });
      }

      // Best-effort cleanup of nested replies under this comment
      const deletedReplyIds: string[] = [];
      try {
        const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fbCfg.projectId)}/databases/${encodeURIComponent(fbCfg.databaseId)}/documents:runQuery`;
        const qRes = await fetch(queryUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authUser.idToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'komentar' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'parentId' },
                  op: 'EQUAL',
                  value: { stringValue: commentId },
                },
              },
              limit: 50,
            },
          }),
        });
        if (qRes.ok) {
          const rows = (await qRes.json()) as Array<{ document?: { name?: string } }>;
          for (const row of rows) {
            const replyName = row.document?.name;
            if (!replyName) continue;
            const rDel = await fetch(`https://firestore.googleapis.com/v1/${replyName}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${authUser.idToken}` },
            });
            if (rDel.ok) {
              const idPart = replyName.split('/').pop();
              if (idPart) deletedReplyIds.push(idPart);
            }
          }
        }
      } catch {
        // Non-blocking reply cleanup
      }

      const delRes = await fetch(docUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authUser.idToken}` },
      });
      if (!delRes.ok) {
        return res.status(delRes.status).json({
          ok: false,
          message: 'Gagal menghapus komentar dari database.',
        });
      }

      return res.json({
        ok: true,
        deleted: true,
        commentId,
        deletedReplyIds,
        message: 'Komentar terhapus',
      });
    } catch {
      return res.status(500).json({ ok: false, message: 'Terjadi kesalahan saat menghapus komentar.' });
    }
  });

  // Stage 1 Automated AI Driver Verification (Fast 5-Minute PM 118 Onboarding)
  // Required immediately: KTP + NIK, Selfie (face match vs KTP), SIM photo, STNK photo,
  // separated vehicleModel & plateNumber, side vehicle photo.
  // SKCK, KK, Emergency Contact, Bank Account, Training & KESP are deferred to Stage 2 (14 days / 3 months KESP).
  // Scoped 15mb JSON parser ONLY on this route so global API limit stays 64kb.
  app.post(
    '/api/driver/verify-ai',
    express.json({ limit: '15mb' }),
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 24) : '';
        const ktpNumber = typeof body.ktpNumber === 'string' ? body.ktpNumber.replace(/\D/g, '') : '';
        const simNumber = typeof body.simNumber === 'string' ? body.simNumber.replace(/\D/g, '') : '';
        const simType = typeof body.simType === 'string' ? body.simType.trim().toUpperCase() : 'C';
        const plateNumber =
          typeof body.plateNumber === 'string' ? body.plateNumber.trim().toUpperCase() : '';
        const stnkPlateRaw =
          typeof body.stnkPlateNumber === 'string' ? body.stnkPlateNumber.trim().toUpperCase() : '';
        const stnkPlateNumber = stnkPlateRaw || plateNumber;
        const vehicleModel =
          typeof body.vehicleModel === 'string' ? body.vehicleModel.trim().slice(0, 100) : '';
        const serviceClass =
          typeof body.serviceClass === 'string' ? body.serviceClass.trim().toLowerCase() : 'motor';

        const ktpPhoto = parseSafeImageDataUrl(body.ktpPhoto);
        const selfiePhoto = parseSafeImageDataUrl(body.selfiePhoto);
        const simPhoto = parseSafeImageDataUrl(body.simPhoto);
        const stnkPhoto = parseSafeImageDataUrl(body.stnkPhoto);
        const vehicleSidePhoto = parseSafeImageDataUrl(body.vehicleSidePhoto);

        const deterministicReasons: string[] = [];

        const ktpNumberValid = /^\d{16}$/.test(ktpNumber);
        if (!ktpNumberValid) {
          deterministicReasons.push('Nomor KTP (NIK) harus tepat 16 digit angka.');
        }

        // simNumber is optional at Stage 1 for fast onboarding; validate only if provided
        const simNumberFormatValid = simNumber.length === 0 || /^\d{10,18}$/.test(simNumber);
        if (!simNumberFormatValid) {
          deterministicReasons.push('Nomor SIM yang diketik tidak valid (harus 10–18 digit angka).');
        }

        const plateFormatValid = isValidIndonesianPlate(plateNumber);
        if (!plateFormatValid) {
          deterministicReasons.push('Nomor Plat belum valid (contoh: B 1234 JVL).');
        }

        const typedPlatesMatch =
          plateFormatValid && normalizePlate(stnkPlateNumber) === normalizePlate(plateNumber);
        if (stnkPlateRaw && !typedPlatesMatch) {
          deterministicReasons.push(
            `Nomor Plat STNK (${stnkPlateRaw}) tidak sama dengan kolom Nomor Plat (${plateNumber}).`
          );
        }

        if (vehicleModel.length < 2) {
          deterministicReasons.push('Kolom Jenis Kendaraan wajib diisi (contoh: Honda PCX).');
        }
        if (!VALID_DRIVER_SERVICE_CLASSES.has(serviceClass)) {
          deterministicReasons.push('Jenis Layanan wajib dipilih salah satu dari daftar.');
        }
        if (!ktpPhoto) deterministicReasons.push('Foto KTP asli wajib diunggah dalam format gambar.');
        if (!selfiePhoto) deterministicReasons.push('Foto Selfie Wajah wajib diambil/diunggah.');
        if (!simPhoto) deterministicReasons.push('Foto SIM asli wajib diunggah.');
        if (!stnkPhoto) deterministicReasons.push('Foto STNK asli wajib diunggah.');
        if (!vehicleSidePhoto) {
          deterministicReasons.push('Foto Kendaraan tampak samping wajib diunggah.');
        }

        // Fail fast if any Stage 1 mandatory field/photo is missing or malformed
        if (
          deterministicReasons.length > 0 ||
          !ktpPhoto ||
          !selfiePhoto ||
          !simPhoto ||
          !stnkPhoto ||
          !vehicleSidePhoto
        ) {
          return res.json({
            ok: true,
            stage: 1,
            approved: false,
            checks: {
              ktpNumberValid,
              ktpPhotoValid: Boolean(ktpPhoto),
              selfieFaceMatch: false,
              simValid: Boolean(simPhoto) && simNumberFormatValid,
              stnkPlateMatch: Boolean(stnkPhoto) && typedPlatesMatch,
              vehicleSidePhotoValid: Boolean(vehicleSidePhoto),
            },
            faceMatchConfidence: 0,
            reasons: deterministicReasons,
            summary:
              'Data Tahap 1 belum lengkap atau format belum sesuai. Perbaiki poin berikut untuk langsung aktif.',
            checkedAt: new Date().toISOString(),
          });
        }

        const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
        if (!geminiKey) {
          return res.status(503).json({
            ok: false,
            message:
              'Layanan verifikasi otomatis sedang belum aktif di server. Hubungi pengelola untuk mengaktifkan kunci layanan AI.',
          });
        }

        const ai = new GoogleGenAI({
          apiKey: geminiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

        const serviceLabel = SERVICE_CLASS_LABELS[serviceClass] || serviceClass;
        const expectedVehicleKind = serviceClass === 'motor' ? 'sepeda motor' : 'mobil / kendaraan roda empat atau lebih';

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah sistem verifikasi cepat Tahap 1 pendaftaran Mitra Driver JIVLAY di Indonesia (sesuai PM 118). Evaluasi 5 foto secara jujur, objektif, namun adil (jangan mempersulit karena resolusi kompresi sedang). JANGAN menolak karena SKCK, KK, atau Rekening Bank tidak ada karena dokumen tersebut menyusul di Tahap 2 (14 hari). Tolak keras HANYA jika foto bukan dokumen asli/jelas, wajah selfie jelas berbeda orang dari KTP, foto SIM bukan SIM, nomor plat di STNK jelas berbeda dari yang diketik, atau foto kendaraan samping bukan foto kendaraan / tidak sesuai jenis kendaraan.',
          input: [
            {
              type: 'text',
              text: `Data Tahap 1 pendaftar:\n- Nomor KTP (NIK): ${ktpNumber} (${ktpNumber.length} digit)\n- Jenis SIM: SIM ${simType}${simNumber ? ` (${simNumber})` : ' (nomor dibaca dari foto)'}\n- Jenis Kendaraan: ${vehicleModel}\n- Nomor Plat: ${plateNumber}\n- Jenis Layanan: ${serviceLabel} (${expectedVehicleKind})`,
            },
            { type: 'text', text: 'GAMBAR 1 — FOTO KTP:' },
            { type: 'image', mime_type: ktpPhoto.mimeType, data: ktpPhoto.data },
            { type: 'text', text: 'GAMBAR 2 — FOTO SELFIE WAJAH (harus cocok dengan wajah pada KTP):' },
            { type: 'image', mime_type: selfiePhoto.mimeType, data: selfiePhoto.data },
            { type: 'text', text: 'GAMBAR 3 — FOTO SIM:' },
            { type: 'image', mime_type: simPhoto.mimeType, data: simPhoto.data },
            { type: 'text', text: 'GAMBAR 4 — FOTO STNK:' },
            { type: 'image', mime_type: stnkPhoto.mimeType, data: stnkPhoto.data },
            { type: 'text', text: `GAMBAR 5 — FOTO KENDARAAN TAMPAK SAMPING (harus berupa ${expectedVehicleKind}):` },
            { type: 'image', mime_type: vehicleSidePhoto.mimeType, data: vehicleSidePhoto.data },
            {
              type: 'text',
              text: 'Periksa: (1) ktpPhotoValid: Gambar 1 adalah foto KTP Indonesia yang sah & terbaca; (2) selfieFaceMatch: Gambar 2 menampilkan wajah manusia nyata yang cocok dengan wajah pada Gambar 1 (KTP); (3) simValid: Gambar 3 adalah foto SIM Indonesia yang valid/sesuai; (4) stnkPlateMatch: Gambar 4 adalah foto STNK dan nomor platnya cocok dengan Nomor Plat yang diketik; (5) vehicleSidePhotoValid: Gambar 5 menampilkan kendaraan tampak samping yang jelas dan sesuai jenis layanan; (6) faceMatchConfidence: skor kecocokan wajah 0–100; (7) reasons: daftar alasan spesifik dalam Bahasa Indonesia jika ada poin bernilai false (kosongkan jika semua true); (8) summary: 1 kalimat ringkasan ramah dalam Bahasa Indonesia.',
            },
          ],
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                ktpPhotoValid: { type: 'boolean' },
                selfieFaceMatch: { type: 'boolean' },
                simValid: { type: 'boolean' },
                stnkPlateMatch: { type: 'boolean' },
                vehicleSidePhotoValid: { type: 'boolean' },
                faceMatchConfidence: { type: 'number' },
                reasons: { type: 'array', items: { type: 'string' } },
                summary: { type: 'string' },
              },
              required: [
                'ktpPhotoValid',
                'selfieFaceMatch',
                'simValid',
                'stnkPlateMatch',
                'vehicleSidePhotoValid',
                'faceMatchConfidence',
                'reasons',
                'summary',
              ],
            },
          },
        });

        const rawText = interaction.output_text?.trim() || '';
        if (!rawText) {
          return res.status(502).json({
            ok: false,
            message: 'Pemeriksaan otomatis belum menghasilkan jawaban. Silakan coba kirim ulang.',
          });
        }

        const aiResult = JSON.parse(rawText) as {
          ktpPhotoValid: boolean;
          selfieFaceMatch: boolean;
          simValid: boolean;
          stnkPlateMatch: boolean;
          vehicleSidePhotoValid: boolean;
          faceMatchConfidence: number;
          reasons: string[];
          summary: string;
        };

        const checks = {
          ktpNumberValid,
          ktpPhotoValid: Boolean(aiResult.ktpPhotoValid),
          selfieFaceMatch: Boolean(aiResult.selfieFaceMatch),
          simValid: simNumberFormatValid && Boolean(aiResult.simValid),
          stnkPlateMatch: typedPlatesMatch && Boolean(aiResult.stnkPlateMatch),
          vehicleSidePhotoValid: Boolean(aiResult.vehicleSidePhotoValid),
        };

        const finalReasons: string[] = [];
        if (Array.isArray(aiResult.reasons)) {
          for (const r of aiResult.reasons) {
            if (typeof r === 'string' && r.trim()) {
              finalReasons.push(r.trim().slice(0, 220));
            }
          }
        }
        if (!checks.ktpPhotoValid && !finalReasons.some((r) => /ktp/i.test(r))) {
          finalReasons.push('Foto KTP tidak terbaca jelas atau bukan dokumen KTP asli.');
        }
        if (!checks.selfieFaceMatch && !finalReasons.some((r) => /selfie|wajah/i.test(r))) {
          finalReasons.push('Wajah pada foto Selfie tidak cocok dengan wajah pada foto KTP.');
        }
        if (!checks.simValid && !finalReasons.some((r) => /sim/i.test(r))) {
          finalReasons.push('Foto SIM tidak cocok atau tidak terbaca jelas.');
        }
        if (!checks.stnkPlateMatch && !finalReasons.some((r) => /stnk|plat/i.test(r))) {
          finalReasons.push('Foto STNK tidak sesuai dengan Nomor Plat yang diketik.');
        }
        if (!checks.vehicleSidePhotoValid && !finalReasons.some((r) => /kendaraan|samping|motor|mobil/i.test(r))) {
          finalReasons.push('Foto kendaraan tampak samping belum jelas atau tidak sesuai jenis layanan.');
        }

        const approved =
          checks.ktpNumberValid &&
          checks.ktpPhotoValid &&
          checks.selfieFaceMatch &&
          checks.simValid &&
          checks.stnkPlateMatch &&
          checks.vehicleSidePhotoValid;

        const checkedAt = new Date().toISOString();
        const faceMatchConfidence = Math.max(
          0,
          Math.min(100, Math.round(Number(aiResult.faceMatchConfidence || 0)))
        );

        const receiptPayload = `S1:${phone}:${ktpNumber.slice(-4)}:${normalizePlate(plateNumber)}:${approved ? 'APPROVED' : 'REJECTED'}:${checkedAt}`;
        const aiReceipt = crypto
          .createHmac('sha256', OTP_SECRET)
          .update(receiptPayload)
          .digest('hex');

        const stage2DeadlineAt = approved
          ? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString()
          : undefined;
        const kespRequired =
          serviceClass === 'mobil_l' || serviceClass === 'mobil_xl' || serviceClass === 'van_besar';
        const kespDeadlineAt =
          approved && kespRequired
            ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString()
            : undefined;

        return res.json({
          ok: true,
          stage: 1,
          approved,
          checks,
          faceMatchConfidence,
          reasons: approved ? [] : finalReasons,
          summary:
            (typeof aiResult.summary === 'string' && aiResult.summary.trim().slice(0, 260)) ||
            (approved
              ? 'Verifikasi Tahap 1 berhasil! Anda langsung bisa Online. Lengkapi Tahap 2 dalam 14 hari.'
              : 'Beberapa dokumen Tahap 1 belum sesuai. Silakan periksa alasan di bawah.'),
          stage2DeadlineAt,
          kespRequired,
          kespDeadlineAt,
          aiReceipt,
          checkedAt,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        console.error('[driver/verify-ai] error:', msg);
        if (/403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
          return res.status(503).json({
            ok: false,
            message: 'Kunci layanan AI belum aktif atau tidak valid. Periksa pengaturan di Settings > Secrets.',
          });
        }
        if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
          return res.status(429).json({
            ok: false,
            message: 'Layanan pemeriksaan otomatis sedang padat. Silakan coba beberapa saat lagi.',
          });
        }
        return res.status(500).json({
          ok: false,
          message: 'Terjadi gangguan saat memeriksa dokumen Tahap 1. Silakan coba kirim ulang.',
        });
      }
    }
  );

  // Stage 2 Automated AI Compliance Verification (Due within 14 days while driving)
  // Required: SKCK photo, KK photo, Emergency Contact (name/relation/phone) + KTP photo,
  // Bank Account (bank/number/holder), Online Training 10 min score >= 80.
  // Optional: KESP photo (passenger cars have 3 months like Lalamove).
  app.post(
    '/api/driver/verify-stage2-ai',
    express.json({ limit: '15mb' }),
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 24) : '';
        const emergencyContactName =
          typeof body.emergencyContactName === 'string'
            ? body.emergencyContactName.trim().slice(0, 80)
            : '';
        const emergencyContactRelation =
          typeof body.emergencyContactRelation === 'string'
            ? body.emergencyContactRelation.trim().slice(0, 40)
            : '';
        const emergencyContactPhone =
          typeof body.emergencyContactPhone === 'string'
            ? body.emergencyContactPhone.replace(/[^0-9+]/g, '').slice(0, 24)
            : '';
        const bankName = typeof body.bankName === 'string' ? body.bankName.trim().slice(0, 60) : '';
        const bankAccountNumber =
          typeof body.bankAccountNumber === 'string'
            ? body.bankAccountNumber.replace(/\D/g, '').slice(0, 32)
            : '';
        const bankAccountHolder =
          typeof body.bankAccountHolder === 'string'
            ? body.bankAccountHolder.trim().slice(0, 80)
            : '';
        const trainingScoreRaw = Number(body.trainingScore ?? 0);
        const trainingScore = Number.isFinite(trainingScoreRaw)
          ? Math.max(0, Math.min(100, Math.round(trainingScoreRaw)))
          : 0;

        const skckPhoto = parseSafeImageDataUrl(body.skckPhoto);
        const kkPhoto = parseSafeImageDataUrl(body.kkPhoto);
        const emergencyKtpPhoto = parseSafeImageDataUrl(body.emergencyKtpPhoto);
        const kespPhoto = parseSafeImageDataUrl(body.kespPhoto);

        const reasons: string[] = [];
        const emergencyContactValid =
          emergencyContactName.length >= 2 &&
          emergencyContactRelation.length >= 2 &&
          emergencyContactPhone.replace(/\D/g, '').length >= 9;
        const bankValid =
          bankName.length >= 2 && bankAccountNumber.length >= 6 && bankAccountHolder.length >= 2;
        const trainingPassed = trainingScore >= 80;

        if (!skckPhoto) reasons.push('Foto SKCK asli wajib diunggah.');
        if (!kkPhoto) reasons.push('Foto KK (Kartu Keluarga) asli wajib diunggah.');
        if (!emergencyContactValid) {
          reasons.push('Data Kontak Darurat (nama, hubungan, nomor HP aktif) wajib lengkap.');
        }
        if (!emergencyKtpPhoto) reasons.push('Foto KTP Kontak Darurat wajib diunggah.');
        if (!bankValid) {
          reasons.push('Data Rekening Bank (Nama Bank, Nomor Rekening, Nama Pemilik) wajib lengkap.');
        }
        if (!trainingPassed) {
          reasons.push(`Nilai Training Online harus minimal 80 (nilai Anda saat ini: ${trainingScore}).`);
        }

        if (reasons.length > 0 || !skckPhoto || !kkPhoto || !emergencyKtpPhoto) {
          return res.json({
            ok: true,
            stage: 2,
            approved: false,
            checks: {
              skckValid: Boolean(skckPhoto),
              kkValid: Boolean(kkPhoto),
              emergencyContactValid,
              emergencyKtpValid: Boolean(emergencyKtpPhoto),
              bankValid,
              trainingPassed,
              kespValid: Boolean(kespPhoto),
            },
            reasons,
            summary:
              'Kelengkapan dokumen Tahap 2 belum terpenuhi. Lengkapi poin yang ditandai agar akun tidak terkunci.',
            checkedAt: new Date().toISOString(),
          });
        }

        const geminiKey = process.env.GEMINI_API_KEY?.trim() || '';
        if (!geminiKey) {
          return res.status(503).json({
            ok: false,
            message:
              'Layanan verifikasi otomatis sedang belum aktif di server. Hubungi pengelola untuk mengaktifkan kunci layanan AI.',
          });
        }

        const ai = new GoogleGenAI({
          apiKey: geminiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

        const imageParts: Array<
          { type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }
        > = [
          {
            type: 'text',
            text: `Verifikasi Tahap 2 (Kepatuhan PM 118):\n- Kontak Darurat: ${emergencyContactName} (${emergencyContactRelation}) - ${emergencyContactPhone}\n- Rekening Bank: ${bankName} ${bankAccountNumber} a.n. ${bankAccountHolder}\n- Nilai Training Online: ${trainingScore}/100`,
          },
          { type: 'text', text: 'GAMBAR 1 — FOTO SKCK ASLI:' },
          { type: 'image', mime_type: skckPhoto.mimeType, data: skckPhoto.data },
          { type: 'text', text: 'GAMBAR 2 — FOTO KK (KARTU KELUARGA):' },
          { type: 'image', mime_type: kkPhoto.mimeType, data: kkPhoto.data },
          { type: 'text', text: 'GAMBAR 3 — FOTO KTP KONTAK DARURAT:' },
          { type: 'image', mime_type: emergencyKtpPhoto.mimeType, data: emergencyKtpPhoto.data },
        ];
        if (kespPhoto) {
          imageParts.push({
            type: 'text',
            text: 'GAMBAR 4 — FOTO DOKUMEN KESP (opsional untuk mobil penumpang, tenggat 3 bulan):',
          });
          imageParts.push({
            type: 'image',
            mime_type: kespPhoto.mimeType,
            data: kespPhoto.data,
          });
        }
        imageParts.push({
          type: 'text',
          text: 'Periksa: (1) skckValid: Gambar 1 adalah dokumen SKCK resmi yang jelas; (2) kkValid: Gambar 2 adalah Kartu Keluarga (KK) resmi yang jelas; (3) emergencyKtpValid: Gambar 3 adalah foto KTP Indonesia yang sah & terbaca; (4) kespValid: jika Gambar 4 ada, apakah dokumen izin/KESP jelas (jika tidak ada isi false tanpa menolak Tahap 2); (5) reasons: daftar alasan spesifik Bahasa Indonesia untuk skckValid/kkValid/emergencyKtpValid yang false; (6) summary: 1 kalimat ringkasan ramah dalam Bahasa Indonesia.',
        });

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'Anda adalah sistem verifikasi dokumen kepatuhan Tahap 2 Mitra Driver JIVLAY di Indonesia (PM 118). Periksa keaslian dan kejelasan SKCK, Kartu Keluarga (KK), dan KTP Kontak Darurat secara objektif. KESP bersifat opsional di Tahap 2 (tenggat 3 bulan untuk mobil penumpang) sehingga ketiadaan KESP TIDAK boleh menggagalkan Tahap 2.',
          input: imageParts,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                skckValid: { type: 'boolean' },
                kkValid: { type: 'boolean' },
                emergencyKtpValid: { type: 'boolean' },
                kespValid: { type: 'boolean' },
                reasons: { type: 'array', items: { type: 'string' } },
                summary: { type: 'string' },
              },
              required: [
                'skckValid',
                'kkValid',
                'emergencyKtpValid',
                'kespValid',
                'reasons',
                'summary',
              ],
            },
          },
        });

        const rawText = interaction.output_text?.trim() || '';
        if (!rawText) {
          return res.status(502).json({
            ok: false,
            message: 'Pemeriksaan otomatis Tahap 2 belum menghasilkan jawaban. Silakan coba lagi.',
          });
        }

        const aiResult = JSON.parse(rawText) as {
          skckValid: boolean;
          kkValid: boolean;
          emergencyKtpValid: boolean;
          kespValid: boolean;
          reasons: string[];
          summary: string;
        };

        const checks = {
          skckValid: Boolean(aiResult.skckValid),
          kkValid: Boolean(aiResult.kkValid),
          emergencyContactValid,
          emergencyKtpValid: Boolean(aiResult.emergencyKtpValid),
          bankValid,
          trainingPassed,
          kespValid: Boolean(kespPhoto) && Boolean(aiResult.kespValid),
        };

        const finalReasons: string[] = [];
        if (Array.isArray(aiResult.reasons)) {
          for (const r of aiResult.reasons) {
            if (typeof r === 'string' && r.trim()) {
              finalReasons.push(r.trim().slice(0, 220));
            }
          }
        }
        if (!checks.skckValid && !finalReasons.some((r) => /skck/i.test(r))) {
          finalReasons.push('Foto SKCK belum jelas atau bukan dokumen SKCK resmi.');
        }
        if (!checks.kkValid && !finalReasons.some((r) => /kk|keluarga/i.test(r))) {
          finalReasons.push('Foto Kartu Keluarga (KK) belum jelas atau tidak valid.');
        }
        if (!checks.emergencyKtpValid && !finalReasons.some((r) => /ktp|darurat/i.test(r))) {
          finalReasons.push('Foto KTP Kontak Darurat belum jelas atau bukan dokumen KTP asli.');
        }

        const approved =
          checks.skckValid &&
          checks.kkValid &&
          checks.emergencyContactValid &&
          checks.emergencyKtpValid &&
          checks.bankValid &&
          checks.trainingPassed;

        const checkedAt = new Date().toISOString();
        const receiptPayload = `S2:${phone}:${trainingScore}:${approved ? 'COMPLETE' : 'INCOMPLETE'}:${checkedAt}`;
        const aiReceipt = crypto
          .createHmac('sha256', OTP_SECRET)
          .update(receiptPayload)
          .digest('hex');

        return res.json({
          ok: true,
          stage: 2,
          approved,
          checks,
          reasons: approved ? [] : finalReasons,
          summary:
            (typeof aiResult.summary === 'string' && aiResult.summary.trim().slice(0, 260)) ||
            (approved
              ? 'Dokumen Tahap 2 & Training Online lengkap! Akun Mitra Driver aktif penuh.'
              : 'Beberapa dokumen Tahap 2 perlu diperbaiki sebelum batas waktu 14 hari.'),
          aiReceipt,
          checkedAt,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        console.error('[driver/verify-stage2-ai] error:', msg);
        if (/403|401|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
          return res.status(503).json({
            ok: false,
            message: 'Kunci layanan AI belum aktif atau tidak valid. Periksa pengaturan di Settings > Secrets.',
          });
        }
        if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
          return res.status(429).json({
            ok: false,
            message: 'Layanan pemeriksaan otomatis sedang padat. Silakan coba beberapa saat lagi.',
          });
        }
        return res.status(500).json({
          ok: false,
          message: 'Terjadi gangguan saat memeriksa dokumen Tahap 2. Silakan coba kirim ulang.',
        });
      }
    }
  );

  const adminRootDir = path.resolve(process.cwd(), 'jivlay-admin');
  const adminDistDir = path.join(adminRootDir, 'dist');
  const distDir = path.resolve(process.cwd(), 'dist');
  const publicDir = path.resolve(process.cwd(), 'public');

  const setPwaHeaders = (res: Response, filePath: string) => {
    const normalized = filePath.replace(/\\/g, '/');
    if (normalized.endsWith('/manifest.json')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    } else if (normalized.endsWith('/sw.js')) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  };

  // Shared static assets (icons, splash, manifest, sw.js) and downloadable admin package
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, { index: false, setHeaders: setPwaHeaders }));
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
      server: { middlewareMode: true, hmr: false, ws: false },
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
      server: { middlewareMode: true, hmr: false, ws: false },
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
    app.use(express.static(distDir, { setHeaders: setPwaHeaders }));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output JIVLAY tidak ditemukan.');
      }
    });
  }

  // --- Monthly Popular User Competition Engine (Asia/Jakarta, locked every 1st at 18:00 WIB) ---
  const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
  const COMPETITION_MONTH_NAMES_ID = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const COMP_STORE_DIR = path.resolve(process.cwd(), 'data');
  const COMP_STORE_PATH = path.join(COMP_STORE_DIR, 'competition_store.json');

  interface CompUserSnap {
    uid: string;
    name: string;
    initials: string;
    avatarUrl?: string;
    accentGradient: string;
    createdAtMs: number;
    isDeactivated?: boolean;
  }

  interface CompPartnerSnap {
    uid: string;
    fullName: string;
    initials: string;
    avatarUrl?: string;
    createdAtMs: number;
  }

  interface CompPointEventSnap {
    tripId: string;
    userId: string;
    role: 'customer' | 'partner';
    points: number;
    completedAtMs: number;
  }

  interface CompLockedWinner {
    uid: string;
    name: string;
    initials: string;
    avatarUrl?: string;
    accentGradient: string;
    points: number;
    rank: number;
    role: 'customer' | 'partner';
  }

  interface CompLockedPeriod {
    periodKey: string;
    label: string;
    boundaryAtMs: number;
    lockedAtMs: number;
    lockedAtIso: string;
    topCustomers: CompLockedWinner[];
    topPartners: CompLockedWinner[];
  }

  interface CompWinnerReset {
    uid: string;
    resetAfterMs: number;
    periodKey: string;
    role: 'customer' | 'partner';
    rank: number;
  }

  interface CompStoreData {
    version: 1;
    lockedPeriods: Record<string, CompLockedPeriod>;
    winnerResets: Record<string, CompWinnerReset>;
    seenPulseByUser: Record<string, string>;
    lastSyncedAtMs: number;
    snapshot: {
      users: CompUserSnap[];
      verifiedPartners: CompPartnerSnap[];
      pointEvents: CompPointEventSnap[];
    };
  }

  const EMPTY_COMP_STORE: CompStoreData = {
    version: 1,
    lockedPeriods: {},
    winnerResets: {},
    seenPulseByUser: {},
    lastSyncedAtMs: 0,
    snapshot: {
      users: [],
      verifiedPartners: [],
      pointEvents: [],
    },
  };

  function readCompStore(): CompStoreData {
    try {
      if (!fs.existsSync(COMP_STORE_PATH)) return structuredClone(EMPTY_COMP_STORE);
      const raw = JSON.parse(fs.readFileSync(COMP_STORE_PATH, 'utf-8')) as Partial<CompStoreData>;
      return {
        version: 1,
        lockedPeriods: raw.lockedPeriods && typeof raw.lockedPeriods === 'object' ? raw.lockedPeriods : {},
        winnerResets: raw.winnerResets && typeof raw.winnerResets === 'object' ? raw.winnerResets : {},
        seenPulseByUser: raw.seenPulseByUser && typeof raw.seenPulseByUser === 'object' ? raw.seenPulseByUser : {},
        lastSyncedAtMs: typeof raw.lastSyncedAtMs === 'number' ? raw.lastSyncedAtMs : 0,
        snapshot: {
          users: Array.isArray(raw.snapshot?.users) ? raw.snapshot.users : [],
          verifiedPartners: Array.isArray(raw.snapshot?.verifiedPartners) ? raw.snapshot.verifiedPartners : [],
          pointEvents: Array.isArray(raw.snapshot?.pointEvents) ? raw.snapshot.pointEvents : [],
        },
      };
    } catch {
      return structuredClone(EMPTY_COMP_STORE);
    }
  }

  function writeCompStore(data: CompStoreData): void {
    try {
      fs.mkdirSync(COMP_STORE_DIR, { recursive: true });
      const tmp = `${COMP_STORE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
      fs.renameSync(tmp, COMP_STORE_PATH);
    } catch (err) {
      console.error('[competition] Failed to persist store:', err instanceof Error ? err.message : err);
    }
  }

  function compBoundaryMsWib(year: number, monthIdx0: number): number {
    return Date.UTC(year, monthIdx0, 1, 18, 0, 0, 0) - WIB_OFFSET_MS;
  }

  function compPad2(n: number): string {
    return String(n).padStart(2, '0');
  }

  function compFormatWib(ms: number): string {
    try {
      const f = new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(ms));
      return `${f} WIB`;
    } catch {
      return `${new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ')} WIB`;
    }
  }

  function getCompWindowWib(nowMs: number): {
    duePeriodKey: string;
    duePeriodLabel: string;
    dueBoundaryMs: number;
    currentPeriodKey: string;
    currentPeriodLabel: string;
    nextLockAtMs: number;
  } {
    const wibNow = new Date(nowMs + WIB_OFFSET_MS);
    const y = wibNow.getUTCFullYear();
    const m = wibNow.getUTCMonth(); // 0..11
    const thisMonthLockMs = compBoundaryMsWib(y, m);

    if (nowMs >= thisMonthLockMs) {
      // Latest passed lock happened on the 1st of (y, m) at 18:00 WIB -> locks previous month
      const prevDate = new Date(Date.UTC(y, m - 1, 1));
      const py = prevDate.getUTCFullYear();
      const pm = prevDate.getUTCMonth();
      const nextDate = new Date(Date.UTC(y, m + 1, 1));
      const ny = nextDate.getUTCFullYear();
      const nm = nextDate.getUTCMonth();
      return {
        duePeriodKey: `${py}-${compPad2(pm + 1)}`,
        duePeriodLabel: `${COMPETITION_MONTH_NAMES_ID[pm]} ${py}`,
        dueBoundaryMs: thisMonthLockMs,
        currentPeriodKey: `${y}-${compPad2(m + 1)}`,
        currentPeriodLabel: `${COMPETITION_MONTH_NAMES_ID[m]} ${y}`,
        nextLockAtMs: compBoundaryMsWib(ny, nm),
      };
    }

    // Still before the 1st of (y, m) 18:00 WIB -> latest passed lock happened last month
    const lastLockDate = new Date(Date.UTC(y, m - 1, 1));
    const ly = lastLockDate.getUTCFullYear();
    const lm = lastLockDate.getUTCMonth();
    const lockedMonthDate = new Date(Date.UTC(y, m - 2, 1));
    const lmy = lockedMonthDate.getUTCFullYear();
    const lmm = lockedMonthDate.getUTCMonth();
    return {
      duePeriodKey: `${lmy}-${compPad2(lmm + 1)}`,
      duePeriodLabel: `${COMPETITION_MONTH_NAMES_ID[lmm]} ${lmy}`,
      dueBoundaryMs: compBoundaryMsWib(ly, lm),
      currentPeriodKey: `${ly}-${compPad2(lm + 1)}`,
      currentPeriodLabel: `${COMPETITION_MONTH_NAMES_ID[lm]} ${ly}`,
      nextLockAtMs: thisMonthLockMs,
    };
  }

  let compStore = readCompStore();

  function runMonthlyCompetitionLockCheck(nowMs = Date.now()): boolean {
    const win = getCompWindowWib(nowMs);
    if (compStore.lockedPeriods[win.duePeriodKey]) {
      return false; // Already locked once — strictly immutable and idempotent
    }

    // Do not lock an empty baseline before any real point snapshot has been received on initial boot
    // UNLESS we already have past locked periods or real events in the store.
    const hasSnapshotData =
      compStore.snapshot.pointEvents.length > 0 ||
      compStore.snapshot.users.length > 0 ||
      compStore.snapshot.verifiedPartners.length > 0;
    if (!hasSnapshotData) {
      return false;
    }

    // Aggregate points strictly up to boundaryAtMs, honoring prior winner reset cutoffs
    const seenEventKeys = new Set<string>();
    const pointsByUid: Record<string, number> = {};
    for (const ev of compStore.snapshot.pointEvents) {
      if (!ev.userId || !ev.tripId) continue;
      if (ev.completedAtMs > win.dueBoundaryMs) continue;
      const dedupeKey = `${ev.tripId}_${ev.role}`;
      if (seenEventKeys.has(dedupeKey)) continue;
      seenEventKeys.add(dedupeKey);

      const cutoff = compStore.winnerResets[ev.userId]?.resetAfterMs ?? 0;
      if (ev.completedAtMs <= cutoff) continue;

      pointsByUid[ev.userId] = (pointsByUid[ev.userId] ?? 0) + Math.max(0, Math.floor(ev.points || 1));
    }

    const userMap = new Map<string, CompUserSnap>();
    for (const u of compStore.snapshot.users) {
      userMap.set(u.uid, u);
    }
    const partnerIds = new Set<string>();
    const partnerCandidates: Array<CompLockedWinner & { joinedAtMs: number }> = [];
    for (const p of compStore.snapshot.verifiedPartners) {
      partnerIds.add(p.uid);
      const u = userMap.get(p.uid);
      const pts = pointsByUid[p.uid] ?? 0;
      if (pts <= 0) continue;
      partnerCandidates.push({
        uid: p.uid,
        name: u?.name || p.fullName || 'Partner JIVLAY',
        initials: u?.initials || p.initials || 'PT',
        avatarUrl: u?.avatarUrl || p.avatarUrl,
        accentGradient: u?.accentGradient || 'from-violet-500 to-fuchsia-500',
        points: pts,
        rank: 0,
        role: 'partner',
        joinedAtMs: u?.createdAtMs || p.createdAtMs || Number.MAX_SAFE_INTEGER,
      });
    }

    const customerCandidates: Array<CompLockedWinner & { joinedAtMs: number }> = [];
    for (const u of compStore.snapshot.users) {
      if (partnerIds.has(u.uid) || u.isDeactivated) continue;
      const pts = pointsByUid[u.uid] ?? 0;
      if (pts <= 0) continue;
      customerCandidates.push({
        uid: u.uid,
        name: u.name || 'Customer JIVLAY',
        initials: u.initials || 'CS',
        avatarUrl: u.avatarUrl,
        accentGradient: u.accentGradient || 'from-blue-500 to-indigo-500',
        points: pts,
        rank: 0,
        role: 'customer',
        joinedAtMs: u.createdAtMs || Number.MAX_SAFE_INTEGER,
      });
    }

    const pickTop3 = (list: Array<CompLockedWinner & { joinedAtMs: number }>): CompLockedWinner[] =>
      list
        .sort((a, b) => {
          if (b.points !== a.points) return b.points - a.points;
          if (a.joinedAtMs !== b.joinedAtMs) return a.joinedAtMs - b.joinedAtMs;
          return a.name.localeCompare(b.name, 'id');
        })
        .slice(0, 3)
        .map((item, idx) => ({
          uid: item.uid,
          name: item.name,
          initials: item.initials,
          avatarUrl: item.avatarUrl,
          accentGradient: item.accentGradient,
          points: item.points,
          rank: idx + 1,
          role: item.role,
        }));

    const topCustomers = pickTop3(customerCandidates);
    const topPartners = pickTop3(partnerCandidates);

    if (
      topCustomers.length === 0 &&
      topPartners.length === 0 &&
      Object.keys(compStore.lockedPeriods).length === 0
    ) {
      return false;
    }

    const lockedAtIso = new Date(nowMs).toISOString();
    const lockedRecord: CompLockedPeriod = {
      periodKey: win.duePeriodKey,
      label: win.duePeriodLabel,
      boundaryAtMs: win.dueBoundaryMs,
      lockedAtMs: nowMs,
      lockedAtIso,
      topCustomers,
      topPartners,
    };

    compStore.lockedPeriods[win.duePeriodKey] = lockedRecord;

    // Reset ranking points ONLY for the 3 locked Customer winners & 3 locked Partner winners
    for (const w of [...topCustomers, ...topPartners]) {
      const prevCutoff = compStore.winnerResets[w.uid]?.resetAfterMs ?? 0;
      if (win.dueBoundaryMs > prevCutoff) {
        compStore.winnerResets[w.uid] = {
          uid: w.uid,
          resetAfterMs: win.dueBoundaryMs,
          periodKey: win.duePeriodKey,
          role: w.role,
          rank: w.rank,
        };
      }
    }

    writeCompStore(compStore);
    console.log(`[competition] Locked period ${win.duePeriodKey} (${topCustomers.length}C / ${topPartners.length}P) at ${lockedAtIso}`);
    return true;
  }

  function buildCompStatusPayload(nowMs = Date.now()) {
    const win = getCompWindowWib(nowMs);
    const lockedPeriods = Object.values(compStore.lockedPeriods).sort(
      (a, b) => b.boundaryAtMs - a.boundaryAtMs
    );
    return {
      ok: true,
      serverNowMs: nowMs,
      currentPeriodKey: win.currentPeriodKey,
      currentPeriodLabel: win.currentPeriodLabel,
      nextLockAtMs: win.nextLockAtMs,
      nextLockAtIso: new Date(win.nextLockAtMs).toISOString(),
      nextLockLabel: compFormatWib(win.nextLockAtMs),
      latestLockedPeriod: lockedPeriods[0] ?? null,
      lockedPeriods,
      winnerResets: compStore.winnerResets,
    };
  }

  app.get('/api/competition/status', (_req: Request, res: Response) => {
    runMonthlyCompetitionLockCheck(Date.now());
    return res.json(buildCompStatusPayload(Date.now()));
  });

  app.post('/api/competition/sync-snapshot', express.json({ limit: '2mb' }), async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }

    const body = req.body as {
      users?: unknown;
      verifiedPartners?: unknown;
      pointEvents?: unknown;
    };

    const sanitizeText = (v: unknown, max: number) =>
      typeof v === 'string' ? v.trim().slice(0, max) : '';

    if (Array.isArray(body.users)) {
      const nextUsers: CompUserSnap[] = [];
      for (const item of body.users.slice(0, 500)) {
        if (!item || typeof item !== 'object') continue;
        const r = item as Record<string, unknown>;
        const uid = sanitizeText(r.uid, 128);
        if (!uid) continue;
        const avatar = sanitizeText(r.avatarUrl, 500);
        nextUsers.push({
          uid,
          name: sanitizeText(r.name, 80) || 'Pengguna JIVLAY',
          initials: sanitizeText(r.initials, 4) || 'JV',
          avatarUrl: /^https?:\/\//i.test(avatar) ? avatar : undefined,
          accentGradient: sanitizeText(r.accentGradient, 100) || 'from-blue-500 to-indigo-500',
          createdAtMs: typeof r.createdAtMs === 'number' && Number.isFinite(r.createdAtMs) ? r.createdAtMs : Date.now(),
          isDeactivated: Boolean(r.isDeactivated),
        });
      }
      if (nextUsers.length > 0) compStore.snapshot.users = nextUsers;
    }

    if (Array.isArray(body.verifiedPartners)) {
      const nextPartners: CompPartnerSnap[] = [];
      for (const item of body.verifiedPartners.slice(0, 500)) {
        if (!item || typeof item !== 'object') continue;
        const r = item as Record<string, unknown>;
        const uid = sanitizeText(r.uid, 128);
        if (!uid) continue;
        const avatar = sanitizeText(r.avatarUrl, 500);
        nextPartners.push({
          uid,
          fullName: sanitizeText(r.fullName, 80) || 'Partner JIVLAY',
          initials: sanitizeText(r.initials, 4) || 'PT',
          avatarUrl: /^https?:\/\//i.test(avatar) ? avatar : undefined,
          createdAtMs: typeof r.createdAtMs === 'number' && Number.isFinite(r.createdAtMs) ? r.createdAtMs : Date.now(),
        });
      }
      compStore.snapshot.verifiedPartners = nextPartners;
    }

    if (Array.isArray(body.pointEvents)) {
      const nextEvents: CompPointEventSnap[] = [];
      for (const item of body.pointEvents.slice(0, 2000)) {
        if (!item || typeof item !== 'object') continue;
        const r = item as Record<string, unknown>;
        const tripId = sanitizeText(r.tripId, 128);
        const userId = sanitizeText(r.userId, 128);
        if (!tripId || !userId) continue;
        const role: 'customer' | 'partner' = r.role === 'partner' ? 'partner' : 'customer';
        const completedAtMs =
          typeof r.completedAtMs === 'number' && Number.isFinite(r.completedAtMs)
            ? r.completedAtMs
            : Date.now();
        nextEvents.push({
          tripId,
          userId,
          role,
          points: 1,
          completedAtMs,
        });
      }
      compStore.snapshot.pointEvents = nextEvents;
    }

    compStore.lastSyncedAtMs = Date.now();
    writeCompStore(compStore);
    runMonthlyCompetitionLockCheck(Date.now());
    return res.json(buildCompStatusPayload(Date.now()));
  });

  app.get('/api/competition/pulse-state', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const status = buildCompStatusPayload(Date.now());
    const latestKey = status.latestLockedPeriod?.periodKey ?? null;
    const seenKey = compStore.seenPulseByUser[authUser.uid] ?? null;
    return res.json({
      ok: true,
      latestPeriodKey: latestKey,
      lastSeenPeriodKey: seenKey,
      hasSeenLatest: Boolean(!latestKey || seenKey === latestKey),
    });
  });

  app.post('/api/competition/mark-pulse-seen', async (req: Request, res: Response) => {
    const authUser = await verifyFirebaseUserBearer(req);
    if (!authUser.ok) {
      return res.status(authUser.status).json({ ok: false, message: authUser.message });
    }
    const periodKey = typeof req.body?.periodKey === 'string' ? req.body.periodKey.trim() : '';
    if (!periodKey || !compStore.lockedPeriods[periodKey]) {
      return res.status(400).json({ ok: false, message: 'Periode penguncian tidak valid.' });
    }
    compStore.seenPulseByUser[authUser.uid] = periodKey;
    writeCompStore(compStore);
    return res.json({ ok: true, periodKey });
  });

  // Run lock check immediately on server boot & every 30s (executes at 1st 18:00 WIB even with zero users online)
  runMonthlyCompetitionLockCheck(Date.now());
  setInterval(() => {
    runMonthlyCompetitionLockCheck(Date.now());
  }, 30_000).unref();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JIVLAY server listening on http://0.0.0.0:${PORT} (Main: /, Admin: /admin)`);
  });
}

void startServer();
