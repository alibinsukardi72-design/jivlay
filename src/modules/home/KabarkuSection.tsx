import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Copy,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Pause,
  Pencil,
  Play,
  Plus,
  Scissors,
  Send,
  Trash2,
  Type,
  Video,
  X,
} from 'lucide-react';
import { Avatar, useHideBottomNav } from '../../components/shared/AppUI';
import {
  DeviceCameraResult,
  SimpleDeviceCameraModal,
} from '../../components/shared/SimpleDeviceCameraModal';
import {
  KABARKU_MAX_PHOTO_BYTES,
  KABARKU_MAX_VIDEO_BYTES,
  KABARKU_MAX_VIDEO_DURATION_SEC,
  KABARKU_TTL_MS,
  addKabarkuCommentDoc,
  checkCurrentUserKabarkuLiked,
  cleanupExpiredOwnKabarkuDocs,
  createKabarkuDoc,
  deleteKabarkuCommentDoc,
  formatDurationMmSs,
  inferPhotoMimeType,
  inferVideoMimeType,
  probeVideoDurationSec,
  recordKabarkuView,
  resolveKabarkuVideoUrl,
  subscribeActiveKabarku,
  subscribeKabarkuComments,
  subscribeKabarkuOwnerLikes,
  subscribeKabarkuOwnerViewers,
  toggleKabarkuLikeDoc,
  trimVideoToFirst60Seconds,
  updateKabarkuCommentDoc,
  uploadKabarkuVideoToServer,
} from '../../services/kabarkuService';
import {
  KabarkuComment,
  KabarkuItem,
  KabarkuTextBg,
  KabarkuTextColor,
  KabarkuTextOverlay,
  KabarkuType,
  KabarkuViewer,
  UserProfile,
} from '../../types/jivlay';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';
import { formatFacebookTime, useNowTick } from '../../utils/timeFormat';
import { copyTextSafe } from '../video/VideoShareSheet';

const LOCAL_ITEMS_KEY = 'jivlay_kabarku_items_v1';
const LOCAL_VIEWED_KEY = 'jivlay_kabarku_viewed_v1';

const KABARKU_BG_PRESETS = [
  { id: 'aurora', label: 'Ungu', style: 'linear-gradient(155deg, #2e1065 0%, #6d28d9 52%, #1d4ed8 100%)' },
  { id: 'sunset', label: 'Senja', style: 'linear-gradient(155deg, #7c2d12 0%, #be123c 55%, #581c87 100%)' },
  { id: 'ocean', label: 'Laut', style: 'linear-gradient(155deg, #0c4a6e 0%, #0369a1 50%, #0f766e 100%)' },
  { id: 'emerald', label: 'Zamrud', style: 'linear-gradient(155deg, #064e3b 0%, #047857 52%, #155e75 100%)' },
  { id: 'berry', label: 'Beri', style: 'linear-gradient(155deg, #4a044e 0%, #a21caf 52%, #be185d 100%)' },
  { id: 'midnight', label: 'Malam', style: 'linear-gradient(155deg, #020617 0%, #1e1b4b 55%, #312e81 100%)' },
] as const;

const KABARKU_OVERLAY_COLORS: ReadonlyArray<{
  id: KabarkuTextColor;
  label: string;
  hex: string;
  shadow: string;
}> = [
  {
    id: 'white',
    label: 'Putih',
    hex: '#FFFFFF',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
  {
    id: 'black',
    label: 'Hitam',
    hex: '#000000',
    shadow: '0 1px 6px rgba(255,255,255,0.92), 0 0 2px rgba(255,255,255,0.98)',
  },
  {
    id: 'yellow',
    label: 'Kuning',
    hex: '#FACC15',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
  {
    id: 'red',
    label: 'Merah',
    hex: '#EF4444',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
  {
    id: 'green',
    label: 'Hijau',
    hex: '#22C55E',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
];

const KABARKU_OVERLAY_BGS: ReadonlyArray<{
  id: KabarkuTextBg;
  label: string;
  bgHex: string;
  autoTextColor: KabarkuTextColor;
}> = [
  { id: 'none', label: 'Tanpa Latar', bgHex: 'transparent', autoTextColor: 'white' },
  { id: 'black', label: 'Pil Hitam', bgHex: '#000000', autoTextColor: 'white' },
  { id: 'white', label: 'Pil Putih', bgHex: '#FFFFFF', autoTextColor: 'black' },
  { id: 'blue', label: 'Pil Biru', bgHex: '#2563EB', autoTextColor: 'white' },
  { id: 'red', label: 'Pil Merah', bgHex: '#EF4444', autoTextColor: 'white' },
  { id: 'green', label: 'Pil Hijau', bgHex: '#22C55E', autoTextColor: 'white' },
  { id: 'purple', label: 'Pil Ungu', bgHex: '#7C3AED', autoTextColor: 'white' },
  { id: 'pink', label: 'Pil Pink', bgHex: '#EC4899', autoTextColor: 'white' },
  { id: 'yellow', label: 'Pil Kuning', bgHex: '#FACC15', autoTextColor: 'black' },
];

function getOverlayColorMeta(color: KabarkuTextColor) {
  return (
    KABARKU_OVERLAY_COLORS.find((c) => c.id === color) ??
    KABARKU_OVERLAY_COLORS[0]
  );
}

function getOverlayBgMeta(bg?: KabarkuTextBg) {
  return (
    KABARKU_OVERLAY_BGS.find((b) => b.id === bg) ??
    KABARKU_OVERLAY_BGS[0]
  );
}

function getOverlayPillSpanStyle(
  color: KabarkuTextColor,
  bg?: KabarkuTextBg
): React.CSSProperties {
  const colorMeta = getOverlayColorMeta(color);
  const bgMeta = getOverlayBgMeta(bg);
  if (bgMeta.id === 'none') {
    return {
      color: colorMeta.hex,
      textShadow: colorMeta.shadow,
    };
  }
  return {
    display: 'inline',
    color: colorMeta.hex,
    backgroundColor: bgMeta.bgHex,
    textShadow: 'none',
    padding: '4px 12px',
    borderRadius: '10px',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  };
}

function getBgStyle(id?: string): string {
  return (
    KABARKU_BG_PRESETS.find((p) => p.id === id)?.style ??
    KABARKU_BG_PRESETS[0].style
  );
}

function getShortName(fullName?: string): string {
  const clean = (fullName ?? '').trim();
  if (!clean) return 'Teman';
  return clean.split(/\s+/)[0].slice(0, 14);
}

function readLocalItems(): KabarkuItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ITEMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(
      (item): item is KabarkuItem =>
        Boolean(item && typeof item.id === 'string' && typeof item.expiresAtMs === 'number' && item.expiresAtMs > now)
    );
  } catch {
    return [];
  }
}

function writeLocalItems(items: KabarkuItem[]): void {
  try {
    const now = Date.now();
    const active = items.filter((item) => item.expiresAtMs > now);
    window.localStorage.setItem(LOCAL_ITEMS_KEY, JSON.stringify(active));
  } catch {
    // Ignore storage quota errors
  }
}

function readViewedIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_VIEWED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string'));
  } catch {
    return new Set();
  }
}

function writeViewedIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(LOCAL_VIEWED_KEY, JSON.stringify(Array.from(ids).slice(-400)));
  } catch {
    // Ignore storage quota errors
  }
}

function makeAvatarUser(
  id: string,
  name: string,
  initials: string,
  avatarUrl: string | undefined,
  fallbackUser: UserProfile
): UserProfile {
  return {
    ...fallbackUser,
    id,
    name: name || 'Pengguna JIVLAY',
    initials: initials || 'JV',
    avatarUrl,
  };
}

interface AuthorGroup {
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  isOwn: boolean;
  items: KabarkuItem[];
  hasUnviewed: boolean;
  latestCreatedAtMs: number;
}

interface KabarkuSectionProps {
  currentUser: UserProfile;
  firebaseUid: string | null;
  users: Record<string, UserProfile>;
  showToast: (msg: string) => void;
}

