import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Crown, Trophy, X } from 'lucide-react';
import {
  subscribePointEvents,
  subscribeVerifiedPartnersForLeaderboard,
  type PointEventRecord,
  type VerifiedPartnerRecord,
} from '../../services/firebaseService';
import { useApp } from '../../state/AppContext';
import type { UserProfile } from '../../types/jivlay';
import {
  type LeaderboardEntry,
  type LeaderboardPeriod,
  aggregatePointsByUser,
  buildLeaderboardLists,
  dismissLeaderboardCardForToday,
  formatLeaderboardPoints,
  isLeaderboardCardDismissedToday,
} from '../../utils/leaderboard';

function useLiveLeaderboardSources(firebaseUid: string | null): {
  verifiedPartners: Record<string, VerifiedPartnerRecord>;
  pointEvents: PointEventRecord[];
} {
  const [verifiedPartners, setVerifiedPartners] = useState<Record<string, VerifiedPartnerRecord>>({});
  const [pointEvents, setPointEvents] = useState<PointEventRecord[]>([]);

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

  return { verifiedPartners, pointEvents };
}

const RankingAvatar: React.FC<{
  entry: LeaderboardEntry;
  sizeClass: string;
  ringClass?: string;
}> = ({ entry, sizeClass, ringClass = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [entry.avatarUrl]);

  const showImage = Boolean(entry.avatarUrl && !imgFailed);

  return (
    <div
      className={`${sizeClass} ${ringClass} rounded-full overflow-hidden shrink-0 bg-gradient-to-br ${entry.accentGradient} flex items-center justify-center`}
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
        <span className="font-semibold text-white text-[10px] sm:text-xs select-none">
          {entry.initials}
        </span>
      )}
    </div>
  );
};

