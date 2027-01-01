import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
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
  SmartImage,
  TopBar,
} from '../../components/shared/AppUI';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { fetchCompetitionStatus } from '../../services/competitionService';
import { subscribePointEvents, type PointEventRecord } from '../../services/firebaseService';
import {
  type WinnerResetRecord,
  aggregatePointsByUser,
  formatLeaderboardPoints,
} from '../../utils/leaderboard';
import { compressProfilePhotoToDataUrl } from '../../utils/imageCompress';
import { formatFacebookTime, useNowTick } from '../../utils/timeFormat';

function useLiveUserPoints(
  firebaseUid: string | null,
  targetUserId: string
): { ranking: number; lifetime: number } {
  const [events, setEvents] = useState<PointEventRecord[]>([]);
  const [winnerResets, setWinnerResets] = useState<Record<string, WinnerResetRecord>>({});

  useEffect(() => {
    let active = true;
    void fetchCompetitionStatus().then((res) => {
      if (active && res?.winnerResets) {
        setWinnerResets(res.winnerResets);
      }
    });
    return () => {
      active = false;
    };
  }, [firebaseUid]);

  useEffect(() => {
    if (!firebaseUid) {
      setEvents([]);
      return;
    }
    const unsub = subscribePointEvents(
      (next) => setEvents(next),
      () => {
        // Keep last valid snapshot
      }
    );
    return () => unsub();
  }, [firebaseUid]);

  return useMemo(() => {
    const map = aggregatePointsByUser(events, new Date(), winnerResets);
    return {
      ranking: map[targetUserId]?.all ?? 0,
      lifetime: map[targetUserId]?.lifetime ?? 0,
    };
  }, [events, targetUserId, winnerResets]);
}

