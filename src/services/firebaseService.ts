import {
  DEFAULT_SURGE_SLOTS,
  type SurgeSlot,
  normalizeSurgeSlots,
} from '../utils/surgePricing';
import {
  EmailAuthProvider,
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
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
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions, googleProvider, isFirebaseConfigured } from '../config/firebase';
import { isValidAvatarUrl } from '../utils/imageCompress';
import {
  AppNotification,
  ChatMessage,
  Conversation,
  DriverOperationalStatus,
  DriverProfileState,
  DriverServiceType,
  DriverTripStage,
  DriverVerificationStatus,
  DriverWithdrawalRecord,
  ModerationReport,
  NotificationCategory,
  PostComment,
  RideBooking,
  ShortVideo,
  SocialPost,
  UserProfile,
} from '../types/jivlay';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function makeInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'JV';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function formatFirestoreTime(value: unknown): string {
  if (!value) return 'Baru saja';
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) {
    const date = value.toDate();
    const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diffMin < 1) return 'Baru saja';
    if (diffMin < 60) return `${diffMin} mnt lalu`;
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return `${diffHour} jam lalu`;
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const secs = Number((value as { seconds: number }).seconds);
    if (Number.isFinite(secs)) {
      const date = new Date(secs * 1000);
      return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    }
  }
  return 'Baru saja';
}

export function isFirebaseReady(): boolean {
  return Boolean(isFirebaseConfigured && auth && db);
}

/* ============================================================================
 * AUTHENTICATION (Email/Password + Google Sign-In)
 * ============================================================================ */

