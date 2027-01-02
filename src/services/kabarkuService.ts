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
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
} from 'firebase/storage';
import { auth, db, storage } from '../config/firebase';
import {
  KabarkuComment,
  KabarkuItem,
  KabarkuTextBg,
  KabarkuTextColor,
  KabarkuTextOverlay,
  KabarkuType,
  KabarkuViewer,
} from '../types/jivlay';
import { isValidAvatarUrl } from '../utils/imageCompress';

export const KABARKU_TTL_MS = 24 * 60 * 60 * 1000;
export const KABARKU_MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const KABARKU_MAX_VIDEO_DURATION_SEC = 60;
const MAX_MEDIA_DATA_URL_LEN = 680_000;
const KABARKU_CHUNK_MAX_COUNT = 60;
const KABARKU_CHUNK_SCHEME = 'firestore-chunks://v1/';
const KABARKU_CACHE_NAME = 'jivlay-kabarku-media-v1';

const resolvedVideoUrlCache = new Map<string, string>();
const inFlightVideoLoads = new Map<string, Promise<string>>();

export function formatDurationMmSs(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function probeVideoDurationSec(videoUrl: string): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || !videoUrl) {
      resolve(null);
      return;
    }
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    let done = false;
    const finish = (val: number | null) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(null), 6000);
    video.onloadedmetadata = () => {
      const dur = video.duration;
      if (Number.isFinite(dur) && dur > 0) {
        finish(dur);
      } else {
        finish(null);
      }
    };
    video.onerror = () => finish(null);
    video.src = videoUrl;
  });
}

function getFileExtensionForVideoMime(mimeType: string, fileName?: string): string {
  const ext = (fileName || '').trim().toLowerCase().split('.').pop() || '';
  if (ext === 'mp4' || ext === 'm4v') return 'mp4';
  if (ext === 'mov') return 'mov';
  if (ext === 'webm') return 'webm';
  if (mimeType === 'video/quicktime') return 'mov';
  if (mimeType === 'video/webm') return 'webm';
  return 'mp4';
}

function mapFirebaseStorageError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = `${code} ${msg}`.toLowerCase();

  if (
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    lower.includes('404') ||
    lower.includes('does not exist') ||
    lower.includes('bucket-not-found')
  ) {
    return 'Firebase Storage belum aktif di project ini. Aktifkan menu Storage di Firebase Console (project jivplay) agar video hingga 50 MB dapat diunggah.';
  }
  if (code === 'storage/unauthorized' || lower.includes('permission') || lower.includes('403')) {
    return 'Izin unggah Firebase Storage ditolak. Pastikan aturan storage.rules sudah dipasang di Firebase Console.';
  }
  if (code === 'storage/canceled') {
    return 'Unggahan video dibatalkan.';
  }
  if (code === 'storage/quota-exceeded') {
    return 'Kuota Firebase Storage sudah penuh.';
  }
  if (code === 'storage/retry-limit-exceeded' || lower.includes('network')) {
    return 'Koneksi terputus saat mengunggah video. Periksa jaringan lalu coba lagi.';
  }
  if (msg) {
    return `Gagal mengunggah video ke Firebase Storage: ${msg}`;
  }
  return 'Gagal mengunggah video ke Firebase Storage. Silakan coba lagi.';
}

