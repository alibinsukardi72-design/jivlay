import { NotificationSoundId } from '../types/jivlay';

export type JivlayVoiceGender = 'male' | 'female';

export interface JivlaySoundPrefs {
  enabled: boolean;
  gender: JivlayVoiceGender;
  soundId?: NotificationSoundId;
}

export const JIVLAY_NOTIFICATION_SOUND_URL = '/assets/aistudio/jivlaey__1__d00e5c73.mp3';

export const NOTIFICATION_SOUND_OPTIONS: readonly {
  id: NotificationSoundId;
  label: string;
  src: string;
}[] = [
  {
    id: 'jivlay',
    label: 'Notifikasi JIVLAY',
    src: '/assets/aistudio/jivlaey__1__d00e5c73.mp3',
  },
  {
    id: 'notif_1',
    label: 'Suara Notifikasi 1',
    src: '/assets/aistudio/universfield-new-notification-041-493473_96ab01a2.mp3',
  },
  {
    id: 'notif_2',
    label: 'Suara Notifikasi 2',
    src: '/assets/aistudio/universfield-simple-notification-152054_eeba885a.mp3',
  },
  {
    id: 'notif_3',
    label: 'Suara Notifikasi 3',
    src: '/assets/aistudio/universfield-new-notification-036-485897_1431ec6e.mp3',
  },
];

export function getNotificationSoundUrl(soundId?: NotificationSoundId): string {
  const match = NOTIFICATION_SOUND_OPTIONS.find((opt) => opt.id === soundId);
  return match ? match.src : JIVLAY_NOTIFICATION_SOUND_URL;
}

const SOUND_PREFS_FALLBACK: JivlaySoundPrefs = {
  enabled: true,
  gender: 'male',
  soundId: 'jivlay',
};

const cachedNotificationAudios = new Map<string, HTMLAudioElement>();
let lastPlayAtMs = 0;

function getNotificationAudio(soundId?: NotificationSoundId): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  const src = getNotificationSoundUrl(soundId);
  let audio = cachedNotificationAudios.get(src);
  if (!audio) {
    audio = new Audio(src);
    audio.preload = 'auto';
    audio.loop = false;
    audio.volume = 1;
    audio.playbackRate = 1;
    cachedNotificationAudios.set(src, audio);
  }
  return audio;
}

/**
 * Plays the selected original uploaded notification audio exactly once without altering its sound.
 * Respects the user's notification sound ON/OFF preference.
 */
export function playJivlayNotificationSound(
  enabled = true,
  soundId: NotificationSoundId = 'jivlay'
): void {
  if (!enabled || typeof window === 'undefined') return;

  // Prevent duplicate or overlapping playback for the same notification burst
  const now = Date.now();
  if (now - lastPlayAtMs < 1200) return;

  const audio = getNotificationAudio(soundId);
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
        // Ignore browser autoplay restrictions silently
      });
    }
  } catch {
    // Ignore playback errors silently
  }
}

/**
 * Plays the selected notification sound alert when explicitly invoked.
 */
export function playJivlayVoiceAlert(prefs: JivlaySoundPrefs = SOUND_PREFS_FALLBACK): void {
  playJivlayNotificationSound(prefs.enabled, prefs.soundId ?? 'jivlay');
}

export interface OrderIncomingAlertOptions {
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  allowInSilentMode: boolean;
  soundId?: NotificationSoundId;
}

let orderAlertInterval: number | null = null;
let orderVibrateInterval: number | null = null;
let orderAlertLoopAudio: HTMLAudioElement | null = null;

const INCOMING_ORDER_VIBRATE_PATTERN = [500, 300, 500, 300, 500];
const INCOMING_ORDER_VIBRATE_CYCLE_MS = 2000;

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

