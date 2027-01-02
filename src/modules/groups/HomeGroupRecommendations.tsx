import React, { useEffect, useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import {
  joinPublicGroup,
  subscribeMyGroupRefs,
  subscribePublicActiveGroups,
} from '../../services/groupService';
import { GroupDoc } from '../../types/jivlay';
import { useThemeMode } from '../../utils/theme';
import { formatGroupError, getGroupInitials, getGroupThemeClasses } from './groupUiHelpers';

interface HomeGroupRecommendationsProps {
  firebaseUid: string | null | undefined;
  onOpenGroup: (groupId: string) => void;
  onOpenAllGroups: () => void;
  showToast: (msg: string) => void;
}

export const HomeGroupRecommendations: React.FC<HomeGroupRecommendationsProps> = ({
  firebaseUid,
  onOpenGroup,
  onOpenAllGroups,
  showToast,
}) => {
  const { resolvedTheme } = useThemeMode();
  const ui = getGroupThemeClasses(resolvedTheme);

  const [publicGroups, setPublicGroups] = useState<GroupDoc[]>([]);
  const [joinedIds, setJoinedIds] = useState<Set<string>>(new Set());
  const [justJoinedIds, setJustJoinedIds] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUid) {
      setPublicGroups([]);
      setJoinedIds(new Set());
      return;
    }
    const unsubPublic = subscribePublicActiveGroups((items) => {
      setPublicGroups(items);
    });
    const unsubRefs = subscribeMyGroupRefs(firebaseUid, (refs) => {
      setJoinedIds(new Set(refs.map((r) => r.groupId)));
    });
    return () => {
      unsubPublic();
      unsubRefs();
    };
  }, [firebaseUid]);

  const recommended = useMemo(
    () =>
      publicGroups.filter(
        (g) => g.status === 'active' && g.privacy === 'public' && (!joinedIds.has(g.id) || justJoinedIds.has(g.id))
      ),
    [publicGroups, joinedIds, justJoinedIds]
  );

  if (!firebaseUid || recommended.length === 0) return null;

  const handleMasuk = async (group: GroupDoc) => {
    if (busyId) return;
    setBusyId(group.id);
    try {
      await joinPublicGroup(group.id);
      setJustJoinedIds((prev) => new Set(prev).add(group.id));
      showToast(`Berhasil masuk ke ${group.name}`);
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal masuk grup.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-label="Rekomendasi Grup" className="w-full py-3 px-3 sm:px-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className={`text-[18px] font-bold ${ui.textPrimary}`}>Rekomendasi Grup</h2>
        <button
          type="button"
          onClick={onOpenAllGroups}
          className={`text-[16px] font-bold px-2 py-1 active:scale-95 ${ui.textPrimary}`}
        >
          Lihat Semua
        </button>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
        {recommended.slice(0, 12).map((group) => {
          const isMemberNow = joinedIds.has(group.id) || justJoinedIds.has(group.id);
          return (
            <article
              key={group.id}
              className={`w-[228px] shrink-0 rounded-2xl overflow-hidden flex flex-col ${ui.surfaceCard}`}
            >
              <button
                type="button"
                onClick={() => onOpenGroup(group.id)}
                className="w-full h-24 relative bg-violet-950/60 overflow-hidden shrink-0"
                aria-label={group.name}
              >
                {group.coverUrl ? (
                  <img
                    src={group.coverUrl}
                    alt={group.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-violet-700 via-purple-800 to-fuchsia-800 flex items-center justify-center">
                    <span className="text-[22px] font-bold text-[#FFFFFF]">
                      {getGroupInitials(group.name)}
                    </span>
                  </div>
                )}
              </button>

              <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenGroup(group.id)}
                  className="text-left space-y-1 min-w-0"
                >
                  <p className={`text-[18px] font-bold leading-snug line-clamp-1 ${ui.textPrimary}`}>
                    {group.name}
                  </p>
                  <p className={`text-[15px] leading-snug truncate ${ui.textPrimary}`}>
                    {group.category}
                  </p>
                  <p className={`text-[15px] flex items-center gap-1 ${ui.textPrimary}`}>
                    <Users className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                    <span>{group.memberCount} anggota</span>
                  </p>
                </button>

                {isMemberNow ? (
                  <button
                    type="button"
                    onClick={() => onOpenGroup(group.id)}
                    className={`w-full min-h-[40px] px-3 rounded-xl text-[16px] font-bold active:scale-[0.98] ${ui.secondaryBtn}`}
                  >
                    Buka Grup
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === group.id}
                    onClick={() => handleMasuk(group)}
                    className={`w-full min-h-[40px] px-3 rounded-xl text-[16px] active:scale-[0.98] ${ui.joinBtn}`}
                  >
                    {busyId === group.id ? 'Memproses...' : 'Masuk'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