export async function trimVideoToFirst60Seconds(params: {
  sourceUrl: string;
  maxDurationSec?: number;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; mimeType: string; durationSec: number; fileName: string }> {
  const maxSec = Math.max(1, params.maxDurationSec ?? KABARKU_MAX_VIDEO_DURATION_SEC);
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error(
      'Perangkat ini belum mendukung pemotongan video otomatis. Potong video menjadi maksimal 60 detik di galeri terlebih dahulu.'
    );
  }

  const video = document.createElement('video');
  video.src = params.sourceUrl;
  video.playsInline = true;
  video.muted = false;
  video.volume = 0;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.style.position = 'fixed';
  video.style.width = '1px';
  video.style.height = '1px';
  video.style.opacity = '0';
  video.style.pointerEvents = 'none';
  video.style.left = '-9999px';
  document.body.appendChild(video);

  const cleanup = () => {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // ignore
    }
    video.remove();
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error('Waktu memuat video habis saat memotong.')),
        10_000
      );
      video.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Video tidak dapat dibaca untuk dipotong.'));
      };
    });

    const captureFn =
      (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream })
        .captureStream ||
      (video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }).mozCaptureStream;
    if (typeof captureFn !== 'function') {
      throw new Error(
        'Browser ini belum mendukung pemotongan video otomatis. Potong video menjadi maksimal 60 detik di galeri terlebih dahulu.'
      );
    }

    // Ensure muted autoplay works reliably while keeping captured audio track if browser provides it
    video.muted = true;
    const stream = captureFn.call(video);
    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    const supportedMime =
      mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const recorder = supportedMime
      ? new MediaRecorder(stream, {
          mimeType: supportedMime,
          videoBitsPerSecond: 1_800_000,
        })
      : new MediaRecorder(stream, { videoBitsPerSecond: 1_800_000 });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      let stopped = false;
      let progressTimer: number | null = null;
      let stopTimer: number | null = null;

      const finishStop = () => {
        if (stopped) return;
        stopped = true;
        if (progressTimer !== null) window.clearInterval(progressTimer);
        if (stopTimer !== null) window.clearTimeout(stopTimer);
        try {
          video.pause();
        } catch {
          // ignore
        }
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          // ignore
        }
      };

      if (params.signal) {
        if (params.signal.aborted) {
          finishStop();
          reject(new Error('Pemotongan video dibatalkan.'));
          return;
        }
        params.signal.addEventListener(
          'abort',
          () => {
            finishStop();
            reject(new Error('Pemotongan video dibatalkan.'));
          },
          { once: true }
        );
      }

      recorder.onerror = () => {
        if (progressTimer !== null) window.clearInterval(progressTimer);
        if (stopTimer !== null) window.clearTimeout(stopTimer);
        reject(new Error('Gagal memotong video ke 60 detik.'));
      };

      recorder.onstop = () => {
        if (progressTimer !== null) window.clearInterval(progressTimer);
        if (stopTimer !== null) window.clearTimeout(stopTimer);
        const type = recorder.mimeType || supportedMime || 'video/webm';
        const out = new Blob(chunks, { type });
        if (out.size <= 0) {
          reject(new Error('Hasil pemotongan video kosong.'));
          return;
        }
        resolve(out);
      };

      video.currentTime = 0;
      recorder.start(500);
      params.onProgress?.(1);

      progressTimer = window.setInterval(() => {
        const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
        const pct = Math.max(1, Math.min(99, Math.round((cur / maxSec) * 100)));
        params.onProgress?.(pct);
        if (cur >= maxSec || video.ended) {
          finishStop();
        }
      }, 200);

      stopTimer = window.setTimeout(finishStop, (maxSec + 1.5) * 1000);
      void video.play().catch(() => {
        finishStop();
        reject(new Error('Video gagal diputar saat memotong. Coba potong di galeri HP.'));
      });
    });

    const outMime = (recordedBlob.type || supportedMime || 'video/webm').split(';')[0];
    if (recordedBlob.size > KABARKU_MAX_VIDEO_BYTES) {
      throw new Error('Hasil potongan video masih melebihi 50 MB.');
    }
    params.onProgress?.(100);
    return {
      blob: recordedBlob,
      mimeType: outMime,
      durationSec: maxSec,
      fileName: outMime === 'video/mp4' ? 'kabarku-60detik.mp4' : 'kabarku-60detik.webm',
    };
  } finally {
    cleanup();
  }
}

function cacheKeyForKabar(kabarId: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://jivlay.local';
  return `${origin}/__jivlay_kabarku_cache/${encodeURIComponent(kabarId)}`;
}

export const KABARKU_MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const VALID_OVERLAY_COLORS: ReadonlySet<KabarkuTextColor> = new Set([
  'white',
  'black',
  'yellow',
  'red',
  'green',
]);

const VALID_OVERLAY_BGS: ReadonlySet<KabarkuTextBg> = new Set([
  'none',
  'black',
  'white',
  'blue',
  'red',
  'green',
  'purple',
  'pink',
  'yellow',
]);

