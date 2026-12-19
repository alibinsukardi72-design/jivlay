import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Edit3,
  EyeOff,
  Flag,
  History,
  Lock,
  MessageCircle,
  PlaySquare,
  Settings,
  ShieldAlert,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  Avatar,
  DemoNoticeBanner,
  SmartImage,
  TopBar,
} from '../../components/shared/AppUI';
import {
  WilayahCascadingSelect,
  type WilayahSelection,
} from '../../components/shared/WilayahCascadingSelect';
import { formatRupiah } from '../../data/demoData';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';

export const ProfileScreen: React.FC = () => {
  const {
    currentUser,
    posts,
    videos,
    products,
    navigate,
    setActiveVideoId,
    settings,
  } = useApp();
  const lang = settings.language;

  const [activeTab, setActiveTab] = useState<'posts' | 'videos' | 'selling' | 'favorites'>('posts');

  const myPosts = useMemo(
    () => posts.filter((p) => p.authorId === currentUser.id),
    [currentUser.id, posts]
  );
  const myVideos = useMemo(
    () => videos.filter((v) => v.creatorId === currentUser.id),
    [currentUser.id, videos]
  );
  const myProducts = useMemo(
    () => products.filter((p) => p.sellerId === currentUser.id),
    [currentUser.id, products]
  );
  const favProducts = useMemo(() => products.filter((p) => p.isFavorite), [products]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <header className="absolute top-0 left-0 right-0 z-30 pt-safe pl-safe pr-safe bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
          <h1 className="font-display text-base sm:text-lg font-bold text-white truncate pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]">
            @{currentUser.username}
          </h1>
          <div className="flex items-center gap-1.5 pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]">
            <button
              type="button"
              onClick={() => navigate({ screen: 'profile-activity' })}
              aria-label={pickText(lang, 'Riwayat aktivitas', 'Activity history')}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all"
            >
              <History className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-privacy' })}
              aria-label={pickText(lang, 'Pengaturan privasi', 'Privacy settings')}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all"
            >
              <Lock className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings' })}
              aria-label={pickText(lang, 'Pengaturan', 'Settings')}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.5rem)] pb-24 lg:pb-10 pl-safe pr-safe">
        <div className="w-full px-3 sm:px-5 py-4 space-y-5">
          {/* Profile Header Card */}
          <section className="rounded-3xl crystal-glass p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar user={currentUser} size="xl" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-xl font-bold text-white truncate">
                      {currentUser.name}
                    </h2>
                    {currentUser.isVerifiedAccount && (
                      <BadgeCheck className="w-5 h-5 text-cyan-300 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    @{currentUser.username} · {currentUser.location}
                    {settings.privateAccount ? ` · ${pickText(lang, 'Akun Privat', 'Private Account')}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'profile-edit' })}
                  className="min-h-[42px] px-4 rounded-xl crystal-glass text-xs font-semibold text-white hover:bg-white/[0.08] flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-violet-300" />
                  <span>{pickText(lang, 'Edit Profil', 'Edit Profile')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'settings' })}
                  className="min-h-[42px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white"
                >
                  {pickText(lang, 'Pengaturan', 'Settings')}
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{currentUser.bio}</p>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.08] text-center">
              <div className="p-2 rounded-xl bg-white/[0.03]">
                <p className="font-mono-num text-lg font-bold text-white">
                  {currentUser.followersCount}
                </p>
                <p className="text-xs text-slate-400">{pickText(lang, 'Pengikut', 'Followers')}</p>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03]">
                <p className="font-mono-num text-lg font-bold text-white">
                  {currentUser.followingCount}
                </p>
                <p className="text-xs text-slate-400">{pickText(lang, 'Mengikuti', 'Following')}</p>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.03]">
                <p className="font-mono-num text-lg font-bold text-white">
                  {currentUser.postsCount}
                </p>
                <p className="text-xs text-slate-400">{pickText(lang, 'Postingan', 'Posts')}</p>
              </div>
            </div>
          </section>

          {/* Tabs */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl crystal-glass">
            {[
              { id: 'posts' as const, label: pickText(lang, 'Postingan', 'Posts') },
              { id: 'videos' as const, label: pickText(lang, 'Video', 'Videos') },
              { id: 'selling' as const, label: pickText(lang, 'Dijual', 'Selling') },
              { id: 'favorites' as const, label: pickText(lang, 'Favorit', 'Saved') },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === t.id ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {activeTab === 'posts' && (
            <div className="space-y-3">
              {myPosts.length === 0 ? (
                <div className="rounded-2xl crystal-glass p-6 text-center space-y-3">
                  <p className="text-sm text-slate-400">Anda belum membuat postingan di sesi ini.</p>
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'create-post' })}
                    className="min-h-[42px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white"
                  >
                    Buat Postingan Pertama
                  </button>
                </div>
              ) : (
                myPosts.map((p) => (
                  <div key={p.id} className="rounded-2xl crystal-glass p-4 space-y-2">
                    <p className="text-xs text-slate-400">{p.timestamp}</p>
                    <p className="text-sm text-slate-200">{p.content}</p>
                    {p.imageUrl && (
                      <SmartImage src={p.imageUrl} alt="Postingan saya" className="w-full max-h-64 rounded-xl object-cover" />
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'videos' && (
            <div className="space-y-3">
              {myVideos.length === 0 ? (
                <div className="rounded-2xl crystal-glass p-6 text-center space-y-3">
                  <PlaySquare className="w-7 h-7 text-violet-300 mx-auto" />
                  <p className="text-sm text-slate-400">Belum ada video pendek milik Anda.</p>
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'video-upload' })}
                    className="min-h-[42px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white"
                  >
                    Unggah Video 60 Detik
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                  {myVideos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setActiveVideoId(v.id);
                        navigate({ screen: 'video', params: { videoId: v.id } });
                      }}
                      className="rounded-2xl overflow-hidden crystal-glass text-left"
                    >
                      <div className="aspect-[9/14] relative">
                        <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                        <div className="absolute bottom-2.5 left-2.5 right-2.5">
                          <p className="text-xs font-semibold text-white line-clamp-2">{v.title}</p>
                          <p className="font-mono-num text-[11px] text-violet-300">{v.durationSec}d</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'selling' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'market-create' })}
                  className="min-h-[40px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white"
                >
                  + Pasang Iklan Baru
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {myProducts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate({ screen: 'market-detail', params: { productId: item.id } })}
                    className="rounded-2xl crystal-glass overflow-hidden text-left"
                  >
                    <SmartImage src={item.images[0]} alt={item.title} className="w-full aspect-[4/3] object-cover" />
                    <div className="p-3 space-y-1">
                      <p className="text-xs font-semibold text-white line-clamp-1">{item.title}</p>
                      <p className="font-mono-num text-xs font-bold text-violet-300">{formatRupiah(item.price)}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'favorites' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {favProducts.length === 0 ? (
                <div className="col-span-full rounded-2xl crystal-glass p-6 text-center text-sm text-slate-400">
                  Belum ada produk favorit.
                </div>
              ) : (
                favProducts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate({ screen: 'market-detail', params: { productId: item.id } })}
                    className="rounded-2xl crystal-glass overflow-hidden text-left"
                  >
                    <SmartImage src={item.images[0]} alt={item.title} className="w-full aspect-[4/3] object-cover" />
                    <div className="p-3 space-y-1">
                      <p className="text-xs font-semibold text-white line-clamp-1">{item.title}</p>
                      <p className="font-mono-num text-xs font-bold text-violet-300">{formatRupiah(item.price)}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const EditProfileScreen: React.FC = () => {
  const { currentUser, updateCurrentUser, goBack, setDirtyGuard, showToast } = useApp();
  const [name, setName] = useState(currentUser.name);
  const [username, setUsername] = useState(currentUser.username);
  const [bio, setBio] = useState(currentUser.bio);
  const [wilayah, setWilayah] = useState<WilayahSelection>({
    provinsi_id: currentUser.provinsi_id ?? null,
    provinsi_nama: currentUser.provinsi_nama ?? '',
    kota_id: currentUser.kota_id ?? null,
    kota_nama: currentUser.kota_nama ?? '',
    kecamatan_id: currentUser.kecamatan_id ?? null,
    kecamatan_nama: currentUser.kecamatan_nama ?? '',
    formatted: currentUser.location || '',
    latitude: null,
    longitude: null,
  });
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const dirty =
      name !== currentUser.name ||
      username !== currentUser.username ||
      bio !== currentUser.bio ||
      wilayah.provinsi_id !== (currentUser.provinsi_id ?? null) ||
      wilayah.kota_id !== (currentUser.kota_id ?? null) ||
      wilayah.kecamatan_id !== (currentUser.kecamatan_id ?? null) ||
      avatarUrl !== currentUser.avatarUrl;
    setDirtyGuard(dirty);
    return () => setDirtyGuard(false);
  }, [avatarUrl, bio, currentUser, name, setDirtyGuard, username, wilayah]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) {
      showToast('Nama dan username wajib diisi');
      return;
    }
    const nextLocation = wilayah.formatted.trim() || currentUser.location;
    setDirtyGuard(false);
    updateCurrentUser({
      name: name.trim(),
      username: username.trim().replace(/^@/, ''),
      bio: bio.trim(),
      location: nextLocation,
      provinsi_id: wilayah.provinsi_id,
      provinsi_nama: wilayah.provinsi_nama,
      kota_id: wilayah.kota_id,
      kota_nama: wilayah.kota_nama,
      kecamatan_id: wilayah.kecamatan_id,
      kecamatan_nama: wilayah.kecamatan_nama,
      avatarUrl,
    });
    goBack();
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar title="Edit Profil" subtitle="Perbarui informasi profil lokal" />
      <form onSubmit={handleSave} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-4">
        <div className="flex items-center gap-4">
          <Avatar user={{ ...currentUser, avatarUrl }} size="lg" />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setAvatarUrl(URL.createObjectURL(f));
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-[42px] px-4 rounded-xl crystal-glass text-xs font-semibold text-white"
          >
            Ganti Foto Profil
          </button>
        </div>

        <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">Nama Pengguna</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <WilayahCascadingSelect
              idPrefix="edit-profil"
              value={wilayah}
              onChange={setWilayah}
            />
            {wilayah.formatted && (
              <p className="text-[11px] text-emerald-300/90">
                Lokasi tersimpan: <strong className="text-white">{wilayah.formatted}</strong>
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white resize-none"
            />
          </div>
        </div>

        <button type="submit" className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold">
          Simpan Perubahan
        </button>
      </form>
    </div>
  );
};

export const OtherUserProfileScreen: React.FC<{ userId: string }> = ({ userId }) => {
  const {
    users,
    posts,
    videos,
    products,
    settings,
    toggleFollowUser,
    blockUser,
    unblockUser,
    restrictUser,
    unrestrictUser,
    canViewerAccessProfile,
    canViewerMessageUser,
    openChatWithUser,
    navigate,
    setActiveVideoId,
    showToast,
  } = useApp();
  const lang = settings.language;

  const user = users[userId];
  const [tab, setTab] = useState<'posts' | 'videos' | 'market'>('posts');

  if (!user) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title={pickText(lang, 'Profil Pengguna', 'User Profile')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Pengguna tidak ditemukan.', 'User not found.')}
        </div>
      </div>
    );
  }

  const isBlocked = settings.blockedUserIds.includes(user.id);
  const isRestricted = settings.restrictedUserIds.includes(user.id);
  const canView = canViewerAccessProfile(user.id);
  const canMsg = canViewerMessageUser(user.id);

  if (isBlocked) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title={user.name} subtitle={`@${user.username}`} />
        <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.5rem)] p-6 flex items-center justify-center">
          <div className="max-w-md w-full rounded-3xl crystal-glass p-6 text-center space-y-4">
            <UserX className="w-10 h-10 text-rose-400 mx-auto" />
            <h2 className="font-display text-lg font-bold text-white">
              {pickText(lang, 'Akun Ini Telah Diblokir', 'This Account Is Blocked')}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Konten, komentar, dan pesan dari akun ini disembunyikan sesuai pengaturan privasi Anda.',
                'Posts, comments, and direct messages from this account are hidden based on your privacy settings.'
              )}
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="button"
                onClick={() => unblockUser(user.id)}
                className="min-h-[42px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white"
              >
                {pickText(lang, 'Buka Blokir', 'Unblock')}
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    screen: 'settings-report',
                    params: { targetType: 'user', targetId: user.id, targetTitle: user.name },
                  })
                }
                className="min-h-[42px] px-4 rounded-xl crystal-glass text-xs font-semibold text-rose-200"
              >
                {pickText(lang, 'Laporkan Akun', 'Report Account')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const userPosts = canView ? posts.filter((p) => p.authorId === user.id) : [];
  const userVideos = canView ? videos.filter((v) => v.creatorId === user.id) : [];
  const userProducts = canView ? products.filter((p) => p.sellerId === user.id) : [];

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={user.name}
        subtitle={`@${user.username}`}
        rightSlot={
          <button
            type="button"
            onClick={() =>
              navigate({
                screen: 'settings-report',
                params: { targetType: 'user', targetId: user.id, targetTitle: user.name },
              })
            }
            aria-label={pickText(lang, 'Laporkan akun', 'Report account')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-rose-200 hover:text-rose-100"
          >
            <Flag className="w-4 h-4" />
          </button>
        }
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-5 pb-20">
        <div className="rounded-3xl crystal-glass p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Avatar user={user} size="lg" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display text-lg font-bold text-white">{user.name}</h2>
                  {user.isVerifiedAccount && <BadgeCheck className="w-4 h-4 text-cyan-300 shrink-0" />}
                </div>
                <p className="text-xs text-slate-400">@{user.username} · {user.location}</p>
                <p className="text-xs text-slate-500 mt-0.5">{user.joinedLabel}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleFollowUser(user.id)}
                className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                  user.isFollowed ? 'crystal-glass text-white' : 'aurora-cta text-white'
                }`}
              >
                {user.isFollowed ? (
                  <>
                    <UserCheck className="w-4 h-4 text-violet-300" />
                    <span>{pickText(lang, 'Mengikuti', 'Following')}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{pickText(lang, 'Ikuti', 'Follow')}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!canMsg) {
                    showToast(pickText(lang, 'Pengguna ini membatasi pesan masuk.', 'This user restricts direct messages.'));
                    return;
                  }
                  openChatWithUser(user.id, `${pickText(lang, 'Percakapan dengan', 'Chat with')} ${user.name}`);
                }}
                className="min-h-[42px] px-4 rounded-xl crystal-glass text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4 text-pink-300" />
                <span>{pickText(lang, 'Pesan', 'Message')}</span>
              </button>
              <button
                type="button"
                onClick={() => (isRestricted ? unrestrictUser(user.id) : restrictUser(user.id))}
                className="min-h-[42px] px-3 rounded-xl crystal-glass text-xs font-medium text-amber-200 flex items-center gap-1.5"
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>{isRestricted ? pickText(lang, 'Buka Batasan', 'Unrestrict') : pickText(lang, 'Batasi', 'Restrict')}</span>
              </button>
              <button
                type="button"
                onClick={() => blockUser(user.id)}
                className="min-h-[42px] px-3 rounded-xl crystal-glass text-xs font-medium text-rose-200 flex items-center gap-1.5"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{pickText(lang, 'Blokir', 'Block')}</span>
              </button>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">{user.bio}</p>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.08] text-center">
            <div>
              <p className="font-mono-num text-base font-bold text-white">{user.followersCount}</p>
              <p className="text-xs text-slate-400">{pickText(lang, 'Pengikut', 'Followers')}</p>
            </div>
            <div>
              <p className="font-mono-num text-base font-bold text-white">{user.followingCount}</p>
              <p className="text-xs text-slate-400">{pickText(lang, 'Mengikuti', 'Following')}</p>
            </div>
            <div>
              <p className="font-mono-num text-base font-bold text-white">{user.postsCount}</p>
              <p className="text-xs text-slate-400">{pickText(lang, 'Postingan', 'Posts')}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl crystal-glass">
          <button
            type="button"
            onClick={() => setTab('posts')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold ${
              tab === 'posts' ? 'bg-white/15 text-white' : 'text-slate-400'
            }`}
          >
            {pickText(lang, 'Postingan', 'Posts')} ({userPosts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('videos')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold ${
              tab === 'videos' ? 'bg-white/15 text-white' : 'text-slate-400'
            }`}
          >
            {pickText(lang, 'Video', 'Videos')} ({userVideos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('market')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold ${
              tab === 'market' ? 'bg-white/15 text-white' : 'text-slate-400'
            }`}
          >
            Market ({userProducts.length})
          </button>
        </div>

        {tab === 'posts' && (
          <div className="space-y-3">
            {userPosts.map((p) => (
              <div key={p.id} className="rounded-2xl crystal-glass p-4 space-y-2">
                <p className="text-xs text-slate-400">{p.timestamp}</p>
                <p className="text-sm text-slate-200">{p.content}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'videos' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {userVideos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setActiveVideoId(v.id);
                  navigate({ screen: 'video', params: { videoId: v.id } });
                }}
                className="rounded-2xl overflow-hidden crystal-glass text-left"
              >
                <div className="aspect-[9/14] relative">
                  <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5">
                    <p className="text-xs font-semibold text-white line-clamp-2">{v.title}</p>
                    <p className="font-mono-num text-[11px] text-violet-300">{v.durationSec}d</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'market' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {userProducts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate({ screen: 'market-detail', params: { productId: item.id } })}
                className="rounded-2xl crystal-glass overflow-hidden text-left"
              >
                <SmartImage src={item.images[0]} alt={item.title} className="w-full aspect-[4/3] object-cover" />
                <div className="p-3 space-y-1">
                  <p className="text-xs font-semibold text-white line-clamp-1">{item.title}</p>
                  <p className="font-mono-num text-xs font-bold text-violet-300">{formatRupiah(item.price)}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ActivityHistoryScreen: React.FC = () => {
  const { activities, settings } = useApp();
  const lang = settings.language;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Riwayat Aktivitas', 'Activity History')}
        subtitle={pickText(lang, 'Catatan aktivitas akun Anda', 'Your account activity log')}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-3">
        <DemoNoticeBanner
          compact
          text={pickText(
            lang,
            'Catatan aktivitas akun disimpan secara lokal & tersinkron selama sesi Anda.',
            'Your account activity log is recorded locally and synced during your session.'
          )}
        />
        {activities.map((act) => (
          <div key={act.id} className="rounded-2xl crystal-glass p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-violet-300" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white">{act.label}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {act.category} · {act.timestamp}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