export async function firebaseSignInEmail(email: string, password: string): Promise<FirebaseUser> {
  if (!auth) {
    throw new Error('Firebase Auth belum dikonfigurasi pada environment (.env).');
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function firebaseRegisterEmail(payload: {
  name: string;
  username: string;
  email: string;
  password: string;
  phone?: string;
  whatsappVerified?: boolean;
}): Promise<FirebaseUser> {
  if (!auth) {
    throw new Error('Firebase Auth belum dikonfigurasi pada environment (.env).');
  }
  const cred = await createUserWithEmailAndPassword(auth, payload.email.trim(), payload.password);
  const cleanName = payload.name.trim() || 'Pengguna JIVLAY';
  await updateProfile(cred.user, { displayName: cleanName });
  await upsertPenggunaProfile(cred.user, {
    name: cleanName,
    username: payload.username.trim().replace(/^@/, '') || cleanName.toLowerCase().replace(/\s+/g, ''),
    phone: payload.phone,
    whatsappVerified: payload.whatsappVerified,
  });
  return cred.user;
}

export async function firebaseSignInGoogle(): Promise<FirebaseUser> {
  if (!auth || !googleProvider) {
    throw new Error('Firebase Google Auth belum dikonfigurasi pada environment (.env).');
  }
  const cred = await signInWithPopup(auth, googleProvider);
  await upsertPenggunaProfile(cred.user);
  return cred.user;
}

export async function firebaseResetPassword(email: string): Promise<void> {
  if (!auth) {
    throw new Error('Firebase Auth belum dikonfigurasi pada environment (.env).');
  }
  await sendPasswordResetEmail(auth, email.trim());
}

export async function firebaseSignOut(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

/* ============================================================================
 * COLLECTION: pengguna
 * ============================================================================ */

const upsertPenggunaInFlight = new Map<string, Promise<UserProfile>>();

function mapExistingPenggunaToProfile(
  uid: string,
  fbUser: FirebaseUser,
  existing: Record<string, unknown>
): UserProfile {
  const name =
    (typeof existing.name === 'string' && existing.name.trim()) ||
    fbUser.displayName?.trim() ||
    fbUser.email?.split('@')[0] ||
    'Pengguna JIVLAY';
  const fallbackUsername =
    (fbUser.email?.split('@')[0] ?? name).toLowerCase().replace(/[^a-z0-9_]/g, '') ||
    `user_${uid.slice(0, 6)}`;
  const username =
    (typeof existing.username === 'string' && existing.username.trim()) || fallbackUsername;
  const bio = typeof existing.bio === 'string' ? existing.bio : 'Pengguna ekosistem JIVLAY';
  const location = typeof existing.location === 'string' ? existing.location : 'Indonesia';
  const avatarUrl =
    typeof existing.avatarUrl === 'string' && existing.avatarUrl
      ? existing.avatarUrl
      : fbUser.photoURL ?? '';
  const initials =
    typeof existing.initials === 'string' && existing.initials.trim()
      ? existing.initials.trim().slice(0, 4)
      : makeInitials(name);

  return {
    id: uid,
    name,
    username,
    bio,
    location,
    provinsi_id: typeof existing.provinsi_id === 'number' ? existing.provinsi_id : null,
    provinsi_nama: typeof existing.provinsi_nama === 'string' ? existing.provinsi_nama : '',
    kota_id: typeof existing.kota_id === 'number' ? existing.kota_id : null,
    kota_nama: typeof existing.kota_nama === 'string' ? existing.kota_nama : '',
    kecamatan_id: typeof existing.kecamatan_id === 'number' ? existing.kecamatan_id : null,
    kecamatan_nama: typeof existing.kecamatan_nama === 'string' ? existing.kecamatan_nama : '',
    avatarUrl: avatarUrl || undefined,
    initials,
    accentGradient:
      typeof existing.accentGradient === 'string'
        ? existing.accentGradient
        : 'from-blue-500 via-violet-500 to-pink-500',
    followersCount:
      typeof existing.followersCount === 'number' ? existing.followersCount : 0,
    followingCount:
      typeof existing.followingCount === 'number' ? existing.followingCount : 0,
    postsCount: typeof existing.postsCount === 'number' ? existing.postsCount : 0,
    joinedLabel:
      typeof existing.joinedLabel === 'string' ? existing.joinedLabel : 'Bergabung di JIVLAY',
  };
}

export async function upsertPenggunaProfile(
  fbUser: FirebaseUser,
  overrides?: {
    name?: string;
    username?: string;
    phone?: string;
    whatsappVerified?: boolean;
    bio?: string;
    location?: string;
    avatarUrl?: string;
  }
): Promise<UserProfile> {
  if (!db) {
    throw new Error('Firestore belum terhubung.');
  }

  const active = upsertPenggunaInFlight.get(fbUser.uid);
  if (active) {
    if (!overrides) {
      return active;
    }
    await active.catch(() => undefined);
  }

  const run = (async (): Promise<UserProfile> => {
    const firestore = db;
    if (!firestore) {
      throw new Error('Firestore belum terhubung.');
    }
    const path = `pengguna/${fbUser.uid}`;
    try {
      const ref = doc(firestore, 'pengguna', fbUser.uid);
      const snap = await getDoc(ref);
      const existing = snap.exists() ? (snap.data() as Record<string, unknown>) : null;

      const name =
        overrides?.name?.trim() ||
        (typeof existing?.name === 'string' && existing.name.trim()) ||
        fbUser.displayName?.trim() ||
        fbUser.email?.split('@')[0] ||
        'Pengguna JIVLAY';

      const fallbackUsername =
        (fbUser.email?.split('@')[0] ?? name).toLowerCase().replace(/[^a-z0-9_]/g, '') ||
        `user_${fbUser.uid.slice(0, 6)}`;

      const username =
        overrides?.username?.trim().replace(/^@/, '') ||
        (typeof existing?.username === 'string' && existing.username.trim()) ||
        fallbackUsername;

      const bio =
        overrides?.bio ??
        (typeof existing?.bio === 'string' ? existing.bio : 'Pengguna ekosistem JIVLAY');
      const location =
        overrides?.location ??
        (typeof existing?.location === 'string' ? existing.location : 'Indonesia');
      const avatarUrl =
        overrides?.avatarUrl ??
        (typeof existing?.avatarUrl === 'string' && existing.avatarUrl
          ? existing.avatarUrl
          : fbUser.photoURL ?? '');

      const initials = makeInitials(name);
      const followersCount =
        typeof existing?.followersCount === 'number' ? existing.followersCount : 0;
      const followingCount =
        typeof existing?.followingCount === 'number' ? existing.followingCount : 0;
      const postsCount = typeof existing?.postsCount === 'number' ? existing.postsCount : 0;

      const safeAvatarUrl = sanitizeAvatarUrl(avatarUrl);
      if (!snap.exists()) {
        const createPayload: Record<string, unknown> = {
          uid: fbUser.uid,
          name: name.slice(0, 80),
          username: username.slice(0, 40),
          whatsappVerified:
            overrides?.whatsappVerified ?? false,
          bio: bio.slice(0, 240),
          location: location.slice(0, 80),
          avatarUrl: safeAvatarUrl,
          initials,
          accentGradient: 'from-blue-500 via-violet-500 to-pink-500',
          followersCount,
          followingCount,
          postsCount,
          joinedLabel: 'Bergabung di JIVLAY',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(ref, createPayload);
      } else if (existing) {
        const updatePatch: Record<string, unknown> = {};
        if (overrides?.name !== undefined && name !== existing.name) {
          updatePatch.name = name.slice(0, 80);
          updatePatch.initials = initials;
        }
        if (overrides?.username !== undefined && username !== existing.username) {
          updatePatch.username = username.slice(0, 40);
        }
        if (overrides?.bio !== undefined && bio !== existing.bio) {
          updatePatch.bio = bio.slice(0, 240);
        }
        if (overrides?.location !== undefined && location !== existing.location) {
          updatePatch.location = location.slice(0, 80);
        }
        if (
          overrides?.avatarUrl !== undefined &&
          safeAvatarUrl !== existing.avatarUrl
        ) {
          updatePatch.avatarUrl = safeAvatarUrl;
        }
        if (
          overrides?.whatsappVerified !== undefined &&
          overrides.whatsappVerified !== existing.whatsappVerified
        ) {
          updatePatch.whatsappVerified = overrides.whatsappVerified;
        }
        if (Object.keys(updatePatch).length > 0) {
          updatePatch.updatedAt = serverTimestamp();
          await updateDoc(ref, updatePatch);
        }
      }

      // Isolate PII contact info (email & WhatsApp phone) into owner-only subcollection
      const privateRef = doc(firestore, 'pengguna', fbUser.uid, 'private', 'kontak');
      const needsPrivateSync =
        !snap.exists() ||
        overrides?.phone !== undefined ||
        overrides?.whatsappVerified !== undefined;
      if (needsPrivateSync) {
        const privatePatch: Record<string, unknown> = {
          email: (fbUser.email ?? '').slice(0, 160),
          updatedAt: serverTimestamp(),
        };
        if (overrides?.phone !== undefined) {
          privatePatch.phone = overrides.phone.slice(0, 24);
        }
        if (overrides?.whatsappVerified !== undefined) {
          privatePatch.whatsappVerified = overrides.whatsappVerified;
        }
        await setDoc(privateRef, privatePatch, { merge: true });
      }

      if (existing && !overrides) {
        return mapExistingPenggunaToProfile(fbUser.uid, fbUser, existing);
      }

      return {
        id: fbUser.uid,
        name,
        username,
        bio,
        location,
        avatarUrl: safeAvatarUrl || undefined,
        initials,
        accentGradient:
          typeof existing?.accentGradient === 'string'
            ? existing.accentGradient
            : 'from-blue-500 via-violet-500 to-pink-500',
        followersCount,
        followingCount,
        postsCount,
        joinedLabel:
          typeof existing?.joinedLabel === 'string'
            ? existing.joinedLabel
            : 'Bergabung di JIVLAY',
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  })();

  upsertPenggunaInFlight.set(fbUser.uid, run);
  try {
    return await run;
  } finally {
    if (upsertPenggunaInFlight.get(fbUser.uid) === run) {
      upsertPenggunaInFlight.delete(fbUser.uid);
    }
  }
}

export async function updatePenggunaProfileFields(
  uid: string,
  patch: Partial<UserProfile> & { phone?: string; whatsappVerified?: boolean }
): Promise<void> {
  if (!db) return;
  const path = `pengguna/${uid}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined && patch.name.trim()) {
      const cleanName = patch.name.trim().slice(0, 80);
      cleanPatch.name = cleanName;
      cleanPatch.initials = makeInitials(cleanName);
    }
    if (patch.username !== undefined) {
      const cleanUsername = patch.username.trim().replace(/^@/, '').slice(0, 40);
      if (cleanUsername) cleanPatch.username = cleanUsername;
    }
    if (patch.bio !== undefined) cleanPatch.bio = patch.bio.slice(0, 240);
    if (patch.location !== undefined) cleanPatch.location = patch.location.slice(0, 200);
    if (patch.provinsi_id !== undefined) cleanPatch.provinsi_id = patch.provinsi_id ?? null;
    if (patch.provinsi_nama !== undefined) cleanPatch.provinsi_nama = (patch.provinsi_nama ?? '').slice(0, 160);
    if (patch.kota_id !== undefined) cleanPatch.kota_id = patch.kota_id ?? null;
    if (patch.kota_nama !== undefined) cleanPatch.kota_nama = (patch.kota_nama ?? '').slice(0, 160);
    if (patch.kecamatan_id !== undefined) cleanPatch.kecamatan_id = patch.kecamatan_id ?? null;
    if (patch.kecamatan_nama !== undefined) cleanPatch.kecamatan_nama = (patch.kecamatan_nama ?? '').slice(0, 160);
    if (patch.avatarUrl !== undefined) {
      const trimmed = patch.avatarUrl.trim();
      if (trimmed && !isValidAvatarUrl(trimmed)) {
        throw new Error('Format atau ukuran foto profil tidak valid. Silakan pilih foto lain.');
      }
      cleanPatch.avatarUrl = trimmed;
    }
    if (patch.whatsappVerified !== undefined) cleanPatch.whatsappVerified = patch.whatsappVerified;
    if (Object.keys(cleanPatch).length > 1) {
      await updateDoc(doc(db, 'pengguna', uid), cleanPatch);
    }

    if (patch.phone !== undefined || patch.whatsappVerified !== undefined) {
      const privatePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.phone !== undefined) privatePatch.phone = patch.phone.slice(0, 24);
      if (patch.whatsappVerified !== undefined) {
        privatePatch.whatsappVerified = patch.whatsappVerified;
      }
      await setDoc(doc(db, 'pengguna', uid, 'private', 'kontak'), privatePatch, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function readOptionalPoints(d: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const val = d[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.max(0, Math.floor(val));
    }
  }
  return undefined;
}

export function firestoreTimestampToMs(val: unknown): number | undefined {
  if (!val) return undefined;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  if (typeof val === 'object' && val !== null) {
    const maybe = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') {
      const ms = maybe.toMillis();
      return Number.isFinite(ms) ? ms : undefined;
    }
    if (typeof maybe.seconds === 'number' && Number.isFinite(maybe.seconds)) {
      return maybe.seconds * 1000;
    }
  }
  return undefined;
}

function makeLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface PointEventRecord {
  id: string;
  tripId: string;
  userId: string;
  role: 'customer' | 'partner';
  points: number;
  completedAtMs: number;
  dateKey?: string;
}

export function subscribePointEvents(
  onUpdate: (events: PointEventRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!db) return () => {};
  const path = 'point_events';
  const q = query(collection(db, path), orderBy('completedAt', 'desc'), limit(2000));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PointEventRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const userId = typeof d.userId === 'string' ? d.userId.trim() : '';
        const tripId = typeof d.tripId === 'string' ? d.tripId.trim() : '';
        if (!userId || !tripId) return;
        const completedAtMs = firestoreTimestampToMs(d.completedAt) ?? Date.now();
        const role: 'customer' | 'partner' = d.role === 'partner' ? 'partner' : 'customer';
        const pts = typeof d.points === 'number' && Number.isFinite(d.points) ? Math.max(0, Math.floor(d.points)) : 1;
        items.push({
          id: docSnap.id,
          tripId,
          userId,
          role,
          points: pts,
          completedAtMs,
          dateKey: typeof d.dateKey === 'string' ? d.dateKey : undefined,
        });
      });
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged by handleFirestoreError
      }
    }
  );
}

export interface VerifiedPartnerRecord {
  uid: string;
  fullName: string;
  avatarUrl?: string;
  initials: string;
  rating?: number;
  totalTrips: number;
  points?: number;
  dailyPoints?: number;
  weeklyPoints?: number;
  createdAtMs?: number;
  isOnline?: boolean;
}

export function subscribeVerifiedPartnersForLeaderboard(
  onUpdate: (partners: Record<string, VerifiedPartnerRecord>) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!db) return () => {};
  const path = 'drivers';
  const q = query(
    collection(db, path),
    where('verificationStatus', '==', 'approved'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const mapped: Record<string, VerifiedPartnerRecord> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const fullName =
          typeof d.fullName === 'string' && d.fullName.trim()
            ? d.fullName.trim()
            : 'Partner JIVLAY';
        mapped[docSnap.id] = {
          uid: docSnap.id,
          fullName,
          avatarUrl: typeof d.avatarUrl === 'string' && d.avatarUrl.trim() ? d.avatarUrl.trim() : undefined,
          initials: makeInitials(fullName),
          rating: typeof d.rating === 'number' && Number.isFinite(d.rating) ? d.rating : undefined,
          totalTrips: typeof d.totalTrips === 'number' && Number.isFinite(d.totalTrips) ? Math.max(0, Math.floor(d.totalTrips)) : 0,
          points: readOptionalPoints(d, ['points', 'poin', 'totalPoints', 'rewardPoints']),
          dailyPoints: readOptionalPoints(d, ['dailyPoints', 'pointsDaily', 'poinHarian']),
          weeklyPoints: readOptionalPoints(d, ['weeklyPoints', 'pointsWeekly', 'poinMingguan']),
          createdAtMs: firestoreTimestampToMs(d.createdAt) ?? firestoreTimestampToMs(d.updatedAt),
          isOnline: Boolean(d.isOnline),
        };
      });
      onUpdate(mapped);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged by handleFirestoreError
      }
    }
  );
}

export function subscribePenggunaDirectory(
  onUpdate: (profiles: Record<string, UserProfile>) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!db) return () => {};
  const path = 'pengguna';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const mapped: Record<string, UserProfile> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const name = typeof d.name === 'string' ? d.name : 'Pengguna JIVLAY';
        mapped[docSnap.id] = {
          id: docSnap.id,
          name,
          username: typeof d.username === 'string' ? d.username : 'pengguna',
          bio: typeof d.bio === 'string' ? d.bio : '',
          location: typeof d.location === 'string' ? d.location : 'Indonesia',
          provinsi_id: typeof d.provinsi_id === 'number' ? d.provinsi_id : null,
          provinsi_nama: typeof d.provinsi_nama === 'string' ? d.provinsi_nama : '',
          kota_id: typeof d.kota_id === 'number' ? d.kota_id : null,
          kota_nama: typeof d.kota_nama === 'string' ? d.kota_nama : '',
          kecamatan_id: typeof d.kecamatan_id === 'number' ? d.kecamatan_id : null,
          kecamatan_nama: typeof d.kecamatan_nama === 'string' ? d.kecamatan_nama : '',
          avatarUrl: typeof d.avatarUrl === 'string' && d.avatarUrl ? d.avatarUrl : undefined,
          initials: typeof d.initials === 'string' ? d.initials : makeInitials(name),
          accentGradient:
            typeof d.accentGradient === 'string'
              ? d.accentGradient
              : 'from-blue-500 via-violet-500 to-pink-500',
          followersCount: typeof d.followersCount === 'number' ? d.followersCount : 0,
          followingCount: typeof d.followingCount === 'number' ? d.followingCount : 0,
          postsCount: typeof d.postsCount === 'number' ? d.postsCount : 0,
          points: readOptionalPoints(d, ['points', 'poin', 'totalPoints', 'rewardPoints']),
          dailyPoints: readOptionalPoints(d, ['dailyPoints', 'pointsDaily', 'poinHarian']),
          weeklyPoints: readOptionalPoints(d, ['weeklyPoints', 'pointsWeekly', 'poinMingguan']),
          createdAtMs: firestoreTimestampToMs(d.createdAt) ?? firestoreTimestampToMs(d.updatedAt),
          joinedLabel: typeof d.joinedLabel === 'string' ? d.joinedLabel : 'Pengguna JIVLAY',
        };
      });
      onUpdate(mapped);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged by handleFirestoreError
      }
    }
  );
}

/* ============================================================================
 * COLLECTIONS: postingan, komentar, like
 * ============================================================================ */

export async function createPostinganDoc(payload: {
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  type: 'text' | 'photo' | 'video';
  content: string;
  imageUrl?: string;
  videoId?: string;
  textBg?: string;
  textFont?: string;
  textColor?: string;
}): Promise<string | null> {
  if (!db) return null;
  const path = 'postingan';
  try {
    const docData: Record<string, unknown> = {
      authorId: payload.authorId,
      authorName: payload.authorName.slice(0, 80),
      authorInitials: payload.authorInitials.slice(0, 4),
      authorAvatarUrl: sanitizeAvatarUrl(payload.authorAvatarUrl),
      type: payload.type,
      content: payload.content.slice(0, 2000),
      imageUrl: (payload.imageUrl ?? '').slice(0, 500),
      videoId: (payload.videoId ?? '').slice(0, 128),
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.type === 'text') {
      if (payload.textBg) docData.textBg = payload.textBg.slice(0, 32);
      if (payload.textFont) docData.textFont = payload.textFont.slice(0, 32);
      if (payload.textColor) docData.textColor = payload.textColor.slice(0, 32);
    }
    const ref = await addDoc(collection(db, path), docData);
    // Best-effort increment author's postsCount
    try {
      await updateDoc(doc(db, 'pengguna', payload.authorId), {
        postsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore if pengguna doc hasn't been created yet
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleLikePostinganDoc(
  postId: string,
  userId: string,
  currentlyLiked: boolean
): Promise<void> {
  if (!db) return;
  const likeDocId = `${postId}_${userId}`;
  const likePath = `like/${likeDocId}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'like', likeDocId);
    const postRef = doc(db, 'postingan', postId);

    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        postId,
        userId,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, likePath);
  }
}

export async function addKomentarDoc(payload: {
  postId: string;
  targetType?: 'post' | 'video';
  parentId?: string;
  replyToName?: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  text: string;
}): Promise<string | null> {
  if (!db) return null;
  const path = 'komentar';
  const targetType = payload.targetType ?? 'post';
  try {
    const commentRef = doc(collection(db, path));
    const docData: Record<string, unknown> = {
      postId: payload.postId,
      targetType,
      authorId: payload.authorId,
      authorName: payload.authorName.slice(0, 80),
      authorInitials: payload.authorInitials.slice(0, 4),
      text: payload.text.slice(0, 800),
      likesCount: 0,
      isEdited: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.parentId && payload.parentId.trim()) {
      docData.parentId = payload.parentId.trim().slice(0, 128);
    }
    if (payload.replyToName && payload.replyToName.trim()) {
      docData.replyToName = payload.replyToName.trim().slice(0, 80);
    }
    const safeAvatar = sanitizeAvatarUrl(payload.authorAvatarUrl);
    if (safeAvatar) {
      docData.authorAvatarUrl = safeAvatar;
    }

    if (targetType === 'post') {
      const batch = writeBatch(db);
      batch.set(commentRef, docData);
      batch.update(doc(db, 'postingan', payload.postId), {
        commentsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await setDoc(commentRef, docData);
    }
    return commentRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return null;
  }
}

export async function toggleLikeKomentarDoc(
  commentId: string,
  userId: string,
  currentlyLiked: boolean
): Promise<void> {
  if (!db) return;
  const likeDocId = `${commentId}_${userId}`;
  const likePath = `comment_likes/${likeDocId}`;
  try {
    const batch = writeBatch(db);
    const likeRef = doc(db, 'comment_likes', likeDocId);
    const commentRef = doc(db, 'komentar', commentId);

    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(commentRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        commentId,
        userId,
        createdAt: serverTimestamp(),
      });
      batch.update(commentRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, likePath);
  }
}

export function subscribeUserCommentLikes(
  userId: string,
  onUpdate: (likedCommentIds: Set<string>) => void
): () => void {
  if (!db || !userId) return () => {};
  const path = 'comment_likes';
  const q = query(collection(db, path), where('userId', '==', userId), limit(300));
  return onSnapshot(
    q,
    (snapshot) => {
      const liked = new Set<string>();
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        if (typeof d.commentId === 'string' && d.commentId) {
          liked.add(d.commentId);
        }
      });
      onUpdate(liked);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged
      }
    }
  );
}

export async function editCommentViaApi(
  commentId: string,
  text: string
): Promise<{ ok: boolean; status: number; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk mengedit komentar.' };
  }
  try {
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal menyimpan perubahan komentar.',
      };
    }
    return { ok: true, status: res.status, message: data.message };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function deleteCommentViaApi(
  commentId: string
): Promise<{ ok: boolean; status: number; deletedReplyIds?: string[]; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk menghapus komentar.' };
  }
  try {
    const res = await fetch(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      deletedReplyIds?: string[];
      message?: string;
    };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal menghapus komentar.',
      };
    }
    return {
      ok: true,
      status: res.status,
      deletedReplyIds: Array.isArray(data.deletedReplyIds) ? data.deletedReplyIds : [],
      message: data.message,
    };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function incrementSharePostinganDoc(postId: string): Promise<void> {
  if (!db) return;
  const path = `postingan/${postId}`;
  try {
    await updateDoc(doc(db, 'postingan', postId), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribePostinganFeed(
  onUpdate: (posts: SocialPost[]) => void
): () => void {
  if (!db) return () => {};
  const path = 'postingan';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: SocialPost[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          id: docSnap.id,
          type:
            d.type === 'photo' || d.type === 'video' || d.type === 'text' ? d.type : 'text',
          authorId: typeof d.authorId === 'string' ? d.authorId : 'user-me',
          authorAvatarUrl:
            typeof d.authorAvatarUrl === 'string' && d.authorAvatarUrl
              ? d.authorAvatarUrl
              : undefined,
          timestamp: formatFirestoreTime(d.createdAt),
          content: typeof d.content === 'string' ? d.content : '',
          imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
          videoId: typeof d.videoId === 'string' && d.videoId ? d.videoId : undefined,
          textBg: typeof d.textBg === 'string' && d.textBg ? d.textBg : undefined,
          textFont: typeof d.textFont === 'string' && d.textFont ? d.textFont : undefined,
          textColor: typeof d.textColor === 'string' && d.textColor ? d.textColor : undefined,
          likes: typeof d.likesCount === 'number' ? Math.max(0, d.likesCount) : 0,
          isLiked: false,
          isBookmarked: false,
          shares: typeof d.sharesCount === 'number' ? Math.max(0, d.sharesCount) : 0,
          comments: [],
        });
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged for diagnostics
      }
    }
  );
}

export function subscribeUserLikes(
  userId: string,
  onUpdate: (likedPostIds: Set<string>) => void
): () => void {
  if (!db || !userId) return () => {};
  const path = 'like';
  const q = query(collection(db, path), where('userId', '==', userId), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        if (typeof d.postId === 'string') {
          ids.add(d.postId);
        }
      });
      onUpdate(ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged
      }
    }
  );
}

export function subscribeRecentKomentar(
  onUpdate: (commentsByPost: Record<string, PostComment[]>) => void
): () => void {
  if (!db) return () => {};
  const path = 'komentar';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const grouped: Record<string, PostComment[]> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const postId = typeof d.postId === 'string' ? d.postId : '';
        if (!postId) return;
        const item: PostComment = {
          id: docSnap.id,
          postId,
          targetType: d.targetType === 'video' ? 'video' : 'post',
          parentId: typeof d.parentId === 'string' && d.parentId ? d.parentId : undefined,
          replyToName: typeof d.replyToName === 'string' && d.replyToName ? d.replyToName : undefined,
          authorId: typeof d.authorId === 'string' ? d.authorId : 'user-me',
          authorName: typeof d.authorName === 'string' ? d.authorName : 'Pengguna JIVLAY',
          authorInitials: typeof d.authorInitials === 'string' ? d.authorInitials : 'JV',
          authorAvatarUrl:
            typeof d.authorAvatarUrl === 'string' && d.authorAvatarUrl
              ? d.authorAvatarUrl
              : undefined,
          text: typeof d.text === 'string' ? d.text : '',
          timestamp: formatFirestoreTime(d.createdAt),
          likesCount: typeof d.likesCount === 'number' ? Math.max(0, d.likesCount) : 0,
          isLiked: false,
          isEdited: Boolean(d.isEdited),
          editedAt: d.editedAt ? formatFirestoreTime(d.editedAt) : undefined,
        };
        if (!grouped[postId]) grouped[postId] = [];
        grouped[postId].unshift(item);
      });
      onUpdate(grouped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged
      }
    }
  );
}