export function inferVideoMimeType(fileName?: string, rawMime?: string): string | null {
  const cleaned = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (cleaned === 'video/mp4' || cleaned === 'video/x-m4v') return 'video/mp4';
  if (cleaned === 'video/quicktime' || cleaned === 'video/mov') return 'video/quicktime';
  if (cleaned === 'video/webm') return 'video/webm';

  const ext = (fileName || '').trim().toLowerCase().split('.').pop() || '';
  if (ext === 'mp4' || ext === 'm4v') return 'video/mp4';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'webm') return 'video/webm';
  return null;
}

export function inferPhotoMimeType(fileName?: string, rawMime?: string): string | null {
  const cleaned = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (cleaned === 'image/jpeg' || cleaned === 'image/jpg') return 'image/jpeg';
  if (cleaned === 'image/png') return 'image/png';

  const ext = (fileName || '').trim().toLowerCase().split('.').pop() || '';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  return null;
}

export function serializeTextOverlays(
  overlays?: KabarkuTextOverlay[]
): string | undefined {
  if (!overlays || overlays.length === 0) return undefined;
  const cleaned: KabarkuTextOverlay[] = [];
  for (const ov of overlays) {
    const text = (ov.text || '').trim().slice(0, 140);
    if (!text) continue;
    const color: KabarkuTextColor = VALID_OVERLAY_COLORS.has(ov.color) ? ov.color : 'white';
    const bg: KabarkuTextBg =
      ov.bg && VALID_OVERLAY_BGS.has(ov.bg) ? ov.bg : 'none';
    const rawScale = typeof ov.scale === 'number' && Number.isFinite(ov.scale) ? ov.scale : 1;
    const scale = Math.round(Math.max(0.5, Math.min(3, rawScale)) * 100) / 100;
    const xPct = Math.max(6, Math.min(94, Number.isFinite(ov.xPct) ? Math.round(ov.xPct * 10) / 10 : 50));
    const yPct = Math.max(10, Math.min(88, Number.isFinite(ov.yPct) ? Math.round(ov.yPct * 10) / 10 : 50));
    const entry: KabarkuTextOverlay = {
      id: (ov.id || `ov-${cleaned.length}`).slice(0, 32),
      text,
      color,
      xPct,
      yPct,
    };
    if (bg !== 'none') {
      entry.bg = bg;
    }
    if (Math.abs(scale - 1) >= 0.01) {
      entry.scale = scale;
    }
    cleaned.push(entry);
    if (cleaned.length >= 8) break;
  }
  if (cleaned.length === 0) return undefined;
  const json = JSON.stringify(cleaned);
  return json.length <= 2000 ? json : undefined;
}

export function parseTextOverlays(raw: unknown): KabarkuTextOverlay[] | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return undefined;
    const list: KabarkuTextOverlay[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const text = typeof obj.text === 'string' ? obj.text.trim().slice(0, 140) : '';
      if (!text) continue;
      const rawColor = obj.color;
      const color: KabarkuTextColor =
        typeof rawColor === 'string' && VALID_OVERLAY_COLORS.has(rawColor as KabarkuTextColor)
          ? (rawColor as KabarkuTextColor)
          : 'white';
      const rawBg = obj.bg;
      const bg: KabarkuTextBg =
        typeof rawBg === 'string' && VALID_OVERLAY_BGS.has(rawBg as KabarkuTextBg)
          ? (rawBg as KabarkuTextBg)
          : 'none';
      const scaleRaw = typeof obj.scale === 'number' && Number.isFinite(obj.scale) ? obj.scale : 1;
      const scale = Math.round(Math.max(0.5, Math.min(3, scaleRaw)) * 100) / 100;
      const xRaw = typeof obj.xPct === 'number' && Number.isFinite(obj.xPct) ? obj.xPct : 50;
      const yRaw = typeof obj.yPct === 'number' && Number.isFinite(obj.yPct) ? obj.yPct : 50;
      list.push({
        id: typeof obj.id === 'string' && obj.id ? obj.id.slice(0, 32) : `ov-${list.length}`,
        text,
        color,
        bg,
        scale,
        xPct: Math.max(6, Math.min(94, xRaw)),
        yPct: Math.max(10, Math.min(88, yRaw)),
      });
      if (list.length >= 8) break;
    }
    return list.length > 0 ? list : undefined;
  } catch {
    return undefined;
  }
}

