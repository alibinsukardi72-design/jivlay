import crypto from 'node:crypto';

interface VercelReq {
  method?: string;
  body?: unknown;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: Record<string, unknown>) => unknown;
  setHeader?: (name: string, value: string) => void;
}

interface ChallengePayload {
  phone: string;
  hash: string;
  expiresAt: number;
  lastSentAt: number;
}

function normalizeIndonesianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 16) return null;
  let normalized = digits;
  if (digits.startsWith('6262')) normalized = `62${digits.replace(/^(62)+/, '')}`;
  else if (digits.startsWith('620')) normalized = `62${digits.slice(3)}`;
  else if (digits.startsWith('0')) normalized = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) normalized = `62${digits}`;
  if (!normalized.startsWith('62') || normalized.length < 10 || normalized.length > 15) {
    return null;
  }
  return normalized;
}

function getSigningSecret(fonnteToken: string): string {
  const configured = (process.env.OTP_HMAC_SECRET || '').trim();
  return configured || crypto.createHash('sha256').update(`jivlay-otp:${fonnteToken}`).digest('hex');
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeEqualHex(a: string, b: string): boolean {
  if (!/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b) || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

function verifyChallengeToken(token: string, secret: string): ChallengePayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!safeEqualString(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<ChallengePayload>;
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

async function readJsonBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      const parsed = JSON.parse(req.body);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (typeof req.on !== 'function') return {};
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on?.('data', (chunk) => {
      if (Buffer.isBuffer(chunk)) chunks.push(chunk);
      else if (typeof chunk === 'string') chunks.push(Buffer.from(chunk));
    });
    req.on?.('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on?.('error', () => resolve({}));
  });
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === 'OPTIONS') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    return res.status(405).json({ ok: false, message: 'Method Not Allowed. Gunakan POST.' });
  }

  const body = await readJsonBody(req);
  const rawPhone = typeof body.phone === 'string' ? body.phone : '';
  const rawCode = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
  const challengeToken = typeof body.challengeToken === 'string' ? body.challengeToken.trim() : '';
  const normalized = normalizeIndonesianPhone(rawPhone);

  if (!normalized || rawCode.length !== 6) {
    return res.status(400).json({
      ok: false,
      message: 'Masukkan nomor WhatsApp dan 6 digit kode OTP.',
    });
  }

  if (!challengeToken) {
    return res.status(404).json({
      ok: false,
      message: 'Kode OTP belum diminta atau sesi sudah kedaluwarsa. Silakan kirim ulang kode.',
    });
  }

  const fonnteToken = (process.env.FONNTE_TOKEN || '').trim();
  if (!fonnteToken && !(process.env.OTP_HMAC_SECRET || '').trim()) {
    return res.status(503).json({
      ok: false,
      message: 'Konfigurasi server OTP belum lengkap (FONNTE_TOKEN tidak ditemukan).',
    });
  }

  const secret = getSigningSecret(fonnteToken);
  const payload = verifyChallengeToken(challengeToken, secret);
  if (!payload || payload.phone !== normalized) {
    return res.status(401).json({
      ok: false,
      message: 'Kode OTP tidak valid. Silakan kirim ulang kode.',
    });
  }

  if (Date.now() > payload.expiresAt) {
    return res.status(410).json({
      ok: false,
      message: 'Kode OTP sudah kedaluwarsa. Kirim ulang OTP.',
    });
  }

  const expectedHash = crypto
    .createHmac('sha256', secret)
    .update(`${normalized}:${rawCode}`)
    .digest('hex');

  if (!safeEqualHex(expectedHash, payload.hash)) {
    return res.status(401).json({
      ok: false,
      message: 'Kode OTP WhatsApp tidak cocok.',
    });
  }

  return res.status(200).json({
    ok: true,
    provider: 'fonnte',
    phone: normalized,
    message: 'WhatsApp berhasil diverifikasi via Fonnte.',
  });
}