export const KabarkuSection: React.FC<KabarkuSectionProps> = ({
  currentUser,
  firebaseUid,
  users,
  showToast,
}) => {
  const nowMs = useNowTick(30_000);
  const myId = firebaseUid || currentUser.id;
  const isOnline = Boolean(firebaseUid);

  const [remoteItems, setRemoteItems] = useState<KabarkuItem[]>([]);
  const [localItems, setLocalItems] = useState<KabarkuItem[]>(() => readLocalItems());
  const [viewedIds, setViewedIds] = useState<Set<string>>(() => readViewedIds());

  // Composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerType, setComposerType] = useState<KabarkuType>('text');
  const [composerText, setComposerText] = useState('');
  const [composerBg, setComposerBg] = useState<string>(KABARKU_BG_PRESETS[0].id);
  const [composerMediaUrl, setComposerMediaUrl] = useState<string | undefined>(undefined);
  const [composerLocalVideoFallback, setComposerLocalVideoFallback] = useState<string | undefined>(undefined);
  const [composerVideoBlob, setComposerVideoBlob] = useState<Blob | null>(null);
  const [composerVideoFileName, setComposerVideoFileName] = useState<string | undefined>(undefined);
  const [mediaPreviewOpen, setMediaPreviewOpen] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [previewVideoPlaying, setPreviewVideoPlaying] = useState(true);
  const [previewVideoReady, setPreviewVideoReady] = useState(false);
  const [previewVideoDurationSec, setPreviewVideoDurationSec] = useState<number | null>(null);
  const [trimmingVideo, setTrimmingVideo] = useState(false);
  const [trimProgressPct, setTrimProgressPct] = useState(0);
  const [textOverlays, setTextOverlays] = useState<KabarkuTextOverlay[]>([]);
  const [textEditorOpen, setTextEditorOpen] = useState(false);
  const [editingOverlayId, setEditingOverlayId] = useState<string | null>(null);
  const [overlayDraftText, setOverlayDraftText] = useState('');
  const [overlayDraftColor, setOverlayDraftColor] = useState<KabarkuTextColor>('white');
  const [overlayDraftBg, setOverlayDraftBg] = useState<KabarkuTextBg>('none');
  const [snapGuideV, setSnapGuideV] = useState(false);
  const [snapGuideH, setSnapGuideH] = useState(false);
  const [uploadProgressPct, setUploadProgressPct] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const composerTextAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const overlayInputRef = useRef<HTMLTextAreaElement | null>(null);
  const trimAbortRef = useRef<AbortController | null>(null);
  const textOverlaysRef = useRef<KabarkuTextOverlay[]>([]);
  textOverlaysRef.current = textOverlays;
  const draggingOverlayRef = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchOverlayRef = useRef<{
    id: string;
    startDist: number;
    startScale: number;
  } | null>(null);
  const snapStateRef = useRef<{ v: boolean; h: boolean }>({ v: false, h: false });
  const lastTouchedOverlayIdRef = useRef<string | null>(null);
  const didPinchRef = useRef<boolean>(false);
  const suppressStageClickUntilRef = useRef<number>(0);

  // Fullscreen viewer state
  const [viewerAuthorId, setViewerAuthorId] = useState<string | null>(null);
  const [viewerItemIndex, setViewerItemIndex] = useState(0);
  const [commentsDrawerOpen, setCommentsDrawerOpen] = useState(false);
  const [viewersDrawerOpen, setViewersDrawerOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [responsActionTarget, setResponsActionTarget] = useState<KabarkuComment | null>(null);
  const [editingRespons, setEditingRespons] = useState<KabarkuComment | null>(null);
  const [editResponsText, setEditResponsText] = useState('');
  const [progressPaused, setProgressPaused] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const replyInputRef = useRef<HTMLInputElement | null>(null);
  const editResponsInputRef = useRef<HTMLTextAreaElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const pushedHistoryRef = useRef(false);
  const closingProgrammaticallyRef = useRef(false);
  const viewerStateRef = useRef({
    viewerOpen: false,
    commentsOpen: false,
    viewersOpen: false,
    actionOpen: false,
    editOpen: false,
  });

  // Live subcollection data for currently viewed kabar
  const [activeRemoteComments, setActiveRemoteComments] = useState<KabarkuComment[]>([]);
  const [activeOwnerViewers, setActiveOwnerViewers] = useState<KabarkuViewer[]>([]);
  const [activeOwnerLikes, setActiveOwnerLikes] = useState<
    Array<{
      userId: string;
      userName: string;
      userInitials: string;
      userAvatarUrl?: string;
      createdAtMs: number;
    }>
  >([]);
  const [activeIsLikedRemote, setActiveIsLikedRemote] = useState<boolean>(false);

  // Resolved playable video URL state for server-persisted Kabarku videos
  const [activeVideoSrc, setActiveVideoSrc] = useState<string | null>(null);
  const [activeVideoLoading, setActiveVideoLoading] = useState(false);
  const [activeVideoError, setActiveVideoError] = useState<string | null>(null);
  const [activeVideoRetryTick, setActiveVideoRetryTick] = useState(0);

  useHideBottomNav(composerOpen || mediaPreviewOpen || Boolean(viewerAuthorId) || cameraOpen);

  // Auto-size text Kabarku textarea so short text stays centered and long text fits vertically
  useEffect(() => {
    if (!composerOpen || composerType !== 'text') return;
    const el = composerTextAreaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [composerText, composerType, composerOpen]);

  // Subscribe to Firestore Kabarku feed & clean up owner's expired docs
  useEffect(() => {
    if (!firebaseUid) {
      setRemoteItems([]);
      return;
    }
    const unsub = subscribeActiveKabarku((items) => {
      setRemoteItems(items);
    });
    void cleanupExpiredOwnKabarkuDocs(firebaseUid);
    const interval = window.setInterval(() => {
      void cleanupExpiredOwnKabarkuDocs(firebaseUid);
    }, 10 * 60_000);
    return () => {
      unsub();
      window.clearInterval(interval);
    };
  }, [firebaseUid]);

  // Periodically prune expired local kabars (strict 24h TTL)
  useEffect(() => {
    setLocalItems((prev) => {
      const active = prev.filter((item) => item.expiresAtMs > nowMs);
      if (active.length !== prev.length) {
        writeLocalItems(active);
        return active;
      }
      return prev;
    });
  }, [nowMs]);

  // Merge active (< 24h) items: prefer Firestore when signed in, ignore broken/empty video items
  const activeItems = useMemo(() => {
    const map = new Map<string, KabarkuItem>();
    for (const item of localItems) {
      if (item.expiresAtMs <= nowMs) continue;
      if (item.type === 'video' && (!item.mediaUrl || item.mediaUrl.startsWith('blob:'))) continue;
      map.set(item.id, item);
    }
    for (const item of remoteItems) {
      if (item.expiresAtMs <= nowMs) continue;
      if (item.mediaPending) continue;
      if (item.type === 'video' && !item.mediaUrl) continue;
      map.set(item.id, item);
    }
    return Array.from(map.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
  }, [localItems, remoteItems, nowMs]);

  // Group active kabars by authorId: own bubble right after "+", friends sorted unviewed first
  const authorGroups = useMemo<AuthorGroup[]>(() => {
    const map = new Map<string, AuthorGroup>();
    for (const item of activeItems) {
      const knownUser = users[item.authorId];
      const existing = map.get(item.authorId);
      const isOwn = item.authorId === myId || item.authorId === currentUser.id;
      const isViewed = isOwn ? true : viewedIds.has(item.id);
      if (existing) {
        existing.items.push(item);
        if (!isViewed) existing.hasUnviewed = true;
        if (item.createdAtMs > existing.latestCreatedAtMs) {
          existing.latestCreatedAtMs = item.createdAtMs;
        }
      } else {
        map.set(item.authorId, {
          authorId: item.authorId,
          authorName: knownUser?.name || item.authorName || 'Pengguna JIVLAY',
          authorInitials: knownUser?.initials || item.authorInitials || 'JV',
          authorAvatarUrl: knownUser?.avatarUrl || item.authorAvatarUrl,
          isOwn,
          items: [item],
          hasUnviewed: !isViewed,
          latestCreatedAtMs: item.createdAtMs,
        });
      }
    }
    const groups = Array.from(map.values());
    groups.sort((a, b) => {
      if (a.isOwn !== b.isOwn) return a.isOwn ? -1 : 1;
      if (a.hasUnviewed !== b.hasUnviewed) return a.hasUnviewed ? -1 : 1;
      return b.latestCreatedAtMs - a.latestCreatedAtMs;
    });
    return groups;
  }, [activeItems, currentUser.id, myId, users, viewedIds]);

  const activeGroupIndex = useMemo(
    () => (viewerAuthorId ? authorGroups.findIndex((g) => g.authorId === viewerAuthorId) : -1),
    [authorGroups, viewerAuthorId]
  );
  const activeGroup = activeGroupIndex >= 0 ? authorGroups[activeGroupIndex] : null;
  const activeItem =
    activeGroup && activeGroup.items[viewerItemIndex]
      ? activeGroup.items[viewerItemIndex]
      : null;
  const isOwnerOfActive = Boolean(
    activeItem && (activeItem.authorId === myId || activeItem.authorId === currentUser.id)
  );
  const isActiveRemote = Boolean(
    activeItem && isOnline && remoteItems.some((r) => r.id === activeItem.id)
  );

  // Resolve server-persisted video URL (memory -> device Cache API -> Firestore media_chunks)
  useEffect(() => {
    if (!activeItem || activeItem.type !== 'video') {
      setActiveVideoSrc(null);
      setActiveVideoLoading(false);
      setActiveVideoError(null);
      return;
    }

    let cancelled = false;
    setActiveVideoLoading(true);
    setActiveVideoError(null);
    setActiveVideoSrc(null);

    resolveKabarkuVideoUrl(activeItem)
      .then((url) => {
        if (cancelled) return;
        setActiveVideoSrc(url);
        setActiveVideoLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setActiveVideoError(
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memuat video dari server.'
        );
        setActiveVideoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeItem, activeVideoRetryTick]);

  // Close viewer gracefully if active kabar expires (24h reached) or is deleted
  useEffect(() => {
    if (viewerAuthorId && !activeGroup) {
      setViewerAuthorId(null);
      setViewerItemIndex(0);
      setCommentsDrawerOpen(false);
      setViewersDrawerOpen(false);
      return;
    }
    if (activeGroup && viewerItemIndex >= activeGroup.items.length) {
      setViewerItemIndex(Math.max(0, activeGroup.items.length - 1));
    }
  }, [viewerAuthorId, activeGroup, viewerItemIndex]);

  // Mark kabar as viewed (local state + Firestore receipt for owner's eye list)
  useEffect(() => {
    if (!activeItem) return;
    if (!viewedIds.has(activeItem.id)) {
      setViewedIds((prev) => {
        const next = new Set(prev);
        next.add(activeItem.id);
        writeViewedIds(next);
        return next;
      });
    }
    if (isActiveRemote && !isOwnerOfActive) {
      void recordKabarkuView({
        kabarId: activeItem.id,
        authorId: activeItem.authorId,
        viewerId: myId,
        viewerName: currentUser.name,
        viewerInitials: currentUser.initials,
        viewerAvatarUrl: currentUser.avatarUrl,
      }).catch(() => undefined);
    }
  }, [
    activeItem,
    currentUser.avatarUrl,
    currentUser.initials,
    currentUser.name,
    isActiveRemote,
    isOwnerOfActive,
    myId,
    viewedIds,
  ]);

  // Subscribe to comments, owner-only viewers/likes, and own like status for active kabar
  useEffect(() => {
    if (!activeItem) {
      setActiveRemoteComments([]);
      setActiveOwnerViewers([]);
      setActiveOwnerLikes([]);
      setActiveIsLikedRemote(false);
      return;
    }
    if (!isActiveRemote) {
      setActiveRemoteComments(activeItem.comments ?? []);
      setActiveOwnerViewers(activeItem.viewers ?? []);
      setActiveOwnerLikes([]);
      setActiveIsLikedRemote(Boolean(activeItem.isLiked));
      return;
    }

    const unsubComments = subscribeKabarkuComments(activeItem.id, setActiveRemoteComments);
    void checkCurrentUserKabarkuLiked(activeItem.id).then(setActiveIsLikedRemote);

    let unsubViewers = () => {};
    let unsubLikes = () => {};
    if (isOwnerOfActive) {
      unsubViewers = subscribeKabarkuOwnerViewers(activeItem.id, setActiveOwnerViewers);
      unsubLikes = subscribeKabarkuOwnerLikes(activeItem.id, setActiveOwnerLikes);
    } else {
      setActiveOwnerViewers([]);
      setActiveOwnerLikes([]);
    }

    return () => {
      unsubComments();
      unsubViewers();
      unsubLikes();
    };
  }, [activeItem, isActiveRemote, isOwnerOfActive]);

  // Merged owner-only viewer list showing who viewed, who liked, and who commented
  const mergedOwnerViewers = useMemo<KabarkuViewer[]>(() => {
    if (!isOwnerOfActive || !activeItem) return [];
    const byId = new Map<string, KabarkuViewer>();

    for (const v of activeOwnerViewers) {
      byId.set(v.viewerId, { ...v, comments: [] });
    }
    for (const like of activeOwnerLikes) {
      if (like.userId === myId) continue;
      const existing = byId.get(like.userId);
      if (existing) {
        existing.hasLiked = true;
      } else {
        byId.set(like.userId, {
          viewerId: like.userId,
          viewerName: like.userName,
          viewerInitials: like.userInitials,
          viewerAvatarUrl: like.userAvatarUrl,
          viewedAtMs: like.createdAtMs,
          hasLiked: true,
          comments: [],
        });
      }
    }
    for (const c of activeRemoteComments) {
      if (c.authorId === myId) continue;
      const existing = byId.get(c.authorId);
      if (existing) {
        existing.comments = [...(existing.comments ?? []), c.text];
      } else {
        byId.set(c.authorId, {
          viewerId: c.authorId,
          viewerName: c.authorName,
          viewerInitials: c.authorInitials,
          viewerAvatarUrl: c.authorAvatarUrl,
          viewedAtMs: c.createdAtMs,
          hasLiked: false,
          comments: [c.text],
        });
      }
    }
    return Array.from(byId.values()).sort((a, b) => b.viewedAtMs - a.viewedAtMs);
  }, [activeItem, activeOwnerLikes, activeOwnerViewers, activeRemoteComments, isOwnerOfActive, myId]);

  const ownerViewCount = isOwnerOfActive && activeItem
    ? Math.max(activeItem.viewsCount, mergedOwnerViewers.length)
    : 0;

  const goNext = useCallback(() => {
    if (!activeGroup) return;
    setProgressPct(0);
    if (viewerItemIndex + 1 < activeGroup.items.length) {
      setViewerItemIndex((i) => i + 1);
      return;
    }
    if (activeGroupIndex + 1 < authorGroups.length) {
      setViewerAuthorId(authorGroups[activeGroupIndex + 1].authorId);
      setViewerItemIndex(0);
      return;
    }
    setViewerAuthorId(null);
    setViewerItemIndex(0);
    setCommentsDrawerOpen(false);
    setViewersDrawerOpen(false);
    setResponsActionTarget(null);
    setEditingRespons(null);
    if (pushedHistoryRef.current) {
      closingProgrammaticallyRef.current = true;
      pushedHistoryRef.current = false;
      window.history.back();
    }
  }, [activeGroup, activeGroupIndex, authorGroups, viewerItemIndex]);

  const goPrev = useCallback(() => {
    if (!activeGroup) return;
    setProgressPct(0);
    if (viewerItemIndex > 0) {
      setViewerItemIndex((i) => i - 1);
      return;
    }
    if (activeGroupIndex > 0) {
      const prevGroup = authorGroups[activeGroupIndex - 1];
      setViewerAuthorId(prevGroup.authorId);
      setViewerItemIndex(Math.max(0, prevGroup.items.length - 1));
    }
  }, [activeGroup, activeGroupIndex, authorGroups, viewerItemIndex]);

  // Keep latest viewer/drawer flags accessible to the capture-phase popstate handler
  useEffect(() => {
    viewerStateRef.current = {
      viewerOpen: Boolean(viewerAuthorId),
      commentsOpen: commentsDrawerOpen,
      viewersOpen: viewersDrawerOpen,
      actionOpen: Boolean(responsActionTarget),
      editOpen: Boolean(editingRespons),
    };
  }, [viewerAuthorId, commentsDrawerOpen, viewersDrawerOpen, responsActionTarget, editingRespons]);

  // Android hardware back button (capture phase so AppContext doesn't exit Beranda)
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      if (closingProgrammaticallyRef.current) {
        closingProgrammaticallyRef.current = false;
        event.stopImmediatePropagation();
        return;
      }
      const st = viewerStateRef.current;
      if (!st.viewerOpen) return;
      event.stopImmediatePropagation();

      if (st.editOpen) {
        setEditingRespons(null);
        setEditResponsText('');
        window.history.pushState({ jivlayKabarkuViewer: true }, '');
        return;
      }
      if (st.actionOpen) {
        setResponsActionTarget(null);
        window.history.pushState({ jivlayKabarkuViewer: true }, '');
        return;
      }
      if (st.viewersOpen) {
        setViewersDrawerOpen(false);
        window.history.pushState({ jivlayKabarkuViewer: true }, '');
        return;
      }
      if (st.commentsOpen) {
        setCommentsDrawerOpen(false);
        window.history.pushState({ jivlayKabarkuViewer: true }, '');
        return;
      }
      pushedHistoryRef.current = false;
      setViewerAuthorId(null);
      setViewerItemIndex(0);
      setCommentsDrawerOpen(false);
      setViewersDrawerOpen(false);
      setResponsActionTarget(null);
      setEditingRespons(null);
      setReplyText('');
      setProgressPct(0);
    };

    window.addEventListener('popstate', handlePopState, true);
    return () => {
      window.removeEventListener('popstate', handlePopState, true);
    };
  }, []);

  // Push a single history entry when the fullscreen viewer opens
  useEffect(() => {
    if (viewerAuthorId && !pushedHistoryRef.current) {
      window.history.pushState({ jivlayKabarkuViewer: true }, '');
      pushedHistoryRef.current = true;
    }
  }, [viewerAuthorId]);

  // Clean up any pending long-press timer on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  // Auto-progress bar for text & photo kabars (6 seconds each)
  const shouldPauseTimer =
    !activeItem ||
    activeItem.type === 'video' ||
    progressPaused ||
    commentsDrawerOpen ||
    viewersDrawerOpen ||
    Boolean(responsActionTarget) ||
    Boolean(editingRespons) ||
    replyText.trim().length > 0;

  useEffect(() => {
    setProgressPct(0);
  }, [activeItem?.id]);

  useEffect(() => {
    if (!activeItem || shouldPauseTimer) return;
    const durationMs = 6000;
    const tickMs = 60;
    const step = (tickMs / durationMs) * 100;
    const id = window.setInterval(() => {
      setProgressPct((prev) => {
        if (prev + step >= 100) {
          window.clearInterval(id);
          goNext();
          return 100;
        }
        return prev + step;
      });
    }, tickMs);
    return () => window.clearInterval(id);
  }, [activeItem, goNext, shouldPauseTimer]);

  const resetComposer = () => {
    if (trimAbortRef.current) {
      trimAbortRef.current.abort();
      trimAbortRef.current = null;
    }
    if (composerLocalVideoFallback && composerLocalVideoFallback.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(composerLocalVideoFallback);
      } catch {
        // ignore
      }
    }
    setComposerText('');
    setComposerType('text');
    setComposerBg(KABARKU_BG_PRESETS[0].id);
    setComposerMediaUrl(undefined);
    setComposerLocalVideoFallback(undefined);
    setComposerVideoBlob(null);
    setComposerVideoFileName(undefined);
    setMediaPreviewOpen(false);
    setMediaError('');
    setPreviewVideoPlaying(true);
    setPreviewVideoReady(false);
    setPreviewVideoDurationSec(null);
    setTrimmingVideo(false);
    setTrimProgressPct(0);
    setTextOverlays([]);
    setTextEditorOpen(false);
    setEditingOverlayId(null);
    setOverlayDraftText('');
    setOverlayDraftColor('white');
    setOverlayDraftBg('none');
    setSnapGuideV(false);
    setSnapGuideH(false);
    snapStateRef.current = { v: false, h: false };
    activePointersRef.current.clear();
    pinchOverlayRef.current = null;
    draggingOverlayRef.current = null;
    lastTouchedOverlayIdRef.current = null;
    didPinchRef.current = false;
    setUploadProgressPct(0);
  };

  const isVideoTooLong =
    composerType === 'video' &&
    previewVideoDurationSec !== null &&
    previewVideoDurationSec > KABARKU_MAX_VIDEO_DURATION_SEC + 0.5;

  const handleTrimVideoTo60Sec = async () => {
    const srcUrl = composerLocalVideoFallback || composerMediaUrl;
    if (!srcUrl || trimmingVideo || submitting) return;
    if (trimAbortRef.current) {
      trimAbortRef.current.abort();
    }
    const controller = new AbortController();
    trimAbortRef.current = controller;
    setTrimmingVideo(true);
    setTrimProgressPct(1);
    setMediaError('');
    if (previewVideoRef.current) {
      previewVideoRef.current.pause();
      setPreviewVideoPlaying(false);
    }
    try {
      const result = await trimVideoToFirst60Seconds({
        sourceUrl: srcUrl,
        maxDurationSec: KABARKU_MAX_VIDEO_DURATION_SEC,
        signal: controller.signal,
        onProgress: (pct) => setTrimProgressPct(pct),
      });
      const nextUrl = URL.createObjectURL(result.blob);
      if (composerLocalVideoFallback && composerLocalVideoFallback.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(composerLocalVideoFallback);
        } catch {
          // ignore
        }
      }
      setComposerLocalVideoFallback(nextUrl);
      setComposerVideoBlob(result.blob);
      setComposerVideoFileName(result.fileName);
      setPreviewVideoDurationSec(result.durationSec);
      setPreviewVideoReady(false);
      setPreviewVideoPlaying(true);
      setMediaError('');
      showToast('Video berhasil dipotong menjadi 60 detik pertama.');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal memotong video. Potong video menjadi maksimal 60 detik di galeri terlebih dahulu.';
      setMediaError(msg);
      showToast(msg);
    } finally {
      setTrimmingVideo(false);
      setTrimProgressPct(0);
      if (trimAbortRef.current === controller) {
        trimAbortRef.current = null;
      }
    }
  };

  const handleOpenComposer = () => {
    resetComposer();
    setComposerOpen(true);
  };

  const handleTogglePreviewVideo = useCallback(() => {
    const el = previewVideoRef.current;
    if (!el) return;
    if (el.paused) {
      el.muted = true;
      void el
        .play()
        .then(() => {
          setPreviewVideoPlaying(true);
          setMediaError('');
        })
        .catch(() => {
          setPreviewVideoPlaying(false);
          setMediaError('Video tidak dapat diputar otomatis. Ketuk tombol Putar untuk mencoba lagi.');
        });
    } else {
      el.pause();
      setPreviewVideoPlaying(false);
    }
  }, []);

  const clearSnapGuides = useCallback(() => {
    if (snapStateRef.current.v) {
      snapStateRef.current.v = false;
      setSnapGuideV(false);
    }
    if (snapStateRef.current.h) {
      snapStateRef.current.h = false;
      setSnapGuideH(false);
    }
  }, []);

  const handleOpenNewTextOverlay = () => {
    setEditingOverlayId(null);
    setOverlayDraftText('');
    setOverlayDraftColor('white');
    setOverlayDraftBg('none');
    setTextEditorOpen(true);
    window.setTimeout(() => overlayInputRef.current?.focus(), 60);
  };

  const handleEditTextOverlay = (ov: KabarkuTextOverlay) => {
    setEditingOverlayId(ov.id);
    setOverlayDraftText(ov.text);
    setOverlayDraftColor(ov.color);
    setOverlayDraftBg(ov.bg ?? 'none');
    setTextEditorOpen(true);
    window.setTimeout(() => overlayInputRef.current?.focus(), 60);
  };

  const handleCycleOverlayBg = () => {
    const idx = KABARKU_OVERLAY_BGS.findIndex((b) => b.id === overlayDraftBg);
    const next = KABARKU_OVERLAY_BGS[(idx + 1) % KABARKU_OVERLAY_BGS.length];
    setOverlayDraftBg(next.id);
    if (next.id !== 'none') {
      setOverlayDraftColor(next.autoTextColor);
    }
    overlayInputRef.current?.focus();
  };

  const handleSaveTextOverlay = () => {
    const clean = overlayDraftText.trim().slice(0, 140);
    if (!clean) {
      if (editingOverlayId) {
        setTextOverlays((prev) => prev.filter((item) => item.id !== editingOverlayId));
      }
      setTextEditorOpen(false);
      setEditingOverlayId(null);
      setOverlayDraftText('');
      return;
    }
    if (editingOverlayId) {
      setTextOverlays((prev) =>
        prev.map((item) =>
          item.id === editingOverlayId
            ? { ...item, text: clean, color: overlayDraftColor, bg: overlayDraftBg }
            : item
        )
      );
    } else {
      const nextId = `ov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const offsetY = Math.min(72, 42 + (textOverlays.length % 4) * 7);
      setTextOverlays((prev) => [
        ...prev.slice(0, 7),
        {
          id: nextId,
          text: clean,
          color: overlayDraftColor,
          bg: overlayDraftBg,
          scale: 1,
          xPct: 50,
          yPct: offsetY,
        },
      ]);
    }
    setTextEditorOpen(false);
    setEditingOverlayId(null);
    setOverlayDraftText('');
  };

  const handleDeleteTextOverlay = () => {
    if (editingOverlayId) {
      setTextOverlays((prev) => prev.filter((item) => item.id !== editingOverlayId));
    }
    setTextEditorOpen(false);
    setEditingOverlayId(null);
    setOverlayDraftText('');
  };

  const beginPinchForOverlay = (overlayId: string) => {
    const pts = Array.from(activePointersRef.current.values());
    if (pts.length < 2) return;
    const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
    const currentOv = textOverlaysRef.current.find((item) => item.id === overlayId);
    const startScale =
      currentOv && typeof currentOv.scale === 'number' && Number.isFinite(currentOv.scale)
        ? currentOv.scale
        : 1;
    pinchOverlayRef.current = { id: overlayId, startDist: dist, startScale };
    didPinchRef.current = true;
    if (draggingOverlayRef.current) {
      draggingOverlayRef.current.moved = true;
    }
    clearSnapGuides();
  };

  const handleOverlayPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    ov: KabarkuTextOverlay
  ) => {
    if (textEditorOpen) return;
    e.stopPropagation();
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastTouchedOverlayIdRef.current = ov.id;
    try {
      previewStageRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    if (activePointersRef.current.size === 1) {
      didPinchRef.current = false;
      draggingOverlayRef.current = {
        id: ov.id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
      };
    } else if (activePointersRef.current.size >= 2) {
      beginPinchForOverlay(draggingOverlayRef.current?.id || ov.id);
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (textEditorOpen) return;
    if (activePointersRef.current.size === 1 && lastTouchedOverlayIdRef.current) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      beginPinchForOverlay(draggingOverlayRef.current?.id || lastTouchedOverlayIdRef.current);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pinch = pinchOverlayRef.current;
    if (activePointersRef.current.size >= 2 && pinch) {
      e.stopPropagation();
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const nextScale =
        Math.round(Math.max(0.5, Math.min(3, pinch.startScale * (dist / pinch.startDist))) * 100) /
        100;
      setTextOverlays((prev) =>
        prev.map((item) => (item.id === pinch.id ? { ...item, scale: nextScale } : item))
      );
      return;
    }

    const drag = draggingOverlayRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = Math.abs(e.clientX - drag.startX);
    const dy = Math.abs(e.clientY - drag.startY);
    if (!drag.moved) {
      if (dx <= 5 && dy <= 5) return;
      drag.moved = true;
    }
    const stage = previewStageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;

    // Snap-to-center with brief stickiness hysteresis
    const snapV = snapStateRef.current.v
      ? Math.abs(rawX - 50) <= 5.0
      : Math.abs(rawX - 50) <= 3.5;
    const snapH = snapStateRef.current.h
      ? Math.abs(rawY - 50) <= 5.0
      : Math.abs(rawY - 50) <= 3.5;

    if (snapStateRef.current.v !== snapV) {
      snapStateRef.current.v = snapV;
      setSnapGuideV(snapV);
    }
    if (snapStateRef.current.h !== snapH) {
      snapStateRef.current.h = snapH;
      setSnapGuideH(snapH);
    }

    const xPct = snapV ? 50 : Math.max(6, Math.min(94, rawX));
    const yPct = snapH ? 50 : Math.max(10, Math.min(88, rawY));
    setTextOverlays((prev) =>
      prev.map((item) => (item.id === drag.id ? { ...item, xPct, yPct } : item))
    );
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    e.stopPropagation();
    activePointersRef.current.delete(e.pointerId);
    try {
      if (previewStageRef.current?.hasPointerCapture(e.pointerId)) {
        previewStageRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (activePointersRef.current.size < 2) {
      pinchOverlayRef.current = null;
    }

    if (activePointersRef.current.size === 0) {
      clearSnapGuides();
      const drag = draggingOverlayRef.current;
      const wasPinch = didPinchRef.current;
      draggingOverlayRef.current = null;
      didPinchRef.current = false;

      if (drag && (drag.moved || wasPinch)) {
        suppressStageClickUntilRef.current = Date.now() + 260;
      }

      if (drag && !drag.moved && !wasPinch) {
        const target = textOverlaysRef.current.find((item) => item.id === drag.id);
        if (target) {
          handleEditTextOverlay(target);
        }
      }
    }
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      input.value = '';
      return;
    }
    const mime = inferPhotoMimeType(file.name, file.type);
    if (!mime) {
      input.value = '';
      const msg = 'Format foto tidak didukung. Pilih foto JPG atau PNG.';
      setMediaError(msg);
      showToast(msg);
      return;
    }
    if (file.size <= 0) {
      input.value = '';
      const msg = 'File foto kosong atau rusak. Pilih foto lain.';
      setMediaError(msg);
      showToast(msg);
      return;
    }
    if (file.size > KABARKU_MAX_PHOTO_BYTES) {
      input.value = '';
      const msg = 'Ukuran foto terlalu besar. Maksimal 10 MB.';
      setMediaError(msg);
      showToast(msg);
      return;
    }
    try {
      const compressed = await compressImageFileToDataUrl(file, 720, 0.68);
      if (!compressed) {
        throw new Error('Gagal membaca foto.');
      }
      if (composerLocalVideoFallback && composerLocalVideoFallback.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(composerLocalVideoFallback);
        } catch {
          // ignore
        }
      }
      setMediaError('');
      setComposerMediaUrl(compressed);
      setComposerLocalVideoFallback(undefined);
      setComposerVideoBlob(null);
      setComposerVideoFileName(undefined);
      setComposerType('photo');
      setMediaPreviewOpen(true);
    } catch {
      const msg = 'Foto gagal dibaca dari galeri. Coba pilih foto JPG atau PNG lain.';
      setMediaError(msg);
      showToast(msg);
    } finally {
      input.value = '';
    }
  };

  const handlePickVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      input.value = '';
      return;
    }
    const mime = inferVideoMimeType(file.name, file.type);
    if (!mime) {
      input.value = '';
      const msg = 'Format video tidak didukung. Pilih video MP4, MOV, atau WebM.';
      setMediaError(msg);
      showToast(msg);
      return;
    }
    if (file.size <= 0) {
      input.value = '';
      const msg = 'File video kosong atau tidak bisa dibaca. Pilih video lain.';
      setMediaError(msg);
      showToast(msg);
      return;
    }
    if (file.size > KABARKU_MAX_VIDEO_BYTES) {
      input.value = '';
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      const msg = `Ukuran video terlalu besar (${sizeMb} MB). Maksimal 50 MB.`;
      setMediaError(msg);
      showToast(msg);
      return;
    }
    try {
      // Normalize MIME on Blob if Android WebView left file.type empty or octet-stream
      const playableBlob =
        file.type && file.type.startsWith('video/')
          ? file
          : new Blob([file], { type: mime });
      const blobUrl = URL.createObjectURL(playableBlob);
      if (composerLocalVideoFallback && composerLocalVideoFallback.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(composerLocalVideoFallback);
        } catch {
          // ignore
        }
      }
      setMediaError('');
      setPreviewVideoReady(false);
      setPreviewVideoPlaying(true);
      setPreviewVideoDurationSec(null);
      setTrimmingVideo(false);
      setTrimProgressPct(0);
      setComposerLocalVideoFallback(blobUrl);
      setComposerVideoBlob(playableBlob);
      setComposerVideoFileName(file.name || undefined);
      setComposerMediaUrl(undefined);
      setComposerType('video');
      setMediaPreviewOpen(true);

      // Probe exact duration so videos > 60s clearly warn + offer trimming
      void probeVideoDurationSec(blobUrl).then((dur) => {
        if (dur === null) return;
        setPreviewVideoDurationSec(dur);
        if (dur > KABARKU_MAX_VIDEO_DURATION_SEC + 0.5) {
          const msg = `Video maksimal 60 detik (durasi video ini ${formatDurationMmSs(dur)}). Potong ke 60 detik pertama untuk mengunggah.`;
          setMediaError(msg);
          showToast('Video maksimal 60 detik');
        }
      });
    } catch {
      const msg = 'Video gagal dibaca dari galeri. Coba pilih video lain.';
      setMediaError(msg);
      showToast(msg);
    } finally {
      // Reset input value AFTER reading/creating object URL (critical on Android WebView)
      input.value = '';
    }
  };

  const handleCameraCapture = (result: DeviceCameraResult) => {
    setCameraOpen(false);
    setComposerOpen(true);
    setMediaError('');
    if (result.kind === 'photo') {
      if (!result.url) {
        const msg = 'Foto dari kamera gagal dibaca. Silakan ambil ulang.';
        setMediaError(msg);
        showToast(msg);
        return;
      }
      setComposerMediaUrl(result.url);
      setComposerLocalVideoFallback(undefined);
      setComposerVideoBlob(null);
      setComposerVideoFileName(undefined);
      setComposerType('photo');
      setMediaPreviewOpen(true);
      return;
    }
    if (!result.url) {
      const msg = 'Video dari kamera gagal dibaca. Silakan rekam ulang.';
      setMediaError(msg);
      showToast(msg);
      return;
    }
    setPreviewVideoReady(false);
    setPreviewVideoPlaying(true);
    setPreviewVideoDurationSec(result.durationSec ?? null);
    setTrimmingVideo(false);
    setTrimProgressPct(0);
    setComposerLocalVideoFallback(result.url);
    setComposerMediaUrl(undefined);
    setComposerVideoBlob(null);
    setComposerVideoFileName('kamera-kabarku.webm');
    setComposerType('video');
    setMediaPreviewOpen(true);
    void fetch(result.url)
      .then((res) => res.blob())
      .then((blob) => {
        if (blob.size <= 0) {
          const msg = 'Hasil rekaman video kosong. Silakan rekam ulang.';
          setMediaError(msg);
          setComposerVideoBlob(null);
          return;
        }
        if (blob.size > KABARKU_MAX_VIDEO_BYTES) {
          const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
          const msg = `Ukuran video terlalu besar (${sizeMb} MB). Maksimal 50 MB.`;
          setMediaError(msg);
          showToast(msg);
          setComposerVideoBlob(null);
          return;
        }
        setComposerVideoBlob(blob);
      })
      .catch(() => {
        const msg = 'Gagal membaca hasil rekaman video kamera.';
        setMediaError(msg);
        showToast(msg);
        setComposerVideoBlob(null);
      });
  };

  const handlePublishKabarku = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submitting || trimmingVideo) return;
    const cleanText = composerText.trim();
    if (composerType === 'text' && !cleanText) {
      showToast('Tulis kabarmu terlebih dahulu.');
      return;
    }
    if (composerType === 'photo' && !composerMediaUrl) {
      const msg = 'Pilih atau ambil foto terlebih dahulu.';
      setMediaError(msg);
      showToast(msg);
      return;
    }
    if (composerType === 'video') {
      if (!composerLocalVideoFallback && !composerVideoBlob) {
        const msg = 'Pilih atau rekam video terlebih dahulu.';
        setMediaError(msg);
        showToast(msg);
        return;
      }
      if (isVideoTooLong) {
        const msg = 'Video maksimal 60 detik. Ketuk "Potong 60 Detik Pertama" untuk melanjutkan.';
        setMediaError(msg);
        showToast('Video maksimal 60 detik');
        return;
      }
      if (!isOnline) {
        const msg = 'Silakan masuk terlebih dahulu untuk mengunggah video ke server.';
        setMediaError(msg);
        showToast(msg);
        return;
      }
    }

    const now = Date.now();
    const id = `kabar-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const expiresAtMs = now + KABARKU_TTL_MS;
    const overlaysToSave = textOverlays.length > 0 ? textOverlays : undefined;

    // Video MUST upload completely to Firebase Storage — never create an empty/local-only kabar
    if (composerType === 'video') {
      setMediaError('');
      setSubmitting(true);
      setUploadProgressPct(1);
      try {
        let videoBlob = composerVideoBlob;
        if (!videoBlob && composerLocalVideoFallback) {
          videoBlob = await fetch(composerLocalVideoFallback).then((r) => r.blob());
        }
        if (!videoBlob || videoBlob.size <= 0) {
          throw new Error('File video tidak dapat dibaca. Pilih video MP4, MOV, atau WebM lain.');
        }
        if (videoBlob.size > KABARKU_MAX_VIDEO_BYTES) {
          const sizeMb = (videoBlob.size / (1024 * 1024)).toFixed(1);
          throw new Error(`Ukuran video terlalu besar (${sizeMb} MB). Maksimal 50 MB.`);
        }
        await uploadKabarkuVideoToServer({
          id,
          authorName: currentUser.name,
          authorInitials: currentUser.initials,
          authorAvatarUrl: currentUser.avatarUrl,
          text: cleanText,
          textOverlays: overlaysToSave,
          expiresAtMs,
          videoBlob,
          fileName: composerVideoFileName,
          onProgress: (pct) => setUploadProgressPct(pct),
        });
        resetComposer();
        setComposerOpen(false);
        showToast('Kabar dibagikan (aktif 24 jam).');
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Gagal mengunggah video ke Firebase Storage. Silakan coba lagi.';
        setMediaError(msg);
        showToast(msg);
      } finally {
        setSubmitting(false);
        setUploadProgressPct(0);
      }
      return;
    }

    setMediaError('');
    setSubmitting(true);
    const newItem: KabarkuItem = {
      id,
      authorId: myId,
      authorName: currentUser.name,
      authorInitials: currentUser.initials,
      authorAvatarUrl: currentUser.avatarUrl,
      type: composerType,
      text: cleanText,
      mediaUrl: composerType === 'photo' ? composerMediaUrl : undefined,
      textBg: composerType === 'text' ? composerBg : undefined,
      textOverlays: overlaysToSave,
      likesCount: 0,
      commentsCount: 0,
      viewsCount: 0,
      createdAtMs: now,
      expiresAtMs,
      isLiked: false,
      comments: [],
      viewers: [],
    };

    try {
      if (isOnline) {
        await createKabarkuDoc({
          id,
          authorId: myId,
          authorName: currentUser.name,
          authorInitials: currentUser.initials,
          authorAvatarUrl: currentUser.avatarUrl,
          type: composerType,
          text: cleanText,
          mediaUrl: composerType === 'text' ? undefined : composerMediaUrl,
          textBg: composerType === 'text' ? composerBg : undefined,
          textOverlays: overlaysToSave,
          expiresAtMs,
        });
      } else {
        setLocalItems((prev) => {
          const next = [...prev, newItem];
          writeLocalItems(next);
          return next;
        });
      }
      resetComposer();
      setComposerOpen(false);
      showToast('Kabar dibagikan (aktif 24 jam).');
    } catch {
      // Fallback to local 24h storage for text/photo only
      setLocalItems((prev) => {
        const next = [...prev, newItem];
        writeLocalItems(next);
        return next;
      });
      resetComposer();
      setComposerOpen(false);
      showToast('Kabar tersimpan di perangkat ini (aktif 24 jam).');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async () => {
    if (!activeItem) return;
    if (isActiveRemote) {
      const nextLiked = !activeIsLikedRemote;
      setActiveIsLikedRemote(nextLiked);
      try {
        await toggleKabarkuLikeDoc({
          kabarId: activeItem.id,
          userName: currentUser.name,
          userInitials: currentUser.initials,
          userAvatarUrl: currentUser.avatarUrl,
        });
      } catch {
        setActiveIsLikedRemote(!nextLiked);
        showToast('Gagal memperbarui suka.');
      }
      return;
    }

    setLocalItems((prev) => {
      const next = prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const nextLiked = !item.isLiked;
        return {
          ...item,
          isLiked: nextLiked,
          likesCount: Math.max(0, item.likesCount + (nextLiked ? 1 : -1)),
        };
      });
      writeLocalItems(next);
      return next;
    });
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    const clean = replyText.trim();
    if (!clean) return;
    const commentId = `kc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newComment: KabarkuComment = {
      id: commentId,
      authorId: myId,
      authorName: currentUser.name,
      authorInitials: currentUser.initials,
      authorAvatarUrl: currentUser.avatarUrl,
      text: clean,
      createdAtMs: Date.now(),
      isEdited: false,
    };

    setReplyText('');

    if (isActiveRemote) {
      try {
        await addKabarkuCommentDoc({
          kabarId: activeItem.id,
          commentId,
          authorName: currentUser.name,
          authorInitials: currentUser.initials,
          authorAvatarUrl: currentUser.avatarUrl,
          text: clean,
        });
        showToast('Respons terkirim.');
      } catch {
        showToast('Gagal mengirim Respons.');
      }
      return;
    }

    setLocalItems((prev) => {
      const next = prev.map((item) =>
        item.id === activeItem.id
          ? {
              ...item,
              commentsCount: item.commentsCount + 1,
              comments: [...(item.comments ?? []), newComment],
            }
          : item
      );
      writeLocalItems(next);
      return next;
    });
    showToast('Respons terkirim.');
  };

  const handleDeleteComment = async (comment: KabarkuComment) => {
    if (!activeItem) return;
    if (isActiveRemote) {
      try {
        await deleteKabarkuCommentDoc(activeItem.id, comment.id);
        showToast('Respons dihapus.');
      } catch {
        showToast('Gagal menghapus Respons.');
      }
      return;
    }
    setLocalItems((prev) => {
      const next = prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        const filtered = (item.comments ?? []).filter((c) => c.id !== comment.id);
        return {
          ...item,
          commentsCount: Math.max(0, filtered.length),
          comments: filtered,
        };
      });
      writeLocalItems(next);
      return next;
    });
    showToast('Respons dihapus.');
  };

  const handleCopyRespons = async (comment: KabarkuComment) => {
    const ok = await copyTextSafe(comment.text);
    setResponsActionTarget(null);
    showToast(ok ? 'Respons disalin.' : 'Gagal menyalin Respons.');
  };

  const handleOpenEditRespons = (comment: KabarkuComment) => {
    setResponsActionTarget(null);
    setEditingRespons(comment);
    setEditResponsText(comment.text);
    window.setTimeout(() => editResponsInputRef.current?.focus(), 60);
  };

  const handleSaveEditRespons = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem || !editingRespons) return;
    const clean = editResponsText.trim();
    if (!clean) {
      showToast('Respons tidak boleh kosong.');
      return;
    }
    const targetId = editingRespons.id;
    setEditingRespons(null);
    setEditResponsText('');

    if (isActiveRemote) {
      try {
        await updateKabarkuCommentDoc(activeItem.id, targetId, clean);
        showToast('Respons diperbarui.');
      } catch {
        showToast('Gagal memperbarui Respons.');
      }
      return;
    }

    setLocalItems((prev) => {
      const next = prev.map((item) => {
        if (item.id !== activeItem.id) return item;
        return {
          ...item,
          comments: (item.comments ?? []).map((c) =>
            c.id === targetId ? { ...c, text: clean, isEdited: true } : c
          ),
        };
      });
      writeLocalItems(next);
      return next;
    });
    showToast('Respons diperbarui.');
  };

  const cancelResponsLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const startResponsLongPress = (comment: KabarkuComment) => {
    cancelResponsLongPress();
    longPressTriggeredRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressTriggeredRef.current = true;
      setResponsActionTarget(comment);
    }, 450);
  };

  const openGroup = (authorId: string) => {
    const group = authorGroups.find((g) => g.authorId === authorId);
    if (!group) return;
    const firstUnviewedIdx = group.isOwn
      ? 0
      : group.items.findIndex((item) => !viewedIds.has(item.id));
    setViewerAuthorId(authorId);
    setViewerItemIndex(firstUnviewedIdx >= 0 ? firstUnviewedIdx : 0);
    setCommentsDrawerOpen(false);
    setViewersDrawerOpen(false);
    setResponsActionTarget(null);
    setEditingRespons(null);
    setEditResponsText('');
    setReplyText('');
    setProgressPct(0);
  };

  const closeViewer = () => {
    setViewerAuthorId(null);
    setViewerItemIndex(0);
    setCommentsDrawerOpen(false);
    setViewersDrawerOpen(false);
    setResponsActionTarget(null);
    setEditingRespons(null);
    setEditResponsText('');
    setReplyText('');
    setProgressPct(0);
    if (pushedHistoryRef.current) {
      closingProgrammaticallyRef.current = true;
      pushedHistoryRef.current = false;
      window.history.back();
    }
  };

  const activeComments = isActiveRemote ? activeRemoteComments : activeItem?.comments ?? [];
  const activeLiked = isActiveRemote ? activeIsLikedRemote : Boolean(activeItem?.isLiked);
  const latestResponses = useMemo(
    () => activeComments.slice(-3),
    [activeComments]
  );
  const visibleViewerAvatars = useMemo(
    () => mergedOwnerViewers.slice(0, 5),
    [mergedOwnerViewers]
  );
  const latestCommentByAuthor = useMemo(() => {
    const map = new Map<string, KabarkuComment>();
    for (const c of activeComments) {
      map.set(c.authorId, c);
    }
    return map;
  }, [activeComments]);

  return (
    <>
      {/* Single horizontal row directly above "Apa kabarmu hari ini?" — NO section title */}
      <section
        aria-label="Kabar"
        className="w-full max-w-full pt-2 pb-1 px-3 sm:px-4 overflow-x-auto no-scrollbar"
      >
        <div className="flex items-start gap-2 min-[400px]:gap-2.5 w-max">
          {/* Far-left "+ Kabar" button */}
          <button
            type="button"
            onClick={handleOpenComposer}
            aria-label="Buat Kabar baru"
            className="flex flex-col items-center gap-1 w-[68px] shrink-0 active:scale-95 transition-transform"
          >
            <span className="jivlay-kabarku-add-circle flex items-center justify-center w-[50px] h-[50px] min-[400px]:w-[54px] min-[400px]:h-[54px] rounded-full">
              <Plus className="w-6 h-6" strokeWidth={2.6} />
            </span>
            <span className="jivlay-kabarku-label">Kabar</span>
          </button>

          {/* Own active kabar bubble (if any) + Friends' active kabar bubbles */}
          {authorGroups.map((group) => {
            const avatarUser = makeAvatarUser(
              group.authorId,
              group.authorName,
              group.authorInitials,
              group.authorAvatarUrl,
              currentUser
            );
            const ringClass = group.isOwn
              ? 'jivlay-kabarku-ring-own'
              : group.hasUnviewed
                ? 'jivlay-kabarku-ring-unviewed'
                : 'jivlay-kabarku-ring-viewed';
            const shortLabel = group.isOwn ? 'Saya' : getShortName(group.authorName);

            return (
              <button
                key={group.authorId}
                type="button"
                onClick={() => openGroup(group.authorId)}
                aria-label={`Lihat Kabar ${group.isOwn ? 'saya' : group.authorName}`}
                className="flex flex-col items-center gap-1 w-[56px] min-[400px]:w-[60px] shrink-0 active:scale-95 transition-transform"
              >
                <span
                  className={`${ringClass} flex items-center justify-center w-[50px] h-[50px] min-[400px]:w-[54px] min-[400px]:h-[54px] rounded-full p-[2.5px]`}
                >
                  <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-[#120d2b]">
                    {avatarUser.avatarUrl ? (
                      <img
                        src={avatarUser.avatarUrl}
                        alt={group.authorName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[16px] font-bold text-white leading-none">
                        {group.authorInitials}
                      </span>
                    )}
                  </span>
                </span>
                <span className="jivlay-kabarku-label">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hidden file pickers for Kabarku Photo (JPG/PNG) & Video (MP4/MOV/WebM) */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        className="hidden"
        onChange={handlePickPhoto}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
        className="hidden"
        onChange={handlePickVideo}
      />

      {/* CREATE KABARKU MODAL */}
      {composerOpen &&
        createPortal(
          <div className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
            <div className="jivlay-sheet-solid w-full sm:max-w-md max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-violet-300/40 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/15">
                <h2 className="text-[20px] font-bold text-white">Buat Kabar</h2>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    if (submitting) return;
                    resetComposer();
                    setComposerOpen(false);
                  }}
                  aria-label="Tutup"
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-white/10 text-white disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handlePublishKabarku} className="flex flex-col flex-1 overflow-y-auto p-4 space-y-4">
                {/* Mode selector: Tulisan / Foto / Video */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setComposerType('text');
                      setComposerMediaUrl(undefined);
                      setComposerLocalVideoFallback(undefined);
                      setComposerVideoBlob(null);
                      setComposerVideoFileName(undefined);
                      setMediaPreviewOpen(false);
                      setMediaError('');
                      setTextOverlays([]);
                    }}
                    className={`min-h-[44px] rounded-xl border flex items-center justify-center gap-1.5 text-[16px] font-bold disabled:opacity-60 ${
                      composerType === 'text'
                        ? 'bg-violet-600/80 border-violet-300 text-white'
                        : 'bg-white/5 border-white/25 text-white'
                    }`}
                  >
                    <Type className="w-4 h-4 shrink-0" />
                    <span>Tulisan</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => photoInputRef.current?.click()}
                    className={`min-h-[44px] rounded-xl border flex items-center justify-center gap-1.5 text-[16px] font-bold disabled:opacity-60 ${
                      composerType === 'photo'
                        ? 'bg-violet-600/80 border-violet-300 text-white'
                        : 'bg-white/5 border-white/25 text-white'
                    }`}
                  >
                    <ImageIcon className="w-4 h-4 shrink-0" />
                    <span>Foto</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => videoInputRef.current?.click()}
                    className={`min-h-[44px] rounded-xl border flex items-center justify-center gap-1.5 text-[16px] font-bold disabled:opacity-60 ${
                      composerType === 'video'
                        ? 'bg-violet-600/80 border-violet-300 text-white'
                        : 'bg-white/5 border-white/25 text-white'
                    }`}
                  >
                    <Video className="w-4 h-4 shrink-0" />
                    <span>Video</span>
                  </button>
                </div>

                {/* Live Preview */}
                {composerType === 'text' ? (
                  <>
                    <div
                      onClick={() => composerTextAreaRef.current?.focus()}
                      className="w-full max-w-[340px] mx-auto aspect-[9/16] min-h-[380px] max-h-[60vh] rounded-2xl px-6 py-8 flex flex-col overflow-y-auto overflow-x-hidden border border-white/20 jivlay-keep-light-text cursor-text"
                      style={{ background: getBgStyle(composerBg) }}
                    >
                      <textarea
                        ref={composerTextAreaRef}
                        value={composerText}
                        onChange={(e) => setComposerText(e.target.value)}
                        maxLength={500}
                        rows={1}
                        placeholder="Tulis kabarmu..."
                        className="jivlay-raw-textarea jivlay-kabarku-viewer-text my-auto w-full max-w-full min-w-0 bg-transparent text-center text-[26px] font-bold leading-snug text-white placeholder:text-white placeholder:opacity-100 focus:outline-none resize-none overflow-hidden break-words whitespace-pre-wrap"
                      />
                    </div>
                    <div className="flex items-center justify-center gap-2.5 flex-wrap">
                      {KABARKU_BG_PRESETS.map((bg) => (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => setComposerBg(bg.id)}
                          aria-label={`Warna ${bg.label}`}
                          className={`jivlay-bg-swatch ${
                            composerBg === bg.id ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0c0a24]' : ''
                          }`}
                          style={{ background: bg.style }}
                        />
                      ))}
                    </div>
                  </>
                ) : composerType === 'photo' ? (
                  <div className="space-y-3">
                    {mediaError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 p-3 rounded-xl bg-red-600/25 border border-red-300/60 text-white text-[14px] leading-snug"
                      >
                        <AlertCircle className="w-5 h-5 shrink-0 text-red-200 mt-0.5" />
                        <span className="flex-1 font-medium">{mediaError}</span>
                      </div>
                    )}
                    {composerMediaUrl ? (
                      <button
                        type="button"
                        onClick={() => setMediaPreviewOpen(true)}
                        className="relative w-full rounded-2xl overflow-hidden border border-white/20 bg-black"
                      >
                        <img
                          src={composerMediaUrl}
                          alt="Pratinjau foto Kabar"
                          className="w-full max-h-[260px] object-contain"
                        />
                        <span className="absolute bottom-2 right-2 px-3 py-1 rounded-full bg-black/75 border border-white/30 text-white text-[13px] font-bold">
                          Buka Pratinjau &amp; Teks
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="jivlay-form-surface w-full min-h-[160px] rounded-2xl border border-dashed border-violet-300/60 flex flex-col items-center justify-center gap-2 text-white px-4"
                      >
                        <ImageIcon className="w-8 h-8" />
                        <span className="text-[18px] font-semibold">Pilih Foto dari Galeri</span>
                        <span className="text-[13px] text-white/80">JPG atau PNG (maks. 10 MB)</span>
                      </button>
                    )}
                    <input
                      type="text"
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      maxLength={300}
                      placeholder="Caption..."
                      className="w-full min-h-[46px] px-4 rounded-xl border border-violet-300/50"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {mediaError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 p-3 rounded-xl bg-red-600/25 border border-red-300/60 text-white text-[14px] leading-snug"
                      >
                        <AlertCircle className="w-5 h-5 shrink-0 text-red-200 mt-0.5" />
                        <span className="flex-1 font-medium">{mediaError}</span>
                      </div>
                    )}
                    {composerMediaUrl || composerLocalVideoFallback ? (
                      <button
                        type="button"
                        onClick={() => setMediaPreviewOpen(true)}
                        className="relative w-full rounded-2xl overflow-hidden border border-white/20 bg-black"
                      >
                        <video
                          src={composerMediaUrl || composerLocalVideoFallback}
                          muted
                          loop
                          autoPlay
                          playsInline
                          className="w-full max-h-[260px] object-contain"
                        />
                        <span className="absolute bottom-2 right-2 px-3 py-1 rounded-full bg-black/75 border border-white/30 text-white text-[13px] font-bold">
                          Buka Pratinjau &amp; Teks
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="jivlay-form-surface w-full min-h-[160px] rounded-2xl border border-dashed border-violet-300/60 flex flex-col items-center justify-center gap-2 text-white px-4"
                      >
                        <Video className="w-8 h-8" />
                        <span className="text-[18px] font-semibold">Pilih Video Pendek</span>
                        <span className="text-[13px] text-white/80">MP4, MOV, atau WebM (maks. 60 detik • 50 MB)</span>
                      </button>
                    )}
                    <input
                      type="text"
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      maxLength={300}
                      placeholder="Caption..."
                      className="w-full min-h-[46px] px-4 rounded-xl border border-violet-300/50"
                    />
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setComposerOpen(false);
                      setCameraOpen(true);
                    }}
                    className="min-h-[48px] px-4 rounded-xl border border-white/30 bg-white/10 text-white text-[16px] font-bold flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                  >
                    <Camera className="w-5 h-5" />
                    <span>Kamera</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 min-h-[48px] rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-75 text-white text-[18px] font-bold flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                        <span>
                          {composerType === 'video' && uploadProgressPct > 0
                            ? `Mengunggah ${uploadProgressPct}%...`
                            : 'Mengunggah...'}
                        </span>
                      </>
                    ) : (
                      <span>Kirim Kabar</span>
                    )}
                  </button>
                </div>
                <p className="text-center text-[15px] text-white">
                  Berlaku 24 jam
                </p>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* FULLSCREEN MEDIA PREVIEW & WHATSAPP-STYLE TEXT OVERLAY EDITOR */}
      {mediaPreviewOpen &&
        composerType !== 'text' &&
        createPortal(
          <div
            className="fixed inset-0 z-[130] w-full h-full bg-black overflow-hidden jivlay-keep-light-text flex flex-col select-none"
            role="dialog"
            aria-modal="true"
            aria-label="Pratinjau Kabar"
          >
            {/* Interactive Media + Draggable Text Stage */}
            <div
              ref={previewStageRef}
              className="relative flex-1 w-full h-full overflow-hidden bg-black flex items-center justify-center touch-none"
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              onClick={() => {
                if (Date.now() < suppressStageClickUntilRef.current) return;
                if (composerType === 'video' && !textEditorOpen && previewVideoReady) {
                  handleTogglePreviewVideo();
                }
              }}
            >
              {composerType === 'photo' && composerMediaUrl && (
                <img
                  src={composerMediaUrl}
                  alt="Pratinjau foto Kabar"
                  className="w-full h-full object-contain pointer-events-none"
                  draggable={false}
                  onError={() => {
                    setMediaError('Foto tidak dapat ditampilkan. Silakan pilih foto JPG atau PNG lain.');
                  }}
                />
              )}

              {composerType === 'video' && (composerLocalVideoFallback || composerMediaUrl) && (
                <>
                  <video
                    ref={previewVideoRef}
                    key={composerLocalVideoFallback || composerMediaUrl}
                    src={composerLocalVideoFallback || composerMediaUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="auto"
                    className="w-full h-full object-contain"
                    onLoadedMetadata={(e) => {
                      const dur = e.currentTarget.duration;
                      if (Number.isFinite(dur) && dur > 0) {
                        setPreviewVideoDurationSec(dur);
                        if (dur > KABARKU_MAX_VIDEO_DURATION_SEC + 0.5) {
                          setMediaError(
                            `Video maksimal 60 detik (durasi video ini ${formatDurationMmSs(dur)}). Potong ke 60 detik pertama untuk mengunggah.`
                          );
                        }
                      }
                    }}
                    onLoadedData={() => {
                      setPreviewVideoReady(true);
                      const el = previewVideoRef.current;
                      if (el) {
                        el.muted = true;
                        void el
                          .play()
                          .then(() => setPreviewVideoPlaying(true))
                          .catch(() => setPreviewVideoPlaying(false));
                      }
                    }}
                    onPlay={() => setPreviewVideoPlaying(true)}
                    onPause={() => setPreviewVideoPlaying(false)}
                    onError={() => {
                      setPreviewVideoReady(false);
                      setPreviewVideoPlaying(false);
                      setMediaError(
                        'Video tidak dapat diputar di perangkat ini. Pastikan format video MP4, MOV, atau WebM.'
                      );
                    }}
                  />

                  {/* Loading indicator while video buffer warms up */}
                  {!previewVideoReady && !mediaError && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40">
                      <Loader2 className="w-9 h-9 text-white animate-spin" />
                      <span className="text-white text-[15px] font-semibold">
                        Menyiapkan pratinjau video...
                      </span>
                    </div>
                  )}

                  {/* Explicit Play / Pause button */}
                  {!textEditorOpen && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePreviewVideo();
                      }}
                      aria-label={previewVideoPlaying ? 'Jeda video' : 'Putar video'}
                      className={`absolute z-10 w-16 h-16 rounded-full flex items-center justify-center bg-black/55 border border-white/60 text-white transition-opacity active:scale-95 ${
                        previewVideoPlaying ? 'opacity-45 hover:opacity-90' : 'opacity-100'
                      }`}
                    >
                      {previewVideoPlaying ? (
                        <Pause className="w-7 h-7 text-white fill-white" />
                      ) : (
                        <Play className="w-7 h-7 text-white fill-white ml-1" />
                      )}
                    </button>
                  )}
                </>
              )}

              {/* Empty / unreadable fallback — NEVER silent */}
              {((composerType === 'photo' && !composerMediaUrl) ||
                (composerType === 'video' && !composerLocalVideoFallback && !composerMediaUrl)) && (
                <div className="px-6 text-center space-y-4">
                  <AlertCircle className="w-12 h-12 text-red-300 mx-auto" />
                  <p className="text-white text-[17px] font-bold">
                    {mediaError || 'File media gagal dibaca dari galeri.'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      composerType === 'video'
                        ? videoInputRef.current?.click()
                        : photoInputRef.current?.click()
                    }
                    className="min-h-[46px] px-5 rounded-full bg-violet-600 text-white font-bold text-[15px]"
                  >
                    Pilih Ulang {composerType === 'video' ? 'Video' : 'Foto'}
                  </button>
                </div>
              )}

              {/* Center Dashed Snap Guides (shown only while dragging near center) */}
              {snapGuideV && !textEditorOpen && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0 border-l-2 border-dashed border-white/90 z-[18]"
                  style={{ filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.85))' }}
                />
              )}
              {snapGuideH && !textEditorOpen && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-0 border-t-2 border-dashed border-white/90 z-[18]"
                  style={{ filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.85))' }}
                />
              )}

              {/* Draggable & Pinch-Zoomable WhatsApp-style Text Overlays */}
              {textOverlays.map((ov) => {
                const hasPill = getOverlayBgMeta(ov.bg).id !== 'none';
                const scale =
                  typeof ov.scale === 'number' && Number.isFinite(ov.scale) ? ov.scale : 1;
                return (
                  <div
                    key={ov.id}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => handleOverlayPointerDown(e, ov)}
                    style={{
                      left: `${ov.xPct}%`,
                      top: `${ov.yPct}%`,
                      transform: `translate(-50%, -50%) scale(${scale})`,
                      transformOrigin: 'center center',
                    }}
                    className={`absolute z-20 max-w-[84%] px-1 py-1 text-[24px] sm:text-[28px] font-extrabold text-center whitespace-pre-wrap break-words touch-none cursor-grab active:cursor-grabbing ${
                      hasPill ? 'leading-[1.48]' : 'leading-tight'
                    }`}
                  >
                    <span style={getOverlayPillSpanStyle(ov.color, ov.bg)}>{ov.text}</span>
                  </div>
                );
              })}

              {/* Top Overlay Bar: Back + Add Text ("T") */}
              <div
                className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-3.5 pb-6 bg-gradient-to-b from-black/75 via-black/35 to-transparent pointer-events-none"
                style={{ paddingTop: 'calc(var(--safe-top, 0px) + 10px)' }}
              >
                <button
                  type="button"
                  disabled={submitting}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (submitting) return;
                    setMediaPreviewOpen(false);
                  }}
                  aria-label="Kembali"
                  className="pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center bg-black/50 border border-white/60 text-white active:scale-95 transition-transform disabled:opacity-50"
                >
                  <ArrowLeft className="w-6 h-6 text-white" strokeWidth={2.5} />
                </button>

                <div className="pointer-events-auto flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={(e) => {
                      e.stopPropagation();
                      composerType === 'video'
                        ? videoInputRef.current?.click()
                        : photoInputRef.current?.click();
                    }}
                    className="h-11 px-3.5 rounded-full flex items-center gap-1.5 bg-black/50 border border-white/60 text-white text-[14px] font-bold active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {composerType === 'video' ? (
                      <Video className="w-4 h-4 text-white" />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-white" />
                    )}
                    <span>Ganti</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenNewTextOverlay();
                    }}
                    aria-label="Tambah teks"
                    className="h-11 px-3.5 rounded-full flex items-center gap-1.5 bg-black/55 border border-white/75 text-white text-[14px] font-bold active:scale-95 transition-transform disabled:opacity-50"
                  >
                    <Type className="w-5 h-5 text-white" strokeWidth={2.5} />
                    <span>Teks</span>
                  </button>
                </div>
              </div>

              {/* Duration > 60s Warning + Trim to First 60s CTA */}
              {composerType === 'video' && (isVideoTooLong || trimmingVideo) && !textEditorOpen && (
                <div
                  role="alert"
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-[74px] left-3 right-3 z-30 p-3.5 rounded-xl bg-amber-600/95 border border-amber-200/80 text-white shadow-xl space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 shrink-0 text-white mt-0.5" />
                    <div className="flex-1 min-w-0 text-[14px] leading-snug">
                      <p className="font-bold">
                        {trimmingVideo
                          ? `Memotong ke 60 detik pertama... ${trimProgressPct}%`
                          : 'Video maksimal 60 detik'}
                      </p>
                      <p className="text-white/95 text-[13px] mt-0.5">
                        {trimmingVideo
                          ? 'Tunggu sebentar hingga proses pemotongan selesai.'
                          : `Durasi video ini ${formatDurationMmSs(previewVideoDurationSec || 0)}. Potong menjadi 60 detik pertama agar bisa dikirim.`}
                      </p>
                    </div>
                  </div>
                  {trimmingVideo ? (
                    <div className="space-y-2">
                      <div className="w-full h-2 rounded-full bg-black/30 overflow-hidden">
                        <div
                          className="h-full bg-white transition-[width] duration-200"
                          style={{ width: `${trimProgressPct}%` }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => trimAbortRef.current?.abort()}
                        className="w-full min-h-[40px] px-4 rounded-lg bg-black/40 border border-white/50 text-white text-[14px] font-bold"
                      >
                        Batal Memotong
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleTrimVideoTo60Sec()}
                        className="flex-1 min-h-[42px] px-3.5 rounded-lg bg-violet-700 hover:bg-violet-600 border border-white/60 text-white text-[14px] font-bold flex items-center justify-center gap-1.5"
                      >
                        <Scissors className="w-4 h-4 text-white shrink-0" />
                        <span>Potong 60 Detik Pertama</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="min-h-[42px] px-3.5 rounded-lg bg-black/35 border border-white/50 text-white text-[14px] font-bold shrink-0"
                      >
                        Ganti
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Visible Error Banner inside Fullscreen Preview */}
              {mediaError && !(composerType === 'video' && (isVideoTooLong || trimmingVideo)) && (
                <div
                  role="alert"
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-[74px] left-3 right-3 z-30 flex items-start gap-2.5 p-3 rounded-xl bg-red-600/90 border border-red-200/80 text-white text-[14px] leading-snug shadow-lg"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 text-white mt-0.5" />
                  <span className="flex-1 font-semibold">{mediaError}</span>
                  <button
                    type="button"
                    onClick={() => setMediaError('')}
                    aria-label="Tutup pesan error"
                    className="w-6 h-6 flex items-center justify-center text-white shrink-0"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>
              )}

              {/* Subtle drag & pinch hint when overlays exist */}
              {textOverlays.length > 0 && !textEditorOpen && (
                <div className="pointer-events-none absolute bottom-[126px] left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-black/55 border border-white/25 text-white text-[12px] font-medium whitespace-nowrap">
                  Geser 1 jari • Cubit 2 jari ubah ukuran • Ketuk edit
                </div>
              )}

              {/* Text Editor Overlay (WhatsApp-style pill background + 5 color swatches) */}
              {textEditorOpen && (() => {
                const activeBgMeta = getOverlayBgMeta(overlayDraftBg);
                const activeColorMeta = getOverlayColorMeta(overlayDraftColor);
                const hasPill = activeBgMeta.id !== 'none';
                const caretHex =
                  hasPill && (activeBgMeta.id === 'white' || activeBgMeta.id === 'yellow')
                    ? '#000000'
                    : '#FFFFFF';
                const mirrorText = overlayDraftText.endsWith('\n')
                  ? `${overlayDraftText} `
                  : overlayDraftText;
                return (
                  <div
                    className="absolute inset-0 z-40 bg-black/75 flex flex-col justify-between p-4"
                    style={{
                      paddingTop: 'calc(var(--safe-top, 0px) + 14px)',
                      paddingBottom: 'calc(var(--safe-bottom, 0px) + 20px)',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-2">
                      {editingOverlayId ? (
                        <button
                          type="button"
                          onClick={handleDeleteTextOverlay}
                          className="h-10 px-3.5 rounded-full bg-red-600/85 border border-red-200/60 text-white text-[14px] font-bold flex items-center gap-1.5 shrink-0"
                        >
                          <Trash2 className="w-4 h-4 text-white" />
                          <span>Hapus</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setTextEditorOpen(false);
                            setEditingOverlayId(null);
                            setOverlayDraftText('');
                          }}
                          className="h-10 px-4 rounded-full bg-white/15 border border-white/40 text-white text-[14px] font-bold shrink-0"
                        >
                          Batal
                        </button>
                      )}

                      {/* Pill / Bar Background Toggle Button */}
                      <button
                        type="button"
                        onClick={handleCycleOverlayBg}
                        aria-label={`Latar teks: ${activeBgMeta.label}. Ketuk untuk mengganti latar`}
                        className="h-10 px-3 rounded-full bg-white/15 border border-white/45 text-white text-[13px] font-bold flex items-center gap-1.5 active:scale-95 transition-transform min-w-0"
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            backgroundColor: hasPill ? activeBgMeta.bgHex : 'transparent',
                            color: hasPill ? getOverlayColorMeta(activeBgMeta.autoTextColor).hex : '#FFFFFF',
                            border: hasPill
                              ? '1.5px solid rgba(255,255,255,0.8)'
                              : '1.5px dashed rgba(255,255,255,0.85)',
                          }}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[13px] font-black leading-none shrink-0"
                        >
                          A
                        </span>
                        <span className="truncate whitespace-nowrap">{activeBgMeta.label}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveTextOverlay}
                        className="h-10 px-4 rounded-full bg-violet-600 border border-violet-300/70 text-white text-[14px] font-bold shrink-0"
                      >
                        Selesai
                      </button>
                    </div>

                    {/* Live WhatsApp-style tightly hugging pill preview synced with transparent textarea */}
                    <div className="flex-1 flex items-center justify-center px-3">
                      <div className="relative w-full max-w-md min-h-[60px]">
                        <div
                          aria-hidden="true"
                          className={`w-full text-center text-[26px] sm:text-[28px] font-extrabold whitespace-pre-wrap break-words py-1 pointer-events-none ${
                            hasPill ? 'px-3 leading-[1.48]' : 'px-3 leading-tight'
                          }`}
                        >
                          {overlayDraftText.length > 0 ? (
                            <span
                              style={{
                                ...getOverlayPillSpanStyle(overlayDraftColor, overlayDraftBg),
                                ...(hasPill ? { padding: '4px 10px' } : {}),
                              }}
                            >
                              {mirrorText}
                            </span>
                          ) : (
                            <span className="opacity-0">.</span>
                          )}
                        </div>
                        <textarea
                          ref={overlayInputRef}
                          rows={2}
                          value={overlayDraftText}
                          onChange={(e) => setOverlayDraftText(e.target.value)}
                          maxLength={140}
                          placeholder="Ketik teks..."
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSaveTextOverlay();
                            }
                          }}
                          style={{
                            color: overlayDraftText.length > 0 ? 'transparent' : activeColorMeta.hex,
                            textShadow:
                              overlayDraftText.length > 0 ? 'none' : activeColorMeta.shadow,
                            caretColor: caretHex,
                            backgroundColor: 'transparent',
                            paddingLeft: hasPill ? '22px' : '12px',
                            paddingRight: hasPill ? '22px' : '12px',
                          }}
                          className={`jivlay-raw-textarea absolute inset-0 w-full h-full text-center text-[26px] sm:text-[28px] font-extrabold whitespace-pre-wrap break-words py-1 bg-transparent border-0 outline-none focus:ring-0 resize-none overflow-hidden placeholder:text-white/60 ${
                            hasPill ? 'leading-[1.48]' : 'leading-tight'
                          }`}
                        />
                      </div>
                    </div>

                    {/* 5 Manual Color Swatches: Putih, Hitam, Kuning, Merah, Hijau */}
                    <div className="space-y-2.5">
                      <p className="text-center text-white text-[13px] font-semibold">
                        Pilih warna teks
                      </p>
                      <div className="flex items-center justify-center gap-3.5">
                        {KABARKU_OVERLAY_COLORS.map((swatch) => {
                          const selected = overlayDraftColor === swatch.id;
                          return (
                            <button
                              key={swatch.id}
                              type="button"
                              onClick={() => setOverlayDraftColor(swatch.id)}
                              aria-label={`Warna ${swatch.label}`}
                              style={{ backgroundColor: swatch.hex }}
                              className={`jivlay-text-swatch w-10 h-10 rounded-full border-2 transition-transform active:scale-95 ${
                                selected
                                  ? 'border-violet-400 ring-2 ring-white scale-110'
                                  : 'border-white/70'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Bottom Caption + Send Bar (strictly bounded inside viewport on small phones) */}
            {!textEditorOpen && (
              <div
                className="relative z-30 w-full max-w-full box-border overflow-hidden bg-gradient-to-t from-black/95 via-black/85 to-black/35 pt-3 space-y-2.5"
                style={{
                  paddingLeft: 'max(14px, var(--safe-left, 0px))',
                  paddingRight: 'max(14px, var(--safe-right, 0px))',
                  paddingBottom: 'calc(var(--safe-bottom, 0px) + 16px)',
                }}
              >
                {submitting && composerType === 'video' && (
                  <div className="w-full space-y-1">
                    <div className="flex items-center justify-between text-white text-[13px] font-bold">
                      <span>Mengunggah video...</span>
                      <span>{uploadProgressPct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/25 overflow-hidden">
                      <div
                        className="h-full bg-violet-400 transition-[width] duration-200"
                        style={{ width: `${Math.max(2, uploadProgressPct)}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2.5 w-full max-w-full min-w-0">
                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    maxLength={300}
                    placeholder="Caption..."
                    disabled={submitting || trimmingVideo}
                    className="jivlay-kabarku-respons-input flex-1 min-w-0 w-0 min-h-[48px] px-4 rounded-full outline-none box-border"
                  />
                  <button
                    type="button"
                    disabled={
                      submitting ||
                      trimmingVideo ||
                      isVideoTooLong ||
                      (composerType === 'photo' && !composerMediaUrl) ||
                      (composerType === 'video' &&
                        !composerLocalVideoFallback &&
                        !composerVideoBlob)
                    }
                    onClick={() => void handlePublishKabarku()}
                    aria-label="Kirim Kabar"
                    className="shrink-0 whitespace-nowrap min-h-[48px] px-4 rounded-full bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-bold text-[15px] flex items-center justify-center gap-1.5 active:scale-95 transition-transform box-border"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 text-white animate-spin shrink-0" />
                        <span className="leading-none">
                          {composerType === 'video' && uploadProgressPct > 0
                            ? `${uploadProgressPct}%`
                            : 'Kirim...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4 text-white shrink-0" />
                        <span className="leading-none">Kirim</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}

      {/* CAMERA MODAL FOR KABARKU */}
      <SimpleDeviceCameraModal
        open={cameraOpen}
        onClose={() => {
          setCameraOpen(false);
          setComposerOpen(true);
        }}
        onUseCapture={handleCameraCapture}
      />

      {/* FULLSCREEN KABARKU VIEWER — full-bleed 100% × 100% matching reference */}
      {activeItem &&
        activeGroup &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] w-full h-full bg-black overflow-hidden jivlay-keep-light-text select-none"
            role="dialog"
            aria-modal="true"
            aria-label={activeGroup.isOwn ? 'Kabar' : `Kabar ${activeGroup.authorName}`}
          >
            {/* FULL-BLEED MEDIA LAYER (100% × 100%, no letterbox bars) */}
            <div
              className="absolute inset-0 w-full h-full"
              onPointerDown={() => setProgressPaused(true)}
              onPointerUp={() => setProgressPaused(false)}
              onPointerCancel={() => setProgressPaused(false)}
            >
              {activeItem.type === 'text' && (
                <div
                  className="w-full h-full flex items-center justify-center px-6 py-24"
                  style={{ background: getBgStyle(activeItem.textBg) }}
                >
                  <p className="jivlay-kabarku-viewer-text text-[26px] font-bold text-center whitespace-pre-line break-words leading-snug max-w-lg">
                    {activeItem.text}
                  </p>
                </div>
              )}

              {activeItem.type === 'photo' && (
                <div className="w-full h-full bg-black">
                  {activeItem.mediaUrl && (
                    <img
                      src={activeItem.mediaUrl}
                      alt={activeItem.text || 'Foto Kabar'}
                      className="w-full h-full object-cover object-center"
                      draggable={false}
                    />
                  )}
                </div>
              )}

              {activeItem.type === 'video' && (
                <div className="w-full h-full bg-black flex items-center justify-center">
                  {activeVideoSrc ? (
                    <video
                      key={activeVideoSrc}
                      src={activeVideoSrc}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover object-center"
                    />
                  ) : activeVideoError ? (
                    <button
                      type="button"
                      onClick={() => setActiveVideoRetryTick((t) => t + 1)}
                      className="jivlay-kabarku-viewer-text px-6 py-3 rounded-xl bg-white/15 border border-white/30 text-[18px] font-bold text-center"
                    >
                      {activeVideoError} Ketuk untuk coba lagi.
                    </button>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-9 h-9 text-white animate-spin" />
                      <p className="jivlay-kabarku-viewer-text text-[18px] font-semibold">
                        {activeVideoLoading ? 'Memuat video...' : 'Menyiapkan video...'}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Saved WhatsApp-style Text Overlays rendered identically for everyone */}
              {activeItem.textOverlays && activeItem.textOverlays.length > 0 && (
                <div className="pointer-events-none absolute inset-0 z-[15]">
                  {activeItem.textOverlays.map((ov) => {
                    const hasPill = getOverlayBgMeta(ov.bg).id !== 'none';
                    const scale =
                      typeof ov.scale === 'number' && Number.isFinite(ov.scale) ? ov.scale : 1;
                    return (
                      <div
                        key={ov.id}
                        style={{
                          left: `${ov.xPct}%`,
                          top: `${ov.yPct}%`,
                          transform: `translate(-50%, -50%) scale(${scale})`,
                          transformOrigin: 'center center',
                        }}
                        className={`absolute max-w-[84%] px-1 py-1 text-[24px] sm:text-[28px] font-extrabold text-center whitespace-pre-wrap break-words ${
                          hasPill ? 'leading-[1.48]' : 'leading-tight'
                        }`}
                      >
                        <span style={getOverlayPillSpanStyle(ov.color, ov.bg)}>{ov.text}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Subtle invisible edge tap zones for prev/next (text & photo only) */}
              {activeItem.type !== 'video' && (
                <>
                  <button
                    type="button"
                    aria-label="Sebelumnya"
                    onClick={goPrev}
                    className="absolute inset-y-0 left-0 w-1/3 z-10 bg-transparent border-0"
                  />
                  <button
                    type="button"
                    aria-label="Berikutnya"
                    onClick={goNext}
                    className="absolute inset-y-0 right-0 w-1/3 z-10 bg-transparent border-0"
                  />
                </>
              )}
            </div>

            {/* TOP SCRIM + PROGRESS BAR + HEADER OVERLAY */}
            <div
              className="absolute top-0 left-0 right-0 z-20 bg-gradient-to-b from-black/60 via-black/25 to-transparent px-3 pb-10 pointer-events-none"
              style={{ paddingTop: 'calc(var(--safe-top, 0px) + 8px)' }}
            >
              {/* Thin white segmented progress bar */}
              <div className="flex items-center gap-1.5 pb-3">
                {activeGroup.items.map((item, idx) => {
                  const widthPct =
                    idx < viewerItemIndex
                      ? 100
                      : idx === viewerItemIndex
                        ? progressPct
                        : 0;
                  return (
                    <div
                      key={item.id}
                      className="h-[3px] flex-1 rounded-full bg-white/35 overflow-hidden shadow-sm"
                    >
                      <div
                        className="h-full bg-white transition-[width] duration-75 ease-linear"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Header Row: avatar + name/time on left, bare white X ONLY on right */}
              <div className="flex items-center justify-between gap-2 pointer-events-auto">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-[46px] h-[46px] rounded-full overflow-hidden shrink-0 shadow-[0_2px_10px_rgba(0,0,0,0.55)] bg-[#120d2b] flex items-center justify-center">
                    {makeAvatarUser(
                      activeGroup.authorId,
                      activeGroup.authorName,
                      activeGroup.authorInitials,
                      activeGroup.authorAvatarUrl,
                      currentUser
                    ).avatarUrl ? (
                      <img
                        src={
                          makeAvatarUser(
                            activeGroup.authorId,
                            activeGroup.authorName,
                            activeGroup.authorInitials,
                            activeGroup.authorAvatarUrl,
                            currentUser
                          ).avatarUrl
                        }
                        alt={activeGroup.isOwn ? 'Kabar' : activeGroup.authorName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="jivlay-kabarku-viewer-text text-[18px] font-bold leading-none">
                        {activeGroup.authorInitials}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex flex-col leading-tight">
                    <p className="jivlay-kabarku-viewer-text text-[21px] font-bold truncate">
                      {activeGroup.isOwn ? 'Kabar' : activeGroup.authorName}
                    </p>
                    <p className="jivlay-kabarku-viewer-text text-[17px] font-medium whitespace-nowrap">
                      {formatFacebookTime(activeItem.createdAtMs, undefined, nowMs)}
                    </p>
                  </div>
                </div>

                {/* Bare white X close button — NO circle box, NO Trash icon */}
                <button
                  type="button"
                  onClick={closeViewer}
                  aria-label="Tutup Kabar"
                  className="w-11 h-11 flex items-center justify-center bg-transparent border-0 text-white shrink-0 active:scale-95 transition-transform"
                  style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.9))' }}
                >
                  <X className="w-8 h-8 text-white" strokeWidth={2.4} />
                </button>
              </div>
            </div>

            {/* BOTTOM SCRIM + OPTIONAL CAPTION + RESPONS PREVIEW + OWNER VIEWERS + HEART & RESPONS PILL */}
            <div
              className="absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent pt-14 px-3.5 space-y-2.5 pointer-events-none"
              style={{ paddingBottom: 'calc(var(--safe-bottom, 0px) + 14px)' }}
            >
              {/* Photo / Video caption (only if provided) */}
              {activeItem.type !== 'text' && activeItem.text && (
                <p className="jivlay-kabarku-viewer-text text-[18px] font-medium text-center whitespace-pre-line break-words px-2 pb-1">
                  {activeItem.text}
                </p>
              )}

              {/* Minimal floating Respons preview (hidden completely when 0 Respons so view matches screenshot 100%) */}
              {activeComments.length > 0 && (
                <div className="space-y-1.5 pointer-events-auto">
                  {latestResponses.map((comment) => (
                    <div
                      key={comment.id}
                      onTouchStart={() => startResponsLongPress(comment)}
                      onTouchEnd={cancelResponsLongPress}
                      onTouchMove={cancelResponsLongPress}
                      onTouchCancel={cancelResponsLongPress}
                      onMouseDown={() => startResponsLongPress(comment)}
                      onMouseUp={cancelResponsLongPress}
                      onMouseLeave={cancelResponsLongPress}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        cancelResponsLongPress();
                        setResponsActionTarget(comment);
                      }}
                      onClick={() => {
                        if (longPressTriggeredRef.current) {
                          longPressTriggeredRef.current = false;
                          return;
                        }
                        setViewersDrawerOpen(false);
                        setCommentsDrawerOpen(true);
                      }}
                      className="flex items-start gap-2.5 px-3 py-1.5 rounded-2xl bg-black/45 border border-white/25 backdrop-blur-sm max-w-[92%] active:scale-[0.99] transition-transform cursor-pointer"
                    >
                      <Avatar
                        user={makeAvatarUser(
                          comment.authorId,
                          comment.authorName,
                          comment.authorInitials,
                          comment.authorAvatarUrl,
                          currentUser
                        )}
                        size="xs"
                      />
                      <div className="min-w-0 flex-1 leading-snug">
                        <span className="jivlay-kabarku-viewer-text text-[16px] font-bold mr-1.5">
                          {comment.authorName}
                        </span>
                        <span className="jivlay-kabarku-viewer-text text-[16px] font-normal break-words">
                          {comment.text}
                        </span>
                        {comment.isEdited && (
                          <span className="jivlay-kabarku-viewer-text text-[14px] font-medium ml-1.5">
                            (Diedit)
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                  {activeComments.length > 3 && (
                    <button
                      type="button"
                      onClick={() => {
                        setViewersDrawerOpen(false);
                        setCommentsDrawerOpen(true);
                      }}
                      className="jivlay-kabarku-viewer-text text-[16px] font-bold pl-1 bg-transparent border-0"
                    >
                      Lihat semua {activeComments.length} Respons
                    </button>
                  )}
                </div>
              )}

              {/* OWNER-ONLY overlapping circular avatars + "X orang melihat" */}
              {isOwnerOfActive && (
                <button
                  type="button"
                  onClick={() => {
                    setCommentsDrawerOpen(false);
                    setViewersDrawerOpen(true);
                  }}
                  aria-label={`${ownerViewCount} orang melihat Kabar`}
                  className="pointer-events-auto flex items-center gap-3 bg-transparent border-0 p-0 text-left active:scale-[0.98] transition-transform"
                >
                  {visibleViewerAvatars.length > 0 && (
                    <span className="flex items-center -space-x-2.5 shrink-0">
                      {visibleViewerAvatars.map((viewer) => (
                        <span
                          key={viewer.viewerId}
                          className="jivlay-kabarku-viewer-avatar-stack w-10 h-10 rounded-full overflow-hidden flex items-center justify-center bg-[#1e1b4b] shrink-0"
                        >
                          {viewer.viewerAvatarUrl ? (
                            <img
                              src={viewer.viewerAvatarUrl}
                              alt={viewer.viewerName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="jivlay-kabarku-viewer-text text-[14px] font-bold leading-none">
                              {viewer.viewerInitials || 'JV'}
                            </span>
                          )}
                        </span>
                      ))}
                    </span>
                  )}
                  <span className="jivlay-kabarku-viewer-text text-[19px] font-bold whitespace-nowrap">
                    {ownerViewCount} orang melihat
                  </span>
                </button>
              )}

              {/* VERY BOTTOM ROW: bare Heart icon ONLY + translucent "Respons..." pill */}
              <div className="flex items-center gap-3 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => void handleToggleLike()}
                  aria-label={activeLiked ? 'Batal Suka' : 'Suka'}
                  className="w-11 h-11 flex items-center justify-center bg-transparent border-0 shrink-0 active:scale-90 transition-transform"
                  style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.85))' }}
                >
                  <Heart
                    className={`w-8 h-8 ${
                      activeLiked ? 'text-rose-400 fill-rose-400' : 'text-white'
                    }`}
                    strokeWidth={2.2}
                  />
                </button>

                <form onSubmit={handleSendComment} className="relative flex-1 min-w-0">
                  <input
                    ref={replyInputRef}
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    maxLength={600}
                    placeholder="Respons..."
                    aria-label="Tulis Respons"
                    className={`jivlay-kabarku-respons-input w-full min-h-[48px] pl-5 rounded-full focus:outline-none ${
                      replyText.trim().length > 0 ? 'pr-12' : 'pr-5'
                    }`}
                  />
                  {replyText.trim().length > 0 && (
                    <button
                      type="submit"
                      aria-label="Kirim Respons"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center bg-transparent border-0 text-white active:scale-90 transition-transform"
                      style={{ filter: 'drop-shadow(0 1px 4px rgba(0,0,0,0.9))' }}
                    >
                      <Send className="w-5 h-5 text-white" strokeWidth={2.3} />
                    </button>
                  )}
                </form>
              </div>
            </div>

            {/* SCROLLABLE RESPONS DRAWER */}
            {commentsDrawerOpen && (
              <div
                className="absolute inset-0 z-30 bg-black/65 flex items-end"
                onClick={() => setCommentsDrawerOpen(false)}
              >
                <div
                  className="jivlay-sheet-solid w-full max-h-[72vh] rounded-t-2xl border-t border-violet-300/40 flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/15">
                    <h3 className="jivlay-kabarku-viewer-text text-[20px] font-bold">
                      Respons ({activeComments.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCommentsDrawerOpen(false)}
                      aria-label="Tutup Respons"
                      className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-white"
                    >
                      <X className="w-6 h-6 text-white" />
                    </button>
                  </div>

                  <p className="jivlay-kabarku-viewer-text px-4 py-2 text-[16px] border-b border-white/10">
                    Tekan lama Respons untuk Edit, Hapus, atau Salin.
                  </p>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {activeComments.length === 0 ? (
                      <p className="jivlay-kabarku-viewer-text text-center text-[18px] py-6">
                        Belum ada Respons. Jadilah yang pertama!
                      </p>
                    ) : (
                      activeComments.map((comment) => (
                        <div
                          key={comment.id}
                          onTouchStart={() => startResponsLongPress(comment)}
                          onTouchEnd={cancelResponsLongPress}
                          onTouchMove={cancelResponsLongPress}
                          onTouchCancel={cancelResponsLongPress}
                          onMouseDown={() => startResponsLongPress(comment)}
                          onMouseUp={cancelResponsLongPress}
                          onMouseLeave={cancelResponsLongPress}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            cancelResponsLongPress();
                            setResponsActionTarget(comment);
                          }}
                          className="flex items-start gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10 active:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Avatar
                            user={makeAvatarUser(
                              comment.authorId,
                              comment.authorName,
                              comment.authorInitials,
                              comment.authorAvatarUrl,
                              currentUser
                            )}
                            size="sm"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="jivlay-kabarku-viewer-text text-[19px] font-bold truncate">
                                {comment.authorName}
                              </p>
                              <span className="jivlay-kabarku-viewer-text text-[15px] whitespace-nowrap shrink-0">
                                {formatFacebookTime(comment.createdAtMs, undefined, nowMs)}
                              </span>
                            </div>
                            <p className="jivlay-kabarku-viewer-text text-[18px] break-words mt-0.5">
                              {comment.text}
                              {comment.isEdited && (
                                <span className="jivlay-kabarku-viewer-text text-[15px] font-medium ml-1.5">
                                  (Diedit)
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* OWNER-ONLY SCROLLABLE "DAFTAR YANG MELIHAT" DRAWER */}
            {viewersDrawerOpen && isOwnerOfActive && (
              <div
                className="absolute inset-0 z-30 bg-black/65 flex items-end"
                onClick={() => setViewersDrawerOpen(false)}
              >
                <div
                  className="jivlay-sheet-solid w-full max-h-[75vh] rounded-t-2xl border-t border-violet-300/40 flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/15">
                    <h3 className="jivlay-kabarku-viewer-text text-[20px] font-bold">
                      {ownerViewCount} orang melihat
                    </h3>
                    <button
                      type="button"
                      onClick={() => setViewersDrawerOpen(false)}
                      aria-label="Tutup daftar yang melihat"
                      className="w-11 h-11 rounded-full bg-white/10 flex items-center justify-center text-white"
                    >
                      <X className="w-6 h-6 text-white" />
                    </button>
                  </div>

                  <p className="jivlay-kabarku-viewer-text px-4 py-2 text-[16px] border-b border-white/10">
                    Hanya Anda yang bisa melihat daftar ini. Hilang otomatis setelah 24 jam.
                  </p>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {mergedOwnerViewers.length === 0 ? (
                      <p className="jivlay-kabarku-viewer-text text-center text-[18px] py-8">
                        Belum ada yang melihat Kabar ini.
                      </p>
                    ) : (
                      mergedOwnerViewers.map((viewer) => {
                        const viewerCommentObj = latestCommentByAuthor.get(viewer.viewerId);
                        return (
                          <div
                            key={viewer.viewerId}
                            className="flex items-start gap-3 py-2.5 border-b border-white/15 last:border-b-0"
                          >
                            <Avatar
                              user={makeAvatarUser(
                                viewer.viewerId,
                                viewer.viewerName,
                                viewer.viewerInitials,
                                viewer.viewerAvatarUrl,
                                currentUser
                              )}
                              size="sm"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="jivlay-kabarku-viewer-text text-[19px] font-bold truncate">
                                  {viewer.viewerName}
                                </p>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {viewer.hasLiked && (
                                    <span
                                      title="Memberi Suka"
                                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/35 border border-rose-300/70 text-[14px] font-bold text-white"
                                    >
                                      <Heart className="w-3.5 h-3.5 text-rose-300 fill-rose-300" />
                                      Suka
                                    </span>
                                  )}
                                  {viewer.comments && viewer.comments.length > 0 && (
                                    <span
                                      title="Memberi Respons"
                                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-500/40 border border-violet-300/70 text-[14px] font-bold text-white"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5 text-white" />
                                      Respons
                                    </span>
                                  )}
                                </div>
                              </div>
                              <p className="jivlay-kabarku-viewer-text text-[16px]">
                                {formatFacebookTime(viewer.viewedAtMs, undefined, nowMs)}
                              </p>
                              {viewer.comments && viewer.comments.length > 0 && (
                                <div className="mt-1.5 space-y-1">
                                  {viewer.comments.map((cmt, idx) => (
                                    <p
                                      key={idx}
                                      onTouchStart={() => {
                                        if (viewerCommentObj) startResponsLongPress(viewerCommentObj);
                                      }}
                                      onTouchEnd={cancelResponsLongPress}
                                      onTouchMove={cancelResponsLongPress}
                                      onTouchCancel={cancelResponsLongPress}
                                      onContextMenu={(e) => {
                                        if (!viewerCommentObj) return;
                                        e.preventDefault();
                                        cancelResponsLongPress();
                                        setResponsActionTarget(viewerCommentObj);
                                      }}
                                      className="jivlay-kabarku-viewer-text text-[17px] pl-2.5 border-l-2 border-violet-300 break-words"
                                    >
                                      {cmt}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* LONG-PRESS ACTION SHEET FOR RESPONS: EDIT / HAPUS / SALIN */}
            {responsActionTarget && (
              <div
                className="absolute inset-0 z-40 bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4"
                onClick={() => setResponsActionTarget(null)}
              >
                <div
                  className="jivlay-sheet-solid w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl border border-violet-300/45 overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-4 py-3 border-b border-white/15">
                    <p className="jivlay-kabarku-viewer-text text-[18px] font-bold truncate">
                      {responsActionTarget.authorName}
                    </p>
                    <p className="jivlay-kabarku-viewer-text text-[17px] break-words line-clamp-2 mt-0.5">
                      {responsActionTarget.text}
                    </p>
                  </div>

                  <div className="p-2 space-y-1">
                    {responsActionTarget.authorId === myId && (
                      <button
                        type="button"
                        onClick={() => handleOpenEditRespons(responsActionTarget)}
                        className="w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3 text-white hover:bg-white/10 active:bg-white/15 transition-colors"
                      >
                        <Pencil className="w-5 h-5 text-white shrink-0" />
                        <span className="jivlay-kabarku-viewer-text text-[19px] font-bold">
                          Edit
                        </span>
                      </button>
                    )}

                    {(responsActionTarget.authorId === myId || isOwnerOfActive) && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = responsActionTarget;
                          setResponsActionTarget(null);
                          void handleDeleteComment(target);
                        }}
                        className="w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3 text-white hover:bg-white/10 active:bg-white/15 transition-colors"
                      >
                        <Trash2 className="w-5 h-5 text-rose-400 shrink-0" />
                        <span className="jivlay-kabarku-viewer-text text-[19px] font-bold">
                          Hapus
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyRespons(responsActionTarget)}
                      className="w-full min-h-[50px] px-4 rounded-xl flex items-center gap-3 text-white hover:bg-white/10 active:bg-white/15 transition-colors"
                    >
                      <Copy className="w-5 h-5 text-white shrink-0" />
                      <span className="jivlay-kabarku-viewer-text text-[19px] font-bold">
                        Salin
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setResponsActionTarget(null)}
                      className="w-full min-h-[48px] px-4 rounded-xl flex items-center justify-center border-t border-white/15 mt-1 text-white hover:bg-white/10"
                    >
                      <span className="jivlay-kabarku-viewer-text text-[18px] font-bold">
                        Batal
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* EDIT RESPONS MODAL */}
            {editingRespons && (
              <div
                className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
                onClick={() => {
                  setEditingRespons(null);
                  setEditResponsText('');
                }}
              >
                <form
                  onSubmit={handleSaveEditRespons}
                  onClick={(e) => e.stopPropagation()}
                  className="jivlay-sheet-solid w-full max-w-sm rounded-2xl border border-violet-300/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="jivlay-kabarku-viewer-text text-[20px] font-bold">
                      Edit Respons
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRespons(null);
                        setEditResponsText('');
                      }}
                      aria-label="Batal edit"
                      className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white"
                    >
                      <X className="w-5 h-5 text-white" />
                    </button>
                  </div>
                  <textarea
                    ref={editResponsInputRef}
                    value={editResponsText}
                    onChange={(e) => setEditResponsText(e.target.value)}
                    maxLength={600}
                    rows={3}
                    placeholder="Tulis Respons..."
                    className="jivlay-kabarku-respons-input w-full rounded-2xl px-4 py-3 focus:outline-none resize-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRespons(null);
                        setEditResponsText('');
                      }}
                      className="flex-1 min-h-[46px] rounded-xl bg-white/10 border border-white/25 text-white text-[18px] font-bold"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 min-h-[46px] rounded-xl bg-violet-600 text-white text-[18px] font-bold"
                    >
                      Simpan
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