function normalizeVideoMimeType(raw?: string, fileName?: string): string {
  const inferred = inferVideoMimeType(fileName, raw);
  if (inferred) return inferred;
  const cleaned = (raw || '').split(';')[0].trim().toLowerCase();
  if (cleaned === 'video/3gpp' || cleaned === 'video/ogg') {
    return cleaned;
  }
  return 'video/mp4';
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function isChunkedKabarkuMediaUrl(url?: string): boolean {
  return Boolean(url && url.startsWith(KABARKU_CHUNK_SCHEME));
}

function parseChunkMediaUrl(url: string): {
  mimeType: string;
  chunkCount: number;
  totalBytes: number;
} | null {
  if (!url.startsWith(KABARKU_CHUNK_SCHEME)) return null;
  const rest = url.slice(KABARKU_CHUNK_SCHEME.length);
  const parts = rest.split('/');
  if (parts.length < 3) return null;
  const mimeType = normalizeVideoMimeType(decodeURIComponent(parts[0] || ''));
  const chunkCount = Number(parts[1]);
  const totalBytes = Number(parts[2]);
  if (!Number.isFinite(chunkCount) || chunkCount <= 0) return null;
  return {
    mimeType,
    chunkCount: Math.floor(chunkCount),
    totalBytes: Number.isFinite(totalBytes) ? Math.max(0, Math.floor(totalBytes)) : 0,
  };
}

async function saveVideoBlobToDeviceCache(kabarId: string, blob: Blob): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(KABARKU_CACHE_NAME);
    const key = cacheKeyForKabar(kabarId);
    const contentType = normalizeVideoMimeType(blob.type);
    await cache.put(
      key,
      new Response(blob, {
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'max-age=86400',
        },
      })
    );
  } catch {
    // Non-fatal: device cache unavailable or full
  }
}

async function readVideoBlobFromDeviceCache(kabarId: string): Promise<Blob | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(KABARKU_CACHE_NAME);
    const matched = await cache.match(cacheKeyForKabar(kabarId));
    if (!matched) return null;
    const blob = await matched.blob();
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  }
}

async function evictVideoFromCaches(kabarId: string): Promise<void> {
  const cachedUrl = resolvedVideoUrlCache.get(kabarId);
  if (cachedUrl && cachedUrl.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(cachedUrl);
    } catch {
      // ignore
    }
  }
  resolvedVideoUrlCache.delete(kabarId);
  inFlightVideoLoads.delete(kabarId);
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cache = await window.caches.open(KABARKU_CACHE_NAME);
      await cache.delete(cacheKeyForKabar(kabarId));
    } catch {
      // ignore
    }
  }
}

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
  if (trimmed.startsWith(KABARKU_CHUNK_SCHEME)) return trimmed.slice(0, 256);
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
        const mediaPending = Boolean(d.mediaPending);
        const mediaUrl =
          typeof d.mediaUrl === 'string' && d.mediaUrl.trim() ? d.mediaUrl.trim() : undefined;
        // Hide unfinished uploads or empty video kabars from every viewer
        if (mediaPending) return;
        if (type === 'video' && !mediaUrl) return;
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
          mediaUrl,
          mediaPending,
          mediaMimeType:
            typeof d.mediaMimeType === 'string' && d.mediaMimeType
              ? d.mediaMimeType
              : undefined,
          mediaChunkCount:
            typeof d.mediaChunkCount === 'number' && Number.isFinite(d.mediaChunkCount)
              ? Math.max(0, Math.floor(d.mediaChunkCount))
              : undefined,
          mediaSizeBytes:
            typeof d.mediaSizeBytes === 'number' && Number.isFinite(d.mediaSizeBytes)
              ? Math.max(0, Math.floor(d.mediaSizeBytes))
              : undefined,
          textBg: typeof d.textBg === 'string' && d.textBg ? d.textBg : undefined,
          textOverlays: parseTextOverlays(d.overlayJson),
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
  mediaPending?: boolean;
  mediaMimeType?: string;
  mediaChunkCount?: number;
  mediaSizeBytes?: number;
  textBg?: string;
  textOverlays?: KabarkuTextOverlay[];
  expiresAtMs: number;
}): Promise<boolean> {
  if (!db || !auth?.currentUser) return false;
  const uid = auth.currentUser.uid;
  const avatar = sanitizeAvatar(payload.authorAvatarUrl);
  const media = sanitizeMediaUrl(payload.mediaUrl);
  const overlayJson = serializeTextOverlays(payload.textOverlays);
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
  if (typeof payload.mediaPending === 'boolean') docData.mediaPending = payload.mediaPending;
  if (payload.mediaMimeType) docData.mediaMimeType = payload.mediaMimeType.slice(0, 64);
  if (typeof payload.mediaChunkCount === 'number') {
    docData.mediaChunkCount = Math.max(0, Math.min(KABARKU_CHUNK_MAX_COUNT, Math.floor(payload.mediaChunkCount)));
  }
  if (typeof payload.mediaSizeBytes === 'number') {
    docData.mediaSizeBytes = Math.max(0, Math.min(KABARKU_MAX_VIDEO_BYTES, Math.floor(payload.mediaSizeBytes)));
  }
  if (payload.textBg) docData.textBg = payload.textBg.slice(0, 64);
  if (overlayJson) docData.overlayJson = overlayJson;

  await setDoc(doc(db, 'kabarku', payload.id), docData);
  return true;
}

