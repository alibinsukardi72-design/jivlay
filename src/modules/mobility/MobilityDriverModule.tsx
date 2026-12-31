import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  Bell,
  Bike,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Compass,
  Crosshair,
  ExternalLink,
  FileCheck2,
  Gift,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  LocateFixed,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  PhoneOff,
  Play,
  Plus,
  Power,
  Radio,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Star,
  Upload,
  User,
  UserCog,
  Vibrate,
  Wallet,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  Avatar,
  ModalSheet,
  TopBar,
} from '../../components/shared/AppUI';
import { GeoPoint, haversineDistanceKm } from '../../components/shared/JivlayMapEngine';
import { UserModeSwitcherCard } from '../../components/shared/UserModeSwitcherCard';
import { formatRupiah } from '../../data/demoData';
import { buildGoogleMapsDirectionsUrl } from '../../services/gpsNavigationService';
import {
  RoadRouteResult,
  buildStreetGridFallbackRoute,
  fetchRoadRoute,
  sampleCoordinateOnRoute,
} from '../../services/osrmRouting';
import {
  STAGE2_WINDOW_DAYS,
  evaluateDriverVerification,
  getDriverComplianceStatus,
} from '../../utils/driverCompliance';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';
import { maskIdentityNumber } from '../../utils/maskIdentity';
import {
  buildWhatsappUrl,
  formatIndonesianPhoneInput,
  formatWhatsappNumber,
} from '../../utils/whatsapp';
import {
  NON_CASH_UNAVAILABLE_MESSAGE,
  isCashPaymentMethod,
  isMidtransPaymentConnected,
} from '../../utils/paymentGateway';
import {
  requestDriverAutoWithdrawal,
  subscribeDriverBonusWithdrawals,
  subscribeDriverWithdrawals,
} from '../../services/firebaseService';
import { useApp } from '../../state/AppContext';
import {
  AppScreenId,
  DriverOrderRequest,
  DriverProfileState,
  DriverWithdrawalRecord,
} from '../../types/jivlay';
import { DriverIncomingOfferModal } from './DriverIncomingOfferModal';
import { InsufficientBalanceModal } from './InsufficientBalanceModal';
import { PartnerCodeOfConductSection } from './PartnerCodeOfConductSection';
import { DriverStage2Screen } from './DriverStage2Screen';

/* ============================================================================
 * Shared Driver Navigation Chrome (Strictly Isolated from Customer Mobility)
 * ============================================================================ */
const DRIVER_NAV_ITEMS: {
  screen: AppScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  inactiveIconClass: string;
  inactiveLabelClass: string;
}[] = [
  {
    screen: 'mobility-driver',
    label: 'Dasbor',
    icon: LayoutDashboard,
    inactiveIconClass: 'text-sky-300',
    inactiveLabelClass: 'text-sky-100',
  },
  {
    screen: 'mobility-driver-orders',
    label: 'Pesanan',
    icon: ClipboardList,
    inactiveIconClass: 'text-pink-300',
    inactiveLabelClass: 'text-pink-100',
  },
  {
    screen: 'mobility-driver-active',
    label: 'Aktif',
    icon: Navigation,
    inactiveIconClass: 'text-cyan-300',
    inactiveLabelClass: 'text-cyan-100',
  },
  {
    screen: 'mobility-driver-earnings',
    label: 'Pendapatan',
    icon: Wallet,
    inactiveIconClass: 'text-amber-300',
    inactiveLabelClass: 'text-amber-100',
  },
  {
    screen: 'mobility-driver-profile',
    label: 'Profil',
    icon: UserCog,
    inactiveIconClass: 'text-violet-300',
    inactiveLabelClass: 'text-violet-100',
  },
];

