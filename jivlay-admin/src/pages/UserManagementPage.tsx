import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import {
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatTimestamp,
} from '../components/AdminUI';
import { fetchCollectionCountSafe, fetchCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

type UserTab = 'pengguna' | 'social' | 'engagement';

export const UserManagementPage: React.FC = () => {
  const { canAccessModule, isDemoMode, demoData } = useAdminAuth();
  const allowed = canAccessModule('user_management');

  const [activeTab, setActiveTab] = useState<UserTab>('pengguna');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pengguna, setPengguna] = useState<GenericFirestoreDoc[]>([]);
  const [usersCol, setUsersCol] = useState<GenericFirestoreDoc[]>([]);
  const [posts, setPosts] = useState<GenericFirestoreDoc[]>([]);
  const [comments, setComments] = useState<GenericFirestoreDoc[]>([]);
  const [counts, setCounts] = useState({
    followers: 0,
    shares: 0,
    likes: 0,
    notifications: 0,
    settings: 0,
  });

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setPengguna(demoData.users);
      setUsersCol([]);
      setPosts([]);
      setComments([]);
      setCounts({ followers: 0, shares: 0, likes: 0, notifications: 0, settings: 0 });
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [
      penggunaRes,
      usersRes,
      postinganRes,
      postsRes,
      komentarRes,
      commentsRes,
      followersCnt,
      sharesCnt,
      likeCnt,
      likesCnt,
      notifCnt,
      settingsCnt,
    ] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('pengguna', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('users', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('postingan', { maxLimit: 80 }),
      fetchCollectionSafe<GenericFirestoreDoc>('posts', { maxLimit: 80 }),
      fetchCollectionSafe<GenericFirestoreDoc>('komentar', { maxLimit: 80 }),
      fetchCollectionSafe<GenericFirestoreDoc>('comments', { maxLimit: 80 }),
      fetchCollectionCountSafe('followers'),
      fetchCollectionCountSafe('shares'),
      fetchCollectionCountSafe('like'),
      fetchCollectionCountSafe('likes'),
      fetchCollectionCountSafe('notifikasi'),
      fetchCollectionCountSafe('user_settings'),
    ]);

    setPengguna(penggunaRes.items);
    setUsersCol(usersRes.items);
    setPosts([...postinganRes.items, ...postsRes.items]);
    setComments([...komentarRes.items, ...commentsRes.items]);
    setCounts({
      followers: followersCnt,
      shares: sharesCnt,
      likes: likeCnt + likesCnt,
      notifications: notifCnt,
      settings: settingsCnt,
    });
    setErrorMsg(penggunaRes.error || usersRes.error || null);
    setLoading(false);
  }, [allowed, demoData.users, isDemoMode]);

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
            User Management &amp; Aktivitas Sosial
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pemantauan terpusat koleksi aplikasi JIVLAY: /pengguna, /users, /postingan, /posts, /komentar, /like, /shares, /followers, /notifikasi, dan /user_settings.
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

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Total Akun Pengguna" value={combinedUsers.length} sublabel="/pengguna + /users" />
        <MetricCard label="Postingan Feed" value={posts.length} sublabel="/postingan + /posts" />
        <MetricCard label="Komentar & Like" value={`${comments.length} / ${counts.likes}`} sublabel="/komentar + /like" />
        <MetricCard label="Followers & Share" value={`${counts.followers} / ${counts.shares}`} sublabel={`Notif: ${counts.notifications} · Set: ${counts.settings}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'pengguna' as UserTab, label: `Akun Pengguna (${combinedUsers.length})` },
            { id: 'social' as UserTab, label: `Postingan & Feed (${posts.length})` },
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
                  <th className="p-3.5">Username</th>
                  <th className="p-3.5">Lokasi</th>
                  <th className="p-3.5">Statistik</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Diperbarui</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3.5">
                      <p className="font-semibold text-white">{String(u.name || u.displayName || 'Tanpa Nama')}</p>
                      <p className="text-[11px] font-mono-num text-slate-400">{u.id}</p>
                    </td>
                    <td className="p-3.5 text-violet-300">@{String(u.username || '-')}</td>
                    <td className="p-3.5 text-slate-300">{String(u.location || '-')}</td>
                    <td className="p-3.5 font-mono-num text-slate-300">
                      {String(u.postsCount ?? 0)} post · {String(u.followersCount ?? 0)} pengikut
                    </td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={String(u.accountStatus || 'active').toUpperCase()}
                        tone={u.accountStatus === 'banned' || u.accountStatus === 'suspended' ? 'danger' : 'success'}
                      />
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(u.updatedAt || u.createdAt)}</td>
                  </tr>
                ))}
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
            description="Konten feed dari koleksi postingan dan posts aplikasi JIVLAY akan ditampilkan di sini untuk pemantauan."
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
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {posts.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3.5 font-semibold text-white">{String(p.authorName || p.authorId || '-')}</td>
                    <td className="p-3.5 uppercase text-violet-300">{String(p.type || 'text')}</td>
                    <td className="p-3.5 text-slate-300 max-w-md truncate">{String(p.content || '-')}</td>
                    <td className="p-3.5 font-mono-num text-slate-300">
                      {String(p.likesCount ?? 0)} suka · {String(p.commentsCount ?? 0)} komen · {String(p.sharesCount ?? 0)} bagi
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(p.createdAt)}</td>
                  </tr>
                ))}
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
                  <tr key={c.id}>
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
    </div>
  );
};
