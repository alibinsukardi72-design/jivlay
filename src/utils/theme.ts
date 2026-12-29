import { useEffect, useState } from 'react';

export type ThemeMode = 'system' | 'dark' | 'light';
export type ResolvedTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'jivlay_theme_mode';
const THEME_CHANGE_EVENT = 'jivlay-theme-change';

const THEME_META_COLOR: Record<ResolvedTheme, string> = {
  dark: '#0B1026',
  light: '#FAF6F9',
};

export function getStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'system';
}

export function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? getSystemTheme() : mode;
}

export function applyThemeMode(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.classList.toggle('light', resolved === 'light');
    root.dataset.themeMode = mode;
    root.style.colorScheme = resolved;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLOR[resolved]);
    }
  }
  return resolved;
}

export function setThemeMode(mode: ThemeMode): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  }
  const resolved = applyThemeMode(mode);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(THEME_CHANGE_EVENT, { detail: { mode, resolved } })
    );
  }
}

export function initThemeListener(): () => void {
  const current = getStoredThemeMode();
  applyThemeMode(current);

  if (typeof window === 'undefined') return () => {};

  const mql =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const handleSystemChange = () => {
    const stored = getStoredThemeMode();
    if (stored === 'system') {
      const resolved = applyThemeMode('system');
      window.dispatchEvent(
        new CustomEvent(THEME_CHANGE_EVENT, { detail: { mode: 'system', resolved } })
      );
    }
  };

  const handleStorageChange = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY) {
      const next = getStoredThemeMode();
      const resolved = applyThemeMode(next);
      window.dispatchEvent(
        new CustomEvent(THEME_CHANGE_EVENT, { detail: { mode: next, resolved } })
      );
    }
  };

  if (mql) {
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleSystemChange);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(handleSystemChange);
    }
  }
  window.addEventListener('storage', handleStorageChange);

  return () => {
    if (mql) {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', handleSystemChange);
      } else if (typeof mql.removeListener === 'function') {
        mql.removeListener(handleSystemChange);
      }
    }
    window.removeEventListener('storage', handleStorageChange);
  };
}

export function useThemeMode(): {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
} {
  const [mode, setModeState] = useState<ThemeMode>(() => getStoredThemeMode());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getStoredThemeMode())
  );

  useEffect(() => {
    const sync = () => {
      const nextMode = getStoredThemeMode();
      setModeState(nextMode);
      setResolvedTheme(resolveTheme(nextMode));
    };

    const handleCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ mode: ThemeMode; resolved: ResolvedTheme }>).detail;
      if (detail) {
        setModeState(detail.mode);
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
    mode,
    resolvedTheme,
    setMode: (next: ThemeMode) => {
      setThemeMode(next);
    },
  };
}