function shortDisplayName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Pengguna';
  const first = trimmed.split(/\s+/)[0];
  return first || trimmed;
}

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
 * HOME POPULAR RANKING CARD (2 side-by-side columns, top 3 each, dismissible)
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
  const [dismissed, setDismissed] = useState<boolean>(() => isLeaderboardCardDismissedToday());
  const { verifiedPartners, pointEvents } = useLiveLeaderboardSources(firebaseUid);

  const pointsMap = useMemo(() => aggregatePointsByUser(pointEvents), [pointEvents]);

  const { customers, partners } = useMemo(
    () => buildLeaderboardLists(users, verifiedPartners, pointsMap, 'all', 3),
    [users, verifiedPartners, pointsMap]
  );

  if (dismissed) return null;

  const handleDismiss = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    dismissLeaderboardCardForToday();
    setDismissed(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenFullLeaderboard();
    }
  };

  const renderTopThree = (entries: LeaderboardEntry[]) => {
    const slots: (LeaderboardEntry | null)[] = [
      entries[0] ?? null,
      entries[1] ?? null,
      entries[2] ?? null,
    ];

    return (
      <div className="grid grid-cols-3 gap-1 sm:gap-2 pt-3 items-end">
        {slots.map((entry, idx) => {
          const slotRank = idx + 1;
          if (!entry) {
            return (
              <div
                key={`empty-${slotRank}`}
                className="min-w-0 flex flex-col items-center text-center"
              >
                <div className="relative flex flex-col items-center">
                  {slotRank === 1 && (
                    <Crown
                      aria-hidden="true"
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500/80 absolute -top-3 left-1/2 -translate-x-1/2"
                    />
                  )}
                  <div
                    className={`${
                      slotRank === 1
                        ? 'w-10 h-10 sm:w-12 sm:h-12'
                        : 'w-8 h-8 sm:w-10 sm:h-10'
                    } rounded-full bg-slate-700/70 ring-1 ring-white/10 shrink-0 flex items-center justify-center`}
                  >
                    <span className="text-[10px] font-semibold text-slate-400 select-none">
                      {slotRank}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-[10px] sm:text-[11px] font-medium text-slate-400 truncate max-w-full leading-tight">
                  Belum ada
                </p>
                <p className="text-[9px] sm:text-[10px] text-slate-500 font-mono-num tabular-nums truncate max-w-full leading-tight mt-0.5">
                  0 poin
                </p>
              </div>
            );
          }

          return (
            <div key={entry.uid} className="min-w-0 flex flex-col items-center text-center">
              <div className="relative flex flex-col items-center">
                {entry.rank === 1 && (
                  <Crown
                    aria-label="Peringkat 1"
                    className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 fill-amber-300/90 absolute -top-3 left-1/2 -translate-x-1/2 drop-shadow"
                  />
                )}
                <RankingAvatar
                  entry={entry}
                  sizeClass={
                    entry.rank === 1
                      ? 'w-10 h-10 sm:w-12 sm:h-12'
                      : 'w-8 h-8 sm:w-10 sm:h-10'
                  }
                  ringClass={getAvatarRingClass(entry.rank)}
                />
              </div>
              <p className="mt-1.5 text-[10px] sm:text-[11px] font-medium text-white truncate max-w-full leading-tight">
                {shortDisplayName(entry.name)}
              </p>
              <p className="text-[9px] sm:text-[10px] text-amber-200/90 font-mono-num tabular-nums truncate max-w-full leading-tight mt-0.5">
                {formatLeaderboardPoints(entry.points)} poin
              </p>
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
      onKeyDown={handleKeyDown}
      aria-label="Buka halaman peringkat populer lengkap"
      className="relative w-full max-w-full min-w-0 rounded-2xl crystal-glass overflow-hidden cursor-pointer active:scale-[0.99] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
    >
      {/* Close X button — hides card until next calendar day */}
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Tutup kartu peringkat populer"
        className="absolute top-1.5 right-1.5 z-10 w-7 h-7 rounded-full flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/15 active:scale-95 transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      {/* Two strictly side-by-side columns */}
      <div className="grid grid-cols-2 divide-x divide-white/10">
        {/* Left: Customer Populer */}
        <div className="min-w-0 px-2 sm:px-3.5 pt-3 pb-3">
          <div className="flex items-center gap-1 min-w-0">
            <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <h2 className="text-[11px] sm:text-xs font-semibold text-white truncate">
              Customer Populer
            </h2>
          </div>
          {renderTopThree(customers)}
        </div>

        {/* Right: Partner Populer */}
        <div className="min-w-0 px-2 sm:px-3.5 pr-7 sm:pr-8 pt-3 pb-3">
          <div className="flex items-center gap-1 min-w-0">
            <Trophy className="w-3.5 h-3.5 text-violet-300 shrink-0" />
            <h2 className="text-[11px] sm:text-xs font-semibold text-white truncate">
              Partner Populer
            </h2>
          </div>
          {renderTopThree(partners)}
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * FULL LEADERBOARD PAGE (2 side-by-side columns, ranks 1-100, sticky headers)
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
  const { verifiedPartners, pointEvents } = useLiveLeaderboardSources(firebaseUid);

  const pointsMap = useMemo(() => aggregatePointsByUser(pointEvents), [pointEvents]);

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

  const handleOpenProfile = (entry: LeaderboardEntry) => {
    if (entry.uid === currentUser.id || (firebaseUid && entry.uid === firebaseUid)) {
      switchTab('profile');
      return;
    }
    if (!users[entry.uid]) {
      showToast('Profil pengguna belum tersedia.');
      return;
    }
    navigate({ screen: 'profile-other', params: { userId: entry.uid } });
  };

  const renderColumnList = (entries: LeaderboardEntry[], emptyLabel: string) => {
    if (entries.length === 0) {
      return (
        <div className="px-2.5 py-10 text-center">
          <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">{emptyLabel}</p>
        </div>
      );
    }

    return (
      <div className="divide-y divide-white/[0.06]">
        {entries.map((entry) => {
          const isMe =
            entry.uid === currentUser.id || Boolean(firebaseUid && entry.uid === firebaseUid);
          return (
            <button
              key={entry.uid}
              type="button"
              onClick={() => handleOpenProfile(entry)}
              className={`w-full min-w-0 min-h-[56px] px-1.5 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2.5 text-left transition-colors cursor-pointer ${
                isMe
                  ? 'bg-violet-500/20 ring-1 ring-inset ring-violet-400/55 hover:bg-violet-500/25'
                  : 'hover:bg-white/[0.05] active:bg-white/[0.08]'
              }`}
            >
              <span
                className={`w-5 sm:w-7 text-center text-[11px] sm:text-sm font-bold font-mono-num tabular-nums shrink-0 ${getRankNumberClass(entry.rank)}`}
              >
                {entry.rank}
              </span>

              <div className="relative shrink-0">
                {entry.rank === 1 && (
                  <Crown
                    aria-hidden="true"
                    className="w-3 h-3 text-amber-300 fill-amber-300/90 absolute -top-2.5 left-1/2 -translate-x-1/2"
                  />
                )}
                <RankingAvatar
                  entry={entry}
                  sizeClass="w-8 h-8 sm:w-9 sm:h-9"
                  ringClass={getAvatarRingClass(entry.rank)}
                />
              </div>

              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="flex items-center gap-1 min-w-0">
                  <p className="text-[11px] sm:text-sm font-semibold text-white truncate min-w-0">
                    {entry.name}
                  </p>
                  {isMe && (
                    <span className="text-[9px] sm:text-[10px] font-semibold text-violet-200 shrink-0">
                      · Anda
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
      {/* Top Bar with Back Button */}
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

        <div className="w-[44px] shrink-0" aria-hidden="true" />
      </header>

      {/* Period Filter — applies simultaneously to both columns */}
      <div className="shrink-0 px-3 sm:px-5 pb-2.5">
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
      </div>

      {/* Single shared vertical scroll container so both columns scroll together */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-[calc(var(--safe-bottom,0px)+2rem)]">
        <div className="w-full max-w-6xl mx-auto">
          {/* Sticky dual-column headers pinned while scrolling */}
          <div className="sticky top-0 z-20 grid grid-cols-2 divide-x divide-white/10 bg-[#0e0a24]/95 backdrop-blur-md border-y border-white/10">
            <div className="min-w-0 px-2 sm:px-3.5 py-2.5 flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
                <h2 className="text-[11px] sm:text-sm font-semibold text-white truncate">
                  Customer Populer
                </h2>
              </div>
              <span className="text-[10px] sm:text-xs text-slate-400 font-mono-num tabular-nums shrink-0">
                {customers.length}
              </span>
            </div>

            <div className="min-w-0 px-2 sm:px-3.5 py-2.5 flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-violet-300 shrink-0" />
                <h2 className="text-[11px] sm:text-sm font-semibold text-white truncate">
                  Partner Populer
                </h2>
              </div>
              <span className="text-[10px] sm:text-xs text-slate-400 font-mono-num tabular-nums shrink-0">
                {partners.length}
              </span>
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
