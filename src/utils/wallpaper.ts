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
  | 'wallpaper-terang-11'
  | 'wallpaper-terang-12'
  | 'wallpaper-terang-13'
  | 'wallpaper-terang-14'
  | 'wallpaper-terang-15'
  | 'wallpaper-terang-16'
  | 'wallpaper-terang-17'
  | 'wallpaper-terang-18'
  | 'wallpaper-terang-19'
  | 'wallpaper-terang-20'
  | 'wallpaper-terang-21'
  | 'wallpaper-terang-22'
  | 'wallpaper-terang-23'
  | 'wallpaper-terang-24'
  | 'wallpaper-gelap-1'
  | 'wallpaper-gelap-2'
  | 'wallpaper-gelap-3'
  | 'wallpaper-gelap-4'
  | 'wallpaper-gelap-5'
  | 'wallpaper-gelap-6'
  | 'wallpaper-gelap-7'
  | 'wallpaper-gelap-8'
  | 'wallpaper-gelap-9'
  | 'wallpaper-gelap-10'
  | 'wallpaper-gelap-11'
  | 'wallpaper-gelap-12'
  | 'wallpaper-gelap-13'
  | 'wallpaper-gelap-14'
  | 'wallpaper-gelap-15'
  | 'wallpaper-gelap-16'
  | 'wallpaper-gelap-17'
  | 'wallpaper-gelap-18'
  | 'wallpaper-gelap-19'
  | 'wallpaper-gelap-20'
  | 'wallpaper-gelap-21'
  | 'wallpaper-gelap-22'
  | 'wallpaper-gelap-23'
  | 'wallpaper-gelap-24'
  | 'wallpaper-gelap-25'
  | 'wallpaper-gelap-26'
  | 'wallpaper-gelap-27'
  | 'wallpaper-gelap-28'
  | 'wallpaper-gelap-29'
  | 'wallpaper-gelap-30'
  | 'wallpaper-gelap-31'
  | 'wallpaper-gelap-32';

export type WallpaperSelection =
  | { type: 'default' }
  | { type: 'builtin'; id: BuiltinWallpaperId }
  | {
      type: 'custom';
      customId?: string;
      dataUrl: string;
      posX: number; // 0..100
      posY: number; // 0..100
      scale: number; // 1..2.2
      tone: WallpaperTone;
    };

export interface CustomWallpaperItem {
  id: string;
  label: string;
  dataUrl: string;
  posX: number;
  posY: number;
  scale: number;
  tone: WallpaperTone;
  createdAt: number;
}

export interface WallpaperConfig {
  all: WallpaperSelection;
  dashboard: WallpaperSelection | null;
}

export interface WallpaperDef {
  id: BuiltinWallpaperId;
  tone: WallpaperTone;
  label: string;
  /** Original uploaded portrait image path inside /public/assets/aistudio/. */
  src: string;
  /** Portrait thumbnail path (same original image). */
  thumbSrc: string;
  baseColor: string;
}

const WALLPAPER_STORAGE_KEY = 'jivlay_wallpaper_config_v1';
const WALLPAPER_GALLERY_KEY = 'jivlay_wallpaper_gallery_v1';
const WALLPAPER_DELETED_BUILTIN_KEY = 'jivlay_wallpaper_deleted_builtin_v1';
const WALLPAPER_CHANGE_EVENT = 'jivlay-wallpaper-change';
const WALLPAPER_LIBRARY_CHANGE_EVENT = 'jivlay-wallpaper-library-change';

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

