import React, { useState } from 'react';
import { Bell, Camera, CheckCircle2, MapPin, Mic, RefreshCw } from 'lucide-react';
import { JivlayLogo } from './AppUI';
import { reverseGeocodeHumanLabel } from '../../utils/jivlaySound';

export interface PermissionResults {
  location: 'granted' | 'denied' | 'skipped';
  notifications: 'granted' | 'denied' | 'skipped';
  microphone: 'granted' | 'denied' | 'skipped';
  camera: 'granted' | 'denied' | 'skipped';
  coords?: { lat: number; lng: number };
  locationLabel?: string;
}

interface PermissionSequenceProps {
  onComplete: (results: PermissionResults) => void;
}

type PermStep = 0 | 1 | 2 | 3;

export const PermissionSequence: React.FC<PermissionSequenceProps> = ({ onComplete }) => {
  const [step, setStep] = useState<PermStep>(0);
  const [busy, setBusy] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);
  const [results, setResults] = useState<PermissionResults>({
    location: 'skipped',
    notifications: 'skipped',
    microphone: 'skipped',
    camera: 'skipped',
  });

  const advance = (updated: PermissionResults) => {
    setResults(updated);
    setLocationDenied(false);
    if (step < 3) {
      setStep((s) => (s + 1) as PermStep);
    } else {
      onComplete(updated);
    }
  };

  const handleAllowLocation = () => {
    setBusy(true);
    setLocationDenied(false);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setBusy(false);
      setLocationDenied(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        const label = await reverseGeocodeHumanLabel(coords.lat, coords.lng);
        setBusy(false);
        advance({
          ...results,
          location: 'granted',
          coords,
          locationLabel: label,
        });
      },
      () => {
        setBusy(false);
        setLocationDenied(true);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleAllowNotifications = async () => {
    setBusy(true);
    let status: 'granted' | 'denied' = 'denied';
    try {
      if (typeof window !== 'undefined' && typeof Notification !== 'undefined') {
        const perm = await Notification.requestPermission();
        status = perm === 'granted' ? 'granted' : 'denied';
        if (status === 'granted' && 'serviceWorker' in navigator) {
          await navigator.serviceWorker
            .register('/sw.js', { scope: '/', updateViaCache: 'none' })
            .catch(() => undefined);
        }
      }
    } catch {
      status = 'denied';
    }
    setBusy(false);
    advance({ ...results, notifications: status });
  };

  const handleAllowMicrophone = async () => {
    setBusy(true);
    let status: 'granted' | 'denied' = 'denied';
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
        status = 'granted';
      }
    } catch {
      status = 'denied';
    }
    setBusy(false);
    advance({ ...results, microphone: status });
  };

  const handleAllowCamera = async () => {
    setBusy(true);
    let status: 'granted' | 'denied' = 'denied';
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((t) => t.stop());
        status = 'granted';
      }
    } catch {
      status = 'denied';
    }
    setBusy(false);
    advance({ ...results, camera: status });
  };

  const stepsMeta = [
    {
      key: 'location',
      icon: MapPin,
      iconColor: 'text-cyan-300',
      ringColor: 'border-cyan-400/35 bg-cyan-500/15',
      title: 'Izinkan JIVLAY mengakses lokasi Anda?',
      desc: 'Untuk menemukan Partner terdekat dan menentukan titik jemput Anda.',
      onAllow: handleAllowLocation,
      onSkip: () => advance({ ...results, location: 'skipped' }),
    },
    {
      key: 'notifications',
      icon: Bell,
      iconColor: 'text-violet-300',
      ringColor: 'border-violet-400/35 bg-violet-500/15',
      title: 'Izinkan JIVLAY mengirimkan notifikasi?',
      desc: 'Supaya Anda langsung mendapat info pesanan, Partner datang, dan pemberitahuan penting walaupun aplikasi tertutup.',
      onAllow: () => void handleAllowNotifications(),
      onSkip: () => advance({ ...results, notifications: 'skipped' }),
    },
    {
      key: 'microphone',
      icon: Mic,
      iconColor: 'text-pink-300',
      ringColor: 'border-pink-400/35 bg-pink-500/15',
      title: 'Izinkan JIVLAY mengakses mikrofon?',
      desc: 'Untuk telepon Partner dan fitur suara dengan nomor Anda tetap disembunyikan.',
      onAllow: () => void handleAllowMicrophone(),
      onSkip: () => advance({ ...results, microphone: 'skipped' }),
    },
    {
      key: 'camera',
      icon: Camera,
      iconColor: 'text-emerald-300',
      ringColor: 'border-emerald-400/35 bg-emerald-500/15',
      title: 'Izinkan JIVLAY mengakses kamera?',
      desc: 'Untuk foto profil, verifikasi, dan panggilan video di dalam aplikasi.',
      onAllow: () => void handleAllowCamera(),
      onSkip: () => advance({ ...results, camera: 'skipped' }),
    },
  ] as const;

  const current = stepsMeta[step];
  const Icon = current.icon;

  return (
    <div className="relative w-full h-full min-h-0 flex flex-col pt-safe pb-safe pl-safe pr-safe overflow-y-auto scroll-area">
      <header className="flex items-center justify-between px-4 sm:px-8 h-14 shrink-0">
        <JivlayLogo size="sm" />
        <span className="text-xs font-semibold text-slate-300 font-mono-num">
          {step + 1} / 4
        </span>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-6">
        <div className="w-full max-w-md rounded-3xl crystal-surface aurora-border-glow p-6 sm:p-8 text-center space-y-6">
          {/* Progress dots */}
          <div className="flex items-center justify-center gap-2">
            {stepsMeta.map((item, idx) => (
              <span
                key={item.key}
                className={`h-1.5 rounded-full transition-all ${
                  idx < step
                    ? 'w-6 bg-emerald-400'
                    : idx === step
                      ? 'w-8 bg-gradient-to-r from-cyan-400 via-violet-400 to-pink-400'
                      : 'w-4 bg-white/15'
                }`}
              />
            ))}
          </div>

          <div
            className={`w-20 h-20 rounded-3xl border mx-auto flex items-center justify-center ${current.ringColor}`}
          >
            <Icon className={`w-9 h-9 ${current.iconColor}`} />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
              {current.title}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {current.desc}
            </p>
          </div>

          {step === 0 && locationDenied && (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/15 p-3.5 text-xs text-amber-100 leading-relaxed">
              JIVLAY butuh lokasi Anda supaya driver bisa menemukan Anda.
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={current.onAllow}
              className="w-full min-h-[50px] rounded-2xl aurora-cta text-sm font-bold text-white flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : step === 0 && locationDenied ? (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>Coba Lagi</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Izinkan</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={current.onSkip}
              className="w-full min-h-[46px] rounded-2xl crystal-glass hover:bg-white/[0.08] text-sm font-medium text-slate-300 disabled:opacity-60"
            >
              Nanti
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
