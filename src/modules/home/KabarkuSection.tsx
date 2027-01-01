import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Image as ImageIcon,
  MessageCircle,
  Plus,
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
  KABARKU_TTL_MS,
  addKabarkuCommentDoc,
  checkCurrentUserKabarkuLiked,
  cleanupExpiredOwnKabarkuDocs,
  createKabarkuDoc,
  deleteKabarkuCommentDoc,
  deleteKabarkuWithSubcollections,
  recordKabarkuView,
  subscribeActiveKabarku,
  subscribeKabarkuComments,
  subscribeKabarkuOwnerLikes,
  subscribeKabarkuOwnerViewers,
  toggleKabarkuLikeDoc,
} from '../../services/kabarkuService';
import {
  KabarkuComment,
  KabarkuItem,
  KabarkuType,
  KabarkuViewer,
  UserProfile,
} from '../../types/jivlay';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';
import { formatFacebookTime, useNowTick } from '../../utils/timeFormat';

const LOCAL_ITEMS_KEY = 'jivlay_kabarku_items_v1';
const LOCAL_VIEWED_KEY = 'jivlay_kabarku_viewed_v1';
const MAX_INLINE_VIDEO_BYTES = 480_000;

const KABARKU_BG_PRESETS = [
  { id: 'aurora', label: 'Ungu', style: 'linear-gradient(155deg, #2e1065 0%, #6d28d9 52%, #1d4ed8 100%)' },
  { id: 'sunset', label: 'Senja', style: 'linear-gradient(155deg, #7c2d12 0%, #be123c 55%, #581c87 100%)' },
  { id: 'ocean', label: 'Laut', style: 'linear-gradient(155deg, #0c4a6e 0%, #0369a1 50%, #0f766e 100%)' },
  { id: 'emerald', label: 'Zamrud', style: 'linear-gradient(155deg, #064e3b 0%, #047857 52%, #155e75 100%)' },
  { id: 'berry', label: 'Beri', style: 'linear-gradient(155deg, #4a044e 0%, #a21caf 52%, #be185d 100%)' },
  { id: 'midnight', label: 'Malam', style: 'linear-gradient(155deg, #020617 0%, #1e1b4b 55%, #312e81 100%)' },
] as const;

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
  const [submitting, setSubmitting] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  // Fullscreen viewer state
  const [viewerAuthorId, setViewerAuthorId] = useState<string | null>(null);
  const [viewerItemIndex, setViewerItemIndex] = useState(0);
  const [commentsDrawerOpen, setCommentsDrawerOpen] = useState(false);
  const [viewersDrawerOpen, setViewersDrawerOpen] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ parentId: string; replyToName: string } | null>(null);
  const [progressPaused, setProgressPaused] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const replyInputRef = useRef<HTMLInputElement | null>(null);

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

  // Session map for playable video URLs that exceed Firestore inline document limit
  const [sessionVideoUrls, setSessionVideoUrls] = useState<Record<string, string>>({});

  useHideBottomNav(composerOpen || Boolean(viewerAuthorId) || cameraOpen);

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

  // Merge active (< 24h) items: prefer Firestore when signed in, plus any local-only items
  const activeItems = useMemo(() => {
    const map = new Map<string, KabarkuItem>();
    for (const item of localItems) {
      if (item.expiresAtMs > nowMs) {
        map.set(item.id, item);
      }
    }
    for (const item of remoteItems) {
      if (item.expiresAtMs > nowMs) {
        const localVideo = sessionVideoUrls[item.id];
        map.set(item.id, {
          ...item,
          mediaUrl: item.mediaUrl || localVideo,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
  }, [localItems, remoteItems, nowMs, sessionVideoUrls]);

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
    setReplyTarget(null);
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
  }, [activeGroup, activeGroupIndex, authorGroups, viewerItemIndex]);

  const goPrev = useCallback(() => {
    if (!activeGroup) return;
    setReplyTarget(null);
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

  // Auto-progress bar for text & photo kabars (6 seconds each)
  const shouldPauseTimer =
    !activeItem ||
    activeItem.type === 'video' ||
    progressPaused ||
    commentsDrawerOpen ||
    viewersDrawerOpen ||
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
    setComposerText('');
    setComposerType('text');
    setComposerBg(KABARKU_BG_PRESETS[0].id);
    setComposerMediaUrl(undefined);
    setComposerLocalVideoFallback(undefined);
  };

  const handleOpenComposer = () => {
    resetComposer();
    setComposerOpen(true);
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Pilih file foto yang valid.');
      return;
    }
    try {
      const compressed = await compressImageFileToDataUrl(file, 720, 0.62);
      setComposerMediaUrl(compressed);
      setComposerLocalVideoFallback(undefined);
      setComposerType('photo');
    } catch {
      showToast('Gagal memproses foto Kabarku.');
    }
  };

  const handlePickVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      showToast('Pilih file video yang valid.');
      return;
    }
    const blobUrl = URL.createObjectURL(file);
    setComposerLocalVideoFallback(blobUrl);
    setComposerType('video');

    if (file.size <= MAX_INLINE_VIDEO_BYTES) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setComposerMediaUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setComposerMediaUrl(undefined);
      showToast('Video besar akan diputar langsung pada sesi ini.');
    }
  };

  const handleCameraCapture = (result: DeviceCameraResult) => {
    setCameraOpen(false);
    setComposerOpen(true);
    if (result.kind === 'photo') {
      setComposerMediaUrl(result.url);
      setComposerLocalVideoFallback(undefined);
      setComposerType('photo');
      return;
    }
    setComposerLocalVideoFallback(result.url);
    setComposerMediaUrl(
      result.url.startsWith('data:video/') && result.url.length <= 680_000
        ? result.url
        : undefined
    );
    setComposerType('video');
  };

  const handlePublishKabarku = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanText = composerText.trim();
    if (composerType === 'text' && !cleanText) {
      showToast('Tulis kabarmu terlebih dahulu.');
      return;
    }
    if (composerType === 'photo' && !composerMediaUrl) {
      showToast('Pilih atau ambil foto terlebih dahulu.');
      return;
    }
    if (composerType === 'video' && !composerMediaUrl && !composerLocalVideoFallback) {
      showToast('Pilih atau rekam video terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    const now = Date.now();
    const id = `kabar-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const expiresAtMs = now + KABARKU_TTL_MS;
    const playableVideoUrl =
      composerType === 'video' ? composerMediaUrl || composerLocalVideoFallback : undefined;

    if (composerType === 'video' && playableVideoUrl) {
      setSessionVideoUrls((prev) => ({ ...prev, [id]: playableVideoUrl }));
    }

    const newItem: KabarkuItem = {
      id,
      authorId: myId,
      authorName: currentUser.name,
      authorInitials: currentUser.initials,
      authorAvatarUrl: currentUser.avatarUrl,
      type: composerType,
      text: cleanText,
      mediaUrl: composerType === 'photo' ? composerMediaUrl : playableVideoUrl,
      textBg: composerType === 'text' ? composerBg : undefined,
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
      showToast('Kabarku dibagikan (aktif 24 jam).');
    } catch {
      // Fallback to local 24h storage so user never loses their kabar
      setLocalItems((prev) => {
        const next = [...prev, newItem];
        writeLocalItems(next);
        return next;
      });
      resetComposer();
      setComposerOpen(false);
      showToast('Kabarku tersimpan di perangkat ini (aktif 24 jam).');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteActiveKabarku = async () => {
    if (!activeItem || !isOwnerOfActive) return;
    const targetId = activeItem.id;
    try {
      if (isActiveRemote) {
        await deleteKabarkuWithSubcollections(targetId);
      }
      setLocalItems((prev) => {
        const next = prev.filter((item) => item.id !== targetId);
        writeLocalItems(next);
        return next;
      });
      setViewersDrawerOpen(false);
      setCommentsDrawerOpen(false);
      showToast('Kabarku dihapus.');
    } catch {
      showToast('Gagal menghapus Kabarku.');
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
      parentId: replyTarget?.parentId,
      replyToName: replyTarget?.replyToName,
      text: clean,
      createdAtMs: Date.now(),
    };

    setReplyText('');
    setReplyTarget(null);

    if (isActiveRemote) {
      try {
        await addKabarkuCommentDoc({
          kabarId: activeItem.id,
          commentId,
          authorName: currentUser.name,
          authorInitials: currentUser.initials,
          authorAvatarUrl: currentUser.avatarUrl,
          parentId: newComment.parentId,
          replyToName: newComment.replyToName,
          text: clean,
        });
        showToast('Komentar terkirim.');
      } catch {
        showToast('Gagal mengirim komentar.');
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
    showToast('Komentar terkirim.');
  };

  const handleDeleteComment = async (comment: KabarkuComment) => {
    if (!activeItem) return;
    if (isActiveRemote) {
      try {
        await deleteKabarkuCommentDoc(activeItem.id, comment.id);
      } catch {
        showToast('Gagal menghapus komentar.');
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
  };

  const openGroup = (authorId: string) => {
    const group = authorGroups.find((g) => g.authorId === authorId);
    if (!group) return;
    // Start at the first unviewed kabar in that friend's stack (or index 0 if all viewed)
    const firstUnviewedIdx = group.isOwn
      ? 0
      : group.items.findIndex((item) => !viewedIds.has(item.id));
    setViewerAuthorId(authorId);
    setViewerItemIndex(firstUnviewedIdx >= 0 ? firstUnviewedIdx : 0);
    setCommentsDrawerOpen(false);
    setViewersDrawerOpen(false);
    setReplyTarget(null);
    setReplyText('');
    setProgressPct(0);
  };

  const closeViewer = () => {
    setViewerAuthorId(null);
    setViewerItemIndex(0);
    setCommentsDrawerOpen(false);
    setViewersDrawerOpen(false);
    setReplyTarget(null);
    setReplyText('');
    setProgressPct(0);
  };

  const activeComments = isActiveRemote ? activeRemoteComments : activeItem?.comments ?? [];
  const activeLiked = isActiveRemote ? activeIsLikedRemote : Boolean(activeItem?.isLiked);
  const topComments = useMemo(
    () => activeComments.filter((c) => !c.parentId),
    [activeComments]
  );
  const repliesByParent = useMemo(() => {
    const map: Record<string, KabarkuComment[]> = {};
    for (const c of activeComments) {
      if (!c.parentId) continue;
      if (!map[c.parentId]) map[c.parentId] = [];
      map[c.parentId].push(c);
    }
    return map;
  }, [activeComments]);

  return (
    <>
      {/* Single horizontal row directly above "Apa kabarmu hari ini?" — NO section title */}
      <section
        aria-label="Kabarku"
        className="w-full max-w-full pt-2 pb-1 px-3 sm:px-4 overflow-x-auto no-scrollbar"
      >
        <div className="flex items-start gap-2 min-[400px]:gap-2.5 w-max">
          {/* Far-left "+ Kabarku" button */}
          <button
            type="button"
            onClick={handleOpenComposer}
            aria-label="Buat Kabarku baru"
            className="flex flex-col items-center gap-1 w-[68px] shrink-0 active:scale-95 transition-transform"
          >
            <span className="jivlay-kabarku-add-circle flex items-center justify-center w-[50px] h-[50px] min-[400px]:w-[54px] min-[400px]:h-[54px] rounded-full">
              <Plus className="w-6 h-6" strokeWidth={2.6} />
            </span>
            <span className="jivlay-kabarku-label">Kabarku</span>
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
                aria-label={`Lihat Kabarku ${group.isOwn ? 'saya' : group.authorName}`}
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

      {/* Hidden file pickers for Kabarku Photo & Video */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePickPhoto}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handlePickVideo}
      />

      {/* CREATE KABARKU MODAL */}
      {composerOpen &&
        createPortal(
          <div className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
            <div className="jivlay-sheet-solid w-full sm:max-w-md max-h-[92vh] rounded-t-2xl sm:rounded-2xl border border-violet-300/40 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/15">
                <h2 className="text-[20px] font-bold text-white">Buat Kabarku</h2>
                <button
                  type="button"
                  onClick={() => {
                    resetComposer();
                    setComposerOpen(false);
                  }}
                  aria-label="Tutup"
                  className="w-11 h-11 rounded-full flex items-center justify-center bg-white/10 text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handlePublishKabarku} className="flex flex-col flex-1 overflow-y-auto p-4 space-y-4">
                {/* Mode selector: Tulisan / Foto / Video */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setComposerType('text');
                      setComposerMediaUrl(undefined);
                      setComposerLocalVideoFallback(undefined);
                    }}
                    className={`min-h-[44px] rounded-xl border flex items-center justify-center gap-1.5 text-[16px] font-bold ${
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
                    onClick={() => photoInputRef.current?.click()}
                    className={`min-h-[44px] rounded-xl border flex items-center justify-center gap-1.5 text-[16px] font-bold ${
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
                    onClick={() => videoInputRef.current?.click()}
                    className={`min-h-[44px] rounded-xl border flex items-center justify-center gap-1.5 text-[16px] font-bold ${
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
                      className="w-full min-h-[200px] rounded-2xl p-5 flex items-center justify-center border border-white/20"
                      style={{ background: getBgStyle(composerBg) }}
                    >
                      <textarea
                        value={composerText}
                        onChange={(e) => setComposerText(e.target.value)}
                        maxLength={500}
                        rows={4}
                        placeholder="Tulis kabarmu..."
                        className="jivlay-raw-textarea w-full bg-transparent text-center text-[22px] font-bold text-white placeholder:text-white/80 focus:outline-none resize-none"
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
                    {composerMediaUrl ? (
                      <div className="rounded-2xl overflow-hidden border border-white/20 bg-black">
                        <img
                          src={composerMediaUrl}
                          alt="Pratinjau foto Kabarku"
                          className="w-full max-h-[260px] object-contain"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="jivlay-form-surface w-full min-h-[160px] rounded-2xl border border-dashed border-violet-300/60 flex flex-col items-center justify-center gap-2 text-white"
                      >
                        <ImageIcon className="w-8 h-8" />
                        <span className="text-[18px] font-semibold">Pilih Foto dari Galeri</span>
                      </button>
                    )}
                    <input
                      type="text"
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      maxLength={300}
                      placeholder="Tambahkan keterangan (opsional)..."
                      className="w-full min-h-[46px] px-4 rounded-xl border border-violet-300/50"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {composerMediaUrl || composerLocalVideoFallback ? (
                      <div className="rounded-2xl overflow-hidden border border-white/20 bg-black">
                        <video
                          src={composerMediaUrl || composerLocalVideoFallback}
                          controls
                          playsInline
                          className="w-full max-h-[260px] object-contain"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="jivlay-form-surface w-full min-h-[160px] rounded-2xl border border-dashed border-violet-300/60 flex flex-col items-center justify-center gap-2 text-white"
                      >
                        <Video className="w-8 h-8" />
                        <span className="text-[18px] font-semibold">Pilih Video Pendek</span>
                      </button>
                    )}
                    <input
                      type="text"
                      value={composerText}
                      onChange={(e) => setComposerText(e.target.value)}
                      maxLength={300}
                      placeholder="Tambahkan keterangan (opsional)..."
                      className="w-full min-h-[46px] px-4 rounded-xl border border-violet-300/50"
                    />
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setComposerOpen(false);
                      setCameraOpen(true);
                    }}
                    className="min-h-[48px] px-4 rounded-xl border border-white/30 bg-white/10 text-white text-[16px] font-bold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Camera className="w-5 h-5" />
                    <span>Kamera</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 min-h-[48px] rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-[18px] font-bold"
                  >
                    {submitting ? 'Mengirim...' : 'Kirim Kabarku'}
                  </button>
                </div>
                <p className="text-center text-[15px] text-white">
                  Otomatis hilang setelah 24 jam.
                </p>
              </form>
            </div>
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

      {/* FULLSCREEN KABARKU VIEWER */}
      {activeItem &&
        activeGroup &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-[#060414] flex flex-col jivlay-keep-light-text select-none"
            style={{
              paddingTop: 'var(--safe-top, 0px)',
              paddingBottom: 'var(--safe-bottom, 0px)',
            }}
          >
            {/* Progress segments */}
            <div className="flex items-center gap-1 px-3 pt-2 pb-1 z-20">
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
                    className="h-[3px] flex-1 rounded-full bg-white/30 overflow-hidden"
                  >
                    <div
                      className="h-full bg-white transition-[width] duration-75 ease-linear"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 z-20">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Avatar
                  user={makeAvatarUser(
                    activeGroup.authorId,
                    activeGroup.authorName,
                    activeGroup.authorInitials,
                    activeGroup.authorAvatarUrl,
                    currentUser
                  )}
                  size="sm"
                />
                <div className="min-w-0 flex flex-col leading-tight">
                  <p className="text-[20px] font-bold text-white truncate">
                    {activeGroup.isOwn ? 'Kabarku' : activeGroup.authorName}
                  </p>
                  <p className="text-[16px] text-white whitespace-nowrap">
                    {formatFacebookTime(activeItem.createdAtMs, undefined, nowMs)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isOwnerOfActive && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteActiveKabarku()}
                    aria-label="Hapus Kabarku"
                    className="w-11 h-11 rounded-full bg-black/45 border border-white/30 flex items-center justify-center text-white"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeViewer}
                  aria-label="Tutup Kabarku"
                  className="w-11 h-11 rounded-full bg-black/45 border border-white/30 flex items-center justify-center text-white"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Main Media Stage */}
            <div
              className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden"
              onPointerDown={() => setProgressPaused(true)}
              onPointerUp={() => setProgressPaused(false)}
              onPointerCancel={() => setProgressPaused(false)}
            >
              {activeItem.type === 'text' && (
                <div
                  className="w-full h-full flex items-center justify-center px-6 py-8"
                  style={{ background: getBgStyle(activeItem.textBg) }}
                >
                  <p className="text-[24px] font-bold text-white text-center whitespace-pre-line break-words leading-snug max-w-lg">
                    {activeItem.text}
                  </p>
                </div>
              )}

              {activeItem.type === 'photo' && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-black">
                  {activeItem.mediaUrl && (
                    <img
                      src={activeItem.mediaUrl}
                      alt={activeItem.text || 'Foto Kabarku'}
                      className="w-full h-full object-contain"
                    />
                  )}
                  {activeItem.text && (
                    <div className="absolute bottom-3 left-3 right-3 px-4 py-2.5 rounded-xl bg-black/65">
                      <p className="text-[18px] text-white text-center whitespace-pre-line break-words">
                        {activeItem.text}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeItem.type === 'video' && (
                <div className="w-full h-full flex flex-col items-center justify-center bg-black">
                  {activeItem.mediaUrl ? (
                    <video
                      src={activeItem.mediaUrl}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <p className="text-[18px] text-white px-6 text-center">
                      Video tidak tersedia di perangkat ini.
                    </p>
                  )}
                  {activeItem.text && (
                    <div className="absolute bottom-14 left-3 right-3 px-4 py-2 rounded-xl bg-black/65 pointer-events-none">
                      <p className="text-[18px] text-white text-center whitespace-pre-line break-words">
                        {activeItem.text}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Tap zones for previous / next (text & photo only so video controls work) */}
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

              {/* Subtle side arrows for desktop/video navigation */}
              {(viewerItemIndex > 0 || activeGroupIndex > 0) && (
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Kabar sebelumnya"
                  className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 border border-white/30 items-center justify-center text-white"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}
              {(viewerItemIndex + 1 < activeGroup.items.length ||
                activeGroupIndex + 1 < authorGroups.length) && (
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Kabar berikutnya"
                  className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 border border-white/30 items-center justify-center text-white"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            {/* Bottom Controls: Suka, Komentar, Owner-only Eye, and Quick Balas Input */}
            <div className="px-3 pt-2.5 pb-3 bg-[#09061a] border-t border-white/15 space-y-2 z-20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike()}
                    className="min-h-[42px] px-3.5 rounded-full border border-white/30 bg-white/10 flex items-center gap-1.5 text-white"
                  >
                    <Heart
                      className={`w-5 h-5 ${
                        activeLiked ? 'text-rose-400 fill-rose-400' : 'text-white'
                      }`}
                    />
                    <span className="text-[16px] font-bold">
                      Suka {activeItem.likesCount > 0 ? activeItem.likesCount : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setViewersDrawerOpen(false);
                      setCommentsDrawerOpen(true);
                    }}
                    className="min-h-[42px] px-3.5 rounded-full border border-white/30 bg-white/10 flex items-center gap-1.5 text-white"
                  >
                    <MessageCircle className="w-5 h-5 text-white" />
                    <span className="text-[16px] font-bold">
                      Komentar {activeComments.length > 0 ? activeComments.length : ''}
                    </span>
                  </button>
                </div>

                {/* Owner-only Eye icon + count */}
                {isOwnerOfActive && (
                  <button
                    type="button"
                    onClick={() => {
                      setCommentsDrawerOpen(false);
                      setViewersDrawerOpen(true);
                    }}
                    aria-label={`Lihat siapa saja yang melihat (${ownerViewCount})`}
                    className="min-h-[42px] px-3.5 rounded-full border border-violet-300/60 bg-violet-600/40 flex items-center gap-1.5 text-white"
                  >
                    <Eye className="w-5 h-5 text-white" />
                    <span className="text-[16px] font-bold">{ownerViewCount}</span>
                  </button>
                )}
              </div>

              {replyTarget && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-violet-900/50 border border-violet-300/40">
                  <span className="text-[15px] text-white">
                    Membalas <strong>{replyTarget.replyToName}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    aria-label="Batal membalas"
                    className="text-white p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSendComment} className="flex items-center gap-2">
                <input
                  ref={replyInputRef}
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  maxLength={600}
                  placeholder={
                    replyTarget
                      ? `Balas ${replyTarget.replyToName}...`
                      : 'Tulis komentar atau balasan...'
                  }
                  className="flex-1 min-h-[46px] px-4 rounded-full border border-white/35"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  aria-label="Kirim komentar"
                  className="w-[46px] h-[46px] rounded-full bg-violet-600 disabled:opacity-45 flex items-center justify-center text-white shrink-0"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </div>

            {/* COMMENTS & REPLIES DRAWER */}
            {commentsDrawerOpen && (
              <div className="absolute inset-0 z-30 bg-black/65 flex items-end">
                <div className="jivlay-sheet-solid w-full max-h-[70vh] rounded-t-2xl border-t border-violet-300/40 flex flex-col">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/15">
                    <h3 className="text-[20px] font-bold text-white">
                      Komentar ({activeComments.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCommentsDrawerOpen(false)}
                      aria-label="Tutup komentar"
                      className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {topComments.length === 0 ? (
                      <p className="text-center text-[17px] text-white py-6">
                        Belum ada komentar. Jadilah yang pertama!
                      </p>
                    ) : (
                      topComments.map((comment) => {
                        const replies = repliesByParent[comment.id] ?? [];
                        const canDelete =
                          comment.authorId === myId || isOwnerOfActive;
                        return (
                          <div key={comment.id} className="space-y-2">
                            <div className="flex items-start gap-2.5">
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
                                  <p className="text-[18px] font-bold text-white truncate">
                                    {comment.authorName}
                                  </p>
                                  <span className="text-[14px] text-white whitespace-nowrap shrink-0">
                                    {formatFacebookTime(comment.createdAtMs, undefined, nowMs)}
                                  </span>
                                </div>
                                <p className="text-[17px] text-white break-words">
                                  {comment.text}
                                </p>
                                <div className="flex items-center gap-4 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyTarget({
                                        parentId: comment.id,
                                        replyToName: comment.authorName,
                                      });
                                      setCommentsDrawerOpen(false);
                                      window.setTimeout(() => replyInputRef.current?.focus(), 60);
                                    }}
                                    className="text-[15px] font-bold text-violet-200"
                                  >
                                    Balas
                                  </button>
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteComment(comment)}
                                      className="text-[15px] font-bold text-rose-300"
                                    >
                                      Hapus
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            {replies.length > 0 && (
                              <div className="pl-10 space-y-2">
                                {replies.map((rep) => {
                                  const canDeleteRep =
                                    rep.authorId === myId || isOwnerOfActive;
                                  return (
                                    <div key={rep.id} className="flex items-start gap-2">
                                      <Avatar
                                        user={makeAvatarUser(
                                          rep.authorId,
                                          rep.authorName,
                                          rep.authorInitials,
                                          rep.authorAvatarUrl,
                                          currentUser
                                        )}
                                        size="xs"
                                      />
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-baseline justify-between gap-2">
                                          <p className="text-[17px] font-bold text-white truncate">
                                            {rep.authorName}
                                          </p>
                                          <span className="text-[14px] text-white whitespace-nowrap shrink-0">
                                            {formatFacebookTime(rep.createdAtMs, undefined, nowMs)}
                                          </span>
                                        </div>
                                        <p className="text-[16px] text-white break-words">
                                          {rep.replyToName && (
                                            <span className="font-bold text-violet-200 mr-1">
                                              @{rep.replyToName}
                                            </span>
                                          )}
                                          {rep.text}
                                        </p>
                                        {canDeleteRep && (
                                          <button
                                            type="button"
                                            onClick={() => void handleDeleteComment(rep)}
                                            className="text-[14px] font-bold text-rose-300 pt-0.5"
                                          >
                                            Hapus
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* OWNER-ONLY VIEWERS LIST DRAWER */}
            {viewersDrawerOpen && isOwnerOfActive && (
              <div className="absolute inset-0 z-30 bg-black/65 flex items-end">
                <div className="jivlay-sheet-solid w-full max-h-[70vh] rounded-t-2xl border-t border-violet-300/40 flex flex-col">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/15">
                    <div className="flex items-center gap-2">
                      <Eye className="w-5 h-5 text-white" />
                      <h3 className="text-[20px] font-bold text-white">
                        Dilihat oleh ({mergedOwnerViewers.length})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewersDrawerOpen(false)}
                      aria-label="Tutup daftar penonton"
                      className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <p className="px-4 py-2 text-[15px] text-white border-b border-white/10">
                    Hanya Anda yang bisa melihat daftar ini. Hilang otomatis setelah 24 jam.
                  </p>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {mergedOwnerViewers.length === 0 ? (
                      <p className="text-center text-[17px] text-white py-6">
                        Belum ada yang melihat Kabarku ini.
                      </p>
                    ) : (
                      mergedOwnerViewers.map((viewer) => (
                        <div
                          key={viewer.viewerId}
                          className="flex items-start gap-3 py-2 border-b border-white/10 last:border-b-0"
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
                              <p className="text-[19px] font-bold text-white truncate">
                                {viewer.viewerName}
                              </p>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {viewer.hasLiked && (
                                  <span
                                    title="Menyukai Kabarku"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/30 border border-rose-300/60 text-[13px] font-bold text-white"
                                  >
                                    <Heart className="w-3.5 h-3.5 text-rose-300 fill-rose-300" />
                                    Suka
                                  </span>
                                )}
                                {viewer.comments && viewer.comments.length > 0 && (
                                  <span
                                    title="Berkomentar di Kabarku"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/35 border border-violet-300/60 text-[13px] font-bold text-white"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5 text-violet-200" />
                                    Komentar
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-[15px] text-white">
                              {formatFacebookTime(viewer.viewedAtMs, undefined, nowMs)}
                            </p>
                            {viewer.comments && viewer.comments.length > 0 && (
                              <div className="mt-1 space-y-1">
                                {viewer.comments.map((cmt, idx) => (
                                  <p
                                    key={idx}
                                    className="text-[16px] text-white pl-2.5 border-l-2 border-violet-300/70 break-words"
                                  >
                                    {cmt}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