// All 56 unique portrait wallpapers: 20 restored originals + 36 newer additions (100% original files).
export const BUILTIN_WALLPAPERS: WallpaperDef[] = [
  // Wallpaper Terang (10 restored originals + 14 added = 24)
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
  makeEntry('wallpaper-terang-11', 'light', 'Terang 11', 'Screenshot_20270101-004412_56d65f20.png'),
  makeEntry('wallpaper-terang-12', 'light', 'Terang 12', 'Screenshot_20270101-004424_abd1ae7a.png'),
  makeEntry('wallpaper-terang-13', 'light', 'Terang 13', 'IMG-20261231-WA0136_3f320a80.webp'),
  makeEntry('wallpaper-terang-14', 'light', 'Terang 14', 'IMG-20261231-WA0137_bb6f69fb.webp'),
  makeEntry('wallpaper-terang-15', 'light', 'Terang 15', 'IMG-20261231-WA0116_5127de94.webp'),
  makeEntry('wallpaper-terang-16', 'light', 'Terang 16', 'IMG-20261231-WA0129_fd19d825.webp'),
  makeEntry('wallpaper-terang-17', 'light', 'Terang 17', 'IMG-20261231-WA0120_82127072.webp'),
  makeEntry('wallpaper-terang-18', 'light', 'Terang 18', 'IMG-20261231-WA0114_dc182ad1.webp'),
  makeEntry('wallpaper-terang-19', 'light', 'Terang 19', 'IMG-20261231-WA0126_1bce4aa6.webp'),
  makeEntry('wallpaper-terang-20', 'light', 'Terang 20', 'IMG-20261231-WA0130_c7dd6d52.webp'),
  makeEntry('wallpaper-terang-21', 'light', 'Terang 21', 'IMG-20261231-WA0128_b3e313cd.webp'),
  makeEntry('wallpaper-terang-22', 'light', 'Terang 22', 'IMG-20261231-WA0127_d9adb133.webp'),
  makeEntry('wallpaper-terang-23', 'light', 'Terang 23', 'IMG-20261231-WA0117_2ef532bb.webp'),
  makeEntry('wallpaper-terang-24', 'light', 'Terang 24', 'IMG-20261231-WA0119_702fc30c.webp'),
  // Wallpaper Gelap (10 restored originals + 22 added = 32)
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
  makeEntry('wallpaper-gelap-11', 'dark', 'Gelap 11', 'Screenshot_20270101-004417_5a8b7663.png'),
  makeEntry('wallpaper-gelap-12', 'dark', 'Gelap 12', 'Screenshot_20270101-003002_bf7176f1.png'),
  makeEntry('wallpaper-gelap-13', 'dark', 'Gelap 13', 'Screenshot_20270101-004355_028778ab.png'),
  makeEntry('wallpaper-gelap-14', 'dark', 'Gelap 14', 'Screenshot_20270101-004343_b94d89be.png'),
  makeEntry('wallpaper-gelap-15', 'dark', 'Gelap 15', 'Screenshot_20270101-004359_3b819ff1.png'),
  makeEntry('wallpaper-gelap-16', 'dark', 'Gelap 16', 'Screenshot_20270101-004351_0a524db5.png'),
  makeEntry('wallpaper-gelap-17', 'dark', 'Gelap 17', 'Screenshot_20270101-005051_4c71f192.png'),
  makeEntry('wallpaper-gelap-18', 'dark', 'Gelap 18', 'IMG-20261231-WA0142_ffabbc09.webp'),
  makeEntry('wallpaper-gelap-19', 'dark', 'Gelap 19', 'IMG-20261231-WA0123_f0d32ca2.webp'),
  makeEntry('wallpaper-gelap-20', 'dark', 'Gelap 20', 'IMG-20261231-WA0138_fea575a3.webp'),
  makeEntry('wallpaper-gelap-21', 'dark', 'Gelap 21', 'IMG-20261231-WA0134_29a7696f.webp'),
  makeEntry('wallpaper-gelap-22', 'dark', 'Gelap 22', 'IMG-20261231-WA0144_b1c9a1a3.webp'),
  makeEntry('wallpaper-gelap-23', 'dark', 'Gelap 23', 'IMG-20261231-WA0125_0680c807.webp'),
  makeEntry('wallpaper-gelap-24', 'dark', 'Gelap 24', 'IMG-20261231-WA0132_04167ee0.webp'),
  makeEntry('wallpaper-gelap-25', 'dark', 'Gelap 25', 'IMG-20261231-WA0115_987061e6.webp'),
  makeEntry('wallpaper-gelap-26', 'dark', 'Gelap 26', 'IMG-20261231-WA0121_b527c641.webp'),
  makeEntry('wallpaper-gelap-27', 'dark', 'Gelap 27', 'IMG-20261231-WA0133_c1e4b185.webp'),
  makeEntry('wallpaper-gelap-28', 'dark', 'Gelap 28', 'IMG-20261231-WA0131_18c638c8.webp'),
  makeEntry('wallpaper-gelap-29', 'dark', 'Gelap 29', 'IMG-20261231-WA0124_b52f0001.webp'),
  makeEntry('wallpaper-gelap-30', 'dark', 'Gelap 30', 'IMG-20261231-WA0122_a43d6dfa.webp'),
  makeEntry('wallpaper-gelap-31', 'dark', 'Gelap 31', 'IMG-20261231-WA0143_dc9b0e2f.webp'),
  makeEntry('wallpaper-gelap-32', 'dark', 'Gelap 32', 'IMG-20261231-WA0135_5e37ccf1.webp'),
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
      customId: typeof rec.customId === 'string' ? rec.customId : undefined,
      dataUrl: rec.dataUrl,
      posX: typeof rec.posX === 'number' ? Math.max(0, Math.min(100, rec.posX)) : 50,
      posY: typeof rec.posY === 'number' ? Math.max(0, Math.min(100, rec.posY)) : 50,
      scale: typeof rec.scale === 'number' ? Math.max(1, Math.min(2.2, rec.scale)) : 1,
      tone: rec.tone === 'light' ? 'light' : 'dark',
    };
  }
  return { type: 'default' };
}