export async function uploadKabarkuVideoToServer(payload: {
  id: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  text: string;
  textOverlays?: KabarkuTextOverlay[];
  expiresAtMs: number;
  videoBlob: Blob;
  fileName?: string;
  onProgress?: (pct: number) => void;
}): Promise<{
  mediaUrl: string;
  mediaMimeType: string;
  mediaChunkCount: number;
  mediaSizeBytes: number;
}> {
  if (!db || !auth?.currentUser) {
    throw new Error('Silakan masuk terlebih dahulu untuk mengunggah video.');
  }
  if (!storage) {
    throw new Error(
      'Firebase Storage belum dikonfigurasi. Periksa storageBucket pada konfigurasi Firebase.'
    );
  }
  const uid = auth.currentUser.uid;
  const { videoBlob } = payload;
  if (!videoBlob || videoBlob.size <= 0) {
    throw new Error('File video kosong atau rusak.');
  }
  if (videoBlob.size > KABARKU_MAX_VIDEO_BYTES) {
    const sizeMb = (videoBlob.size / (1024 * 1024)).toFixed(1);
    throw new Error(`Ukuran video terlalu besar (${sizeMb} MB). Maksimal 50 MB.`);
  }

  const mimeType = normalizeVideoMimeType(videoBlob.type, payload.fileName);
  const ext = getFileExtensionForVideoMime(mimeType, payload.fileName);
  const path = `kabarku/${uid}/${payload.id}.${ext}`;
  const videoRef = storageRef(storage, path);

  payload.onProgress?.(1);
  try {
    // 1. Upload video directly to Firebase Storage with resumable progress (no base64 in Firestore!)
    const uploadTask = uploadBytesResumable(videoRef, videoBlob, {
      contentType: mimeType,
      cacheControl: 'public,max-age=86400',
    });

    await new Promise<void>((resolve, reject) => {
      uploadTask.on(
        'state_changed',
        (snapshot) => {
          if (snapshot.totalBytes > 0) {
            const pct = Math.max(
              1,
              Math.min(97, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 96))
            );
            payload.onProgress?.(pct);
          }
        },
        (err) => reject(new Error(mapFirebaseStorageError(err))),
        () => resolve()
      );
    });

    // 2. Obtain permanent download URL from Firebase Storage
    const mediaUrl = await getDownloadURL(uploadTask.snapshot.ref);
    payload.onProgress?.(98);

    // 3. Save compact metadata + download URL in Firestore (never base64!)
    await createKabarkuDoc({
      id: payload.id,
      authorId: uid,
      authorName: payload.authorName,
      authorInitials: payload.authorInitials,
      authorAvatarUrl: payload.authorAvatarUrl,
      type: 'video',
      text: payload.text,
      textOverlays: payload.textOverlays,
      mediaUrl,
      mediaPending: false,
      mediaMimeType: mimeType,
      mediaChunkCount: 0,
      mediaSizeBytes: videoBlob.size,
      expiresAtMs: payload.expiresAtMs,
    });

    payload.onProgress?.(100);
    return {
      mediaUrl,
      mediaMimeType: mimeType,
      mediaChunkCount: 0,
      mediaSizeBytes: videoBlob.size,
    };
  } catch (err) {
    // Clean up orphaned Storage object if Firestore save fails after upload
    if (err && typeof err === 'object' && 'code' in err) {
      await deleteObject(videoRef).catch(() => undefined);
      throw new Error(mapFirebaseStorageError(err));
    }
    throw err instanceof Error
      ? err
      : new Error('Gagal mengunggah video ke Firebase Storage. Silakan coba lagi.');
  }
}