/* ============================================================================
 * COLLECTION: notifikasi
 * ============================================================================ */

export async function createNotifikasiDoc(payload: {
  recipientId: string;
  actorId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  detailText: string;
  postId?: string;
}): Promise<void> {
  if (!db) return;
  const path = 'notifikasi';
  try {
    await addDoc(collection(db, path), {
      recipientId: payload.recipientId,
      actorId: payload.actorId,
      category: payload.category,
      title: payload.title.slice(0, 120),
      body: payload.body.slice(0, 300),
      detailText: payload.detailText.slice(0, 600),
      postId: (payload.postId ?? '').slice(0, 128),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserNotifikasi(
  userId: string,
  onUpdate: (items: AppNotification[], newlyAddedIds: string[]) => void
): () => void {
  if (!db || !userId) return () => {};
  const path = 'notifikasi';
  const listenerStartedAtMs = Date.now();
  let hasServerBaseline = false;
  const q = query(
    collection(db, path),
    where('recipientId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AppNotification[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const cat = d.category;
        const category: NotificationCategory =
          cat === 'mobility' ? 'mobility' : 'sosial';
        list.push({
          id: docSnap.id,
          category,
          title: typeof d.title === 'string' ? d.title : 'Notifikasi',
          body: typeof d.body === 'string' ? d.body : '',
          detailText: typeof d.detailText === 'string' ? d.detailText : '',
          timestamp: formatFirestoreTime(d.createdAt),
          isRead: Boolean(d.isRead),
        });
      });

      const newlyAddedIds: string[] = [];
      if (!hasServerBaseline) {
        if (!snapshot.metadata.fromCache) {
          hasServerBaseline = true;
        }
      } else {
        snapshot.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          if (change.doc.metadata.hasPendingWrites) return;
          const d = change.doc.data() as Record<string, unknown>;
          if (Boolean(d.isRead)) return;
          const createdAtRaw = d.createdAt;
          let createdAtMs = 0;
          if (
            createdAtRaw &&
            typeof createdAtRaw === 'object' &&
            typeof (createdAtRaw as { toMillis?: () => number }).toMillis === 'function'
          ) {
            createdAtMs = (createdAtRaw as { toMillis: () => number }).toMillis();
          }
          if (createdAtMs >= listenerStartedAtMs - 10_000) {
            newlyAddedIds.push(change.doc.id);
          }
        });
      }

      onUpdate(list, newlyAddedIds);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged
      }
    }
  );
}

