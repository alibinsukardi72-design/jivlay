import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import {
  GroupCategory,
  GroupDoc,
  GroupJoinRequest,
  GroupMember,
  GroupPost,
  GroupPrivacy,
  GroupRole,
  GroupStatus,
} from '../types/jivlay';
import {
  GROUP_FORBIDDEN_ERROR,
  GROUP_MAX_DESCRIPTION_LENGTH,
  GROUP_MAX_NAME_LENGTH,
  GROUP_MAX_POST_LENGTH,
  GROUP_POST_FORBIDDEN_ERROR,
  GROUP_REPORT_REVIEW_THRESHOLD,
  checkGroupForbiddenWords,
  isValidGroupCategory,
} from '../utils/groupModeration';

export interface MyGroupRef {
  groupId: string;
  role: GroupRole;
  joinedAtMs: number;
}

function toMillis(val: unknown): number {
  if (!val) return Date.now();
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    const fn = (val as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
}

function mapGroupDoc(id: string, data: Record<string, unknown>): GroupDoc {
  const rawCat = String(data.category ?? 'Komunitas');
  const category: GroupCategory = isValidGroupCategory(rawCat) ? rawCat : 'Komunitas';
  const privacy: GroupPrivacy = data.privacy === 'private' ? 'private' : 'public';
  const status: GroupStatus =
    data.status === 'review' || data.status === 'blocked' ? data.status : 'active';
  return {
    id,
    name: String(data.name ?? 'Grup'),
    description: String(data.description ?? ''),
    coverUrl: String(data.coverUrl ?? ''),
    category,
    privacy,
    status,
    reportCount: Number.isFinite(Number(data.reportCount)) ? Number(data.reportCount) : 0,
    createdBy: String(data.createdBy ?? ''),
    createdAtMs: toMillis(data.createdAt),
    memberCount: Math.max(0, Number.isFinite(Number(data.memberCount)) ? Number(data.memberCount) : 0),
  };
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function requireUid(): string {
  const uid = auth?.currentUser?.uid;
  if (!uid) {
    throw new Error('Silakan masuk ke akun Anda terlebih dahulu.');
  }
  return uid;
}

function requireDb() {
  if (!db) {
    throw new Error('Layanan database sedang tidak tersedia.');
  }
  return db;
}

export function subscribeActiveGroups(
  onUpdate: (groups: GroupDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !auth?.currentUser) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'groups'),
    where('status', '==', 'active'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapGroupDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.memberCount - a.memberCount || b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribePublicActiveGroups(
  onUpdate: (groups: GroupDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !auth?.currentUser) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'groups'),
    where('status', '==', 'active'),
    where('privacy', '==', 'public'),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapGroupDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.memberCount - a.memberCount || b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeReviewGroups(
  onUpdate: (groups: GroupDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !auth?.currentUser) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'groups'),
    where('status', '==', 'review'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapGroupDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.reportCount - a.reportCount || b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeMyGroupRefs(
  uid: string | null | undefined,
  onUpdate: (refs: MyGroupRef[]) => void
): () => void {
  if (!db || !uid || !auth?.currentUser) {
    onUpdate([]);
    return () => {};
  }
  const q = query(collection(db, 'pengguna', uid, 'group_refs'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const refs: MyGroupRef[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const role: GroupRole =
          data.role === 'admin' || data.role === 'moderator' ? data.role : 'member';
        return {
          groupId: d.id,
          role,
          joinedAtMs: toMillis(data.joinedAt),
        };
      });
      refs.sort((a, b) => b.joinedAtMs - a.joinedAtMs);
      onUpdate(refs);
    },
    () => {
      onUpdate([]);
    }
  );
}

export function subscribeGroupDetail(
  groupId: string,
  onUpdate: (group: GroupDoc | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !groupId || !auth?.currentUser) {
    onUpdate(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'groups', groupId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(mapGroupDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeGroupMembers(
  groupId: string,
  onUpdate: (members: GroupMember[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !groupId || !auth?.currentUser) {
    onUpdate([]);
    return () => {};
  }
  const q = query(collection(db, 'groups', groupId, 'members'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: GroupMember[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const role: GroupRole =
          data.role === 'admin' || data.role === 'moderator' ? data.role : 'member';
        return {
          uid: d.id,
          role,
          joinedAtMs: toMillis(data.joinedAt),
        };
      });
      list.sort((a, b) => {
        const rank = (r: GroupRole) => (r === 'admin' ? 0 : r === 'moderator' ? 1 : 2);
        return rank(a.role) - rank(b.role) || a.joinedAtMs - b.joinedAtMs;
      });
      onUpdate(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeGroupJoinRequests(
  groupId: string,
  onUpdate: (requests: GroupJoinRequest[]) => void
): () => void {
  if (!db || !groupId || !auth?.currentUser) {
    onUpdate([]);
    return () => {};
  }
  const q = query(collection(db, 'groups', groupId, 'joinRequests'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: GroupJoinRequest[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          uid: d.id,
          requestedAtMs: toMillis(data.requestedAt),
        };
      });
      list.sort((a, b) => a.requestedAtMs - b.requestedAtMs);
      onUpdate(list);
    },
    () => {
      onUpdate([]);
    }
  );
}

export function subscribeGroupPosts(
  groupId: string,
  onUpdate: (posts: GroupPost[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db || !groupId || !auth?.currentUser) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'groups', groupId, 'posts'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: GroupPost[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          authorId: String(data.authorId ?? ''),
          text: String(data.text ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          createdAtMs: toMillis(data.createdAt),
          likeCount: Math.max(0, Number.isFinite(Number(data.likeCount)) ? Number(data.likeCount) : 0),
        };
      });
      onUpdate(list);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function fetchMyJoinedGroups(refs: MyGroupRef[]): Promise<GroupDoc[]> {
  if (!db || !refs.length) return [];
  const results = await Promise.all(
    refs.map(async (ref) => {
      try {
        const snap = await getDoc(doc(db!, 'groups', ref.groupId));
        if (!snap.exists()) return null;
        return mapGroupDoc(snap.id, snap.data() as Record<string, unknown>);
      } catch {
        return null;
      }
    })
  );
  return results.filter((g): g is GroupDoc => g !== null);
}

export async function fetchPendingJoinRequestsForMyAdminGroups(
  refs: MyGroupRef[]
): Promise<number> {
  if (!db || !auth?.currentUser) return 0;
  const adminRefs = refs.filter((r) => r.role === 'admin');
  if (!adminRefs.length) return 0;
  let total = 0;
  await Promise.all(
    adminRefs.map(async (ref) => {
      try {
        const gSnap = await getDoc(doc(db!, 'groups', ref.groupId));
        if (!gSnap.exists()) return;
        const gData = gSnap.data() as Record<string, unknown>;
        if (gData.privacy !== 'private') return;
        const reqSnap = await getDocs(
          query(collection(db!, 'groups', ref.groupId, 'joinRequests'), limit(50))
        );
        total += reqSnap.size;
      } catch {
        // Ignore individual permission/offline errors
      }
    })
  );
  return total;
}

export async function checkMyPendingJoinRequest(groupId: string): Promise<boolean> {
  if (!db || !auth?.currentUser || !groupId) return false;
  try {
    const snap = await getDoc(
      doc(db, 'groups', groupId, 'joinRequests', auth.currentUser.uid)
    );
    return snap.exists();
  } catch {
    return false;
  }
}

export async function checkHasReportedGroup(groupId: string): Promise<boolean> {
  if (!db || !auth?.currentUser || !groupId) return false;
  try {
    const snap = await getDoc(doc(db, 'groups', groupId, 'reports', auth.currentUser.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function checkMyGroupPostLikes(
  groupId: string,
  postIds: string[]
): Promise<Set<string>> {
  const liked = new Set<string>();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid || !groupId || !postIds.length) return liked;
  await Promise.all(
    postIds.map(async (postId) => {
      try {
        const snap = await getDoc(doc(db!, 'groups', groupId, 'posts', postId, 'likes', uid));
        if (snap.exists()) liked.add(postId);
      } catch {
        // Ignore individual read failures
      }
    })
  );
  return liked;
}

export async function createGroup(params: {
  name: string;
  description: string;
  coverUrl: string;
  category: GroupCategory;
  privacy: GroupPrivacy;
}): Promise<GroupDoc> {
  const firestore = requireDb();
  const uid = requireUid();

  const cleanName = params.name.trim().slice(0, GROUP_MAX_NAME_LENGTH);
  const cleanDescription = params.description.trim().slice(0, GROUP_MAX_DESCRIPTION_LENGTH);
  const cleanCoverUrl = params.coverUrl.trim();

  if (cleanName.length < 2) {
    throw new Error('Nama grup minimal 2 karakter.');
  }
  if (!isValidGroupCategory(params.category)) {
    throw new Error('Pilih salah satu kategori grup yang tersedia.');
  }
  if (
    checkGroupForbiddenWords(cleanName).blocked ||
    checkGroupForbiddenWords(cleanDescription).blocked
  ) {
    throw new Error(GROUP_FORBIDDEN_ERROR);
  }

  const groupId = generateId('grp');
  const groupRef = doc(firestore, 'groups', groupId);
  const memberRef = doc(firestore, 'groups', groupId, 'members', uid);
  const userGroupRef = doc(firestore, 'pengguna', uid, 'group_refs', groupId);

  const batch = writeBatch(firestore);
  batch.set(groupRef, {
    name: cleanName,
    description: cleanDescription,
    coverUrl: cleanCoverUrl,
    category: params.category,
    privacy: params.privacy,
    status: 'active',
    reportCount: 0,
    createdBy: uid,
    createdAt: serverTimestamp(),
    memberCount: 1,
  });
  batch.set(memberRef, {
    role: 'admin',
    joinedAt: serverTimestamp(),
  });
  batch.set(userGroupRef, {
    role: 'admin',
    joinedAt: serverTimestamp(),
  });
  await batch.commit();

  return {
    id: groupId,
    name: cleanName,
    description: cleanDescription,
    coverUrl: cleanCoverUrl,
    category: params.category,
    privacy: params.privacy,
    status: 'active',
    reportCount: 0,
    createdBy: uid,
    createdAtMs: Date.now(),
    memberCount: 1,
  };
}

export async function updateGroupInfo(params: {
  groupId: string;
  name: string;
  description: string;
  coverUrl?: string;
}): Promise<void> {
  const firestore = requireDb();
  requireUid();

  const cleanName = params.name.trim().slice(0, GROUP_MAX_NAME_LENGTH);
  const cleanDescription = params.description.trim().slice(0, GROUP_MAX_DESCRIPTION_LENGTH);

  if (cleanName.length < 2) {
    throw new Error('Nama grup minimal 2 karakter.');
  }
  if (
    checkGroupForbiddenWords(cleanName).blocked ||
    checkGroupForbiddenWords(cleanDescription).blocked
  ) {
    throw new Error(GROUP_FORBIDDEN_ERROR);
  }

  const payload: Record<string, unknown> = {
    name: cleanName,
    description: cleanDescription,
  };
  if (typeof params.coverUrl === 'string') {
    payload.coverUrl = params.coverUrl.trim();
  }
  await updateDoc(doc(firestore, 'groups', params.groupId), payload);
}

export async function joinPublicGroup(groupId: string): Promise<void> {
  const firestore = requireDb();
  const uid = requireUid();

  await runTransaction(firestore, async (tx) => {
    const groupRef = doc(firestore, 'groups', groupId);
    const memberRef = doc(firestore, 'groups', groupId, 'members', uid);
    const userGroupRef = doc(firestore, 'pengguna', uid, 'group_refs', groupId);

    const [gSnap, mSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
    if (!gSnap.exists()) {
      throw new Error('Grup tidak ditemukan.');
    }
    const gData = gSnap.data() as Record<string, unknown>;
    if (gData.status !== 'active') {
      throw new Error('Grup ini sedang tidak dapat dimasuki.');
    }
    if (gData.privacy !== 'public') {
      throw new Error('Grup ini privat. Kirim permintaan masuk terlebih dahulu.');
    }
    if (mSnap.exists()) {
      return;
    }

    const currentCount = Math.max(0, Number(gData.memberCount) || 0);
    tx.set(memberRef, {
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    tx.set(userGroupRef, {
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    tx.update(groupRef, {
      memberCount: currentCount + 1,
    });
  });
}

export async function requestJoinPrivateGroup(groupId: string): Promise<void> {
  const firestore = requireDb();
  const uid = requireUid();

  const reqRef = doc(firestore, 'groups', groupId, 'joinRequests', uid);
  await setDoc(reqRef, {
    requestedAt: serverTimestamp(),
  });
}

export async function approveJoinRequest(groupId: string, targetUid: string): Promise<void> {
  const firestore = requireDb();
  requireUid();

  await runTransaction(firestore, async (tx) => {
    const groupRef = doc(firestore, 'groups', groupId);
    const reqRef = doc(firestore, 'groups', groupId, 'joinRequests', targetUid);
    const memberRef = doc(firestore, 'groups', groupId, 'members', targetUid);
    const userGroupRef = doc(firestore, 'pengguna', targetUid, 'group_refs', groupId);

    const [gSnap, rSnap, mSnap] = await Promise.all([
      tx.get(groupRef),
      tx.get(reqRef),
      tx.get(memberRef),
    ]);
    if (!gSnap.exists()) throw new Error('Grup tidak ditemukan.');
    if (!rSnap.exists()) throw new Error('Permintaan sudah tidak tersedia.');

    const gData = gSnap.data() as Record<string, unknown>;
    if (gData.status !== 'active') {
      throw new Error('Grup sedang tidak aktif.');
    }

    tx.delete(reqRef);
    if (!mSnap.exists()) {
      const currentCount = Math.max(0, Number(gData.memberCount) || 0);
      tx.set(memberRef, {
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      tx.set(userGroupRef, {
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      tx.update(groupRef, {
        memberCount: currentCount + 1,
      });
    }
  });
}

export async function rejectJoinRequest(groupId: string, targetUid: string): Promise<void> {
  const firestore = requireDb();
  requireUid();
  await deleteDoc(doc(firestore, 'groups', groupId, 'joinRequests', targetUid));
}

export async function updateMemberRole(
  groupId: string,
  targetUid: string,
  newRole: GroupRole
): Promise<void> {
  const firestore = requireDb();
  requireUid();

  const batch = writeBatch(firestore);
  batch.update(doc(firestore, 'groups', groupId, 'members', targetUid), {
    role: newRole,
  });
  batch.update(doc(firestore, 'pengguna', targetUid, 'group_refs', groupId), {
    role: newRole,
  });
  await batch.commit();
}

export async function removeMember(groupId: string, targetUid: string): Promise<void> {
  const firestore = requireDb();
  requireUid();

  await runTransaction(firestore, async (tx) => {
    const groupRef = doc(firestore, 'groups', groupId);
    const memberRef = doc(firestore, 'groups', groupId, 'members', targetUid);
    const userGroupRef = doc(firestore, 'pengguna', targetUid, 'group_refs', groupId);

    const [gSnap, mSnap] = await Promise.all([tx.get(groupRef), tx.get(memberRef)]);
    if (!gSnap.exists() || !mSnap.exists()) return;

    const gData = gSnap.data() as Record<string, unknown>;
    const currentCount = Math.max(0, Number(gData.memberCount) || 0);

    tx.delete(memberRef);
    tx.delete(userGroupRef);
    tx.update(groupRef, {
      memberCount: Math.max(0, currentCount - 1),
    });
  });
}

export async function leaveGroup(groupId: string): Promise<{ promotedUid?: string }> {
  const firestore = requireDb();
  const uid = requireUid();

  const membersSnap = await getDocs(
    query(collection(firestore, 'groups', groupId, 'members'), limit(200))
  );
  const allMembers: GroupMember[] = membersSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const role: GroupRole =
      data.role === 'admin' || data.role === 'moderator' ? data.role : 'member';
    return {
      uid: d.id,
      role,
      joinedAtMs: toMillis(data.joinedAt),
    };
  });

  const me = allMembers.find((m) => m.uid === uid);
  if (!me) return {};

  const otherAdmins = allMembers.filter((m) => m.uid !== uid && m.role === 'admin');
  const others = allMembers
    .filter((m) => m.uid !== uid)
    .sort((a, b) => a.joinedAtMs - b.joinedAtMs);

  let promotedUid: string | undefined;
  const gSnap = await getDoc(doc(firestore, 'groups', groupId));
  if (!gSnap.exists()) return {};
  const currentCount = Math.max(0, Number((gSnap.data() as Record<string, unknown>).memberCount) || 0);

  const batch = writeBatch(firestore);

  // If leaving user is the last admin, promote the oldest remaining member to admin
  if (me.role === 'admin' && otherAdmins.length === 0 && others.length > 0) {
    promotedUid = others[0].uid;
    batch.update(doc(firestore, 'groups', groupId, 'members', promotedUid), {
      role: 'admin',
    });
    batch.update(doc(firestore, 'pengguna', promotedUid, 'group_refs', groupId), {
      role: 'admin',
    });
  }

  batch.delete(doc(firestore, 'groups', groupId, 'members', uid));
  batch.delete(doc(firestore, 'pengguna', uid, 'group_refs', groupId));
  batch.update(doc(firestore, 'groups', groupId), {
    memberCount: Math.max(0, currentCount - 1),
  });
  await batch.commit();

  return { promotedUid };
}

export async function createGroupPost(params: {
  groupId: string;
  text: string;
  imageUrl?: string;
}): Promise<string> {
  const firestore = requireDb();
  const uid = requireUid();

  const cleanText = params.text.trim().slice(0, GROUP_MAX_POST_LENGTH);
  const cleanImage = (params.imageUrl ?? '').trim();

  if (!cleanText && !cleanImage) {
    throw new Error('Tulis sesuatu atau pilih foto terlebih dahulu.');
  }
  if (cleanText && checkGroupForbiddenWords(cleanText).blocked) {
    throw new Error(GROUP_POST_FORBIDDEN_ERROR);
  }

  const postId = generateId('gp');
  await setDoc(doc(firestore, 'groups', params.groupId, 'posts', postId), {
    authorId: uid,
    text: cleanText,
    imageUrl: cleanImage,
    createdAt: serverTimestamp(),
    likeCount: 0,
  });
  return postId;
}

export async function deleteGroupPost(groupId: string, postId: string): Promise<void> {
  const firestore = requireDb();
  requireUid();
  await deleteDoc(doc(firestore, 'groups', groupId, 'posts', postId));
}

export async function toggleGroupPostLike(
  groupId: string,
  postId: string
): Promise<boolean> {
  const firestore = requireDb();
  const uid = requireUid();

  return runTransaction(firestore, async (tx) => {
    const postRef = doc(firestore, 'groups', groupId, 'posts', postId);
    const likeRef = doc(firestore, 'groups', groupId, 'posts', postId, 'likes', uid);

    const [pSnap, lSnap] = await Promise.all([tx.get(postRef), tx.get(likeRef)]);
    if (!pSnap.exists()) throw new Error('Postingan tidak ditemukan.');
    const currentLikes = Math.max(0, Number((pSnap.data() as Record<string, unknown>).likeCount) || 0);

    if (lSnap.exists()) {
      tx.delete(likeRef);
      tx.update(postRef, { likeCount: Math.max(0, currentLikes - 1) });
      return false;
    }
    tx.set(likeRef, { createdAt: serverTimestamp() });
    tx.update(postRef, { likeCount: currentLikes + 1 });
    return true;
  });
}

export async function reportGroup(
  groupId: string,
  reason = 'Melanggar pedoman komunitas'
): Promise<{ movedToReview: boolean; reportCount: number }> {
  const firestore = requireDb();
  const uid = requireUid();
  const cleanReason = reason.trim().slice(0, 200) || 'Melanggar pedoman komunitas';

  return runTransaction(firestore, async (tx) => {
    const groupRef = doc(firestore, 'groups', groupId);
    const reportRef = doc(firestore, 'groups', groupId, 'reports', uid);

    const [gSnap, rSnap] = await Promise.all([tx.get(groupRef), tx.get(reportRef)]);
    if (!gSnap.exists()) {
      throw new Error('Grup tidak ditemukan.');
    }
    if (rSnap.exists()) {
      throw new Error('Anda sudah pernah melaporkan grup ini.');
    }

    const gData = gSnap.data() as Record<string, unknown>;
    const nextCount = Math.max(0, Number(gData.reportCount) || 0) + 1;
    const shouldReview = gData.status === 'active' && nextCount >= GROUP_REPORT_REVIEW_THRESHOLD;

    tx.set(reportRef, {
      createdAt: serverTimestamp(),
      reason: cleanReason,
    });

    if (shouldReview) {
      tx.update(groupRef, {
        reportCount: nextCount,
        status: 'review',
      });
    } else {
      tx.update(groupRef, {
        reportCount: nextCount,
      });
    }

    return { movedToReview: shouldReview, reportCount: nextCount };
  });
}

export async function adminApproveGroup(groupId: string): Promise<void> {
  const firestore = requireDb();
  requireUid();
  await updateDoc(doc(firestore, 'groups', groupId), {
    status: 'active',
    reportCount: 0,
  });
}

export async function adminBlockGroup(groupId: string): Promise<void> {
  const firestore = requireDb();
  requireUid();
  await updateDoc(doc(firestore, 'groups', groupId), {
    status: 'blocked',
  });
}
