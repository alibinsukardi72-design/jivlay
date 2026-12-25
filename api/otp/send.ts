import crypto from 'node:crypto';

interface VercelReq {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (payload: Record<string, unknown>) => unknown;
  setHeader?: (name: string, value: string) => void;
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

function sanitizeFonnteError(raw: string, secret: string): string {
  let clean = raw.replace(/\s+/g, ' ').trim();
  if (secret) {
    clean = clean.split(secret).join('[redacted]');
  }
  return clean.slice(0, 300);
}

function getSigningSecret(fonnteToken: string): string {
  const configured = (process.env.OTP_HMAC_SECRET || '').trim();
  return configured || crypto.createHash('sha256').update(`jivlay-otp:${fonnteToken}`).digest('hex');
}

function signChallengeToken(
  payload: { phone: string; hash: string; expiresAt: number; lastSentAt: number },
  secret: string
): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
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
  const normalized = normalizeIndonesianPhone(rawPhone);
  if (!normalized) {
    return res.status(400).json({
      ok: false,
      provider: 'fonnte',
      message: 'Nomor WhatsApp tidak valid (contoh: +62 81234567890).',
    });
  }

  const fonnteToken = (process.env.FONNTE_TOKEN || '').trim();
  if (!fonnteToken) {
    return res.status(503).json({
      ok: false,
      provider: 'fonnte',
      message:
        'FONNTE_TOKEN belum terbaca di Environment Variables Vercel. Tambahkan FONNTE_TOKEN di Settings -> Environment Variables lalu redeploy.',
    });
  }

  const secret = getSigningSecret(fonnteToken);
  const now = Date.now();
  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = crypto.createHmac('sha256', secret).update(`${normalized}:${code}`).digest('hex');
  const challengeToken = signChallengeToken(
    {
      phone: normalized,
      hash: codeHash,
      expiresAt: now + 5 * 60 * 1000,
      lastSentAt: now,
    },
    secret
  );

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

    return res.status(200).json({
      ok: true,
      provider: 'fonnte',
      sandbox: false,
      phone: normalized,
      cooldownSec: 60,
      challengeToken,
      message: 'Kode OTP WhatsApp berhasil dikirim via Fonnte.',
    });
  } catch (err) {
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
}
