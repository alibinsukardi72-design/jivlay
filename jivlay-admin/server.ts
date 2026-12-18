import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT) || 8080;
const IS_PROD = process.env.NODE_ENV === 'production';

// Server-side in-memory rate limiter for passcode checks (Cloud Functions enforces persistent Firestore limits)
const attemptsMap = new Map<string, { count: number; lockUntil: number }>();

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

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const passcodeConfigured = Boolean(
      (process.env.ADMIN_SECURITY_PASSCODE || process.env.ADMIN_GATE_PASSCODE || '').trim()
    );
    res.json({
      ok: true,
      service: 'jivlay-admin',
      passcodeConfigured,
    });
  });

  // Optional Cloud Run server-side verification gate (used if Cloud Functions URL is not reachable)
  app.post('/api/admin/verify-gate', (req: Request, res: Response) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const rec = attemptsMap.get(key) ?? { count: 0, lockUntil: 0 };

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
      attemptsMap.set(key, { count: nextCount >= 5 ? 0 : nextCount, lockUntil: locked });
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

    attemptsMap.delete(key);
    return res.json({ ok: true, verifiedAt: new Date().toISOString() });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output JIVLAY ADMIN tidak ditemukan. Jalankan npm run build terlebih dahulu.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JIVLAY ADMIN Control Center running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
