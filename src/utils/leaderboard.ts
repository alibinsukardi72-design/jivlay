import { INITIAL_USERS } from '../data/demoData';
import type { PointEventRecord, VerifiedPartnerRecord } from '../services/firebaseService';
import type { UserProfile } from '../types/jivlay';

export type LeaderboardPeriod = 'daily' | 'weekly' | 'all';

export const LEADERBOARD_DISMISS_STORAGE_KEY = 'jivlay_popular_ranking_dismissed_date';

const DEMO_USER_IDS = new Set(Object.keys(INITIAL_USERS));

export interface LeaderboardEntry {
  uid: string;
  name: string;
  initials: string;
  avatarUrl?: string;
  accentGradient: string;
  points: number;
  joinedAtMs: number;
  isPartner: boolean;
  rank: number;
}

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface LockedWinnerSnapshot {
  uid: string;
  name: string;
  initials: string;
  avatarUrl?: string;
  accentGradient: string;
  points: number;
  rank: number;
  role: 'customer' | 'partner';
}

export interface LockedCompetitionPeriod {
  periodKey: string;
  label: string;
  boundaryAtMs: number;
  lockedAtMs: number;
  lockedAtIso: string;
  topCustomers: LockedWinnerSnapshot[];
  topPartners: LockedWinnerSnapshot[];
}

export interface WinnerResetRecord {
  uid: string;
  resetAfterMs: number;
  periodKey: string;
  role: 'customer' | 'partner';
  rank: number;
}

export interface CompetitionStatusResponse {
  ok: boolean;
  serverNowMs: number;
  currentPeriodKey: string;
  currentPeriodLabel: string;
  nextLockAtMs: number;
  nextLockAtIso: string;
  nextLockLabel: string;
  latestLockedPeriod: LockedCompetitionPeriod | null;
  lockedPeriods: LockedCompetitionPeriod[];
  winnerResets: Record<string, WinnerResetRecord>;
}

const MONTH_NAMES_ID = [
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

export function formatWibDateTime(ms: number): string {
  try {
    const formatted = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ms));
    return `${formatted} WIB`;
  } catch {
    return `${new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ')} WIB`;
  }
}

export function getPeriodLabelFromKey(periodKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodKey);
  if (!m) return periodKey;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  return `${MONTH_NAMES_ID[monthIdx] || m[2]} ${year}`;
}

export interface UserPointsSummary {
  all: number;
  daily: number;
  weekly: number;
  lifetime: number;
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getStartOfLocalDayMs(now = new Date()): number {
  const copy = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  return copy.getTime();
}

export function clearLeaderboardCardDismissal(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEADERBOARD_DISMISS_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function formatLeaderboardPoints(points: number): string {
  const safe = Math.max(0, Math.floor(points));
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(safe % 1_000_000 === 0 ? 0 : 1).replace('.', ',')} jt`;
  }
  if (safe >= 10_000) {
    return `${(safe / 1_000).toFixed(safe % 1_000 === 0 ? 0 : 1).replace('.', ',')} rb`;
  }
  return safe.toLocaleString('id-ID');
}

/**
 * Single source of truth aggregator from immutable `point_events` docs.
 * - `lifetime`: ALWAYS sums all events across all time (never reset for anyone).
 * - `all` / `daily` / `weekly`: active ranking points respecting `winnerResets[userId].resetAfterMs`
 *   so ONLY the locked Top 3 Customer & Top 3 Partner reset to 0 after lock time.
 */
export function aggregatePointsByUser(
  events: PointEventRecord[],
  now = new Date(),
  winnerResets?: Record<string, WinnerResetRecord>
): Record<string, UserPointsSummary> {
  const startOfTodayMs = getStartOfLocalDayMs(now);
  const startOfWeekMs = startOfTodayMs - 6 * 24 * 60 * 60 * 1000;
  const seenKeys = new Set<string>();
  const totals: Record<string, UserPointsSummary> = {};

  for (const ev of events) {
    if (!ev.userId || !ev.tripId) continue;
    const dedupeKey = `${ev.tripId}_${ev.role}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    if (!totals[ev.userId]) {
      totals[ev.userId] = { all: 0, daily: 0, weekly: 0, lifetime: 0 };
    }
    const pts = Math.max(0, Math.floor(ev.points || 0));
    totals[ev.userId].lifetime += pts;

    const resetAfterMs = winnerResets?.[ev.userId]?.resetAfterMs ?? 0;
    if (ev.completedAtMs <= resetAfterMs) {
      continue;
    }

    totals[ev.userId].all += pts;
    if (ev.completedAtMs >= startOfWeekMs) {
      totals[ev.userId].weekly += pts;
    }
    if (ev.completedAtMs >= startOfTodayMs) {
      totals[ev.userId].daily += pts;
    }
  }

