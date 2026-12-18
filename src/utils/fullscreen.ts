interface NativeAndroidBridge {
  enterFullscreen?: () => void;
  setImmersiveMode?: (enabled: boolean) => void;
  hideSystemBars?: () => void;
  enableEdgeToEdge?: () => void;
}

interface CapacitorStatusBarPlugin {
  hide?: () => Promise<void>;
  setOverlaysWebView?: (options: { overlay: boolean }) => Promise<void>;
}

interface CapacitorNavigationBarPlugin {
  hide?: () => Promise<void>;
}

interface CordovaAndroidFullScreen {
  immersiveMode?: (success?: () => void, error?: () => void) => void;
}

interface CordovaStatusBar {
  hide?: () => void;
  overlaysWebView?: (overlay: boolean) => void;
}

declare global {
  interface Window {
    Android?: NativeAndroidBridge;
    JivlayNative?: NativeAndroidBridge;
    AndroidFullScreen?: CordovaAndroidFullScreen;
    StatusBar?: CordovaStatusBar;
    Capacitor?: {
      Plugins?: {
        StatusBar?: CapacitorStatusBarPlugin;
        NavigationBar?: CapacitorNavigationBarPlugin;
      };
    };
  }
}

function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isStandaloneMode(): boolean {
  return (
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function syncViewportDimensions(): void {
  const vv = window.visualViewport;
  const innerH = window.innerHeight;
  const innerW = window.innerWidth;

  if (vv && vv.height > 0 && Math.abs(innerH - vv.height) > 4) {
    document.documentElement.style.setProperty('--app-height', `${vv.height}px`);
    document.documentElement.style.setProperty('--app-offset-top', `${Math.max(0, vv.offsetTop)}px`);
  } else {
    document.documentElement.style.setProperty('--app-height', '100dvh');
    document.documentElement.style.setProperty('--app-offset-top', '0px');
  }

  if (vv && vv.width > 0 && Math.abs(innerW - vv.width) > 4) {
    document.documentElement.style.setProperty('--app-width', `${vv.width}px`);
  } else {
    document.documentElement.style.setProperty('--app-width', '100vw');
  }

  if (window.scrollX !== 0 || window.scrollY !== 0) {
    window.scrollTo(0, 0);
  }
}

function invokeNativeImmersive(): void {
  try {
    window.Android?.enableEdgeToEdge?.();
    window.Android?.enterFullscreen?.();
    window.Android?.setImmersiveMode?.(true);
    window.Android?.hideSystemBars?.();

    window.JivlayNative?.enableEdgeToEdge?.();
    window.JivlayNative?.enterFullscreen?.();
    window.JivlayNative?.setImmersiveMode?.(true);
    window.JivlayNative?.hideSystemBars?.();

    window.AndroidFullScreen?.immersiveMode?.();
    window.StatusBar?.overlaysWebView?.(true);
    window.StatusBar?.hide?.();

    window.Capacitor?.Plugins?.StatusBar?.setOverlaysWebView?.({ overlay: true }).catch(() => {});
    window.Capacitor?.Plugins?.StatusBar?.hide?.().catch(() => {});
    window.Capacitor?.Plugins?.NavigationBar?.hide?.().catch(() => {});
  } catch {
    // Native bridge not available in standard browser
  }
}

async function requestBrowserFullscreenSafe(): Promise<boolean> {
  // Host preview iframe controls outer bounds; never interfere with parent frame
  if (isEmbeddedIframe()) return false;
  if (isStandaloneMode()) return true;

  const doc = document as Document & {
    webkitFullscreenEnabled?: boolean;
    webkitFullscreenElement?: Element | null;
  };
  const enabled = Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
  if (!enabled) return false;
  if (doc.fullscreenElement || doc.webkitFullscreenElement) return true;

  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      mozRequestFullScreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
      return Boolean(document.fullscreenElement);
    }
    if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
      return Boolean(doc.webkitFullscreenElement || document.fullscreenElement);
    }
    if (el.mozRequestFullScreen) {
      await el.mozRequestFullScreen();
      return true;
    }
    if (el.msRequestFullscreen) {
      await el.msRequestFullscreen();
      return true;
    }
  } catch {
    // Browser requires valid click/touchend/keydown activation or blocks fullscreen
  }
  return false;
}

export function initGlobalFullscreen(): () => void {
  let enteredOnce = Boolean(document.fullscreenElement);
  let userExited = false;
  let rafSyncId: number | null = null;

  const scheduleSync = () => {
    syncViewportDimensions();
    if (rafSyncId !== null) cancelAnimationFrame(rafSyncId);
    rafSyncId = requestAnimationFrame(() => {
      syncViewportDimensions();
      rafSyncId = null;
    });
  };

  scheduleSync();
  invokeNativeImmersive();

  const onViewportChange = () => {
    scheduleSync();
    invokeNativeImmersive();
  };

  const onFullscreenChange = () => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const isNowFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
    if (isNowFs) {
      enteredOnce = true;
    } else if (enteredOnce) {
      userExited = true;
    }
    scheduleSync();
  };

  // Chromium / Android Chrome requires click, touchend, or keydown (pointerdown is NOT valid user activation)
  const onValidActivation = () => {
    invokeNativeImmersive();
    if (enteredOnce || userExited) return;
    void requestBrowserFullscreenSafe().then((ok) => {
      if (ok) {
        enteredOnce = true;
        scheduleSync();
      }
    });
  };

  window.addEventListener('resize', onViewportChange, { passive: true });
  window.addEventListener('orientationchange', onViewportChange, { passive: true });
  window.visualViewport?.addEventListener('resize', onViewportChange, { passive: true });
  window.visualViewport?.addEventListener('scroll', onViewportChange, { passive: true });
  document.addEventListener('visibilitychange', onViewportChange, { passive: true });
  document.addEventListener('fullscreenchange', onFullscreenChange, { passive: true });
  document.addEventListener('webkitfullscreenchange', onFullscreenChange, { passive: true });

  window.addEventListener('click', onValidActivation, { capture: true, passive: true });
  window.addEventListener('touchend', onValidActivation, { capture: true, passive: true });
  window.addEventListener('keydown', onValidActivation, { capture: true, passive: true });

  return () => {
    if (rafSyncId !== null) cancelAnimationFrame(rafSyncId);
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('orientationchange', onViewportChange);
    window.visualViewport?.removeEventListener('resize', onViewportChange);
    window.visualViewport?.removeEventListener('scroll', onViewportChange);
    document.removeEventListener('visibilitychange', onViewportChange);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    window.removeEventListener('click', onValidActivation, { capture: true });
    window.removeEventListener('touchend', onValidActivation, { capture: true });
    window.removeEventListener('keydown', onValidActivation, { capture: true });
  };
}
