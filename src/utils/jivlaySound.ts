export type JivlayVoiceGender = 'male' | 'female';

export interface JivlaySoundPrefs {
  enabled: boolean;
  gender: JivlayVoiceGender;
}

export const JIVLAY_NOTIFICATION_SOUND_URL = '/assets/aistudio/jivlaey__1__d00e5c73.mp3';

const SOUND_PREFS_FALLBACK: JivlaySoundPrefs = {
  enabled: true,
  gender: 'male',
};

let cachedNotificationAudio: HTMLAudioElement | null = null;
let lastPlayAtMs = 0;

function getNotificationAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!cachedNotificationAudio) {
    const audio = new Audio(JIVLAY_NOTIFICATION_SOUND_URL);
    audio.preload = 'none';
    audio.loop = false;
    audio.volume = 1;
    audio.playbackRate = 1;
    cachedNotificationAudio = audio;
  }
  return cachedNotificationAudio;
}

/**
 * Plays the original uploaded JIVLAY notification audio exactly once without altering its sound.
 * Respects the user's notification sound ON/OFF preference.
 */
export function playJivlayNotificationSound(enabled = true): void {
  if (!enabled || typeof window === 'undefined') return;

  // Prevent duplicate or overlapping playback for the same notification burst
  const now = Date.now();
  if (now - lastPlayAtMs < 1200) return;

  const audio = getNotificationAudio();
  if (!audio) return;

  if (!audio.paused && !audio.ended) return;
  lastPlayAtMs = now;

  try {
    audio.currentTime = 0;
    audio.loop = false;
    audio.volume = 1;
    audio.playbackRate = 1;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Ignore browser autoplay restrictions silently (never trigger synthetic beep)
      });
    }
  } catch {
    // Ignore playback errors silently
  }
}

/**
 * Plays the JIVLAY notification sound alert when explicitly invoked.
 */
export function playJivlayVoiceAlert(prefs: JivlaySoundPrefs = SOUND_PREFS_FALLBACK): void {
  playJivlayNotificationSound(prefs.enabled);
}

export type OrderIncomingSoundStyle = 'dering_tegas' | 'sirine_cepat' | 'suara_jivlay';

export interface OrderIncomingAlertOptions {
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  allowInSilentMode: boolean;
  soundStyle: OrderIncomingSoundStyle;
}

let orderAlertInterval: number | null = null;
let orderAlertPreviewTimeout: number | null = null;
let orderAlertAudioCtx: AudioContext | null = null;
let orderAlertLoopAudio: HTMLAudioElement | null = null;

function applyPlaybackAudioSession(allowInSilentMode: boolean): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) {
    try {
      // 'playback' channel bypasses hardware ringer switch where OS/browser permits
      nav.audioSession.type = allowInSilentMode ? 'playback' : 'ambient';
    } catch {
      // Ignore unsupported audioSession mutation
    }
  }
}

function getOrderAlertAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!orderAlertAudioCtx) {
    orderAlertAudioCtx = new Ctx();
  }
  if (orderAlertAudioCtx.state === 'suspended') {
    void orderAlertAudioCtx.resume().catch(() => {});
  }
  return orderAlertAudioCtx;
}

function playSingleOrderToneBurst(style: OrderIncomingSoundStyle): void {
  if (style === 'suara_jivlay') {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (!orderAlertLoopAudio) {
      orderAlertLoopAudio = new Audio(JIVLAY_NOTIFICATION_SOUND_URL);
      orderAlertLoopAudio.preload = 'auto';
      orderAlertLoopAudio.volume = 1;
    }
    try {
      orderAlertLoopAudio.currentTime = 0;
      orderAlertLoopAudio.volume = 1;
      void orderAlertLoopAudio.play().catch(() => {});
    } catch {
      // Ignore playback restrictions
    }
    return;
  }

  const ctx = getOrderAlertAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const pattern =
    style === 'sirine_cepat'
      ? [
          { t: 0.0, f: 980, d: 0.14 },
          { t: 0.16, f: 1320, d: 0.14 },
          { t: 0.34, f: 980, d: 0.14 },
          { t: 0.5, f: 1320, d: 0.16 },
          { t: 0.72, f: 1480, d: 0.22 },
        ]
      : [
          // Classic loud Gojek/Grab-style crisp repeating double chime
          { t: 0.0, f: 880, d: 0.18 },
          { t: 0.2, f: 1175, d: 0.22 },
          { t: 0.52, f: 880, d: 0.18 },
          { t: 0.72, f: 1318, d: 0.28 },
        ];

  for (const note of pattern) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = style === 'sirine_cepat' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(note.f, now + note.t);
      gain.gain.setValueAtTime(0.001, now + note.t);
      gain.gain.exponentialRampToValueAtTime(0.45, now + note.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.t);
      osc.stop(now + note.t + note.d + 0.02);
    } catch {
      // Non-fatal audio synthesis error
    }
  }
}

