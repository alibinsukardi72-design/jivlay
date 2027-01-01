import { useEffect, useState } from 'react';

const INDONESIAN_MONTH_MAP: Record<string, number> = {
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,
};

function formatRelativeFromMs(createdAtMs: number, nowMs: number): string {
  const safeDiffMs = Math.max(0, nowMs - createdAtMs);
  const diffMin = Math.floor(safeDiffMs / 60_000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} menit yang lalu`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam yang lalu`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari yang lalu`;

  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 4) return `${diffWeek} minggu yang lalu`;

  // >= 4 weeks (28+ days): roll up to months; >= 12 months: roll up to years
  const diffMonth = Math.max(1, Math.floor(diffDay / 30));
  if (diffMonth < 12) return `${diffMonth} bulan yang lalu`;

  const diffYear = Math.max(1, Math.floor(diffMonth / 12));
  return `${diffYear} tahun yang lalu`;
}

function parseLegacyIndonesianDateMs(raw: string): number | undefined {
  const match =
    /^(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})(?:\s+jam\s+(\d{1,2})[.:](\d{2}))?$/i.exec(
      raw
    );
  if (!match) return undefined;
  const day = Number(match[1]);
  const month = INDONESIAN_MONTH_MAP[match[2].toLowerCase()];
  const year = Number(match[3]);
  const hour = match[4] ? Number(match[4]) : 0;
  const minute = match[5] ? Number(match[5]) : 0;
  if (month === undefined || !Number.isFinite(day) || !Number.isFinite(year)) {
    return undefined;
  }
  const date = new Date(year, month, day, hour, minute, 0, 0);
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : undefined;
}

/**
 * Formats a creation timestamp (epoch ms) into pure relative Indonesian time (no clock time):
 * - < 1 menit: "Baru saja"
 * - 1–59 menit: "5 menit yang lalu", "30 menit yang lalu"
 * - 60 menit–23 jam: "1 jam yang lalu", "10 jam yang lalu"
 * - 24 jam–6 hari: "1 hari yang lalu", "3 hari yang lalu"
 * - 7 hari–27 hari: "1 minggu yang lalu", "3 minggu yang lalu"
 * - 4 minggu–11 bulan: "1 bulan yang lalu", "5 bulan yang lalu"
 * - >= 12 bulan: "1 tahun yang lalu", "2 tahun yang lalu"
 */
export function formatFacebookTime(
  createdAtMs?: number,
  fallback?: string,
  nowMs: number = Date.now()
): string {
  if (typeof createdAtMs === 'number' && Number.isFinite(createdAtMs) && createdAtMs > 0) {
    return formatRelativeFromMs(createdAtMs, nowMs);
  }

  const raw = (fallback ?? '').trim();
  if (!raw || /^baru saja$/i.test(raw)) return 'Baru saja';

  // Normalize "Kemarin", "Kemarin jam 19.30", "Kemarin · 21:14" -> "1 hari yang lalu"
  if (/^kemarin\b/i.test(raw)) return '1 hari yang lalu';

  // Normalize legacy relative strings such as "5 mnt lalu", "25 menit lalu", "2 jam lalu"
  const relMatch = /^(\d+)\s*(mnt|menit|jam|hari|minggu|bulan|tahun)(?:\s+yang)?\s+lalu$/i.exec(raw);
  if (relMatch) {
    const value = Number(relMatch[1]);
    const unitRaw = relMatch[2].toLowerCase();
    if (Number.isFinite(value)) {
      if (unitRaw === 'mnt' || unitRaw === 'menit') {
        return formatRelativeFromMs(nowMs - value * 60_000, nowMs);
      }
      if (unitRaw === 'jam') {
        return formatRelativeFromMs(nowMs - value * 3_600_000, nowMs);
      }
      if (unitRaw === 'hari') {
        return formatRelativeFromMs(nowMs - value * 86_400_000, nowMs);
      }
      if (unitRaw === 'minggu') {
        return formatRelativeFromMs(nowMs - value * 7 * 86_400_000, nowMs);
      }
      if (unitRaw === 'bulan') {
        return formatRelativeFromMs(nowMs - value * 30 * 86_400_000, nowMs);
      }
      if (unitRaw === 'tahun') {
        return `${Math.max(1, Math.floor(value))} tahun yang lalu`;
      }
    }
  }

  // Convert legacy Indonesian date strings ("25 Desember 2026 jam 19.30") to pure relative time
  const parsedIdMs = parseLegacyIndonesianDateMs(raw);
  if (parsedIdMs !== undefined) {
    return formatRelativeFromMs(parsedIdMs, nowMs);
  }

  // Handle ISO or parseable date strings without leaking wall-clock time
  const parsedMs = Date.parse(raw);
  if (Number.isFinite(parsedMs) && parsedMs > 0) {
    return formatRelativeFromMs(parsedMs, nowMs);
  }

  return 'Baru saja';
}

/**
 * Periodically returns the current epoch ms so relative timestamps update live
 * without manual refresh.
 */
export function useNowTick(intervalMs = 30_000): number {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return nowMs;
}
