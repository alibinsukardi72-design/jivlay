import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  FileText,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../../config/firebase';

const ADMIN_OWNER_EMAIL = 'alibinsukardi72@gmail.com';

interface GenericRow {
  id: string;
  __col: string;
  [key: string]: unknown;
}

type AdminTab = 'users' | 'posts' | 'reports';

export const StandaloneAdminPage: React.FC = () => {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('users');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'user' | 'post';
    id: string;
    col: string;
    label: string;
  } | null>(null);

  const [usersList, setUsersList] = useState<GenericRow[]>([]);
  const [postsList, setPostsList] = useState<GenericRow[]>([]);
  const [reportsList, setReportsList] = useState<GenericRow[]>([]);

  const checkAdminRole = useCallback(async (u: FirebaseUser | null) => {
    if (!u || !db) {
      setIsAdmin(false);
      return;
    }
    const lowerEmail = (u.email || '').toLowerCase();
    if (lowerEmail === ADMIN_OWNER_EMAIL && u.emailVerified) {
      setIsAdmin(true);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'admin_users', u.uid));
      if (snap.exists() && snap.data()?.status === 'active') {
        setIsAdmin(true);
        return;
      }
    } catch {
      // ignore read failure and fall through to deny
    }
    setIsAdmin(false);
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      void checkAdminRole(nextUser).finally(() => setAuthLoading(false));
    });
    return unsub;
  }, [checkAdminRole]);

  const fetchSafe = useCallback(async (colName: string, maxRows = 120): Promise<GenericRow[]> => {
    if (!db) return [];
    try {
      const snap = await getDocs(query(collection(db, colName), limit(maxRows)));
      return snap.docs.map((d) => ({ id: d.id, __col: colName, ...d.data() }));
    } catch {
      return [];
    }
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!isAdmin || !db) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const [pengguna, users, postingan, posts, videos, laporan, userReports] = await Promise.all([
        fetchSafe('pengguna'),
        fetchSafe('users'),
        fetchSafe('postingan'),
        fetchSafe('posts'),
        fetchSafe('videos'),
        fetchSafe('laporan'),
        fetchSafe('user_reports'),
      ]);
      setUsersList([...pengguna, ...users]);
      setPostsList([...postingan, ...posts, ...videos]);
      setReportsList([...laporan, ...userReports]);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal memuat data admin.');
    } finally {
      setLoadingData(false);
    }
  }, [fetchSafe, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadDashboardData();
    }
  }, [isAdmin, loadDashboardData]);

  const logAdminAction = useCallback(
    async (action: string, targetCollection: string, targetId: string) => {
      if (!db || !user) return;
      try {
        await addDoc(collection(db, 'admin_logs'), {
          action,
          actorUid: user.uid,
          actorRole: 'super_admin',
          targetCollection,
          targetId,
          createdAt: serverTimestamp(),
        });
      } catch {
        // non-blocking
      }
    },
    [user]
  );

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth) {
      setAuthError('Konfigurasi Firebase belum tersedia.');
      return;
    }
    setAuthError(null);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Email atau kata sandi tidak valid.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!auth || !googleProvider) {
      setAuthError('Login Google belum tersedia.');
      return;
    }
    setAuthError(null);
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (auth) await signOut(auth);
    setEmail('');
    setPassword('');
    setStatusMsg(null);
  };

  const handleToggleBlock = async (row: GenericRow) => {
    if (!db) return;
    const isBlocked = row.accountStatus === 'banned' || row.accountStatus === 'suspended';
    const nextStatus = isBlocked ? 'active' : 'banned';
    setActingId(row.id);
    setStatusMsg(null);
    try {
      await updateDoc(doc(db, row.__col, row.id), {
        accountStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(nextStatus === 'banned' ? 'USER_BLOCKED' : 'USER_UNBLOCKED', row.__col, row.id);
      setStatusMsg(
        nextStatus === 'banned'
          ? `Pengguna ${String(row.name || row.id)} diblokir.`
          : `Pengguna ${String(row.name || row.id)} diaktifkan kembali.`
      );
      await loadDashboardData();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal mengubah status pengguna.');
    } finally {
      setActingId(null);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!db || !confirmDelete) return;
    setActingId(confirmDelete.id);
    setStatusMsg(null);
    try {
      await deleteDoc(doc(db, confirmDelete.col, confirmDelete.id));
      await logAdminAction(
        confirmDelete.kind === 'user' ? 'USER_DELETED' : 'POST_DELETED',
        confirmDelete.col,
        confirmDelete.id
      );
      setStatusMsg(`${confirmDelete.label} berhasil dihapus.`);
      setConfirmDelete(null);
      await loadDashboardData();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setActingId(null);
    }
  };

  const handleResolveReport = async (row: GenericRow) => {
    if (!db || !user) return;
    setActingId(row.id);
    setStatusMsg(null);
    try {
      await updateDoc(doc(db, row.__col, row.id), {
        status: 'resolved',
        resolvedBy: user.email || user.uid,
        resolvedAt: serverTimestamp(),
      });
      await logAdminAction('REPORT_RESOLVED', row.__col, row.id);
      setStatusMsg(`Laporan ${row.id} ditandai selesai.`);
      await loadDashboardData();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal menyelesaikan laporan.');
    } finally {
      setActingId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-[#050817] text-white flex items-center justify-center p-6">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-4 text-sm text-slate-200">
          Memverifikasi sesi halaman /admin...
        </div>
      </div>
    );
  }

  // Logged out -> Admin Login page ONLY (no redirect to main app login)
  if (!user) {
    return (
      <div className="min-h-screen w-full bg-[#050817] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b1026] p-6 sm:p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="JIVLAY Admin"
              className="w-11 h-11 rounded-xl border border-violet-400/40 object-cover"
            />
            <div>
              <h1 className="text-lg font-bold tracking-wide text-white">Login Admin JIVLAY</h1>
              <p className="text-xs text-slate-400">Halaman terpisah khusus administrator (/admin)</p>
            </div>
          </div>

          {!isFirebaseConfigured && (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
              Konfigurasi Firebase belum ditemukan.
            </div>
          )}

          {authError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Admin</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alibinsukardi72@gmail.com"
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#050817] pl-10 pr-3.5 text-sm text-white outline-none focus:border-violet-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-[#050817] pl-10 pr-3.5 text-sm text-white outline-none focus:border-violet-400"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Memeriksa Akun...' : 'Masuk Admin'}
            </button>
          </form>

          {isFirebaseConfigured && (
            <>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                <span>atau</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleLogin()}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.1] text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-violet-300" />
                <span>Masuk dengan Google</span>
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // Logged in but NOT admin -> exact "Akses Ditolak - Hanya Admin" screen, NO redirect
  if (!isAdmin) {
    return (
      <div className="min-h-screen w-full bg-[#050817] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0b1026] p-7 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-rose-300" />
          </div>
          <h1 className="text-xl font-bold text-rose-200">Akses Ditolak - Hanya Admin</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Akun <span className="font-semibold text-white">{user.email || user.uid}</span> tidak memiliki hak akses administrator untuk membuka halaman <code className="text-violet-300">/admin</code>.
          </p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full min-h-[42px] rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-sm font-semibold text-white cursor-pointer"
          >
            Keluar &amp; Ganti Akun Admin
          </button>
        </div>
      </div>
    );
  }

  // Authenticated as Ali Sukardi / Active Admin -> Isolated Admin Dashboard
  return (
    <div className="min-h-screen w-full bg-[#050817] text-white overflow-x-auto">
      <div className="min-w-[1100px] max-w-[1440px] mx-auto p-6 space-y-6">
        <header className="rounded-2xl border border-white/10 bg-[#0b1026] px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="JIVLAY Admin"
              className="w-10 h-10 rounded-xl border border-violet-400/40 object-cover"
            />
            <div>
              <h1 className="text-lg font-bold text-white">Dasbor Admin JIVLAY</h1>
              <p className="text-xs text-slate-400">
                Masuk sebagai <span className="text-violet-300 font-semibold">{user.displayName || user.email}</span> ({user.email})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadDashboardData()}
              className="min-h-[38px] px-3.5 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[38px] px-3.5 rounded-xl border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 text-xs font-semibold text-rose-200 flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar Admin</span>
            </button>
          </div>
        </header>

        {dataError && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {dataError}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
            {statusMsg}
          </div>
        )}

        <section className="grid grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/10 bg-[#0b1026] p-5 space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Users className="w-4 h-4 text-violet-300" />
              <span>Total Pengguna</span>
            </div>
            <p className="text-3xl font-bold text-white tabular-nums">{usersList.length}</p>
            <p className="text-[11px] text-slate-500">Koleksi /pengguna &amp; /users</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0b1026] p-5 space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <FileText className="w-4 h-4 text-sky-300" />
              <span>Total Postingan &amp; Konten</span>
            </div>
            <p className="text-3xl font-bold text-white tabular-nums">{postsList.length}</p>
            <p className="text-[11px] text-slate-500">Koleksi /postingan, /posts &amp; /videos</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0b1026] p-5 space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldAlert className="w-4 h-4 text-amber-300" />
              <span>Total Laporan</span>
            </div>
            <p className="text-3xl font-bold text-white tabular-nums">{reportsList.length}</p>
            <p className="text-[11px] text-slate-500">Koleksi /laporan &amp; /user_reports</p>
          </div>
        </section>

        <div className="flex gap-2">
          {[
            { id: 'users' as AdminTab, label: `Daftar User (${usersList.length})` },
            { id: 'posts' as AdminTab, label: `Moderasi Konten (${postsList.length})` },
            { id: 'reports' as AdminTab, label: `Laporan (${reportsList.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === t.id
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                  : 'border border-white/10 bg-[#0b1026] text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <section className="rounded-2xl border border-white/10 bg-[#0b1026] overflow-hidden">
          {tab === 'users' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-4">Nama / ID</th>
                  <th className="p-4">Username / Email</th>
                  <th className="p-4">Koleksi</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {usersList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      Belum ada data pengguna ditemukan.
                    </td>
                  </tr>
                ) : (
                  usersList.map((u) => {
                    const isBlocked = u.accountStatus === 'banned' || u.accountStatus === 'suspended';
                    const displayLabel = String(u.name || u.displayName || u.id);
                    return (
                      <tr key={`${u.__col}-${u.id}`}>
                        <td className="p-4">
                          <p className="font-semibold text-white">{displayLabel}</p>
                          <p className="text-[11px] text-slate-500">{u.id}</p>
                        </td>
                        <td className="p-4 text-slate-300">
                          {u.username ? `@${String(u.username)}` : '-'}
                          {u.email ? <span className="block text-[11px] text-slate-500">{String(u.email)}</span> : null}
                        </td>
                        <td className="p-4 text-violet-300">/{u.__col}</td>
                        <td className="p-4">
                          <span className={`font-semibold ${isBlocked ? 'text-rose-300' : 'text-emerald-300'}`}>
                            {isBlocked ? 'DIBLOKIR' : 'AKTIF'}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={actingId === u.id}
                              onClick={() => void handleToggleBlock(u)}
                              className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                isBlocked
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                  : 'bg-amber-600 hover:bg-amber-500 text-white'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{isBlocked ? 'Aktifkan' : 'Blokir'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={actingId === u.id}
                              onClick={() =>
                                setConfirmDelete({ kind: 'user', id: u.id, col: u.__col, label: displayLabel })
                              }
                              className="min-h-[32px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {tab === 'posts' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-4">Penulis</th>
                  <th className="p-4">Koleksi</th>
                  <th className="p-4">Konten</th>
                  <th className="p-4 text-right">Moderasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {postsList.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-slate-400">
                      Belum ada postingan atau video ditemukan.
                    </td>
                  </tr>
                ) : (
                  postsList.map((p) => (
                    <tr key={`${p.__col}-${p.id}`}>
                      <td className="p-4 font-semibold text-white">{String(p.authorName || p.authorId || p.id)}</td>
                      <td className="p-4 text-violet-300">/{p.__col}</td>
                      <td className="p-4 text-slate-300 max-w-lg truncate">
                        {String(p.content || p.caption || p.title || '-')}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          disabled={actingId === p.id}
                          onClick={() =>
                            setConfirmDelete({
                              kind: 'post',
                              id: p.id,
                              col: p.__col,
                              label: String(p.authorName || p.id),
                            })
                          }
                          className="min-h-[32px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus Konten</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === 'reports' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-4">ID / Koleksi</th>
                  <th className="p-4">Kategori</th>
                  <th className="p-4">Deskripsi</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {reportsList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      Belum ada laporan masuk.
                    </td>
                  </tr>
                ) : (
                  reportsList.map((r) => {
                    const done = r.status === 'resolved' || r.status === 'closed';
                    return (
                      <tr key={`${r.__col}-${r.id}`}>
                        <td className="p-4">
                          <p className="text-white">{r.id}</p>
                          <p className="text-[11px] text-slate-500">/{r.__col}</p>
                        </td>
                        <td className="p-4 text-violet-300">{String(r.category || r.targetType || 'pelanggaran')}</td>
                        <td className="p-4 text-slate-300 max-w-md truncate">
                          {String(r.description || r.reason || '-')}
                        </td>
                        <td className="p-4">
                          <span className={`font-semibold ${done ? 'text-emerald-300' : 'text-amber-300'}`}>
                            {done ? 'SELESAI' : 'PROSES'}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          {!done ? (
                            <button
                              type="button"
                              disabled={actingId === r.id}
                              onClick={() => void handleResolveReport(r)}
                              className="min-h-[32px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Selesaikan</span>
                            </button>
                          ) : (
                            <span className="text-emerald-300 text-[11px]">Sudah ditangani</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b1026] p-6 space-y-4">
            <h2 className="text-base font-bold text-white">
              Konfirmasi Hapus {confirmDelete.kind === 'user' ? 'User' : 'Konten'}
            </h2>
            <p className="text-xs text-slate-300">
              Yakin menghapus permanen <span className="font-semibold text-white">{confirmDelete.label}</span> dari <code className="text-violet-300">/{confirmDelete.col}</code>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[38px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={actingId === confirmDelete.id}
                onClick={() => void handleDeleteConfirmed()}
                className="min-h-[38px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {actingId === confirmDelete.id ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