export const ProfileScreen: React.FC = () => {
  const {
    currentUser,
    firebaseUid,
    posts,
    videos,
    navigate,
    goBack,
    canGoBack,
    resetToRoute,
    setActiveVideoId,
    settings,
  } = useApp();
  const lang = settings.language;

  const [activeTab, setActiveTab] = useState<'posts' | 'videos'>('posts');
  const myPoints = useLiveUserPoints(firebaseUid, firebaseUid || currentUser.id);
  const nowMs = useNowTick(30_000);

  const myPosts = useMemo(
    () => posts.filter((p) => p.authorId === currentUser.id),
    [currentUser.id, posts]
  );
  const myVideos = useMemo(
    () => videos.filter((v) => v.creatorId === currentUser.id),
    [currentUser.id, videos]
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <header className="absolute top-0 left-0 right-0 z-30 pt-[var(--safe-top,0px)] bg-[#080a1c] border-b border-white/[0.12]">
        <div className="w-full min-h-[58px] px-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => (canGoBack ? goBack() : resetToRoute({ screen: 'home' }))}
              aria-label={pickText(lang, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
              className="jivlay-back-btn shrink-0"
            >
              <ArrowLeft className={`w-5 h-5 shrink-0 ${lang === 'ar' ? 'rotate-180' : ''}`} />
            </button>
            <h1 className="font-display text-[20px] font-bold text-white break-words min-w-0">
              @{currentUser.username}
            </h1>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => navigate({ screen: 'profile-activity' })}
              aria-label={pickText(lang, 'Riwayat aktivitas', 'Activity history', 'سجل النشاط')}
              className="w-9 h-9 rounded-md flex items-center justify-center bg-transparent text-white hover:bg-white/[0.08] shrink-0"
            >
              <History className="w-[18px] h-[18px] shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-privacy' })}
              aria-label={pickText(lang, 'Pengaturan privasi', 'Privacy settings', 'إعدادات الخصوصية')}
              className="w-9 h-9 rounded-md flex items-center justify-center bg-transparent text-white hover:bg-white/[0.08] shrink-0"
            >
              <Lock className="w-[18px] h-[18px] shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings' })}
              aria-label={pickText(lang, 'Pengaturan', 'Settings', 'الإعدادات')}
              className="w-9 h-9 rounded-md flex items-center justify-center bg-transparent text-white hover:bg-white/[0.08] shrink-0"
            >
              <Settings className="w-[18px] h-[18px] shrink-0" />
            </button>
          </div>
        </div>
      </header>

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+60px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 pl-safe pr-safe bg-[#080a1c]">
        <div className="w-full divide-y divide-white/[0.10]">
          {/* Profile Header Section */}
          <section className="px-4 py-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Avatar user={currentUser} size="xl" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="font-display text-lg font-bold text-white break-words">
                      {currentUser.name}
                    </h2>
                    {currentUser.isVerifiedAccount && (
                      <BadgeCheck className="w-5 h-5 text-cyan-300 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400 break-words">
                    @{currentUser.username}
                    {settings.privateAccount
                      ? ` · ${pickText(lang, 'Akun Privat', 'Private Account', 'حساب خاص')}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'profile-edit' })}
                  className="min-h-[40px] px-3.5 rounded-md border border-white/[0.18] bg-[#080a1c] text-xs font-semibold text-white hover:bg-white/[0.06] flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-violet-300" />
                  <span>{pickText(lang, 'Edit Profil', 'Edit Profile', 'تعديل الملف')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'settings' })}
                  className="min-h-[40px] px-3.5 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
                >
                  {pickText(lang, 'Pengaturan', 'Settings', 'الإعدادات')}
                </button>
              </div>
            </div>

            {currentUser.bio && (
              <p className="text-sm text-slate-300 leading-relaxed break-words">{currentUser.bio}</p>
            )}
          </section>

          {/* Stats Row */}
          <div className="grid grid-cols-4 divide-x divide-white/[0.10] text-center">
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base sm:text-lg font-bold text-white tabular-nums">
                {currentUser.followersCount}
              </p>
              <p className="text-[10.5px] sm:text-xs text-slate-400 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Pengikut', 'Followers', 'المتابعون')}
              </p>
            </div>
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base sm:text-lg font-bold text-white tabular-nums">
                {currentUser.followingCount}
              </p>
              <p className="text-[10.5px] sm:text-xs text-slate-400 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Mengikuti', 'Following', 'يتابع')}
              </p>
            </div>
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base sm:text-lg font-bold text-white tabular-nums">
                {currentUser.postsCount}
              </p>
              <p className="text-[10.5px] sm:text-xs text-slate-400 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Postingan', 'Posts', 'المنشورات')}
              </p>
            </div>
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base sm:text-lg font-bold text-amber-300 tabular-nums">
                {formatLeaderboardPoints(myPoints.ranking)}
              </p>
              <p className="text-[10.5px] sm:text-xs text-amber-200/80 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Poin Peringkat', 'Ranking Pts', 'نقاط التصنيف')}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3 text-xs">
            <span className="text-slate-400">
              {pickText(lang, 'Total Poin Seumur Hidup', 'Lifetime Total Points', 'إجمالي النقاط مدى الحياة')}
            </span>
            <span className="font-mono-num font-semibold text-white tabular-nums">
              {formatLeaderboardPoints(myPoints.lifetime)} poin
            </span>
          </div>

          {/* Underline Profile Tabs */}
          <div className="grid grid-cols-2 border-b border-white/[0.12]">
            {[
              {
                id: 'posts' as const,
                label: `${pickText(lang, 'Postingan', 'Posts', 'المنشورات')} (${myPosts.length})`,
              },
              {
                id: 'videos' as const,
                label: `${pickText(lang, 'Video', 'Videos', 'الفيديوهات')} (${myVideos.length})`,
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] text-xs font-semibold border-b-2 transition-colors ${
                  activeTab === t.id
                    ? 'border-violet-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          {activeTab === 'posts' && (
            <div className="divide-y divide-white/[0.10]">
              {myPosts.length === 0 ? (
                <div className="px-4 py-8 text-center space-y-3">
                  <p className="text-sm text-slate-400">
                    {pickText(
                      lang,
                      'Anda belum membuat postingan di sesi ini.',
                      'You have not created any posts in this session yet.',
                      'لم تقم بإنشاء أي منشورات في هذه الجلسة بعد.'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'create-post' })}
                    className="min-h-[40px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
                  >
                    {pickText(lang, 'Buat Postingan Pertama', 'Create First Post', 'أنشئ أول منشور')}
                  </button>
                </div>
              ) : (
                myPosts.map((p) => (
                  <div key={p.id} className="w-full py-3 space-y-2">
                    <p className="px-4 jivlay-post-timestamp">
                      {formatFacebookTime(p.createdAtMs, p.timestamp, nowMs)}
                    </p>
                    <p className="px-4 text-sm text-slate-200 whitespace-pre-line break-words">{p.content}</p>
                    {p.imageUrl && (
                      <SmartImage
                        src={p.imageUrl}
                        alt={pickText(lang, 'Postingan saya', 'My post', 'منشوري')}
                        className="w-full max-h-96 rounded-none object-cover"
                      />
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'videos' && (
            <div>
              {myVideos.length === 0 ? (
                <div className="px-4 py-8 text-center space-y-3">
                  <PlaySquare className="w-7 h-7 text-violet-300 mx-auto" />
                  <p className="text-sm text-slate-400">
                    {pickText(
                      lang,
                      'Belum ada video pendek milik Anda.',
                      'You have not uploaded any short videos yet.',
                      'لم تقم برفع أي فيديوهات قصيرة بعد.'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'video-upload' })}
                    className="min-h-[40px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
                  >
                    {pickText(lang, 'Unggah Video 60 Detik', 'Upload 60s Video', 'رفع فيديو 60 ثانية')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-px bg-white/[0.10]">
                  {myVideos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setActiveVideoId(v.id);
                        navigate({ screen: 'video', params: { videoId: v.id } });
                      }}
                      className="overflow-hidden bg-[#080a1c] text-start"
                    >
                      <div className="aspect-[9/14] relative">
                        <SmartImage
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-0 left-0 right-0 bg-black/75 px-2.5 py-2">
                          <p className="text-xs font-semibold text-white break-words leading-snug">{v.title}</p>
                          <p className="font-mono-num text-[11px] text-violet-300">
                            {v.durationSec}
                            {pickText(lang, 'd', 's', 'ث')}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const EditProfileScreen: React.FC = () => {
  const { currentUser, firebaseUid, updateCurrentUser, goBack, setDirtyGuard, showToast, settings } = useApp();
  const lang = settings.language;

  const [name, setName] = useState(currentUser.name);
  const [username, setUsername] = useState(currentUser.username);
  const [bio, setBio] = useState(currentUser.bio);
  const [avatarUrl, setAvatarUrl] = useState(currentUser.avatarUrl);
  const [avatarDirty, setAvatarDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!avatarDirty && currentUser.avatarUrl !== avatarUrl) {
      setAvatarUrl(currentUser.avatarUrl);
    }
  }, [avatarDirty, avatarUrl, currentUser.avatarUrl]);

  useEffect(() => {
    const dirty =
      name !== currentUser.name ||
      username !== currentUser.username ||
      bio !== currentUser.bio ||
      avatarDirty ||
      avatarUrl !== currentUser.avatarUrl;
    setDirtyGuard(dirty);
    return () => setDirtyGuard(false);
  }, [avatarDirty, avatarUrl, bio, currentUser, name, setDirtyGuard, username]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || compressing) return;
    if (!name.trim() || !username.trim()) {
      const msg = pickText(
        lang,
        'Nama dan username wajib diisi',
        'Name and username are required',
        'الاسم واسم المستخدم مطلوبان'
      );
      setUploadError(msg);
      showToast(msg);
      return;
    }

    if (avatarDirty && !firebaseUid) {
      const msg = 'Silakan login dengan akun Anda agar foto profil tersimpan di Firestore.';
      setUploadError(msg);
      showToast(msg);
      return;
    }

    setUploadError('');
    setSaving(true);
    try {
      await updateCurrentUser({
        name: name.trim(),
        username: username.trim().replace(/^@/, ''),
        bio: bio.trim(),
        avatarUrl,
      });
      setAvatarDirty(false);
      setDirtyGuard(false);
      setSaving(false);
      goBack();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyimpan foto profil ke Firestore. Silakan coba lagi.';
      setUploadError(msg);
      setSaving(false);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={pickText(lang, 'Edit Profil', 'Edit Profile', 'تعديل الملف الشخصي')}
        subtitle={pickText(lang, 'Perbarui informasi profil Anda', 'Update your profile information', 'حدّث معلومات ملفك الشخصي')}
      />
      <form
        onSubmit={handleSave}
        className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+2rem)] pl-safe pr-safe bg-[#080a1c] divide-y divide-white/[0.10]"
      >
        <div className="px-4 py-4 space-y-2.5">
          <div className="flex items-center gap-4">
            <Avatar user={{ ...currentUser, avatarUrl }} size="lg" />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                setUploadError('');
                try {
                  setCompressing(true);
                  const compressedDataUrl = await compressProfilePhotoToDataUrl(f);
                  setAvatarUrl(compressedDataUrl);
                  setAvatarDirty(true);
                } catch (err) {
                  const msg =
                    err instanceof Error && err.message
                      ? err.message
                      : 'Gagal memproses foto profil. Silakan pilih foto lain.';
                  setUploadError(msg);
                  showToast(msg);
                } finally {
                  setCompressing(false);
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={saving || compressing}
              onClick={() => fileRef.current?.click()}
              className="min-h-[40px] px-4 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-semibold text-white disabled:opacity-60"
            >
              {pickText(lang, 'Ganti Foto Profil', 'Change Profile Photo', 'تغيير صورة الملف')}
            </button>
          </div>
          {avatarDirty && !uploadError && (
            <p className="text-[11px] text-cyan-200">
              Tekan Simpan Perubahan untuk menyimpan foto profil ke akun Anda.
            </p>
          )}
          {uploadError && (
            <p className="text-xs text-rose-300 border-l-2 border-rose-400 pl-3 py-1">
              {uploadError}
            </p>
          )}
        </div>

        <div className="px-4 py-4 space-y-3.5">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {pickText(lang, 'Nama Pengguna', 'Display Name', 'الاسم الكامل')}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white focus:outline-none focus:border-violet-400"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {pickText(lang, 'Username', 'Username', 'اسم المستخدم')}
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white focus:outline-none focus:border-violet-400"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">
              {pickText(lang, 'Bio', 'Bio', 'النبذة التعريفية')}
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white resize-none focus:outline-none focus:border-violet-400"
            />
          </div>
        </div>

        <div className="px-4 py-4">
          <button
            type="submit"
            disabled={saving || compressing}
            className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving
              ? pickText(lang, 'Menyimpan...', 'Saving...', 'جارٍ الحفظ...')
              : compressing
                ? pickText(lang, 'Memproses foto...', 'Processing photo...', 'جارٍ معالجة الصورة...')
                : pickText(lang, 'Simpan Perubahan', 'Save Changes', 'حفظ التغييرات')}
          </button>
        </div>
      </form>
    </div>
  );
};

export const OtherUserProfileScreen: React.FC<{ userId: string }> = ({ userId }) => {
  const {
    users,
    firebaseUid,
    posts,
    videos,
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
  const [tab, setTab] = useState<'posts' | 'videos'>('posts');
  const otherPoints = useLiveUserPoints(firebaseUid, userId);
  const nowMs = useNowTick(30_000);

  if (!user) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar title={pickText(lang, 'Profil Pengguna', 'User Profile', 'ملف المستخدم')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+53px)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Pengguna tidak ditemukan.', 'User not found.', 'لم يتم العثور على المستخدم.')}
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
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar title={user.name} subtitle={`@${user.username}`} />
        <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] px-4 py-10 flex items-start justify-center bg-[#080a1c]">
          <div className="w-full max-w-md text-center space-y-4">
            <UserX className="w-10 h-10 text-rose-400 mx-auto" />
            <h2 className="font-display text-lg font-bold text-white">
              {pickText(lang, 'Akun Ini Telah Diblokir', 'This Account Is Blocked', 'هذا الحساب محظور')}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Konten, komentar, dan pesan dari akun ini disembunyikan sesuai pengaturan privasi Anda.',
                'Posts, comments, and direct messages from this account are hidden based on your privacy settings.',
                'تم إخفاء المنشورات والتعليقات والرسائل من هذا الحساب حسب إعدادات الخصوصية لديك.'
              )}
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="button"
                onClick={() => unblockUser(user.id)}
                className="min-h-[40px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
              >
                {pickText(lang, 'Buka Blokir', 'Unblock', 'إلغاء الحظر')}
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate({
                    screen: 'settings-report',
                    params: { targetType: 'user', targetId: user.id, targetTitle: user.name },
                  })
                }
                className="min-h-[40px] px-4 rounded-md border border-rose-400/40 bg-[#080a1c] text-xs font-semibold text-rose-200"
              >
                {pickText(lang, 'Laporkan Akun', 'Report Account', 'الإبلاغ عن الحساب')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const userPosts = canView ? posts.filter((p) => p.authorId === user.id) : [];
  const userVideos = canView ? videos.filter((v) => v.creatorId === user.id) : [];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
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
            aria-label={pickText(lang, 'Laporkan akun', 'Report account', 'الإبلاغ عن الحساب')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-rose-200 hover:text-rose-100"
          >
            <Flag className="w-4 h-4" />
          </button>
        }
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 pl-safe pr-safe bg-[#080a1c]">
        <div className="w-full divide-y divide-white/[0.10]">
          <section className="px-4 py-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Avatar user={user} size="lg" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="font-display text-lg font-bold text-white break-words">{user.name}</h2>
                    {user.isVerifiedAccount && <BadgeCheck className="w-4 h-4 text-cyan-300 shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-400 break-words">@{user.username}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{user.joinedLabel}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleFollowUser(user.id)}
                  className={`min-h-[38px] px-3.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
                    user.isFollowed
                      ? 'border border-white/[0.18] bg-[#080a1c] text-white'
                      : 'bg-violet-700 hover:bg-violet-600 text-white'
                  }`}
                >
                  {user.isFollowed ? (
                    <>
                      <UserCheck className="w-4 h-4 text-violet-300" />
                      <span>{pickText(lang, 'Mengikuti', 'Following', 'تتابع')}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>{pickText(lang, 'Ikuti', 'Follow', 'متابعة')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!canMsg) {
                      showToast(
                        pickText(
                          lang,
                          'Pengguna ini membatasi pesan masuk.',
                          'This user restricts direct messages.',
                          'هذا المستخدم يقيّد الرسائل الخاصة.'
                        )
                      );
                      return;
                    }
                    openChatWithUser(
                      user.id,
                      `${pickText(lang, 'Percakapan dengan', 'Chat with', 'محادثة مع')} ${user.name}`
                    );
                  }}
                  className="min-h-[38px] px-3.5 rounded-md border border-white/[0.18] bg-[#080a1c] text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4 text-pink-300" />
                  <span>{pickText(lang, 'Pesan', 'Message', 'رسالة')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => (isRestricted ? unrestrictUser(user.id) : restrictUser(user.id))}
                  className="min-h-[38px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] text-xs font-medium text-amber-200 flex items-center gap-1.5"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>
                    {isRestricted
                      ? pickText(lang, 'Buka Batasan', 'Unrestrict', 'إلغاء التقييد')
                      : pickText(lang, 'Batasi', 'Restrict', 'تقييد')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => blockUser(user.id)}
                  className="min-h-[38px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] text-xs font-medium text-rose-200 flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{pickText(lang, 'Blokir', 'Block', 'حظر')}</span>
                </button>
              </div>
            </div>

            {user.bio && <p className="text-sm text-slate-300 leading-relaxed break-words">{user.bio}</p>}
          </section>

          <div className="grid grid-cols-4 divide-x divide-white/[0.10] text-center">
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base font-bold text-white tabular-nums">{user.followersCount}</p>
              <p className="text-[10.5px] sm:text-xs text-slate-400 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Pengikut', 'Followers', 'المتابعون')}
              </p>
            </div>
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base font-bold text-white tabular-nums">{user.followingCount}</p>
              <p className="text-[10.5px] sm:text-xs text-slate-400 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Mengikuti', 'Following', 'يتابع')}
              </p>
            </div>
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base font-bold text-white tabular-nums">{user.postsCount}</p>
              <p className="text-[10.5px] sm:text-xs text-slate-400 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Postingan', 'Posts', 'المنشورات')}
              </p>
            </div>
            <div className="py-3 px-1 min-w-0">
              <p className="font-mono-num text-base font-bold text-amber-300 tabular-nums">
                {formatLeaderboardPoints(otherPoints.ranking)}
              </p>
              <p className="text-[10.5px] sm:text-xs text-amber-200/80 leading-tight mt-0.5 break-words">
                {pickText(lang, 'Poin Peringkat', 'Ranking Pts', 'نقاط التصنيف')}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3 text-xs">
            <span className="text-slate-400">
              {pickText(lang, 'Total Poin Seumur Hidup', 'Lifetime Total Points', 'إجمالي النقاط مدى الحياة')}
            </span>
            <span className="font-mono-num font-semibold text-white tabular-nums">
              {formatLeaderboardPoints(otherPoints.lifetime)} poin
            </span>
          </div>

          <div className="grid grid-cols-2 border-b border-white/[0.12]">
            <button
              type="button"
              onClick={() => setTab('posts')}
              className={`min-h-[44px] text-xs font-semibold border-b-2 transition-colors ${
                tab === 'posts'
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, 'Postingan', 'Posts', 'المنشورات')} ({userPosts.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('videos')}
              className={`min-h-[44px] text-xs font-semibold border-b-2 transition-colors ${
                tab === 'videos'
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {pickText(lang, 'Video', 'Videos', 'الفيديوهات')} ({userVideos.length})
            </button>
          </div>

          {tab === 'posts' && (
            <div className="w-full space-y-0 m-0">
              {userPosts.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-slate-400">
                  {pickText(lang, 'Belum ada postingan.', 'No posts yet.', 'لا توجد منشورات بعد.')}
                </div>
              ) : (
                userPosts.map((p) => (
                  <div key={p.id} className="w-full jivlay-neon-card jivlay-keep-light-text px-3 sm:px-4 py-2.5 space-y-1.5">
                    <p className="jivlay-post-timestamp">
                      {formatFacebookTime(p.createdAtMs, p.timestamp, nowMs)}
                    </p>
                    <div>
                      <p className="jivlay-post-text-ring text-sm text-white whitespace-pre-line break-words">{p.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'videos' && (
            <div>
              {userVideos.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-slate-400">
                  {pickText(lang, 'Belum ada video.', 'No videos yet.', 'لا توجد فيديوهات بعد.')}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-px bg-white/[0.10]">
                  {userVideos.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setActiveVideoId(v.id);
                        navigate({ screen: 'video', params: { videoId: v.id } });
                      }}
                      className="overflow-hidden bg-[#080a1c] text-start"
                    >
                      <div className="aspect-[9/14] relative">
                        <SmartImage
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute bottom-0 left-0 right-0 bg-black/75 px-2.5 py-2">
                          <p className="text-xs font-semibold text-white break-words leading-snug">{v.title}</p>
                          <p className="font-mono-num text-[11px] text-violet-300">
                            {v.durationSec}
                            {pickText(lang, 'd', 's', 'ث')}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ActivityHistoryScreen: React.FC = () => {
  const { activities, settings } = useApp();
  const lang = settings.language;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={pickText(lang, 'Riwayat Aktivitas', 'Activity History', 'سجل النشاط')}
        subtitle={pickText(lang, 'Catatan aktivitas akun Anda', 'Your account activity log', 'سجل نشاط حسابك')}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+2rem)] pl-safe pr-safe bg-[#080a1c]">
        {activities.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-400">
            {pickText(lang, 'Belum ada aktivitas tercatat.', 'No activity recorded yet.', 'لا يوجد نشاط مسجل بعد.')}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.10] border-b border-white/[0.10]">
            {activities.map((act) => (
              <div key={act.id} className="px-4 py-3.5 flex items-start gap-3">
                <Activity className="w-4 h-4 text-violet-300 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white break-words">{act.label}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {act.category} · {act.timestamp}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
