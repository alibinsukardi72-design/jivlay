import { useEffect, useState } from 'react';
import { ActiveUserMode, AppScreenId } from '../types/jivlay';

export type WallpaperScope = 'all' | 'dashboard';
export type WallpaperTone = 'light' | 'dark';

export type BuiltinWallpaperId =
  | 'wallpaper-terang-1'
  | 'wallpaper-terang-2'
  | 'wallpaper-terang-3'
  | 'wallpaper-terang-4'
  | 'wallpaper-terang-5'
  | 'wallpaper-terang-6'
  | 'wallpaper-terang-7'
  | 'wallpaper-terang-8'
  | 'wallpaper-terang-9'
  | 'wallpaper-terang-10'
  | 'wallpaper-gelap-1'
  | 'wallpaper-gelap-2'
  | 'wallpaper-gelap-3'
  | 'wallpaper-gelap-4'
  | 'wallpaper-gelap-5'
  | 'wallpaper-gelap-6'
  | 'wallpaper-gelap-7'
  | 'wallpaper-gelap-8'
  | 'wallpaper-gelap-9'
  | 'wallpaper-gelap-10';

export type WallpaperSelection =
  | { type: 'default' }
  | { type: 'builtin'; id: BuiltinWallpaperId }
  | {
      type: 'custom';
      dataUrl: string;
      posX: number; // 0..100
      posY: number; // 0..100
      scale: number; // 1..2.2
      tone: WallpaperTone;
    };

export interface WallpaperConfig {
  all: WallpaperSelection;
  dashboard: WallpaperSelection | null;
}

export interface WallpaperDef {
  id: BuiltinWallpaperId;
  tone: WallpaperTone;
  label: string;
  /** Compressed WebP full-size file path (max 1080px wide) inside /public/assets/wallpapers/. */
  src: string;
  /** Portrait 9:16 thumbnail WebP path inside /public/assets/wallpapers/thumbs/. */
  thumbSrc: string;
  baseColor: string;
}

const WALLPAPER_STORAGE_KEY = 'jivlay_wallpaper_config_v1';
const WALLPAPER_CHANGE_EVENT = 'jivlay-wallpaper-change';

function makeEntry(
  id: BuiltinWallpaperId,
  tone: WallpaperTone,
  label: string,
  fileName: string
): WallpaperDef {
  const path = `/assets/aistudio/${fileName}`;
  return {
    id,
    tone,
    label,
    src: path,
    thumbSrc: path,
    baseColor: tone === 'light' ? '#FAF6F9' : '#0B1026',
  };
}

