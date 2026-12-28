import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Crown, Lock, Trophy, X } from 'lucide-react';
import {
  fetchCompetitionStatus,
  hasUserSeenPeriodPulse,
  markUserPeriodPulseSeen,
  syncCompetitionSnapshot,
} from '../../services/competitionService';
import {
  subscribePointEvents,
  subscribeVerifiedPartnersForLeaderboard,
  type PointEventRecord,
  type VerifiedPartnerRecord,
} from '../../services/firebaseService';
import { useApp } from '../../state/AppContext';
import type { UserProfile } from '../../types/jivlay';
import {
  type CompetitionStatusResponse,
  type LeaderboardEntry,
  type LeaderboardPeriod,
  type LockedWinnerSnapshot,
  aggregatePointsByUser,
  buildLeaderboardLists,
  clearLeaderboardCardDismissal,
  formatLeaderboardPoints,
  formatWibDateTime,
} from '../../utils/leaderboard';

function useLiveLeaderboardSources(firebaseUid: string | null): {
  verifiedPartners: Record<string, VerifiedPartnerRecord>;
  pointEvents: PointEventRecord[];
  competitionStatus: CompetitionStatusResponse | null;
} {
  const [verifiedPartners, setVerifiedPartners] = useState<Record<string, VerifiedPartnerRecord>>({});
  const [pointEvents, setPointEvents] = useState<PointEventRecord[]>([]);
  const [competitionStatus, setCompetitionStatus] = useState<CompetitionStatusResponse | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCompetitionStatus().then((res) => {
      if (active && res) setCompetitionStatus(res);
    });
    return () => {
      active = false;
    };
  }, [firebaseUid]);

  useEffect(() => {
    if (!firebaseUid) {
      setVerifiedPartners({});
      setPointEvents([]);
      return;
    }
    const unsubPartners = subscribeVerifiedPartnersForLeaderboard(
      (next) => setVerifiedPartners(next),
      () => {
        // Keep last valid snapshot on transient error
      }
    );
    const unsubPoints = subscribePointEvents(
      (next) => setPointEvents(next),
      () => {
        // Keep last valid snapshot on transient error
      }
    );
    return () => {
      unsubPartners();
      unsubPoints();
    };
  }, [firebaseUid]);

  return { verifiedPartners, pointEvents, competitionStatus };
}

