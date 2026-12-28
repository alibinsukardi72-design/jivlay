import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import type { UserProfile } from '../types/jivlay';
import type {
  CompetitionStatusResponse,
  LockedCompetitionPeriod,
} from '../utils/leaderboard';
import type { PointEventRecord, VerifiedPartnerRecord } from './firebaseService';

const SEEN_STORAGE_PREFIX = 'jivlay_comp_pulse_seen_';

function getLocalSeenKey(uid: string): string {
  try {
    return window.localStorage.getItem(`${SEEN_STORAGE_PREFIX}${uid}`) || '';
  } catch {
    return '';
  }
}

function setLocalSeenKey(uid: string, periodKey: string): void {
  try {
    window.localStorage.setItem(`${SEEN_STORAGE_PREFIX}${uid}`, periodKey);
  } catch {
    // Ignore storage errors
  }
}

async function getBearerHeaders(): Promise<Record<string, string> | null> {
  const user = auth?.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  } catch {
    return null;
  }
}

export async function fetchCompetitionStatus(): Promise<CompetitionStatusResponse | null> {
  try {
    const res = await fetch('/api/competition/status', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as CompetitionStatusResponse;
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}

export async function syncCompetitionSnapshot(
  users: Record<string, UserProfile>,
  verifiedPartners: Record<string, VerifiedPartnerRecord>,
  pointEvents: PointEventRecord[]
): Promise<CompetitionStatusResponse | null> {
  const headers = await getBearerHeaders();
  if (!headers) return null;

  try {
    const payload = {
      users: Object.values(users).map((u) => ({
        uid: u.id,
        name: u.name,
        initials: u.initials,
        avatarUrl: u.avatarUrl && /^https?:\/\//i.test(u.avatarUrl) ? u.avatarUrl : undefined,
        accentGradient: u.accentGradient,
        createdAtMs: u.createdAtMs ?? Date.now(),
        isDeactivated: Boolean(u.isDeactivated),
      })),
      verifiedPartners: Object.values(verifiedPartners).map((p) => ({
        uid: p.uid,
        fullName: p.fullName,
        initials: p.initials,
        avatarUrl: p.avatarUrl && /^https?:\/\//i.test(p.avatarUrl) ? p.avatarUrl : undefined,
        createdAtMs: p.createdAtMs ?? Date.now(),
      })),
      pointEvents: pointEvents.map((e) => ({
        tripId: e.tripId,
        userId: e.userId,
        role: e.role,
        points: e.points,
        completedAtMs: e.completedAtMs,
      })),
    };

    const res = await fetch('/api/competition/sync-snapshot', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as CompetitionStatusResponse;
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}

export async function hasUserSeenPeriodPulse(uid: string, periodKey: string): Promise<boolean> {
  if (!uid || !periodKey) return true;

  // 1. Check per-user local cache first
  if (getLocalSeenKey(uid) === periodKey) return true;

  // 2. Check Firestore per-user doc (cross-device authoritative)
  if (db) {
    try {
      const snap = await getDoc(doc(db, 'competition_seen', uid));
      if (snap.exists()) {
        const saved = (snap.data() as { lastSeenPeriodKey?: string }).lastSeenPeriodKey;
        if (saved === periodKey) {
          setLocalSeenKey(uid, periodKey);
          return true;
        }
      }
    } catch {
      // Fallback to server check below
    }
  }

  // 3. Check server-side seen state backup
  const headers = await getBearerHeaders();
  if (headers) {
    try {
      const res = await fetch('/api/competition/pulse-state', {
        method: 'GET',
        headers,
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as { lastSeenPeriodKey?: string | null };
        if (data.lastSeenPeriodKey === periodKey) {
          setLocalSeenKey(uid, periodKey);
          return true;
        }
      }
    } catch {
      // Default to false so user gets to see the 10s pulse
    }
  }

  return false;
}

export async function markUserPeriodPulseSeen(uid: string, periodKey: string): Promise<void> {
  if (!uid || !periodKey) return;
  setLocalSeenKey(uid, periodKey);

  // Persist in Firestore per-user doc
  if (db) {
    try {
      await setDoc(
        doc(db, 'competition_seen', uid),
        {
          lastSeenPeriodKey: periodKey,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Non-blocking
    }
  }

  // Persist in server store backup
  const headers = await getBearerHeaders();
  if (headers) {
    try {
      await fetch('/api/competition/mark-pulse-seen', {
        method: 'POST',
        headers,
        body: JSON.stringify({ periodKey }),
      });
    } catch {
      // Non-blocking
    }
  }
}

export async function mirrorLockedPeriodsToFirestoreAdmin(
  periods: LockedCompetitionPeriod[]
): Promise<void> {
  if (!db || periods.length === 0) return;
  for (const period of periods) {
    try {
      const ref = doc(db, 'competition_periods', period.periodKey);
      const snap = await getDoc(ref);
      if (snap.exists()) continue; // Strictly immutable once created
      await setDoc(ref, {
        periodKey: period.periodKey,
        label: period.label,
        boundaryAtMs: period.boundaryAtMs,
        lockedAtMs: period.lockedAtMs,
        lockedAtIso: period.lockedAtIso,
        topCustomers: period.topCustomers.slice(0, 3),
        topPartners: period.topPartners.slice(0, 3),
      });
    } catch {
      // Ignore duplicate/immutable errors
    }
  }
}
