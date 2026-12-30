import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Ban, CheckCircle2, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, increment, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AdminModal,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatTimestamp,
} from '../components/AdminUI';
import { db } from '../config/firebase';
import { fetchCollectionCountSafe, fetchCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

type UserTab = 'pengguna' | 'social' | 'reports' | 'engagement';

interface TaggedDoc extends GenericFirestoreDoc {
  __sourceCollection: string;
}

export const UserManagementPage: React.FC = () => {
  const { canAccessModule, adminProfile, showToast } = useAdminAuth();
  const isSuperAdmin = adminProfile?.role === 'super_admin';
  const allowed = canAccessModule('user_management');

  const [activeTab, setActiveTab] = useState<UserTab>('pengguna');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pengguna, setPengguna] = useState<TaggedDoc[]>([]);
  const [usersCol, setUsersCol] = useState<TaggedDoc[]>([]);
  const [posts, setPosts] = useState<TaggedDoc[]>([]);
  const [reports, setReports] = useState<TaggedDoc[]>([]);
  const [comments, setComments] = useState<TaggedDoc[]>([]);
  const [counts, setCounts] = useState({
    followers: 0,
    shares: 0,
    likes: 0,
    notifications: 0,
    settings: 0,
  });

  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<{
    kind: 'user' | 'post';
    id: string;
    label: string;
    collectionName: string;
  } | null>(null);

  const [moderationTarget, setModerationTarget] = useState<{
    user: TaggedDoc;
    action: 'warn' | 'suspend' | 'ban' | 'activate';
  } | null>(null);
  const [moderationReason, setModerationReason] = useState('');

  const writeAudit = useCallback(
    async (
      action: string,
      targetCollection: string,
      targetId: string,
      oldValue?: Record<string, unknown> | null,
      newValue?: Record<string, unknown> | null,
      reason?: string
    ) => {
      if (!db) return;
      try {
        await addDoc(collection(db, 'admin_logs'), {
          action,
          actorUid: adminProfile?.uid || 'admin',
          actorEmail: adminProfile?.email || '',
          actorRole: adminProfile?.role || 'moderator',
          targetCollection,
          targetId,
          oldValue: oldValue ?? null,
          newValue: newValue ?? null,
          reason: (reason || '').slice(0, 500),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking log
      }
    },
    [adminProfile?.email, adminProfile?.role, adminProfile?.uid]
  );

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);

    const [
      penggunaRes,
      usersRes,
      postinganRes,
      postsRes,
      laporanRes,
      userReportsRes,
      komentarRes,
      commentsRes,
      followersCnt,
      sharesCnt,
      likeCnt,
      likesCnt,
      notifCnt,
      notificationsCnt,
      messagesCnt,
      settingsCnt,
    ] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('pengguna', { maxLimit: 150 }),
      fetchCollectionSafe<GenericFirestoreDoc>('users', { maxLimit: 150 }),
      fetchCollectionSafe<GenericFirestoreDoc>('postingan', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('posts', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('laporan', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('user_reports', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('komentar', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('comments', { maxLimit: 100 }),
      fetchCollectionCountSafe('followers'),
      fetchCollectionCountSafe('shares'),
      fetchCollectionCountSafe('like'),
      fetchCollectionCountSafe('likes'),
      fetchCollectionCountSafe('notifikasi'),
      fetchCollectionCountSafe('notifications'),
      fetchCollectionCountSafe('messages'),
      fetchCollectionCountSafe('user_settings'),
    ]);
    void notificationsCnt;
    void messagesCnt;

    setPengguna(penggunaRes.items.map((x) => ({ ...x, __sourceCollection: 'pengguna' })));
    setUsersCol(usersRes.items.map((x) => ({ ...x, __sourceCollection: 'users' })));
    setPosts([
      ...postinganRes.items.map((x) => ({ ...x, __sourceCollection: 'postingan' })),
      ...postsRes.items.map((x) => ({ ...x, __sourceCollection: 'posts' })),
    ]);
    setReports([
      ...laporanRes.items.map((x) => ({ ...x, __sourceCollection: 'laporan' })),
      ...userReportsRes.items.map((x) => ({ ...x, __sourceCollection: 'user_reports' })),
    ]);
    setComments([
      ...komentarRes.items.map((x) => ({ ...x, __sourceCollection: 'komentar' })),
      ...commentsRes.items.map((x) => ({ ...x, __sourceCollection: 'comments' })),
    ]);
    setCounts({
      followers: followersCnt,
      shares: sharesCnt,
      likes: likeCnt + likesCnt,
      notifications: notifCnt,
      settings: settingsCnt,
    });
    setErrorMsg(penggunaRes.error || usersRes.error || null);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="User Management"
        requiredRoles="Super Admin, Security Admin, Operational Admin, Moderator"
      />
    );
  }

  const handleExecuteModeration = async () => {
    if (!db || !moderationTarget || !adminProfile) return;
    const { user: userRow, action } = moderationTarget;
    const reason = moderationReason.trim();
    if (action !== 'activate' && !reason) {
      showToast('Alasan tindakan wajib diisi.');
      return;
    }

    const prevStatus = String(userRow.accountStatus || 'active');
    const nextStatus =
      action === 'warn'
        ? 'restricted'
        : action === 'suspend'
        ? 'suspended'
        : action === 'ban'
        ? 'banned'
        : 'active';

    setActingId(userRow.id);
    try {
      const payload: Record<string, unknown> = {
        accountStatus: nextStatus,
        moderationReason: reason || 'Diaktifkan kembali',
        moderatedBy: adminProfile.uid,
        moderatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (action === 'warn') {
        payload.warningCount = increment(1);
        payload.lastWarningReason = reason;
      }
      await updateDoc(doc(db, userRow.__sourceCollection, userRow.id), payload);
      await writeAudit(
        `USER_${action.toUpperCase()}`,
        userRow.__sourceCollection,
        userRow.id,
        { accountStatus: prevStatus },
        { accountStatus: nextStatus },
        reason || 'Diaktifkan kembali'
      );
      showToast(`Tindakan ${action} berhasil pada ${String(userRow.name || userRow.id)}.`);
      setModerationTarget(null);
      setModerationReason('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status pengguna.');
    } finally {
      setActingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    const { kind, id, label, collectionName } = confirmDeleteTarget;
    if (!db) return;

    setActingId(id);
    try {
      await deleteDoc(doc(db, collectionName, id));
      await writeAudit(kind === 'user' ? 'USER_DELETED' : 'POST_DELETED', collectionName, id);
      showToast(`${kind === 'user' ? 'Pengguna' : 'Postingan'} ${label} berhasil dihapus.`);
      setConfirmDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus data dari Firestore.');
    } finally {
      setActingId(null);
    }
  };

  const handleResolveReport = async (rep: TaggedDoc) => {
    if (!db) return;
    setActingId(rep.id);
    try {
      await updateDoc(doc(db, rep.__sourceCollection, rep.id), {
        status: 'resolved',
        resolvedBy: adminProfile?.email || adminProfile?.uid || 'admin',
        resolvedAt: serverTimestamp(),
      });
      await writeAudit('REPORT_RESOLVED', rep.__sourceCollection, rep.id);
      showToast(`Laporan ${rep.id} berhasil ditandai selesai.`);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui laporan.');
    } finally {
      setActingId(null);
    }
  };

  const combinedUsers = [...pengguna, ...usersCol];
  const q = searchTerm.trim().toLowerCase();
  const filteredUsers = combinedUsers.filter((u) => {
    if (!q) return true;
    return [u.id, u.name, u.username, u.email, u.location]
      .map((v) => String(v ?? '').toLowerCase())
      .some((s) => s.includes(q));
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            User Management, Moderasi Konten &amp; Laporan
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Kelola akun pengguna (blokir / aktifkan / hapus), moderasi postingan, dan tindak lanjut laporan dari /pengguna, /users, /postingan, /posts, /laporan, dan /user_reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Total Pengguna" value={combinedUsers.length} sublabel="/pengguna + /users" />
        <MetricCard label="Total Postingan" value={posts.length} sublabel="/postingan + /posts" />
        <MetricCard label="Total Laporan" value={reports.length} sublabel="/laporan + /user_reports" tone={reports.some((r) => r.status !== 'resolved') ? 'warning' : 'neutral'} />
        <MetricCard label="Komentar · Like · Follow" value={`${comments.length} · ${counts.likes} · ${counts.followers}`} sublabel={`Share: ${counts.shares} · Notif: ${counts.notifications}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'pengguna' as UserTab, label: `Daftar User (${combinedUsers.length})` },
            { id: 'social' as UserTab, label: `Moderasi Postingan (${posts.length})` },
            { id: 'reports' as UserTab, label: `Laporan (${reports.length})` },
            { id: 'engagement' as UserTab, label: `Komentar (${comments.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                activeTab === tab.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama, username, UID..."
            className="w-full min-h-[38px] rounded-xl crystal-input pl-9 pr-3 text-xs"
          />
        </div>
      </div>

      {activeTab === 'pengguna' && (
        filteredUsers.length === 0 ? (
          <EmptyCollectionState
            collectionName="pengguna / users"
            title="Belum Ada Data Pengguna Terbaca"
            description="Pengguna aplikasi JIVLAY yang masuk atau mendaftar akan otomatis muncul di daftar ini."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">Pengguna</th>
                  <th className="p-3.5">Username / Koleksi</th>
                  <th className="p-3.5">Lokasi</th>
                  <th className="p-3.5">Statistik</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredUsers.map((u) => {
                  const isBlocked = u.accountStatus === 'banned' || u.accountStatus === 'suspended';
                  const displayLabel = String(u.name || u.displayName || u.id);
                  return (
                    <tr key={`${u.__sourceCollection}-${u.id}`}>
                      <td className="p-3.5">
                        <p className="font-semibold text-white">{displayLabel}</p>
                        <p className="text-[11px] font-mono-num text-slate-400">{u.id}</p>
                      </td>
                      <td className="p-3.5">
                        <p className="text-violet-300">@{String(u.username || '-')}</p>
                        <p className="text-[10px] font-mono-num text-slate-500">/{u.__sourceCollection}</p>
                      </td>
                      <td className="p-3.5 text-slate-300">{String(u.location || '-')}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">
                        {String(u.postsCount ?? 0)} post · {String(u.followersCount ?? 0)} pengikut
                      </td>
                      <td className="p-3.5">
                        <SemanticStatusText
                          status={isBlocked ? 'DIBLOKIR' : String(u.accountStatus || 'AKTIF').toUpperCase()}
                          tone={isBlocked ? 'danger' : 'success'}
                        />
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                          <button
                            type="button"
                            disabled={actingId === u.id}
                            onClick={() => {
                              setModerationTarget({ user: u, action: 'warn' });
                              setModerationReason('');
                            }}
                            className="min-h-[30px] px-2 rounded-lg bg-sky-600/85 hover:bg-sky-500 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>Peringatkan</span>
                          </button>
                          <button
                            type="button"
                            disabled={actingId === u.id}
                            onClick={() => {
                              setModerationTarget({ user: u, action: isBlocked ? 'activate' : 'suspend' });
                              setModerationReason('');
                            }}
                            className={`min-h-[30px] px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                              isBlocked
                                ? 'bg-emerald-600/80 hover:bg-emerald-500 text-white'
                                : 'bg-amber-600/80 hover:bg-amber-500 text-white'
                            }`}
                          >
                            {isBlocked ? <ShieldCheck className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                            <span>{isBlocked ? 'Aktifkan' : 'Suspend'}</span>
                          </button>
                          {!isBlocked && (
                            <button
                              type="button"
                              disabled={actingId === u.id}
                              onClick={() => {
                                setModerationTarget({ user: u, action: 'ban' });
                                setModerationReason('');
                              }}
                              className="min-h-[30px] px-2 rounded-lg bg-rose-700/90 hover:bg-rose-600 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                            >
                              Ban
                            </button>
                          )}
                          {isSuperAdmin && (
                            <button
                              type="button"
                              disabled={actingId === u.id}
                              onClick={() =>
                                setConfirmDeleteTarget({
                                  kind: 'user',
                                  id: u.id,
                                  label: displayLabel,
                                  collectionName: u.__sourceCollection,
                                })
                              }
                              className="min-h-[30px] px-2 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-[11px] font-semibold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {activeTab === 'social' && (
        posts.length === 0 ? (
          <EmptyCollectionState
            collectionName="postingan / posts"
            title="Belum Ada Postingan"
            description="Konten feed dari koleksi postingan dan posts aplikasi JIVLAY akan ditampilkan di sini untuk moderasi."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">Penulis</th>
                  <th className="p-3.5">Tipe</th>
                  <th className="p-3.5">Konten</th>
                  <th className="p-3.5">Interaksi</th>
                  <th className="p-3.5">Waktu</th>
                  <th className="p-3.5 text-right">Moderasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {posts.map((p) => (
                  <tr key={`${p.__sourceCollection}-${p.id}`}>
                    <td className="p-3.5 font-semibold text-white">{String(p.authorName || p.authorId || '-')}</td>
                    <td className="p-3.5 uppercase text-violet-300">{String(p.type || 'text')}</td>
                    <td className="p-3.5 text-slate-300 max-w-md truncate">{String(p.content || '-')}</td>
                    <td className="p-3.5 font-mono-num text-slate-300">
                      {String(p.likesCount ?? 0)} suka · {String(p.commentsCount ?? 0)} komen · {String(p.sharesCount ?? 0)} bagi
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(p.createdAt)}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        disabled={actingId === p.id}
                        onClick={() =>
                          setConfirmDeleteTarget({
                            kind: 'post',
                            id: p.id,
                            label: String(p.authorName || p.id),
                            collectionName: p.__sourceCollection,
                          })
                        }
                        className="min-h-[32px] px-2.5 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Konten</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {activeTab === 'reports' && (
        reports.length === 0 ? (
          <EmptyCollectionState
            collectionName="laporan / user_reports"
            title="Belum Ada Laporan Masuk"
            description="Laporan pelanggaran dari pengguna JIVLAY akan tampil di sini untuk ditinjau dan diselesaikan."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">ID / Koleksi</th>
                  <th className="p-3.5">Kategori</th>
                  <th className="p-3.5">Keterangan</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {reports.map((r) => {
                  const isDone = r.status === 'resolved' || r.status === 'closed';
                  return (
                    <tr key={`${r.__sourceCollection}-${r.id}`}>
                      <td className="p-3.5">
                        <p className="font-mono-num text-white">{r.id}</p>
                        <p className="text-[10px] text-slate-500">/{r.__sourceCollection}</p>
                      </td>
                      <td className="p-3.5 text-violet-300">{String(r.category || r.targetType || 'pelanggaran')}</td>
                      <td className="p-3.5 text-slate-300 max-w-md truncate">{String(r.description || r.reason || '-')}</td>
                      <td className="p-3.5">
                        <SemanticStatusText
                          status={String(r.status || 'open').toUpperCase()}
                          tone={isDone ? 'success' : 'warning'}
                        />
                      </td>
                      <td className="p-3.5 text-right">
                        {!isDone ? (
                          <button
                            type="button"
                            disabled={actingId === r.id}
                            onClick={() => void handleResolveReport(r)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Selesaikan</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-emerald-300">Selesai</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {activeTab === 'engagement' && (
        comments.length === 0 ? (
          <EmptyCollectionState
            collectionName="komentar / comments"
            title="Belum Ada Komentar"
            description="Komentar terbaru dari pengguna aplikasi JIVLAY akan muncul di sini."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">Pengirim</th>
                  <th className="p-3.5">ID Post</th>
                  <th className="p-3.5">Isi Komentar</th>
                  <th className="p-3.5">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {comments.map((c) => (
                  <tr key={`${c.__sourceCollection}-${c.id}`}>
                    <td className="p-3.5 font-semibold text-white">{String(c.authorName || c.authorId || '-')}</td>
                    <td className="p-3.5 font-mono-num text-violet-300">{String(c.postId || '-')}</td>
                    <td className="p-3.5 text-slate-300 max-w-lg truncate">{String(c.text || '-')}</td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      <AdminModal
        open={Boolean(confirmDeleteTarget)}
        title={`Konfirmasi Hapus ${confirmDeleteTarget?.kind === 'user' ? 'Pengguna' : 'Postingan'}`}
        onClose={() => setConfirmDeleteTarget(null)}
      >
        {confirmDeleteTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-300 leading-relaxed">
              Yakin ingin menghapus permanen{' '}
              <span className="font-semibold text-white">{confirmDeleteTarget.label}</span> dari koleksi{' '}
              <code className="text-violet-300">/{confirmDeleteTarget.collectionName}</code>? Tindakan ini akan dicatat ke log audit admin.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className="min-h-[38px] px-4 rounded-xl crystal-subtle text-slate-300 font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actingId === confirmDeleteTarget.id}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[38px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {actingId === confirmDeleteTarget.id ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(moderationTarget)}
        title={`Tindakan Moderasi: ${moderationTarget?.action.toUpperCase() || ''}`}
        onClose={() => setModerationTarget(null)}
      >
        {moderationTarget && (
          <div className="space-y-3 text-xs">
            <p className="text-slate-300">
              Terapkan tindakan <strong className="text-white uppercase">{moderationTarget.action}</strong> pada akun{' '}
              <strong className="text-violet-300">{String(moderationTarget.user.name || moderationTarget.user.id)}</strong>.
            </p>
            <div>
              <label className="block text-slate-300 mb-1">Alasan Tindakan (Wajib untuk Audit Log)</label>
              <input
                type="text"
                value={moderationReason}
                onChange={(e) => setModerationReason(e.target.value)}
                placeholder="Misal: spam / melanggar aturan komunitas"
                className="w-full min-h-[38px] rounded-xl crystal-input px-3"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModerationTarget(null)}
                className="min-h-[38px] px-4 rounded-xl crystal-subtle text-slate-300 font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actingId === moderationTarget.user.id || (moderationTarget.action !== 'activate' && !moderationReason.trim())}
                onClick={() => void handleExecuteModeration()}
                className="min-h-[38px] px-4 rounded-xl aurora-btn text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {actingId === moderationTarget.user.id ? 'Memproses...' : 'Konfirmasi Tindakan'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
