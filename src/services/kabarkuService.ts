import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  KabarkuComment,
  KabarkuItem,
  KabarkuType,
  KabarkuViewer,
} from '../types/jivlay';
import { isValidAvatarUrl } from '../utils/imageCompress';

export const KABARKU_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_MEDIA_DATA_URL_LEN = 680_000;

function tsToMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null) {
    const maybe = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') {
      const ms = maybe.toMillis();
      if (Number.isFinite(ms)) return ms;
    }
    if (typeof maybe.seconds === 'number' && Number.isFinite(maybe.seconds)) {
      return maybe.seconds * 1000;
    }
  }
  return Date.now();
}

function sanitizeAvatar(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  return isValidAvatarUrl(trimmed) ? trimmed : undefined;
}

function sanitizeMediaUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 2000);
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:video/')) {
    return trimmed.length <= MAX_MEDIA_DATA_URL_LEN ? trimmed : undefined;
  }
  return undefined;
}

export function subscribeActiveKabarku(
  onUpdate: (items: KabarkuItem[]) => void
): () => void {
  if (!db || !auth?.currentUser) return () => {};
  const q = query(
    collection(db, 'kabarku'),
    where('expiresAtMs', '>', Date.now()),
    orderBy('expiresAtMs', 'desc'),
    limit(120)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const items: KabarkuItem[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const expiresAtMs = typeof d.expiresAtMs === 'number' ? d.expiresAtMs : 0;
        if (expiresAtMs <= now) return;
        const typeRaw = d.type;
        const type: KabarkuType =
          typeRaw === 'photo' || typeRaw === 'video' ? typeRaw : 'text';
        items.push({
          id: docSnap.id,
          authorId: typeof d.authorId === 'string' ? d.authorId : '',
          authorName: typeof d.authorName === 'string' ? d.authorName : 'Pengguna JIVLAY',
          authorInitials: typeof d.authorInitials === 'string' ? d.authorInitials : 'JV',
          authorAvatarUrl:
            typeof d.authorAvatarUrl === 'string' && d.authorAvatarUrl
              ? d.authorAvatarUrl
              : undefined,
          type,
          text: typeof d.text === 'string' ? d.text : '',
          mediaUrl:
            typeof d.mediaUrl === 'string' && d.mediaUrl ? d.mediaUrl : undefined,
          textBg: typeof d.textBg === 'string' && d.textBg ? d.textBg : undefined,
          likesCount: typeof d.likesCount === 'number' ? Math.max(0, Math.floor(d.likesCount)) : 0,
          commentsCount:
            typeof d.commentsCount === 'number' ? Math.max(0, Math.floor(d.commentsCount)) : 0,
          viewsCount: typeof d.viewsCount === 'number' ? Math.max(0, Math.floor(d.viewsCount)) : 0,
          createdAtMs: tsToMs(d.createdAt),
          expiresAtMs,
        });
      });
      items.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onUpdate(items);
    },
    () => {
      onUpdate([]);
    }
  );
}

export async function createKabarkuDoc(payload: {
  id: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  type: KabarkuType;
  text: string;
  mediaUrl?: string;
  textBg?: string;
  expiresAtMs: number;
}): Promise<boolean> {
  if (!db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const avatar = sanitizeAvatar(payload.authorAvatarUrl);
  const media = sanitizeMediaUrl(payload.mediaUrl);
  const docData: Record<string, unknown> = {
    authorId: uid,
    authorName: (payload.authorName || 'Pengguna JIVLAY').slice(0, 80),
    authorInitials: (payload.authorInitials || 'JV').slice(0, 4),
    type: payload.type,
    text: payload.text.slice(0, 1000),
    likesCount: 0,
    commentsCount: 0,
    viewsCount: 0,
    expiresAtMs: payload.expiresAtMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (avatar) docData.authorAvatarUrl = avatar;
  if (media) docData.mediaUrl = media;
  if (payload.textBg) docData.textBg = payload.textBg.slice(0, 64);

  await setDoc(doc(db, 'kabarku', payload.id), docData);
  return true;
}

export async function deleteKabarkuWithSubcollections(kabarId: string): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const database = db;
  const subcollections = ['views', 'likes', 'comments'] as const;
  for (const sub of subcollections) {
    try {
      const snap = await getDocs(collection(database, 'kabarku', kabarId, sub));
      if (!snap.empty) {
        const batch = writeBatch(database);
        snap.forEach((docSnap) => {
          batch.delete(docSnap.ref);
        });
        await batch.commit();
      }
    } catch {
      // Best-effort cleanup of subcollection docs
    }
  }
  await deleteDoc(doc(database, 'kabarku', kabarId));
}

export async function cleanupExpiredOwnKabarkuDocs(ownerUid: string): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== ownerUid) return;
  try {
    const q = query(
      collection(db, 'kabarku'),
      where('authorId', '==', ownerUid),
      where('expiresAtMs', '<=', Date.now()),
      limit(20)
    );
    const snap = await getDocs(q);
    for (const docSnap of snap.docs) {
      await deleteKabarkuWithSubcollections(docSnap.id).catch(() => undefined);
    }
  } catch {
    // Non-blocking expiry cleanup
  }
}

