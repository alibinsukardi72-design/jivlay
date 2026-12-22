export type JivlayVoiceGender = 'male' | 'female';

export interface JivlaySoundPrefs {
  enabled: boolean;
  gender: JivlayVoiceGender;
}

const SOUND_PREFS_FALLBACK: JivlaySoundPrefs = {
  enabled: true,
  gender: 'male',
};

function selectIndonesianVoice(
  voices: SpeechSynthesisVoice[],
  gender: JivlayVoiceGender
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const idVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('id'));
  const pool = idVoices.length > 0 ? idVoices : voices;

  const femaleHints = ['female', 'perempuan', 'wanita', 'gadis', 'damayanti', 'sari', 'putri', 'zira', 'samantha', 'karen'];
  const maleHints = ['male', 'laki', 'pria', 'ardhika', 'andika', 'budi', 'david', 'daniel', 'mark', 'rishi'];
  const hints = gender === 'female' ? femaleHints : maleHints;

  const matched = pool.find((v) => {
    const label = `${v.name} ${v.voiceURI}`.toLowerCase();
    return hints.some((h) => label.includes(h));
  });
  return matched ?? pool[0] ?? null;
}

function playSubtleFallbackTone(gender: JivlayVoiceGender): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(gender === 'female' ? 620 : 420, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 500);
  } catch {
    // Ignore audio context restriction if user has not interacted yet
  }
}

/**
 * Plays a short, crisp (~1s) single-word voice alert saying "JIVLAY".
 * Respects user preference for polite male or friendly female voice and ON/OFF toggle.
 */
export function playJivlayVoiceAlert(prefs: JivlaySoundPrefs = SOUND_PREFS_FALLBACK): void {
  if (!prefs.enabled || typeof window === 'undefined') return;

  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    playSubtleFallbackTone(prefs.gender);
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance('JIVLAY');
    utter.lang = 'id-ID';
    utter.volume = 1;
    // Slight pitch & rate tuning so male sounds polite/calm and female sounds warm/friendly
    utter.rate = prefs.gender === 'female' ? 1.05 : 0.96;
    utter.pitch = prefs.gender === 'female' ? 1.15 : 0.85;

    const voices = window.speechSynthesis.getVoices();
    const chosen = selectIndonesianVoice(voices, prefs.gender);
    if (chosen) {
      utter.voice = chosen;
    }

    let settled = false;
    utter.onerror = () => {
      if (!settled) {
        settled = true;
        playSubtleFallbackTone(prefs.gender);
      }
    };

    window.speechSynthesis.speak(utter);

    // Ensure speech alert stays short (~1s max)
    window.setTimeout(() => {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
    }, 1150);
  } catch {
    playSubtleFallbackTone(prefs.gender);
  }
}

/**
 * Triggers a device/lock-screen notification when permitted and plays the short "JIVLAY" voice alert.
 */
export async function showJivlaySystemNotification(
  title: string,
  body: string,
  prefs: JivlaySoundPrefs = SOUND_PREFS_FALLBACK
): Promise<void> {
  playJivlayVoiceAlert(prefs);

  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `jivlay-${Date.now()}`,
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