const DriverBottomBar: React.FC<{ activeScreen: AppScreenId }> = ({ activeScreen }) => {
  const { navigate, activeDriverOrder, driverOrders, driverProfile, showToast } = useApp();
  const incomingCount =
    driverProfile.verificationStatus === 'approved' && driverProfile.isOnline
      ? driverOrders.filter((o) => o.status === 'searching').length
      : 0;

  const handleNav = (target: AppScreenId) => {
    if (
      (target === 'mobility-driver-orders' || target === 'mobility-driver-active') &&
      driverProfile.verificationStatus !== 'approved'
    ) {
      showToast('Selesaikan dan setujui verifikasi Partner terlebih dahulu');
      navigate({ screen: 'mobility-driver-register' });
      return;
    }
    navigate({ screen: target });
  };

  return (
    <>
      <DriverIncomingOfferModal />
      <nav
        aria-label="Navigasi Partner Mobility"
        className="fixed bottom-0 left-0 right-0 z-40 jivlay-bottom-nav border-t pb-[var(--safe-bottom,0px)] pl-[var(--safe-left,0px)] pr-[var(--safe-right,0px)]"
      >
        <div className="w-full px-1 pt-0.5 pb-0 grid grid-cols-5 items-stretch gap-0">
          {DRIVER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.screen;
            return (
              <button
                key={item.screen}
                type="button"
                onClick={() => handleNav(item.screen)}
                aria-current={isActive ? 'page' : undefined}
                className={`jivlay-bottom-nav-btn min-w-0 px-0.5 pt-1.5 pb-1.5 flex flex-col items-center justify-center gap-0.5 shadow-none select-none touch-manipulation transition-all duration-150 ease-out active:scale-95 focus-visible:outline-none ${
                  isActive
                    ? 'jivlay-bottom-nav-active'
                    : 'jivlay-bottom-nav-inactive bg-transparent border-0 rounded-lg hover:bg-white/[0.06]'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon
                    className={`w-[17px] h-[17px] shrink-0 transition-transform duration-150 ease-out ${
                      isActive ? 'scale-105' : 'opacity-80'
                    }`}
                  />
                  {item.screen === 'mobility-driver-orders' && incomingCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-pink-600 text-[10px] font-bold text-white flex items-center justify-center font-mono-num">
                      {incomingCount}
                    </span>
                  )}
                  {item.screen === 'mobility-driver-active' && activeDriverOrder && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
                  )}
                </div>
                <span className="jivlay-bottom-nav-label leading-none text-center whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

/* ============================================================================
 * 1. DRIVER DASHBOARD FULLSCREEN MAP
 * ============================================================================ */
const DriverDashboardOsmMap: React.FC<{
  driverCoord: GeoPoint;
  isOnline: boolean;
  nearbyOrders: DriverOrderRequest[];
  onRecenterRequest?: () => void;
}> = ({ driverCoord, isOnline, nearbyOrders, onRecenterRequest }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;

    const map = L.map(host, {
      center: [driverCoord.lat, driverCoord.lng],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(host);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (isOnline) {
      L.circle([driverCoord.lat, driverCoord.lng], {
        radius: 1500,
        color: '#22d3ee',
        weight: 1.5,
        opacity: 0.45,
        fillColor: '#06b6d4',
        fillOpacity: 0.08,
        dashArray: '6 6',
      }).addTo(layer);

      nearbyOrders.forEach((ord) => {
        const pin = L.divIcon({
          className: 'jivlay-pin-icon-root',
          html: `<div style="padding:3px 7px;border-radius:10px;background:rgba(15,23,42,0.92);border:1.5px solid #ec4899;color:#fff;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(236,72,153,0.45);">${ord.serviceType}</div>`,
          iconSize: [84, 24],
          iconAnchor: [42, 12],
        });
        L.marker([ord.pickupCoords.lat, ord.pickupCoords.lng], { icon: pin }).addTo(layer);
      });
    }

    // Crisp JIVLAY blue GPS dot
    const driverPin = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        <div class="${isOnline ? 'jivlay-gps-halo' : ''}" style="position:absolute;inset:0;border-radius:9999px;background:${
          isOnline ? 'rgba(37,99,235,0.36)' : 'rgba(59,130,246,0.22)'
        };"></div>
        <div style="position:relative;width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 2px 14px rgba(37,99,235,0.85);"></div>
      </div>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });

    L.marker([driverCoord.lat, driverCoord.lng], { icon: driverPin, zIndexOffset: 900 })
      .addTo(layer)
      .bindTooltip(isOnline ? 'Siap Narik (GPS Aktif)' : 'Lokasi GPS Anda', {
        direction: 'top',
        offset: [0, -16],
      });
  }, [driverCoord.lat, driverCoord.lng, isOnline, nearbyOrders]);

  useEffect(() => {
    mapRef.current?.panTo([driverCoord.lat, driverCoord.lng], { animate: true });
  }, [driverCoord.lat, driverCoord.lng]);

  const handleRecenter = () => {
    mapRef.current?.setView([driverCoord.lat, driverCoord.lng], 14, { animate: true });
    onRecenterRequest?.();
  };

  return (
    <div className="relative w-full h-full">
      <div ref={hostRef} className="jivlay-osm-map" />
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-[320] flex flex-col border border-white/[0.16] bg-[#080a1c] rounded-md overflow-hidden divide-y divide-white/[0.12]">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Perbesar peta Partner"
          className="w-10 h-10 text-white hover:bg-white/[0.06] flex items-center justify-center"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Perkecil peta Partner"
          className="w-10 h-10 text-white hover:bg-white/[0.06] flex items-center justify-center"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Pusatkan lokasi saya"
          className="w-10 h-10 text-cyan-300 hover:bg-white/[0.06] flex items-center justify-center"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const DRIVER_REQUIRED_STEPS = [
  '1. Nomor HP (WhatsApp)',
  '2. Kode OTP 6 Angka',
  '3. Buat & Konfirmasi PIN',
  '4. Izin Lokasi, Notifikasi, Mikrofon & Kamera',
  '5. Tahap 1 Daftar Cepat (KTP, Selfie AI, SIM, STNK, Kendaraan & Foto Samping)',
  '6. Tahap 2 Menyusul Maks. 14 Hari (SKCK, KK, Kontak Darurat, Bank & Training)',
];

const DriverStage2LockedGate: React.FC<{ screenTitle?: string }> = ({
  screenTitle = 'Akun Partner Terkunci Otomatis',
}) => {
  const { driverProfile, navigate, resetToRoute } = useApp();
  const compliance = getDriverComplianceStatus(driverProfile);

  return (
    <div className="relative w-full h-full min-h-0 flex flex-col pt-safe pb-safe pl-safe pr-safe overflow-y-auto scroll-area bg-[#080a1c]">
      <header className="shrink-0 min-h-[52px] px-3 flex items-center gap-2 border-b border-white/[0.12] bg-[#080a1c]">
        <button
          type="button"
          onClick={() => resetToRoute({ screen: 'home' })}
          aria-label="Kembali ke Beranda"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center text-white hover:bg-white/[0.06] rounded-md"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="font-display text-base font-bold text-white">Kepatuhan Tahap 2</span>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto py-8 px-4 space-y-5">
        <div className="flex flex-col items-center text-center space-y-3 pb-5 border-b border-white/[0.12]">
          <div className="w-14 h-14 rounded-full border border-rose-400/45 flex items-center justify-center text-rose-300">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-white leading-snug">{screenTitle}</h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Batas waktu <strong>14 hari</strong> untuk melengkapi dokumen Tahap 2 sudah berakhir. Lengkapi dokumen di bawah agar akun langsung terbuka kembali.
          </p>
        </div>

        {compliance.missingStage2Items.length > 0 && (
          <div className="border-l-2 border-l-rose-400 pl-3.5 py-1 space-y-1.5">
            <p className="text-xs font-bold text-rose-200">Belum Lengkap:</p>
            <ul className="list-disc pl-4 space-y-1 text-xs text-rose-100">
              {compliance.missingStage2Items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-driver-profile' })}
            className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-bold flex items-center justify-center gap-2"
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Upload SKCK Sekarang</span>
          </button>
          <button
            type="button"
            onClick={() => resetToRoute({ screen: 'home' })}
            className="w-full min-h-[44px] rounded-md border border-white/[0.18] hover:bg-white/[0.05] text-xs font-semibold text-slate-200"
          >
            Kembali ke Halaman Utama
          </button>
        </div>
      </main>
    </div>
  );
};

const DriverLockedGate: React.FC<{ screenTitle?: string }> = ({
  screenTitle = 'Dashboard Partner Terkunci',
}) => {
  const { driverProfile, navigate, resetToRoute } = useApp();
  const isRejected = driverProfile.verificationStatus === 'rejected';
  const reasons =
    driverProfile.aiRejectionReasons && driverProfile.aiRejectionReasons.length > 0
      ? driverProfile.aiRejectionReasons
      : driverProfile.rejectionReason
        ? driverProfile.rejectionReason.split(' • ').filter(Boolean)
        : [];

  const handleOpenRegistration = () => {
    try {
      window.sessionStorage.setItem('jivlay_selected_role', 'driver');
      window.sessionStorage.setItem('jivlay_auth_flow_active', '1');
    } catch {
      // ignore
    }
    if (isRejected) {
      navigate({ screen: 'auth', params: { role: 'driver', startStep: 'docs' } });
    } else {
      navigate({ screen: 'auth', params: { role: 'driver' } });
    }
  };

  return (
    <div className="relative w-full h-full min-h-0 flex flex-col pt-safe pb-safe pl-safe pr-safe overflow-y-auto scroll-area bg-[#080a1c]">
      <header className="shrink-0 min-h-[52px] px-3 flex items-center gap-2 border-b border-white/[0.12] bg-[#080a1c]">
        <button
          type="button"
          onClick={() => resetToRoute({ screen: 'home' })}
          aria-label="Kembali ke Beranda"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center text-white hover:bg-white/[0.06] rounded-md"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="font-display text-base font-bold text-white">Partner JIVLAY</span>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto py-8 px-4 space-y-5">
        <div className="flex flex-col items-center text-center space-y-3 pb-5 border-b border-white/[0.12]">
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center border ${
              isRejected
                ? 'border-rose-400/45 text-rose-300'
                : 'border-violet-400/45 text-violet-300'
            }`}
          >
            {isRejected ? <XCircle className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold text-white leading-snug">
              {isRejected ? 'Verifikasi Partner Ditolak' : screenTitle}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isRejected
                ? 'Pendaftaran belum lolos pemeriksaan otomatis AI. Perbaiki data yang ditandai di bawah lalu kirim ulang.'
                : 'Dashboard Partner terkunci sampai seluruh langkah pendaftaran dan verifikasi otomatis AI selesai serta cocok.'}
            </p>
          </div>
        </div>

        {isRejected && reasons.length > 0 && (
          <div className="border-l-2 border-l-rose-400 pl-3.5 py-1 space-y-1.5">
            <p className="text-xs font-bold text-rose-200">Alasan Penolakan:</p>
            <ul className="space-y-1 text-xs text-rose-100 list-disc pl-4">
              {reasons.map((r, i) => (
                <li key={`${r}-${i}`}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        {!isRejected && (
          <div className="border-b border-white/[0.12] pb-4 space-y-2.5">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Alur Wajib Pendaftaran Partner
            </p>
            <ul className="divide-y divide-white/[0.08]">
              {DRIVER_REQUIRED_STEPS.map((label) => (
                <li key={label} className="py-2.5 flex items-start gap-2.5 text-xs text-slate-200 leading-snug">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-driver-profile' })}
            className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-bold flex items-center justify-center gap-2"
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Lengkapi Dokumen Partner</span>
          </button>
          <button
            type="button"
            onClick={handleOpenRegistration}
            className="w-full min-h-[44px] rounded-md border border-white/[0.18] hover:bg-white/[0.05] text-white text-xs font-semibold flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {isRejected ? 'Perbaiki Data & Verifikasi Ulang' : 'Mulai Pendaftaran Partner'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => resetToRoute({ screen: 'home' })}
            className="w-full min-h-[44px] rounded-md border border-white/[0.12] hover:bg-white/[0.05] text-xs font-semibold text-slate-200"
          >
            Kembali ke Halaman Utama
          </button>
        </div>
      </main>
    </div>
  );
};

/* ============================================================================
 * A. HALAMAN UTAMA PARTNER (ON/OFF SIAP NARIK + PETA BIRU GPS)
 *    TERKUNCI TOTAL SAMPAI VERIFIKASI OTOMATIS AI DISETUJUI
 * ============================================================================ */
export const MobilityDriverHomeScreen: React.FC = () => {
  const {
    currentUser,
    driverProfile,
    driverOrders,
    activeDriverOrder,
    latestDeviceGps,
    probeDeviceGps,
    toggleDriverOnline,
    navigate,
    canGoBack,
    goBack,
    resetToRoute,
  } = useApp();

  const [toggling, setToggling] = useState(false);
  const [vibrateDebug, setVibrateDebug] = useState<{
    exists: boolean;
    result: boolean;
    inIframe: boolean;
    lastTime: string;
  } | null>(null);

  const mainAvatarUrl = (currentUser.avatarUrl || driverProfile.avatarUrl || '').trim();
  const verificationEval = useMemo(
    () => evaluateDriverVerification(driverProfile, mainAvatarUrl),
    [driverProfile, mainAvatarUrl]
  );
  const isApproved = driverProfile.verificationStatus === 'approved';
  const compliance = useMemo(() => getDriverComplianceStatus(driverProfile), [driverProfile]);
  const driverCoord: GeoPoint = latestDeviceGps
    ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
    : { lat: -6.2215, lng: 106.8085 };

  // Request live GPS fix only after Driver is verified and not locked by expired Stage 2
  useEffect(() => {
    if (isApproved && verificationEval.canGoOnline && !compliance.stage2Locked && !latestDeviceGps) {
      void probeDeviceGps();
    }
  }, [compliance.stage2Locked, isApproved, latestDeviceGps, probeDeviceGps, verificationEval.canGoOnline]);

  const nearbySearching = useMemo(
    () =>
      isApproved &&
      verificationEval.canGoOnline &&
      !compliance.stage2Locked &&
      driverProfile.isOnline
        ? driverOrders.filter((o) => o.status === 'searching' && !o.isSimulation)
        : [],
    [compliance.stage2Locked, driverOrders, driverProfile.isOnline, isApproved, verificationEval.canGoOnline]
  );

  const handleToggleSiapNarik = async () => {
    setToggling(true);
    await toggleDriverOnline(!driverProfile.isOnline);
    setToggling(false);
  };

  const handleTestVibrate = () => {
    const result =
      typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
        ? navigator.vibrate([1000, 300, 1000, 300, 1000])
        : false;
    const exists = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    const lastTime = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    setVibrateDebug({ exists, result, inIframe, lastTime });
  };

  if (!isApproved) {
    return <DriverLockedGate />;
  }

  if (compliance.stage2Locked) {
    return <DriverStage2LockedGate />;
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#070a1c]">
      {/* Peta Besar Fullscreen dengan Titik Biru GPS */}
      <div className="absolute inset-0 z-0">
        <DriverDashboardOsmMap
          driverCoord={driverCoord}
          isOnline={driverProfile.isOnline && isApproved && verificationEval.canGoOnline}
          nearbyOrders={nearbySearching}
          onRecenterRequest={() => {
            void probeDeviceGps();
          }}
        />
      </div>

      {/* Floating Semi-Transparent Pill Top Bar (matches Beranda) */}
      <header className="absolute top-0 inset-x-0 z-30 pt-safe pl-safe pr-safe pointer-events-none">
        <div className="w-full px-3 pt-2.5 flex flex-col gap-2 pointer-events-none">
          <div className="flex items-center justify-between gap-2 pointer-events-none">
            <button
              type="button"
              onClick={() => (canGoBack ? goBack() : resetToRoute({ screen: 'home' }))}
              aria-label="Kembali ke Halaman Utama"
              className="pointer-events-auto w-10 h-10 rounded-full jivlay-pill jivlay-keep-light-text flex items-center justify-center text-white shrink-0 transition-transform active:scale-95"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={handleToggleSiapNarik}
              disabled={toggling || !verificationEval.canGoOnline || !isApproved}
              aria-pressed={driverProfile.isOnline}
              className={`pointer-events-auto min-h-[40px] flex-1 max-w-xs px-4 rounded-full jivlay-pill jivlay-keep-light-text text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                !verificationEval.canGoOnline || !isApproved
                  ? 'opacity-65 cursor-not-allowed'
                  : driverProfile.isOnline
                    ? 'ring-2 ring-emerald-400/80'
                    : ''
              }`}
            >
              <Power
                className={`w-4 h-4 shrink-0 ${
                  driverProfile.isOnline && verificationEval.canGoOnline ? 'text-emerald-300' : 'text-white'
                }`}
              />
              <span className="whitespace-nowrap">
                {toggling
                  ? 'Memproses...'
                  : driverProfile.isOnline && verificationEval.canGoOnline
                    ? 'ON · Siap Narik'
                    : 'OFF · Siap Narik'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate({ screen: 'profile' })}
              aria-label="Buka Profil Utama"
              className={`pointer-events-auto w-10 h-10 rounded-full jivlay-pill flex items-center justify-center shrink-0 overflow-hidden transition-transform active:scale-95 ${
                mainAvatarUrl ? '' : 'ring-1 ring-rose-400/80 text-rose-200'
              }`}
            >
              {mainAvatarUrl ? (
                <img
                  src={mainAvatarUrl}
                  alt="Foto Profil Partner"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-4 h-4" />
              )}
            </button>
          </div>

          {!verificationEval.hasProfilePhoto && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'profile' })}
              className="pointer-events-auto w-full rounded-2xl jivlay-pill px-4 py-2.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-rose-100 leading-snug">
                    Wajib Upload Foto Profil
                  </p>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Upload foto muka asli di Profil Utama agar bisa Online &amp; terima orderan
                  </p>
                </div>
              </div>
              <span className="min-h-[32px] px-3 rounded-md bg-rose-500 text-white text-[11px] font-bold flex items-center shrink-0">
                Upload
              </span>
            </button>
          )}

          {verificationEval.hasProfilePhoto && !verificationEval.isVerified && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-profile' })}
              className="pointer-events-auto w-full rounded-2xl jivlay-pill px-4 py-2.5 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-rose-100 leading-snug">
                    Belum Terverifikasi
                  </p>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Lengkapi seluruh dokumen wajib Partner untuk mulai Online
                  </p>
                </div>
              </div>
              <span className="min-h-[32px] px-3 rounded-md bg-rose-500 text-white text-[11px] font-bold flex items-center shrink-0">
                Lengkapi
              </span>
            </button>
          )}

          {verificationEval.hasProfilePhoto &&
            verificationEval.isVerified &&
            verificationEval.skckPendingDeferred && (
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-profile' })}
                className="pointer-events-auto w-full rounded-2xl jivlay-pill px-4 py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-100 leading-snug">
                      SKCK Belum Di-upload, batas 2 minggu
                    </p>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      Sisa {verificationEval.skckDaysRemaining} hari · Segera unggah di Profil Driver
                    </p>
                  </div>
                </div>
                <span className="min-h-[32px] px-3 rounded-md bg-amber-400 text-slate-950 text-[11px] font-bold flex items-center shrink-0">
                  Upload
                </span>
              </button>
            )}

          {verificationEval.hasProfilePhoto &&
            verificationEval.isVerified &&
            !verificationEval.ethicsExamPassed && (
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-profile' })}
                className="pointer-events-auto w-full rounded-2xl jivlay-pill px-4 py-2.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-cyan-100 leading-snug">
                      Wajib Kode Etik &amp; Ujian Online Partner
                    </p>
                    <p className="text-[11px] text-slate-300 leading-snug">
                      Setujui Kode Etik &amp; lulus ujian minimal 8/10 untuk mengaktifkan Siap Narik
                    </p>
                  </div>
                </div>
                <span className="min-h-[32px] px-3 rounded-md bg-cyan-400 text-slate-950 text-[11px] font-bold flex items-center shrink-0">
                  Mulai
                </span>
              </button>
            )}

          {compliance.stage2Complete && compliance.kespRequired && !compliance.kespComplete && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-register' })}
              className="pointer-events-auto w-full rounded-2xl jivlay-pill px-4 py-2 flex items-center justify-between gap-3 text-left"
            >
              <span className="text-xs text-cyan-100 leading-snug">
                Izin KESP Mobil Penumpang · Sisa {compliance.kespDaysRemaining} Hari
              </span>
              <span className="text-xs font-bold text-cyan-300 shrink-0">Unggah</span>
            </button>
          )}

          {activeDriverOrder && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-active' })}
              className="pointer-events-auto w-full rounded-full bg-emerald-500/90 text-slate-950 px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold shadow-lg"
            >
              <span className="leading-snug">Perjalanan aktif: {activeDriverOrder.customerName}</span>
              <span className="shrink-0">Buka Peta</span>
            </button>
          )}
        </div>
        <div className="px-3 pt-2 pointer-events-none flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={handleTestVibrate}
            className="pointer-events-auto min-h-[32px] px-3 rounded-full jivlay-pill jivlay-keep-light-text text-[11px] font-semibold text-white inline-flex items-center gap-1.5 transition-transform active:scale-[0.97]"
          >
            <Vibrate className="w-3.5 h-3.5 shrink-0" />
            <span>Tes Getar</span>
          </button>
          {vibrateDebug && (
            <span className="pointer-events-none px-2 py-0.5 rounded-full bg-black/75 border border-violet-300/60 text-[10px] font-mono-num text-white leading-snug">
              vibrate ada: {vibrateDebug.exists ? 'ya' : 'tidak'}, hasil: {vibrateDebug.result ? 'true' : 'false'}, di dalam iframe: {vibrateDebug.inIframe ? 'ya' : 'tidak'}, jam: {vibrateDebug.lastTime}
            </span>
          )}
        </div>
      </header>

      <DriverBottomBar activeScreen="mobility-driver" />
    </div>
  );
};

/* ============================================================================
 * B. PENDAFTARAN & VERIFIKASI DRIVER
 * ============================================================================ */
export const MobilityDriverRegisterScreen: React.FC = () => {
  const { driverProfile } = useApp();

  if (driverProfile.verificationStatus !== 'approved') {
    return (
      <DriverLockedGate
        screenTitle={
          driverProfile.verificationStatus === 'rejected'
            ? 'Verifikasi Tahap 1 Ditolak'
            : 'Pendaftaran Partner Terkunci'
        }
      />
    );
  }

  return (
    <DriverStage2Screen
      footerSlot={<DriverBottomBar activeScreen="mobility-driver-register" />}
    />
  );
};

/* ============================================================================
 * C. HALAMAN MENCARI PESANAN (PESANAN MASUK)
 * ============================================================================ */
export const MobilityDriverOrdersScreen: React.FC = () => {
  const {
    driverProfile,
    driverOrders,
    activeDriverOrder,
    toggleDriverOnline,
    acceptDriverOrder,
    declineDriverOrder,
    navigate,
  } = useApp();

  const [blockedOrder, setBlockedOrder] = useState<DriverOrderRequest | null>(null);

  const isApproved = driverProfile.verificationStatus === 'approved';
  const searchingOrders = driverOrders.filter((o) => o.status === 'searching' && !o.isSimulation);
  const currentSaldo = Math.max(0, Math.floor(driverProfile.availableBalance));
  const currentBonus = Math.max(0, Math.floor(driverProfile.bonusBalance ?? 0));

  const getOrderRequiredCommission = (ord: DriverOrderRequest) =>
    Math.max(
      0,
      Math.round(
        ord.platformFee > 0
          ? ord.platformFee
          : ord.grossFare * Math.max(0, ord.platformFeeRate || 0.08)
      )
    );

  const handleAccept = (order: DriverOrderRequest) => {
    const reqComm = getOrderRequiredCommission(order);
    if (currentSaldo < reqComm) {
      setBlockedOrder(order);
      return;
    }
    const ok = acceptDriverOrder(order.id);
    if (ok) {
      navigate({ screen: 'mobility-driver-active' });
    }
  };

  if (!isApproved) {
    return <DriverLockedGate screenTitle="Pesanan Partner Terkunci" />;
  }
  if (getDriverComplianceStatus(driverProfile).stage2Locked) {
    return <DriverStage2LockedGate screenTitle="Pesanan Terkunci (Tahap 2)" />;
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title="Pesanan Masuk"
        subtitle={
          driverProfile.isOnline
            ? `ONLINE · ${searchingOrders.length} permintaan aktif`
            : 'Status OFFLINE'
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+56px)] pl-safe pr-safe bg-[#080a1c]">
        <div className="w-full max-w-3xl mx-auto">
          {!isApproved ? (
            <div className="px-4 py-10 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-amber-300 mx-auto" />
              <h2 className="font-display text-base font-bold text-white">
                Verifikasi Partner Diperlukan
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed max-w-sm mx-auto">
                Partner yang belum disetujui tidak diizinkan melihat atau menerima permintaan perjalanan Customer.
              </p>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-register' })}
                className="min-h-[44px] px-5 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
              >
                Buka Pendaftaran Partner
              </button>
            </div>
          ) : !driverProfile.isOnline ? (
            <div className="px-4 py-10 text-center space-y-3">
              <Power className="w-8 h-8 text-cyan-300 mx-auto" />
              <h2 className="font-display text-base font-bold text-white">
                Anda Sedang OFFLINE
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed max-w-sm mx-auto">
                Aktifkan status ONLINE untuk mulai menerima permintaan perjalanan dari Customer.
              </p>
              <button
                type="button"
                onClick={() => toggleDriverOnline(true)}
                className="min-h-[44px] px-5 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
              >
                Aktifkan Status ONLINE
              </button>
            </div>
          ) : activeDriverOrder ? (
            <div className="px-4 py-8 border-b border-white/[0.12] text-center space-y-3">
              <p className="text-sm font-bold text-white leading-snug">
                Anda masih memiliki perjalanan aktif dengan {activeDriverOrder.customerName}
              </p>
              <p className="text-xs text-slate-300">
                Satu Partner hanya dapat menangani satu perjalanan aktif dalam satu waktu.
              </p>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-active' })}
                className="min-h-[44px] px-5 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
              >
                Buka Perjalanan Aktif
              </button>
            </div>
          ) : searchingOrders.length === 0 ? (
            <div className="px-4 py-12 text-center space-y-1.5">
              <p className="text-sm font-semibold text-white">Tidak ada pesanan</p>
              <p className="text-xs text-slate-400">
                Pesanan dari Customer akan muncul otomatis di sini saat Anda ONLINE.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.12]">
              {searchingOrders.map((order) => (
                <div
                  key={order.id}
                  className="px-4 py-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        user={{
                          name: order.customerName,
                          initials: order.customerName.slice(0, 2).toUpperCase(),
                          avatarUrl: order.customerPhotoUrl,
                          accentGradient: 'from-cyan-500 to-violet-500',
                        }}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-cyan-300 leading-snug">
                          {order.serviceType} · {order.paymentMethod}
                        </p>
                        <h3 className="font-display text-base font-bold text-white leading-snug break-words">
                          {order.customerName}
                        </h3>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-num text-base font-bold text-white">
                        {formatRupiah(order.driverNetIncome)}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono-num">
                        Tarif {formatRupiah(order.grossFare)}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs pl-1">
                    <div className="flex items-start gap-2">
                      <Navigation className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" />
                      <div className="min-w-0 leading-snug">
                        <span className="text-slate-400">Jemput: </span>
                        <span className="text-white font-medium">{order.pickupLabel}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-pink-300 shrink-0 mt-0.5" />
                      <div className="min-w-0 leading-snug">
                        <span className="text-slate-400">Tujuan: </span>
                        <span className="text-white font-medium">{order.destinationLabel}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400 font-mono-num">
                      <span>Ke Jemput: {order.distanceToCustomerKm} km</span>
                      <span>Jarak Trip: {order.distanceKm} km · {order.etaMinutes} mnt</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => declineDriverOrder(order.id)}
                      className="min-h-[44px] rounded-md border border-white/[0.18] hover:bg-white/[0.06] text-xs font-semibold text-slate-200"
                    >
                      TOLAK PESANAN
                    </button>
                    {(() => {
                      const reqComm = getOrderRequiredCommission(order);
                      const insufficient = currentSaldo < reqComm;
                      return (
                        <button
                          type="button"
                          onClick={() => handleAccept(order)}
                          className={`min-h-[44px] rounded-md text-xs font-bold flex items-center justify-center gap-1.5 ${
                            insufficient
                              ? 'bg-slate-600/80 hover:bg-slate-600 text-amber-200 border border-amber-400/40'
                              : 'bg-violet-700 hover:bg-violet-600 text-white'
                          }`}
                        >
                          {insufficient && <Lock className="w-3.5 h-3.5" />}
                          <span>TERIMA PESANAN</span>
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <InsufficientBalanceModal
        open={Boolean(blockedOrder)}
        onClose={() => setBlockedOrder(null)}
        currentBalance={currentSaldo}
        requiredCommission={blockedOrder ? getOrderRequiredCommission(blockedOrder) : 0}
        commissionPercentLabel={
          blockedOrder ? Number(((blockedOrder.platformFeeRate || 0.08) * 100).toFixed(2)) : 8
        }
        bonusBalance={currentBonus}
      />

      <DriverBottomBar activeScreen="mobility-driver-orders" />
    </div>
  );
};

/* ============================================================================
 * 3-7. ROAD-FOLLOWING NAVIGATION MAP (Driver -> Customer -> Destination)
 * ============================================================================ */
const DriverActiveOsmMap: React.FC<{
  order: DriverOrderRequest;
  driverCoord: GeoPoint;
  pickupRoute: RoadRouteResult;
  tripRoute: RoadRouteResult;
  recenterSignal: number;
}> = ({ order, driverCoord, pickupRoute, tripRoute, recenterSignal }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;

    const map = L.map(host, {
      center: [order.pickupCoords.lat, order.pickupCoords.lng],
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(host);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const driverPt: [number, number] = [driverCoord.lat, driverCoord.lng];
    const pickupPt: [number, number] = [order.pickupCoords.lat, order.pickupCoords.lng];
    const destPt: [number, number] = [order.destinationCoords.lat, order.destinationCoords.lng];

    const isEnRouteToDest =
      order.tripStage === 'PASSENGER_PICKED_UP' ||
      order.tripStage === 'ON_TRIP' ||
      order.tripStage === 'ARRIVED_AT_DESTINATION' ||
      order.tripStage === 'PAYMENT_PENDING' ||
      order.tripStage === 'PAYMENT_CONFIRMED';

    // Route 1: Driver -> Customer (real road polyline)
    L.polyline(pickupRoute.coordinates, {
      color: isEnRouteToDest ? '#64748b' : '#38bdf8',
      weight: isEnRouteToDest ? 3 : 5,
      opacity: isEnRouteToDest ? 0.35 : 0.95,
      dashArray: isEnRouteToDest ? '6 6' : undefined,
    }).addTo(layer);

    // Route 2: Customer Pickup -> Destination (real road polyline)
    L.polyline(tripRoute.coordinates, {
      color: '#ec4899',
      weight: isEnRouteToDest ? 5.5 : 3.5,
      opacity: isEnRouteToDest ? 0.95 : 0.6,
      dashArray: isEnRouteToDest ? undefined : '7 7',
    }).addTo(layer);

    // Blue glowing dot for Driver
    const driverIcon = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(56,189,248,0.32);border:1.5px solid #7dd3fc;"></div>
        <div style="width:16px;height:16px;border-radius:9999px;background:radial-gradient(circle at 30% 30%,#ffffff,#2563eb 75%);border:2.5px solid #ffffff;box-shadow:0 0 18px rgba(59,130,246,0.95);"></div>
      </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
    L.marker(driverPt, { icon: driverIcon, zIndexOffset: 950 })
      .addTo(layer)
      .bindTooltip('Partner (Anda)', { direction: 'top', offset: [0, -14] });

    // Special Pickup Pin
    const pickupIcon = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="display:flex;flex-direction:column;align-items:center;">
        <div style="padding:3px 8px;border-radius:10px;background:rgba(6,182,212,0.95);border:1.5px solid #ffffff;color:#061224;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(6,182,212,0.6);">JEMPUT</div>
        <div style="width:14px;height:14px;margin-top:2px;border-radius:9999px;background:#06b6d4;border:2px solid #fff;"></div>
      </div>`,
      iconSize: [64, 38],
      iconAnchor: [32, 34],
    });
    L.marker(pickupPt, { icon: pickupIcon, zIndexOffset: 750 })
      .addTo(layer)
      .bindTooltip(`Titik Jemput: ${order.pickupLabel}`, { direction: 'top' });

    // Distinct Destination Pin
    const destIcon = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="display:flex;flex-direction:column;align-items:center;">
        <div style="padding:3px 8px;border-radius:10px;background:linear-gradient(135deg,#ec4899,#8b5cf6);border:1.5px solid #ffffff;color:#ffffff;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 4px 14px rgba(236,72,153,0.65);">TUJUAN</div>
        <div style="width:14px;height:14px;margin-top:2px;border-radius:4px;transform:rotate(45deg);background:#ec4899;border:2px solid #fff;"></div>
      </div>`,
      iconSize: [64, 38],
      iconAnchor: [32, 34],
    });
    L.marker(destPt, { icon: destIcon, zIndexOffset: 700 })
      .addTo(layer)
      .bindTooltip(`Tujuan: ${order.destinationLabel}`, { direction: 'top' });
  }, [driverCoord.lat, driverCoord.lng, order, pickupRoute.coordinates, tripRoute.coordinates]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = [
      [driverCoord.lat, driverCoord.lng],
      [order.pickupCoords.lat, order.pickupCoords.lng],
      [order.destinationCoords.lat, order.destinationCoords.lng],
    ];
    map.fitBounds(L.latLngBounds(pts), { padding: [70, 70], maxZoom: 15 });
  }, [order.id, order.tripStage, recenterSignal]);

  return (
    <div className="relative w-full h-full">
      <div ref={hostRef} className="jivlay-osm-map" />
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-[450] flex flex-col border border-white/[0.16] bg-[#080a1c] rounded-md overflow-hidden divide-y divide-white/[0.12]">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Perbesar peta"
          className="w-10 h-10 text-white hover:bg-white/[0.06] flex items-center justify-center"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Perkecil peta"
          className="w-10 h-10 text-white hover:bg-white/[0.06] flex items-center justify-center"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.panTo([driverCoord.lat, driverCoord.lng], { animate: true })}
          aria-label="Pusatkan lokasi saya"
          className="w-10 h-10 text-cyan-300 hover:bg-white/[0.06] flex items-center justify-center"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * D & E. HALAMAN PERJALANAN AKTIF + NAVIGASI JALAN + PEMBAYARAN
 * ============================================================================ */
export const MobilityDriverActiveScreen: React.FC = () => {
  const { driverProfile } = useApp();
  if (driverProfile.verificationStatus !== 'approved') {
    return <DriverLockedGate screenTitle="Perjalanan Partner Terkunci" />;
  }
  if (getDriverComplianceStatus(driverProfile).stage2Locked) {
    return <DriverStage2LockedGate screenTitle="Perjalanan Terkunci (Tahap 2)" />;
  }
  return <MobilityDriverActiveScreenInner />;
};

const MobilityDriverActiveScreenInner: React.FC = () => {
  const {
    activeDriverOrder,
    isNetworkOffline,
    latestDeviceGps,
    probeDeviceGps,
    startNavigationToPickup,
    markArrivedAtPickup,
    confirmPickupAndStartTrip,
    startTripToDestination,
    markArrivedAtDestination,
    confirmDriverPayment,
    completeDriverTrip,
    cancelDriverOrder,
    reportDriverIncident,
    openDriverCustomerChat,
    navigate,
    canGoBack,
    goBack,
    resetToRoute,
    showToast,
  } = useApp();

  const [gpsPending, setGpsPending] = useState(false);
  const [callModalOpen, setCallModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [incidentText, setIncidentText] = useState('');
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Customer tidak merespons di titik jemput');
  const [navProgress, setNavProgress] = useState<number>(0);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [approachingAlertShown, setApproachingAlertShown] = useState(false);
  const [settlingTrip, setSettlingTrip] = useState(false);

  const initialDriverCoord = useMemo<GeoPoint>(() => {
    if (latestDeviceGps) {
      return { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng };
    }
    if (!activeDriverOrder) {
      return { lat: -6.2088, lng: 106.8456 };
    }
    return {
      lat: Number((activeDriverOrder.pickupCoords.lat + 0.011).toFixed(6)),
      lng: Number((activeDriverOrder.pickupCoords.lng - 0.009).toFixed(6)),
    };
  }, [activeDriverOrder?.id, latestDeviceGps?.lat, latestDeviceGps?.lng]);

  const [pickupRoute, setPickupRoute] = useState<RoadRouteResult>(() =>
    activeDriverOrder
      ? buildStreetGridFallbackRoute(initialDriverCoord, activeDriverOrder.pickupCoords)
      : buildStreetGridFallbackRoute(
          { lat: -6.2088, lng: 106.8456 },
          { lat: -6.2248, lng: 106.8114 }
        )
  );

  const [tripRoute, setTripRoute] = useState<RoadRouteResult>(() =>
    activeDriverOrder
      ? buildStreetGridFallbackRoute(
          activeDriverOrder.pickupCoords,
          activeDriverOrder.destinationCoords
        )
      : buildStreetGridFallbackRoute(
          { lat: -6.2088, lng: 106.8456 },
          { lat: -6.2248, lng: 106.8114 }
        )
  );

  // Fetch road-following OSRM polylines & turn-by-turn street names whenever active order changes
  useEffect(() => {
    if (!activeDriverOrder) return;
    let cancelled = false;
    setApproachingAlertShown(false);
    setNavProgress(0);

    Promise.all([
      fetchRoadRoute(initialDriverCoord, activeDriverOrder.pickupCoords),
      fetchRoadRoute(activeDriverOrder.pickupCoords, activeDriverOrder.destinationCoords),
    ]).then(([r1, r2]) => {
      if (cancelled) return;
      setPickupRoute(r1);
      setTripRoute(r2);
    });

    return () => {
      cancelled = true;
    };
  }, [activeDriverOrder?.id]);

  // Reset progress cleanly when transitioning between Pickup leg and Destination leg
  useEffect(() => {
    if (!activeDriverOrder) return;
    if (
      activeDriverOrder.tripStage === 'ORDER_ACCEPTED' ||
      activeDriverOrder.tripStage === 'GOING_TO_PICKUP' ||
      activeDriverOrder.tripStage === 'PASSENGER_PICKED_UP' ||
      activeDriverOrder.tripStage === 'ON_TRIP'
    ) {
      setNavProgress(0);
      setApproachingAlertShown(false);
    }
  }, [activeDriverOrder?.tripStage]);

  // Periodic road movement during navigation (GOING_TO_PICKUP and ON_TRIP)
  useEffect(() => {
    if (!activeDriverOrder) return;
    const isMoving =
      activeDriverOrder.tripStage === 'GOING_TO_PICKUP' ||
      activeDriverOrder.tripStage === 'ON_TRIP';
    if (!isMoving) return;

    const timer = window.setInterval(() => {
      setNavProgress((prev) => {
        if (prev >= 1) return 1;
        const step = 0.08;
        const next = Math.min(1, Number((prev + step).toFixed(2)));
        return next;
      });
    }, 950);

    return () => window.clearInterval(timer);
  }, [activeDriverOrder?.id, activeDriverOrder?.tripStage]);

  // Proximity alert when approaching pickup
  useEffect(() => {
    if (!activeDriverOrder) return;
    if (
      activeDriverOrder.tripStage === 'GOING_TO_PICKUP' &&
      navProgress >= 0.72 &&
      navProgress < 1 &&
      !approachingAlertShown
    ) {
      setApproachingAlertShown(true);
      showToast('Mendekati lokasi penjemputan Customer');
    }
  }, [activeDriverOrder?.tripStage, approachingAlertShown, navProgress, showToast]);

  const currentDriverCoord = useMemo<GeoPoint>(() => {
    if (!activeDriverOrder) return { lat: -6.2088, lng: 106.8456 };
    if (latestDeviceGps) {
      return { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng };
    }
    switch (activeDriverOrder.tripStage) {
      case 'ORDER_ACCEPTED':
        return initialDriverCoord;
      case 'GOING_TO_PICKUP':
        return sampleCoordinateOnRoute(pickupRoute.coordinates, navProgress);
      case 'ARRIVED_AT_PICKUP':
      case 'PASSENGER_PICKED_UP':
        return activeDriverOrder.pickupCoords;
      case 'ON_TRIP':
        return sampleCoordinateOnRoute(tripRoute.coordinates, navProgress);
      case 'ARRIVED_AT_DESTINATION':
      case 'PAYMENT_PENDING':
      case 'PAYMENT_CONFIRMED':
      case 'TRIP_COMPLETED':
        return activeDriverOrder.destinationCoords;
      default:
        return initialDriverCoord;
    }
  }, [
    activeDriverOrder,
    initialDriverCoord,
    latestDeviceGps,
    navProgress,
    pickupRoute.coordinates,
    tripRoute.coordinates,
  ]);

  if (!activeDriverOrder) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar
          title="Perjalanan Aktif"
          subtitle="Navigasi & Status"
        />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+56px)] flex items-center justify-center px-6">
          <div className="w-full max-w-sm text-center space-y-3">
            <Navigation className="w-8 h-8 text-cyan-300 mx-auto" />
            <h2 className="font-display text-base font-bold text-white">
              Tidak Ada Perjalanan Aktif
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Aktifkan status ONLINE di Dashboard atau buka Pesanan Masuk untuk menerima permintaan Customer.
            </p>
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-orders' })}
              className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
            >
              Lihat Pesanan Masuk
            </button>
          </div>
        </div>
        <DriverBottomBar activeScreen="mobility-driver-active" />
      </div>
    );
  }

  const stage = activeDriverOrder.tripStage;
  const isDestinationLeg =
    stage === 'PASSENGER_PICKED_UP' ||
    stage === 'ON_TRIP' ||
    stage === 'ARRIVED_AT_DESTINATION' ||
    stage === 'PAYMENT_PENDING' ||
    stage === 'PAYMENT_CONFIRMED';

  const activeRoute = isDestinationLeg ? tripRoute : pickupRoute;
  const stepIdx = Math.min(
    activeRoute.steps.length - 1,
    Math.floor(navProgress * activeRoute.steps.length)
  );
  const currentInstruction = activeRoute.steps[stepIdx] ?? activeRoute.steps[0];
  const remainingDistKm = Math.max(
    0.1,
    Number(
      haversineDistanceKm(
        currentDriverCoord,
        isDestinationLeg ? activeDriverOrder.destinationCoords : activeDriverOrder.pickupCoords
      ).toFixed(1)
    )
  );
  const remainingEtaMin = Math.max(1, Math.round(remainingDistKm * 3.1));

  const handleRefreshGps = async () => {
    setGpsPending(true);
    await probeDeviceGps();
    setRecenterSignal((s) => s + 1);
    setGpsPending(false);
  };

  const orderServiceDescriptor = `${activeDriverOrder.serviceCode || ''} ${activeDriverOrder.serviceType || ''}`.toLowerCase();
  const isGoodsOrder =
    orderServiceDescriptor.includes('food') ||
    orderServiceDescriptor.includes('kurir') ||
    orderServiceDescriptor.includes('courier') ||
    orderServiceDescriptor.includes('makan') ||
    orderServiceDescriptor.includes('kirim') ||
    orderServiceDescriptor.includes('pickup') ||
    orderServiceDescriptor.includes('box') ||
    orderServiceDescriptor.includes('truck');

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 overflow-hidden">
      {/* Fullscreen Interactive Road Map */}
      <div className="absolute inset-0 w-full h-full z-0">
        <DriverActiveOsmMap
          order={activeDriverOrder}
          driverCoord={currentDriverCoord}
          pickupRoute={pickupRoute}
          tripRoute={tripRoute}
          recenterSignal={recenterSignal}
        />
      </div>

      {/* Flat Top Turn-by-Turn & Status Bar */}
      <header className="absolute top-0 inset-x-0 z-30 pt-safe pl-safe pr-safe">
        <div className="w-full bg-[#080a1c] border-b border-white/[0.12]">
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => (canGoBack ? goBack() : resetToRoute({ screen: 'mobility-driver' }))}
              aria-label="Kembali ke halaman sebelumnya"
              className="min-w-[40px] min-h-[40px] rounded-md flex items-center justify-center text-white hover:bg-white/[0.06] shrink-0"
            >
              <ArrowLeft className="w-5 h-5 shrink-0" />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] font-bold">
                <span className="text-cyan-300">
                  {isDestinationLeg ? 'Menuju Tujuan' : 'Menuju Jemput'}
                </span>
                <span className="font-mono-num text-white shrink-0">
                  {remainingDistKm} km · {remainingEtaMin} mnt
                </span>
              </div>
              <p className="text-xs font-semibold text-white leading-snug break-words mt-0.5">
                {currentInstruction?.instruction ?? 'Ikuti rute pada peta'}
              </p>
              <p className="text-[11px] text-slate-400 leading-snug break-words">
                Jalan: {currentInstruction?.streetName ?? activeDriverOrder.pickupLabel} ·{' '}
                {activeRoute.source === 'OSRM_ROAD' ? 'Rute Jalan OSM' : 'Koridor Jalan Lokal'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefreshGps}
              disabled={gpsPending}
              aria-label="Pusatkan GPS Saya"
              className="min-w-[40px] min-h-[40px] rounded-md flex items-center justify-center text-cyan-300 hover:bg-white/[0.06] shrink-0"
            >
              <Crosshair className={`w-5 h-5 shrink-0 ${gpsPending ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {isNetworkOffline && (
            <div className="border-t border-white/[0.10] border-l-2 border-l-rose-400 px-4 py-1.5 flex items-center gap-2 text-xs text-rose-100">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Koneksi terputus · Mode rute cadangan aktif &amp; status tersimpan lokal</span>
            </div>
          )}

          {stage === 'GOING_TO_PICKUP' && navProgress >= 0.72 && (
            <div className="border-t border-white/[0.10] border-l-2 border-l-cyan-400 px-4 py-2 text-xs font-bold text-cyan-100 text-center">
              {navProgress >= 1
                ? 'ANDA TELAH TIBA DI LOKASI PENJEMPUTAN'
                : 'Anda mendekati titik penjemputan Customer'}
            </div>
          )}

          {stage === 'ARRIVED_AT_PICKUP' && (
            <div className="border-t border-white/[0.10] border-l-2 border-l-emerald-400 px-4 py-2 text-xs font-bold text-emerald-100 text-center">
              ANDA TELAH TIBA DI LOKASI PENJEMPUTAN
            </div>
          )}

          {(stage === 'ARRIVED_AT_DESTINATION' ||
            stage === 'PAYMENT_PENDING' ||
            stage === 'PAYMENT_CONFIRMED') && (
            <div className="border-t border-white/[0.10] border-l-2 border-l-pink-400 px-4 py-2 text-xs font-bold text-pink-100 text-center">
              ANDA TELAH SAMPAI DI TUJUAN
            </div>
          )}
        </div>
      </header>

      {/* Docked Flat Bottom Operational Sheet */}
      <section className="fixed bottom-[calc(49px+var(--safe-bottom,0px))] inset-x-0 z-30">
        <div className="w-full bg-[#080a1c] border-t border-white/[0.14] px-4 py-3 space-y-3 max-h-[50dvh] overflow-y-auto">
            {/* Customer & Quick Actions */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.10]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar
                  user={{
                    name: activeDriverOrder.customerName,
                    initials: activeDriverOrder.customerName.slice(0, 2).toUpperCase(),
                    avatarUrl: activeDriverOrder.customerPhotoUrl,
                    accentGradient: 'from-cyan-500 to-pink-500',
                  }}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white leading-snug break-words">
                    {activeDriverOrder.customerName}
                  </p>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {activeDriverOrder.serviceType} · {activeDriverOrder.paymentMethod}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(true)}
                  className="min-h-[34px] px-2.5 rounded-md border border-white/[0.16] text-[11px] font-semibold text-cyan-200"
                >
                  Detail
                </button>
                {stage !== 'TRIP_COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => setCancelModalOpen(true)}
                    className="min-h-[34px] px-2.5 rounded-md border border-rose-400/40 text-[11px] font-semibold text-rose-200"
                  >
                    Batalkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openDriverCustomerChat(activeDriverOrder)}
                  aria-label="Chat Customer"
                  className="min-w-[36px] min-h-[36px] rounded-md border border-white/[0.16] hover:bg-white/[0.06] flex items-center justify-center text-cyan-300"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                {(() => {
                  const customerWaUrl = buildWhatsappUrl(
                    activeDriverOrder.customerPhone,
                    `Halo ${activeDriverOrder.customerName}, saya Partner JIVLAY yang menangani pesanan Anda (${activeDriverOrder.pickupLabel}).`
                  );
                  if (customerWaUrl) {
                    return (
                      <a
                        href={customerWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Telepon Customer via WhatsApp"
                        className="min-w-[36px] min-h-[36px] rounded-md border border-emerald-400/45 hover:bg-emerald-500/20 flex items-center justify-center text-emerald-300"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    );
                  }
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        showToast('Nomor WhatsApp Customer belum tersedia pada orderan ini')
                      }
                      aria-label="Telepon Customer via WhatsApp"
                      className="min-w-[36px] min-h-[36px] rounded-md border border-white/[0.12] flex items-center justify-center text-slate-400"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                  );
                })()}
              </div>
            </div>

            {/* STAGE 3: ORDER_ACCEPTED -> Ready to Navigate to Pickup */}
            {stage === 'ORDER_ACCEPTED' && (
              <div className="space-y-3">
                <div className="text-xs space-y-1.5">
                  <p className="text-slate-300 leading-snug">
                    <strong className="text-cyan-300">Titik Jemput:</strong>{' '}
                    {activeDriverOrder.pickupLabel}
                  </p>
                  <p className="text-slate-300 leading-snug">
                    <strong className="text-pink-300">Tujuan:</strong>{' '}
                    {activeDriverOrder.destinationLabel}
                  </p>
                  <div className="flex flex-wrap justify-between gap-2 pt-1.5 border-t border-white/[0.10] font-mono-num text-[11px] text-slate-300">
                    <span>Jarak ke Customer: {remainingDistKm} km</span>
                    <span>Estimasi Tiba: {remainingEtaMin} mnt</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startNavigationToPickup(activeDriverOrder.id)}
                    className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-bold text-white flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>MULAI NAVIGASI</span>
                  </button>
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      activeDriverOrder.pickupCoords,
                      currentDriverCoord
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] rounded-md border border-cyan-400/45 text-xs font-bold text-cyan-200 flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Navigasi ke Penjemputan</span>
                  </a>
                </div>
              </div>
            )}

            {/* STAGE 4: GOING_TO_PICKUP */}
            {stage === 'GOING_TO_PICKUP' && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-300 font-mono-num">
                    <span>Progres ke Titik Jemput</span>
                    <span>{Math.round(navProgress * 100)}%</span>
                  </div>
                  <div className="h-1.5 bg-white/10 overflow-hidden rounded-full">
                    <div
                      className="h-full bg-cyan-400 transition-[width] duration-500"
                      style={{ width: `${Math.round(navProgress * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      activeDriverOrder.pickupCoords,
                      currentDriverCoord
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] rounded-md border border-cyan-400/45 text-xs font-bold text-cyan-200 flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Navigasi ke Penjemputan</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => markArrivedAtPickup(activeDriverOrder.id)}
                    className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-bold text-white"
                  >
                    Sampai di titik jemput
                  </button>
                </div>
              </div>
            )}

            {/* STAGE 5: ARRIVED_AT_PICKUP (Direct Step 2 - No PIN) */}
            {stage === 'ARRIVED_AT_PICKUP' && (
              <div className="space-y-3">
                <div className="text-xs space-y-1">
                  <p className="text-slate-300 leading-snug">
                    Titik Jemput: <strong className="text-white">{activeDriverOrder.pickupLabel}</strong>
                  </p>
                  <p className="text-xs text-cyan-300">
                    {isGoodsOrder
                      ? 'Pastikan pesanan sudah diterima lalu tekan tombol di bawah.'
                      : `Pastikan ${activeDriverOrder.customerName} sudah naik lalu tekan tombol di bawah.`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => confirmPickupAndStartTrip(activeDriverOrder.id)}
                  className="w-full min-h-[46px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-bold text-white flex items-center justify-center gap-2"
                >
                  <Navigation className="w-4 h-4" />
                  <span>{isGoodsOrder ? 'Barang sudah diambil' : 'Mulai perjalanan'}</span>
                </button>
              </div>
            )}

            {/* STAGE 6 & 7: PASSENGER_PICKED_UP / ON_TRIP */}
            {(stage === 'PASSENGER_PICKED_UP' || stage === 'ON_TRIP') && (
              <div className="space-y-3">
                <div className="border-l-2 border-l-emerald-400 pl-3 py-1 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-200">
                    {isGoodsOrder ? 'BARANG SUDAH DIAMBIL' : 'DALAM PERJALANAN'}
                  </span>
                  <span className="font-mono-num text-white shrink-0">
                    Sisa {remainingDistKm} km · {remainingEtaMin} mnt
                  </span>
                </div>

                {stage === 'ON_TRIP' && (
                  <div className="h-1.5 bg-white/10 overflow-hidden rounded-full">
                    <div
                      className="h-full bg-violet-500 transition-[width] duration-500"
                      style={{ width: `${Math.round(navProgress * 100)}%` }}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      activeDriverOrder.destinationCoords,
                      currentDriverCoord
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] rounded-md border border-pink-400/45 text-xs font-bold text-pink-200 flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Navigasi ke Tujuan (Maps)</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setIncidentModalOpen(true)}
                    className="min-h-[44px] rounded-md border border-white/[0.18] text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Laporkan Masalah</span>
                  </button>

                  {stage === 'PASSENGER_PICKED_UP' ? (
                    <button
                      type="button"
                      onClick={() => startTripToDestination(activeDriverOrder.id)}
                      className="min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-4 h-4" />
                      <span>{isGoodsOrder ? 'Barang sudah diambil' : 'Mulai perjalanan'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => markArrivedAtDestination(activeDriverOrder.id)}
                      className="min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-bold text-white"
                    >
                      Selesai
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* STAGE 8 & 9: ARRIVED_AT_DESTINATION / PAYMENT_PENDING / PAYMENT_CONFIRMED */}
            {(stage === 'ARRIVED_AT_DESTINATION' ||
              stage === 'PAYMENT_PENDING' ||
              stage === 'PAYMENT_CONFIRMED') && (
              <div className="space-y-3">
                <div className="divide-y divide-white/[0.10] border-y border-white/[0.10] text-xs">
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-slate-400">Tujuan</span>
                    <span className="font-semibold text-white text-right">
                      {activeDriverOrder.destinationLabel}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-slate-400">Jarak &amp; Durasi</span>
                    <span className="font-mono-num text-white">
                      {activeDriverOrder.distanceKm} km · {activeDriverOrder.durationMinutes} mnt
                    </span>
                  </div>
                  <div className="py-2 flex justify-between gap-2 items-baseline">
                    <span className="text-slate-400">Tarif Perjalanan</span>
                    <span className="font-mono-num text-base font-extrabold text-white">
                      {formatRupiah(activeDriverOrder.grossFare)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-slate-400">Metode Pembayaran</span>
                    <span className="font-bold text-cyan-300">
                      {activeDriverOrder.paymentMethod}
                    </span>
                  </div>
                </div>

                {activeDriverOrder.paymentStatus !== 'PAID' ? (
                  <div className="border-l-2 border-l-amber-400 pl-3 py-1 space-y-2.5">
                    {isCashPaymentMethod(activeDriverOrder.paymentMethod) ? (
                      <>
                        <p className="text-xs text-amber-100 leading-relaxed">
                          Tagih pembayaran tunai sebesar{' '}
                          {formatRupiah(activeDriverOrder.grossFare)} dari Customer sebelum menyelesaikan perjalanan.
                        </p>
                        <button
                          type="button"
                          onClick={() => confirmDriverPayment(activeDriverOrder.id)}
                          className="w-full min-h-[44px] rounded-md bg-emerald-500 hover:bg-emerald-400 text-xs font-extrabold text-slate-950"
                        >
                          Konfirmasi Terima Tunai {formatRupiah(activeDriverOrder.grossFare)}
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-amber-100 leading-relaxed">
                          {NON_CASH_UNAVAILABLE_MESSAGE}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isMidtransPaymentConnected) {
                              showToast(NON_CASH_UNAVAILABLE_MESSAGE);
                              return;
                            }
                            confirmDriverPayment(activeDriverOrder.id);
                          }}
                          className="w-full min-h-[44px] rounded-md border border-white/[0.18] text-xs font-bold text-slate-200"
                        >
                          Pembayaran {activeDriverOrder.paymentMethod} (Belum Tersedia)
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="border-l-2 border-l-emerald-400 pl-3 py-1 text-xs font-bold text-emerald-200">
                    Pembayaran Terkonfirmasi Lunas
                  </div>
                )}

                <button
                  type="button"
                  disabled={activeDriverOrder.paymentStatus !== 'PAID' || settlingTrip}
                  onClick={async () => {
                    if (settlingTrip) return;
                    setSettlingTrip(true);
                    try {
                      await completeDriverTrip(activeDriverOrder.id);
                    } finally {
                      setSettlingTrip(false);
                    }
                  }}
                  className={`w-full min-h-[46px] rounded-md text-sm font-bold transition-colors ${
                    activeDriverOrder.paymentStatus === 'PAID' && !settlingTrip
                      ? 'bg-violet-700 hover:bg-violet-600 text-white'
                      : 'border border-white/[0.14] text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {settlingTrip ? 'Memproses...' : 'Selesai'}
                </button>
              </div>
            )}
        </div>
      </section>

      {/* Order Detail Modal */}
      <ModalSheet
        open={detailModalOpen}
        title="Detail Pesanan Aktif"
        onClose={() => setDetailModalOpen(false)}
      >
        <div className="divide-y divide-white/[0.10] text-xs">
          <div className="pb-3 space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">ID Pesanan</span>
              <span className="font-mono-num text-white text-right">{activeDriverOrder.id}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Customer</span>
              <span className="font-semibold text-white text-right">{activeDriverOrder.customerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Layanan</span>
              <span className="text-cyan-300 font-semibold">{activeDriverOrder.serviceType}</span>
            </div>
            {Number(activeDriverOrder.surgePercent) > 0 && Number(activeDriverOrder.surgeBonus) > 0 && (
              <div className="border-l-2 border-l-amber-400 pl-2.5 py-1 text-xs font-semibold text-amber-100">
                Order Jam Sibuk +{activeDriverOrder.surgePercent}% - Bonus{' '}
                {formatRupiah(Number(activeDriverOrder.surgeBonus))}
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Pendapatan</span>
              <span className="font-mono-num text-white">{formatRupiah(activeDriverOrder.grossFare)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">
                Komisi {Number(((activeDriverOrder.platformFeeRate || 0.08) * 100).toFixed(2))}%
              </span>
              <span className="font-mono-num text-rose-300">
                -{formatRupiah(activeDriverOrder.platformFee)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Masuk Saldo</span>
              <span className="font-mono-num font-bold text-emerald-300">
                {formatRupiah(activeDriverOrder.driverNetIncome)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-amber-200">Bonus Jivlay 2%</span>
              <span className="font-mono-num font-bold text-amber-300">
                +{formatRupiah(activeDriverOrder.bonusAmount ?? Math.round(activeDriverOrder.grossFare * 0.02))}
              </span>
            </div>
          </div>
          <div className="pt-3 space-y-1">
            <p className="text-slate-400">Penjemputan</p>
            <p className="text-white font-medium leading-snug">{activeDriverOrder.pickupLabel}</p>
            <p className="text-slate-400 pt-1">Tujuan</p>
            <p className="text-white font-medium leading-snug">{activeDriverOrder.destinationLabel}</p>
          </div>
        </div>
      </ModalSheet>

      {/* Report Incident Modal */}
      <ModalSheet
        open={incidentModalOpen}
        title="Laporkan Masalah Perjalanan"
        onClose={() => setIncidentModalOpen(false)}
      >
        <div className="space-y-3">
          <div className="divide-y divide-white/[0.10] border-y border-white/[0.10]">
            {[
              'Kemacetan berat di rute',
              'Customer sulit dihubungi',
              'Kendala kendaraan di jalan',
              'Titik lokasi tidak akurat',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setIncidentText(preset)}
                className="w-full py-2.5 text-left text-xs text-slate-200 hover:text-white"
              >
                {preset}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={incidentText}
            onChange={(e) => setIncidentText(e.target.value)}
            placeholder="Jelaskan kendala perjalanan..."
            className="w-full p-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-xs text-white resize-none"
          />
          <button
            type="button"
            onClick={() => {
              if (!incidentText.trim()) return;
              reportDriverIncident(activeDriverOrder.id, incidentText);
              setIncidentModalOpen(false);
              setIncidentText('');
            }}
            className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-bold text-white flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Kirim Laporan Masalah</span>
          </button>
        </div>
      </ModalSheet>

      {/* Call Modal (WhatsApp wa.me/62... to Active Customer) */}
      <ModalSheet
        open={callModalOpen}
        title="Hubungi Customer via WhatsApp"
        onClose={() => setCallModalOpen(false)}
      >
        {(() => {
          const customerWaNumber = formatWhatsappNumber(activeDriverOrder.customerPhone);
          const customerWaUrl = buildWhatsappUrl(
            activeDriverOrder.customerPhone,
            `Halo ${activeDriverOrder.customerName}, saya Partner JIVLAY yang menangani pesanan Anda (${activeDriverOrder.pickupLabel}).`
          );
          return (
            <div className="space-y-4 text-center py-2">
              <div className="w-14 h-14 rounded-full bg-violet-700 flex items-center justify-center mx-auto">
                <Phone className="w-6 h-6 text-white" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-base font-bold text-white">
                  {activeDriverOrder.customerName}
                </p>
                <p className="font-mono-num text-xs text-cyan-300">
                  {customerWaNumber ? `+${customerWaNumber}` : 'Nomor WA belum tersedia'}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed pt-1">
                  Membuka chat/telepon WhatsApp langsung ke nomor Customer pada orderan aktif ini.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCallModalOpen(false)}
                  className="min-h-[44px] rounded-md border border-rose-400/40 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1.5"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>Tutup</span>
                </button>
                {customerWaUrl ? (
                  <a
                    href={customerWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setCallModalOpen(false)}
                    className="min-h-[44px] rounded-md bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950 flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Buka WhatsApp</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCallModalOpen(false);
                      showToast('Nomor WhatsApp Customer belum tersedia pada orderan ini');
                    }}
                    className="min-h-[44px] rounded-md border border-white/[0.16] text-xs font-semibold text-slate-300 flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Belum Ada Nomor</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </ModalSheet>

      {/* Legitimate Cancel Order Modal */}
      <ModalSheet
        open={cancelModalOpen}
        title="Batalkan Pesanan Secara Sah"
        onClose={() => setCancelModalOpen(false)}
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">
            Pilih alasan pembatalan resmi. Setelah pesanan dibatalkan, kunci perpindahan mode ke Mode Customer akan dibuka kembali.
          </p>
          <div className="divide-y divide-white/[0.10] border-y border-white/[0.10]">
            {[
              'Customer tidak merespons di titik jemput',
              'Kendaraan mengalami gangguan teknis',
              'Permintaan pembatalan dari Customer',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCancelReason(preset)}
                className={`w-full py-2.5 text-left text-xs transition-colors ${
                  cancelReason === preset
                    ? 'text-white font-semibold border-l-2 border-l-rose-400 pl-2.5'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Alasan pembatalan resmi..."
            className="w-full p-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-xs text-white resize-none"
          />
          <button
            type="button"
            onClick={() => {
              if (cancelDriverOrder(activeDriverOrder.id, cancelReason)) {
                setCancelModalOpen(false);
              }
            }}
            className="w-full min-h-[44px] rounded-md bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center justify-center gap-2"
          >
            <XCircle className="w-4 h-4" />
            <span>Konfirmasi Batalkan Pesanan</span>
          </button>
        </div>
      </ModalSheet>

      <DriverBottomBar activeScreen="mobility-driver-active" />
    </div>
  );
};

/* ============================================================================
 * F. PENDAPATAN & RIWAYAT PERJALANAN DRIVER
 * ============================================================================ */
export const MobilityDriverEarningsScreen: React.FC = () => {
  const { driverProfile } = useApp();
  if (driverProfile.verificationStatus !== 'approved') {
    return <DriverLockedGate screenTitle="Pendapatan Partner Terkunci" />;
  }
  return <MobilityDriverEarningsScreenInner />;
};

const MobilityDriverEarningsScreenInner: React.FC = () => {
  const {
    driverProfile,
    driverOrders,
    firebaseUid,
    navigate,
    showToast,
    transferBonusToSaldo,
    withdrawBonusToBank,
  } = useApp();

  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [payoutStep, setPayoutStep] = useState<'amount' | 'confirm'>('amount');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutError, setPayoutError] = useState<string | null>(null);
  const [withdrawals, setWithdrawals] = useState<DriverWithdrawalRecord[]>([]);
  const [bonusWithdrawals, setBonusWithdrawals] = useState<DriverWithdrawalRecord[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(true);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<DriverOrderRequest | null>(null);

  // Tarik Bonus modal state (ONLY 2 options: Pindahkan ke Saldo / Tarik ke Rekening)
  const [bonusModalOpen, setBonusModalOpen] = useState(false);
  const [bonusMode, setBonusMode] = useState<'choice' | 'to_saldo' | 'to_bank'>('choice');
  const [bonusInputAmount, setBonusInputAmount] = useState('');
  const [bonusSubmitting, setBonusSubmitting] = useState(false);
  const [bonusError, setBonusError] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUid) {
      setWithdrawals([]);
      setBonusWithdrawals([]);
      setWithdrawalsLoading(false);
      return;
    }
    setWithdrawalsLoading(true);
    const unsub = subscribeDriverWithdrawals(
      firebaseUid,
      (items) => {
        setWithdrawals(items);
        setWithdrawalsLoading(false);
      },
      (msg) => {
        setWithdrawalsLoading(false);
        setPayoutError(msg);
      }
    );
    const unsubBonus = subscribeDriverBonusWithdrawals(firebaseUid, (items) => {
      setBonusWithdrawals(items);
    });
    return () => {
      unsub();
      unsubBonus();
    };
  }, [firebaseUid]);

  const savedBankName = (driverProfile.bankName || '').trim();
  const savedBankAccountNumber = (driverProfile.bankAccountNumber || '').trim();
  const savedBankAccountHolder = (driverProfile.bankAccountHolder || '').trim();
  const hasSavedBankAccount = Boolean(
    savedBankName && savedBankAccountNumber && savedBankAccountHolder
  );

  const hasProcessingWithdrawal = useMemo(
    () => withdrawals.some((w) => w.status === 'processing'),
    [withdrawals]
  );

  const allWithdrawals = useMemo(
    () => [...bonusWithdrawals, ...withdrawals].sort((a, b) => b.createdAtMs - a.createdAtMs),
    [bonusWithdrawals, withdrawals]
  );

  const completedOrders = useMemo(
    () => driverOrders.filter((o) => o.status === 'completed' && !o.isSimulation),
    [driverOrders]
  );

  const periodOrders = useMemo(() => {
    if (period === 'today') return completedOrders.filter((o) => o.periodBucket === 'today');
    if (period === 'week')
      return completedOrders.filter((o) => o.periodBucket === 'today' || o.periodBucket === 'week');
    return completedOrders;
  }, [completedOrders, period]);

  const totalGross = periodOrders.reduce((s, o) => s + o.grossFare, 0);
  const totalFee = periodOrders.reduce((s, o) => s + o.platformFee, 0);
  const totalNet = periodOrders.reduce((s, o) => s + o.driverNetIncome, 0);

  const numericAmount = Number(payoutAmount.replace(/\D/g, '')) || 0;
  const availableBalance = Math.max(0, Math.floor(driverProfile.availableBalance));
  const bonusBalance = Math.max(0, Math.floor(driverProfile.bonusBalance ?? 0));
  const numericBonusAmount = Number(bonusInputAmount.replace(/\D/g, '')) || 0;

  const openWithdrawModal = () => {
    if (hasProcessingWithdrawal) {
      showToast('Masih ada penarikan yang sedang diproses. Tunggu hingga selesai.');
      return;
    }
    setPayoutError(null);
    setPayoutStep('amount');
    setPayoutAmount(availableBalance >= 10000 ? String(availableBalance) : '');
    setPayoutModalOpen(true);
  };

  const openBonusModal = () => {
    setBonusError(null);
    setBonusMode('choice');
    setBonusInputAmount('');
    setBonusModalOpen(true);
  };

  const handleTransferBonusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBonusError(null);
    if (numericBonusAmount <= 0) {
      setBonusError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (numericBonusAmount > bonusBalance) {
      setBonusError('Nominal tidak boleh melebihi Bonus Jivlay Anda.');
      return;
    }
    setBonusSubmitting(true);
    try {
      const ok = await transferBonusToSaldo(numericBonusAmount);
      if (ok) {
        setBonusModalOpen(false);
        setBonusMode('choice');
        setBonusInputAmount('');
      }
    } finally {
      setBonusSubmitting(false);
    }
  };

  const handleWithdrawBonusBankSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBonusError(null);
    if (!hasSavedBankAccount) {
      setBonusError('Data rekening bank belum lengkap di Profil Partner.');
      return;
    }
    if (numericBonusAmount < 10000) {
      setBonusError('Minimal penarikan Bonus Jivlay ke rekening adalah Rp 10.000.');
      return;
    }
    if (numericBonusAmount > bonusBalance) {
      setBonusError('Nominal penarikan tidak boleh melebihi Bonus Jivlay Anda.');
      return;
    }
    setBonusSubmitting(true);
    try {
      const ok = await withdrawBonusToBank(numericBonusAmount);
      if (ok) {
        setBonusModalOpen(false);
        setBonusMode('choice');
        setBonusInputAmount('');
      }
    } finally {
      setBonusSubmitting(false);
    }
  };

  const handleProceedConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutError(null);
    if (!hasSavedBankAccount) {
      setPayoutError('Data rekening bank belum lengkap di Profil Partner.');
      return;
    }
    if (hasProcessingWithdrawal) {
      setPayoutError('Masih ada penarikan yang sedang diproses. Tunggu hingga selesai.');
      return;
    }
    if (numericAmount < 10000) {
      setPayoutError('Minimal penarikan saldo adalah Rp 10.000.');
      return;
    }
    if (numericAmount > availableBalance) {
      setPayoutError('Nominal penarikan tidak boleh melebihi saldo tersedia.');
      return;
    }
    setPayoutStep('confirm');
  };

  const handleExecuteAutoWithdrawal = async () => {
    if (payoutSubmitting) return;
    setPayoutError(null);
    setPayoutSubmitting(true);
    try {
      const result = await requestDriverAutoWithdrawal(numericAmount);
      if (result.status === 'completed') {
        showToast('Penarikan berhasil dikirim otomatis ke rekening Anda.');
        setPayoutModalOpen(false);
        setPayoutStep('amount');
        setPayoutAmount('');
      } else if (result.status === 'processing') {
        showToast('Penarikan sedang diproses otomatis oleh Midtrans Iris.');
        setPayoutModalOpen(false);
        setPayoutStep('amount');
        setPayoutAmount('');
      } else {
        const reason =
          result.failureReason || 'Penarikan gagal diproses. Saldo Anda dikembalikan utuh.';
        setPayoutError(reason);
        setPayoutStep('amount');
        showToast(reason);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menghubungi layanan penarikan otomatis. Saldo Anda tetap aman.';
      setPayoutError(msg);
      setPayoutStep('amount');
      showToast(msg);
    } finally {
      setPayoutSubmitting(false);
    }
  };

  const renderWithdrawalStatus = (w: DriverWithdrawalRecord) => {
    if (w.status === 'completed' || w.status === 'approved' || w.status === 'paid') {
      return {
        label: 'Berhasil',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
      };
    }
    if (w.status === 'failed' || w.status === 'rejected') {
      return {
        label: 'Gagal',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
      };
    }
    return {
      label: 'Processing',
      badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    };
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title="Riwayat & Pendapatan Partner"
        subtitle="Komisi, Saldo & Arsip Transaksi"
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+56px)] pl-safe pr-safe bg-[#080a1c]">
        <div className="w-full max-w-3xl mx-auto">
          {/* Balance & Separate Bonus Jivlay Section — HANYA 2 PILIHAN: Tarik Saldo / Tarik Bonus */}
          <section className="px-4 py-4 border-b border-white/[0.12] space-y-3.5">
            <div className="space-y-0.5">
              <p className="text-xs text-slate-400">Saldo Partner Tersedia</p>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold text-white">
                {formatRupiah(availableBalance)}
              </p>
              <p className="text-xs text-slate-400 leading-snug">
                {hasSavedBankAccount
                  ? `Transfer otomatis ke ${savedBankName} · ${savedBankAccountNumber}`
                  : 'Lengkapi rekening bank di Profil Partner untuk tarik otomatis'}
              </p>
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Gift className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-xs font-bold text-amber-200 truncate">
                  Bonus Jivlay Anda: {formatRupiah(bonusBalance)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={hasProcessingWithdrawal || availableBalance < 10000}
                onClick={openWithdrawModal}
                className="min-h-[42px] px-4 rounded-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] text-xs font-bold text-white disabled:opacity-50"
              >
                {hasProcessingWithdrawal ? 'Sedang Diproses...' : 'Tarik Saldo'}
              </button>
              <button
                type="button"
                onClick={openBonusModal}
                className="min-h-[42px] px-4 rounded-full bg-gradient-to-r from-amber-500 to-pink-500 text-xs font-bold text-white"
              >
                Tarik Bonus
              </button>
            </div>

            {hasProcessingWithdrawal && (
              <div className="border-l-2 border-l-amber-400 pl-3 py-1 text-xs text-amber-100">
                Masih ada penarikan yang sedang diproses otomatis. Anda dapat menarik lagi setelah selesai.
              </div>
            )}
          </section>

          {/* Period Underline Tabs: Harian / Mingguan / Bulanan */}
          <div className="grid grid-cols-3 border-b border-white/[0.12]">
            {(
              [
                { id: 'today', label: 'Harian' },
                { id: 'week', label: 'Mingguan' },
                { id: 'month', label: 'Bulanan' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`min-h-[44px] text-xs font-semibold transition-colors border-b-2 ${
                  period === tab.id
                    ? 'border-b-violet-500 text-white'
                    : 'border-b-transparent text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Aligned Stat Numbers Grid */}
          <section className="border-b border-white/[0.12]">
            <h2 className="px-4 pt-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Rincian Tarif &amp; Komisi ({periodOrders.length} perjalanan)
            </h2>
            <div className="grid grid-cols-3 divide-x divide-white/[0.10] border-t border-white/[0.10] text-center">
              <div className="px-2 py-3">
                <p className="font-mono-num text-sm font-bold text-white break-words">{formatRupiah(totalGross)}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Tarif Kotor</p>
              </div>
              <div className="px-2 py-3">
                <p className="font-mono-num text-sm font-bold text-rose-300 break-words">-{formatRupiah(totalFee)}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Komisi ({totalGross > 0 ? Math.round((totalFee / totalGross) * 100) : 8}%)
                </p>
              </div>
              <div className="px-2 py-3">
                <p className="font-mono-num text-sm font-bold text-emerald-300 break-words">{formatRupiah(totalNet)}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Masuk Saldo</p>
              </div>
            </div>
          </section>

          {/* Completed Orders History */}
          <section className="border-b border-white/[0.12]">
            <h2 className="px-4 pt-4 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Riwayat Pesanan Selesai
            </h2>
            {periodOrders.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-400">
                Tidak ada pesanan
              </div>
            ) : (
              <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
                {periodOrders.map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => setSelectedOrderDetail(ord)}
                    className="w-full px-4 py-3.5 space-y-1.5 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-cyan-300 leading-snug">
                          {ord.serviceType} · {ord.completedAt ?? ord.createdAt}
                        </p>
                        <p className="text-sm font-bold text-white leading-snug break-words">{ord.customerName}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono-num text-sm font-bold text-emerald-300">
                          +{formatRupiah(ord.driverNetIncome)}
                        </p>
                        <p className="font-mono-num text-[11px] text-slate-400">
                          {ord.paymentMethod} · {ord.paymentStatus === 'PAID' ? 'Lunas' : 'Menunggu'}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-snug">
                      {ord.pickupLabel} → {ord.destinationLabel} ({ord.distanceKm} km)
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="px-4 pt-4 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Riwayat Pencairan
            </h2>
            {withdrawalsLoading ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                Memuat riwayat pencairan...
              </div>
            ) : allWithdrawals.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                Belum ada riwayat pencairan
              </div>
            ) : (
              <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
                {allWithdrawals.map((wd) => {
                  const st = renderWithdrawalStatus(wd);
                  const failText = wd.failureReason || wd.rejectionReason;
                  const isBonusWd = wd.provider === 'Bonus Jivlay';
                  return (
                    <div
                      key={wd.id}
                      className="px-4 py-3.5 space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-white leading-snug break-words">
                            {isBonusWd ? 'Bonus Jivlay · ' : 'Saldo · '}
                            {wd.bankName} · {wd.bankAccountNumber}
                          </p>
                          <p className="text-[11px] text-slate-400 leading-snug break-words">
                            a.n. {wd.bankAccountHolder} · {wd.createdAtLabel}
                          </p>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <p className="font-mono-num font-bold text-white">
                            {formatRupiah(wd.amount)}
                          </p>
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[10px] font-semibold ${st.badgeClass}`}
                          >
                            {st.label}
                          </span>
                        </div>
                      </div>
                      {(wd.status === 'failed' || wd.status === 'rejected') && failText && (
                        <p className="text-xs text-rose-300 border-l-2 border-l-rose-400 pl-2.5 py-0.5">
                          Alasan gagal: {failText}
                        </p>
                      )}
                      {wd.irisReferenceNo && (
                        <p className="text-[11px] font-mono-num text-slate-400">
                          Ref Iris: {wd.irisReferenceNo}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      <ModalSheet
        open={Boolean(selectedOrderDetail)}
        title="Detail Transaksi Perjalanan"
        onClose={() => setSelectedOrderDetail(null)}
      >
        {selectedOrderDetail && (
          <div className="divide-y divide-white/[0.10] text-xs">
            <div className="pb-3 space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Customer</span>
                <span className="font-semibold text-white text-right">{selectedOrderDetail.customerName}</span>
              </div>
              {Number(selectedOrderDetail.surgePercent) > 0 && Number(selectedOrderDetail.surgeBonus) > 0 && (
                <div className="border-l-2 border-l-amber-400 pl-2.5 py-1 text-xs font-semibold text-amber-100">
                  Order Jam Sibuk +{selectedOrderDetail.surgePercent}% - Bonus{' '}
                  {formatRupiah(Number(selectedOrderDetail.surgeBonus))}
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Pendapatan</span>
                <span className="font-mono-num text-white">
                  {formatRupiah(selectedOrderDetail.grossFare)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">
                  Komisi {Number(((selectedOrderDetail.platformFeeRate || 0.08) * 100).toFixed(2))}%
                </span>
                <span className="font-mono-num text-rose-300">
                  -{formatRupiah(selectedOrderDetail.platformFee)}
                </span>
              </div>
              <div className="flex justify-between gap-2 font-bold text-white">
                <span>Masuk Saldo</span>
                <span className="font-mono-num text-emerald-300">
                  {formatRupiah(selectedOrderDetail.driverNetIncome)}
                </span>
              </div>
              <div className="flex justify-between gap-2 font-bold text-amber-200">
                <span>Bonus Jivlay {selectedOrderDetail.bonusPercent ?? 2}%</span>
                <span className="font-mono-num text-amber-300">
                  +{formatRupiah(
                    selectedOrderDetail.bonusAmount ??
                      Math.round(selectedOrderDetail.grossFare * 0.02)
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-1">
                <span className="text-slate-400">Pembayaran</span>
                <span className="text-cyan-300 font-semibold">
                  {selectedOrderDetail.paymentMethod} ({selectedOrderDetail.paymentStatus})
                </span>
              </div>
            </div>
            <div className="pt-3 flex items-center gap-2 text-[11px] text-slate-400">
              <Receipt className="w-3.5 h-3.5" />
              <span>Tercatat pada ringkasan pendapatan Partner.</span>
            </div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={payoutModalOpen}
        title={payoutStep === 'confirm' ? 'Konfirmasi Penarikan Otomatis' : 'Tarik Saldo Partner'}
        onClose={() => {
          if (!payoutSubmitting) {
            setPayoutModalOpen(false);
            setPayoutStep('amount');
            setPayoutError(null);
          }
        }}
      >
        {!hasSavedBankAccount ? (
          <div className="space-y-4 text-xs">
            <div className="border-l-2 border-l-amber-400 pl-3 py-1 text-amber-100 leading-relaxed">
              Data rekening bank (Nama Bank, Nomor Rekening, dan Nama Pemilik) belum lengkap.
              Lengkapi dulu di Profil Partner agar sistem dapat mentransfer saldo secara otomatis.
            </div>
            <button
              type="button"
              onClick={() => {
                setPayoutModalOpen(false);
                navigate({ screen: 'mobility-driver-profile' });
              }}
              className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white"
            >
              Lengkapi Rekening di Profil Partner
            </button>
          </div>
        ) : payoutStep === 'amount' ? (
          <form onSubmit={handleProceedConfirm} className="space-y-4">
            <div className="border-b border-white/[0.10] pb-3 space-y-0.5 text-xs">
              <p className="text-slate-400">Rekening Tujuan (Otomatis dari Pendaftaran)</p>
              <p className="text-sm font-bold text-white">{savedBankName}</p>
              <p className="font-mono-num text-cyan-300">{savedBankAccountNumber}</p>
              <p className="text-slate-300">a.n. {savedBankAccountHolder}</p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="text-slate-300">Nominal Penarikan</label>
                <button
                  type="button"
                  onClick={() => setPayoutAmount(String(availableBalance))}
                  className="text-cyan-300 font-semibold hover:underline"
                >
                  Tarik Semua ({formatRupiah(availableBalance)})
                </button>
              </div>
              <input
                type="number"
                required
                min={10000}
                max={availableBalance}
                step={1}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder="Minimal Rp 10.000"
                className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white"
              />
              <p className="text-[11px] text-slate-400">
                Minimal Rp 10.000 · Boleh tarik penuh sampai saldo Rp 0.
              </p>
            </div>

            {payoutError && (
              <div className="border-l-2 border-l-rose-400 pl-3 py-1 text-xs text-rose-200">
                {payoutError}
              </div>
            )}

            <button
              type="submit"
              disabled={hasProcessingWithdrawal || availableBalance < 10000}
              className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white disabled:opacity-50"
            >
              Lanjut Konfirmasi
            </button>
          </form>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="divide-y divide-white/[0.10] border-y border-white/[0.10]">
              <div className="py-2.5 flex justify-between gap-2 items-baseline">
                <span className="text-slate-400">Nominal Ditarik</span>
                <span className="font-mono-num text-base font-bold text-emerald-300">
                  {formatRupiah(numericAmount)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-400">Nama Bank</span>
                <span className="font-semibold text-white">{savedBankName}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-400">Nomor Rekening</span>
                <span className="font-mono-num font-semibold text-cyan-300">
                  {savedBankAccountNumber}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-400">Nama Pemilik</span>
                <span className="font-semibold text-white">{savedBankAccountHolder}</span>
              </div>
              <div className="py-2.5 flex justify-between gap-2">
                <span className="text-slate-400">Sisa Saldo Setelah Tarik</span>
                <span className="font-mono-num font-semibold text-white">
                  {formatRupiah(Math.max(0, availableBalance - numericAmount))}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Dana ditransfer otomatis melalui Midtrans Iris. Jika transfer gagal, saldo Anda otomatis kembali utuh.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={payoutSubmitting}
                onClick={() => setPayoutStep('amount')}
                className="min-h-[44px] rounded-md border border-white/[0.18] text-xs font-semibold text-slate-200 disabled:opacity-50"
              >
                Ubah Nominal
              </button>
              <button
                type="button"
                disabled={payoutSubmitting}
                onClick={() => void handleExecuteAutoWithdrawal()}
                className="min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white disabled:opacity-50"
              >
                {payoutSubmitting ? 'Memproses...' : 'Tarik Sekarang'}
              </button>
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Modal Tarik Bonus — HANYA 2 PILIHAN: Pindahkan ke Saldo / Tarik ke Rekening */}
      <ModalSheet
        open={bonusModalOpen}
        title={
          bonusMode === 'to_saldo'
            ? 'Pindahkan Bonus ke Saldo'
            : bonusMode === 'to_bank'
              ? 'Tarik Bonus ke Rekening'
              : 'Tarik Bonus'
        }
        onClose={() => {
          if (!bonusSubmitting) {
            setBonusModalOpen(false);
            setBonusMode('choice');
            setBonusError(null);
          }
        }}
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-amber-200 font-semibold">Bonus Jivlay Anda</span>
            <span className="font-mono-num font-bold text-amber-300">
              {formatRupiah(bonusBalance)}
            </span>
          </div>

          {bonusMode === 'choice' && (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setBonusError(null);
                  setBonusInputAmount(bonusBalance > 0 ? String(bonusBalance) : '');
                  setBonusMode('to_saldo');
                }}
                className="w-full p-3.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-left flex items-center gap-3 transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] flex items-center justify-center shrink-0">
                  <ArrowRightLeft className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-white text-sm">Pindahkan ke Saldo</p>
                  <p className="text-[11px] text-slate-300">
                    Untuk modal menerima order lagi
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBonusError(null);
                  setBonusInputAmount(bonusBalance >= 10000 ? String(bonusBalance) : '');
                  setBonusMode('to_bank');
                }}
                className="w-full p-3.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-left flex items-center gap-3 transition-colors"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-r from-amber-500 to-pink-500 flex items-center justify-center shrink-0">
                  <Landmark className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-white text-sm">Tarik ke Rekening</p>
                  <p className="text-[11px] text-slate-300">
                    Minimum Rp 10.000 · Boleh sampai Rp 0 atau sisakan sebagian
                  </p>
                </div>
              </button>
            </div>
          )}

          {bonusMode === 'to_saldo' && (
            <form onSubmit={handleTransferBonusSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-slate-300">Nominal Dipindahkan</label>
                  <button
                    type="button"
                    onClick={() => setBonusInputAmount(String(bonusBalance))}
                    className="text-cyan-300 font-semibold hover:underline"
                  >
                    Semua ({formatRupiah(bonusBalance)})
                  </button>
                </div>
                <input
                  type="number"
                  required
                  min={1}
                  max={bonusBalance}
                  step={1}
                  value={bonusInputAmount}
                  onChange={(e) => setBonusInputAmount(e.target.value)}
                  placeholder="Masukkan nominal bebas"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white"
                />
                <p className="text-[11px] text-slate-400">
                  Boleh pindahkan semua sampai Rp 0 atau sisakan sebagian.
                </p>
              </div>
              {bonusError && (
                <p className="text-xs text-rose-300 font-semibold">{bonusError}</p>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={bonusSubmitting}
                  onClick={() => {
                    setBonusMode('choice');
                    setBonusError(null);
                  }}
                  className="min-h-[42px] rounded-full border border-white/20 text-xs font-semibold text-slate-200"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={bonusSubmitting || bonusBalance <= 0}
                  className="min-h-[42px] rounded-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] text-xs font-bold text-white disabled:opacity-50"
                >
                  {bonusSubmitting ? 'Memproses...' : 'Pindahkan Sekarang'}
                </button>
              </div>
            </form>
          )}

          {bonusMode === 'to_bank' && (
            !hasSavedBankAccount ? (
              <div className="space-y-3">
                <p className="text-amber-200 leading-relaxed">
                  Lengkapi Nama Bank, Nomor Rekening, dan Nama Pemilik di Profil Partner terlebih dahulu.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBonusModalOpen(false);
                    navigate({ screen: 'mobility-driver-profile' });
                  }}
                  className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] text-xs font-bold text-white"
                >
                  Lengkapi Rekening di Profil Partner
                </button>
              </div>
            ) : (
              <form onSubmit={handleWithdrawBonusBankSubmit} className="space-y-3.5">
                <div className="border-b border-white/[0.10] pb-2.5 space-y-0.5">
                  <p className="text-slate-400">Rekening Tujuan</p>
                  <p className="font-bold text-white text-sm">{savedBankName}</p>
                  <p className="font-mono-num text-cyan-300">{savedBankAccountNumber}</p>
                  <p className="text-slate-300">a.n. {savedBankAccountHolder}</p>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-slate-300">Nominal Penarikan</label>
                    <button
                      type="button"
                      onClick={() => setBonusInputAmount(String(bonusBalance))}
                      className="text-cyan-300 font-semibold hover:underline"
                    >
                      Tarik Semua ({formatRupiah(bonusBalance)})
                    </button>
                  </div>
                  <input
                    type="number"
                    required
                    min={10000}
                    max={bonusBalance}
                    step={1}
                    value={bonusInputAmount}
                    onChange={(e) => setBonusInputAmount(e.target.value)}
                    placeholder="Minimal Rp 10.000"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white"
                  />
                  <p className="text-[11px] text-slate-400">
                    Minimum Rp 10.000 · Nominal bebas di atas minimum, boleh sampai Rp 0 atau sisakan sebagian.
                  </p>
                </div>
                {bonusError && (
                  <p className="text-xs text-rose-300 font-semibold">{bonusError}</p>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={bonusSubmitting}
                    onClick={() => {
                      setBonusMode('choice');
                      setBonusError(null);
                    }}
                    className="min-h-[42px] rounded-full border border-white/20 text-xs font-semibold text-slate-200"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={bonusSubmitting || bonusBalance < 10000}
                    className="min-h-[42px] rounded-full bg-gradient-to-r from-amber-500 to-pink-500 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {bonusSubmitting ? 'Memproses...' : 'Tarik Bonus'}
                  </button>
                </div>
              </form>
            )
          )}
        </div>
      </ModalSheet>

      <DriverBottomBar activeScreen="mobility-driver-earnings" />
    </div>
  );
};

/* ============================================================================
 * G. PROFIL & PENGATURAN DRIVER
 * ============================================================================ */
export const MobilityDriverProfileScreen: React.FC = () => {
  return <MobilityDriverProfileScreenInner />;
};

interface DriverDocUploadFieldProps {
  label: string;
  helper?: string;
  value?: string;
  requiredBadge?: string;
  onSelectDataUrl: (dataUrl: string) => void;
}

const DriverDocUploadField: React.FC<DriverDocUploadFieldProps> = ({
  label,
  helper,
  value,
  requiredBadge = 'Wajib',
  onSelectDataUrl,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 720, 0.68);
      onSelectDataUrl(dataUrl);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-200">{label}</span>
        <span
          className={`text-[10px] font-semibold ${
            value ? 'text-emerald-300' : 'text-amber-300'
          }`}
        >
          {value ? 'Terunggah' : requiredBadge}
        </span>
      </div>
      {helper && <p className="text-[11px] text-slate-400">{helper}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`w-full rounded-md border p-2.5 flex items-center gap-3 text-left transition-colors ${
          value
            ? 'border-emerald-400/50 bg-[#080a1c]'
            : 'border-dashed border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.03]'
        }`}
      >
        {value ? (
          <img
            src={value}
            alt={label}
            className="w-12 h-12 rounded-md object-cover shrink-0 border border-white/[0.12]"
          />
        ) : (
          <div className="w-11 h-11 rounded-md border border-white/[0.12] flex items-center justify-center shrink-0 text-cyan-300">
            {uploading ? <Upload className="w-5 h-5 animate-pulse" /> : <Camera className="w-5 h-5" />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-white leading-snug">
            {uploading ? 'Memproses foto...' : value ? 'Ganti Foto' : 'Upload Foto'}
          </p>
          <p className="text-[11px] text-slate-400 leading-snug">
            {value ? 'Foto siap disimpan' : 'Pilih dari galeri atau kamera'}
          </p>
        </div>
        <Upload className="w-4 h-4 text-slate-300 shrink-0" />
      </button>
    </div>
  );
};

const MobilityDriverProfileScreenInner: React.FC = () => {
  const {
    currentUser,
    driverProfile,
    mobilityRole,
    updateDriverProfileSettings,
    navigate,
    openConfirmDialog,
    closeConfirmDialog,
    logoutUser,
  } = useApp();

  const mainAvatarUrl = (currentUser.avatarUrl || driverProfile.avatarUrl || '').trim();

  const [ktpNumber, setKtpNumber] = useState(driverProfile.ktpNumber || '');
  const [ktpPhotoUrl, setKtpPhotoUrl] = useState(driverProfile.ktpPhotoUrl || '');
  const [simNumber, setSimNumber] = useState(driverProfile.simNumber || '');
  const [simPhotoUrl, setSimPhotoUrl] = useState(driverProfile.simPhotoUrl || '');
  const [stnkPhotoUrl, setStnkPhotoUrl] = useState(driverProfile.stnkPhotoUrl || '');
  const [selfieKtpPhotoUrl, setSelfieKtpPhotoUrl] = useState(driverProfile.selfieKtpPhotoUrl || '');
  const [skckPhotoUrl, setSkckPhotoUrl] = useState(driverProfile.skckPhotoUrl || '');
  const [skckDeferred, setSkckDeferred] = useState(Boolean(driverProfile.skckDeferred));
  const [vehiclePhotoUrl, setVehiclePhotoUrl] = useState(
    driverProfile.vehiclePhotoUrl || driverProfile.vehicleSidePhotoUrl || ''
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    driverProfile.bankAccountNumber || ''
  );
  const [bankName, setBankName] = useState(driverProfile.bankName || '');
  const [bankAccountHolder, setBankAccountHolder] = useState(
    driverProfile.bankAccountHolder || ''
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(() =>
    formatIndonesianPhoneInput(driverProfile.emergencyContactPhone || '')
  );
  const [vehicleModel, setVehicleModel] = useState(driverProfile.vehicleModel || '');
  const [plateNumber, setPlateNumber] = useState(driverProfile.plateNumber || '');
  const [helpOpen, setHelpOpen] = useState(false);
  const [showEthicsSection, setShowEthicsSection] = useState(false);
  const ethicsSectionRef = useRef<HTMLDivElement | null>(null);

  const liveDraft: DriverProfileState = useMemo(
    () => ({
      ...driverProfile,
      avatarUrl: mainAvatarUrl,
      ktpNumber: ktpNumber.trim(),
      ktpPhotoUrl,
      simNumber: simNumber.trim(),
      simPhotoUrl,
      stnkPhotoUrl,
      selfieKtpPhotoUrl,
      skckPhotoUrl,
      skckDeferred: skckPhotoUrl ? false : skckDeferred,
      vehiclePhotoUrl,
      vehicleSidePhotoUrl: vehiclePhotoUrl,
      bankAccountNumber: bankAccountNumber.trim(),
      bankName: bankName.trim(),
      bankAccountHolder: bankAccountHolder.trim(),
      emergencyContactPhone: emergencyContactPhone.trim(),
      vehicleModel: vehicleModel.trim(),
      plateNumber: plateNumber.trim().toUpperCase(),
    }),
    [
      bankAccountHolder,
      bankAccountNumber,
      bankName,
      driverProfile,
      emergencyContactPhone,
      ktpNumber,
      ktpPhotoUrl,
      mainAvatarUrl,
      plateNumber,
      selfieKtpPhotoUrl,
      simNumber,
      simPhotoUrl,
      skckDeferred,
      skckPhotoUrl,
      stnkPhotoUrl,
      vehicleModel,
      vehiclePhotoUrl,
    ]
  );

  const liveEval = useMemo(
    () => evaluateDriverVerification(liveDraft, mainAvatarUrl),
    [liveDraft, mainAvatarUrl]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const hasSkckPhoto = Boolean(skckPhotoUrl.trim());
    const deferredActive = !hasSkckPhoto && skckDeferred;
    const deadlineIso = deferredActive
      ? driverProfile.skckDeadlineAt ||
        driverProfile.stage2DeadlineAt ||
        new Date(Date.now() + STAGE2_WINDOW_DAYS * 86_400_000).toISOString()
      : undefined;

    const nextPatch: Partial<DriverProfileState> = {
      avatarUrl: mainAvatarUrl,
      ktpNumber: ktpNumber.trim(),
      ktpPhotoUrl,
      simNumber: simNumber.trim(),
      simPhotoUrl,
      stnkPhotoUrl,
      selfieKtpPhotoUrl,
      skckPhotoUrl,
      skckDeferred: deferredActive,
      skckDeadlineAt: deadlineIso,
      vehiclePhotoUrl,
      vehicleSidePhotoUrl: vehiclePhotoUrl,
      bankAccountNumber: bankAccountNumber.trim(),
      bankName: bankName.trim(),
      bankAccountHolder: bankAccountHolder.trim(),
      emergencyContactPhone: emergencyContactPhone.trim(),
      vehicleModel: vehicleModel.trim(),
      plateNumber: plateNumber.trim().toUpperCase(),
    };

    const evaluated = evaluateDriverVerification(
      { ...driverProfile, ...nextPatch },
      mainAvatarUrl
    );

    updateDriverProfileSettings({
      ...nextPatch,
      verificationStatus: evaluated.isVerified ? 'approved' : 'pending',
      aiVerified: evaluated.isVerified,
      stage2Status: hasSkckPhoto ? 'complete' : deferredActive ? 'pending' : 'pending',
      stage2DeadlineAt: deadlineIso,
      isOnline: evaluated.canGoOnline ? driverProfile.isOnline : false,
      operationalStatus: evaluated.canGoOnline
        ? driverProfile.operationalStatus || 'OFFLINE'
        : 'OFFLINE',
    });

    if (evaluated.isVerified && !evaluated.ethicsExamPassed) {
      window.setTimeout(() => {
        ethicsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  };

  const handleLogout = () => {
    openConfirmDialog({
      title: 'Keluar Akun Partner',
      message: 'Anda akan keluar dari sesi akun JIVLAY dan kembali ke halaman masuk.',
      confirmLabel: 'Keluar Akun',
      onConfirm: () => {
        closeConfirmDialog();
        logoutUser();
      },
    });
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#080a1c]">
      <header className="shrink-0 z-30 pt-[calc(var(--safe-top,0px)+14px)] pb-3 px-4 pl-safe pr-safe bg-[#0f1433] border-b border-violet-400/40">
        <div className="flex items-center gap-2.5 min-w-0 max-w-3xl mx-auto">
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-driver' })}
            aria-label="Kembali ke Dasbor Partner"
            className="w-9 h-9 rounded-full jivlay-partner-solid-pill flex items-center justify-center text-white shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
          </button>
          <h1 className="font-display text-lg font-bold text-white leading-tight whitespace-nowrap truncate">
            Profil Partner
          </h1>
        </div>
      </header>

      <div className="scroll-area flex-1 min-h-0 w-full pt-3 pb-[calc(var(--safe-bottom,0px)+68px)] pl-safe pr-safe bg-[#080a1c]">
        <div className="w-full max-w-3xl mx-auto">
          {/* Role pill — solid readable background, clear below title */}
          <div className="px-4 pb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-3.5 py-1.5 rounded-full jivlay-partner-solid-pill text-xs font-semibold text-white whitespace-nowrap">
              Peran Akun: {mobilityRole}
            </span>
          </div>

          {/* Foto Profil Utama Synced Row */}
          <div className="mx-3 mb-2 px-4 py-3.5 rounded-2xl jivlay-partner-solid-pill flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-12 h-12 rounded-full overflow-hidden shrink-0 flex items-center justify-center border ${
                  mainAvatarUrl
                    ? 'border-emerald-400/50'
                    : 'border-rose-400/70 text-rose-300'
                }`}
              >
                {mainAvatarUrl ? (
                  <img
                    src={mainAvatarUrl}
                    alt="Foto Profil Utama Partner"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white leading-snug">
                  {mainAvatarUrl ? 'Foto Profil Terhubung' : 'Wajib Upload Foto Profil'}
                </p>
                <p className="text-xs text-slate-300 leading-snug">
                  {mainAvatarUrl
                    ? 'Sinkron dengan Profil Utama & Dashboard Customer.'
                    : 'Harus foto muka asli agar bisa Online & terima orderan.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate({ screen: 'profile-edit' })}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap ${
                mainAvatarUrl
                  ? 'bg-[#2a3270] hover:bg-[#343e8a] border border-violet-300/60 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {mainAvatarUrl ? 'Ubah Foto' : 'Upload'}
            </button>
          </div>

          <form onSubmit={handleSave} className="border-b border-white/[0.12]">
            <div className="px-4 pt-4 pb-2 space-y-0.5">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Dokumen Pendaftaran &amp; Kendaraan Partner
              </h2>
              <p className="text-xs text-slate-400">
                Satu tahap sesuai syarat verifikasi JIVLAY. Lengkapi semua kolom lalu tekan Simpan.
              </p>
            </div>

            <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
              {/* 1. NIK KTP + Upload Foto E-KTP */}
              <div className="px-4 py-3.5 space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-200">
                    1. NIK KTP (Wajib)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={ktpNumber}
                    onChange={(e) => setKtpNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                    placeholder="16 digit NIK KTP"
                    className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white placeholder:text-slate-500"
                  />
                </div>
                <DriverDocUploadField
                  label="Upload Foto E-KTP"
                  value={ktpPhotoUrl}
                  onSelectDataUrl={setKtpPhotoUrl}
                />
              </div>

              {/* 2. Nomor SIM + Upload Foto SIM */}
              <div className="px-4 py-3.5 space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-200">
                    2. Nomor SIM (Wajib)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={simNumber}
                    onChange={(e) => setSimNumber(e.target.value.replace(/\s+/g, '').slice(0, 20))}
                    placeholder="Nomor SIM aktif (SIM C / A)"
                    className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white placeholder:text-slate-500"
                  />
                </div>
                <DriverDocUploadField
                  label="Upload Foto SIM"
                  value={simPhotoUrl}
                  onSelectDataUrl={setSimPhotoUrl}
                />
              </div>

              {/* 3. Upload Foto STNK */}
              <div className="px-4 py-3.5">
                <DriverDocUploadField
                  label="3. Upload Foto STNK"
                  value={stnkPhotoUrl}
                  onSelectDataUrl={setStnkPhotoUrl}
                />
              </div>

              {/* 4. Upload Foto Selfie Pegang KTP */}
              <div className="px-4 py-3.5">
                <DriverDocUploadField
                  label="4. Upload Foto Selfie Pegang KTP"
                  helper="Foto selfie biasa sambil memegang KTP (tanpa deteksi wajah AI)."
                  value={selfieKtpPhotoUrl}
                  onSelectDataUrl={setSelfieKtpPhotoUrl}
                />
              </div>

              {/* 5. Upload Foto SKCK */}
              <div className="px-4 py-3.5 space-y-2.5">
                <DriverDocUploadField
                  label="5. Upload Foto SKCK"
                  requiredBadge={skckDeferred ? 'Menyusul (2 Minggu)' : 'Wajib / Menyusul'}
                  value={skckPhotoUrl}
                  onSelectDataUrl={(url) => {
                    setSkckPhotoUrl(url);
                    setSkckDeferred(false);
                  }}
                />
                {!skckPhotoUrl && (
                  <label className="flex items-center gap-2.5 text-xs text-amber-200 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={skckDeferred}
                      onChange={(e) => setSkckDeferred(e.target.checked)}
                      className="w-4 h-4 rounded accent-amber-400"
                    />
                    <span>Menyusul (maks. 2 minggu setelah akun aktif)</span>
                  </label>
                )}
              </div>

              {/* 6. Upload Foto Kendaraan */}
              <div className="px-4 py-3.5">
                <DriverDocUploadField
                  label="6. Upload Foto Kendaraan"
                  helper="Pastikan kendaraan & plat nomor terlihat jelas."
                  value={vehiclePhotoUrl}
                  onSelectDataUrl={setVehiclePhotoUrl}
                />
              </div>

              {/* 7. Rekening Pencairan */}
              <div className="px-4 py-3.5 space-y-3">
                <p className="text-xs font-medium text-slate-200">
                  7. Rekening Pencairan (Wajib)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-400">Nomor Rekening</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={bankAccountNumber}
                      onChange={(e) =>
                        setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 24))
                      }
                      placeholder="Contoh: 1234567890"
                      className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-400">Nama Bank</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Contoh: BCA / BRI / Mandiri"
                      className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-[11px] text-slate-400">
                      Nama Pemilik Rekening
                    </label>
                    <input
                      type="text"
                      value={bankAccountHolder}
                      onChange={(e) => setBankAccountHolder(e.target.value)}
                      placeholder="Sesuai buku tabungan"
                      className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>

              {/* 8. Nomor Darurat */}
              <div className="px-4 py-3.5 space-y-1">
                <label className="block text-xs font-medium text-slate-200">
                  8. Nomor Darurat (Wajib)
                </label>
                <p className="text-[11px] text-slate-400">
                  Hanya nomor HP saja (tanpa foto KTP kontak darurat).
                </p>
                <input
                  type="tel"
                  inputMode="tel"
                  value={emergencyContactPhone}
                  onChange={(e) =>
                    setEmergencyContactPhone(formatIndonesianPhoneInput(e.target.value))
                  }
                  placeholder="+62 81234567890"
                  className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {/* 9. Model / Jenis Kendaraan */}
              <div className="px-4 py-3.5 space-y-1">
                <label className="block text-xs font-medium text-slate-200">
                  9. Model / Jenis Kendaraan
                </label>
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="Contoh: Honda Beat / Toyota Avanza"
                  className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {/* 10. Nomor Polisi */}
              <div className="px-4 py-3.5 space-y-1">
                <label className="block text-xs font-medium text-slate-200">
                  10. Nomor Polisi
                </label>
                <input
                  type="text"
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  placeholder="Contoh: B 1234 XYZ"
                  className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] font-mono-num text-sm text-white uppercase placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="px-4 py-4">
              <button
                type="submit"
                className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-bold text-white"
              >
                Simpan
              </button>
            </div>
          </form>

          <section className="border-b border-white/[0.12] text-xs">
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <ShieldCheck
                className={`w-4 h-4 ${
                  liveEval.isVerified ? 'text-emerald-300' : 'text-rose-300'
                }`}
              />
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Dokumen Verifikasi</h2>
            </div>
            <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
              <div className="px-4 py-3 flex justify-between gap-2 text-slate-300">
                <span>Status Verifikasi</span>
                <span
                  className={`font-semibold text-right ${
                    liveEval.isVerified ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {liveEval.statusLabel}
                </span>
              </div>
              {liveEval.skckPendingDeferred && (
                <div className="px-4 py-2.5 border-l-2 border-l-amber-400 text-xs font-semibold text-amber-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>SKCK Belum Di-upload, batas 2 minggu</span>
                </div>
              )}
              {!liveEval.hasProfilePhoto && (
                <div className="px-4 py-2.5 border-l-2 border-l-rose-400 text-xs font-semibold text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Wajib Upload Foto Profil</span>
                </div>
              )}
              <div className="px-4 py-3 flex justify-between gap-2 text-slate-300">
                <span>NIK KTP (Terproteksi)</span>
                <span className="font-mono-num">{maskIdentityNumber(ktpNumber)}</span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2 text-slate-300">
                <span>Nomor SIM (Terproteksi)</span>
                <span className="font-mono-num">{maskIdentityNumber(simNumber)}</span>
              </div>
              <div className="px-4 py-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span>Ujian Kode Etik Partner</span>
                  <span
                    className={`font-semibold ${
                      liveEval.ethicsExamPassed ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {liveEval.ethicsExamPassed
                      ? `Lulus (${liveEval.ethicsExamScore ?? 8}/10)`
                      : 'Belum Lulus'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowEthicsSection(true);
                    window.setTimeout(() => {
                      ethicsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }, 80);
                  }}
                  className="w-full min-h-[42px] px-4 rounded-full jivlay-partner-solid-pill text-xs font-semibold text-cyan-200 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileCheck2 className="w-4 h-4 shrink-0" />
                  <span>Baca Kode Etik &amp; Ujian</span>
                </button>
              </div>
              {!liveEval.isVerified && liveEval.missingRequiredDocs.length > 0 && (
                <div className="px-4 py-3 border-l-2 border-l-rose-400 space-y-1 text-xs text-rose-100">
                  <p className="font-bold text-rose-200">Belum Lengkap:</p>
                  <p>{liveEval.missingRequiredDocs.join(', ')}</p>
                </div>
              )}
            </div>
          </section>

          {(showEthicsSection ||
            liveEval.isVerified ||
            driverProfile.ethicsExamPassed ||
            driverProfile.codeOfConductAccepted) && (
            <div ref={ethicsSectionRef} className="scroll-mt-24">
              <PartnerCodeOfConductSection />
            </div>
          )}

          <section className="border-b border-white/[0.12]">
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <Bell className="w-4 h-4 text-slate-400" />
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pengaturan Notifikasi Partner</h2>
            </div>
            <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
              {(
                [
                  {
                    key: 'notifyIncomingOrder',
                    label: 'Notifikasi Pesanan Masuk',
                    desc: 'Tampilkan peringatan langsung saat ada order Customer terdekat',
                  },
                  {
                    key: 'notifySoundAlert',
                    label: 'Nada Peringatan Order',
                    desc: 'Bunyikan alarm saat mode ONLINE aktif',
                  },
                  {
                    key: 'notifyStatusUpdate',
                    label: 'Pembaruan Status & Verifikasi',
                    desc: 'Terima kabar pencairan dana & status dokumen',
                  },
                ] as const
              ).map((item) => {
                const checked = driverProfile[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => updateDriverProfileSettings({ [item.key]: !checked })}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white leading-snug">{item.label}</p>
                      <p className="text-xs text-slate-400 leading-snug">{item.desc}</p>
                    </div>
                    <span
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                        checked ? 'bg-violet-600' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                          checked ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="px-3 py-3 space-y-2 border-b border-white/[0.12]">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="w-full px-4 min-h-[48px] rounded-full jivlay-partner-solid-pill text-sm font-medium text-white flex items-center gap-3 text-left"
            >
              <HelpCircle className="w-5 h-5 text-cyan-300 shrink-0" />
              <span>Pusat Bantuan Partner</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full px-4 min-h-[48px] rounded-full jivlay-partner-solid-pill text-sm font-medium text-rose-300 flex items-center gap-3 text-left"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </div>
      </div>

      <ModalSheet open={helpOpen} title="Pusat Bantuan Partner" onClose={() => setHelpOpen(false)}>
        <div className="divide-y divide-white/[0.10] text-xs text-slate-300 leading-relaxed">
          <div className="pb-3 space-y-1">
            <p className="font-semibold text-white flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-cyan-300" />
              <span>Syarat Menerima Pesanan</span>
            </p>
            <p>
              Akun harus memiliki status verifikasi disetujui, peran driver atau customer_driver aktif, dan tombol kerja berada pada posisi ONLINE.
            </p>
          </div>
          <div className="pt-3 space-y-1">
            <p className="font-semibold text-white">Keamanan Perjalanan</p>
            <p>
              Semua perjalanan dilengkapi pelacakan status langsung dari titik jemput hingga tujuan serta konfirmasi pembayaran sebelum pesanan dinyatakan selesai.
            </p>
          </div>
        </div>
      </ModalSheet>

      <DriverBottomBar activeScreen="mobility-driver-profile" />
    </div>
  );
};