function sanitizeCustomItem(raw: unknown): CustomWallpaperItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (
    typeof rec.id !== 'string' ||
    typeof rec.dataUrl !== 'string' ||
    !rec.dataUrl.startsWith('data:image/')
  ) {
    return null;
  }
  return {
    id: rec.id,
    label: typeof rec.label === 'string' && rec.label.trim() ? rec.label : 'Galeri',
    dataUrl: rec.dataUrl,
    posX: typeof rec.posX === 'number' ? Math.max(0, Math.min(100, rec.posX)) : 50,
    posY: typeof rec.posY === 'number' ? Math.max(0, Math.min(100, rec.posY)) : 50,
    scale: typeof rec.scale === 'number' ? Math.max(1, Math.min(2.2, rec.scale)) : 1,
    tone: rec.tone === 'light' ? 'light' : 'dark',
    createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
  };
}

export function getCustomWallpaperGallery(): CustomWallpaperItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WALLPAPER_GALLERY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list: CustomWallpaperItem[] = Array.isArray(parsed)
      ? parsed.map(sanitizeCustomItem).filter((item): item is CustomWallpaperItem => item !== null)
      : [];

    // Preserve any legacy single-slot active custom wallpaper inside the gallery list.
    const cfg = getWallpaperConfig();
    const candidates = [cfg.all, cfg.dashboard].filter(
      (sel): sel is Extract<WallpaperSelection, { type: 'custom' }> =>
        Boolean(sel && sel.type === 'custom')
    );
    let migrated = false;
    for (const sel of candidates) {
      const exists = list.some(
        (item) => (sel.customId && item.id === sel.customId) || item.dataUrl === sel.dataUrl
      );
      if (!exists) {
        const idx = list.length + 1;
        list.push({
          id: sel.customId || `custom-legacy-${idx}`,
          label: `Galeri ${idx}`,
          dataUrl: sel.dataUrl,
          posX: sel.posX,
          posY: sel.posY,
          scale: sel.scale,
          tone: sel.tone,
          createdAt: Date.now(),
        });
        migrated = true;
      }
    }
    if (migrated) {
      try {
        window.localStorage.setItem(WALLPAPER_GALLERY_KEY, JSON.stringify(list));
      } catch {
        // Ignore quota errors during passive migration
      }
    }
    return list;
  } catch {
    return [];
  }
}

export function getDeletedBuiltinWallpaperIds(): BuiltinWallpaperId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WALLPAPER_DELETED_BUILTIN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(BUILTIN_WALLPAPERS.map((w) => w.id));
    return parsed.filter((id): id is BuiltinWallpaperId => typeof id === 'string' && validIds.has(id as BuiltinWallpaperId));
  } catch {
    return [];
  }
}

function dispatchLibraryChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(WALLPAPER_LIBRARY_CHANGE_EVENT));
}

function saveCustomWallpaperGallery(next: CustomWallpaperItem[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(WALLPAPER_GALLERY_KEY, JSON.stringify(next));
    dispatchLibraryChange();
    return true;
  } catch {
    return false;
  }
}

