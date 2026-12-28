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
  MessageCircle,
  MessageSquare,
  Play,
  Search,
  Send,
  Share2,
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
import { pickText } from '../../i18n/translations';
import { checkIsCurrentUserAdmin } from '../../services/firebaseService';
import { useApp } from '../../state/AppContext';
import { AppLanguage, SocialPost } from '../../types/jivlay';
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
  <div className="space-y-3 rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
    <div className="space-y-1.5">
      <p className="text-[11px] font-medium text-slate-300">Background</p>
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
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
              className={`shrink-0 w-9 h-9 rounded-lg transition-all flex items-center justify-center ${bg.swatchClass} ${
                active
                  ? 'ring-2 ring-white ring-offset-2 ring-offset-[#100d26] scale-105'
                  : 'opacity-85 hover:opacity-100'
              }`}
            >
              {bg.id === 'none' && (
                <span className="text-[9px] font-semibold text-slate-300 leading-none">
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
              className={`shrink-0 min-h-[34px] px-3 rounded-lg text-xs whitespace-nowrap transition-colors border ${
                font.fontClass
              } ${
                active
                  ? 'bg-violet-500/30 border-violet-400 text-white'
                  : 'bg-white/[0.05] border-white/[0.08] text-slate-200 hover:bg-white/[0.1]'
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
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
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
              className={`shrink-0 w-7 h-7 rounded-full transition-all ${color.swatchClass} ${
                active
                  ? 'ring-2 ring-violet-400 ring-offset-2 ring-offset-[#100d26] scale-110'
                  : 'opacity-85 hover:opacity-100'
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
    unreadMessagesCount,
    unreadNotificationsCount,
    navigate,
    switchTab,
    toggleLikePost,
    toggleBookmarkPost,
    addPostComment,
    sharePost,
    deletePost,
    editPostContent,
    reportPost,
    blockUser,
    createPost,
    showToast,
    setActiveVideoId,
    showDemoUiToCurrentUser,
    settings,
    markNotInterested,
    firebaseUid,
  } = useApp();
  const lang = settings.language;

  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [sharePostId, setSharePostId] = useState<string | null>(null);
  const [isAdminUser, setIsAdminUser] = useState(false);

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

  // Bottom sheet composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  useHideBottomNav(cameraOpen);
  const [composerMode, setComposerMode] = useState<'text' | 'photo' | 'video' | 'location'>('text');
  const [composerText, setComposerText] = useState('');
  const [composerImage, setComposerImage] = useState<string | undefined>(undefined);
  const [composerVideoId, setComposerVideoId] = useState<string | undefined>(undefined);
  const [composerLocation, setComposerLocation] = useState('');
  const [composerTextBg, setComposerTextBg] = useState<PostTextBgId>('none');
  const [composerTextFont, setComposerTextFont] = useState<PostTextFontId>('modern');
  const [composerTextColor, setComposerTextColor] = useState<PostTextColorId>('white');
  const composerFileRef = useRef<HTMLInputElement | null>(null);

  const isComposerTextOnly = !composerImage && !composerVideoId;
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
    Boolean(composerVideoId);

  const handleComposerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Pilih file foto yang valid');
      return;
    }
    setComposerImage(URL.createObjectURL(file));
    setComposerMode('photo');
  };

  const resetComposer = () => {
    setComposerText('');
    setComposerImage(undefined);
    setComposerVideoId(undefined);
    setComposerLocation('');
    setComposerMode('text');
    setComposerTextBg('none');
    setComposerTextFont('modern');
    setComposerTextColor('white');
  };

  const handleSubmitComposerSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isComposerReady) {
      showToast('Tulis sesuatu atau pilih media terlebih dahulu');
      return;
    }
    const postType = composerVideoId ? 'video' : composerImage ? 'photo' : 'text';
    const locSuffix = composerLocation.trim() ? `\n\n📍 ${composerLocation.trim()}` : '';
    const finalContent =
      (composerText.trim() ||
        (composerVideoId
          ? 'Membagikan video pendek baru'
          : 'Membagikan foto baru')) + locSuffix;
    createPost({
      content: finalContent,
      type: postType,
      imageUrl: composerImage,
      videoId: composerVideoId,
      textBg: postType === 'text' && composerTextBg !== 'none' ? composerTextBg : undefined,
      textFont: postType === 'text' && composerTextFont !== 'modern' ? composerTextFont : undefined,
      textColor: postType === 'text' && (composerTextBg !== 'none' || composerTextColor !== 'white') ? composerTextColor : undefined,
    });
    resetComposer();
    setComposerOpen(false);
  };

  const handleUseCameraCapture = (result: DeviceCameraResult) => {
    setCameraOpen(false);
    if (result.kind === 'photo') {
      setComposerImage(result.url);
      setComposerMode('photo');
      showToast('Foto kamera siap diunggah di postingan');
      return;
    }
    setComposerOpen(false);
    navigate({
      screen: 'video-upload',
      params: {
        cameraVideoUrl: result.url,
        cameraDurationSec: result.durationSec ?? 15,
      },
    });
  };

  const handleOpenVideoFromFeed = (videoId: string) => {
    setActiveVideoId(videoId);
    navigate({ screen: 'video', params: { videoId } });
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommentPost || !commentDraft.trim()) return;
    addPostComment(activeCommentPost.id, commentDraft);
    setCommentDraft('');
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Unified Floating Pill Top Bar */}
      <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full max-w-full min-w-0 min-h-[48px] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => switchTab('profile')}
            aria-label={pickText(lang, 'Buka profil saya', 'Open my profile', 'فتح ملفي الشخصي')}
            className="min-h-[44px] min-w-0 max-w-[56%] flex items-center gap-2 p-1 sm:pe-3.5 jivlay-pill-interactive active:scale-95 pointer-events-auto"
          >
            <Avatar user={currentUser} size="sm" />
            <div className="text-start hidden sm:block min-w-0">
              <p className="text-sm font-semibold text-white leading-tight truncate">{currentUser.name}</p>
              <p className="text-[11px] text-violet-100/75 truncate">
                {pickText(lang, 'Beranda JIVLAY', 'JIVLAY Home', 'الرئيسية · JIVLAY')}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-0.5 sm:gap-1 p-1 jivlay-pill shrink-0 pointer-events-auto">
            <button
              type="button"
              onClick={() => navigate({ screen: 'search' })}
              aria-label={pickText(lang, 'Pencarian', 'Search', 'بحث')}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-transparent text-white hover:bg-white/[0.12] active:scale-95 transition-all shrink-0"
            >
              <Search className="w-[18px] h-[18px] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'notifications' })}
              aria-label={pickText(lang, 'Notifikasi', 'Notifications', 'الإشعارات')}
              className="relative w-10 h-10 rounded-full flex items-center justify-center bg-transparent text-white hover:bg-white/[0.12] active:scale-95 transition-all shrink-0"
            >
              <Bell className="w-[18px] h-[18px] shrink-0" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 end-1.5 min-w-[16px] h-4 px-1 rounded-full bg-violet-500 text-[10px] font-bold text-white flex items-center justify-center font-mono-num ring-1 ring-[#180d30]">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'messages' })}
              aria-label={pickText(lang, 'Pesan', 'Messages', 'الرسائل')}
              className="relative w-10 h-10 rounded-full flex items-center justify-center bg-transparent text-white hover:bg-white/[0.12] active:scale-95 transition-all shrink-0"
            >
              <MessageCircle className="w-[18px] h-[18px] shrink-0" />
              {unreadMessagesCount > 0 && (
                <span className="absolute top-1.5 end-1.5 min-w-[16px] h-4 px-1 rounded-full bg-pink-500 text-[10px] font-bold text-white flex items-center justify-center font-mono-num ring-1 ring-[#180d30]">
                  {unreadMessagesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'settings' })}
              aria-label={pickText(lang, 'Buka Pengaturan', 'Open Settings', 'فتح الإعدادات')}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-transparent text-white hover:bg-white/[0.12] active:scale-95 transition-all shrink-0"
            >
              <Menu className="w-[18px] h-[18px] shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Home Content */}
      <div className="scroll-area w-full max-w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] pb-[calc(var(--safe-bottom,0px)+6.5rem)] lg:pb-10 pl-safe pr-safe">
        <div className="w-full max-w-full px-3 sm:px-5 py-2.5 lg:py-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Social Feed Column */}
          <div className="lg:col-span-8 min-w-0 max-w-full space-y-4">
            {/* Post Composer Trigger */}
            <section aria-label={pickText(lang, 'Buat Postingan', 'Create Post', 'إنشاء منشور')} className="rounded-2xl crystal-glass p-3.5 sm:p-4">
              <div className="flex items-center gap-3">
                <Avatar user={currentUser} size="sm" />
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-white/[0.05] border border-white/[0.08] text-start text-sm text-slate-400 hover:text-slate-200 hover:bg-white/[0.08] transition-colors"
                >
                  {pickText(lang, 'Apa kabarmu hari ini?', 'How are you doing today?', 'كيف حالك اليوم؟')}
                </button>
              </div>
            </section>

            {/* Feed Header */}
            <div className="flex items-center justify-between px-1 text-xs text-slate-400">
              <span>{pickText(lang, 'Aliran Beranda', 'Home Feed', 'آخر المنشورات')}</span>
              <button
                type="button"
                onClick={() => navigate({ screen: 'video-upload' })}
                className="text-violet-300 hover:text-white font-medium"
              >
                {pickText(lang, 'Unggah Video 60d', 'Upload 60s Video', 'رفع فيديو 60ث')}
              </button>
            </div>

            {/* Mixed Vertical Social Feed (Bagian 4.D) */}
            <div className="space-y-4">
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
                  />
                );
              })}
            </div>
          </div>

          {/* Right Sidebar Quick Mobility Shortcut on Desktop */}
          <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <section className="rounded-2xl crystal-glass p-4 space-y-3">
              <h2 className="font-display text-sm font-semibold text-white">
                {pickText(lang, 'Layanan JIVLAY', 'JIVLAY Services', 'خدمات JIVLAY')}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                {pickText(
                  lang,
                  'Pesan ojek motor, mobil, pesan antar makanan, dan kurir langsung dari menu Customer.',
                  'Book motorbike rides, cars, food delivery, and couriers directly from the Customer tab.',
                  'اطلب رحلات الدراجة النارية والسيارة وتوصيل الطعام والطرود مباشرة من قسم العميل.'
                )}
              </p>
              <button
                type="button"
                onClick={() => switchTab('customer')}
                className="w-full min-h-[42px] rounded-xl aurora-cta text-xs font-semibold text-white flex items-center justify-center gap-1.5"
              >
                <span>{pickText(lang, 'Buka Customer', 'Open Customer', 'فتح قسم العميل')}</span>
                <ArrowRight className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            </section>
          </aside>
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
              className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold active:scale-[0.99] transition-transform"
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
          <div className="mx-auto w-10 h-1 rounded-full bg-white/20 -mt-1 mb-1 sm:hidden" />

          <div className="flex items-center gap-3">
            <Avatar user={currentUser} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{currentUser.name}</p>
              <p className="text-xs text-slate-400">Publik</p>
            </div>
          </div>

          {isComposerTextOnly && activeComposerBg.id !== 'none' ? (
            <div
              className={`min-h-[190px] w-full rounded-2xl p-5 flex items-center justify-center shadow-lg transition-all ${activeComposerBg.cardClass}`}
            >
              <textarea
                rows={4}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder="Apa kabarmu hari ini?"
                autoFocus
                className={`w-full bg-transparent text-center text-base leading-relaxed focus:outline-none resize-none ${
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
              className={`w-full p-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none ${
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
            <div className="relative rounded-xl overflow-hidden border border-white/10">
              <SmartImage src={composerImage} alt="Pratinjau foto" className="w-full max-h-56 object-cover" />
              <button
                type="button"
                onClick={() => setComposerImage(undefined)}
                aria-label="Hapus foto"
                className="absolute top-2 right-2 min-w-[36px] min-h-[36px] rounded-xl bg-black/75 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {composerVideoId && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.05] border border-pink-400/30">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-pink-200">Video Terlampir</p>
                <p className="text-xs text-white truncate">
                  {videos.find((v) => v.id === composerVideoId)?.title ?? 'Video Pendek'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerVideoId(undefined)}
                aria-label="Hapus lampiran video"
                className="min-w-[36px] min-h-[36px] rounded-lg bg-white/10 text-slate-300 flex items-center justify-center"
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
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          {/* Pilihan Teks / Foto / Video / Lokasi di dalam Bottom Sheet */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
            <p className="text-xs font-medium text-slate-300">Pilihan Postingan &amp; Media</p>
            <input
              ref={composerFileRef}
              type="file"
              accept="image/*"
              onChange={handleComposerFileChange}
              className="hidden"
            />
            {/* Pilihan Teks / Foto / Video / Kamera / Lokasi di dalam Bottom Sheet */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => setComposerMode('text')}
                className={`min-h-[42px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'text'
                    ? 'bg-blue-500/25 border border-blue-400/50 text-white'
                    : 'bg-white/[0.05] text-slate-200 hover:bg-white/[0.09]'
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
                className={`min-h-[42px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'photo'
                    ? 'bg-violet-500/25 border border-violet-400/50 text-white'
                    : 'bg-white/[0.05] text-slate-200 hover:bg-white/[0.09]'
                }`}
              >
                <ImageIcon className="w-4 h-4 text-violet-300 shrink-0" />
                <span>Foto</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerMode('video')}
                className={`min-h-[42px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'video'
                    ? 'bg-pink-500/25 border border-pink-400/50 text-white'
                    : 'bg-white/[0.05] text-slate-200 hover:bg-white/[0.09]'
                }`}
              >
                <Video className="w-4 h-4 text-pink-300 shrink-0" />
                <span>Video</span>
              </button>
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="min-h-[42px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors bg-white/[0.05] text-slate-200 hover:bg-white/[0.09]"
              >
                <Camera className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Kamera</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerMode((m) => (m === 'location' ? 'text' : 'location'))}
                className={`min-h-[42px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  composerMode === 'location'
                    ? 'bg-cyan-500/25 border border-cyan-400/50 text-white'
                    : 'bg-white/[0.05] text-slate-200 hover:bg-white/[0.09]'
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
                  className="min-h-[36px] px-3 rounded-lg bg-white/[0.07] text-xs text-white"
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
                      className={`min-h-[36px] px-3 rounded-lg text-xs text-left truncate max-w-full ${
                        composerVideoId === v.id
                          ? 'bg-pink-500/30 border border-pink-400 text-white'
                          : 'bg-white/[0.07] text-slate-200'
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
                    className="min-h-[36px] px-3 rounded-lg bg-white/[0.07] text-xs text-pink-200"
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
      <ModalSheet
        open={Boolean(activeCommentPost)}
        title={`Komentar (${activeCommentPost?.comments.length ?? 0})`}
        onClose={() => setCommentPostId(null)}
        footer={
          <form onSubmit={handleSendComment} className="flex items-center gap-2">
            <input
              type="text"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder="Tulis komentar..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <button
              type="submit"
              aria-label="Kirim komentar"
              className="min-w-[44px] min-h-[44px] rounded-xl aurora-cta text-white flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        }
      >
        <div className="space-y-3">
          {activeCommentPost?.comments.length ? (
            activeCommentPost.comments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/[0.04]">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-[11px] font-semibold text-white shrink-0">
                  {c.authorInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-white">{c.authorName}</span>
                    <span className="text-slate-500">· {c.timestamp}</span>
                  </div>
                  <p className="text-sm text-slate-200 mt-1">{c.text}</p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-400 text-center py-6">
              Belum ada komentar. Jadilah yang pertama berkomentar.
            </p>
          )}
        </div>
      </ModalSheet>

      {/* Simple Native Device Camera Overlay */}
      <SimpleDeviceCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onUseCapture={handleUseCameraCapture}
      />

      {/* TikTok-style Post Share Bottom Sheet (text, photo, & video posts) */}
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
}) => {
  const categoryLabel = {
    text: pickText(lang, 'Postingan', 'Post', 'منشور'),
    photo: pickText(lang, 'Foto', 'Photo', 'صورة'),
    video: pickText(lang, 'Video Pendek', 'Short Video', 'فيديو قصير'),
    activity: pickText(lang, 'Aktivitas Teman', 'Friend Activity', 'نشاط صديق'),
  }[post.type];

  return (
    <article className="w-full max-w-full min-w-0 rounded-2xl crystal-glass overflow-hidden">
      <div className="px-3 py-3.5 sm:p-4 space-y-3 min-w-0 max-w-full">
        {/* Post Header */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenAuthor}
            className="flex items-center gap-3 text-left min-w-0 hover:opacity-90"
          >
            <Avatar user={author} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{author.name}</p>
              <p className="text-xs text-slate-400 truncate">
                {categoryLabel} · {post.timestamp}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onNotInterested}
              title={pickText(lang, 'Tidak berminat', 'Not interested')}
              aria-label={pickText(lang, 'Tidak berminat', 'Not interested')}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl hover:bg-white/[0.06] text-slate-400 hover:text-white"
            >
              <EyeOff className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onReport}
              title={pickText(lang, 'Laporkan postingan', 'Report post')}
              aria-label={pickText(lang, 'Laporkan postingan', 'Report post')}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl hover:bg-white/[0.06] text-slate-400 hover:text-amber-300"
            >
              <Flag className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-label={pickText(lang, 'Simpan postingan', 'Save post')}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl hover:bg-white/[0.06] text-slate-300"
            >
              <Bookmark className={`w-4 h-4 ${post.isBookmarked ? 'fill-violet-400 text-violet-400' : ''}`} />
            </button>
          </div>
        </div>

        {/* Post Text */}
        {(() => {
          const textBg = post.type === 'text' ? getPostTextBackground(post.textBg) : undefined;
          const textFont = post.type === 'text' ? getPostTextFont(post.textFont) : undefined;
          const textColor = post.type === 'text' ? getPostTextColor(post.textColor) : undefined;
          if (textBg && textBg.id !== 'none' && !post.imageUrl && !linkedVideo) {
            return (
              <div
                className={`min-h-[180px] w-full rounded-2xl p-6 flex items-center justify-center shadow-md ${textBg.cardClass}`}
              >
                <p
                  className={`text-base leading-relaxed text-center whitespace-pre-line break-words ${
                    textFont?.fontClass ?? ''
                  } ${textColor?.textClass ?? 'text-white'}`}
                >
                  {post.content}
                </p>
              </div>
            );
          }
          return (
            <p
              className={`text-sm leading-relaxed whitespace-pre-line break-words ${
                textFont?.fontClass ?? ''
              } ${textColor?.textClass ?? 'text-slate-200'}`}
            >
              {post.content}
            </p>
          );
        })()}

        {/* Photo Attachment */}
        {post.imageUrl && (
          <div className="rounded-xl overflow-hidden border border-white/[0.08]">
            <SmartImage
              src={post.imageUrl}
              alt="Foto postingan"
              className="w-full max-h-96 object-cover"
            />
          </div>
        )}

        {/* Inline Short Video Preview */}
        {linkedVideo && (
          <button
            type="button"
            onClick={onOpenVideo}
            className="w-full relative rounded-2xl overflow-hidden border border-white/10 group text-left"
          >
            <div className="aspect-[16/10] sm:aspect-[16/9] w-full relative">
              <SmartImage
                src={linkedVideo.thumbnailUrl}
                alt={linkedVideo.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-14 h-14 jivlay-pill-interactive flex items-center justify-center text-white">
                  <Play className="w-6 h-6 fill-white ml-0.5 shrink-0" />
                </div>
              </div>
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2">
                <div className="min-w-0 max-w-full jivlay-caption-pill px-3 py-2">
                  <p className="font-display text-sm font-semibold text-white truncate">
                    {linkedVideo.title}
                  </p>
                  <p className="text-[11px] text-violet-100/80 truncate">
                    Video Pendek · {linkedVideo.durationSec} detik · Ketuk untuk layar penuh
                  </p>
                </div>
              </div>
            </div>
          </button>
        )}

        {/* Action Footer */}
        <div className="pt-2 border-t border-white/[0.07] w-full max-w-full min-w-0 flex items-center justify-between gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onToggleLike}
            className={`flex-auto min-w-0 min-h-[40px] sm:min-h-[42px] px-1 sm:px-3 rounded-xl flex items-center justify-center gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs font-medium whitespace-nowrap overflow-hidden transition-colors ${
              post.isLiked ? 'text-pink-400 bg-pink-500/10' : 'text-slate-300 hover:bg-white/[0.06]'
            }`}
          >
            <Heart className={`w-[15px] h-[15px] sm:w-4 sm:h-4 shrink-0 ${post.isLiked ? 'fill-pink-400' : ''}`} />
            <span className="font-mono-num shrink-0">{post.likes}</span>
            <span className="truncate min-w-0">{pickText(lang, 'Suka', 'Like')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenComments}
            className="flex-auto min-w-0 min-h-[40px] sm:min-h-[42px] px-1 sm:px-3 rounded-xl flex items-center justify-center gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs font-medium text-slate-300 hover:bg-white/[0.06] whitespace-nowrap overflow-hidden transition-colors"
          >
            <MessageSquare className="w-[15px] h-[15px] sm:w-4 sm:h-4 shrink-0" />
            <span className="font-mono-num shrink-0">{post.comments.length}</span>
            <span className="truncate min-w-0">{pickText(lang, 'Komentar', 'Comment')}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="flex-auto min-w-0 min-h-[40px] sm:min-h-[42px] px-1 sm:px-3 rounded-xl flex items-center justify-center gap-1 sm:gap-1.5 text-[10.5px] sm:text-xs font-medium text-slate-300 hover:bg-white/[0.06] whitespace-nowrap overflow-hidden transition-colors"
          >
            <Share2 className={`w-[15px] h-[15px] sm:w-4 sm:h-4 shrink-0`} />
            <span className="font-mono-num shrink-0">{post.shares}</span>
            <span className="truncate min-w-0">{pickText(lang, 'Bagikan', 'Share')}</span>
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
  const [textBg, setTextBg] = useState<PostTextBgId>('none');
  const [textFont, setTextFont] = useState<PostTextFontId>('modern');
  const [textColor, setTextColor] = useState<PostTextColorId>('white');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isTextOnly = !selectedImage;
  const activeBg = getPostTextBackground(textBg);
  const activeFont = getPostTextFont(textFont) ?? POST_TEXT_FONTS[1];
  const activeColor = getPostTextColor(textColor) ?? POST_TEXT_COLORS[0];

  const handleSelectBg = (nextBgId: PostTextBgId) => {
    const nextBg = getPostTextBackground(nextBgId);
    setTextBg(nextBgId);
    setTextColor(nextBg.defaultColor);
  };

  useEffect(() => {
    const dirty = content.trim().length > 0 || Boolean(selectedImage);
    setDirtyGuard(dirty);
    return () => setDirtyGuard(false);
  }, [content, selectedImage, setDirtyGuard]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(pickText(lang, 'Pilih file foto yang valid', 'Select a valid image file'));
      return;
    }
    const url = URL.createObjectURL(file);
    setSelectedImage(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !selectedImage) {
      showToast(pickText(lang, 'Tulis sesuatu atau tambahkan foto terlebih dahulu', 'Write something or attach a photo first'));
      return;
    }
    const postType = selectedImage ? 'photo' : 'text';
    setDirtyGuard(false);
    createPost({
      content: content.trim() || pickText(lang, 'Membagikan foto baru', 'Shared a new photo'),
      type: postType,
      imageUrl: selectedImage,
      textBg: postType === 'text' && textBg !== 'none' ? textBg : undefined,
      textFont: postType === 'text' && textFont !== 'modern' ? textFont : undefined,
      textColor: postType === 'text' && (textBg !== 'none' || textColor !== 'white') ? textColor : undefined,
    });
    goBack();
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Buat Postingan', 'Create Post')}
        subtitle={pickText(lang, 'Beranda Sosial', 'Social Feed')}
      />

      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] pb-[calc(var(--safe-bottom,0px)+2rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4">
        {showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text={pickText(
              lang,
              'Postingan baru disimpan di sesi lokal aplikasi untuk pengujian antarmuka.',
              'New posts are saved locally for session testing.'
            )}
          />
        )}

        <div className="rounded-2xl crystal-glass p-4 space-y-4">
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
              className={`min-h-[200px] w-full rounded-2xl p-6 flex items-center justify-center shadow-lg transition-all ${activeBg.cardClass}`}
            >
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={pickText(lang, 'Apa kabarmu hari ini?', 'How are you doing today?')}
                className={`w-full bg-transparent text-center text-base leading-relaxed focus:outline-none resize-none ${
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
              className={`w-full p-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none ${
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
            <div className="relative rounded-xl overflow-hidden border border-white/10">
              <SmartImage src={selectedImage} alt={pickText(lang, 'Pratinjau foto', 'Photo preview')} className="w-full max-h-72 object-cover" />
              <button
                type="button"
                onClick={() => setSelectedImage(undefined)}
                aria-label={pickText(lang, 'Hapus foto', 'Remove photo')}
                className="absolute top-2 right-2 min-w-[36px] min-h-[36px] rounded-xl bg-black/70 text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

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
                className="min-h-[42px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-white flex items-center gap-2"
              >
                <ImageIcon className="w-4 h-4 text-violet-300" />
                <span>{pickText(lang, 'Pilih Foto Perangkat', 'Choose Photo')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'video-upload' })}
                className="min-h-[42px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-pink-200 flex items-center gap-2"
              >
                <Video className="w-4 h-4" />
                <span>{pickText(lang, 'Unggah Video 60d', 'Upload 60s Video')}</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
        >
          {pickText(lang, 'Terbitkan Postingan', 'Publish Post')}
        </button>
      </form>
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
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Pencarian JIVLAY', 'Search JIVLAY', 'البحث في JIVLAY')}
        subtitle={pickText(lang, 'Pengguna, Video, dan Postingan', 'Users, Videos, and Posts', 'المستخدمون والفيديوهات والمنشورات')}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] pb-[calc(var(--safe-bottom,0px)+2rem)] p-4 sm:p-6 pl-safe pr-safe space-y-5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pickText(lang, 'Cari pengguna, video, atau postingan...', 'Search users, videos, or posts...', 'ابحث عن مستخدمين أو فيديوهات أو منشورات...')}
            autoFocus
            className="w-full min-h-[48px] ps-10 pe-4 rounded-xl crystal-glass text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-300">
            {pickText(lang, 'Pengguna & Kreator', 'Users & Creators', 'المستخدمون وصنّاع المحتوى')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {matchedUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() =>
                  u.id === currentUser.id || u.id === 'user-me'
                    ? navigate({ screen: 'profile' })
                    : navigate({ screen: 'profile-other', params: { userId: u.id } })
                }
                className="flex items-center gap-3 p-3 rounded-xl crystal-glass hover:bg-white/[0.07] text-start"
              >
                <Avatar user={u} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{u.name}</p>
                  <p className="text-xs text-slate-400 truncate">@{u.username} · {u.location}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-300">
            {pickText(lang, 'Video Pendek (Maks 60d)', 'Short Videos (Max 60s)', 'فيديوهات قصيرة (حد أقصى 60ث)')}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
            {matchedVideos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setActiveVideoId(v.id);
                  navigate({ screen: 'video', params: { videoId: v.id } });
                }}
                className="rounded-xl overflow-hidden crystal-glass text-left group"
              >
                <div className="aspect-[9/12] relative">
                  <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-2 left-2 right-2 jivlay-caption-pill p-2">
                    <p className="text-xs font-semibold text-white line-clamp-2">{v.title}</p>
                    <p className="font-mono-num text-[10px] text-violet-200 mt-0.5">{v.durationSec}d</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {matchedPosts.length > 0 && (
          <section className="space-y-2.5 pb-6">
            <h2 className="font-display text-sm font-semibold text-slate-300">
              {pickText(lang, 'Postingan Sosial', 'Social Posts')}
            </h2>
            <div className="space-y-2">
              {matchedPosts.slice(0, 3).map((post) => (
                <div key={post.id} className="p-3 rounded-xl crystal-glass text-xs text-slate-300">
                  <p className="font-semibold text-white mb-1">{users[post.authorId]?.name}</p>
                  <p className="line-clamp-2">{post.content}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