export async function resolveKabarkuVideoUrl(item: KabarkuItem): Promise<string> {
  const url = (item.mediaUrl || '').trim();
  if (!url) {
    throw new Error('Video tidak memiliki alamat server.');
  }
  if (!isChunkedKabarkuMediaUrl(url)) {
    return url;
  }

  const cachedMem = resolvedVideoUrlCache.get(item.id);
  if (cachedMem) return cachedMem;

  const existingFlight = inFlightVideoLoads.get(item.id);
  if (existingFlight) return existingFlight;

  const loadPromise = (async () => {
    const parsed = parseChunkMediaUrl(url);
    const mimeType = normalizeVideoMimeType(item.mediaMimeType || parsed?.mimeType);
    const expectedCount = item.mediaChunkCount ?? parsed?.chunkCount ?? 0;

    // Try persistent browser Cache API first (instant playback after closing/reopening app)
    const cachedBlob = await readVideoBlobFromDeviceCache(item.id);
    if (cachedBlob) {
      const objUrl = URL.createObjectURL(cachedBlob);
      resolvedVideoUrlCache.set(item.id, objUrl);
      return objUrl;
    }

    if (!db || !auth?.currentUser) {
      throw new Error('Silakan masuk untuk memuat video dari server.');
    }

    const q = query(
      collection(db, 'kabarku', item.id, 'media_chunks'),
      orderBy('index', 'asc'),
      limit(KABARKU_CHUNK_MAX_COUNT)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('Data video belum ditemukan di server.');
    }
    if (expectedCount > 0 && snap.size < expectedCount) {
      throw new Error('Data video di server tidak lengkap.');
    }

    const parts: Array<Uint8Array<ArrayBuffer>> = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      if (typeof d.data === 'string' && d.data.length > 0) {
        parts.push(base64ToBytes(d.data));
      }
    });
    if (parts.length === 0) {
      throw new Error('Isi video di server kosong.');
    }

    const assembledBlob = new Blob(parts, { type: mimeType });
    if (assembledBlob.size === 0) {
      throw new Error('Gagal merakit video dari server.');
    }

    void saveVideoBlobToDeviceCache(item.id, assembledBlob);
    const objUrl = URL.createObjectURL(assembledBlob);
    resolvedVideoUrlCache.set(item.id, objUrl);
    return objUrl;
  })();

  inFlightVideoLoads.set(item.id, loadPromise);
  try {
    return await loadPromise;
  } finally {
    inFlightVideoLoads.delete(item.id);
  }
}

export async function deleteKabarkuWithSubcollections(kabarId: string): Promise<void> {
  if (!db || !auth?.currentUser) return;
  const database = db;
  // Best-effort remove Firebase Storage video object if present
  if (storage) {
    try {
      const parentSnap = await getDoc(doc(database, 'kabarku', kabarId));
      const mediaUrl = parentSnap.exists()
        ? (parentSnap.data() as Record<string, unknown>).mediaUrl
        : undefined;
      if (
        typeof mediaUrl === 'string' &&
        (mediaUrl.includes('firebasestorage.googleapis.com') ||
          mediaUrl.includes('firebasestorage.app'))
      ) {
        await deleteObject(storageRef(storage, mediaUrl)).catch(() => undefined);
      }
    } catch {
      // Ignore storage cleanup error
    }
  }
  const subcollections = ['media_chunks', 'views', 'likes', 'comments'] as const;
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
  await evictVideoFromCaches(kabarId);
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
