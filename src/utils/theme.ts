import { useEffect, useState } from 'react';
import { getBuiltinWallpaper, getWallpaperConfig } from './wallpaper';

export type ThemeMode = 'wallpaper';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'jivlay_theme_mode';
const WALLPAPER_TONE_CACHE_KEY = 'jivlay_wallpaper_tone_cache_v1';
const WALLPAPER_ACTIVE_TONE_KEY = 'jivlay_wallpaper_active_tone_v1';
const THEME_CHANGE_EVENT = 'jivlay-theme-change';

const THEME_META_COLOR: Record<ResolvedTheme, string> = {
  dark: '#0B1026',
  light: '#FAF6F9',
};

let memoryToneCache: Record<string, ResolvedTheme> | null = null;

function readToneCache(): Record<string, ResolvedTheme> {
  if (memoryToneCache) return memoryToneCache;
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(WALLPAPER_TONE_CACHE_KEY);
    if (!raw) {
      memoryToneCache = {};
      return memoryToneCache;
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, ResolvedTheme> = {};
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (v === 'light' || v === 'dark') {
          clean[k] = v;
        }
      }
    }
    memoryToneCache = clean;
    return clean;
  } catch {
    memoryToneCache = {};
    return memoryToneCache;
  }
}

export function getCachedWallpaperTone(cacheKey: string): ResolvedTheme | null {
  if (!cacheKey) return null;
  const cache = readToneCache();
  return cache[cacheKey] ?? null;
}

export function cacheWallpaperTone(cacheKey: string, tone: ResolvedTheme): void {
  if (!cacheKey || typeof window === 'undefined') return;
  const cache = readToneCache();
  if (cache[cacheKey] === tone) return;
  cache[cacheKey] = tone;
  try {
    window.localStorage.setItem(WALLPAPER_TONE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCustomWallpaperCacheKey(customId: string | undefined, dataUrl: string): string {
  if (customId) return `custom:${customId}`;
  return `custom:${dataUrl.length}:${dataUrl.slice(-48)}`;
}

/**
 * Samples an already-loaded HTMLImageElement on a tiny 24x24 canvas to determine
 * whether the wallpaper is visually light or dark (relative luminance threshold 140/255).
 */
export function detectImageLuminanceTone(img: HTMLImageElement): ResolvedTheme | null {
  try {
    const natW = img.naturalWidth;
    const natH = img.naturalHeight;
    if (!natW || !natH) return null;
    const size = 24;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let sumLum = 0;
    let weightSum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] / 255;
      if (a <= 0.05) continue;
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sumLum += lum * a;
      weightSum += a;
    }
    if (weightSum === 0) return null;
    const avgLum = sumLum / weightSum;
    return avgLum > 140 ? 'light' : 'dark';
  } catch {
    return null;
  }
}

function saveActiveTone(tone: ResolvedTheme): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WALLPAPER_ACTIVE_TONE_KEY, tone);
  } catch {
    // Ignore storage quota errors
  }
}

export function resolveStoredWallpaperTone(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  const cfg = getWallpaperConfig();
  const active = cfg.all;
  if (active.type === 'builtin') {
    const def = getBuiltinWallpaper(active.id);
    if (def) {
      const cached = getCachedWallpaperTone(def.src);
      return cached ?? def.tone;
    }
    return 'dark';
  }
  if (active.type === 'custom') {
    const key = getCustomWallpaperCacheKey(active.customId, active.dataUrl);
    const cached = getCachedWallpaperTone(key);
    return cached ?? active.tone;
  }
  try {
    const saved = window.localStorage.getItem(WALLPAPER_ACTIVE_TONE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore
  }
  return 'dark';
}

export function getStoredThemeMode(): ThemeMode {
  return 'wallpaper';
}

export function getSystemTheme(): ResolvedTheme {
  return resolveStoredWallpaperTone();
}

export function resolveTheme(_mode?: ThemeMode): ResolvedTheme {
  return resolveStoredWallpaperTone();
}

export function applyResolvedTheme(resolved: ResolvedTheme): ResolvedTheme {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.classList.toggle('light', resolved === 'light');
    root.dataset.themeMode = 'wallpaper';
    root.style.colorScheme = resolved;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLOR[resolved]);
    }
  }
  return resolved;
}

export function applyThemeMode(_mode?: ThemeMode): ResolvedTheme {
  return applyResolvedTheme(resolveStoredWallpaperTone());
}

export function setThemeFromWallpaper(tone: ResolvedTheme): void {
  saveActiveTone(tone);
  const resolved = applyResolvedTheme(tone);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(THEME_CHANGE_EVENT, { detail: { mode: 'wallpaper', resolved } })
    );
  }
}

export function setThemeMode(_mode?: ThemeMode): void {
  setThemeFromWallpaper(resolveStoredWallpaperTone());
}

export function initThemeListener(): () => void {
  const initial = resolveStoredWallpaperTone();
  saveActiveTone(initial);
  applyResolvedTheme(initial);

  if (typeof window === 'undefined') return () => {};

  const handleStorageChange = (e: StorageEvent) => {
    if (
      e.key === 'jivlay_wallpaper_config_v1' ||
      e.key === WALLPAPER_TONE_CACHE_KEY ||
      e.key === WALLPAPER_ACTIVE_TONE_KEY
    ) {
      memoryToneCache = null;
      const resolved = applyResolvedTheme(resolveStoredWallpaperTone());
      window.dispatchEvent(
        new CustomEvent(THEME_CHANGE_EVENT, { detail: { mode: 'wallpaper', resolved } })
      );
    }
  };

  window.addEventListener('storage', handleStorageChange);

  return () => {
    window.removeEventListener('storage', handleStorageChange);
  };
}

export function useThemeMode(): {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
} {
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveStoredWallpaperTone()
  );

  useEffect(() => {
    const sync = () => {
      setResolvedTheme(resolveStoredWallpaperTone());
    };

    const handleCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ mode: ThemeMode; resolved: ResolvedTheme }>).detail;
      if (detail?.resolved) {
        setResolvedTheme(detail.resolved);
      } else {
        sync();
      }
    };

    sync();
    window.addEventListener(THEME_CHANGE_EVENT, handleCustom);
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, handleCustom);
    };
  }, []);

  return {
    mode: 'wallpaper',
    resolvedTheme,
    setMode: () => {
      setThemeFromWallpaper(resolveStoredWallpaperTone());
    },
  };
}
