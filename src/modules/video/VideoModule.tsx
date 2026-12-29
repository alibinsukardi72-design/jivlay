import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Clock,
  EyeOff,
  Flag,
  Heart,
  History,
  ListVideo,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Share2,
  Upload,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Avatar,
  ModalSheet,
  SmartImage,
  TopBar,
} from '../../components/shared/AppUI';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { checkIsCurrentUserAdmin } from '../../services/firebaseService';
import { AppLanguage, ShortVideo } from '../../types/jivlay';
import { CommentsSheet } from '../../components/shared/CommentsSheet';
import { VideoShareSheet } from './VideoShareSheet';

interface VideoSlideProps {
  lang: AppLanguage;
  showCaptions: boolean;
  video: ShortVideo;
  creator: ReturnType<typeof useApp>['currentUser'];
  isCurrentUser: boolean;
  isActive: boolean;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onOpenCreator: () => void;
  onToggleLike: () => void;
  onOpenComments: () => void;
  onToggleSave: () => void;
  onShare: () => void;
  onToggleFollow: () => void;
  onNotInterested: () => void;
  onReportVideo: () => void;
}

const VideoSlide: React.FC<VideoSlideProps> = ({
  lang,
  showCaptions,
  video,
  creator,
  isCurrentUser,
  isActive,
  isPlaying,
  onTogglePlay,
  onOpenCreator,
  onToggleLike,
  onOpenComments,
  onToggleSave,
  onShare,
  onToggleFollow,
  onNotInterested,
  onReportVideo,
}) => {
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const maxDuration = Math.min(60, video.durationSec);
  const activePlaying = isActive && isPlaying;

  // Reset elapsed time when slide becomes inactive so re-entering starts cleanly
  useEffect(() => {
    if (!isActive) {
      setElapsedSec(0);
    }
  }, [isActive]);

  // Keep DOM video element mute state synced
  useEffect(() => {
    const el = videoElRef.current;
    if (!el) return;
    el.muted = isMuted;
  }, [isMuted]);

  // Lightweight playback timer for simulated local demo clips (auto-plays when active, pauses when inactive)
  useEffect(() => {
    if (!activePlaying || video.localVideoUrl) return;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      setElapsedSec((prev) => (prev + 1 >= maxDuration ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activePlaying, maxDuration, video.localVideoUrl]);

  // Real <video> sync: active slide auto-plays, inactive slides auto-pause immediately
  useEffect(() => {
    const el = videoElRef.current;
    if (!el || !video.localVideoUrl) return;
    if (activePlaying) {
      el.muted = isMuted;
      el.play().catch(() => {
        // Fallback to muted playback if browser autoplay policy blocks unmuted play
        el.muted = true;
        setIsMuted(true);
        el.play().catch(() => undefined);
      });
    } else {
      el.pause();
      if (!isActive) {
        el.currentTime = 0;
      }
    }
  }, [activePlaying, isActive, isMuted, video.localVideoUrl]);

  const progressPct = Math.min(100, (elapsedSec / Math.max(1, maxDuration)) * 100);

  return (
    <section
      data-video-id={video.id}
      className="relative w-full h-full min-h-full shrink-0 snap-start snap-always overflow-hidden bg-black flex items-center justify-center"
    >
      {/* Fullscreen Media Surface (z-0 lowest layer) */}
      {video.localVideoUrl ? (
        <video
          ref={videoElRef}
          src={video.localVideoUrl}
          className="absolute inset-0 w-full h-full object-cover object-center z-0"
          loop
          playsInline
          muted={isMuted}
          onClick={onTogglePlay}
          onTimeUpdate={(e) => {
            if (!isActive) return;
            const sec = Math.floor(e.currentTarget.currentTime);
            setElapsedSec(Math.min(maxDuration, sec));
          }}
        />
      ) : (
        <div className="absolute inset-0 w-full h-full cursor-pointer z-0" onClick={onTogglePlay}>
          <SmartImage
            src={video.thumbnailUrl}
            alt={video.title}
            eager
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}

      {/* Measured Contrast Scrims (z-[5]) for readable text on bright and dark videos */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-20 bg-black/45 pointer-events-none z-[5]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[42%] bg-black/55 pointer-events-none z-[5]"
      />

      {/* Center Play/Pause Visual Feedback (z-10) */}
      {isActive && !isPlaying && (
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label="Putar video"
          className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/60 border border-white/25 flex items-center justify-center text-white z-10"
        >
          <Play className="w-7 h-7 fill-white ml-0.5 shrink-0" />
        </button>
      )}

      {/* Right Vertical Action Rail (z-20, safe inset from right edge, never overlaps caption) */}
      <div className="absolute right-[calc(var(--safe-right,0px)+0.75rem)] sm:right-[calc(var(--safe-right,0px)+1rem)] bottom-[calc(1.25rem+var(--safe-bottom,0px))] lg:bottom-6 z-20 flex flex-col items-center gap-3 max-w-[60px] max-h-[calc(100%-6.25rem)] overflow-y-auto no-scrollbar shrink-0">
        <button
          type="button"
          onClick={onOpenCreator}
          aria-label={`Profil kreator ${creator.name}`}
          className="relative shrink-0 rounded-full ring-1 ring-white/40"
        >
          <Avatar user={creator} size="md" className="ring-0" />
        </button>

        <button
          type="button"
          onClick={onToggleLike}
          className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
        >
          <div className="w-10 h-10 flex items-center justify-center shrink-0">
            <Heart className={`w-6 h-6 shrink-0 ${video.isLiked ? 'fill-pink-500 text-pink-500' : 'text-white'}`} />
          </div>
          <span className="font-mono-num text-[11px] font-semibold text-white leading-none">
            {video.likes}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenComments}
          className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
        >
          <div className="w-10 h-10 flex items-center justify-center text-white shrink-0">
            <MessageCircle className="w-6 h-6 shrink-0" />
          </div>
          <span className="font-mono-num text-[11px] font-semibold text-white leading-none">
            {video.comments.length}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleSave}
          className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
        >
          <div className="w-10 h-10 flex items-center justify-center shrink-0">
            <Bookmark className={`w-6 h-6 shrink-0 ${video.isSaved ? 'fill-violet-400 text-violet-400' : 'text-white'}`} />
          </div>
          <span className="text-[11px] font-semibold text-white leading-none">
            {pickText(lang, 'Simpan', 'Save')}
          </span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="flex flex-col items-center gap-0.5 min-w-[44px] shrink-0"
        >
          <div className="w-10 h-10 flex items-center justify-center text-white shrink-0">
            <Share2 className="w-6 h-6 shrink-0" />
          </div>
          <span className="font-mono-num text-[11px] font-semibold text-white leading-none">
            {video.shares}
          </span>
        </button>

        <button
          type="button"
          onClick={onNotInterested}
          aria-label={pickText(lang, 'Tidak tertarik', 'Not interested')}
          className="flex flex-col items-center min-w-[40px] shrink-0"
        >
          <div className="w-9 h-9 flex items-center justify-center text-white/90 hover:text-white shrink-0">
            <EyeOff className="w-5 h-5 shrink-0" />
          </div>
        </button>

        <button
          type="button"
          onClick={onReportVideo}
          aria-label={pickText(lang, 'Laporkan video', 'Report video')}
          className="flex flex-col items-center min-w-[40px] shrink-0"
        >
          <div className="w-9 h-9 flex items-center justify-center text-rose-300 hover:text-rose-200 shrink-0">
            <Flag className="w-5 h-5 shrink-0" />
          </div>
        </button>
      </div>

      {/* Bottom Caption, Music, Sound Toggle & Progress Scrubber (z-20, safely clear of right action rail) */}
      <div className="absolute left-[calc(var(--safe-left,0px)+0.75rem)] right-[calc(5rem+var(--safe-right,0px))] sm:right-[calc(5.75rem+var(--safe-right,0px))] bottom-[calc(1.25rem+var(--safe-bottom,0px))] lg:bottom-6 z-20 pointer-events-auto min-w-0 max-w-full">
        <div className="space-y-1.5 min-w-0 max-w-full">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <button
              type="button"
              onClick={onOpenCreator}
              className="font-display text-sm font-bold text-white hover:underline break-words text-left"
            >
              @{creator.username}
            </button>
            {!isCurrentUser && (
              <button
                type="button"
                onClick={onToggleFollow}
                className={`min-h-[28px] px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0 ${
                  creator.isFollowed
                    ? 'border border-white/30 bg-black/50 text-white'
                    : 'bg-violet-700 hover:bg-violet-600 text-white'
                }`}
              >
                {creator.isFollowed ? (
                  <>
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{pickText(lang, 'Mengikuti', 'Following')}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>{pickText(lang, 'Ikuti', 'Follow')}</span>
                  </>
                )}
              </button>
            )}
          </div>

          <p className="text-sm font-semibold text-white leading-snug break-words">{video.title}</p>
          {showCaptions && video.caption && (
            <p className="text-xs text-white/90 leading-relaxed break-words">{video.caption}</p>
          )}

          <div className="flex items-center gap-1.5 text-[11px] text-white/85 min-w-0">
            <Music2 className="w-3.5 h-3.5 text-pink-300 shrink-0" />
            <span className="break-words min-w-0">{video.audioTitle}</span>
          </div>

          <div className="flex items-center gap-2 pt-0.5 min-w-0">
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={activePlaying ? pickText(lang, 'Jeda video', 'Pause video') : pickText(lang, 'Putar video', 'Play video')}
              className="w-8 h-8 flex items-center justify-center text-white shrink-0"
            >
              {activePlaying ? <Pause className="w-4 h-4 shrink-0" /> : <Play className="w-4 h-4 shrink-0" />}
            </button>
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? pickText(lang, 'Nyalakan suara', 'Unmute video') : pickText(lang, 'Bisukan suara', 'Mute video')}
              className="w-8 h-8 flex items-center justify-center text-white shrink-0"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-300 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
            </button>
            <div className="flex-1 min-w-[32px] h-1 bg-white/30 overflow-hidden">
              <div
                className="h-full bg-violet-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono-num text-[10px] sm:text-[11px] text-white/90 shrink-0 whitespace-nowrap">
              0:{String(elapsedSec).padStart(2, '0')} / 0:{String(maxDuration).padStart(2, '0')}
            </span>
          </div>
          <p className="text-[10.5px] text-white/75">
            {pickText(lang, 'Maksimal 60 detik', 'Max 60s')} · {video.privacy}
          </p>
        </div>
      </div>
    </section>
  );
};

export const VideoFeedScreen: React.FC = () => {
  const {
    videos,
    users,
    currentUser,
    settings,
    activeVideoId,
    setActiveVideoId,
    recordVideoWatch,
    toggleLikeVideo,
    toggleSaveVideo,
    toggleFollowUser,
    addVideoComment,
    toggleLikeComment,
    editComment,
    deleteComment,
    reportComment,
    shareVideo,
    deleteVideo,
    editVideoCaption,
    reportVideo,
    blockUser,
    markNotInterested,
    canViewerCommentOnOwner,
    firebaseUid,
    goBack,
    canGoBack,
    switchTab,
    navigate,
    showToast,
  } = useApp();
  const lang = settings.language;

  const [tab, setTab] = useState<'foryou' | 'following'>('foryou');
  const [isPlaying, setIsPlaying] = useState<boolean>(settings.autoplayVideo);
  const [commentOpen, setCommentOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [shareVideoId, setShareVideoId] = useState<string | null>(null);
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
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const didInitialSyncRef = useRef<boolean>(false);
  const jumpTargetIdRef = useRef<string | null>(null);
  const jumpTimerRef = useRef<number | null>(null);

  const visibleVideos = useMemo(() => {
    if (tab === 'following') {
      const followed = videos.filter((v) => users[v.creatorId]?.isFollowed || v.creatorId === currentUser.id);
      return followed.length > 0 ? followed : videos;
    }
    return videos;
  }, [currentUser.id, tab, users, videos]);

  const currentIndex = useMemo(() => {
    const idx = visibleVideos.findIndex((v) => v.id === activeVideoId);
    return idx >= 0 ? idx : 0;
  }, [activeVideoId, visibleVideos]);

  const activeVideo = visibleVideos[currentIndex] ?? videos[0];

  // Auto-play active video (respecting settings.autoplayVideo) and record watch history whenever activeVideo changes
  useEffect(() => {
    setIsPlaying(settings.autoplayVideo);
    if (activeVideo) {
      recordVideoWatch(activeVideo.id);
    }
  }, [activeVideo?.id, recordVideoWatch, settings.autoplayVideo]);

  // Synchronize scroll position on initial mount or tab change (without fighting user swipe)
  useEffect(() => {
    const container = feedContainerRef.current;
    if (!container || didInitialSyncRef.current) return;
    didInitialSyncRef.current = true;
    container.scrollTo({ top: currentIndex * container.clientHeight, behavior: 'auto' });
  }, [currentIndex, tab]);

  // Keep current slide aligned on viewport resize / orientation change
  useEffect(() => {
    const onResize = () => {
      const container = feedContainerRef.current;
      if (!container) return;
      container.scrollTo({ top: currentIndex * container.clientHeight, behavior: 'auto' });
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [currentIndex]);

  // Detect active snapped slide during vertical swipe or scroll gesture
  useEffect(() => {
    const container = feedContainerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const vidId = entry.target.getAttribute('data-video-id');
            if (!vidId) continue;
            if (jumpTargetIdRef.current) {
              if (vidId === jumpTargetIdRef.current) {
                jumpTargetIdRef.current = null;
              }
              continue;
            }
            if (vidId !== activeVideoId) {
              setActiveVideoId(vidId);
            }
          }
        }
      },
      {
        root: container,
        threshold: [0.65],
      }
    );

    const slides = container.querySelectorAll('[data-video-id]');
    slides.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [activeVideoId, setActiveVideoId, visibleVideos]);

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    };
  }, []);

  const scrollToVideoIndex = (idx: number) => {
    const container = feedContainerRef.current;
    const targetVideo = visibleVideos[idx];
    if (!targetVideo) return;
    jumpTargetIdRef.current = targetVideo.id;
    if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    jumpTimerRef.current = window.setTimeout(() => {
      jumpTargetIdRef.current = null;
    }, 650);
    setActiveVideoId(targetVideo.id);
    if (container) {
      container.scrollTo({
        top: idx * container.clientHeight,
        behavior: 'smooth',
      });
    }
  };

  const handleTogglePlay = () => {
    setIsPlaying((p) => !p);
  };

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col lg:flex-row items-stretch justify-center overflow-hidden bg-black jivlay-keep-light-text">
      {/* Fullscreen Vertical Swipe/Scroll Video Player Container */}
      <div className="relative w-full h-full min-w-0 min-h-0 flex-1 overflow-hidden bg-black">
        {/* Flat Top Overlay Navigation (z-30, Back + Underline Tabs + Actions) */}
        <div className="absolute top-0 left-0 right-0 max-w-full z-30 pt-[var(--safe-top,0px)] px-2 flex items-center justify-between gap-1 bg-black/55 border-b border-white/[0.12] min-h-[52px]">
          <button
            type="button"
            onClick={() => (canGoBack ? goBack() : switchTab('home'))}
            aria-label="Kembali"
            className="w-10 h-10 shrink-0 flex items-center justify-center text-white hover:bg-white/[0.08]"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" />
          </button>

          <div className="flex items-center gap-3 min-w-0 shrink">
            <button
              type="button"
              onClick={() => {
                didInitialSyncRef.current = false;
                setTab('foryou');
              }}
              className={`min-h-[44px] px-1 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                tab === 'foryou'
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-white/70 hover:text-white'
              }`}
            >
              {pickText(lang, 'Untuk Anda', 'For You')}
            </button>
            <button
              type="button"
              onClick={() => {
                didInitialSyncRef.current = false;
                setTab('following');
              }}
              className={`min-h-[44px] px-1 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                tab === 'following'
                  ? 'border-violet-400 text-white'
                  : 'border-transparent text-white/70 hover:text-white'
              }`}
            >
              {pickText(lang, 'Mengikuti', 'Following')}
            </button>
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setQueueOpen(true)}
              aria-label={pickText(lang, 'Antrean video', 'Video queue')}
              className="w-9 h-9 shrink-0 flex items-center justify-center text-white hover:bg-white/[0.08]"
            >
              <ListVideo className="w-[18px] h-[18px] shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'video-saved' })}
              aria-label={pickText(lang, 'Video tersimpan', 'Saved videos')}
              className="w-9 h-9 shrink-0 flex items-center justify-center text-white hover:bg-white/[0.08]"
            >
              <Bookmark className="w-[18px] h-[18px] shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'video-history' })}
              aria-label={pickText(lang, 'Riwayat tontonan', 'Watch history')}
              className="w-9 h-9 shrink-0 flex items-center justify-center text-white hover:bg-white/[0.08]"
            >
              <History className="w-[18px] h-[18px] shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'video-upload' })}
              aria-label={pickText(lang, 'Unggah video', 'Upload video')}
              className="w-9 h-9 shrink-0 flex items-center justify-center text-white hover:bg-white/[0.08]"
            >
              <Plus className="w-[18px] h-[18px] shrink-0" />
            </button>
          </div>
        </div>

        {/* Vertical Swipe / Scroll Snap Feed (100% width × 100% height per video, hidden scrollbar) */}
        <div
          ref={feedContainerRef}
          className="absolute inset-0 w-full h-full overflow-y-auto snap-y snap-mandatory no-scrollbar overscroll-y-contain"
        >
          {visibleVideos.length === 0 ? (
            <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-[#080a1c]">
              <div className="w-16 h-16 rounded-full border border-white/[0.16] flex items-center justify-center mb-4">
                <Upload className="w-7 h-7 text-white/75" />
              </div>
              <p className="text-base font-semibold text-white">
                {pickText(lang, 'Belum ada video', 'No videos yet')}
              </p>
              <p className="text-sm text-slate-400 mt-1.5 max-w-[260px]">
                {pickText(
                  lang,
                  'Unggah video pertama Anda untuk mulai tampil di feed.',
                  'Upload your first video to appear in the feed.'
                )}
              </p>
              <button
                type="button"
                onClick={() => navigate({ screen: 'video-upload' })}
                className="mt-5 min-h-[44px] px-5 rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white inline-flex items-center gap-2"
              >
                <Plus className="w-4 h-4 shrink-0" />
                {pickText(lang, 'Unggah Video', 'Upload Video')}
              </button>
            </div>
          ) : (
            visibleVideos.map((vid) => {
              const slideCreator = users[vid.creatorId] ?? currentUser;
              const isActive = activeVideo ? vid.id === activeVideo.id : false;
              return (
                <VideoSlide
                  key={vid.id}
                  lang={lang}
                  showCaptions={settings.showVideoCaptions}
                  video={vid}
                  creator={slideCreator}
                  isCurrentUser={slideCreator.id === currentUser.id}
                  isActive={isActive}
                  isPlaying={isActive && isPlaying}
                  onTogglePlay={handleTogglePlay}
                  onOpenCreator={() => navigate({ screen: 'creator-videos', params: { userId: slideCreator.id } })}
                  onToggleLike={() => toggleLikeVideo(vid.id)}
                  onOpenComments={() => {
                    if (!canViewerCommentOnOwner(vid.creatorId)) {
                      showToast(pickText(lang, 'Kreator ini membatasi kolom komentar.', 'This creator restricts comments.'));
                      return;
                    }
                    setCommentOpen(true);
                  }}
                  onToggleSave={() => toggleSaveVideo(vid.id)}
                  onShare={() => setShareVideoId(vid.id)}
                  onToggleFollow={() => toggleFollowUser(slideCreator.id)}
                  onNotInterested={() => markNotInterested(vid.id)}
                  onReportVideo={() =>
                    navigate({
                      screen: 'settings-report',
                      params: { targetType: 'video', targetId: vid.id, targetTitle: vid.title },
                    })
                  }
                />
              );
            })
          )}
        </div>
      </div>

      {/* Video Queue Modal (preserves full 100% stage on all screen sizes) */}
      <ModalSheet
        open={queueOpen}
        title={pickText(lang, 'Antrean Video (Maks 60d)', 'Video Queue (Max 60s)')}
        onClose={() => setQueueOpen(false)}
      >
        <div className="divide-y divide-white/[0.10] border-t border-white/[0.12]">
          {visibleVideos.map((vid, idx) => {
            const vidCreator = users[vid.creatorId] ?? currentUser;
            const selected = activeVideo ? vid.id === activeVideo.id : false;
            return (
              <button
                key={vid.id}
                type="button"
                onClick={() => {
                  scrollToVideoIndex(idx);
                  setQueueOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                  selected ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]'
                }`}
              >
                <SmartImage
                  src={vid.thumbnailUrl}
                  alt={vid.title}
                  className="w-14 h-20 object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white break-words">{vid.title}</p>
                  <p className="text-[11px] text-slate-400 mt-1 break-words">@{vidCreator.username}</p>
                  <p className="font-mono-num text-[11px] text-violet-300 mt-0.5">
                    {vid.durationSec} {pickText(lang, 'detik', 'sec')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </ModalSheet>

      {/* Video Comments Sheet */}
      {activeVideo && (
        <CommentsSheet
          open={commentOpen}
          title={`${pickText(lang, 'Komentar Video', 'Video Comments')} (${activeVideo.comments.length})`}
          placeholder={pickText(lang, 'Tambahkan komentar video...', 'Add a comment...')}
          emptyText={pickText(
            lang,
            'Belum ada komentar untuk video ini.',
            'No comments on this video yet.'
          )}
          targetId={activeVideo.id}
          targetType="video"
          postOwnerId={activeVideo.creatorId}
          comments={activeVideo.comments}
          users={users}
          currentUserId={currentUser.id}
          isAdmin={isAdminUser}
          onClose={() => setCommentOpen(false)}
          onAddComment={(text, reply) => addVideoComment(activeVideo.id, text, reply)}
          onToggleLike={(commentId) => toggleLikeComment(commentId, activeVideo.id, 'video')}
          onEditComment={(commentId, text) =>
            editComment(commentId, text, activeVideo.id, 'video')
          }
          onDeleteComment={(commentId) => deleteComment(commentId, activeVideo.id, 'video')}
          onReportComment={(commentId, reason, details, targetTitle, targetAuthorId) =>
            reportComment(commentId, reason, details, targetTitle, targetAuthorId)
          }
          showToast={showToast}
        />
      )}

      {/* TikTok-style Video Share Bottom Sheet */}
      {(() => {
        const shareTarget = shareVideoId ? videos.find((v) => v.id === shareVideoId) ?? null : null;
        const shareCreator = shareTarget ? users[shareTarget.creatorId] ?? currentUser : null;
        const isOwner = Boolean(
          shareTarget && (shareTarget.creatorId === currentUser.id || shareTarget.creatorId === 'user-me')
        );
        return (
          <VideoShareSheet
            open={Boolean(shareTarget)}
            video={shareTarget}
            creator={shareCreator}
            isOwner={isOwner}
            isAdmin={isAdminUser}
            onClose={() => setShareVideoId(null)}
            onRecordShare={(vidId, channel, silentToast) =>
              shareVideo(vidId, { channel, silentToast })
            }
            onToggleSave={toggleSaveVideo}
            onNotInterested={markNotInterested}
            onBlockUser={blockUser}
            onDeleteVideo={deleteVideo}
            onEditCaption={editVideoCaption}
            onReportVideo={reportVideo}
            showToast={showToast}
          />
        );
      })()}
    </div>
  );
};

export const UploadVideoScreen: React.FC<{
  initialVideoUrl?: string;
  initialDurationSec?: number;
}> = ({ initialVideoUrl, initialDurationSec }) => {
  const { publishShortVideo, navigate, setDirtyGuard, showToast, settings } = useApp();
  const lang = settings.language;
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [audioTitle, setAudioTitle] = useState('Suara Asli · Rekaman Lokal');
  const [privacy, setPrivacy] = useState<ShortVideo['privacy']>('Publik');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [localVideoUrl, setLocalVideoUrl] = useState<string | undefined>(initialVideoUrl);
  const [detectedDuration, setDetectedDuration] = useState<number>(
    initialDurationSec ? Math.min(60, Math.max(1, initialDurationSec)) : 30
  );
  const [durationError, setDurationError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const dirty = Boolean(title.trim() || caption.trim() || localVideoUrl);
    setDirtyGuard(dirty);
    return () => setDirtyGuard(false);
  }, [caption, localVideoUrl, setDirtyGuard, title]);

  const handleVideoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      showToast('Pilih berkas video yang valid');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = objectUrl;
    probe.onloadedmetadata = () => {
      const dur = Math.round(probe.duration || 0);
      if (dur > 60) {
        URL.revokeObjectURL(objectUrl);
        setDurationError(
          `Durasi video melebihi batas maksimal 60 detik (terdeteksi ${dur} detik). Pilih video maksimal 60 detik.`
        );
        setLocalVideoUrl(undefined);
        return;
      }
      setDurationError(null);
      setDetectedDuration(Math.max(1, dur));
      setLocalVideoUrl(objectUrl);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
      showToast(`Video lokal siap dipratinjau (${Math.max(1, dur)} detik)`);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      showToast('Tidak dapat membaca metadata video perangkat');
    };
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (durationError) {
      showToast('Perbaiki durasi video agar maksimal 60 detik');
      return;
    }
    if (!title.trim()) {
      showToast('Masukkan judul video terlebih dahulu');
      return;
    }
    setDirtyGuard(false);
    const newId = publishShortVideo({
      title: title.trim(),
      caption: caption.trim() || 'Video pendek lokal JIVLAY.',
      audioTitle: audioTitle.trim() || 'Suara Asli',
      durationSec: Math.min(60, detectedDuration),
      thumbnailUrl,
      localVideoUrl,
      visualScene: 'custom',
      privacy,
    });
    navigate({ screen: 'video', params: { videoId: newId } });
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title="Unggah Video Pendek"
        subtitle="Batas maksimal 60 detik"
        rightSlot={
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className="min-h-[38px] px-2 bg-transparent text-xs font-semibold text-violet-200 hover:text-white"
          >
            {previewMode ? 'Edit Form' : 'Pratinjau'}
          </button>
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        {previewMode ? (
          <div className="w-full divide-y divide-white/[0.12]">
            <div className="w-full max-w-md mx-auto aspect-[9/16] overflow-hidden relative bg-black border-b border-white/[0.12]">
              {localVideoUrl ? (
                <video src={localVideoUrl} controls className="w-full h-full object-cover" />
              ) : (
                <SmartImage src={thumbnailUrl} alt={title || 'Pratinjau'} className="w-full h-full object-cover" />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-black/65 px-4 py-3 pointer-events-none">
                <p className="text-sm font-bold text-white break-words">{title || 'Judul Video Anda'}</p>
                <p className="text-xs text-white/90 mt-1 break-words">
                  {caption || 'Caption video akan tampil di sini.'}
                </p>
                <p className="font-mono-num text-[11px] text-violet-200 mt-1">
                  Durasi: {detectedDuration} detik · Privasi: {privacy}
                </p>
              </div>
            </div>
            <div className="px-4 py-4 space-y-3">
              <div className="space-y-1">
                <p className="text-xs text-violet-300 font-semibold">Ringkasan Pratinjau Video</p>
                <p className="text-base font-bold text-white break-words">{title || 'Judul Video Anda'}</p>
                <p className="text-xs text-slate-300 break-words">{caption || 'Caption video akan tampil di sini.'}</p>
                <p className="font-mono-num text-xs text-slate-400">
                  Audio: {audioTitle} · Durasi: {detectedDuration} detik · Privasi: {privacy}
                </p>
              </div>
              <button
                type="button"
                onClick={handlePublish}
                className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold"
              >
                Publikasikan Video
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePublish} className="divide-y divide-white/[0.12]">
            <div className="px-4 py-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Sumber Video (Maks 60 Detik)</span>
                <span className="font-mono-num text-xs text-violet-300 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{detectedDuration}d / 60d</span>
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                onChange={handleVideoFileSelect}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[104px] rounded-md border border-dashed border-white/[0.25] bg-[#080a1c] hover:bg-white/[0.04] flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors"
              >
                <Upload className="w-6 h-6 text-violet-300" />
                <span className="text-sm font-medium text-white">
                  {localVideoUrl ? 'Ganti Berkas Video Perangkat' : 'Pilih Video dari Perangkat'}
                </span>
                <span className="text-xs text-slate-400">
                  Validasi otomatis frontend: durasi maksimal 60 detik
                </span>
              </button>

              {durationError && (
                <div className="border-l-2 border-rose-400 pl-3 py-1 text-xs text-rose-200">
                  {durationError}
                </div>
              )}

              {!localVideoUrl && (
                <div className="space-y-1.5 pt-1">
                  <label className="block text-xs text-slate-400">
                    Durasi Klip (detik)
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={60}
                    value={detectedDuration}
                    onChange={(e) => setDetectedDuration(Number(e.target.value))}
                    className="w-full accent-violet-500"
                  />
                </div>
              )}
            </div>

            <div className="px-4 py-4 space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Judul Video</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Sore di Stasiun Gambir"
                  className="w-full min-h-[44px] px-3.5 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Caption &amp; Deskripsi</label>
                <textarea
                  rows={3}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Tulis deskripsi singkat video Anda..."
                  className="w-full p-3.5 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Musik / Audio</label>
                <input
                  type="text"
                  value={audioTitle}
                  onChange={(e) => setAudioTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white focus:outline-none focus:border-violet-400"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  {pickText(lang, 'Thumbnail Sampul (Opsional)', 'Cover Thumbnail (Optional)', 'صورة الغلاف (اختياري)')}
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-16 aspect-[3/4] overflow-hidden border border-white/[0.16] shrink-0">
                    <SmartImage src={thumbnailUrl || undefined} alt={title || 'Thumbnail'} className="w-full h-full object-cover" />
                  </div>
                  <label className="min-h-[42px] px-3.5 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-medium text-white inline-flex items-center cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setThumbnailUrl(URL.createObjectURL(f));
                      }}
                    />
                    {pickText(lang, 'Pilih Gambar dari Perangkat', 'Choose Image from Device', 'اختر صورة من الجهاز')}
                  </label>
                  {thumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => setThumbnailUrl('')}
                      className="min-h-[42px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] text-xs text-slate-300 hover:text-white"
                    >
                      {pickText(lang, 'Hapus', 'Remove', 'إزالة')}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">Privasi Postingan</label>
                <div className="grid grid-cols-3 border border-white/[0.16] rounded-md overflow-hidden">
                  {(['Publik', 'Pengikut', 'Pribadi'] as const).map((opt, i) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPrivacy(opt)}
                      className={`min-h-[42px] text-xs font-medium transition-colors ${i > 0 ? 'border-l border-white/[0.16]' : ''} ${
                        privacy === opt
                          ? 'bg-violet-700 text-white'
                          : 'bg-[#080a1c] text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-4 py-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                className="min-h-[46px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-medium text-white"
              >
                Pratinjau Video
              </button>
              <button
                type="submit"
                className="min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white"
              >
                Publikasikan
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const SavedVideosScreen: React.FC = () => {
  const { videos, setActiveVideoId, navigate } = useApp();
  const saved = useMemo(() => videos.filter((v) => v.isSaved), [videos]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar title="Video Tersimpan" subtitle={`${saved.length} video dalam daftar lokal`} />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        {saved.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-slate-400">
            Belum ada video yang disimpan. Ketuk ikon Simpan pada video untuk menambahkannya.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-px bg-white/[0.12] border-b border-white/[0.12]">
            {saved.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setActiveVideoId(v.id);
                  navigate({ screen: 'video', params: { videoId: v.id } });
                }}
                className="overflow-hidden bg-[#080a1c] text-left group"
              >
                <div className="aspect-[9/14] relative">
                  <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 bg-black/70 px-2.5 py-2">
                    <p className="text-xs font-semibold text-white break-words">{v.title}</p>
                    <p className="font-mono-num text-[11px] text-violet-200 mt-0.5">{v.durationSec} detik</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const VideoHistoryScreen: React.FC = () => {
  const { videos, videoHistoryIds, users, setActiveVideoId, navigate } = useApp();
  const historyList = useMemo(
    () =>
      videoHistoryIds
        .map((id) => videos.find((v) => v.id === id))
        .filter((v): v is ShortVideo => Boolean(v)),
    [videoHistoryIds, videos]
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar title="Riwayat Interaksi Video" subtitle="Tontonan & aktivitas lokal" />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        <div className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
          {historyList.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setActiveVideoId(v.id);
                navigate({ screen: 'video', params: { videoId: v.id } });
              }}
              className="w-full flex items-center gap-3.5 px-4 py-3 hover:bg-white/[0.04] text-left"
            >
              <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-16 h-24 object-cover shrink-0" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-white break-words">{v.title}</p>
                <p className="text-xs text-slate-400 break-words">@{users[v.creatorId]?.username ?? 'kreator'}</p>
                <p className="font-mono-num text-xs text-violet-300">
                  {v.durationSec} detik · {v.isLiked ? 'Disukai' : 'Ditonton'} {v.isSaved ? '· Tersimpan' : ''}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const CreatorVideosScreen: React.FC<{ userId: string }> = ({ userId }) => {
  const { users, videos, currentUser, toggleFollowUser, openChatWithUser, setActiveVideoId, navigate } =
    useApp();
  const creator = users[userId] ?? currentUser;
  const creatorVideos = useMemo(
    () => videos.filter((v) => v.creatorId === creator.id),
    [creator.id, videos]
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar title={`Kreator · ${creator.name}`} subtitle={`@${creator.username}`} />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        <div className="px-4 py-4 border-b border-white/[0.12] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar user={creator} size="lg" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white break-words">{creator.name}</h2>
              <p className="text-xs text-slate-400 break-words">@{creator.username} · {creator.location}</p>
              <p className="text-xs text-slate-300 mt-1 break-words">{creator.bio}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {creator.id !== currentUser.id && (
              <>
                <button
                  type="button"
                  onClick={() => toggleFollowUser(creator.id)}
                  className={`min-h-[40px] px-4 rounded-md text-xs font-semibold ${
                    creator.isFollowed
                      ? 'border border-white/[0.18] bg-[#080a1c] text-white'
                      : 'bg-violet-700 hover:bg-violet-600 text-white'
                  }`}
                >
                  {creator.isFollowed ? 'Mengikuti' : 'Ikuti'}
                </button>
                <button
                  type="button"
                  onClick={() => openChatWithUser(creator.id, `Kreator · ${creator.name}`)}
                  className="min-h-[40px] px-4 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-semibold text-white"
                >
                  Pesan
                </button>
              </>
            )}
          </div>
        </div>

        <div className="pt-3">
          <h3 className="px-4 pb-2.5 text-xs font-bold uppercase tracking-wide text-slate-300">
            Daftar Video Kreator ({creatorVideos.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-px bg-white/[0.12] border-y border-white/[0.12]">
            {creatorVideos.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setActiveVideoId(v.id);
                  navigate({ screen: 'video', params: { videoId: v.id } });
                }}
                className="overflow-hidden bg-[#080a1c] text-left"
              >
                <div className="aspect-[9/14] relative">
                  <SmartImage src={v.thumbnailUrl} alt={v.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 bg-black/70 px-2.5 py-2">
                    <p className="text-xs font-semibold text-white break-words">{v.title}</p>
                    <p className="font-mono-num text-[11px] text-violet-200 mt-0.5">{v.durationSec} detik</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