function playSingleJivlayOrderSound(soundId: NotificationSoundId = 'jivlay'): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  const src = getNotificationSoundUrl(soundId);
  if (!orderAlertLoopAudio || orderAlertLoopAudio.dataset.soundSrc !== src) {
    if (orderAlertLoopAudio) {
      try {
        orderAlertLoopAudio.pause();
        orderAlertLoopAudio.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    orderAlertLoopAudio = new Audio(src);
    orderAlertLoopAudio.dataset.soundSrc = src;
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
}

function triggerOrderVibrationPulse(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(INCOMING_ORDER_VIBRATE_PATTERN);
  } catch {
    // Ignore vibration unsupported/blocked
  }
}

/**
 * Plays the selected notification sound immediately and optionally vibrates once.
 * When caller triggers navigator.vibrate directly inside a click handler, pass vibrate=false.
 */
export function playJivlayOrderOnce(
  allowInSilentMode = true,
  vibrate = true,
  soundId: NotificationSoundId = 'jivlay'
): void {
  if (typeof window === 'undefined') return;
  if (orderAlertInterval !== null) {
    window.clearInterval(orderAlertInterval);
    orderAlertInterval = null;
  }
  if (orderVibrateInterval !== null) {
    window.clearInterval(orderVibrateInterval);
    orderVibrateInterval = null;
  }
  applyPlaybackAudioSession(allowInSilentMode);
  playSingleJivlayOrderSound(soundId);
  if (vibrate) {
    triggerOrderVibrationPulse();
  }
}

/**
 * Stops any active repeating incoming order sound and vibration immediately.
 * Only calls navigator.vibrate(0) when an incoming order vibration loop was active
 * or when explicitly forced (order accepted / declined / timed out).
 */
export function stopIncomingOrderAlertLoop(forceStopVibration = false): void {
  const wasVibrating = orderVibrateInterval !== null;
  if (typeof window !== 'undefined') {
    if (orderAlertInterval !== null) {
      window.clearInterval(orderAlertInterval);
      orderAlertInterval = null;
    }
    if (orderVibrateInterval !== null) {
      window.clearInterval(orderVibrateInterval);
      orderVibrateInterval = null;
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
  if (
    (wasVibrating || forceStopVibration) &&
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  ) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

/**
 * Starts repeating selected Mobility notification sound + vibration for incoming orders
 * until the partner accepts, declines, or the order times out.
 */
export function startIncomingOrderAlertLoop(opts: OrderIncomingAlertOptions): void {
  if (typeof window !== 'undefined') {
    if (orderAlertInterval !== null) {
      window.clearInterval(orderAlertInterval);
      orderAlertInterval = null;
    }
    if (orderVibrateInterval !== null) {
      window.clearInterval(orderVibrateInterval);
      orderVibrateInterval = null;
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
  if (typeof window === 'undefined') return;
  if (!opts.soundEnabled && !opts.vibrateEnabled) return;

  applyPlaybackAudioSession(opts.allowInSilentMode);
  const chosenSoundId = opts.soundId ?? 'jivlay';

  if (opts.soundEnabled) {
    playSingleJivlayOrderSound(chosenSoundId);
    orderAlertInterval = window.setInterval(() => {
      playSingleJivlayOrderSound(chosenSoundId);
    }, 2200);
  }

  if (opts.vibrateEnabled) {
    triggerOrderVibrationPulse();
    orderVibrateInterval = window.setInterval(
      triggerOrderVibrationPulse,
      INCOMING_ORDER_VIBRATE_CYCLE_MS
    );
  }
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
  const chosenSoundId = prefs.soundId ?? 'jivlay';
  const shouldPlaySound = Boolean(prefs.playSound) && prefs.enabled;
  if (shouldPlaySound) {
    playJivlayNotificationSound(true, chosenSoundId);
  }

  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;

  const soundUrl = getNotificationSoundUrl(chosenSoundId);
  const options: NotificationOptions & { sound?: string } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `jivlay-${Date.now()}`,
    silent: !shouldPlaySound,
    ...(shouldPlaySound ? { sound: soundUrl } : {}),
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
