import { useEffect, useState } from 'react';
import { getBuiltinWallpaper, getWallpaperConfig } from './wallpaper';

export type ThemeMode = 'wallpaper';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'jivlay_theme_mode';
const THEME_CHANGE_EVENT = 'jivlay-theme-change';

const THEME_META_COLOR: Record<ResolvedTheme, string> = {
  dark: '#0B1026',
  light: '#FAF6F9',
};

export function resolveStoredWallpaperTone(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  const cfg = getWallpaperConfig();
  const active = cfg.all;
  if (active.type === 'builtin') {
    return getBuiltinWallpaper(active.id)?.tone ?? 'dark';
  }
  if (active.type === 'custom') {
    return active.tone;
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
  applyResolvedTheme(resolveStoredWallpaperTone());

  if (typeof window === 'undefined') return () => {};

  const handleStorageChange = (e: StorageEvent) => {
    if (e.key === 'jivlay_wallpaper_config_v1') {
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