export async function markNotifikasiReadDoc(notificationId: string): Promise<void> {
  if (!db) return;
  const path = `notifikasi/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifikasi', notificationId), { isRead: true });
  } catch {
    // ignore for local demo notifications not stored in Firestore
  }
}

export async function markAllNotifikasiReadDoc(userId: string): Promise<void> {
  if (!db || !userId) return;
  const path = 'notifikasi';
  try {
    const q = query(
      collection(db, path),
      where('recipientId', '==', userId),
      where('isRead', '==', false),
      limit(50)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.forEach((d) => batch.update(d.ref, { isRead: true }));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ============================================================================
 * COLLECTION: chat & chat/{chatId}/pesan
 * ============================================================================ */

export async function openOrCreateChatDoc(payload: {
  currentUserId: string;
  partnerId: string;
  contextLabel?: string;
}): Promise<string | null> {
  if (!db) {
    throw new Error('Firestore belum terhubung.');
  }
  const participants = [payload.currentUserId, payload.partnerId].sort();
  const chatId = `chat_${participants[0]}_${participants[1]}`;
  const path = `chat/${chatId}`;
  try {
    const ref = doc(db, 'chat', chatId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        participants,
        contextLabel: (payload.contextLabel ?? 'Percakapan').slice(0, 120),
        lastMessage: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function sendChatMessageDoc(payload: {
  conversationId: string;
  senderId: string;
  text: string;
  imageUrl?: string;
  partnerId?: string;
}): Promise<void> {
  if (!db) return;
  const msgPath = `chat/${payload.conversationId}/pesan`;
  try {
    const chatRef = doc(db, 'chat', payload.conversationId);
    const chatSnap = await getDoc(chatRef);
    if (!chatSnap.exists()) {
      const participants = payload.partnerId
        ? [payload.senderId, payload.partnerId].sort()
        : [payload.senderId];
      await setDoc(chatRef, {
        participants,
        contextLabel: 'Percakapan JIVLAY',
        lastMessage: payload.text.slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const batch = writeBatch(db);
    const msgRef = doc(collection(db, msgPath));
    batch.set(msgRef, {
      senderId: payload.senderId,
      text: payload.text.slice(0, 2000),
      imageUrl: (payload.imageUrl ?? '').slice(0, 500),
      createdAt: serverTimestamp(),
    });
    batch.update(chatRef, {
      lastMessage: (payload.text || '[Lampiran Foto]').slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, msgPath);
  }
}

export function subscribeUserChats(
  userId: string,
  onUpdate: (conversations: Conversation[]) => void
): () => void {
  if (!db || !userId) return () => {};
  const path = 'chat';
  const q = query(
    collection(db, path),
    where('participants', 'array-contains', userId),
    limit(30)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Conversation[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const participants = Array.isArray(d.participants) ? (d.participants as string[]) : [];
        const partnerId = participants.find((p) => p !== userId) ?? userId;
        const lastMsgText = typeof d.lastMessage === 'string' ? d.lastMessage : '';
        list.push({
          id: docSnap.id,
          participantId: partnerId,
          contextLabel: typeof d.contextLabel === 'string' ? d.contextLabel : undefined,
          unreadCount: 0,
          messages: lastMsgText
            ? [
                {
                  id: `preview-${docSnap.id}`,
                  senderId: partnerId,
                  text: lastMsgText,
                  timestamp: formatFirestoreTime(d.updatedAt),
                },
              ]
            : [],
        });
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged
      }
    }
  );
}

export function subscribeChatRoomMessages(
  conversationId: string,
  onUpdate: (messages: ChatMessage[]) => void
): () => void {
  if (!db || !conversationId) return () => {};
  const path = `chat/${conversationId}/pesan`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ChatMessage[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        list.push({
          id: docSnap.id,
          senderId: typeof d.senderId === 'string' ? d.senderId : '',
          text: typeof d.text === 'string' ? d.text : '',
          imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
          timestamp: formatFirestoreTime(d.createdAt),
        });
      });
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Logged
      }
    }
  );
}

/* ============================================================================
 * SETTINGS, ACCOUNT SECURITY & MODERATION REPORTS
 * ============================================================================ */

export async function savePrivateSettingsDoc(
  uid: string,
  payload: {
    settingsJson?: string;
    dateOfBirth?: string;
    isDeactivated?: boolean;
    phone?: string;
    email?: string;
  }
): Promise<void> {
  if (!db || !uid) return;
  const path = `pengguna/${uid}/private/kontak`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (payload.settingsJson !== undefined) cleanPatch.settingsJson = payload.settingsJson.slice(0, 12000);
    if (payload.dateOfBirth !== undefined) cleanPatch.dateOfBirth = payload.dateOfBirth.slice(0, 20);
    if (payload.isDeactivated !== undefined) cleanPatch.isDeactivated = payload.isDeactivated;
    if (payload.phone !== undefined) cleanPatch.phone = payload.phone.slice(0, 24);
    if (payload.email !== undefined) cleanPatch.email = payload.email.slice(0, 160);
    await setDoc(doc(db, 'pengguna', uid, 'private', 'kontak'), cleanPatch, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadPrivateSettingsDoc(uid: string): Promise<{
  settingsJson?: string;
  dateOfBirth?: string;
  isDeactivated?: boolean;
  phone?: string;
  email?: string;
} | null> {
  if (!db || !uid) return null;
  try {
    const snap = await getDoc(doc(db, 'pengguna', uid, 'private', 'kontak'));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      settingsJson: typeof d.settingsJson === 'string' ? d.settingsJson : undefined,
      dateOfBirth: typeof d.dateOfBirth === 'string' ? d.dateOfBirth : undefined,
      isDeactivated: typeof d.isDeactivated === 'boolean' ? d.isDeactivated : undefined,
      phone: typeof d.phone === 'string' ? d.phone : undefined,
      email: typeof d.email === 'string' ? d.email : undefined,
    };
  } catch {
    return null;
  }
}

export async function firebaseChangePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!auth?.currentUser) {
    throw new Error('Tidak ada sesi Firebase Auth aktif.');
  }
  const user = auth.currentUser;
  if (user.email) {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
  }
  await updatePassword(user, newPassword);
}

export async function firebaseDeleteAccountAndProfile(): Promise<void> {
  const user = auth?.currentUser;
  if (!user) return;
  if (db) {
    try {
      await deleteDoc(doc(db, 'pengguna', user.uid, 'private', 'kontak'));
    } catch {
      // ignore if absent
    }
    try {
      await deleteDoc(doc(db, 'pengguna', user.uid));
    } catch {
      // ignore if absent
    }
  }
  await deleteUser(user);
}

export async function saveLaporanDoc(report: ModerationReport): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const path = `laporan/${report.id}`;
  try {
    await setDoc(doc(db, 'laporan', report.id), {
      id: report.id,
      reporterId: auth.currentUser.uid,
      targetType: report.targetType,
      targetId: (report.targetId ?? '').slice(0, 120),
      targetTitle: report.targetTitle.slice(0, 200),
      category: report.category,
      description: report.description.slice(0, 2000),
      status: report.status,
      aiSummary: report.aiAssessment.summary.slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Fallback to local state if Firestore rules/session differ
  }
}

/* ============================================================================
 * COLLECTION: drivers/{uid} (Profil khusus Driver terpisah dari koleksi pengguna)
 * ============================================================================ */

function sanitizeExternalHttpUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return '';
  if (!/^https?:\/\//i.test(trimmed)) return '';
  return trimmed.slice(0, 500);
}

function sanitizeAvatarUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return isValidAvatarUrl(trimmed) ? trimmed : '';
}

export async function syncDriverProfileDoc(
  uid: string,
  profile: DriverProfileState
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== uid) return;
  const path = `drivers/${uid}`;
  try {
    const ref = doc(db, 'drivers', uid);
    const snap = await getDoc(ref);
    const operationalStatus: DriverOperationalStatus =
      profile.operationalStatus ?? (profile.isOnline ? 'ONLINE' : 'OFFLINE');
    const safeServiceTypes: DriverServiceType[] =
      profile.serviceTypes && profile.serviceTypes.length > 0
        ? profile.serviceTypes.slice(0, 6)
        : [profile.vehicleType === 'mobil' ? 'mobil' : 'ojek'];

    const isSafeVerificationForCreate =
      profile.verificationStatus === 'unregistered' ||
      profile.verificationStatus === 'pending' ||
      profile.verificationStatus === 'approved' ||
      profile.verificationStatus === 'rejected'
        ? profile.verificationStatus
        : 'unregistered';

    const publicPayload: Record<string, unknown> = {
      uid,
      fullName: (profile.fullName || 'Partner JIVLAY').slice(0, 80),
      city: (profile.city || 'Indonesia').slice(0, 80),
      avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
      vehicleType: profile.serviceClass || (profile.vehicleType === 'mobil' ? 'mobil' : 'motor'),
      vehicleModel: (profile.vehicleModel || '').slice(0, 80),
      plateNumber: (profile.plateNumber || '').slice(0, 24),
      serviceTypes: safeServiceTypes,
      verificationStatus: snap.exists()
        ? profile.verificationStatus
        : isSafeVerificationForCreate,
      operationalStatus:
        profile.verificationStatus === 'approved' &&
        profile.ethicsExamPassed === true &&
        profile.codeOfConductAccepted === true
          ? operationalStatus
          : 'OFFLINE',
      isOnline:
        profile.verificationStatus === 'approved' &&
        profile.ethicsExamPassed === true &&
        profile.codeOfConductAccepted === true
          ? Boolean(profile.isOnline)
          : false,
      rating: Number(profile.rating || 5),
      totalTrips: Math.max(0, Math.round(profile.totalTrips || 0)),
      aiVerified: Boolean(profile.aiVerified),
      ...(profile.aiVerifiedAt ? { aiVerifiedAt: profile.aiVerifiedAt.slice(0, 64) } : {}),
      ...(profile.aiVerificationSummary
        ? { aiVerificationSummary: profile.aiVerificationSummary.slice(0, 300) }
        : {}),
      ...(profile.stage2Status ? { stage2Status: profile.stage2Status } : {}),
      ...(profile.stage2DeadlineAt ? { stage2DeadlineAt: profile.stage2DeadlineAt.slice(0, 64) } : {}),
      ...(profile.stage2CompletedAt ? { stage2CompletedAt: profile.stage2CompletedAt.slice(0, 64) } : {}),
      ...(typeof profile.trainingScore === 'number'
        ? { trainingScore: Math.max(0, Math.min(100, Math.round(profile.trainingScore))) }
        : {}),
      ...(typeof profile.codeOfConductAccepted === 'boolean'
        ? { codeOfConductAccepted: profile.codeOfConductAccepted }
        : {}),
      ...(profile.codeOfConductAcceptedAt
        ? { codeOfConductAcceptedAt: profile.codeOfConductAcceptedAt.slice(0, 64) }
        : {}),
      ...(typeof profile.ethicsExamPassed === 'boolean'
        ? { ethicsExamPassed: profile.ethicsExamPassed }
        : {}),
      ...(typeof profile.ethicsExamScore === 'number'
        ? { ethicsExamScore: Math.max(0, Math.min(20, Math.round(profile.ethicsExamScore))) }
        : {}),
      ...(typeof profile.ethicsExamTotal === 'number'
        ? { ethicsExamTotal: Math.max(1, Math.min(20, Math.round(profile.ethicsExamTotal))) }
        : {}),
      ...(profile.ethicsExamPassedAt
        ? { ethicsExamPassedAt: profile.ethicsExamPassedAt.slice(0, 64) }
        : {}),
      ...(typeof profile.kespRequired === 'boolean' ? { kespRequired: profile.kespRequired } : {}),
      ...(profile.kespStatus ? { kespStatus: profile.kespStatus } : {}),
      ...(profile.kespDeadlineAt ? { kespDeadlineAt: profile.kespDeadlineAt.slice(0, 64) } : {}),
      updatedAt: serverTimestamp(),
    };

    if (!snap.exists()) {
      publicPayload.createdAt = serverTimestamp();
      await setDoc(ref, publicPayload);
    } else {
      await setDoc(ref, publicPayload, { merge: true });
    }

    // Isolate sensitive compliance numbers, bank info, emergency contact, & photo URLs into owner-only private subcollection
    const privateRef = doc(db, 'drivers', uid, 'private', 'dokumen');
    await setDoc(
      privateRef,
      {
        phone: (profile.phone || '').slice(0, 24),
        ktpNumber: (profile.ktpNumber || '').slice(0, 32),
        simNumber: (profile.simNumber || '').slice(0, 32),
        simType: (profile.simType || 'C').slice(0, 8),
        stnkPlateNumber: (profile.stnkPlateNumber || profile.plateNumber || '').slice(0, 24),
        vehicleYear: (profile.vehicleYear || '').slice(0, 8),
        serviceClass: (profile.serviceClass || profile.vehicleType || 'motor').slice(0, 24),
        bankName: (profile.bankName || '').slice(0, 60),
        bankAccountNumber: (profile.bankAccountNumber || '').slice(0, 32),
        bankAccountHolder: (profile.bankAccountHolder || '').slice(0, 80),
        emergencyContactName: (profile.emergencyContactName || '').slice(0, 80),
        emergencyContactRelation: (profile.emergencyContactRelation || '').slice(0, 40),
        emergencyContactPhone: (profile.emergencyContactPhone || '').slice(0, 24),
        ktpPhotoUrl: sanitizeExternalHttpUrl(profile.ktpPhotoUrl),
        simPhotoUrl: sanitizeExternalHttpUrl(profile.simPhotoUrl),
        stnkPhotoUrl: sanitizeExternalHttpUrl(profile.stnkPhotoUrl),
        skckPhotoUrl: sanitizeExternalHttpUrl(profile.skckPhotoUrl),
        kkPhotoUrl: sanitizeExternalHttpUrl(profile.kkPhotoUrl),
        emergencyContactKtpPhotoUrl: sanitizeExternalHttpUrl(profile.emergencyContactKtpPhotoUrl),
        kespPhotoUrl: sanitizeExternalHttpUrl(profile.kespPhotoUrl),
        vehicleSidePhotoUrl: sanitizeExternalHttpUrl(profile.vehicleSidePhotoUrl),
        vehiclePhotoUrl: sanitizeExternalHttpUrl(profile.vehiclePhotoUrl),
        stage2AiSummary: (profile.stage2AiSummary || '').slice(0, 300),
        rejectionReason: (profile.rejectionReason || '').slice(0, 300),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    // Keep driver_vehicles synchronized alongside driver profile
    if (profile.plateNumber || profile.vehicleModel) {
      await syncDriverVehicleDoc(uid, profile);
    }
    // Keep driver_verifications synchronized when verification is pending
    if (profile.verificationStatus === 'pending') {
      await submitDriverVerificationDoc(uid, profile);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitDriverVerificationDoc(
  uid: string,
  profile: DriverProfileState
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== uid) return;
  const path = `driver_verifications/${uid}`;
  try {
    const ref = doc(db, 'driver_verifications', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      // driver_verifications updates are restricted to admins once created
      return;
    }
    await setDoc(ref, {
      driverId: uid,
      fullName: (profile.fullName || 'Partner JIVLAY').slice(0, 80),
      city: (profile.city || 'Indonesia').slice(0, 80),
      vehicleType: profile.vehicleType === 'mobil' ? 'mobil' : 'motor',
      vehicleModel: (profile.vehicleModel || '').slice(0, 80),
      plateNumber: (profile.plateNumber || '').slice(0, 24),
      phone: (profile.phone || '').slice(0, 24),
      ktpNumber: (profile.ktpNumber || '').slice(0, 32),
      simNumber: (profile.simNumber || '').slice(0, 32),
      ktpPhotoUrl: sanitizeExternalHttpUrl(profile.ktpPhotoUrl),
      simPhotoUrl: sanitizeExternalHttpUrl(profile.simPhotoUrl),
      stnkPhotoUrl: sanitizeExternalHttpUrl(profile.stnkPhotoUrl),
      skckPhotoUrl: sanitizeExternalHttpUrl(profile.skckPhotoUrl),
      vehiclePhotoUrl: sanitizeExternalHttpUrl(profile.vehiclePhotoUrl),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn(`Sinkronisasi ${path} gagal:`, error);
  }
}

export function subscribeDriverVerificationStatus(
  uid: string,
  onUpdate: (status: DriverVerificationStatus, rejectionReason?: string) => void
): () => void {
  if (!db || !uid) return () => {};
  const ref = doc(db, 'driver_verifications', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      const raw = d.status;
      if (raw === 'pending' || raw === 'approved' || raw === 'rejected') {
        onUpdate(raw, typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined);
      }
    },
    (error) => {
      console.warn('Listener driver_verifications error:', error);
    }
  );
}

export async function syncCustomerProfileDoc(
  uid: string,
  profile: {
    name?: string;
    username?: string;
    location?: string;
    provinsi_id?: number | null;
    provinsi_nama?: string;
    kota_id?: number | null;
    kota_nama?: string;
    kecamatan_id?: number | null;
    kecamatan_nama?: string;
    phone?: string;
    avatarUrl?: string;
  }
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== uid) return;
  const path = `customers/${uid}`;
  try {
    const ref = doc(db, 'customers', uid);
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      uid,
      updatedAt: serverTimestamp(),
    };
    if (profile.name !== undefined) payload.name = profile.name.slice(0, 80);
    if (profile.username !== undefined) payload.username = profile.username.slice(0, 40);
    if (profile.location !== undefined) payload.location = profile.location.slice(0, 200);
    if (profile.provinsi_id !== undefined) payload.provinsi_id = profile.provinsi_id ?? null;
    if (profile.provinsi_nama !== undefined) payload.provinsi_nama = (profile.provinsi_nama ?? '').slice(0, 160);
    if (profile.kota_id !== undefined) payload.kota_id = profile.kota_id ?? null;
    if (profile.kota_nama !== undefined) payload.kota_nama = (profile.kota_nama ?? '').slice(0, 160);
    if (profile.kecamatan_id !== undefined) payload.kecamatan_id = profile.kecamatan_id ?? null;
    if (profile.kecamatan_nama !== undefined) payload.kecamatan_nama = (profile.kecamatan_nama ?? '').slice(0, 160);
    if (profile.phone !== undefined) payload.phone = profile.phone.slice(0, 24);
    if (profile.avatarUrl !== undefined) {
      const safeAvatar = sanitizeAvatarUrl(profile.avatarUrl);
      if (safeAvatar || profile.avatarUrl === '') {
        payload.avatarUrl = safeAvatar;
      }
    }
    if (!snap.exists()) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      await setDoc(ref, payload, { merge: true });
    }
  } catch (error) {
    console.warn(`Sinkronisasi ${path} gagal:`, error);
  }
}

export async function loadDriverProfileDoc(
  uid: string
): Promise<Partial<DriverProfileState> | null> {
  if (!db || !uid) return null;
  try {
    const snap = await getDoc(doc(db, 'drivers', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    let priv: Record<string, unknown> | null = null;
    try {
      const privSnap = await getDoc(doc(db, 'drivers', uid, 'private', 'dokumen'));
      if (privSnap.exists()) {
        priv = privSnap.data() as Record<string, unknown>;
      }
    } catch {
      priv = null;
    }

    const verifRaw = d.verificationStatus;
    const verificationStatus: DriverVerificationStatus =
      verifRaw === 'pending' || verifRaw === 'approved' || verifRaw === 'rejected'
        ? verifRaw
        : 'unregistered';

    const opRaw = d.operationalStatus;
    const operationalStatus: DriverOperationalStatus =
      opRaw === 'ONLINE' || opRaw === 'ON_TRIP' ? opRaw : 'OFFLINE';

    const validServiceClasses = new Set([
      'motor',
      'mobil_l',
      'mobil_xl',
      'pickup_bak',
      'pickup_box',
      'mobil_van',
      'engkel',
      'van_besar',
    ]);
    const rawVehicleType = typeof d.vehicleType === 'string' ? d.vehicleType : 'motor';
    const serviceClass = validServiceClasses.has(rawVehicleType)
      ? (rawVehicleType as DriverProfileState['serviceClass'])
      : typeof priv?.serviceClass === 'string' && validServiceClasses.has(priv.serviceClass)
        ? (priv.serviceClass as DriverProfileState['serviceClass'])
        : undefined;

    return {
      userId: uid,
      fullName: typeof d.fullName === 'string' ? d.fullName : undefined,
      city: typeof d.city === 'string' ? d.city : undefined,
      avatarUrl: typeof d.avatarUrl === 'string' && d.avatarUrl ? d.avatarUrl : undefined,
      vehicleType: rawVehicleType === 'motor' ? 'motor' : rawVehicleType === 'mobil' || Boolean(serviceClass && serviceClass !== 'motor') ? 'mobil' : 'motor',
      serviceClass,
      vehicleModel: typeof d.vehicleModel === 'string' ? d.vehicleModel : undefined,
      plateNumber: typeof d.plateNumber === 'string' ? d.plateNumber : undefined,
      serviceTypes: Array.isArray(d.serviceTypes)
        ? (d.serviceTypes.filter(
            (s): s is DriverServiceType =>
              s === 'ojek' || s === 'mobil' || s === 'courier' || s === 'food'
          ))
        : undefined,
      verificationStatus,
      operationalStatus,
      isOnline: Boolean(d.isOnline) && verificationStatus === 'approved',
      rating: typeof d.rating === 'number' ? d.rating : undefined,
      totalTrips: typeof d.totalTrips === 'number' ? d.totalTrips : undefined,
      aiVerified: typeof d.aiVerified === 'boolean' ? d.aiVerified : undefined,
      aiVerifiedAt: typeof d.aiVerifiedAt === 'string' ? d.aiVerifiedAt : undefined,
      aiVerificationSummary:
        typeof d.aiVerificationSummary === 'string' ? d.aiVerificationSummary : undefined,
      stage2Status:
        d.stage2Status === 'complete' || d.stage2Status === 'locked' || d.stage2Status === 'pending'
          ? d.stage2Status
          : undefined,
      stage2DeadlineAt: typeof d.stage2DeadlineAt === 'string' ? d.stage2DeadlineAt : undefined,
      stage2CompletedAt: typeof d.stage2CompletedAt === 'string' ? d.stage2CompletedAt : undefined,
      trainingScore: typeof d.trainingScore === 'number' ? d.trainingScore : undefined,
      codeOfConductAccepted:
        typeof d.codeOfConductAccepted === 'boolean' ? d.codeOfConductAccepted : undefined,
      codeOfConductAcceptedAt:
        typeof d.codeOfConductAcceptedAt === 'string' ? d.codeOfConductAcceptedAt : undefined,
      ethicsExamPassed: typeof d.ethicsExamPassed === 'boolean' ? d.ethicsExamPassed : undefined,
      ethicsExamScore: typeof d.ethicsExamScore === 'number' ? d.ethicsExamScore : undefined,
      ethicsExamTotal: typeof d.ethicsExamTotal === 'number' ? d.ethicsExamTotal : undefined,
      ethicsExamPassedAt:
        typeof d.ethicsExamPassedAt === 'string' ? d.ethicsExamPassedAt : undefined,
      kespRequired: typeof d.kespRequired === 'boolean' ? d.kespRequired : undefined,
      kespStatus:
        d.kespStatus === 'complete' || d.kespStatus === 'pending' || d.kespStatus === 'not_required'
          ? d.kespStatus
          : undefined,
      kespDeadlineAt: typeof d.kespDeadlineAt === 'string' ? d.kespDeadlineAt : undefined,
      phone: typeof priv?.phone === 'string' ? priv.phone : undefined,
      ktpNumber: typeof priv?.ktpNumber === 'string' ? priv.ktpNumber : undefined,
      simNumber: typeof priv?.simNumber === 'string' ? priv.simNumber : undefined,
      stnkPlateNumber: typeof priv?.stnkPlateNumber === 'string' ? priv.stnkPlateNumber : undefined,
      vehicleYear: typeof priv?.vehicleYear === 'string' ? priv.vehicleYear : undefined,
      bankName: typeof priv?.bankName === 'string' ? priv.bankName : undefined,
      bankAccountNumber:
        typeof priv?.bankAccountNumber === 'string' ? priv.bankAccountNumber : undefined,
      bankAccountHolder:
        typeof priv?.bankAccountHolder === 'string' ? priv.bankAccountHolder : undefined,
      emergencyContactName:
        typeof priv?.emergencyContactName === 'string' ? priv.emergencyContactName : undefined,
      emergencyContactRelation:
        typeof priv?.emergencyContactRelation === 'string'
          ? priv.emergencyContactRelation
          : undefined,
      emergencyContactPhone:
        typeof priv?.emergencyContactPhone === 'string' ? priv.emergencyContactPhone : undefined,
      ktpPhotoUrl:
        typeof priv?.ktpPhotoUrl === 'string' && priv.ktpPhotoUrl ? priv.ktpPhotoUrl : undefined,
      simPhotoUrl:
        typeof priv?.simPhotoUrl === 'string' && priv.simPhotoUrl ? priv.simPhotoUrl : undefined,
      stnkPhotoUrl:
        typeof priv?.stnkPhotoUrl === 'string' && priv.stnkPhotoUrl ? priv.stnkPhotoUrl : undefined,
      skckPhotoUrl:
        typeof priv?.skckPhotoUrl === 'string' && priv.skckPhotoUrl ? priv.skckPhotoUrl : undefined,
      kkPhotoUrl:
        typeof priv?.kkPhotoUrl === 'string' && priv.kkPhotoUrl ? priv.kkPhotoUrl : undefined,
      emergencyContactKtpPhotoUrl:
        typeof priv?.emergencyContactKtpPhotoUrl === 'string' && priv.emergencyContactKtpPhotoUrl
          ? priv.emergencyContactKtpPhotoUrl
          : undefined,
      kespPhotoUrl:
        typeof priv?.kespPhotoUrl === 'string' && priv.kespPhotoUrl ? priv.kespPhotoUrl : undefined,
      vehicleSidePhotoUrl:
        typeof priv?.vehicleSidePhotoUrl === 'string' && priv.vehicleSidePhotoUrl
          ? priv.vehicleSidePhotoUrl
          : undefined,
      vehiclePhotoUrl:
        typeof priv?.vehiclePhotoUrl === 'string' && priv.vehiclePhotoUrl
          ? priv.vehiclePhotoUrl
          : undefined,
      stage2AiSummary:
        typeof priv?.stage2AiSummary === 'string' && priv.stage2AiSummary
          ? priv.stage2AiSummary
          : undefined,
      rejectionReason:
        typeof priv?.rejectionReason === 'string' && priv.rejectionReason
          ? priv.rejectionReason
          : undefined,
    };
  } catch {
    return null;
  }
}

/* ============================================================================
 * COLLECTIONS: videos, shares, followers, driver_vehicles, trips, trip_tracking, user_settings
 * (Strictly App JIVLAY operational collections — NO Finance/Admin ledgers here)
 * ============================================================================ */

export function subscribeVideosFeed(onUpdate: (videos: ShortVideo[]) => void): () => void {
  if (!db) return () => {};
  const q = query(collection(db, 'videos'), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: ShortVideo[] = [];
      for (const docSnap of snap.docs) {
        const d = docSnap.data() as Record<string, unknown>;
        const rawVideoUrl = [d.localVideoUrl, d.videoUrl, d.video_url, d.storageUrl]
          .find((val): val is string => typeof val === 'string' && val.trim().length > 0)
          ?.trim();
        if (!rawVideoUrl) {
          continue;
        }
        const sceneRaw = d.visualScene;
        const visualScene: ShortVideo['visualScene'] =
          sceneRaw === 'city' ||
          sceneRaw === 'alpine' ||
          sceneRaw === 'studio' ||
          sceneRaw === 'aurora' ||
          sceneRaw === 'custom'
            ? sceneRaw
            : 'aurora';
        const privacyRaw = d.privacy;
        const privacy: ShortVideo['privacy'] =
          privacyRaw === 'Pengikut' || privacyRaw === 'Pribadi' ? privacyRaw : 'Publik';

        items.push({
          id: docSnap.id,
          creatorId: typeof d.creatorId === 'string' ? d.creatorId : 'user-me',
          title: typeof d.title === 'string' ? d.title : 'Video JIVLAY',
          caption: typeof d.caption === 'string' ? d.caption : '',
          audioTitle: typeof d.audioTitle === 'string' ? d.audioTitle : 'Audio Asli · JIVLAY',
          durationSec: typeof d.durationSec === 'number' ? d.durationSec : 15,
          thumbnailUrl: typeof d.thumbnailUrl === 'string' && d.thumbnailUrl.trim() ? d.thumbnailUrl.trim() : undefined,
          localVideoUrl: rawVideoUrl,
          visualScene,
          privacy,
          likes: typeof d.likes === 'number' ? d.likes : 0,
          isLiked: false,
          isSaved: false,
          shares: typeof d.shares === 'number' ? d.shares : 0,
          views: typeof d.views === 'number' ? d.views : 0,
          comments: [],
          createdAt: formatFirestoreTime(d.createdAt),
        });
      }
      onUpdate(items);
    },
    () => {
      onUpdate([]);
    }
  );
}

export async function createVideoDoc(video: ShortVideo): Promise<void> {
  if (!db || !auth?.currentUser) return;
  try {
    await setDoc(doc(db, 'videos', video.id), {
      creatorId: auth.currentUser.uid,
      title: video.title.slice(0, 120),
      caption: video.caption.slice(0, 500),
      audioTitle: (video.audioTitle || 'Audio Asli · JIVLAY').slice(0, 120),
      durationSec: Math.min(60, Math.max(1, Math.round(video.durationSec))),
      thumbnailUrl: sanitizeExternalHttpUrl(video.thumbnailUrl),
      localVideoUrl: sanitizeExternalHttpUrl(video.localVideoUrl),
      visualScene: video.visualScene,
      privacy: video.privacy,
      likes: 0,
      shares: 0,
      views: 1,
      moderationStatus: 'approved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Graceful fallback to local feed if offline or rules differ
  }
}

export async function updateVideoEngagementDoc(
  videoId: string,
  delta: { likes?: number; shares?: number; views?: number }
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof delta.likes === 'number' && delta.likes !== 0) payload.likes = increment(delta.likes);
    if (typeof delta.shares === 'number' && delta.shares !== 0) payload.shares = increment(delta.shares);
    if (typeof delta.views === 'number' && delta.views !== 0) payload.views = increment(delta.views);
    await updateDoc(doc(db, 'videos', videoId), payload);
  } catch {
    // Ignore if video is local-only demo item
  }
}

export async function getCurrentUserIdToken(): Promise<string | null> {
  if (!auth?.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

const OWNER_ADMIN_EMAIL = 'alibinsukardi72@gmail.com';

export async function checkIsCurrentUserAdmin(): Promise<boolean> {
  const user = auth?.currentUser;
  if (!user) return false;
  if (user.emailVerified && user.email?.toLowerCase() === OWNER_ADMIN_EMAIL) {
    return true;
  }
  if (!db) return false;
  try {
    const snap = await getDoc(doc(db, 'admin_users', user.uid));
    return snap.exists() && snap.data()?.status === 'active';
  } catch {
    return false;
  }
}

export async function getCurrentUserAdminRole(): Promise<
  'super_admin' | 'moderator' | 'other' | null
> {
  const user = auth?.currentUser;
  if (!user) return null;
  if (user.emailVerified && user.email?.toLowerCase() === OWNER_ADMIN_EMAIL) {
    return 'super_admin';
  }
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, 'admin_users', user.uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data?.status !== 'active') return null;
    if (data?.role === 'super_admin') return 'super_admin';
    if (data?.role === 'moderator') return 'moderator';
    return 'other';
  } catch {
    return null;
  }
}

export async function recordShareEventDoc(
  targetType: 'post' | 'video',
  targetId: string,
  channel = 'link'
): Promise<void> {
  if (!db || !auth?.currentUser || !targetId) return;
  try {
    await addDoc(collection(db, 'shares'), {
      userId: auth.currentUser.uid,
      targetType,
      targetId: targetId.slice(0, 128),
      channel: channel.slice(0, 32),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking telemetry fallback
  }
}

export async function deleteVideoViaApi(
  videoId: string
): Promise<{ ok: boolean; status: number; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk menghapus video.' };
  }
  try {
    const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal menghapus video.',
      };
    }
    return { ok: true, status: res.status, message: data.message };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function editVideoCaptionViaApi(
  videoId: string,
  caption: string,
  title?: string
): Promise<{ ok: boolean; status: number; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk mengedit video.' };
  }
  try {
    const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ caption, title }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal menyimpan caption video.',
      };
    }
    return { ok: true, status: res.status, message: data.message };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function reportVideoViaApi(payload: {
  videoId: string;
  reason: string;
  details?: string;
  videoTitle?: string;
  creatorId?: string;
}): Promise<{ ok: boolean; status: number; reportId?: string; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk mengirim laporan.' };
  }
  try {
    const res = await fetch(`/api/videos/${encodeURIComponent(payload.videoId)}/report`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reason: payload.reason,
        details: payload.details ?? '',
        videoTitle: payload.videoTitle ?? '',
        creatorId: payload.creatorId ?? '',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      reportId?: string;
      message?: string;
    };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal mengirim laporan video.',
      };
    }
    return { ok: true, status: res.status, reportId: data.reportId, message: data.message };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function deletePostViaApi(
  postId: string
): Promise<{ ok: boolean; status: number; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk menghapus postingan.' };
  }
  try {
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal menghapus postingan.',
      };
    }
    return { ok: true, status: res.status, message: data.message };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function editPostContentViaApi(
  postId: string,
  content: string
): Promise<{ ok: boolean; status: number; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk mengedit postingan.' };
  }
  try {
    const res = await fetch(`/api/posts/${encodeURIComponent(postId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ content }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal menyimpan perubahan postingan.',
      };
    }
    return { ok: true, status: res.status, message: data.message };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function reportContentViaApi(payload: {
  targetType: 'post' | 'video' | 'user' | 'comment';
  targetId: string;
  reason: string;
  details?: string;
  targetTitle?: string;
  targetAuthorId?: string;
}): Promise<{ ok: boolean; status: number; reportId?: string; message?: string }> {
  const token = await getCurrentUserIdToken();
  if (!token) {
    return { ok: false, status: 401, message: 'Silakan masuk terlebih dahulu untuk mengirim laporan.' };
  }
  try {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        targetType: payload.targetType,
        targetId: payload.targetId,
        reason: payload.reason,
        details: payload.details ?? '',
        targetTitle: payload.targetTitle ?? '',
        targetAuthorId: payload.targetAuthorId ?? '',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      reportId?: string;
      message?: string;
    };
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        status: res.status,
        message: data.message || 'Gagal mengirim laporan.',
      };
    }
    return { ok: true, status: res.status, reportId: data.reportId, message: data.message };
  } catch {
    return { ok: false, status: 0, message: 'Koneksi ke server gagal. Periksa internet Anda.' };
  }
}