function saveDeletedBuiltinIds(next: BuiltinWallpaperId[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(WALLPAPER_DELETED_BUILTIN_KEY, JSON.stringify(next));
    dispatchLibraryChange();
    return true;
  } catch {
    return false;
  }
}

/**
 * Append a new gallery photo as a new item in the saved list without changing the active wallpaper.
 */
export function addCustomWallpaperToGallery(
  input: Omit<CustomWallpaperItem, 'id' | 'label' | 'createdAt'>
): { item: CustomWallpaperItem; saved: boolean } {
  const existing = getCustomWallpaperGallery();
  const nextIndex = existing.length + 1;
  const item: CustomWallpaperItem = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: `Galeri ${nextIndex}`,
    dataUrl: input.dataUrl,
    posX: input.posX,
    posY: input.posY,
    scale: input.scale,
    tone: input.tone,
    createdAt: Date.now(),
  };
  const saved = saveCustomWallpaperGallery([item, ...existing]);
  return { item, saved };
}

export function updateCustomWallpaperInGallery(
  id: string,
  patch: Partial<Pick<CustomWallpaperItem, 'posX' | 'posY' | 'scale'>>
): boolean {
  const existing = getCustomWallpaperGallery();
  const next = existing.map((item) => (item.id === id ? { ...item, ...patch } : item));
  return saveCustomWallpaperGallery(next);
}

/**
 * Remove a saved custom wallpaper item only when explicitly requested by the user.
 * Resets active selection only if this exact item was currently in use.
 */
export function deleteCustomWallpaperFromGallery(id: string): void {
  const existing = getCustomWallpaperGallery();
  const target = existing.find((item) => item.id === id);
  const next = existing.filter((item) => item.id !== id);
  saveCustomWallpaperGallery(next);

  const cfg = getWallpaperConfig();
  const matchesTarget = (sel: WallpaperSelection | null): boolean =>
    Boolean(
      sel &&
        sel.type === 'custom' &&
        (sel.customId === id || (target && !sel.customId && sel.dataUrl === target.dataUrl))
    );
  if (matchesTarget(cfg.all) || matchesTarget(cfg.dashboard)) {
    saveWallpaperConfig({
      all: matchesTarget(cfg.all) ? { type: 'default' } : cfg.all,
      dashboard: matchesTarget(cfg.dashboard) ? null : cfg.dashboard,
    });
  }
}

/**
 * Hide/delete a built-in wallpaper only when explicitly requested by the user.
 * Resets active selection only if this exact item was currently in use.
 */
export function deleteBuiltinWallpaper(id: BuiltinWallpaperId): void {
  const existing = getDeletedBuiltinWallpaperIds();
  if (!existing.includes(id)) {
    saveDeletedBuiltinIds([...existing, id]);
  }
  const cfg = getWallpaperConfig();
  const matchesAll = cfg.all.type === 'builtin' && cfg.all.id === id;
  const matchesDash = cfg.dashboard?.type === 'builtin' && cfg.dashboard.id === id;
  if (matchesAll || matchesDash) {
    saveWallpaperConfig({
      all: matchesAll ? { type: 'default' } : cfg.all,
      dashboard: matchesDash ? null : cfg.dashboard,
    });
  }
}

export function useWallpaperLibrary(): {
  customGallery: CustomWallpaperItem[];
  deletedBuiltinIds: BuiltinWallpaperId[];
} {
  const [customGallery, setCustomGallery] = useState<CustomWallpaperItem[]>(() =>
    getCustomWallpaperGallery()
  );
  const [deletedBuiltinIds, setDeletedBuiltinIds] = useState<BuiltinWallpaperId[]>(() =>
    getDeletedBuiltinWallpaperIds()
  );

  useEffect(() => {
    const sync = () => {
      setCustomGallery(getCustomWallpaperGallery());
      setDeletedBuiltinIds(getDeletedBuiltinWallpaperIds());
    };
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === WALLPAPER_GALLERY_KEY ||
        e.key === WALLPAPER_DELETED_BUILTIN_KEY ||
        e.key === WALLPAPER_STORAGE_KEY
      ) {
        sync();
      }
    };
    window.addEventListener(WALLPAPER_LIBRARY_CHANGE_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(WALLPAPER_LIBRARY_CHANGE_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return { customGallery, deletedBuiltinIds };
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
