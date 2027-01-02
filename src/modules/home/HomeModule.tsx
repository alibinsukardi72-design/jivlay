import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  Camera,
  EyeOff,
  Flag,
  Heart,
  Image as ImageIcon,
  MapPin,
  Menu,
  MessageSquare,
  Play,
  Search,
  Share2,
  Trophy,
  Type,
  Video,
  X,
} from 'lucide-react';
import {
  Avatar,
  DemoNoticeBanner,
  ModalSheet,
  SmartImage,
  TopBar,
  useHideBottomNav,
} from '../../components/shared/AppUI';
import {
  DeviceCameraResult,
  SimpleDeviceCameraModal,
} from '../../components/shared/SimpleDeviceCameraModal';
import {
  bakeTextOverlaysOntoImage,
  MediaTextOverlayModal,
  TextOverlayStaticLayer,
} from '../../components/shared/MediaTextOverlayEditor';
import { pickText } from '../../i18n/translations';
import { checkIsCurrentUserAdmin } from '../../services/firebaseService';
import { useApp } from '../../state/AppContext';
import { AppLanguage, KabarkuTextOverlay, SocialPost } from '../../types/jivlay';
import { CommentsSheet } from '../../components/shared/CommentsSheet';
import { PostShareSheet } from './PostShareSheet';
import {
  getPostTextBackground,
  getPostTextColor,
  getPostTextFont,
  POST_TEXT_BACKGROUNDS,
  POST_TEXT_COLORS,
  POST_TEXT_FONTS,
  PostTextBgId,
  PostTextColorId,
  PostTextFontId,
} from '../../utils/postTextStyles';
import { formatFacebookTime, useNowTick } from '../../utils/timeFormat';
import {
  fetchPendingJoinRequestsForMyAdminGroups,
  subscribeMyGroupRefs,
} from '../../services/groupService';
import { HomeGroupRecommendations } from '../groups/HomeGroupRecommendations';
import { KabarkuSection } from './KabarkuSection';

interface TextPostStyleControlsProps {
  textBg: PostTextBgId;
  textFont: PostTextFontId;
  textColor: PostTextColorId;
  onChangeBg: (bg: PostTextBgId) => void;
  onChangeFont: (font: PostTextFontId) => void;
  onChangeColor: (color: PostTextColorId) => void;
}

