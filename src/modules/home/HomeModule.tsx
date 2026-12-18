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
} from '../../components/shared/AppUI';
import {
  DeviceCameraResult,
  SimpleDeviceCameraModal,
} from '../../components/shared/SimpleDeviceCameraModal';
import { ASSET_IMAGES, formatRupiah } from '../../data/demoData';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { SocialPost } from '../../types/jivlay';

export const HomeScreen: React.FC = () => {
  const {
    currentUser,
    users,
    posts,
    products,
    videos,
    unreadMessagesCount,
    unreadNotificationsCount,
    navigate,
    switchTab,
    toggleLikePost,
    toggleBookmarkPost,
    addPostComment,
    sharePost,
    createPost,
    showToast,
    setActiveVideoId,
    setTicketSearchQuery,
    showDemoUiToCurrentUser,
    settings,
    markNotInterested,
  } = useApp();
  const lang = settings.language;

  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  // Bottom sheet composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<'text' | 'photo' | 'video' | 'location'>('text');
  const [composerText, setComposerText] = useState('');
  const [composerImage, setComposerImage] = useState<string | undefined>(undefined);
  const [composerVideoId, setComposerVideoId] = useState<string | undefined>(undefined);
  const [composerLocation, setComposerLocation] = useState('');
  const composerFileRef = useRef<HTMLInputElement | null>(null);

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
  };

  const handleSubmitComposerSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isComposerReady) {
      showToast('Tulis sesuatu atau pilih media terlebih dahulu');
      return;
    }
    const locSuffix = composerLocation.trim() ? `\n\n📍 ${composerLocation.trim()}` : '';
    const finalContent =
      (composerText.trim() ||
        (composerVideoId
          ? 'Membagikan video pendek baru'
          : 'Membagikan foto baru')) + locSuffix;
    createPost({
      content: finalContent,
      type: composerVideoId ? 'video' : composerImage ? 'photo' : 'text',
      imageUrl: composerImage,
      videoId: composerVideoId,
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
      {/* Transparent Floating Top Bar */}
      <header className="absolute top-0 left-0 right-0 z-30 pt-safe pl-safe pr-safe bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => switchTab('profile')}
            aria-label="Buka profil saya"
            className="min-h-[44px] flex items-center gap-2.5 pr-2 bg-transparent hover:opacity-85 active:scale-95 transition-all pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]"
          >
            <Avatar user={currentUser} size="sm" />
            <div className="text-left hidden sm:block">
              <p className="text-sm font-semibold text-white leading-tight">{currentUser.name}</p>
              <p className="text-[11px] text-slate-200/85">
                {showDemoUiToCurrentUser ? 'Beranda · Mode Demo' : 'Beranda JIVLAY'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 sm:gap-2 pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]">
            <button
              type="button"
              onClick={() => navigate({ screen: 'search' })}
              aria-label="Pencarian"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'notifications' })}
              aria-label="Notifikasi"
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-violet-500 text-[10px] font-bold text-white flex items-center justify-center font-mono-num">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'messages' })}
              aria-label={pickText(lang, 'Pesan', 'Messages')}
              className="relative min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all"
            >
              <MessageCircle className="w-5 h-5" />
              {unreadMessagesCount > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-pink-500 text-[10px] font-bold text-white flex items-center justify-center font-mono-num">
                  {unreadMessagesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'settings' })}
              aria-label={pickText(lang, 'Buka Pusat Pengaturan Jivlo', 'Open Jivlo Settings Center')}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Home Content (100% Full Height behind floating Top Bar & Bottom Nav) */}
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.5rem)] pb-24 lg:pb-10 pl-safe pr-safe">
        <div className="w-full px-3 sm:px-5 py-3.5 lg:py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Social Feed Column */}
          <div className="lg:col-span-8 space-y-4">
            {/* Post Composer Trigger ONLY (Foto Profil + Kolom "Apa yang sedang kamu pikirkan?") */}
            <section aria-label={pickText(lang, 'Buat Postingan', 'Create Post')} className="rounded-2xl crystal-glass p-3.5 sm:p-4">
              <div className="flex items-center gap-3">
                <Avatar user={currentUser} size="sm" />
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-white/[0.05] border border-white/[0.08] text-left text-sm text-slate-400 hover:text-slate-200 hover:bg-white/[0.08] transition-colors"
                >
                  {pickText(lang, 'Apa yang sedang kamu pikirkan?', "What's on your mind?")}
                </button>
              </div>
            </section>

            {/* Demo Notice */}
            <div className="flex items-center justify-between px-1 text-xs text-slate-400">
              <span>{pickText(lang, 'Aliran Beranda · Data Demo Lokal', 'Home Feed · Local Demo Data')}</span>
              <button
                type="button"
                onClick={() => navigate({ screen: 'video-upload' })}
                className="text-violet-300 hover:text-white font-medium"
              >
                {pickText(lang, 'Unggah Video 60d', 'Upload 60s Video')}
              </button>
            </div>

            {/* Mixed Vertical Social Feed (Bagian 4.D) */}
            <div className="space-y-4">
              {posts.map((post) => {
                const author = users[post.authorId] ?? currentUser;
                const linkedVideo = post.videoId ? videos.find((v) => v.id === post.videoId) : undefined;
                const linkedProduct = post.marketProductId
                  ? products.find((p) => p.id === post.marketProductId)
                  : undefined;

                return (
                  <FeedPostCard
                    key={post.id}
                    post={post}
                    author={author}
                    linkedVideo={linkedVideo}
                    linkedProduct={linkedProduct}
                    onOpenAuthor={() =>
                      author.id === currentUser.id
                        ? switchTab('profile')
                        : navigate({ screen: 'profile-other', params: { userId: author.id } })
                    }
                    onOpenVideo={() => linkedVideo && handleOpenVideoFromFeed(linkedVideo.id)}
                    onOpenProduct={() =>
                      linkedProduct &&
                      navigate({ screen: 'market-detail', params: { productId: linkedProduct.id } })
                    }
                    onOpenTravel={() => {
                      if (post.travelHighlight) {
                        setTicketSearchQuery((prev) => ({
                          ...prev,
                          transportType: post.travelHighlight!.transportType,
                          origin: post.travelHighlight!.origin,
                          destination: post.travelHighlight!.destination,
                        }));
                      }
                      navigate({ screen: 'mobility-tickets' });
                    }}
                    onToggleLike={() => toggleLikePost(post.id)}
                    onToggleBookmark={() => toggleBookmarkPost(post.id)}
                    onOpenComments={() => setCommentPostId(post.id)}
                    onShare={() => sharePost(post.id)}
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

          {/* Right Sidebar Discovery on Desktop */}
          <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <section className="rounded-2xl crystal-glass p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-white">Inspirasi Perjalanan</h2>
                <button
                  type="button"
                  onClick={() => switchTab('customer')}
                  className="text-xs text-pink-300 hover:text-white"
                >
                  Buka Customer
                </button>
              </div>
              <div className="rounded-xl overflow-hidden border border-white/10">
                <SmartImage
                  src={ASSET_IMAGES.auroraHero}
                  alt="Swiss Alpine Route"
                  className="w-full h-32 object-cover"
                />
                <div className="p-3 bg-white/[0.03] space-y-2">
                  <p className="text-xs font-semibold text-white">
                    Amerika Serikat → Swiss &amp; Jakarta → Surabaya
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Simulasikan pencarian jadwal tiket bus, kereta, hingga pesawat di dalam JIVLAY Mobility.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'mobility-tickets' })}
                    className="w-full min-h-[40px] rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                  >
                    <span>Cari Tiket di Mobility</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>

      {/* Create Post Bottom Sheet (Hanya muncul setelah kolom "Apa yang sedang kamu pikirkan?" diklik) */}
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
              <p className="text-xs text-slate-400">
                {showDemoUiToCurrentUser ? 'Publik · Mode Demo' : 'Publik'}
              </p>
            </div>
          </div>

          <textarea
            rows={4}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder="Apa yang sedang kamu pikirkan?"
            autoFocus
            className="w-full p-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none"
          />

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
                  Pilih dari Perangkat
                </button>
                <button
                  type="button"
                  onClick={() => setComposerImage(ASSET_IMAGES.auroraHero)}
                  className="min-h-[36px] px-3 rounded-lg bg-white/[0.07] text-xs text-slate-200"
                >
                  Pakai Foto Contoh Aurora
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
              placeholder="Tulis komentar demo..."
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
    </div>
  );
};