function triggerOrderVibrationPulse(style: OrderIncomingSoundStyle): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    const pattern =
      style === 'sirine_cepat' ? [250, 100, 250, 100, 400] : [450, 180, 450, 180, 600];
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration unsupported/blocked
  }
}

/**
 * Stops any active repeating incoming order ringtone and vibration immediately.
 */
export function stopIncomingOrderAlertLoop(): void {
  if (typeof window !== 'undefined') {
    if (orderAlertInterval !== null) {
      window.clearInterval(orderAlertInterval);
      orderAlertInterval = null;
    }
    if (orderAlertPreviewTimeout !== null) {
      window.clearTimeout(orderAlertPreviewTimeout);
      orderAlertPreviewTimeout = null;
    }
  }
  if (orderAlertLoopAudio) {
    try {
      orderAlertLoopAudio.pause();
      orderAlertLoopAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

/**
 * Starts a loud repeating alert (sound + vibrate) for incoming Mobility orders
 * until the partner accepts or declines the order.
 */
export function startIncomingOrderAlertLoop(opts: OrderIncomingAlertOptions): void {
  stopIncomingOrderAlertLoop();
  if (typeof window === 'undefined') return;
  if (!opts.soundEnabled && !opts.vibrateEnabled) return;

  applyPlaybackAudioSession(opts.allowInSilentMode);

  const runTick = () => {
    if (opts.soundEnabled) playSingleOrderToneBurst(opts.soundStyle);
    if (opts.vibrateEnabled) triggerOrderVibrationPulse(opts.soundStyle);
  };

  runTick();
  const intervalMs =
    opts.soundStyle === 'sirine_cepat' ? 1400 : opts.soundStyle === 'suara_jivlay' ? 2200 : 1850;
  orderAlertInterval = window.setInterval(runTick, intervalMs);
}

/**
 * Plays a short 3.6-second preview of the incoming order alert in settings.
 */
export function previewIncomingOrderAlert(
  opts: OrderIncomingAlertOptions,
  onDone?: () => void
): void {
  startIncomingOrderAlertLoop(opts);
  if (typeof window === 'undefined') return;
  orderAlertPreviewTimeout = window.setTimeout(() => {
    stopIncomingOrderAlertLoop();
    onDone?.();
  }, 3600);
}

/**
 * Triggers a device/lock-screen notification when permitted.
 * Silent by default so user button clicks do not trigger notification audio;
 * pass playSound: true only for genuinely incoming notifications.
 */
export async function showJivlaySystemNotification(
  title: string,
  body: string,
  prefs: JivlaySoundPrefs & { playSound?: boolean } = SOUND_PREFS_FALLBACK
): Promise<void> {
  const shouldPlaySound = Boolean(prefs.playSound) && prefs.enabled;
  if (shouldPlaySound) {
    playJivlayNotificationSound(true);
  }

  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions & { sound?: string } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `jivlay-${Date.now()}`,
    silent: !shouldPlaySound,
    ...(shouldPlaySound ? { sound: JIVLAY_NOTIFICATION_SOUND_URL } : {}),
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch {
    // Non-blocking fallback if browser blocks notifications in iframe
  }
}

/**
 * Hashes a 6-digit PIN using SHA-256 so plaintext PINs are never persisted.
 */
export async function hashPinCode(pin: string): Promise<string> {
  const clean = pin.replace(/\D/g, '');
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`jivlay-pin-v1:${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 0;
  for (let i = 0; i < clean.length; i += 1) {
    h = (h * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return `fb-${h.toString(16)}`;
}

/**
 * Reverse-geocodes GPS coordinates into a clean, human-readable place name
 * without ever exposing numeric latitude/longitude coordinates to users.
 */
export async function reverseGeocodeHumanLabel(
  lat: number,
  lng: number,
  fallbackLabel = 'Lokasi Saat Ini'
): Promise<string> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lng)}&zoom=17&accept-language=id`,
      { signal: controller.signal }
    );
    window.clearTimeout(timer);
    if (!res.ok) return fallbackLabel;
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: {
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        village?: string;
        city_district?: string;
        town?: string;
        city?: string;
        county?: string;
      };
    };
    const addr = data.address;
    if (addr) {
      const primary =
        data.name ||
        addr.road ||
        addr.neighbourhood ||
        addr.village ||
        addr.suburb ||
        addr.city_district;
      const secondary = addr.suburb || addr.city_district || addr.city || addr.town || addr.county;
      if (primary && secondary && primary !== secondary) {
        return `${primary}, ${secondary}`;
      }
      if (primary) return primary;
      if (secondary) return secondary;
    }
    if (data.display_name) {
      const parts = data.display_name
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 2);
      if (parts.length > 0) return parts.join(', ');
    }
    return fallbackLabel;
  } catch {
    return fallbackLabel;
  }
}