const TextPostStyleControls: React.FC<TextPostStyleControlsProps> = ({
  textBg,
  textFont,
  textColor,
  onChangeBg,
  onChangeFont,
  onChangeColor,
}) => (
  <div className="space-y-3 py-3 border-y border-white/[0.10]">
    <div className="space-y-1.5">
      <p className="text-[11px] font-medium text-slate-300">Background</p>
      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1 px-0.5">
        {POST_TEXT_BACKGROUNDS.map((bg) => {
          const active = textBg === bg.id;
          return (
            <button
              key={bg.id}
              type="button"
              onClick={() => onChangeBg(bg.id)}
              title={bg.label}
              aria-label={`Background ${bg.label}`}
              aria-pressed={active}
              className={`jivlay-bg-swatch shrink-0 w-9 h-9 rounded-full transition-all flex items-center justify-center ${
                bg.id === 'none' ? 'jivlay-bg-swatch-none' : bg.swatchClass
              } ${
                active
                  ? 'ring-2 ring-violet-500 ring-offset-2 ring-offset-[var(--jivlay-sheet-bg)] scale-105'
                  : 'opacity-95 hover:opacity-100'
              }`}
            >
              {bg.id === 'none' && (
                <span className="jivlay-bg-swatch-none-label">
                  Polos
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>

    <div className="space-y-1.5">
      <p className="text-[11px] font-medium text-slate-300">Gaya Teks</p>
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {POST_TEXT_FONTS.map((font) => {
          const active = textFont === font.id;
          return (
            <button
              key={font.id}
              type="button"
              onClick={() => onChangeFont(font.id)}
              aria-pressed={active}
              className={`shrink-0 min-h-[34px] px-3 rounded-md text-xs whitespace-nowrap transition-colors border ${
                font.fontClass
              } ${
                active
                  ? 'bg-violet-700 border-violet-500 text-white'
                  : 'bg-[#080a1c] border-white/[0.16] text-slate-200 hover:bg-white/[0.06]'
              }`}
            >
              {font.label}
            </button>
          );
        })}
      </div>
    </div>

    <div className="space-y-1.5">
      <p className="text-[11px] font-medium text-slate-300">Warna Teks</p>
      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1 px-0.5">
        {POST_TEXT_COLORS.map((color) => {
          const active = textColor === color.id;
          return (
            <button
              key={color.id}
              type="button"
              onClick={() => onChangeColor(color.id)}
              title={color.label}
              aria-label={`Warna teks ${color.label}`}
              aria-pressed={active}
              className={`jivlay-text-swatch shrink-0 w-[30px] h-[30px] rounded-full transition-all ${color.swatchClass} ${
                active
                  ? 'ring-2 ring-violet-500 ring-offset-2 ring-offset-[var(--jivlay-sheet-bg)] scale-105'
                  : 'opacity-95 hover:opacity-100'
              }`}
            />
          );
        })}
      </div>
    </div>
  </div>
);

export const HomeScreen: React.FC = () => {
  const {
    currentUser,
    users,
    posts,
    videos,
    unreadNotificationsCount,
    navigate,
    switchTab,
    toggleLikePost,
    toggleBookmarkPost,
    addPostComment,
    toggleLikeComment,
    editComment,
    deleteComment,
    reportComment,
    sharePost,
    deletePost,
    editPostContent,
    reportPost,
    blockUser,
    createPost,
    publishShortVideo,
    showToast,
    setActiveVideoId,
    showDemoUiToCurrentUser,
    settings,
    markNotInterested,
    firebaseUid,
  } = useApp();
  const lang = settings.language;

  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [sharePostId, setSharePostId] = useState<string | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [pendingGroupReqCount, setPendingGroupReqCount] = useState(0);
  const nowMs = useNowTick(30_000);

  useEffect(() => {
    let active = true;
    if (!firebaseUid) {
      setIsAdminUser(false);
      return;
    }
    void checkIsCurrentUserAdmin().then((adminFlag) => {
      if (active) setIsAdminUser(adminFlag);
    });
    return () => {
      active = false;
    };
  }, [firebaseUid]);

  useEffect(() => {
    if (!firebaseUid) {
      setPendingGroupReqCount(0);
      return;
    }
    let alive = true;
    const unsub = subscribeMyGroupRefs(firebaseUid, (refs) => {
      void fetchPendingJoinRequestsForMyAdminGroups(refs).then((count) => {
        if (alive) setPendingGroupReqCount(count);
      });
    });
    return () => {
      alive = false;
      unsub();
    };
  }, [firebaseUid]);

  useEffect(() => {
    if (!firebaseUid || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const groupId = url.searchParams.get('groupId');
    if (groupId) {
      url.searchParams.delete('groupId');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
      navigate({ screen: 'group-detail', params: { groupId } });
    }
  }, [firebaseUid, navigate]);

  // Bottom sheet composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  useHideBottomNav(cameraOpen);
  const [composerMode, setComposerMode] = useState<'text' | 'photo' | 'video' | 'location'>('text');
  const [composerText, setComposerText] = useState('');
  const [composerImage, setComposerImage] = useState<string | undefined>(undefined);
  const [composerVideoId, setComposerVideoId] = useState<string | undefined>(undefined);
  const [composerVideoClip, setComposerVideoClip] = useState<{
    url: string;
    durationSec: number;
    thumbnailUrl?: string;
  } | null>(null);
  const [composerLocation, setComposerLocation] = useState('');
  const [composerTextBg, setComposerTextBg] = useState<PostTextBgId>('none');
  const [composerTextFont, setComposerTextFont] = useState<PostTextFontId>('modern');
  const [composerTextColor, setComposerTextColor] = useState<PostTextColorId>('white');
  const [composerMediaOverlays, setComposerMediaOverlays] = useState<KabarkuTextOverlay[]>([]);
  const [composerOverlayEditorOpen, setComposerOverlayEditorOpen] = useState(false);
  const composerFileRef = useRef<HTMLInputElement | null>(null);

  const isComposerTextOnly = !composerImage && !composerVideoId && !composerVideoClip;
  const activeComposerBg = getPostTextBackground(composerTextBg);
  const activeComposerFont = getPostTextFont(composerTextFont) ?? POST_TEXT_FONTS[1];
  const activeComposerColor = getPostTextColor(composerTextColor) ?? POST_TEXT_COLORS[0];

  const handleSelectComposerBg = (nextBgId: PostTextBgId) => {
    const nextBg = getPostTextBackground(nextBgId);
    setComposerTextBg(nextBgId);
    setComposerTextColor(nextBg.defaultColor);
  };

  const activeCommentPost = useMemo(
    () => posts.find((p) => p.id === commentPostId) ?? null,
    [commentPostId, posts]
  );

  const isComposerReady =
    composerText.trim().length > 0 ||
    Boolean(composerImage) ||
    Boolean(composerVideoId) ||
    Boolean(composerVideoClip);

  const handleComposerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Pilih file foto yang valid');
      return;
    }
    setComposerImage(URL.createObjectURL(file));
    setComposerMediaOverlays([]);
    setComposerMode('photo');
  };

  const resetComposer = () => {
    setComposerText('');
    setComposerImage(undefined);
    setComposerVideoId(undefined);
    setComposerVideoClip(null);
    setComposerLocation('');
    setComposerMode('text');
    setComposerTextBg('none');
    setComposerTextFont('modern');
    setComposerTextColor('white');
    setComposerMediaOverlays([]);
    setComposerOverlayEditorOpen(false);
  };

  const handleSubmitComposerSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isComposerReady) {
      showToast('Tulis sesuatu atau pilih media terlebih dahulu');
      return;
    }
    const locSuffix = composerLocation.trim() ? `\n\n📍 ${composerLocation.trim()}` : '';
    let resolvedVideoId = composerVideoId;
    if (composerVideoClip && !resolvedVideoId) {
      const captionBase = composerText.trim() || 'Video dari Kamera JIVLAY';
      resolvedVideoId = publishShortVideo({
        title: captionBase.slice(0, 60),
        caption: captionBase,
        audioTitle: 'Suara Asli · Kamera JIVLAY',
        durationSec: Math.min(60, Math.max(1, composerVideoClip.durationSec)),
        thumbnailUrl: composerVideoClip.thumbnailUrl,
        localVideoUrl: composerVideoClip.url,
        visualScene: 'custom',
        privacy: 'Publik',
        textOverlays: composerMediaOverlays.length > 0 ? composerMediaOverlays : undefined,
      });
    }
    const postType = resolvedVideoId ? 'video' : composerImage ? 'photo' : 'text';
    let finalImageUrl = composerImage;
    if (postType === 'photo' && composerImage && composerMediaOverlays.length > 0) {
      try {
        finalImageUrl = await bakeTextOverlaysOntoImage(composerImage, composerMediaOverlays, 1080, 0.85);
      } catch {
        // fallback to original photo if canvas fails
      }
    }
    const finalContent =
      (composerText.trim() ||
        (resolvedVideoId
          ? 'Membagikan video pendek baru'
          : 'Membagikan foto baru')) + locSuffix;
    createPost({
      content: finalContent,
      type: postType,
      imageUrl: finalImageUrl,
      videoId: resolvedVideoId,
      textBg: postType === 'text' && composerTextBg !== 'none' ? composerTextBg : undefined,
      textFont: postType === 'text' && composerTextFont !== 'modern' ? composerTextFont : undefined,
      textColor: postType === 'text' && (composerTextBg !== 'none' || composerTextColor !== 'white') ? composerTextColor : undefined,
    });
    resetComposer();
    setComposerOpen(false);
  };

  const handleOpenCameraFromComposer = () => {
    // Immediately close post popup so fullscreen camera is never hidden behind it
    setComposerOpen(false);
    setCameraOpen(true);
  };

  const handleCancelCamera = () => {
    setCameraOpen(false);
    setComposerOpen(true);
  };

  const handleUseCameraCapture = (result: DeviceCameraResult) => {
    setCameraOpen(false);
    if (result.kind === 'photo') {
      setComposerImage(result.url);
      setComposerVideoClip(null);
      setComposerVideoId(undefined);
      setComposerMode('photo');
      setComposerOpen(true);
      showToast('Foto siap diberi caption dan diposting');
      return;
    }
    setComposerImage(undefined);
    setComposerVideoId(undefined);
    setComposerVideoClip({
      url: result.url,
      durationSec: result.durationSec ?? 15,
      thumbnailUrl: result.thumbnailUrl,
    });
    setComposerMode('video');
    setComposerOpen(true);
    showToast('Video siap diberi caption dan diposting');
  };

  const handleOpenVideoFromFeed = (videoId: string) => {
    setActiveVideoId(videoId);
    navigate({ screen: 'video', params: { videoId } });
  };

  return (
    <div className="relative w-full max-w-full h-full overflow-hidden">
      {/* Unified Floating Pill Top Bar */}
      <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.125rem)] pb-0 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full max-w-full min-w-0 min-h-[46px] flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => switchTab('profile')}
            aria-label={pickText(lang, 'Buka profil saya', 'Open my profile', 'فتح ملفي الشخصي')}
            className="relative z-10 min-h-[44px] min-w-0 max-w-[40%] shrink-0 flex items-center gap-2 p-1 sm:pe-3.5 rounded-full jivlay-pill-interactive active:scale-95 pointer-events-auto"
          >
            <Avatar user={currentUser} size="sm" />
            <div className="text-start hidden sm:block min-w-0">
              <p className="text-sm font-semibold text-white leading-tight truncate">{currentUser.name}</p>
              <p className="text-[11px] text-violet-100/75 truncate">
                {pickText(lang, 'Beranda JIVLAY', 'JIVLAY Home', 'الرئيسية · JIVLAY')}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate({ screen: 'leaderboard' })}
            aria-label={pickText(lang, 'Buka halaman Peringkat Populer', 'Open Popular Rankings', 'فتح صفحة التصنيف الشائع')}
            className="jivlay-pill jivlay-top-pill w-fit min-w-0 shrink px-2.5 sm:px-3.5 rounded-full flex items-center justify-center gap-1 text-white active:scale-95 transition-all cursor-pointer pointer-events-auto"
          >
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
            <span className="jivlay-top-pill-label truncate">
              Populer
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto ml-auto">
            <button
              type="button"
              onClick={() => navigate({ screen: 'groups' })}
              aria-label="Grup"
              className="jivlay-pill jivlay-top-circle-icon relative w-[32px] h-[32px] min-[380px]:w-[34px] min-[380px]:h-[34px] rounded-full flex items-center justify-center text-white active:scale-95 transition-all shrink-0"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="w-[18px] h-[18px] min-[380px]:w-[19px] min-[380px]:h-[19px] shrink-0"
              >
                <circle cx="12" cy="8" r="2.7" />
                <path d="M7.2 19.5c0-2.65 2.15-4.5 4.8-4.5s4.8 1.85 4.8 4.5" />
                <circle cx="5.5" cy="9.7" r="2" />
                <path d="M1.8 18.2c0-1.95 1.55-3.4 3.5-3.4.95 0 1.82.34 2.48.92" />
                <circle cx="18.5" cy="9.7" r="2" />
                <path d="M22.2 18.2c0-1.95-1.55-3.4-3.5-3.4-.95 0-1.82.34-2.48.92" />
              </svg>
              {pendingGroupReqCount > 0 && (
                <span className="jivlay-badge-count absolute -top-1 -end-1 min-w-[16px] h-[16px] px-1 rounded-full bg-red-600 text-[#FFFFFF] text-[10px] font-bold flex items-center justify-center font-mono-num ring-1 ring-white">
                  {pendingGroupReqCount > 99 ? '99+' : pendingGroupReqCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'search' })}
              aria-label={pickText(lang, 'Pencarian', 'Search', 'بحث')}
              className="jivlay-pill jivlay-top-circle-icon w-[32px] h-[32px] min-[380px]:w-[34px] min-[380px]:h-[34px] rounded-full flex items-center justify-center text-white active:scale-95 transition-all shrink-0"
            >
              <Search className="w-[16px] h-[16px] min-[380px]:w-[17px] min-[380px]:h-[17px] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'notifications' })}
              aria-label={pickText(lang, 'Notifikasi', 'Notifications', 'الإشعارات')}
              className="jivlay-pill jivlay-top-circle-icon relative w-[32px] h-[32px] min-[380px]:w-[34px] min-[380px]:h-[34px] rounded-full flex items-center justify-center text-white active:scale-95 transition-all shrink-0"
            >
              <Bell className="w-[16px] h-[16px] min-[380px]:w-[17px] min-[380px]:h-[17px] shrink-0" />
              {unreadNotificationsCount > 0 && (
                <span className="jivlay-badge-count absolute -top-0.5 -end-0.5 rounded-full bg-violet-500 text-white flex items-center justify-center font-mono-num ring-1 ring-[var(--jivlay-pill-bg)]">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'settings' })}
              aria-label={pickText(lang, 'Buka Pengaturan', 'Open Settings', 'فتح الإعدادات')}
              className="jivlay-pill jivlay-top-circle-icon w-[32px] h-[32px] min-[380px]:w-[34px] min-[380px]:h-[34px] rounded-full flex items-center justify-center text-white active:scale-95 transition-all shrink-0"
            >
              <Menu className="w-[16px] h-[16px] min-[380px]:w-[17px] min-[380px]:h-[17px] shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Home Content */}
      <div className="scroll-area w-full max-w-full h-full overflow-x-hidden pt-[calc(var(--safe-top,0px)+3.25rem)] pb-[calc(var(--safe-bottom,0px)+52px)] lg:pb-10 pl-safe pr-safe bg-transparent">
        <div className="w-full max-w-full px-0 pt-0.5 pb-0">
          {/* Primary Social Feed Column (full width edge-to-edge) */}
          <div className="w-full min-w-0 max-w-full">
            {/* Kabarku 24-hour status row — directly above "Apa kabarmu hari ini?", no heading */}
            <KabarkuSection
              currentUser={currentUser}
              firebaseUid={firebaseUid}
              users={users}
              showToast={showToast}
            />

            {/* Post Composer Trigger (edge-to-edge, transparent wrapper, neon glass pill) */}
            <section aria-label={pickText(lang, 'Buat Postingan', 'Create Post', 'إنشاء منشور')} className="w-full px-3 sm:px-4 pt-2 pb-3">
              <div className="flex items-center gap-3">
                <Avatar user={currentUser} size="sm" />
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="flex-1 min-h-[42px] px-4 rounded-full jivlay-status-pill jivlay-keep-light-text text-start text-sm hover:brightness-110 transition-all"
                >
                  {pickText(lang, 'Apa kabarmu hari ini?', 'How are you doing today?', 'كيف حالك اليوم؟')}
                </button>
              </div>
            </section>

            {/* Rekomendasi Grup Publik Aktif yang belum dimasuki */}
            <HomeGroupRecommendations
              firebaseUid={firebaseUid}
              onOpenGroup={(groupId) =>
                navigate({ screen: 'group-detail', params: { groupId } })
              }
              onOpenAllGroups={() => navigate({ screen: 'groups' })}
              showToast={showToast}
            />

            {/* Mixed Vertical Social Feed — directly below composer pill, zero gap edge-to-edge */}
            <div className="w-full space-y-0 m-0 pb-4">
              {posts.map((post) => {
                const rawAuthor = users[post.authorId];
                const author = rawAuthor
                  ? {
                      ...rawAuthor,
                      avatarUrl: rawAuthor.avatarUrl || post.authorAvatarUrl,
                    }
                  : post.authorId === currentUser.id
                    ? currentUser
                    : {
                        ...currentUser,
                        id: post.authorId,
                        name: 'Pengguna JIVLAY',
                        initials: 'JV',
                        avatarUrl: post.authorAvatarUrl,
                      };
                const linkedVideo = post.videoId ? videos.find((v) => v.id === post.videoId) : undefined;

                return (
                  <FeedPostCard
                    key={post.id}
                    post={post}
                    author={author}
                    linkedVideo={linkedVideo}
                    onOpenAuthor={() =>
                      author.id === currentUser.id
                        ? switchTab('profile')
                        : navigate({ screen: 'profile-other', params: { userId: author.id } })
                    }
                    onOpenVideo={() => linkedVideo && handleOpenVideoFromFeed(linkedVideo.id)}
                    onToggleLike={() => toggleLikePost(post.id)}
                    onToggleBookmark={() => toggleBookmarkPost(post.id)}
                    onOpenComments={() => setCommentPostId(post.id)}
                    onShare={() => setSharePostId(post.id)}
                    onNotInterested={() => markNotInterested(post.id)}
                    onReport={() =>
                      navigate({
                        screen: 'settings-report',
                        params: {
                          targetType: 'post',
                          targetId: post.id,
                          targetTitle: `${author.name}: ${post.content.slice(0, 60)}`,
                        },
                      })
                    }
                    lang={lang}
                    nowMs={nowMs}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Create Post Bottom Sheet (Hanya muncul setelah kolom "Apa kabarmu hari ini?" diklik) */}
      <ModalSheet
        open={composerOpen}
        title="Buat Postingan"
        onClose={() => setComposerOpen(false)}
        footer={
          isComposerReady ? (
            <button
              type="button"
              onClick={handleSubmitComposerSheet}
              className="w-full min-h-[46px] px-5 rounded-full jivlay-apply-pill jivlay-keep-light-text text-white text-sm font-bold transition-transform active:scale-[0.98]"
            >
              Buat Postingan
            </button>
          ) : (
            <p className="text-center text-xs text-slate-400 py-1.5">
              Tulis sesuatu atau pilih foto/video agar tombol Buat Postingan siap
            </p>
          )
        }
      >
        <form onSubmit={handleSubmitComposerSheet} className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar user={currentUser} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white break-words">{currentUser.name}</p>
              <p className="text-xs text-slate-400">Publik</p>
            </div>
          </div>

          {isComposerTextOnly && activeComposerBg.id !== 'none' ? (
            <div
              className={`min-h-[190px] w-full rounded-md p-5 flex items-center justify-center transition-all ${activeComposerBg.cardClass}`}
            >
              <textarea
                rows={4}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder="Apa kabarmu hari ini?"
                autoFocus
                className={`jivlay-raw-textarea w-full bg-transparent text-center text-base leading-relaxed focus:outline-none resize-none ${
                  activeComposerFont.fontClass
                } ${activeComposerColor.textClass} ${
                  composerTextColor === 'dark'
                    ? 'placeholder:text-slate-800/55'
                    : 'placeholder:text-white/65'
                }`}
              />
            </div>
          ) : (
            <textarea
              rows={4}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              placeholder="Apa kabarmu hari ini?"
              autoFocus
              className={`w-full p-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none ${
                isComposerTextOnly ? activeComposerFont.fontClass : ''
              } ${isComposerTextOnly ? activeComposerColor.textClass : 'text-white'}`}
            />
          )}

          {isComposerTextOnly && (
            <TextPostStyleControls
              textBg={composerTextBg}
              textFont={composerTextFont}
              textColor={composerTextColor}
              onChangeBg={handleSelectComposerBg}
              onChangeFont={setComposerTextFont}
              onChangeColor={setComposerTextColor}
            />
          )}

          {composerImage && (
            <div className="relative overflow-hidden border border-white/[0.12] bg-black">
              <SmartImage src={composerImage} alt="Pratinjau foto" className="w-full max-h-56 object-cover" />
              <TextOverlayStaticLayer overlays={composerMediaOverlays} zIndexClass="z-[5]" />
              <button
                type="button"
                onClick={() => setComposerOverlayEditorOpen(true)}
                className="absolute top-2 left-2 z-10 min-h-[36px] px-3 rounded-full bg-black/75 border border-white/50 text-white jivlay-keep-light-text text-xs font-bold flex items-center gap-1.5"
              >
                <Type className="w-3.5 h-3.5" />
                <span>Edit Teks</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setComposerImage(undefined);
                  setComposerMediaOverlays([]);
                }}
                aria-label="Hapus foto"
                className="absolute top-2 right-2 z-10 min-w-[36px] min-h-[36px] rounded-md bg-black/75 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {composerVideoClip && (
            <div className="relative overflow-hidden rounded-md border border-white/[0.14] bg-black">
              <video
                src={composerVideoClip.url}
                poster={composerVideoClip.thumbnailUrl}
                controls
                playsInline
                className="w-full max-h-64 object-contain bg-black"
              />
              <TextOverlayStaticLayer overlays={composerMediaOverlays} zIndexClass="z-[5]" />
              <button
                type="button"
                onClick={() => setComposerOverlayEditorOpen(true)}
                className="absolute top-2 left-2 z-10 min-h-[36px] px-3 rounded-full bg-black/75 border border-white/50 text-white jivlay-keep-light-text text-xs font-bold flex items-center gap-1.5"
              >
                <Type className="w-3.5 h-3.5" />
                <span>Edit Teks</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setComposerVideoClip(null);
                  setComposerMediaOverlays([]);
                }}
                aria-label="Hapus video"
                className="absolute top-2 right-2 z-10 min-w-[36px] min-h-[36px] rounded-full bg-black/75 text-white jivlay-keep-light-text flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <MediaTextOverlayModal
            open={composerOverlayEditorOpen && Boolean(composerImage || composerVideoClip)}
            mediaType={composerVideoClip ? 'video' : 'photo'}
            mediaUrl={composerVideoClip?.url || composerImage || ''}
            initialOverlays={composerMediaOverlays}
            onClose={() => setComposerOverlayEditorOpen(false)}
            onSave={(next) => {
              setComposerMediaOverlays(next);
              setComposerOverlayEditorOpen(false);
            }}
          />

          {composerVideoId && !composerVideoClip && (
            <div className="flex items-center justify-between gap-3 py-2.5 border-y border-white/[0.10]">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-pink-200">Video Terlampir</p>
                <p className="text-xs text-white break-words">
                  {videos.find((v) => v.id === composerVideoId)?.title ?? 'Video Pendek'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerVideoId(undefined)}
                aria-label="Hapus lampiran video"
                className="min-w-[36px] min-h-[36px] rounded-md border border-white/[0.16] text-slate-300 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {composerMode === 'location' && (
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
              <input
                type="text"
                value={composerLocation}
                onChange={(e) => setComposerLocation(e.target.value)}
                placeholder="Tambahkan lokasi (mis. Jakarta Selatan)"
                className="flex-1 min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          {/* Pilihan Teks / Foto / Video / Lokasi di dalam Bottom Sheet */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.10]">
            <p className="text-xs font-medium text-slate-300">Pilihan Postingan &amp; Media</p>
            <input
              ref={composerFileRef}
              type="file"
              accept="image/*"
              onChange={handleComposerFileChange}
              className="hidden"
            />
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => setComposerMode('text')}
                className={`min-h-[40px] px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'text'
                    ? 'bg-violet-700 border-violet-500 text-white'
                    : 'bg-[#080a1c] border-white/[0.16] text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                <span>Teks</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setComposerMode('photo');
                  composerFileRef.current?.click();
                }}
                className={`min-h-[40px] px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'photo'
                    ? 'bg-violet-700 border-violet-500 text-white'
                    : 'bg-[#080a1c] border-white/[0.16] text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                <ImageIcon className="w-4 h-4 text-violet-300 shrink-0" />
                <span>Foto</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerMode('video')}
                className={`min-h-[40px] px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'video'
                    ? 'bg-violet-700 border-violet-500 text-white'
                    : 'bg-[#080a1c] border-white/[0.16] text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                <Video className="w-4 h-4 text-pink-300 shrink-0" />
                <span>Video</span>
              </button>
              <button
                type="button"
                onClick={handleOpenCameraFromComposer}
                className="min-h-[40px] px-2 rounded-md border border-white/[0.16] bg-[#080a1c] text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap text-slate-200 hover:bg-white/[0.06]"
              >
                <Camera className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Kamera</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerMode((m) => (m === 'location' ? 'text' : 'location'))}
                className={`min-h-[40px] px-2 rounded-md border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'location'
                    ? 'bg-violet-700 border-violet-500 text-white'
                    : 'bg-[#080a1c] border-white/[0.16] text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>Lokasi</span>
              </button>
            </div>

            {composerMode === 'photo' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => composerFileRef.current?.click()}
                  className="min-h-[36px] px-3 rounded-md border border-white/[0.16] bg-[#080a1c] text-xs text-white"
                >
                  {pickText(lang, 'Pilih dari Perangkat', 'Choose from Device', 'اختر من الجهاز')}
                </button>
              </div>
            )}

            {composerMode === 'video' && (
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap gap-2">
                  {videos.slice(0, 2).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setComposerVideoId(v.id)}
                      className={`min-h-[36px] px-3 rounded-md border text-xs text-left break-words max-w-full ${
                        composerVideoId === v.id
                          ? 'bg-violet-700 border-violet-500 text-white'
                          : 'bg-[#080a1c] border-white/[0.16] text-slate-200'
                      }`}
                    >
                      Lampirkan: {v.title}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setComposerOpen(false);
                      navigate({ screen: 'video-upload' });
                    }}
                    className="min-h-[36px] px-3 rounded-md border border-white/[0.16] bg-[#080a1c] text-xs text-pink-200"
                  >
                    Rekam / Unggah Video 60d
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </ModalSheet>

      {/* Comments Modal Sheet */}
      {activeCommentPost && (
        <CommentsSheet
          open={Boolean(activeCommentPost)}
          title={`Komentar (${activeCommentPost.comments.length})`}
          placeholder="Tulis komentar..."
          emptyText="Belum ada komentar. Jadilah yang pertama berkomentar."
          targetId={activeCommentPost.id}
          targetType="post"
          postOwnerId={activeCommentPost.authorId}
          comments={activeCommentPost.comments}
          users={users}
          currentUserId={currentUser.id}
          isAdmin={isAdminUser}
          onClose={() => setCommentPostId(null)}
          onAddComment={(text, reply) => addPostComment(activeCommentPost.id, text, reply)}
          onToggleLike={(commentId) => toggleLikeComment(commentId, activeCommentPost.id, 'post')}
          onEditComment={(commentId, text) =>
            editComment(commentId, text, activeCommentPost.id, 'post')
          }
          onDeleteComment={(commentId) => deleteComment(commentId, activeCommentPost.id, 'post')}
          onReportComment={(commentId, reason, details, targetTitle, targetAuthorId) =>
            reportComment(commentId, reason, details, targetTitle, targetAuthorId)
          }
          showToast={showToast}
        />
      )}

      {/* Fullscreen Native Device Camera Overlay */}
      <SimpleDeviceCameraModal
        open={cameraOpen}
        onClose={handleCancelCamera}
        onUseCapture={handleUseCameraCapture}
      />

      {/* Post Share Bottom Sheet (text, photo, & video posts) */}
      {(() => {
        const shareTarget = sharePostId ? posts.find((p) => p.id === sharePostId) ?? null : null;
        const rawAuthor = shareTarget ? users[shareTarget.authorId] : undefined;
        const shareAuthor = shareTarget
          ? rawAuthor
            ? {
                ...rawAuthor,
                avatarUrl: rawAuthor.avatarUrl || shareTarget.authorAvatarUrl,
              }
            : shareTarget.authorId === currentUser.id || shareTarget.authorId === 'user-me'
              ? currentUser
              : {
                  ...currentUser,
                  id: shareTarget.authorId,
                  name: 'Pengguna JIVLAY',
                  username: 'pengguna',
                  initials: 'JV',
                  avatarUrl: shareTarget.authorAvatarUrl,
                }
          : null;
        const shareLinkedVideo = shareTarget?.videoId
          ? videos.find((v) => v.id === shareTarget.videoId)
          : undefined;
        const isOwner = Boolean(
          shareTarget &&
            (shareTarget.authorId === currentUser.id || shareTarget.authorId === 'user-me')
        );
        return (
          <PostShareSheet
            open={Boolean(shareTarget)}
            post={shareTarget}
            author={shareAuthor}
            linkedVideo={shareLinkedVideo}
            isOwner={isOwner}
            isAdmin={isAdminUser}
            onClose={() => setSharePostId(null)}
            onRecordShare={(postId, channel, silentToast) =>
              sharePost(postId, { channel, silentToast })
            }
            onToggleSave={toggleBookmarkPost}
            onNotInterested={markNotInterested}
            onBlockUser={blockUser}
            onDeletePost={deletePost}
            onEditPost={editPostContent}
            onReportPost={reportPost}
            showToast={showToast}
          />
        );
      })()}
    </div>
  );
};

