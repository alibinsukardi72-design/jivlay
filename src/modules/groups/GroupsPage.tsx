import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Globe,
  Lock,
  Plus,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { checkIsCurrentUserAdmin } from '../../services/firebaseService';
import {
  MyGroupRef,
  checkMyPendingJoinRequest,
  fetchMyJoinedGroups,
  joinPublicGroup,
  requestJoinPrivateGroup,
  subscribeActiveGroups,
  subscribeMyGroupRefs,
  subscribeReviewGroups,
} from '../../services/groupService';
import { useApp } from '../../state/AppContext';
import { GroupDoc } from '../../types/jivlay';
import { useThemeMode } from '../../utils/theme';
import { CreateGroupModal } from './CreateGroupModal';
import { formatGroupError, getGroupInitials, getGroupThemeClasses } from './groupUiHelpers';

export const GroupsPage: React.FC = () => {
  const { firebaseUid, navigate, goBack, showToast } = useApp();
  const { resolvedTheme } = useThemeMode();
  const ui = getGroupThemeClasses(resolvedTheme);

  const [createOpen, setCreateOpen] = useState(false);
  const [myRefs, setMyRefs] = useState<MyGroupRef[]>([]);
  const [myGroups, setMyGroups] = useState<GroupDoc[]>([]);
  const [activeGroups, setActiveGroups] = useState<GroupDoc[]>([]);
  const [pendingRequestIds, setPendingRequestIds] = useState<Set<string>>(new Set());
  const [joinedNowIds, setJoinedNowIds] = useState<Set<string>>(new Set());
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);
  const [isAppAdmin, setIsAppAdmin] = useState(false);
  const [reviewCount, setReviewCount] = useState(0);

  useEffect(() => {
    let alive = true;
    if (!firebaseUid) {
      setIsAppAdmin(false);
      return;
    }
    void checkIsCurrentUserAdmin().then((flag) => {
      if (alive) setIsAppAdmin(flag);
    });
    return () => {
      alive = false;
    };
  }, [firebaseUid]);

  useEffect(() => {
    if (!isAppAdmin || !firebaseUid) {
      setReviewCount(0);
      return;
    }
    return subscribeReviewGroups((items) => setReviewCount(items.length));
  }, [isAppAdmin, firebaseUid]);

  useEffect(() => {
    if (!firebaseUid) {
      setMyRefs([]);
      setActiveGroups([]);
      return;
    }
    const unsubRefs = subscribeMyGroupRefs(firebaseUid, (refs) => setMyRefs(refs));
    const unsubActive = subscribeActiveGroups((groups) => setActiveGroups(groups));
    return () => {
      unsubRefs();
      unsubActive();
    };
  }, [firebaseUid]);

  useEffect(() => {
    let alive = true;
    void fetchMyJoinedGroups(myRefs).then((items) => {
      if (alive) setMyGroups(items);
    });
    return () => {
      alive = false;
    };
  }, [myRefs]);

  const joinedIdSet = useMemo(() => new Set(myRefs.map((r) => r.groupId)), [myRefs]);

  const otherGroups = useMemo(
    () =>
      activeGroups.filter(
        (g) => g.status === 'active' && !joinedIdSet.has(g.id)
      ),
    [activeGroups, joinedIdSet]
  );

  // Check pending joinRequests for private unjoined groups
  useEffect(() => {
    let alive = true;
    const privates = otherGroups.filter((g) => g.privacy === 'private');
    if (privates.length === 0 || !firebaseUid) {
      setPendingRequestIds(new Set());
      return;
    }
    void Promise.all(
      privates.map(async (g) => {
        const pending = await checkMyPendingJoinRequest(g.id);
        return pending ? g.id : null;
      })
    ).then((ids) => {
      if (!alive) return;
      setPendingRequestIds(new Set(ids.filter((id): id is string => Boolean(id))));
    });
    return () => {
      alive = false;
    };
  }, [otherGroups, firebaseUid]);

  const handleMasuk = async (group: GroupDoc) => {
    if (busyGroupId) return;
    setBusyGroupId(group.id);
    try {
      if (group.privacy === 'public') {
        await joinPublicGroup(group.id);
        setJoinedNowIds((prev) => new Set(prev).add(group.id));
        showToast(`Berhasil masuk ke ${group.name}`);
      } else {
        await requestJoinPrivateGroup(group.id);
        setPendingRequestIds((prev) => new Set(prev).add(group.id));
        showToast('Permintaan masuk terkirim. Menunggu persetujuan admin.');
      }
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal masuk grup.'));
    } finally {
      setBusyGroupId(null);
    }
  };

  const openDetail = (groupId: string) => {
    navigate({ screen: 'group-detail', params: { groupId } });
  };

  const renderCoverThumb = (group: GroupDoc) => (
    <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-violet-700 via-purple-800 to-fuchsia-800 flex items-center justify-center">
      {group.coverUrl ? (
        <img src={group.coverUrl} alt={group.name} className="w-full h-full object-cover" />
      ) : (
        <span className="text-[18px] font-bold text-[#FFFFFF]">
          {getGroupInitials(group.name)}
        </span>
      )}
    </div>
  );

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Header with 100% transparent background and 1px thin divider */}
      <header className="jivlay-keep-light-text shrink-0 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-3 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] flex items-center gap-3 bg-transparent backdrop-blur-none shadow-none border-b border-white/30">
        <button
          type="button"
          onClick={goBack}
          aria-label="Kembali"
          className="w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 bg-transparent border border-white/75 shadow-none text-[#FFFFFF]"
        >
          <ArrowLeft
            strokeWidth={2.6}
            className="w-6 h-6 text-[#FFFFFF] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
          />
        </button>
        <h1 className="text-[22px] font-bold truncate text-[#FFFFFF] [text-shadow:0_1px_3px_rgba(0,0,0,0.92),0_0_6px_rgba(0,0,0,0.7)]">
          Grup
        </h1>
      </header>

      {/* Scrollable Body */}
      <div className="scroll-area flex-1 overflow-y-auto px-3 sm:px-4 pt-3 pb-[calc(var(--safe-bottom,0px)+2rem)] space-y-5">
        {/* Top Action: Buat Grup */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className={`w-full min-h-[50px] px-4 rounded-xl text-[18px] flex items-center justify-center gap-2 active:scale-[0.98] ${ui.joinBtn}`}
          >
            <Plus className="w-6 h-6 shrink-0" />
            <span>Buat Grup</span>
          </button>

          {isAppAdmin && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'group-admin-review' })}
              className={`w-full min-h-[48px] px-4 rounded-xl text-[18px] font-bold flex items-center justify-between gap-2 active:scale-[0.98] ${ui.secondaryBtn}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <ShieldAlert className={`w-6 h-6 shrink-0 ${ui.iconColor}`} />
                <span className="truncate">Tinjau Grup Dilaporkan</span>
              </span>
              {reviewCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-[#FFFFFF] text-[15px] font-bold shrink-0">
                  {reviewCount}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Section: Grup Saya */}
        <section aria-label="Grup Saya" className="space-y-2">
          <h2 className={`text-[18px] font-bold uppercase tracking-wide ${ui.textPrimary}`}>
            Grup Saya
          </h2>

          {myGroups.length === 0 ? (
            <div className={`rounded-2xl p-4 text-center ${ui.surfaceCard}`}>
              <p className={`text-[18px] ${ui.textPrimary}`}>
                Anda belum bergabung ke grup mana pun.
              </p>
            </div>
          ) : (
            <div className="space-y-0">
              {myGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => openDetail(group.id)}
                  className={`w-full py-3 px-2 flex items-center gap-3 text-left active:opacity-80 ${ui.surfaceBar}`}
                >
                  {renderCoverThumb(group)}
                  <div className="flex-1 min-w-0 pr-2">
                    <p className={`text-[20px] font-bold leading-tight truncate ${ui.textPrimary}`}>
                      {group.name}
                    </p>
                    <p className={`text-[16px] leading-snug flex items-center gap-1.5 truncate mt-0.5 ${ui.textPrimary}`}>
                      {group.privacy === 'private' ? (
                        <Lock className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                      ) : (
                        <Globe className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                      )}
                      <span className="truncate">
                        {group.category} · {group.memberCount} anggota
                      </span>
                    </p>
                    {group.status === 'review' && (
                      <p className="text-[14px] font-bold text-amber-300 mt-0.5">
                        Sedang ditinjau
                      </p>
                    )}
                    {group.status === 'blocked' && (
                      <p className="text-[14px] font-bold text-red-400 mt-0.5">
                        Diblokir administrator
                      </p>
                    )}
                  </div>
                  <ChevronRight className={`w-6 h-6 shrink-0 ${ui.iconColor}`} />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Section: Grup Lainnya */}
        <section aria-label="Grup Lainnya" className="space-y-2">
          <h2 className={`text-[18px] font-bold uppercase tracking-wide ${ui.textPrimary}`}>
            Grup Lainnya
          </h2>

          {otherGroups.length === 0 ? (
            <div className={`rounded-2xl p-4 text-center ${ui.surfaceCard}`}>
              <p className={`text-[18px] ${ui.textPrimary}`}>
                Belum ada rekomendasi grup baru saat ini.
              </p>
            </div>
          ) : (
            <div className="space-y-0">
              {otherGroups.map((group) => {
                const isMemberNow = joinedIdSet.has(group.id) || joinedNowIds.has(group.id);
                const isPending = pendingRequestIds.has(group.id);
                return (
                  <div
                    key={group.id}
                    className={`w-full py-3 px-2 flex flex-col gap-2.5 ${ui.surfaceBar}`}
                  >
                    <button
                      type="button"
                      onClick={() => openDetail(group.id)}
                      className="w-full flex items-center gap-3 text-left min-w-0"
                    >
                      {renderCoverThumb(group)}
                      <div className="flex-1 min-w-0">
                        <p className={`text-[20px] font-bold leading-tight truncate ${ui.textPrimary}`}>
                          {group.name}
                        </p>
                        <p className={`text-[16px] leading-snug flex items-center gap-1.5 truncate mt-0.5 ${ui.textPrimary}`}>
                          {group.privacy === 'private' ? (
                            <Lock className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                          ) : (
                            <Globe className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                          )}
                          <span className="truncate">
                            {group.privacy === 'private' ? 'Privat' : 'Publik'} · {group.category}
                          </span>
                        </p>
                        <p className={`text-[16px] flex items-center gap-1.5 mt-0.5 ${ui.textPrimary}`}>
                          <Users className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                          <span>{group.memberCount} anggota</span>
                        </p>
                      </div>
                    </button>

                    {isMemberNow ? (
                      <button
                        type="button"
                        onClick={() => openDetail(group.id)}
                        className={`w-full min-h-[42px] px-4 rounded-xl text-[17px] font-bold ${ui.secondaryBtn}`}
                      >
                        Buka Grup
                      </button>
                    ) : isPending ? (
                      <button
                        type="button"
                        disabled
                        className={`w-full min-h-[42px] px-4 rounded-xl text-[17px] font-bold ${ui.disabledBtn}`}
                      >
                        Menunggu Persetujuan
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyGroupId === group.id}
                        onClick={() => handleMasuk(group)}
                        className={`w-full min-h-[42px] px-4 rounded-xl text-[17px] active:scale-[0.98] ${ui.joinBtn}`}
                      >
                        {busyGroupId === group.id ? 'Memproses...' : 'Masuk'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <CreateGroupModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          setCreateOpen(false);
          openDetail(created.id);
        }}
        showToast={showToast}
      />
    </div>
  );
};
