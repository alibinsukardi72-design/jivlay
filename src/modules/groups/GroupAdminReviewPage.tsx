import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Flag,
  Globe,
  Lock,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { checkIsCurrentUserAdmin } from '../../services/firebaseService';
import {
  adminApproveGroup,
  adminBlockGroup,
  subscribeReviewGroups,
} from '../../services/groupService';
import { useApp } from '../../state/AppContext';
import { GroupDoc } from '../../types/jivlay';
import { useThemeMode } from '../../utils/theme';
import { formatGroupError, getGroupInitials, getGroupThemeClasses } from './groupUiHelpers';

export const GroupAdminReviewPage: React.FC = () => {
  const { firebaseUid, goBack, showToast } = useApp();
  const { resolvedTheme } = useThemeMode();
  const ui = getGroupThemeClasses(resolvedTheme);

  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [isAppAdmin, setIsAppAdmin] = useState(false);
  const [groups, setGroups] = useState<GroupDoc[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setCheckingAdmin(true);
    if (!firebaseUid) {
      setIsAppAdmin(false);
      setCheckingAdmin(false);
      return;
    }
    void checkIsCurrentUserAdmin().then((flag) => {
      if (!alive) return;
      setIsAppAdmin(flag);
      setCheckingAdmin(false);
    });
    return () => {
      alive = false;
    };
  }, [firebaseUid]);

  useEffect(() => {
    if (!isAppAdmin || !firebaseUid) {
      setGroups([]);
      return;
    }
    return subscribeReviewGroups(
      (items) => setGroups(items),
      (err) => showToast(formatGroupError(err, 'Gagal memuat daftar tinjauan.'))
    );
  }, [isAppAdmin, firebaseUid, showToast]);

  const handleReactivate = async (group: GroupDoc) => {
    if (busyId) return;
    setBusyId(group.id);
    try {
      await adminApproveGroup(group.id);
      showToast(`Grup "${group.name}" diaktifkan kembali.`);
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal mengaktifkan grup.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleBlock = async (group: GroupDoc) => {
    if (busyId) return;
    setBusyId(group.id);
    try {
      await adminBlockGroup(group.id);
      showToast(`Grup "${group.name}" telah diblokir.`);
    } catch (err) {
      showToast(formatGroupError(err, 'Gagal memblokir grup.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      <header
        className={`shrink-0 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-3 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] flex items-center gap-3 ${ui.surfaceHeader}`}
      >
        <button
          type="button"
          onClick={goBack}
          aria-label="Kembali"
          className={`w-[44px] h-[44px] min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 ${ui.backBtn}`}
        >
          <ArrowLeft className={`w-6 h-6 ${ui.iconColor}`} />
        </button>
        <h1 className={`text-[20px] font-bold truncate ${ui.textPrimary}`}>
          Tinjau Grup (Admin)
        </h1>
      </header>

      <div className="scroll-area flex-1 overflow-y-auto px-3 sm:px-4 pt-3 pb-[calc(var(--safe-bottom,0px)+2rem)] space-y-3">
        {checkingAdmin ? (
          <div className={`rounded-2xl p-6 text-center ${ui.surfaceCard}`}>
            <p className={`text-[18px] ${ui.textPrimary}`}>Memeriksa akses admin...</p>
          </div>
        ) : !isAppAdmin ? (
          <div className={`rounded-2xl p-6 text-center space-y-2 ${ui.surfaceCard}`}>
            <ShieldAlert className={`w-10 h-10 mx-auto ${ui.iconColor}`} />
            <p className={`text-[20px] font-bold ${ui.textPrimary}`}>Akses Dibatasi</p>
            <p className={`text-[17px] ${ui.textPrimary}`}>
              Halaman ini hanya dapat diakses oleh admin aplikasi.
            </p>
          </div>
        ) : groups.length === 0 ? (
          <div className={`rounded-2xl p-6 text-center space-y-2 ${ui.surfaceCard}`}>
            <CheckCircle2 className={`w-10 h-10 mx-auto ${ui.iconColor}`} />
            <p className={`text-[20px] font-bold ${ui.textPrimary}`}>Semua Bersih</p>
            <p className={`text-[17px] ${ui.textPrimary}`}>
              Tidak ada grup yang sedang menunggu tinjauan saat ini.
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <article key={group.id} className={`rounded-2xl overflow-hidden ${ui.surfaceCard}`}>
              <div className="p-3.5 flex items-start gap-3">
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-violet-700 to-purple-900 flex items-center justify-center">
                  {group.coverUrl ? (
                    <img
                      src={group.coverUrl}
                      alt={group.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[20px] font-bold text-[#FFFFFF]">
                      {getGroupInitials(group.name)}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <p className={`text-[20px] font-bold leading-tight break-words ${ui.textPrimary}`}>
                    {group.name}
                  </p>
                  <p className={`text-[16px] flex items-center gap-1.5 ${ui.textPrimary}`}>
                    {group.privacy === 'private' ? (
                      <Lock className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                    ) : (
                      <Globe className={`w-4 h-4 shrink-0 ${ui.iconColor}`} />
                    )}
                    <span>{group.category}</span>
                  </p>
                  <div className={`text-[16px] flex items-center gap-3 flex-wrap ${ui.textPrimary}`}>
                    <span className="flex items-center gap-1">
                      <Users className={`w-4 h-4 ${ui.iconColor}`} />
                      {group.memberCount} anggota
                    </span>
                    <span className="flex items-center gap-1 font-bold text-red-400">
                      <Flag className="w-4 h-4" />
                      {group.reportCount} laporan
                    </span>
                  </div>
                  {group.description && (
                    <p className={`text-[16px] leading-snug pt-1 break-words ${ui.textPrimary}`}>
                      {group.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-3.5 pb-3.5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busyId === group.id}
                  onClick={() => handleReactivate(group)}
                  className="min-h-[44px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-[#FFFFFF] text-[16px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Aktifkan</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === group.id}
                  onClick={() => handleBlock(group)}
                  className="min-h-[44px] px-3 rounded-xl bg-red-700 hover:bg-red-600 text-[#FFFFFF] text-[16px] font-bold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                >
                  <Ban className="w-5 h-5 shrink-0" />
                  <span>Blokir</span>
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
};