// Exact 20 uploaded portrait WebP wallpapers (1152x2048), referenced directly 100% as originals.
export const BUILTIN_WALLPAPERS: WallpaperDef[] = [
  makeEntry('wallpaper-terang-1', 'light', 'Terang 1', 'IMG-20261229-WA0065_67ef300b.webp'),
  makeEntry('wallpaper-terang-2', 'light', 'Terang 2', 'IMG-20261229-WA0066_6e420a9f.webp'),
  makeEntry('wallpaper-terang-3', 'light', 'Terang 3', 'IMG-20261229-WA0067_8f19b57e.webp'),
  makeEntry('wallpaper-terang-4', 'light', 'Terang 4', 'IMG-20261229-WA0068_fb04104e.webp'),
  makeEntry('wallpaper-terang-5', 'light', 'Terang 5', 'IMG-20261229-WA0069_20877e11.webp'),
  makeEntry('wallpaper-terang-6', 'light', 'Terang 6', 'IMG-20261229-WA0075_fa936c39.webp'),
  makeEntry('wallpaper-terang-7', 'light', 'Terang 7', 'IMG-20261229-WA0076_86ff376e.webp'),
  makeEntry('wallpaper-terang-8', 'light', 'Terang 8', 'IMG-20261230-WA0109_1571c4aa.webp'),
  makeEntry('wallpaper-terang-9', 'light', 'Terang 9', 'IMG-20261230-WA0110_c79ea3d2.webp'),
  makeEntry('wallpaper-terang-10', 'light', 'Terang 10', 'IMG-20261230-WA0111_759378ae.webp'),
  makeEntry('wallpaper-gelap-1', 'dark', 'Gelap 1', 'IMG-20261229-WA0070_ca3b6998.webp'),
  makeEntry('wallpaper-gelap-2', 'dark', 'Gelap 2', 'IMG-20261229-WA0071_c7d6c665.webp'),
  makeEntry('wallpaper-gelap-3', 'dark', 'Gelap 3', 'IMG-20261229-WA0072_1bbd1fdd.webp'),
  makeEntry('wallpaper-gelap-4', 'dark', 'Gelap 4', 'IMG-20261229-WA0073_d906c88b.webp'),
  makeEntry('wallpaper-gelap-5', 'dark', 'Gelap 5', 'IMG-20261229-WA0074_687db4aa.webp'),
  makeEntry('wallpaper-gelap-6', 'dark', 'Gelap 6', 'IMG-20261229-WA0077_84c87374.webp'),
  makeEntry('wallpaper-gelap-7', 'dark', 'Gelap 7', 'IMG-20261229-WA0078_21fa9ca4.webp'),
  makeEntry('wallpaper-gelap-8', 'dark', 'Gelap 8', 'IMG-20261230-WA0106_46397331.webp'),
  makeEntry('wallpaper-gelap-9', 'dark', 'Gelap 9', 'IMG-20261230-WA0107_8c41aa37.webp'),
  makeEntry('wallpaper-gelap-10', 'dark', 'Gelap 10', 'IMG-20261230-WA0108_95f15495.webp'),
];

export function getBuiltinWallpaper(id: BuiltinWallpaperId): WallpaperDef | undefined {
  return BUILTIN_WALLPAPERS.find((w) => w.id === id);
}

const DEFAULT_CONFIG: WallpaperConfig = {
  all: { type: 'default' },
  dashboard: null,
};

function sanitizeSelection(raw: unknown): WallpaperSelection {
  if (!raw || typeof raw !== 'object') return { type: 'default' };
  const rec = raw as Record<string, unknown>;
  if (rec.type === 'builtin' && typeof rec.id === 'string') {
    if (BUILTIN_WALLPAPERS.some((w) => w.id === rec.id)) {
      return { type: 'builtin', id: rec.id as BuiltinWallpaperId };
    }
  }
  if (
    rec.type === 'custom' &&
    typeof rec.dataUrl === 'string' &&
    rec.dataUrl.startsWith('data:image/')
  ) {
    return {
      type: 'custom',
      dataUrl: rec.dataUrl,
      posX: typeof rec.posX === 'number' ? Math.max(0, Math.min(100, rec.posX)) : 50,
      posY: typeof rec.posY === 'number' ? Math.max(0, Math.min(100, rec.posY)) : 50,
      scale: typeof rec.scale === 'number' ? Math.max(1, Math.min(2.2, rec.scale)) : 1,
      tone: rec.tone === 'light' ? 'light' : 'dark',
    };
  }
  return { type: 'default' };
}

export function getWallpaperConfig(): WallpaperConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(WALLPAPER_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      all: sanitizeSelection(parsed.all),
      dashboard: parsed.dashboard ? sanitizeSelection(parsed.dashboard) : null,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveWallpaperConfig(next: WallpaperConfig): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(WALLPAPER_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(WALLPAPER_CHANGE_EVENT, { detail: next }));
    return true;
  } catch {
    return false;
  }
}

export function applyWallpaper(selection: WallpaperSelection, scope: WallpaperScope): boolean {
  const current = getWallpaperConfig();
  const next: WallpaperConfig =
    scope === 'all'
      ? { all: selection, dashboard: null }
      : { all: current.all, dashboard: selection };
  return saveWallpaperConfig(next);
}

