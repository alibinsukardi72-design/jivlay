import { useEffect, useState } from 'react';

const INDONESIAN_MONTHS = [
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

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatHourMinuteDot(date: Date): string {
  return `${pad2(date.getHours())}.${pad2(date.getMinutes())}`;
}

function getLocalDayDiff(fromDate: Date, toDate: Date): number {
  const fromMidnight = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  ).getTime();
  const toMidnight = new Date(
    toDate.getFullYear(),
    toDate.getMonth(),
    toDate.getDate()
  ).getTime();
  return Math.round((toMidnight - fromMidnight) / 86_400_000);
}

/**
 * Formats a creation timestamp (epoch ms) into Facebook-style Indonesian relative time:
 * - < 1 min: "Baru saja"
 * - < 60 min: "5 menit lalu", "30 menit lalu"
 * - < 24 hours: "2 jam lalu", "10 jam lalu"
 * - Yesterday: "Kemarin jam 19.30"
 * - 2–6 days ago: "3 hari lalu"
 * - >= 7 days ago: "25 Desember 2026 jam 19.30"
 */
export function formatFacebookTime(
  createdAtMs?: number,
  fallback?: string,
  nowMs: number = Date.now()
): string {
  if (typeof createdAtMs === 'number' && Number.isFinite(createdAtMs) && createdAtMs > 0) {
    const safeDiffMs = Math.max(0, nowMs - createdAtMs);
    const diffMin = Math.floor(safeDiffMs / 60_000);
    if (diffMin < 1) return 'Baru saja';
    if (diffMin < 60) return `${diffMin} menit lalu`;

    const createdDate = new Date(createdAtMs);
    const nowDate = new Date(nowMs);
    const diffHour = Math.floor(safeDiffMs / 3_600_000);
    const dayDiff = getLocalDayDiff(createdDate, nowDate);
    const timeStr = formatHourMinuteDot(createdDate);

    if (dayDiff === 1 && diffHour >= 12) {
      return `Kemarin jam ${timeStr}`;
    }
    if (diffHour < 24) {
      return `${diffHour} jam lalu`;
    }
    if (dayDiff === 1) {
      return `Kemarin jam ${timeStr}`;
    }
    if (dayDiff >= 2 && dayDiff <= 6) {
      return `${dayDiff} hari lalu`;
    }
    return `${createdDate.getDate()} ${INDONESIAN_MONTHS[createdDate.getMonth()]} ${createdDate.getFullYear()} jam ${timeStr}`;
  }

  const raw = (fallback ?? '').trim();
  if (!raw) return 'Baru saja';
  // Normalize legacy abbreviated strings like "5 mnt lalu" -> "5 menit lalu"
  const mntMatch = /^(\d+)\s*mnt\s+lalu$/i.exec(raw);
  if (mntMatch) return `${mntMatch[1]} menit lalu`;
  return raw;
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