  return totals;
}

export function getPointsForPeriod(
  pointsMap: Record<string, UserPointsSummary>,
  userId: string,
  period: LeaderboardPeriod
): number {
  const summary = pointsMap[userId];
  if (!summary) return 0;
  if (period === 'daily') return summary.daily;
  if (period === 'weekly') return summary.weekly;
  return summary.all;
}

/**
 * Build deduplicated real Customer & Partner rankings:
 * - Partner: verified driver documents (verificationStatus === 'approved')
 * - Customer: registered real users NOT in verified partner set
 * - Sort: highest points first, then earliest registered user first (joinedAtMs ascending), then name
 */
export function buildLeaderboardLists(
  users: Record<string, UserProfile>,
  verifiedPartners: Record<string, VerifiedPartnerRecord>,
  pointsMap: Record<string, UserPointsSummary>,
  period: LeaderboardPeriod,
  maxPerColumn = 100
): { customers: LeaderboardEntry[]; partners: LeaderboardEntry[] } {
  const partnerIds = new Set(Object.keys(verifiedPartners));
  const rawCustomers: Omit<LeaderboardEntry, 'rank'>[] = [];
  const rawPartners: Omit<LeaderboardEntry, 'rank'>[] = [];
  const FALLBACK_FUTURE_MS = Number.MAX_SAFE_INTEGER;

  // 1. Verified Partners
  for (const [uid, partner] of Object.entries(verifiedPartners)) {
    if (DEMO_USER_IDS.has(uid)) continue;
    const profile = users[uid];
    const joinedAtMs =
      profile?.createdAtMs ?? partner.createdAtMs ?? FALLBACK_FUTURE_MS;

    rawPartners.push({
      uid,
      name: profile?.name || partner.fullName || 'Partner JIVLAY',
      initials: profile?.initials || partner.initials || 'PT',
      avatarUrl: profile?.avatarUrl || partner.avatarUrl,
      accentGradient: profile?.accentGradient || 'from-violet-500 to-fuchsia-500',
      points: getPointsForPeriod(pointsMap, uid, period),
      joinedAtMs,
      isPartner: true,
    });
  }

  // 2. Customers (real pengguna NOT verified as Partner)
  for (const [uid, profile] of Object.entries(users)) {
    if (DEMO_USER_IDS.has(uid)) continue;
    if (partnerIds.has(uid)) continue;
    if (profile.isDeactivated) continue;

    rawCustomers.push({
      uid,
      name: profile.name || 'Customer JIVLAY',
      initials: profile.initials || 'CS',
      avatarUrl: profile.avatarUrl,
      accentGradient: profile.accentGradient || 'from-blue-500 to-indigo-500',
      points: getPointsForPeriod(pointsMap, uid, period),
      joinedAtMs: profile.createdAtMs ?? FALLBACK_FUTURE_MS,
      isPartner: false,
    });
  }

  const sortRows = (rows: Omit<LeaderboardEntry, 'rank'>[]): LeaderboardEntry[] =>
    rows
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (a.joinedAtMs !== b.joinedAtMs) return a.joinedAtMs - b.joinedAtMs;
        return a.name.localeCompare(b.name, 'id');
      })
      .slice(0, maxPerColumn)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return {
    customers: sortRows(rawCustomers),
    partners: sortRows(rawPartners),
  };
}

export function formatPartnerCustomerRatio(partnerCount: number, customerCount: number): string {
  if (partnerCount <= 0 && customerCount <= 0) return '0 partner : 0 customer';
  if (partnerCount <= 0) return `0 partner : ${customerCount} customer`;
  const ratio = customerCount / partnerCount;
  const formatted = Number.isInteger(ratio) ? String(ratio) : ratio.toFixed(1).replace('.', ',');
  return `1 partner : ${formatted} customer`;
}

export function shouldWarnTooManyPartners(partnerCount: number, customerCount: number): boolean {
  if (partnerCount <= 0) return false;
  return partnerCount >= customerCount || customerCount <= Math.ceil(partnerCount * 1.5);
}