interface FeedPostCardProps {
  post: SocialPost;
  author: ReturnType<typeof useApp>['currentUser'];
  linkedVideo?: ReturnType<typeof useApp>['videos'][number];
  onOpenAuthor: () => void;
  onOpenVideo: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onOpenComments: () => void;
  onShare: () => void;
  onNotInterested: () => void;
  onReport: () => void;
  lang: AppLanguage;
  nowMs: number;
}

const FeedPostCard: React.FC<FeedPostCardProps> = ({
  post,
  author,
  linkedVideo,
  onOpenAuthor,
  onOpenVideo,
  onToggleLike,
  onToggleBookmark,
  onOpenComments,
  onShare,
  onNotInterested,
  onReport,
  lang,
  nowMs,
}) => {
  const timeLabel = formatFacebookTime(post.createdAtMs, post.timestamp, nowMs);

  return (
    <article className="w-full max-w-full min-w-0 jivlay-neon-card jivlay-keep-light-text">
      <div className="py-2.5 space-y-2 min-w-0 max-w-full">
        {/* Post Header */}
        <div className="px-3 sm:px-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5">
          <button
            type="button"
            onClick={onOpenAuthor}
            className="col-start-1 row-span-2 self-start pt-0.5 shrink-0 hover:opacity-90"
            aria-label={author.name}
          >
            <Avatar user={author} size="sm" />
          </button>

          <button
            type="button"
            onClick={onOpenAuthor}
            className="col-start-2 row-start-1 text-left min-w-0 self-center hover:opacity-90"
          >
            <p className="jivlay-post-author truncate">{author.name}</p>
          </button>

          <div className="col-start-3 row-start-1 flex items-center gap-1.5 shrink-0 self-center">
            <button
              type="button"
              onClick={onNotInterested}
              title={pickText(lang, 'Tidak berminat', 'Not interested')}
              aria-label={pickText(lang, 'Tidak berminat', 'Not interested')}
              className="w-[34px] h-[34px] min-w-[34px] min-h-[34px] flex items-center justify-center jivlay-neon-circle-btn text-white"
            >
              <EyeOff className="w-4 h-4 text-white" />
            </button>
            <button
              type="button"
              onClick={onReport}
              title={pickText(lang, 'Laporkan postingan', 'Report post')}
              aria-label={pickText(lang, 'Laporkan postingan', 'Report post')}
              className="w-[34px] h-[34px] min-w-[34px] min-h-[34px] flex items-center justify-center jivlay-neon-circle-btn text-white"
            >
              <Flag className="w-4 h-4 text-white" />
            </button>
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-label={pickText(lang, 'Simpan postingan', 'Save post')}
              className="w-[34px] h-[34px] min-w-[34px] min-h-[34px] flex items-center justify-center jivlay-neon-circle-btn text-white"
            >
              <Bookmark className={`w-4 h-4 text-white ${post.isBookmarked ? 'fill-white' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAuthor}
            className="col-start-2 col-span-2 row-start-2 text-left min-w-0 -mt-0.5 hover:opacity-90"
          >
            <p className="jivlay-post-timestamp">{timeLabel}</p>
          </button>
        </div>

        {/* Post Text — transparent background, snug glowing thin glass ring */}
        {(() => {
          const textFont = post.type === 'text' ? getPostTextFont(post.textFont) : undefined;
          const textColor = post.type === 'text' ? getPostTextColor(post.textColor) : undefined;
          return (
            <div className="px-3 sm:px-4">
              <p
                className={`jivlay-post-text-ring text-sm leading-relaxed whitespace-pre-line break-words ${
                  textFont?.fontClass ?? ''
                } ${textColor?.textClass ?? 'text-white'}`}
              >
                {post.content}
              </p>
            </div>
          );
        })()}

        {/* Photo Attachment */}
        {post.imageUrl && (
          <div className="w-full rounded-none overflow-hidden border-0">
            <SmartImage
              src={post.imageUrl}
              alt="Foto postingan"
              className="w-full max-h-96 object-cover rounded-none"
            />
          </div>
        )}

        {/* Inline Short Video Preview */}
        {linkedVideo && (
          <button
            type="button"
            onClick={onOpenVideo}
            className="w-full block relative rounded-none overflow-hidden border-0 group text-left"
          >
            <div className="aspect-[16/10] sm:aspect-[16/9] w-full relative jivlay-keep-light-text">
              <SmartImage
                src={linkedVideo.thumbnailUrl}
                alt={linkedVideo.title}
                className="w-full h-full object-cover rounded-none"
              />
              <div className="absolute inset-0 flex items-center justify-center bg-transparent">
                <div className="w-12 h-12 rounded-full bg-transparent border border-[rgba(196,132,252,0.9)] shadow-[0_0_10px_rgba(168,85,247,0.7),inset_0_0_8px_rgba(168,85,247,0.35)] flex items-center justify-center text-white">
                  <Play className="w-5 h-5 fill-white ml-0.5 shrink-0" />
                </div>
              </div>
              <div className="absolute bottom-2 left-2 right-2 bg-transparent">
                <div className="jivlay-post-text-ring">
                  <p className="font-display text-sm font-semibold text-white break-words leading-snug">
                    {linkedVideo.title}
                  </p>
                  <p className="text-[11px] text-white/90">
                    Video Pendek · {linkedVideo.durationSec} detik · Ketuk untuk layar penuh
                  </p>
                </div>
              </div>
            </div>
          </button>
        )}

        {/* Action Footer — glowing neon divider + 3 glowing glass buttons */}
        <div className="jivlay-post-action-bar jivlay-neon-divider px-2.5 sm:px-3 pt-2.5 w-full max-w-full min-w-0 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={onToggleLike}
            className="jivlay-post-action-btn min-w-0 flex items-center justify-center gap-1 transition-all active:scale-95 hover:brightness-115"
          >
            <Heart className={`w-[15px] h-[15px] shrink-0 text-white ${post.isLiked ? 'fill-white' : ''}`} />
            <span className="font-mono-num">{post.likes}</span>
            <span>{pickText(lang, 'Suka', 'Like')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenComments}
            className="jivlay-post-action-btn min-w-0 flex items-center justify-center gap-1 transition-all active:scale-95 hover:brightness-115"
          >
            <MessageSquare className="w-[15px] h-[15px] shrink-0 text-white" />
            <span className="font-mono-num">{post.comments.length}</span>
            <span>{pickText(lang, 'Komentar', 'Comment')}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="jivlay-post-action-btn min-w-0 flex items-center justify-center gap-1 transition-all active:scale-95 hover:brightness-115"
          >
            <Share2 className="w-[15px] h-[15px] shrink-0 text-white" />
            <span className="font-mono-num">{post.shares}</span>
            <span>{pickText(lang, 'Bagikan', 'Share')}</span>
          </button>
        </div>
      </div>
    </article>
  );
};

export const CreatePostScreen: React.FC = () => {
  const {
    currentUser,
    createPost,
    publishShortVideo,
    goBack,
    navigate,
    setDirtyGuard,
    showToast,
    showDemoUiToCurrentUser,
    settings,
  } = useApp();
  const lang = settings.language;
  const [content, setContent] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | undefined>(undefined);
  const [selectedVideoClip, setSelectedVideoClip] = useState<{
    url: string;
    durationSec: number;
    thumbnailUrl?: string;
  } | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  useHideBottomNav(cameraOpen);
  const [textBg, setTextBg] = useState<PostTextBgId>('none');
  const [textFont, setTextFont] = useState<PostTextFontId>('modern');
  const [textColor, setTextColor] = useState<PostTextColorId>('white');
  const [mediaOverlays, setMediaOverlays] = useState<KabarkuTextOverlay[]>([]);
  const [overlayEditorOpen, setOverlayEditorOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isTextOnly = !selectedImage && !selectedVideoClip;
  const activeBg = getPostTextBackground(textBg);
  const activeFont = getPostTextFont(textFont) ?? POST_TEXT_FONTS[1];
  const activeColor = getPostTextColor(textColor) ?? POST_TEXT_COLORS[0];

  const handleSelectBg = (nextBgId: PostTextBgId) => {
    const nextBg = getPostTextBackground(nextBgId);
    setTextBg(nextBgId);
    setTextColor(nextBg.defaultColor);
  };

  useEffect(() => {
    const dirty = content.trim().length > 0 || Boolean(selectedImage) || Boolean(selectedVideoClip);
    setDirtyGuard(dirty);
    return () => setDirtyGuard(false);
  }, [content, selectedImage, selectedVideoClip, setDirtyGuard]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(pickText(lang, 'Pilih file foto yang valid', 'Select a valid image file'));
      return;
    }
    const url = URL.createObjectURL(file);
    setSelectedVideoClip(null);
    setSelectedImage(url);
    setMediaOverlays([]);
  };

  const handleUseCameraCapture = (result: DeviceCameraResult) => {
    setCameraOpen(false);
    setMediaOverlays([]);
    if (result.kind === 'photo') {
      setSelectedVideoClip(null);
      setSelectedImage(result.url);
      showToast(pickText(lang, 'Foto siap diberi caption dan diposting', 'Photo ready for caption and posting'));
      return;
    }
    setSelectedImage(undefined);
    setSelectedVideoClip({
      url: result.url,
      durationSec: result.durationSec ?? 15,
      thumbnailUrl: result.thumbnailUrl,
    });
    showToast(pickText(lang, 'Video siap diberi caption dan diposting', 'Video ready for caption and posting'));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !selectedImage && !selectedVideoClip) {
      showToast(pickText(lang, 'Tulis sesuatu atau tambahkan foto/video terlebih dahulu', 'Write something or attach a photo/video first'));
      return;
    }
    let resolvedVideoId: string | undefined;
    if (selectedVideoClip) {
      const captionBase = content.trim() || 'Video dari Kamera JIVLAY';
      resolvedVideoId = publishShortVideo({
        title: captionBase.slice(0, 60),
        caption: captionBase,
        audioTitle: 'Suara Asli · Kamera JIVLAY',
        durationSec: Math.min(60, Math.max(1, selectedVideoClip.durationSec)),
        thumbnailUrl: selectedVideoClip.thumbnailUrl,
        localVideoUrl: selectedVideoClip.url,
        visualScene: 'custom',
        privacy: 'Publik',
        textOverlays: mediaOverlays.length > 0 ? mediaOverlays : undefined,
      });
    }
    const postType = resolvedVideoId ? 'video' : selectedImage ? 'photo' : 'text';
    let finalImageUrl = selectedImage;
    if (postType === 'photo' && selectedImage && mediaOverlays.length > 0) {
      try {
        finalImageUrl = await bakeTextOverlaysOntoImage(selectedImage, mediaOverlays, 1080, 0.85);
      } catch {
        // fallback to original photo if canvas fails
      }
    }
    setDirtyGuard(false);
    createPost({
      content:
        content.trim() ||
        (resolvedVideoId
          ? pickText(lang, 'Membagikan video pendek baru', 'Shared a new video')
          : pickText(lang, 'Membagikan foto baru', 'Shared a new photo')),
      type: postType,
      imageUrl: finalImageUrl,
      videoId: resolvedVideoId,
      textBg: postType === 'text' && textBg !== 'none' ? textBg : undefined,
      textFont: postType === 'text' && textFont !== 'modern' ? textFont : undefined,
      textColor: postType === 'text' && (textBg !== 'none' || textColor !== 'white') ? textColor : undefined,
    });
    goBack();
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={pickText(lang, 'Buat Postingan', 'Create Post')}
        subtitle={pickText(lang, 'Beranda Sosial', 'Social Feed')}
      />

      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+2rem)] pl-safe pr-safe bg-[#080a1c] divide-y divide-white/[0.10]">
        {showDemoUiToCurrentUser && (
          <div className="px-4 py-3">
            <DemoNoticeBanner
              compact
              text={pickText(
                lang,
                'Postingan baru disimpan di sesi lokal aplikasi untuk pengujian antarmuka.',
                'New posts are saved locally for session testing.'
              )}
            />
          </div>
        )}

        <div className="px-4 py-4 space-y-4">
          <div className="flex items-center gap-3">
            <Avatar user={currentUser} size="sm" />
            <div>
              <p className="text-sm font-semibold text-white">{currentUser.name}</p>
              <p className="text-xs text-slate-400">
                {pickText(lang, 'Publik', 'Public')}
              </p>
            </div>
          </div>

          {isTextOnly && activeBg.id !== 'none' ? (
            <div
              className={`min-h-[200px] w-full rounded-md p-6 flex items-center justify-center transition-all ${activeBg.cardClass}`}
            >
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={pickText(lang, 'Apa kabarmu hari ini?', 'How are you doing today?')}
                className={`jivlay-raw-textarea w-full bg-transparent text-center text-base leading-relaxed focus:outline-none resize-none ${
                  activeFont.fontClass
                } ${activeColor.textClass} ${
                  textColor === 'dark'
                    ? 'placeholder:text-slate-800/55'
                    : 'placeholder:text-white/65'
                }`}
              />
            </div>
          ) : (
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={pickText(lang, 'Apa kabarmu hari ini?', 'How are you doing today?')}
              className={`w-full p-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none ${
                isTextOnly ? activeFont.fontClass : ''
              } ${isTextOnly ? activeColor.textClass : 'text-white'}`}
            />
          )}

          {isTextOnly && (
            <TextPostStyleControls
              textBg={textBg}
              textFont={textFont}
              textColor={textColor}
              onChangeBg={handleSelectBg}
              onChangeFont={setTextFont}
              onChangeColor={setTextColor}
            />
          )}

          {selectedImage && (
            <div className="relative overflow-hidden border border-white/[0.12] bg-black">
              <SmartImage src={selectedImage} alt={pickText(lang, 'Pratinjau foto', 'Photo preview')} className="w-full max-h-72 object-cover" />
              <TextOverlayStaticLayer overlays={mediaOverlays} zIndexClass="z-[5]" />
              <button
                type="button"
                onClick={() => setOverlayEditorOpen(true)}
                className="absolute top-2 left-2 z-10 min-h-[36px] px-3 rounded-full bg-black/75 border border-white/50 text-white jivlay-keep-light-text text-xs font-bold flex items-center gap-1.5"
              >
                <Type className="w-3.5 h-3.5" />
                <span>Edit Teks</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedImage(undefined);
                  setMediaOverlays([]);
                }}
                aria-label={pickText(lang, 'Hapus foto', 'Remove photo')}
                className="absolute top-2 right-2 z-10 min-w-[36px] min-h-[36px] rounded-md bg-black/75 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {selectedVideoClip && (
            <div className="relative overflow-hidden rounded-md border border-white/[0.14] bg-black">
              <video
                src={selectedVideoClip.url}
                poster={selectedVideoClip.thumbnailUrl}
                controls
                playsInline
                className="w-full max-h-72 object-contain bg-black"
              />
              <TextOverlayStaticLayer overlays={mediaOverlays} zIndexClass="z-[5]" />
              <button
                type="button"
                onClick={() => setOverlayEditorOpen(true)}
                className="absolute top-2 left-2 z-10 min-h-[36px] px-3 rounded-full bg-black/75 border border-white/50 text-white jivlay-keep-light-text text-xs font-bold flex items-center gap-1.5"
              >
                <Type className="w-3.5 h-3.5" />
                <span>Edit Teks</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedVideoClip(null);
                  setMediaOverlays([]);
                }}
                aria-label={pickText(lang, 'Hapus video', 'Remove video')}
                className="absolute top-2 right-2 z-10 min-w-[36px] min-h-[36px] rounded-full bg-black/75 text-white jivlay-keep-light-text flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <MediaTextOverlayModal
            open={overlayEditorOpen && Boolean(selectedImage || selectedVideoClip)}
            mediaType={selectedVideoClip ? 'video' : 'photo'}
            mediaUrl={selectedVideoClip?.url || selectedImage || ''}
            initialOverlays={mediaOverlays}
            onClose={() => setOverlayEditorOpen(false)}
            onSave={(next) => {
              setMediaOverlays(next);
              setOverlayEditorOpen(false);
            }}
          />

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-300">{pickText(lang, 'Lampirkan Media', 'Attach Media')}</p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3.5 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-medium text-white flex items-center gap-2"
              >
                <ImageIcon className="w-4 h-4 text-violet-300" />
                <span>{pickText(lang, 'Pilih Foto Perangkat', 'Choose Photo')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="min-h-[40px] px-3.5 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-medium text-emerald-200 flex items-center gap-2"
              >
                <Camera className="w-4 h-4 text-emerald-300" />
                <span>{pickText(lang, 'Kamera', 'Camera')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'video-upload' })}
                className="min-h-[40px] px-3.5 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-medium text-pink-200 flex items-center gap-2"
              >
                <Video className="w-4 h-4" />
                <span>{pickText(lang, 'Unggah Video 60d', 'Upload 60s Video')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 py-4">
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold"
          >
            {pickText(lang, 'Terbitkan Postingan', 'Publish Post')}
          </button>
        </div>
      </form>

      <SimpleDeviceCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onUseCapture={handleUseCameraCapture}
      />
    </div>
  );
};

export const GlobalSearchScreen: React.FC = () => {
  const { posts, videos, users, currentUser, navigate, setActiveVideoId, settings } = useApp();
  const lang = settings.language;
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const matchedUsers = useMemo(
    () =>
      Object.values(users).filter(
        (u) =>
          !settings.blockedUserIds.includes(u.id) &&
          (!q || u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q))
      ),
    [q, settings.blockedUserIds, users]
  );

  const matchedVideos = useMemo(
    () =>
      videos.filter(
        (v) => !q || v.title.toLowerCase().includes(q) || v.caption.toLowerCase().includes(q)
      ),
    [q, videos]
  );

  const matchedPosts = useMemo(
    () => posts.filter((p) => !q || p.content.toLowerCase().includes(q)),
    [posts, q]
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={pickText(lang, 'Pencarian JIVLAY', 'Search JIVLAY', 'البحث في JIVLAY')}
        subtitle={pickText(lang, 'Pengguna, Video, dan Postingan', 'Users, Videos, and Posts', 'المستخدمون والفيديوهات والمنشورات')}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+2rem)] pl-safe pr-safe bg-[#080a1c] divide-y divide-white/[0.10]">
        <div className="px-4 py-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={pickText(lang, 'Cari pengguna, video, atau postingan...', 'Search users, videos, or posts...', 'ابحث عن مستخدمين أو فيديوهات أو منشورات...')}
              autoFocus
              className="w-full min-h-[44px] ps-10 pe-4 rounded-full jivlay-search-pill text-sm text-white focus:outline-none"
            />
          </div>
        </div>

        <section className="py-3">
          <h2 className="px-4 pb-2 font-display text-xs font-bold uppercase tracking-wide text-slate-400">
            {pickText(lang, 'Pengguna & Kreator', 'Users & Creators', 'المستخدمون وصنّاع المحتوى')}
          </h2>
          <div className="divide-y divide-white/[0.08]">
            {matchedUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() =>
                  u.id === currentUser.id || u.id === 'user-me'
                    ? navigate({ screen: 'profile' })
                    : navigate({ screen: 'profile-other', params: { userId: u.id } })
                }
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/[0.05] text-start"
              >
                <Avatar user={u} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white break-words">{u.name}</p>
                  <p className="text-xs text-slate-400 break-words">@{u.username} · {u.location}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="py-3">
          <h2 className="px-4 pb-2 font-display text-xs font-bold uppercase tracking-wide text-slate-400">
            {pickText(lang, 'Video Pendek (Maks 60d)', 'Short Videos (Max 60s)', 'فيديوهات قصيرة (حد أقصى 60ث)')}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-px bg-white/[0.10]">
            {matchedVideos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setActiveVideoId(v.id);
                  navigate({ screen: 'video', params: { videoId: v.id } });
                }}
                className="overflow-hidden bg-[#080a1c] text-left"
              >
                <div className="aspect-[9/12] relative">
                  <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                  <div className="absolute bottom-0 left-0 right-0 bg-black/75 px-2.5 py-2">
                    <p className="text-xs font-semibold text-white break-words leading-snug">{v.title}</p>
                    <p className="font-mono-num text-[10px] text-violet-200 mt-0.5">{v.durationSec}d</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {matchedPosts.length > 0 && (
          <section className="py-3 pb-6">
            <h2 className="px-4 pb-2 font-display text-xs font-bold uppercase tracking-wide text-slate-400">
              {pickText(lang, 'Postingan Sosial', 'Social Posts')}
            </h2>
            <div className="divide-y divide-white/[0.08]">
              {matchedPosts.slice(0, 3).map((post) => (
                <div key={post.id} className="px-4 py-3 text-xs text-slate-300">
                  <p className="font-semibold text-white mb-1">{users[post.authorId]?.name}</p>
                  <p className="break-words">{post.content}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