interface FeedPostCardProps {
  post: SocialPost;
  author: ReturnType<typeof useApp>['currentUser'];
  linkedVideo?: ReturnType<typeof useApp>['videos'][number];
  linkedProduct?: ReturnType<typeof useApp>['products'][number];
  onOpenAuthor: () => void;
  onOpenVideo: () => void;
  onOpenProduct: () => void;
  onOpenTravel: () => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onOpenComments: () => void;
  onShare: () => void;
  onNotInterested: () => void;
  onReport: () => void;
  lang: 'id' | 'en';
}

const FeedPostCard: React.FC<FeedPostCardProps> = ({
  post,
  author,
  linkedVideo,
  linkedProduct,
  onOpenAuthor,
  onOpenVideo,
  onOpenProduct,
  onOpenTravel,
  onToggleLike,
  onToggleBookmark,
  onOpenComments,
  onShare,
  onNotInterested,
  onReport,
  lang,
}) => {
  const categoryLabel = {
    text: pickText(lang, 'Postingan', 'Post'),
    photo: pickText(lang, 'Foto', 'Photo'),
    video: pickText(lang, 'Video Pendek', 'Short Video'),
    activity: pickText(lang, 'Aktivitas Teman', 'Friend Activity'),
    market: 'JIVLAY Market',
    travel: pickText(lang, 'Info Perjalanan', 'Travel Info'),
  }[post.type];

  return (
    <article className="rounded-2xl crystal-glass overflow-hidden">
      <div className="p-4 space-y-3">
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
        <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{post.content}</p>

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
                <div className="w-14 h-14 rounded-full crystal-glass aurora-border-glow flex items-center justify-center text-white">
                  <Play className="w-6 h-6 fill-white ml-0.5" />
                </div>
              </div>
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-white truncate">
                    {linkedVideo.title}
                  </p>
                  <p className="text-xs text-slate-300 truncate">
                    Video Pendek · {linkedVideo.durationSec} detik · Ketuk untuk layar penuh
                  </p>
                </div>
              </div>
            </div>
          </button>
        )}

        {/* Embedded Market Product Card */}
        {linkedProduct && (
          <button
            type="button"
            onClick={onOpenProduct}
            className="w-full flex items-center gap-3.5 p-3 rounded-xl bg-white/[0.04] border border-white/[0.09] hover:bg-white/[0.08] transition-colors text-left"
          >
            <SmartImage
              src={linkedProduct.images[0]}
              alt={linkedProduct.title}
              className="w-20 h-20 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs text-blue-300 font-medium">JIVLAY Market · {linkedProduct.category}</p>
              <p className="text-sm font-semibold text-white line-clamp-1">{linkedProduct.title}</p>
              <p className="font-mono-num text-sm font-bold text-violet-300">
                {formatRupiah(linkedProduct.price)}
              </p>
              <p className="text-xs text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                <span>{linkedProduct.location} · {linkedProduct.condition}</span>
              </p>
            </div>
          </button>
        )}

        {/* Embedded Travel Highlight */}
        {post.travelHighlight && (
          <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-500/10 via-violet-500/10 to-pink-500/10 border border-white/10 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-pink-300 font-medium">JIVLAY Mobility · Tiket Perjalanan</p>
                <p className="text-sm font-semibold text-white mt-0.5">{post.travelHighlight.title}</p>
                <p className="text-xs text-slate-300 mt-0.5">{post.travelHighlight.routeLabel}</p>
              </div>
              <span className="font-mono-num text-xs font-semibold text-violet-200 shrink-0">
                {post.travelHighlight.priceLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenTravel}
              className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <span>Buka Pemesanan Tiket di Mobility</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Action Footer */}
        <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleLike}
            className={`min-h-[42px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors ${
              post.isLiked ? 'text-pink-400 bg-pink-500/10' : 'text-slate-300 hover:bg-white/[0.06]'
            }`}
          >
            <Heart className={`w-4 h-4 ${post.isLiked ? 'fill-pink-400' : ''}`} />
            <span className="font-mono-num">{post.likes}</span>
            <span>{pickText(lang, 'Suka', 'Like')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenComments}
            className="min-h-[42px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            <span className="font-mono-num">{post.comments.length}</span>
            <span>{pickText(lang, 'Komentar', 'Comment')}</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="min-h-[42px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.06] transition-colors"
          >
            <Share2 className="w-4 h-4" />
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    setDirtyGuard(false);
    createPost({
      content: content.trim() || pickText(lang, 'Membagikan foto baru', 'Shared a new photo'),
      type: selectedImage ? 'photo' : 'text',
      imageUrl: selectedImage,
    });
    goBack();
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Buat Postingan', 'Create Post')}
        subtitle={pickText(lang, 'Beranda Sosial', 'Social Feed')}
      />

      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-4">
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

          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={pickText(lang, 'Apa yang sedang kamu pikirkan?', "What's on your mind?")}
            className="w-full p-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none"
          />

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
                onClick={() => setSelectedImage(ASSET_IMAGES.auroraHero)}
                className="min-h-[42px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-slate-200"
              >
                {pickText(lang, 'Pakai Foto Contoh Aurora', 'Use Sample Photo')}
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
  const { posts, products, videos, users, currentUser, navigate, setActiveVideoId, settings } = useApp();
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

  const matchedProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q)
      ),
    [products, q]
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
        title={pickText(lang, 'Pencarian JIVLAY', 'Search JIVLAY')}
        subtitle={pickText(lang, 'Sosial, Video, Market, dan Rute', 'Social, Video, Market, and Routes')}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pickText(lang, 'Cari pengguna, produk Market, video, atau postingan...', 'Search users, products, videos, or posts...')}
            autoFocus
            className="w-full min-h-[48px] pl-10 pr-4 rounded-xl crystal-glass text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
          />
        </div>

        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-300">
            {pickText(lang, 'Pengguna & Kreator', 'Users & Creators')}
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
                className="flex items-center gap-3 p-3 rounded-xl crystal-glass hover:bg-white/[0.07] text-left"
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
          <h2 className="font-display text-sm font-semibold text-slate-300">Produk JIVLAY Market</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {matchedProducts.slice(0, 6).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate({ screen: 'market-detail', params: { productId: p.id } })}
                className="flex items-center gap-3 p-2.5 rounded-xl crystal-glass hover:bg-white/[0.07] text-left"
              >
                <SmartImage src={p.images[0]} alt={p.title} className="w-14 h-14 rounded-lg object-cover shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{p.title}</p>
                  <p className="font-mono-num text-xs text-violet-300 font-semibold mt-0.5">{formatRupiah(p.price)}</p>
                  <p className="text-[11px] text-slate-400">{p.location}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-300">
            {pickText(lang, 'Video Pendek (Maks 60d)', 'Short Videos (Max 60s)')}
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
                  <div className="absolute bottom-2 left-2 right-2">
                    <p className="text-xs font-semibold text-white line-clamp-2">{v.title}</p>
                    <p className="font-mono-num text-[10px] text-slate-300 mt-0.5">{v.durationSec}d</p>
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