export function restoreDefaultWallpaper(): void {
  saveWallpaperConfig({ all: { type: 'default' }, dashboard: null });
}

export function isDashboardScreenForRole(screen: AppScreenId, userMode: ActiveUserMode): boolean {
  if (userMode === 'driver') {
    return (
      screen === 'mobility' ||
      screen === 'mobility-driver' ||
      screen === 'mobility-driver-register' ||
      screen === 'mobility-driver-orders' ||
      screen === 'mobility-driver-active' ||
      screen === 'mobility-driver-complete' ||
      screen === 'mobility-driver-earnings' ||
      screen === 'mobility-driver-profile'
    );
  }
  return (
    screen === 'mobility-customer' ||
    screen === 'mobility-ride' ||
    screen === 'mobility-ride-active' ||
    screen === 'mobility-pickup-sim' ||
    screen === 'mobility-food' ||
    screen === 'mobility-courier' ||
    screen === 'mobility-history'
  );
}

export function resolveActiveWallpaper(
  config: WallpaperConfig,
  screen: AppScreenId,
  userMode: ActiveUserMode
): WallpaperSelection {
  if (isDashboardScreenForRole(screen, userMode) && config.dashboard) {
    return config.dashboard;
  }
  return config.all;
}

export function useWallpaperConfig(): WallpaperConfig {
  const [config, setConfig] = useState<WallpaperConfig>(() => getWallpaperConfig());

  useEffect(() => {
    const sync = () => setConfig(getWallpaperConfig());
    const handleCustom = (e: Event) => {
      const detail = (e as CustomEvent<WallpaperConfig>).detail;
      if (detail) setConfig(detail);
      else sync();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === WALLPAPER_STORAGE_KEY) sync();
    };
    window.addEventListener(WALLPAPER_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(WALLPAPER_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return config;
}

/**
 * Compress a user-selected gallery photo purely on-device via canvas (WebP when supported,
 * fallback JPEG), max width 1080px. Never uploads to any server.
 */
export async function compressGalleryPhoto(
  file: File
): Promise<{ dataUrl: string; tone: WallpaperTone }> {
  const imageDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak didukung'));
    el.src = imageDataUrl;
  });

  const maxWidth = 1080;
  const maxHeight = 1920;
  const ratio = Math.min(
    1,
    maxWidth / Math.max(1, img.naturalWidth || 800),
    maxHeight / Math.max(1, img.naturalHeight || 1200)
  );
  const targetW = Math.max(1, Math.round((img.naturalWidth || 800) * ratio));
  const targetH = Math.max(1, Math.round((img.naturalHeight || 1200) * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia di perangkat ini');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let sumLum = 0;
  let count = 0;
  try {
    const sampleW = Math.min(32, targetW);
    const sampleH = Math.min(32, targetH);
    const tmp = document.createElement('canvas');
    tmp.width = sampleW;
    tmp.height = sampleH;
    const tctx = tmp.getContext('2d');
    if (tctx) {
      tctx.drawImage(canvas, 0, 0, sampleW, sampleH);
      const data = tctx.getImageData(0, 0, sampleW, sampleH).data;
      for (let i = 0; i < data.length; i += 4) {
        sumLum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        count++;
      }
    }
  } catch {
    // Default dark tone if pixel read fails
  }
  const avgLum = count > 0 ? sumLum / count : 80;
  const tone: WallpaperTone = avgLum > 140 ? 'light' : 'dark';

  let dataUrl = canvas.toDataURL('image/webp', 0.78);
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.74);
  }
  if (dataUrl.length > 900_000) {
    const tighter = canvas.toDataURL('image/webp', 0.6);
    dataUrl = tighter.startsWith('data:image/webp')
      ? tighter
      : canvas.toDataURL('image/jpeg', 0.56);
  }

  return { dataUrl, tone };
}