export async function toggleFollowerDoc(
  targetUserId: string,
  shouldFollow: boolean
): Promise<void> {
  if (!db || !auth?.currentUser || !targetUserId || targetUserId === auth.currentUser.uid) return;
  const followId = `${auth.currentUser.uid}_${targetUserId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  try {
    const ref = doc(db, 'followers', followId);
    if (shouldFollow) {
      await setDoc(ref, {
        followerId: auth.currentUser.uid,
        targetUserId,
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch {
    // Ignore if target is local demo profile
  }
}

export async function syncDriverVehicleDoc(
  uid: string,
  profile: DriverProfileState
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== uid) return;
  const vehicleId = `veh_${uid}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  try {
    await setDoc(
      doc(db, 'driver_vehicles', vehicleId),
      {
        driverId: uid,
        vehicleType: profile.serviceClass || (profile.vehicleType === 'mobil' ? 'mobil' : 'motor'),
        vehicleModel: (profile.vehicleModel || '').slice(0, 80),
        vehicleYear: (profile.vehicleYear || '').slice(0, 8),
        plateNumber: (profile.plateNumber || '').slice(0, 24),
        stnkPhotoUrl: sanitizeExternalHttpUrl(profile.stnkPhotoUrl),
        vehiclePhotoUrl: sanitizeExternalHttpUrl(profile.vehiclePhotoUrl),
        serviceTypes: (profile.serviceTypes ?? []).slice(0, 6),
        isActive: profile.verificationStatus === 'approved',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking vehicle sync
  }
}

export async function createTripOrderDoc(
  booking: RideBooking,
  customerName: string
): Promise<void> {
  if (!db || !auth?.currentUser) {
    throw new Error('Silakan masuk ke akun Firebase terlebih dahulu untuk membuat order.');
  }
  const tripId = booking.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `trips/${tripId}`;
  try {
    await setDoc(doc(db, 'trips', tripId), {
      orderCode: tripId.toUpperCase().slice(0, 24),
      serviceType: (booking.serviceCode || (booking.type === 'ojek' ? 'motor' : 'mobil')).slice(0, 40),
      customerId: auth.currentUser.uid,
      customerName: customerName.slice(0, 80),
      customerPhone: (booking.customerPhone || '').slice(0, 32),
      driverId: booking.driverUid || '',
      driverName: (booking.driverName || '').slice(0, 80),
      driverPhone: (booking.driverPhone || '').slice(0, 32),
      status: 'searching_driver',
      vehicleLabel: (booking.vehicleLabel || '').slice(0, 60),
      paymentMethod: booking.paymentMethod || 'Tunai',
      paymentStatus: booking.paymentStatus === 'PAID' ? 'paid' : 'pending',
      paymentSubProvider: (booking.paymentSubProvider || '').slice(0, 40),
      virtualAccountNumber: (booking.virtualAccountNumber || '').slice(0, 40),
      fareAmount: Math.max(0, Math.round(booking.estimatedFare || 0)),
      normalFare: Math.max(0, Math.round(booking.normalFare ?? booking.estimatedFare ?? 0)),
      surgePercent: Math.max(0, Math.round(booking.surgePercent || 0)),
      surgeLabel: (booking.surgeLabel || '').slice(0, 120),
      surgeBonus: Math.max(0, Math.round(booking.surgeBonus || 0)),
      pickupLabel: booking.pickup.slice(0, 160),
      destinationLabel: booking.destination.slice(0, 160),
      pickupLat: booking.pickupCoords?.lat ?? 0,
      pickupLng: booking.pickupCoords?.lng ?? 0,
      destLat: booking.destinationCoords?.lat ?? 0,
      destLng: booking.destinationCoords?.lng ?? 0,
      distanceKm: Number(booking.distanceKm || 0),
      etaMinutes: Math.max(0, Math.round(booking.etaMinutes || 0)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createPaymentRecordDoc(
  booking: RideBooking,
  customerName: string
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const tripId = booking.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `payments/${tripId}`;
  const normalizedMethod = (() => {
    const m = booking.paymentMethod || 'Tunai';
    if (m === 'Tunai' || m === 'QRIS' || m === 'Transfer Bank' || m === 'E-Wallet' || m === 'Saldo JIVPay') {
      return m;
    }
    return 'Tunai';
  })();
  try {
    await setDoc(doc(db, 'payments', tripId), {
      orderRef: tripId.toUpperCase().slice(0, 24),
      tripId,
      serviceType: (booking.serviceCode || (booking.type === 'ojek' ? 'motor' : 'mobil')).slice(0, 40),
      vehicleLabel: (booking.vehicleLabel || '').slice(0, 80),
      customerId: auth.currentUser.uid,
      customerName: customerName.slice(0, 80),
      driverId: (booking.driverUid || '').slice(0, 128),
      driverName: (booking.driverName || '').slice(0, 80),
      amount: Math.max(0, Math.round(booking.estimatedFare || 0)),
      method: normalizedMethod,
      subProvider: (booking.paymentSubProvider || '').slice(0, 40),
      virtualAccountNumber: (booking.virtualAccountNumber || '').slice(0, 40),
      status: booking.paymentStatus === 'PAID' ? 'paid' : 'pending',
      txType: 'order_payment',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function assignTripDriverDoc(
  tripIdRaw: string,
  driverId: string,
  driverName: string,
  driverPhone?: string,
  driverPhotoUrl?: string
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const tripId = tripIdRaw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  try {
    const safePhoto =
      typeof driverPhotoUrl === 'string' &&
      driverPhotoUrl.trim() &&
      !driverPhotoUrl.startsWith('blob:') &&
      driverPhotoUrl.length <= 180_000
        ? driverPhotoUrl.trim()
        : '';
    await updateDoc(doc(db, 'trips', tripId), {
      driverId: driverId.slice(0, 128),
      driverName: driverName.slice(0, 80),
      driverPhone: (driverPhone || '').slice(0, 32),
      ...(safePhoto ? { driverPhotoUrl: safePhoto } : {}),
      status: 'active',
      driverTripStage: 'ORDER_ACCEPTED',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `trips/${tripId}`);
  }
  try {
    await updateDoc(doc(db, 'payments', tripId), {
      driverId: driverId.slice(0, 128),
      driverName: driverName.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking if payment doc hasn't been created yet
  }
}

export async function updateTripOrderStatusDoc(
  tripIdRaw: string,
  status: 'new' | 'searching_driver' | 'active' | 'completed' | 'cancelled' | 'disputed',
  extra?: { rating?: number; review?: string; driverTripStage?: DriverTripStage }
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const tripId = tripIdRaw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `trips/${tripId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof extra?.rating === 'number') payload.customerRating = extra.rating;
    if (typeof extra?.review === 'string') payload.customerReview = extra.review.slice(0, 300);
    if (typeof extra?.driverTripStage === 'string') payload.driverTripStage = extra.driverTripStage;
    await updateDoc(doc(db, 'trips', tripId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTripPaymentStatusDoc(
  tripIdRaw: string,
  paymentStatus: 'pending' | 'paid'
): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const tripId = tripIdRaw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `trips/${tripId}`;
  try {
    await updateDoc(doc(db, 'trips', tripId), {
      paymentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  try {
    await updateDoc(doc(db, 'payments', tripId), {
      status: paymentStatus,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking if legacy trip has no payment record
  }
}

function mapTripDocToRideBooking(id: string, d: Record<string, unknown>): RideBooking {
  const statusRaw = String(d.status || 'searching_driver');
  const rawStage =
    typeof d.driverTripStage === 'string'
      ? (d.driverTripStage as DriverTripStage)
      : undefined;
  const status: RideBooking['status'] =
    statusRaw === 'completed' || rawStage === 'TRIP_COMPLETED'
      ? 'Selesai'
      : rawStage === 'PASSENGER_PICKED_UP' ||
          rawStage === 'ON_TRIP' ||
          rawStage === 'ARRIVED_AT_DESTINATION' ||
          rawStage === 'PAYMENT_PENDING' ||
          rawStage === 'PAYMENT_CONFIRMED'
        ? 'Dalam Perjalanan'
        : rawStage === 'ORDER_ACCEPTED' ||
            rawStage === 'GOING_TO_PICKUP' ||
            rawStage === 'ARRIVED_AT_PICKUP' ||
            statusRaw === 'heading_to_pickup'
          ? 'Menuju Jemput'
          : statusRaw === 'active'
            ? 'Menuju Jemput'
            : 'Mencari Pengemudi';
  const rawService = typeof d.serviceType === 'string' ? d.serviceType : 'motor';
  const isMobil = rawService !== 'motor' && rawService !== 'ojek' && rawService !== 'jivfood' && rawService !== 'jivkurir';
  return {
    id,
    type: isMobil ? 'mobil' : 'ojek',
    serviceCode: rawService,
    mode: 'LIVE',
    gpsSource: 'DEVICE_GPS',
    billingStatus: 'LIVE_READY',
    pickup: typeof d.pickupLabel === 'string' ? d.pickupLabel : '-',
    destination: typeof d.destinationLabel === 'string' ? d.destinationLabel : '-',
    vehicleLabel: typeof d.vehicleLabel === 'string' ? d.vehicleLabel : (isMobil ? 'Mobil' : 'Ojek Motor'),
    estimatedFare: typeof d.fareAmount === 'number' ? d.fareAmount : 0,
    normalFare: typeof d.normalFare === 'number' ? d.normalFare : undefined,
    surgePercent: typeof d.surgePercent === 'number' ? d.surgePercent : 0,
    surgeLabel: typeof d.surgeLabel === 'string' ? d.surgeLabel : undefined,
    surgeBonus: typeof d.surgeBonus === 'number' ? d.surgeBonus : 0,
    distanceKm: typeof d.distanceKm === 'number' ? d.distanceKm : 0,
    etaMinutes: typeof d.etaMinutes === 'number' ? d.etaMinutes : 5,
    driverName: typeof d.driverName === 'string' && d.driverName ? d.driverName : 'Menunggu Partner',
    driverUid: typeof d.driverId === 'string' && d.driverId ? d.driverId : undefined,
    driverPhone:
      typeof d.driverPhone === 'string' && d.driverPhone.trim()
        ? d.driverPhone.trim()
        : undefined,
    driverPhotoUrl:
      typeof d.driverPhotoUrl === 'string' && d.driverPhotoUrl.trim()
        ? d.driverPhotoUrl.trim()
        : undefined,
    customerName:
      typeof d.customerName === 'string' && d.customerName.trim()
        ? d.customerName.trim()
        : undefined,
    customerPhone:
      typeof d.customerPhone === 'string' && d.customerPhone.trim()
        ? d.customerPhone.trim()
        : undefined,
    driverRating: typeof d.customerRating === 'number' ? d.customerRating : 5,
    plateNumber: typeof d.plateNumber === 'string' ? d.plateNumber : '-',
    vehicleModel: typeof d.vehicleModel === 'string' ? d.vehicleModel : (isMobil ? 'Mobil' : 'Motor'),
    pickupCoords:
      typeof d.pickupLat === 'number' && typeof d.pickupLng === 'number' && (d.pickupLat !== 0 || d.pickupLng !== 0)
        ? { lat: d.pickupLat, lng: d.pickupLng }
        : undefined,
    destinationCoords:
      typeof d.destLat === 'number' && typeof d.destLng === 'number' && (d.destLat !== 0 || d.destLng !== 0)
        ? { lat: d.destLat, lng: d.destLng }
        : undefined,
    status,
    userRating: typeof d.customerRating === 'number' ? d.customerRating : undefined,
    userReview: typeof d.customerReview === 'string' ? d.customerReview : undefined,
    driverTripStage: rawStage,
    paymentMethod:
      typeof d.paymentMethod === 'string' && d.paymentMethod
        ? (d.paymentMethod as RideBooking['paymentMethod'])
        : undefined,
    paymentStatus:
      String(d.paymentStatus || '').toLowerCase() === 'paid' ? 'PAID' : 'PENDING',
    paymentSubProvider:
      typeof d.paymentSubProvider === 'string' && d.paymentSubProvider
        ? d.paymentSubProvider
        : undefined,
    virtualAccountNumber:
      typeof d.virtualAccountNumber === 'string' && d.virtualAccountNumber
        ? d.virtualAccountNumber
        : undefined,
    createdAt: formatFirestoreTime(d.createdAt),
  };
}

export function subscribeCustomerTrips(
  customerId: string,
  onUpdate: (orders: RideBooking[]) => void
): () => void {
  if (!db || !customerId) return () => {};
  const q = query(
    collection(db, 'trips'),
    where('customerId', '==', customerId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((docSnap) =>
        mapTripDocToRideBooking(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      onUpdate(list);
    },
    (error) => {
      console.warn('Listener trips (customer) error:', error);
    }
  );
}

export function subscribeDriverTrips(
  driverId: string,
  onUpdate: (orders: RideBooking[], newlyAddedIds: string[]) => void
): () => void {
  if (!db || !driverId) return () => {};
  const listenerStartedAtMs = Date.now();
  let hasServerBaseline = false;
  const q = query(
    collection(db, 'trips'),
    where('driverId', '==', driverId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((docSnap) =>
        mapTripDocToRideBooking(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      const newlyAddedIds: string[] = [];
      if (!hasServerBaseline) {
        if (!snap.metadata.fromCache) {
          hasServerBaseline = true;
        }
      } else {
        snap.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          if (change.doc.metadata.hasPendingWrites) return;
          const d = change.doc.data() as Record<string, unknown>;
          const createdAtRaw = d.createdAt;
          let createdAtMs = 0;
          if (
            createdAtRaw &&
            typeof createdAtRaw === 'object' &&
            typeof (createdAtRaw as { toMillis?: () => number }).toMillis === 'function'
          ) {
            createdAtMs = (createdAtRaw as { toMillis: () => number }).toMillis();
          }
          if (createdAtMs >= listenerStartedAtMs - 10_000) {
            newlyAddedIds.push(change.doc.id);
          }
        });
      }
      onUpdate(list, newlyAddedIds);
    },
    (error) => {
      console.warn('Listener trips (driver) error:', error);
    }
  );
}

export async function syncDriverTrackingDoc(
  tripIdRaw: string,
  driverId: string,
  lat: number,
  lng: number,
  speedKmh = 0
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== driverId) return;
  const tripId = tripIdRaw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  try {
    await setDoc(
      doc(db, 'trip_tracking', tripId),
      {
        tripId,
        driverId,
        lat,
        lng,
        speedKmh: Math.max(0, Number(speedKmh || 0)),
        routeDeviation: false,
        isDelayed: false,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Ignore transient GPS write errors
  }
}

export async function saveUserSettingsDoc(
  uid: string,
  settings: Record<string, unknown>
): Promise<void> {
  if (!db || !auth?.currentUser || auth.currentUser.uid !== uid) return;
  try {
    await setDoc(
      doc(db, 'user_settings', uid),
      {
        uid,
        language: typeof settings.language === 'string' ? settings.language : 'id',
        themeMode: typeof settings.themeMode === 'string' ? settings.themeMode : 'light',
        autoDetectLanguage: Boolean(settings.autoDetectLanguage),
        saveWatchHistory: settings.saveWatchHistory !== false,
        hideActiveStatus: Boolean(settings.hideActiveStatus),
        showActivityStatus: settings.showActivityStatus !== false,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking user settings sync
  }
}

export async function loadUserSettingsDoc(
  uid: string
): Promise<Record<string, unknown> | null> {
  if (!db || !uid) return null;
  try {
    const snap = await getDoc(doc(db, 'user_settings', uid));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export type ServiceRateKey =
  | 'motor'
  | 'mobil_l'
  | 'mobil_xl'
  | 'jivkurir'
  | 'jivfood'
  | 'pickup_bak'
  | 'pickup_box'
  | 'mobil_van'
  | 'engkel'
  | 'van_besar';

export interface ServiceRate {
  perKm: number;
  minFare: number;
}

export const ORDERED_SERVICE_PRICING_LIST: {
  id: ServiceRateKey;
  label: string;
  defaultPerKm: number;
  defaultMinFare: number;
}[] = [
  { id: 'motor', label: 'Motor', defaultPerKm: 2600, defaultMinFare: 13000 },
  { id: 'mobil_l', label: 'Mobil L', defaultPerKm: 5000, defaultMinFare: 15000 },
  { id: 'mobil_xl', label: 'Mobil XL', defaultPerKm: 6000, defaultMinFare: 18000 },
  { id: 'jivkurir', label: 'JIVKurir', defaultPerKm: 2300, defaultMinFare: 9200 },
  { id: 'jivfood', label: 'JIVFood', defaultPerKm: 2300, defaultMinFare: 9200 },
  { id: 'pickup_bak', label: 'Pickup Bak', defaultPerKm: 3800, defaultMinFare: 95000 },
  { id: 'pickup_box', label: 'Pickup Box', defaultPerKm: 3800, defaultMinFare: 124000 },
  { id: 'mobil_van', label: 'Mobil Van', defaultPerKm: 3700, defaultMinFare: 85000 },
  { id: 'engkel', label: 'Engkel', defaultPerKm: 5000, defaultMinFare: 240000 },
  { id: 'van_besar', label: 'Van Besar', defaultPerKm: 6000, defaultMinFare: 100000 },
];

export const DEFAULT_SERVICE_RATES: Record<ServiceRateKey, ServiceRate> = {
  motor: { perKm: 2600, minFare: 13000 },
  mobil_l: { perKm: 5000, minFare: 15000 },
  mobil_xl: { perKm: 6000, minFare: 18000 },
  jivkurir: { perKm: 2300, minFare: 9200 },
  jivfood: { perKm: 2300, minFare: 9200 },
  pickup_bak: { perKm: 3800, minFare: 95000 },
  pickup_box: { perKm: 3800, minFare: 124000 },
  mobil_van: { perKm: 3700, minFare: 85000 },
  engkel: { perKm: 5000, minFare: 240000 },
  van_besar: { perKm: 6000, minFare: 100000 },
};

export interface PricingConfig {
  commissionPercent: number;
  serviceFeeFlat: number;
  dailyAppRentalFee: number;
  ojekMotorBaseFare: number;
  ojekMotorPerKm: number;
  ojekMobilBaseFare: number;
  ojekMobilPerKm: number;
  coinPriceIdr: number;
  videoPlatformFeePercent: number;
  surgeSlots: SurgeSlot[];
  serviceRates: Record<ServiceRateKey, ServiceRate>;
}

function cloneDefaultServiceRates(): Record<ServiceRateKey, ServiceRate> {
  return {
    motor: { ...DEFAULT_SERVICE_RATES.motor },
    mobil_l: { ...DEFAULT_SERVICE_RATES.mobil_l },
    mobil_xl: { ...DEFAULT_SERVICE_RATES.mobil_xl },
    jivkurir: { ...DEFAULT_SERVICE_RATES.jivkurir },
    jivfood: { ...DEFAULT_SERVICE_RATES.jivfood },
    pickup_bak: { ...DEFAULT_SERVICE_RATES.pickup_bak },
    pickup_box: { ...DEFAULT_SERVICE_RATES.pickup_box },
    mobil_van: { ...DEFAULT_SERVICE_RATES.mobil_van },
    engkel: { ...DEFAULT_SERVICE_RATES.engkel },
    van_besar: { ...DEFAULT_SERVICE_RATES.van_besar },
  };
}

export const PARTNER_BONUS_PERCENT = 2;

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  commissionPercent: 8,
  serviceFeeFlat: 0,
  dailyAppRentalFee: 0,
  ojekMotorBaseFare: DEFAULT_SERVICE_RATES.motor.minFare,
  ojekMotorPerKm: DEFAULT_SERVICE_RATES.motor.perKm,
  ojekMobilBaseFare: DEFAULT_SERVICE_RATES.mobil_l.minFare,
  ojekMobilPerKm: DEFAULT_SERVICE_RATES.mobil_l.perKm,
  coinPriceIdr: 200,
  videoPlatformFeePercent: 20,
  surgeSlots: DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] })),
  serviceRates: cloneDefaultServiceRates(),
};

function parsePricingDoc(data: Record<string, unknown>): PricingConfig {
  const toNonNeg = (val: unknown, fallback: number, max?: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.max(0, n);
    return max !== undefined ? Math.min(max, clamped) : clamped;
  };
  const legacyMotorMin = toNonNeg(data.ojekMotorBaseFare, DEFAULT_SERVICE_RATES.motor.minFare);
  const legacyMotorPerKm = toNonNeg(data.ojekMotorPerKm, DEFAULT_SERVICE_RATES.motor.perKm);
  const legacyMobilMin = toNonNeg(data.ojekMobilBaseFare, DEFAULT_SERVICE_RATES.mobil_l.minFare);
  const legacyMobilPerKm = toNonNeg(data.ojekMobilPerKm, DEFAULT_SERVICE_RATES.mobil_l.perKm);

  const rawRates =
    data.serviceRates && typeof data.serviceRates === 'object'
      ? (data.serviceRates as Record<string, Record<string, unknown>>)
      : {};
  const serviceRates = cloneDefaultServiceRates();
  for (const svc of ORDERED_SERVICE_PRICING_LIST) {
    const entry = rawRates[svc.id];
    if (entry && typeof entry === 'object') {
      serviceRates[svc.id] = {
        perKm: toNonNeg(entry.perKm, DEFAULT_SERVICE_RATES[svc.id].perKm),
        minFare: toNonNeg(entry.minFare, DEFAULT_SERVICE_RATES[svc.id].minFare),
      };
    } else if (svc.id === 'motor') {
      serviceRates.motor = { perKm: legacyMotorPerKm, minFare: legacyMotorMin };
    } else if (svc.id === 'mobil_l') {
      serviceRates.mobil_l = { perKm: legacyMobilPerKm, minFare: legacyMobilMin };
    }
  }

  return {
    commissionPercent: toNonNeg(data.commissionPercent, DEFAULT_PRICING_CONFIG.commissionPercent, 100),
    serviceFeeFlat: toNonNeg(data.serviceFeeFlat, DEFAULT_PRICING_CONFIG.serviceFeeFlat),
    dailyAppRentalFee: toNonNeg(data.dailyAppRentalFee, DEFAULT_PRICING_CONFIG.dailyAppRentalFee),
    ojekMotorBaseFare: serviceRates.motor.minFare,
    ojekMotorPerKm: serviceRates.motor.perKm,
    ojekMobilBaseFare: serviceRates.mobil_l.minFare,
    ojekMobilPerKm: serviceRates.mobil_l.perKm,
    coinPriceIdr: Math.max(1, toNonNeg(data.coinPriceIdr, DEFAULT_PRICING_CONFIG.coinPriceIdr)),
    videoPlatformFeePercent: toNonNeg(data.videoPlatformFeePercent, DEFAULT_PRICING_CONFIG.videoPlatformFeePercent, 80),
    surgeSlots: normalizeSurgeSlots(data.surgeSlots),
    serviceRates,
  };
}

export async function saveOwnerPricingConfig(
  serviceRates: Record<ServiceRateKey, ServiceRate>,
  updatedBy: string,
  commissionPercent?: number
): Promise<void> {
  if (!db) throw new Error('Firestore belum terhubung.');
  const payload: Record<string, unknown> = {
    serviceRates,
    ojekMotorBaseFare: serviceRates.motor.minFare,
    ojekMotorPerKm: serviceRates.motor.perKm,
    ojekMobilBaseFare: serviceRates.mobil_l.minFare,
    ojekMobilPerKm: serviceRates.mobil_l.perKm,
    updatedBy,
    updatedAt: serverTimestamp(),
  };
  if (typeof commissionPercent === 'number' && Number.isFinite(commissionPercent)) {
    payload.commissionPercent = Math.max(0, Math.min(100, commissionPercent));
  }
  await Promise.all([
    setDoc(doc(db, 'pengaturan_harga', 'default'), payload, { merge: true }),
    setDoc(doc(db, 'pricing_settings', 'default'), payload, { merge: true }),
  ]);
}

export interface TripCommissionSettlementInput {
  tripId: string;
  driverId: string;
  driverName: string;
  customerName: string;
  serviceType: string;
  paymentMethod: string;
  grossFare: number;
}

export interface TripCommissionSettlementResult {
  tripId: string;
  grossFare: number;
  commissionPercent: number;
  commissionAmount: number;
  adminWalletCredit: number;
  driverNetAmount: number;
  bonusPercent: number;
  bonusAmount: number;
  alreadySettled: boolean;
}

export async function completeDriverTripAndSettleCommission(
  input: TripCommissionSettlementInput
): Promise<TripCommissionSettlementResult> {
  if (!db || !auth?.currentUser) {
    throw new Error('Firebase belum terhubung atau Partner belum login.');
  }
  const firestore = db;
  const driverUid = auth.currentUser.uid;
  const tripId = input.tripId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const grossFare = Math.max(0, Math.round(Number(input.grossFare) || 0));

  const commRef = doc(firestore, 'commissions', tripId);
  const primaryPricingRef = doc(firestore, 'pengaturan_harga', 'default');
  const fallbackPricingRef = doc(firestore, 'pricing_settings', 'default');
  const platformWalletRef = doc(firestore, 'platform_wallets', 'main');
  const platformTxRef = doc(firestore, 'platform_wallet_transactions', tripId);
  const driverWalletRef = doc(firestore, 'driver_wallets', driverUid);
  const driverEarnTxRef = doc(firestore, 'wallet_transactions', `${tripId}_earning`);
  const driverCommTxRef = doc(firestore, 'wallet_transactions', `${tripId}_commission`);
  const driverBonusTxRef = doc(firestore, 'wallet_transactions', `${tripId}_bonus`);
  const tripRef = doc(firestore, 'trips', tripId);
  const custPointRef = doc(firestore, 'point_events', `${tripId}_customer`);
  const partnerPointRef = doc(firestore, 'point_events', `${tripId}_partner`);

  try {
    return await runTransaction(firestore, async (tx) => {
      // 1. ALL reads must precede ANY writes in a Firestore transaction
      // Note: Do NOT read platform_wallets/main so Admin Wallet balance stays private; use increment() instead.
      const [commSnap, primaryPriceSnap, fallbackPriceSnap, driverWalletSnap, tripSnap, custPointSnap, partnerPointSnap] =
        await Promise.all([
          tx.get(commRef),
          tx.get(primaryPricingRef),
          tx.get(fallbackPricingRef),
          tx.get(driverWalletRef),
          tx.get(tripRef),
          tx.get(custPointRef),
          tx.get(partnerPointRef),
        ]);

      // Idempotency: prevent double commission deduction
      if (commSnap.exists()) {
        const existing = commSnap.data() as Record<string, unknown>;
        const existingGross = Number(existing.grossFare ?? grossFare);
        const existingBonusPct = Number(existing.bonusPercent ?? PARTNER_BONUS_PERCENT);
        const existingBonusAmt =
          typeof existing.bonusAmount === 'number'
            ? existing.bonusAmount
            : Math.round(existingGross * (existingBonusPct / 100));
        return {
          tripId,
          grossFare: existingGross,
          commissionPercent: Number(existing.commissionPercent ?? 8),
          commissionAmount: Number(existing.commissionAmount ?? 0),
          adminWalletCredit: Number(existing.adminWalletCredit ?? existing.commissionAmount ?? 0),
          driverNetAmount: Number(existing.driverNetAmount ?? 0),
          bonusPercent: existingBonusPct,
          bonusAmount: existingBonusAmt,
          alreadySettled: true,
        };
      }

      // 2. Read live commission percentage from Admin settings (default 8%)
      const primaryData = primaryPriceSnap.exists()
        ? (primaryPriceSnap.data() as Record<string, unknown>)
        : null;
      const fallbackData = fallbackPriceSnap.exists()
        ? (fallbackPriceSnap.data() as Record<string, unknown>)
        : null;
      const rawPct =
        primaryData && typeof primaryData.commissionPercent === 'number'
          ? primaryData.commissionPercent
          : fallbackData && typeof fallbackData.commissionPercent === 'number'
            ? fallbackData.commissionPercent
            : null;

      if (rawPct === null || !Number.isFinite(rawPct) || rawPct < 0 || rawPct > 100) {
        throw new Error(
          'Persentase komisi belum diatur di Dashboard Admin. Minta Owner menyimpan Komisi (%) terlebih dahulu.'
        );
      }

      const commissionPercent = rawPct;
      const commissionAmount = Math.round(grossFare * (commissionPercent / 100));
      const adminWalletCredit = commissionAmount;
      const driverNetAmount = Math.max(0, grossFare - commissionAmount);
      // STRICT SEPARATION: Bonus Jivlay 2% is NEVER mixed into availableBalance
      const bonusPercent = PARTNER_BONUS_PERCENT;
      const bonusAmount = Math.round(grossFare * (bonusPercent / 100));

      const dData = driverWalletSnap.exists()
        ? (driverWalletSnap.data() as Record<string, unknown>)
        : {};

      const nextDriverAvailable = Math.max(0, Number(dData.availableBalance ?? 0) + driverNetAmount);
      const nextDriverBonus = Math.max(0, Number(dData.bonusBalance ?? 0) + bonusAmount);
      const nextDriverBonusEarned = Number(dData.totalBonusEarned ?? 0) + bonusAmount;
      const nextDriverEarnings = Number(dData.totalEarnings ?? 0) + driverNetAmount;
      const nextDriverCommissions = Number(dData.totalCommissions ?? 0) + commissionAmount;
      const nextDriverGross = Number(dData.totalGrossFare ?? 0) + grossFare;
      const nextDriverTrips = Number(dData.totalTrips ?? 0) + 1;

      // 3. Atomic writes across commission history, Admin wallet, Driver wallet, and trip status
      tx.set(commRef, {
        tripId,
        orderRef: tripId,
        driverId: driverUid,
        driverName: (input.driverName || 'Partner JIVLAY').slice(0, 100),
        customerName: (input.customerName || 'Pelanggan JIVLAY').slice(0, 100),
        serviceType: (input.serviceType || 'Ojek').slice(0, 60),
        paymentMethod: (input.paymentMethod || 'Tunai').slice(0, 40),
        grossFare,
        commissionPercent,
        commissionAmount,
        adminWalletCredit,
        driverNetAmount,
        bonusPercent,
        bonusAmount,
        status: 'settled',
        createdAt: serverTimestamp(),
      });

      tx.set(
        platformWalletRef,
        {
          balance: increment(adminWalletCredit),
          availableBalance: increment(adminWalletCredit),
          totalInflow: increment(adminWalletCredit),
          tripCommissionRevenue: increment(adminWalletCredit),
          totalTripsSettled: increment(1),
          lastTripId: tripId,
          lastCommissionAmount: adminWalletCredit,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      tx.set(platformTxRef, {
        txId: `PWT-COM-${tripId}`,
        orderRef: tripId,
        tripId,
        driverId: driverUid,
        driverName: (input.driverName || 'Partner JIVLAY').slice(0, 100),
        source: `trip:${tripId}`,
        destination: 'platform_wallet:main',
        type: 'trip_commission',
        grossFare,
        commissionPercent,
        amount: adminWalletCredit,
        adminWalletCredit,
        driverNetAmount,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      tx.set(
        driverWalletRef,
        {
          driverId: driverUid,
          availableBalance: nextDriverAvailable,
          bonusBalance: nextDriverBonus,
          totalBonusEarned: nextDriverBonusEarned,
          totalEarnings: nextDriverEarnings,
          totalCommissions: nextDriverCommissions,
          totalGrossFare: nextDriverGross,
          totalTrips: nextDriverTrips,
          lastTripId: tripId,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      tx.set(driverEarnTxRef, {
        walletType: 'driver',
        ownerId: driverUid,
        orderRef: tripId,
        tripId,
        txType: 'trip_earning',
        grossFare,
        commissionPercent,
        commissionAmount,
        amount: driverNetAmount,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      tx.set(driverCommTxRef, {
        walletType: 'driver',
        ownerId: driverUid,
        orderRef: tripId,
        tripId,
        txType: 'commission_deduction',
        grossFare,
        commissionPercent,
        amount: commissionAmount,
        adminWalletCredit,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      tx.set(driverBonusTxRef, {
        walletType: 'driver',
        ownerId: driverUid,
        orderRef: tripId,
        tripId,
        txType: 'bonus_earned',
        grossFare,
        bonusPercent,
        amount: bonusAmount,
        status: 'completed',
        createdAt: serverTimestamp(),
      });

      if (tripSnap.exists()) {
        const tripData = tripSnap.data() as Record<string, unknown>;
        const tripCustomerId =
          typeof tripData.customerId === 'string' && tripData.customerId.trim()
            ? tripData.customerId.trim()
            : '';
        const tripDriverId =
          typeof tripData.driverId === 'string' && tripData.driverId.trim()
            ? tripData.driverId.trim()
            : driverUid;
        if (tripData.driverId === driverUid || tripData.customerId === driverUid) {
          const dateKey = makeLocalDateKey();
          const tripUpdate: Record<string, unknown> = {
            status: 'completed',
            paymentStatus: 'paid',
            commissionPercent,
            commissionAmount,
            adminWalletCredit,
            driverNetAmount,
            bonusPercent,
            bonusAmount,
            settledAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (!tripData.pointsAwarded) {
            tripUpdate.pointsAwarded = true;
            tripUpdate.pointsAwardedAt = serverTimestamp();
            tripUpdate.completedAt = tripData.completedAt ?? serverTimestamp();
          }
          tx.update(tripRef, tripUpdate);

          // Idempotent 1 point for Customer + 1 point for Partner per completed trip
          if (!tripData.pointsAwarded && tripCustomerId && !custPointSnap.exists()) {
            tx.set(custPointRef, {
              tripId,
              userId: tripCustomerId,
              role: 'customer',
              points: 1,
              completedAt: serverTimestamp(),
              dateKey,
            });
          }
          if (!tripData.pointsAwarded && tripDriverId && !partnerPointSnap.exists()) {
            tx.set(partnerPointRef, {
              tripId,
              userId: tripDriverId,
              role: 'partner',
              points: 1,
              completedAt: serverTimestamp(),
              dateKey,
            });
          }
        }
      }

      return {
        tripId,
        grossFare,
        commissionPercent,
        commissionAmount,
        adminWalletCredit,
        driverNetAmount,
        bonusPercent,
        bonusAmount,
        alreadySettled: false,
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Persentase komisi belum diatur')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `commissions/${tripId}`);
  }
}

export function subscribeDriverWalletBalance(
  driverUid: string,
  onUpdate: (balance: { availableBalance: number; bonusBalance: number; totalTrips: number }) => void
): () => void {
  if (!db || !driverUid) return () => {};
  const walletRef = doc(db, 'driver_wallets', driverUid);
  return onSnapshot(
    walletRef,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data() as Record<string, unknown>;
      onUpdate({
        availableBalance: Math.max(0, Number(d.availableBalance ?? 0)),
        bonusBalance: Math.max(0, Number(d.bonusBalance ?? 0)),
        totalTrips: Number(d.totalTrips ?? 0),
      });
    },
    () => {
      // ignore if wallet doc not yet created
    }
  );
}

export async function transferDriverBonusToBalance(
  amount: number
): Promise<{ ok: boolean; newAvailableBalance: number; newBonusBalance: number }> {
  if (!db || !auth?.currentUser) {
    throw new Error('Login Firebase diperlukan untuk memindahkan Bonus Jivlay.');
  }
  const transferAmount = Math.floor(Number(amount) || 0);
  if (transferAmount <= 0) {
    throw new Error('Nominal pemindahan bonus harus lebih dari Rp 0.');
  }
  const firestore = db;
  const driverUid = auth.currentUser.uid;
  const actionId = `b2s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const walletRef = doc(firestore, 'driver_wallets', driverUid);
  const txRef = doc(firestore, 'wallet_transactions', actionId);

  return runTransaction(firestore, async (tx) => {
    const walletSnap = await tx.get(walletRef);
    if (!walletSnap.exists()) {
      throw new Error('Saldo bonus Anda belum tersedia.');
    }
    const d = walletSnap.data() as Record<string, unknown>;
    const currentAvail = Math.max(0, Number(d.availableBalance ?? 0));
    const currentBonus = Math.max(0, Number(d.bonusBalance ?? 0));
    const currentTransferred = Math.max(0, Number(d.totalBonusTransferred ?? 0));

    if (transferAmount > currentBonus) {
      throw new Error('Nominal melebihi Bonus Jivlay Anda saat ini.');
    }

    const nextAvail = currentAvail + transferAmount;
    const nextBonus = currentBonus - transferAmount;

    tx.update(walletRef, {
      availableBalance: nextAvail,
      bonusBalance: nextBonus,
      totalBonusTransferred: currentTransferred + transferAmount,
      lastBonusActionId: actionId,
      updatedAt: serverTimestamp(),
    });

    tx.set(txRef, {
      walletType: 'driver',
      ownerId: driverUid,
      txType: 'bonus_to_balance',
      description: 'Pindahkan Bonus Jivlay ke Saldo',
      amount: transferAmount,
      status: 'completed',
      createdAt: serverTimestamp(),
    });

    return {
      ok: true,
      newAvailableBalance: nextAvail,
      newBonusBalance: nextBonus,
    };
  });
}

export async function requestDriverBonusWithdrawal(input: {
  amount: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
}): Promise<{ ok: boolean; withdrawalId: string; newBonusBalance: number }> {
  if (!db || !auth?.currentUser) {
    throw new Error('Login Firebase diperlukan untuk menarik Bonus Jivlay.');
  }
  const withdrawAmount = Math.floor(Number(input.amount) || 0);
  if (withdrawAmount < 10000) {
    throw new Error('Minimal penarikan Bonus Jivlay ke rekening adalah Rp 10.000.');
  }
  const bankName = input.bankName.trim().slice(0, 80);
  const bankAccountNumber = input.bankAccountNumber.replace(/\D/g, '').slice(0, 40);
  const bankAccountHolder = input.bankAccountHolder.trim().slice(0, 100);
  if (!bankName || bankAccountNumber.length < 4 || !bankAccountHolder) {
    throw new Error('Data rekening bank belum lengkap di Profil Partner.');
  }

  const firestore = db;
  const driverUid = auth.currentUser.uid;
  const withdrawalId = `bwd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const walletRef = doc(firestore, 'driver_wallets', driverUid);
  const wdRef = doc(firestore, 'bonus_withdrawals', withdrawalId);
  const txRef = doc(firestore, 'wallet_transactions', withdrawalId);

  return runTransaction(firestore, async (tx) => {
    const walletSnap = await tx.get(walletRef);
    if (!walletSnap.exists()) {
      throw new Error('Bonus Jivlay Anda belum tersedia.');
    }
    const d = walletSnap.data() as Record<string, unknown>;
    const currentBonus = Math.max(0, Number(d.bonusBalance ?? 0));
    const currentWithdrawn = Math.max(0, Number(d.totalBonusWithdrawn ?? 0));

    if (withdrawAmount > currentBonus) {
      throw new Error('Nominal penarikan melebihi Bonus Jivlay Anda saat ini.');
    }

    const nextBonus = currentBonus - withdrawAmount;

    tx.update(walletRef, {
      bonusBalance: nextBonus,
      totalBonusWithdrawn: currentWithdrawn + withdrawAmount,
      lastBonusWithdrawalId: withdrawalId,
      updatedAt: serverTimestamp(),
    });

    tx.set(wdRef, {
      driverId: driverUid,
      amount: withdrawAmount,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      source: 'bonus_jivlay',
      status: 'processing',
      createdAt: serverTimestamp(),
    });

    tx.set(txRef, {
      walletType: 'driver',
      ownerId: driverUid,
      txType: 'bonus_withdrawal',
      description: 'Tarik Bonus Jivlay ke Rekening',
      amount: withdrawAmount,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      status: 'processing',
      createdAt: serverTimestamp(),
    });

    return {
      ok: true,
      withdrawalId,
      newBonusBalance: nextBonus,
    };
  });
}

export function subscribeDriverBonusWithdrawals(
  driverUid: string,
  onUpdate: (items: DriverWithdrawalRecord[]) => void
): () => void {
  if (!db || !driverUid) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'bonus_withdrawals'),
    where('driverId', '==', driverUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: DriverWithdrawalRecord[] = snap.docs
        .map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const createdAtMs = toTimestampMs(raw.createdAt);
          const rawStatus = String(raw.status || 'processing').toLowerCase();
          const validStatus: DriverWithdrawalRecord['status'] =
            rawStatus === 'completed' ||
            rawStatus === 'failed' ||
            rawStatus === 'processing' ||
            rawStatus === 'pending' ||
            rawStatus === 'approved' ||
            rawStatus === 'paid' ||
            rawStatus === 'rejected'
              ? rawStatus
              : 'processing';
          return {
            id: d.id,
            driverId: String(raw.driverId || driverUid),
            amount: Number(raw.amount ?? 0),
            bankName: String(raw.bankName || '-'),
            bankAccountNumber: String(raw.bankAccountNumber || '-'),
            bankAccountHolder: String(raw.bankAccountHolder || '-'),
            status: validStatus,
            provider: 'Bonus Jivlay',
            createdAtMs,
            createdAtLabel: formatWithdrawalDateLabel(createdAtMs),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    () => onUpdate([])
  );
}

function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  const parsed = Date.parse(String(val));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatWithdrawalDateLabel(ms: number): string {
  if (!ms) return 'Baru saja';
  return new Date(ms).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function subscribeDriverWithdrawals(
  driverUid: string,
  onUpdate: (items: DriverWithdrawalRecord[]) => void,
  onError?: (message: string) => void
): () => void {
  if (!db || !driverUid) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'withdrawals'),
    where('driverId', '==', driverUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: DriverWithdrawalRecord[] = snap.docs
        .map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const createdAtMs = toTimestampMs(raw.createdAt);
          const rawStatus = String(raw.status || 'processing').toLowerCase();
          const validStatus: DriverWithdrawalRecord['status'] =
            rawStatus === 'completed' ||
            rawStatus === 'failed' ||
            rawStatus === 'processing' ||
            rawStatus === 'pending' ||
            rawStatus === 'approved' ||
            rawStatus === 'paid' ||
            rawStatus === 'rejected'
              ? rawStatus
              : 'processing';
          return {
            id: d.id,
            driverId: String(raw.driverId || driverUid),
            driverName: typeof raw.driverName === 'string' ? raw.driverName : undefined,
            driverPhotoUrl: typeof raw.driverPhotoUrl === 'string' ? raw.driverPhotoUrl : undefined,
            amount: Number(raw.amount ?? 0),
            bankName: String(raw.bankName || '-'),
            bankCode: typeof raw.bankCode === 'string' ? raw.bankCode : undefined,
            bankAccountNumber: String(raw.bankAccountNumber || '-'),
            bankAccountHolder: String(raw.bankAccountHolder || '-'),
            status: validStatus,
            failureReason: typeof raw.failureReason === 'string' ? raw.failureReason : undefined,
            rejectionReason:
              typeof raw.rejectionReason === 'string' ? raw.rejectionReason : undefined,
            irisReferenceNo:
              typeof raw.irisReferenceNo === 'string' ? raw.irisReferenceNo : undefined,
            irisStatus: typeof raw.irisStatus === 'string' ? raw.irisStatus : undefined,
            provider: typeof raw.provider === 'string' ? raw.provider : undefined,
            createdAtMs,
            createdAtLabel: formatWithdrawalDateLabel(createdAtMs),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (error) => {
      const msg = error instanceof Error ? error.message : String(error);
      if (onError) onError(msg);
    }
  );
}

export interface AutoWithdrawalResponse {
  ok: boolean;
  withdrawalId: string;
  status: 'completed' | 'processing' | 'failed';
  irisReferenceNo: string | null;
  failureReason: string | null;
}

export async function requestDriverAutoWithdrawal(
  amount: number
): Promise<AutoWithdrawalResponse> {
  if (!functions) {
    throw new Error('Firebase Cloud Functions belum dikonfigurasi.');
  }
  const callable = httpsCallable<{ amount: number }, AutoWithdrawalResponse>(
    functions,
    'initiateDriverAutoWithdrawal'
  );
  const res = await callable({ amount: Math.round(amount) });
  return res.data;
}

export function subscribePricingConfig(
  onUpdate: (config: PricingConfig) => void
): () => void {
  if (!db) {
    onUpdate({
      ...DEFAULT_PRICING_CONFIG,
      surgeSlots: DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] })),
    });
    return () => {};
  }
  const primaryRef = doc(db, 'pengaturan_harga', 'default');
  const fallbackRef = doc(db, 'pricing_settings', 'default');
  return onSnapshot(
    primaryRef,
    (snap) => {
      if (snap.exists()) {
        onUpdate(parsePricingDoc(snap.data() as Record<string, unknown>));
        return;
      }
      void getDoc(fallbackRef)
        .then((fbSnap) => {
          if (fbSnap.exists()) {
            onUpdate(parsePricingDoc(fbSnap.data() as Record<string, unknown>));
          } else {
            onUpdate({
              ...DEFAULT_PRICING_CONFIG,
              surgeSlots: DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] })),
            });
          }
        })
        .catch(() => {
          onUpdate({
            ...DEFAULT_PRICING_CONFIG,
            surgeSlots: DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] })),
          });
        });
    },
    () => {
      void getDoc(fallbackRef)
        .then((fbSnap) => {
          if (fbSnap.exists()) {
            onUpdate(parsePricingDoc(fbSnap.data() as Record<string, unknown>));
          } else {
            onUpdate({
              ...DEFAULT_PRICING_CONFIG,
              surgeSlots: DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] })),
            });
          }
        })
        .catch(() => {
          onUpdate({
            ...DEFAULT_PRICING_CONFIG,
            surgeSlots: DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] })),
          });
        });
    }
  );
}

export function subscribeSurgePricingSlots(
  onUpdate: (slots: SurgeSlot[]) => void
): () => void {
  return subscribePricingConfig((config) => {
    onUpdate(config.surgeSlots);
  });
}

// Keep deleteDoc exported cleanly if needed by future post/comment removal
export { deleteDoc };