export async function recordKabarkuView(payload: {
  kabarId: string;
  authorId: string;
  viewerId: string;
  viewerName: string;
  viewerInitials: string;
  viewerAvatarUrl?: string;
}): Promise<boolean> {
  if (!db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  if (payload.authorId === uid) return false;

  const viewRef = doc(db, 'kabarku', payload.kabarId, 'views', uid);
  const existing = await getDoc(viewRef);
  const avatar = sanitizeAvatar(payload.viewerAvatarUrl);
  const viewData: Record<string, unknown> = {
    viewerId: uid,
    viewerName: (payload.viewerName || 'Pengguna JIVLAY').slice(0, 80),
    viewerInitials: (payload.viewerInitials || 'JV').slice(0, 4),
    viewedAt: serverTimestamp(),
  };
  if (avatar) viewData.viewerAvatarUrl = avatar;

  await setDoc(viewRef, viewData);
  if (!existing.exists()) {
    await updateDoc(doc(db, 'kabarku', payload.kabarId), {
      viewsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
    return true;
  }
  return false;
}

export async function checkCurrentUserKabarkuLiked(kabarId: string): Promise<boolean> {
  if (!db || !auth?.currentUser) return false;
  try {
    const snap = await getDoc(
      doc(db, 'kabarku', kabarId, 'likes', auth.currentUser.uid)
    );
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleKabarkuLikeDoc(payload: {
  kabarId: string;
  userName: string;
  userInitials: string;
  userAvatarUrl?: string;
}): Promise<boolean> {
  if (!db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const likeRef = doc(db, 'kabarku', payload.kabarId, 'likes', uid);
  const kabarRef = doc(db, 'kabarku', payload.kabarId);
  const existing = await getDoc(likeRef);

  if (existing.exists()) {
    await deleteDoc(likeRef);
    await updateDoc(kabarRef, {
      likesCount: increment(-1),
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
    return false;
  }

  const avatar = sanitizeAvatar(payload.userAvatarUrl);
  const likeData: Record<string, unknown> = {
    userId: uid,
    userName: (payload.userName || 'Pengguna JIVLAY').slice(0, 80),
    userInitials: (payload.userInitials || 'JV').slice(0, 4),
    createdAt: serverTimestamp(),
  };
  if (avatar) likeData.userAvatarUrl = avatar;

  await setDoc(likeRef, likeData);
  await updateDoc(kabarRef, {
    likesCount: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);
  return true;
}

export function subscribeKabarkuComments(
  kabarId: string,
  onUpdate: (comments: KabarkuComment[]) => void
): () => void {
  if (!db || !auth?.currentUser || !kabarId) return () => {};
  const q = query(
    collection(db, 'kabarku', kabarId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: KabarkuComment[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          id: docSnap.id,
          authorId: typeof d.authorId === 'string' ? d.authorId : '',
          authorName: typeof d.authorName === 'string' ? d.authorName : 'Pengguna JIVLAY',
          authorInitials: typeof d.authorInitials === 'string' ? d.authorInitials : 'JV',
          authorAvatarUrl:
            typeof d.authorAvatarUrl === 'string' && d.authorAvatarUrl
              ? d.authorAvatarUrl
              : undefined,
          parentId: typeof d.parentId === 'string' && d.parentId ? d.parentId : undefined,
          replyToName:
            typeof d.replyToName === 'string' && d.replyToName ? d.replyToName : undefined,
          text: typeof d.text === 'string' ? d.text : '',
          isEdited: Boolean(d.isEdited),
          createdAtMs: tsToMs(d.createdAt),
        });
      });
      onUpdate(list);
    },
    () => {
      onUpdate([]);
    }
  );
}

export async function addKabarkuCommentDoc(payload: {
  kabarId: string;
  commentId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  parentId?: string;
  replyToName?: string;
  text: string;
}): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const uid = auth.currentUser.uid;
  const cleanText = payload.text.trim().slice(0, 600);
  if (!cleanText) return;

  const avatar = sanitizeAvatar(payload.authorAvatarUrl);
  const data: Record<string, unknown> = {
    authorId: uid,
    authorName: (payload.authorName || 'Pengguna JIVLAY').slice(0, 80),
    authorInitials: (payload.authorInitials || 'JV').slice(0, 4),
    text: cleanText,
    createdAt: serverTimestamp(),
  };
  if (avatar) data.authorAvatarUrl = avatar;
  if (payload.parentId) data.parentId = payload.parentId.slice(0, 128);
  if (payload.replyToName) data.replyToName = payload.replyToName.slice(0, 80);

  await setDoc(doc(db, 'kabarku', payload.kabarId, 'comments', payload.commentId), data);
  await updateDoc(doc(db, 'kabarku', payload.kabarId), {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);
}

export async function updateKabarkuCommentDoc(
  kabarId: string,
  commentId: string,
  newText: string
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const cleanText = newText.trim().slice(0, 600);
  if (!cleanText) return;
  await updateDoc(doc(db, 'kabarku', kabarId, 'comments', commentId), {
    text: cleanText,
    isEdited: true,
  });
}

export async function deleteKabarkuCommentDoc(
  kabarId: string,
  commentId: string
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  await deleteDoc(doc(db, 'kabarku', kabarId, 'comments', commentId));
  await updateDoc(doc(db, 'kabarku', kabarId), {
    commentsCount: increment(-1),
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);
}

export function subscribeKabarkuOwnerViewers(
  kabarId: string,
  onUpdate: (viewers: KabarkuViewer[]) => void
): () => void {
  if (!db || !auth?.currentUser || !kabarId) return () => {};
  const q = query(
    collection(db, 'kabarku', kabarId, 'views'),
    orderBy('viewedAt', 'desc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: KabarkuViewer[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          viewerId: typeof d.viewerId === 'string' ? d.viewerId : docSnap.id,
          viewerName: typeof d.viewerName === 'string' ? d.viewerName : 'Pengguna JIVLAY',
          viewerInitials: typeof d.viewerInitials === 'string' ? d.viewerInitials : 'JV',
          viewerAvatarUrl:
            typeof d.viewerAvatarUrl === 'string' && d.viewerAvatarUrl
              ? d.viewerAvatarUrl
              : undefined,
          viewedAtMs: tsToMs(d.viewedAt),
        });
      });
      onUpdate(list);
    },
    () => {
      onUpdate([]);
    }
  );
}

export function subscribeKabarkuOwnerLikes(
  kabarId: string,
  onUpdate: (
    likes: Array<{
      userId: string;
      userName: string;
      userInitials: string;
      userAvatarUrl?: string;
      createdAtMs: number;
    }>
  ) => void
): () => void {
  if (!db || !auth?.currentUser || !kabarId) return () => {};
  const q = query(
    collection(db, 'kabarku', kabarId, 'likes'),
    orderBy('createdAt', 'desc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Array<{
        userId: string;
        userName: string;
        userInitials: string;
        userAvatarUrl?: string;
        createdAtMs: number;
      }> = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          userId: typeof d.userId === 'string' ? d.userId : docSnap.id,
          userName: typeof d.userName === 'string' ? d.userName : 'Pengguna JIVLAY',
          userInitials: typeof d.userInitials === 'string' ? d.userInitials : 'JV',
          userAvatarUrl:
            typeof d.userAvatarUrl === 'string' && d.userAvatarUrl
              ? d.userAvatarUrl
              : undefined,
          createdAtMs: tsToMs(d.createdAt),
        });
      });
      onUpdate(list);
    },
    () => {
      onUpdate([]);
    }
  );
}