const RankingAvatar: React.FC<{
  entry: Pick<LeaderboardEntry, 'name' | 'initials' | 'avatarUrl' | 'accentGradient'>;
  sizeClass: string;
  ringClass?: string;
  pulseClass?: string;
}> = ({ entry, sizeClass, ringClass = '', pulseClass = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [entry.avatarUrl]);

  const showImage = Boolean(entry.avatarUrl && !imgFailed);

  return (
    <div
      className={`${sizeClass} ${ringClass} ${pulseClass} rounded-full overflow-hidden shrink-0 bg-gradient-to-br ${entry.accentGradient} flex items-center justify-center`}
    >
      {showImage ? (
        <img
          src={entry.avatarUrl}
          alt={entry.name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="font-semibold text-white text-[11px] sm:text-xs select-none">
          {entry.initials}
        </span>
      )}
    </div>
  );
};

function getRankNumberClass(rank: number): string {
  if (rank === 1) return 'text-amber-300';
  if (rank === 2) return 'text-slate-200';
  if (rank === 3) return 'text-amber-600';
  return 'text-slate-400';
}

function getAvatarRingClass(rank: number): string {
  if (rank === 1) return 'ring-2 ring-amber-400/90';
  if (rank === 2) return 'ring-1 ring-slate-200/80';
  if (rank === 3) return 'ring-1 ring-amber-600/85';
  return 'ring-1 ring-white/15';
}

/* ============================================================================
 * HOME POPULAR RANKING CARD (kept exported for compatibility)
 * ============================================================================ */

interface PopularRankingCardProps {
  users: Record<string, UserProfile>;
  firebaseUid: string | null;
  onOpenFullLeaderboard: () => void;
}

export const PopularRankingCard: React.FC<PopularRankingCardProps> = ({
  users,
  firebaseUid,
  onOpenFullLeaderboard,
}) => {
  const { verifiedPartners, pointEvents, competitionStatus } = useLiveLeaderboardSources(firebaseUid);

  useEffect(() => {
    clearLeaderboardCardDismissal();
  }, [firebaseUid]);

  const pointsMap = useMemo(
    () => aggregatePointsByUser(pointEvents, new Date(), competitionStatus?.winnerResets),
    [pointEvents, competitionStatus]
  );

  const { customers, partners } = useMemo(
    () => buildLeaderboardLists(users, verifiedPartners, pointsMap, 'all', 3),
    [users, verifiedPartners, pointsMap]
  );

  const renderTopThree = (entries: LeaderboardEntry[]) => {
    const slots: (LeaderboardEntry | null)[] = [
      entries[0] ?? null,
      entries[1] ?? null,
      entries[2] ?? null,
    ];

    return (
      <div className="flex items-center justify-center gap-2 mt-1">
        {slots.map((entry, idx) => {
          const slotRank = idx + 1;
          if (!entry) {
            return (
              <div
                key={`empty-${slotRank}`}
                className="w-7 h-7 rounded-full bg-slate-700/80 shrink-0 flex items-center justify-center"
              >
                <span className="text-[10px] font-semibold text-slate-300 select-none font-mono-num tabular-nums">
                  {slotRank}
                </span>
              </div>
            );
          }

          return (
            <div key={entry.uid} className="shrink-0">
              <RankingAvatar
                entry={entry}
                sizeClass="w-7 h-7"
                ringClass={getAvatarRingClass(entry.rank)}
              />
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section
      role="button"
      tabIndex={0}
      onClick={onOpenFullLeaderboard}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenFullLeaderboard();
        }
      }}
      aria-label="Buka halaman peringkat populer lengkap"
      className="relative w-full max-w-full min-w-0 jivlay-pill overflow-hidden cursor-pointer active:scale-[0.99] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 pointer-events-auto"
    >
      <div className="grid grid-cols-2 divide-x divide-white/10">
        <div className="min-w-0 px-2 py-1 flex flex-col items-center justify-center">
          <h2 className="text-[10px] font-medium leading-none text-slate-200 truncate">Customer</h2>
          {renderTopThree(customers)}
        </div>
        <div className="min-w-0 px-2 py-1 flex flex-col items-center justify-center">
          <h2 className="text-[10px] font-medium leading-none text-slate-200 truncate">Partner</h2>
          {renderTopThree(partners)}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * FULL LEADERBOARD PAGE (Motivation + Pemenang Periode Lalu + Active Top 100)
 * ============================================================================ */

const PERIOD_OPTIONS: { id: LeaderboardPeriod; label: string }[] = [
  { id: 'daily', label: 'Harian' },
  { id: 'weekly', label: 'Mingguan' },
  { id: 'all', label: 'Semua Waktu' },
];

export const LeaderboardScreen: React.FC = () => {
  const {
    users,
    currentUser,
    firebaseUid,
    canGoBack,
    goBack,
    resetToRoute,
    navigate,
    switchTab,
    showToast,
  } = useApp();

  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const { verifiedPartners, pointEvents, competitionStatus: initialStatus } =
    useLiveLeaderboardSources(firebaseUid);
  const [syncedStatus, setSyncedStatus] = useState<CompetitionStatusResponse | null>(null);
  const [isPulsingWinners, setIsPulsingWinners] = useState(false);

  const lastSyncKeyRef = useRef<string>('');
  const checkedPulsePeriodRef = useRef<string>('');

  const competitionStatus = syncedStatus ?? initialStatus;

  // Keep server snapshot fresh so scheduled monthly lock (1st 18:00 WIB) always has accurate rankings
  useEffect(() => {
    if (!firebaseUid) return;
    const syncKey = `${Object.keys(users).length}:${Object.keys(verifiedPartners).length}:${pointEvents.length}:${pointEvents[0]?.id ?? ''}`;
    if (syncKey === lastSyncKeyRef.current) return;
    lastSyncKeyRef.current = syncKey;

    const timer = window.setTimeout(() => {
      void syncCompetitionSnapshot(users, verifiedPartners, pointEvents).then((next) => {
        if (next) setSyncedStatus(next);
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [firebaseUid, users, verifiedPartners, pointEvents]);

  const latestLocked = competitionStatus?.latestLockedPeriod ?? null;

  // Per-user 10-second heartbeat pulse on first open after a new lock period
  useEffect(() => {
    const periodKey = latestLocked?.periodKey;
    const viewerUid = firebaseUid || currentUser.id;
    if (!periodKey || !viewerUid) return;
    const guardKey = `${viewerUid}:${periodKey}`;
    if (checkedPulsePeriodRef.current === guardKey) return;
    checkedPulsePeriodRef.current = guardKey;

    let cancelled = false;
    let stopTimer: number | undefined;

    void hasUserSeenPeriodPulse(viewerUid, periodKey).then((seen) => {
      if (cancelled || seen) return;
      setIsPulsingWinners(true);
      void markUserPeriodPulseSeen(viewerUid, periodKey);
      stopTimer = window.setTimeout(() => {
        setIsPulsingWinners(false);
      }, 10_000);
    });

    return () => {
      cancelled = true;
      if (stopTimer) window.clearTimeout(stopTimer);
    };
  }, [latestLocked?.periodKey, firebaseUid, currentUser.id]);

  // Active ranking points: respects winner-only reset cutoffs (ranks 4+ carry forward!)
  const pointsMap = useMemo(
    () => aggregatePointsByUser(pointEvents, new Date(), competitionStatus?.winnerResets),
    [pointEvents, competitionStatus]
  );

  const { customers, partners } = useMemo(
    () => buildLeaderboardLists(users, verifiedPartners, pointsMap, period, 100),
    [users, verifiedPartners, pointsMap, period]
  );

  const handleBack = () => {
    if (canGoBack) {
      goBack();
    } else {
      resetToRoute({ screen: 'home' });
    }
  };

  const handleOpenProfileByUid = (uid: string) => {
    if (uid === currentUser.id || (firebaseUid && uid === firebaseUid)) {
      switchTab('profile');
      return;
    }
    if (!users[uid]) {
      showToast('Profil pengguna belum tersedia.');
      return;
    }
    navigate({ screen: 'profile-other', params: { userId: uid } });
  };

  const renderLockedWinnerColumn = (
    title: string,
    winners: LockedWinnerSnapshot[],
    trophyClass: string
  ) => (
    <div className="min-w-0 px-1.5 sm:px-3">
      <div className="flex items-center justify-center gap-1 mb-2">
        <Trophy className={`w-3.5 h-3.5 shrink-0 ${trophyClass}`} />
        <h3 className="text-[11px] sm:text-xs font-semibold text-white truncate">{title}</h3>
      </div>

      {winners.length === 0 ? (
        <p className="text-[10px] sm:text-xs text-slate-400 text-center py-3">Belum ada pemenang.</p>
      ) : (
        <div className="grid grid-cols-3 gap-1 sm:gap-2 items-start">
          {[1, 2, 3].map((slotRank) => {
            const winner = winners.find((w) => w.rank === slotRank);
            if (!winner) {
              return (
                <div key={`empty-w-${slotRank}`} className="flex flex-col items-center text-center min-w-0">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-800/70 flex items-center justify-center text-xs font-semibold text-slate-500">
                    {slotRank}
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">-</p>
                </div>
              );
            }
            return (
              <button
                key={winner.uid}
                type="button"
                onClick={() => handleOpenProfileByUid(winner.uid)}
                className="flex flex-col items-center text-center min-w-0 bg-transparent border-0 shadow-none p-0 cursor-pointer active:opacity-80 transition-opacity"
              >
                <div className="relative">
                  {winner.rank === 1 && (
                    <Crown
                      aria-hidden="true"
                      className="w-3.5 h-3.5 text-amber-300 fill-amber-300/90 absolute -top-2.5 left-1/2 -translate-x-1/2 z-10"
                    />
                  )}
                  <RankingAvatar
                    entry={winner}
                    sizeClass="w-12 h-12 sm:w-14 sm:h-14"
                    ringClass={getAvatarRingClass(winner.rank)}
                    pulseClass={isPulsingWinners ? 'jivlay-winner-heartbeat' : ''}
                  />
                </div>
                <span className={`mt-1 text-[10px] font-bold font-mono-num tabular-nums ${getRankNumberClass(winner.rank)}`}>
                  #{winner.rank}
                </span>
                <p className="text-[10px] sm:text-xs font-semibold text-white truncate max-w-full leading-tight">
                  {winner.name}
                </p>
                <p className="text-[9px] sm:text-[10px] text-slate-300 font-mono-num tabular-nums truncate max-w-full">
                  {formatLeaderboardPoints(winner.points)} poin
                </p>
                {!isPulsingWinners && (
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] text-amber-300/90">
                    <Lock className="w-2.5 h-2.5 shrink-0" />
                    Terkunci
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const renderColumnList = (entries: LeaderboardEntry[], emptyLabel: string) => {
    if (entries.length === 0) {
      return (
        <div className="px-2.5 py-10 text-center">
          <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">{emptyLabel}</p>
        </div>
      );
    }

    return (
      <div className="pt-2.5 space-y-1">
        {entries.map((entry) => {
          const isMe =
            entry.uid === currentUser.id || Boolean(firebaseUid && entry.uid === firebaseUid);
          return (
            <button
              key={entry.uid}
              type="button"
              onClick={() => handleOpenProfileByUid(entry.uid)}
              className="w-full min-w-0 min-h-[60px] px-1.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2.5 text-left bg-transparent border-0 shadow-none active:opacity-75 transition-opacity cursor-pointer"
            >
              <span
                className={`w-[18px] sm:w-6 text-center text-[11px] sm:text-sm font-bold font-mono-num tabular-nums shrink-0 ${getRankNumberClass(entry.rank)}`}
              >
                {entry.rank}
              </span>

              <div className="relative shrink-0">
                {entry.rank === 1 && (
                  <Crown
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-amber-300 fill-amber-300/90 absolute -top-2.5 left-1/2 -translate-x-1/2"
                  />
                )}
                <RankingAvatar
                  entry={entry}
                  sizeClass="w-12 h-12"
                  ringClass={getAvatarRingClass(entry.rank)}
                />
              </div>

              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="flex items-center gap-1 min-w-0">
                  <p className="text-[11px] sm:text-sm font-semibold text-white truncate min-w-0">
                    {entry.name}
                  </p>
                  {isMe && (
                    <span className="text-[10px] font-medium text-violet-300 shrink-0">
                      Anda
                    </span>
                  )}
                </div>
                <p className="text-[10px] sm:text-xs text-slate-300 font-mono-num tabular-nums truncate">
                  {formatLeaderboardPoints(entry.points)} poin
                </p>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="relative w-full h-full min-w-0 flex flex-col overflow-hidden">
      {/* Top Bar with Back & Close Buttons */}
      <header className="shrink-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Kembali ke beranda"
          className="min-w-[44px] min-h-[44px] jivlay-pill-interactive flex items-center justify-center text-white active:scale-95 shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h1 className="font-display text-sm sm:text-base font-bold text-white truncate jivlay-pill px-4 min-h-[44px] flex items-center">
          Peringkat Populer
        </h1>

        <button
          type="button"
          onClick={handleBack}
          aria-label="Tutup peringkat populer"
          className="min-w-[44px] min-h-[44px] jivlay-pill-interactive flex items-center justify-center text-white active:scale-95 shrink-0 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Single shared vertical scroll container */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-[calc(var(--safe-bottom,0px)+2rem)]">
        <div className="w-full max-w-6xl mx-auto">
          {/* Plain Motivational Text (exact copy, last line smaller, NO background box) */}
          <div className="px-4 sm:px-6 pt-1 pb-3 text-center space-y-0.5">
            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
              Setelah perjalanan selesai, Anda mendapatkan 1 poin.
            </p>
            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
              Peringkat 3 teratas akan mendapatkan hadiah dari JIVLAY.
            </p>
            <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
              Pemenang ditentukan saat penguncian setiap tanggal 1 pukul 18.00.
            </p>
            <p className="text-[10px] sm:text-[11px] text-slate-400 leading-relaxed pt-0.5">
              Hadiah dapat berubah setiap periode mengikuti perkembangan JIVLAY.
            </p>
          </div>

          {/* Pemenang Periode Lalu (plain without background boxes, 10s per-user heartbeat pulse) */}
          <section aria-label="Pemenang Periode Lalu" className="px-2 sm:px-4 pt-1 pb-4">
            <div className="text-center mb-2.5">
              <h2 className="text-xs sm:text-sm font-bold text-amber-200 tracking-wide">
                Pemenang Periode Lalu
              </h2>
              {latestLocked ? (
                <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                  Periode {latestLocked.label} · Terkunci {formatWibDateTime(latestLocked.boundaryAtMs)}
                </p>
              ) : (
                <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                  Belum ada periode terkunci
                  {competitionStatus?.nextLockLabel
                    ? ` · Penguncian pertama: ${competitionStatus.nextLockLabel}`
                    : ' · Penguncian setiap tanggal 1 pukul 18.00 WIB'}
                </p>
              )}
            </div>

            {latestLocked && (
              <div className="grid grid-cols-2 divide-x divide-white/10 pt-2">
                {renderLockedWinnerColumn('Customer', latestLocked.topCustomers, 'text-amber-300')}
                {renderLockedWinnerColumn('Partner', latestLocked.topPartners, 'text-violet-300')}
              </div>
            )}
          </section>

          {/* Period Filter & Provisional Notice */}
          <div className="px-3 sm:px-5 pb-2 space-y-1.5">
            <div
              role="tablist"
              aria-label="Periode peringkat"
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#140e2d]/85 border border-white/10 max-w-lg mx-auto"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPeriod(opt.id)}
                    className={`min-h-[38px] px-2 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-center text-slate-400">
              Peringkat berjalan bersifat sementara hingga penguncian tanggal 1 pukul 18.00 WIB
            </p>
          </div>

          {/* Plain dual-column headers (no background bar, no border-y) */}
          <div className="grid grid-cols-2 divide-x divide-white/10 pt-1">
            <div className="min-w-0 px-2 sm:px-3.5 py-1.5 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
              <h2 className="text-[11px] sm:text-sm font-semibold text-white truncate">
                Customer Populer
              </h2>
            </div>

            <div className="min-w-0 px-2 sm:px-3.5 py-1.5 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-violet-300 shrink-0" />
              <h2 className="text-[11px] sm:text-sm font-semibold text-white truncate">
                Partner Populer
              </h2>
            </div>
          </div>

          {/* Two side-by-side ranking lists (ranks 1 - 100) */}
          <div className="grid grid-cols-2 divide-x divide-white/10 items-start">
            <section aria-label="Daftar Customer Populer" className="min-w-0">
              {renderColumnList(customers, 'Belum ada data customer.')}
            </section>

            <section aria-label="Daftar Partner Populer" className="min-w-0">
              {renderColumnList(partners, 'Belum ada partner terverifikasi.')}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
