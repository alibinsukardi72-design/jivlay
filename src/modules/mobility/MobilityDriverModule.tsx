import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bike,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Compass,
  Crosshair,
  ExternalLink,
  FileCheck2,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  LocateFixed,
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
  Sparkles,
  Star,
  Upload,
  UserCog,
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
import { ASSET_IMAGES, formatRupiah } from '../../data/demoData';
import { buildGoogleMapsDirectionsUrl } from '../../services/gpsNavigationService';
import {
  RoadRouteResult,
  buildStreetGridFallbackRoute,
  fetchRoadRoute,
  sampleCoordinateOnRoute,
} from '../../services/osrmRouting';
import { maskIdentityNumber } from '../../services/supabaseMobilityStatus';
import { useApp } from '../../state/AppContext';
import {
  AppScreenId,
  DriverOrderRequest,
  DriverServiceType,
} from '../../types/jivlay';
import { DriverIncomingOfferModal } from './DriverIncomingOfferModal';

/* ============================================================================
 * Shared Driver Navigation Chrome (Strictly Isolated from Customer Mobility)
 * ============================================================================ */
const DRIVER_NAV_ITEMS: {
  screen: AppScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { screen: 'mobility-driver', label: 'Dashboard', icon: LayoutDashboard },
  { screen: 'mobility-driver-orders', label: 'Pesanan', icon: ClipboardList },
  { screen: 'mobility-driver-active', label: 'Aktif', icon: Navigation },
  { screen: 'mobility-driver-earnings', label: 'Pendapatan', icon: Wallet },
  { screen: 'mobility-driver-profile', label: 'Profil', icon: UserCog },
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
      showToast('Selesaikan dan setujui verifikasi Driver terlebih dahulu');
      navigate({ screen: 'mobility-driver-register' });
      return;
    }
    navigate({ screen: target });
  };

  return (
    <>
      <DriverIncomingOfferModal />
      <nav
        aria-label="Navigasi Driver Mobility"
        className="fixed bottom-0 left-0 right-0 z-40 pb-safe pl-safe pr-safe bg-[#090c20]/90 backdrop-blur-xl border-t border-white/10"
      >
        <div className="grid grid-cols-5 items-center h-16 w-full px-1">
          {DRIVER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeScreen === item.screen;
            return (
              <button
                key={item.screen}
                type="button"
                onClick={() => handleNav(item.screen)}
                className="relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-95"
              >
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? 'text-pink-400' : 'text-slate-300'
                    }`}
                  />
                  {item.screen === 'mobility-driver-orders' && incomingCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-pink-500 text-[10px] font-bold text-white flex items-center justify-center font-mono-num">
                      {incomingCount}
                    </span>
                  )}
                  {item.screen === 'mobility-driver-active' && activeDriverOrder && (
                    <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-cyan-400" />
                  )}
                </div>
                <span
                  className={`text-[10px] whitespace-nowrap ${
                    isActive ? 'font-bold aurora-text' : 'font-medium text-slate-400'
                  }`}
                >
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

    const driverPin = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;border-radius:9999px;background:${
          isOnline ? 'rgba(34,211,238,0.28)' : 'rgba(148,163,184,0.2)'
        };border:1.5px solid ${isOnline ? '#67e8f9' : '#94a3b8'};"></div>
        <div style="width:16px;height:16px;border-radius:9999px;background:${
          isOnline
            ? 'radial-gradient(circle at 30% 30%,#ffffff,#3b82f6 65%,#06b6d4 100%)'
            : '#64748b'
        };border:2.5px solid #ffffff;box-shadow:0 0 16px ${
        isOnline ? 'rgba(59,130,246,0.95)' : 'rgba(15,23,42,0.5)'
      };"></div>
      </div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    L.marker([driverCoord.lat, driverCoord.lng], { icon: driverPin, zIndexOffset: 900 })
      .addTo(layer)
      .bindTooltip(isOnline ? 'Posisi Driver (ONLINE)' : 'Posisi Driver (OFFLINE)', {
        direction: 'top',
        offset: [0, -14],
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
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-[320] flex flex-col gap-2">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Perbesar peta Driver"
          className="w-11 h-11 rounded-2xl bg-[#0b0e24]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Perkecil peta Driver"
          className="w-11 h-11 rounded-2xl bg-[#0b0e24]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Pusatkan lokasi saya"
          className="w-11 h-11 rounded-2xl bg-[#0b0e24]/90 backdrop-blur-md border border-cyan-400/45 text-cyan-300 flex items-center justify-center shadow-lg active:scale-95"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * A. HALAMAN UTAMA DRIVER (FULLSCREEN MAP-FIRST DASHBOARD + SIMULATOR)
 * ============================================================================ */
export const MobilityDriverHomeScreen: React.FC = () => {
  const {
    driverProfile,
    driverOrders,
    activeDriverOrder,
    driverSimMode,
    setDriverSimMode,
    isNetworkOffline,
    latestDeviceGps,
    probeDeviceGps,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    toggleDriverOnline,
    emergencyBeaconActive,
    setEmergencyBeaconActive,
    rtdbSyncStatus,
    triggerSimulatedIncomingOrder,
    navigate,
    canGoBack,
    goBack,
    resetToRoute,
  } = useApp();

  const [toggling, setToggling] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const isApproved = driverProfile.verificationStatus === 'approved';
  const driverCoord: GeoPoint = latestDeviceGps
    ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
    : { lat: -6.2215, lng: 106.8085 };

  const todayRealEarnings = useMemo(
    () =>
      driverOrders
        .filter((o) => o.status === 'completed' && !o.isSimulation && o.periodBucket === 'today')
        .reduce((sum, o) => sum + o.driverNetIncome, 0),
    [driverOrders]
  );

  const todaySimEarnings = useMemo(
    () =>
      driverOrders
        .filter((o) => o.status === 'completed' && o.isSimulation && o.periodBucket === 'today')
        .reduce((sum, o) => sum + o.driverNetIncome, 0),
    [driverOrders]
  );

  const completedHistory = useMemo(
    () => driverOrders.filter((o) => o.status === 'completed').slice(0, 4),
    [driverOrders]
  );

  const nearbySearching = useMemo(
    () => (isApproved && driverProfile.isOnline ? driverOrders.filter((o) => o.status === 'searching') : []),
    [driverOrders, driverProfile.isOnline, isApproved]
  );

  const handleToggleOnline = async () => {
    setToggling(true);
    await toggleDriverOnline(!driverProfile.isOnline);
    setToggling(false);
  };

  const verificationLabel = {
    unregistered: 'Belum Terdaftar',
    pending: 'Menunggu Verifikasi',
    approved: 'Akun Terverifikasi',
    rejected: 'Verifikasi Ditolak',
  }[driverProfile.verificationStatus];

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Fullscreen Map Canvas */}
      <div className="absolute inset-0 z-0">
        <DriverDashboardOsmMap
          driverCoord={driverCoord}
          isOnline={driverProfile.isOnline && isApproved}
          nearbyOrders={nearbySearching}
          onRecenterRequest={() => {
            void probeDeviceGps();
          }}
        />
      </div>

      {/* Subtle readability gradient at top & bottom over map */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 z-10 bg-gradient-to-b from-[#070a1c]/90 via-[#070a1c]/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 z-10 bg-gradient-to-t from-[#070a1c] via-[#070a1c]/70 to-transparent" />

      {/* Top Floating Header */}
      <header className="absolute top-0 inset-x-0 z-30 pt-safe pl-safe pr-safe">
        <div className="w-full px-3 sm:px-5 pt-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => (canGoBack ? goBack() : resetToRoute({ screen: 'mobility' }))}
                aria-label="Kembali ke halaman sebelumnya"
                className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#0b0e24]/85 backdrop-blur-md border border-white/15 flex items-center justify-center text-white active:scale-95 shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-profile' })}
                className="flex items-center gap-2.5 min-w-0 p-1.5 pr-3 rounded-2xl bg-[#0b0e24]/85 backdrop-blur-md border border-white/15 text-left"
              >
                <Avatar
                  user={{
                    name: driverProfile.fullName,
                    initials: driverProfile.fullName.slice(0, 2).toUpperCase(),
                    avatarUrl: driverProfile.avatarUrl,
                    accentGradient: 'from-cyan-500 via-violet-500 to-pink-500',
                  }}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="font-display text-xs sm:text-sm font-bold text-white truncate">
                    {driverProfile.fullName}
                  </p>
                  <p className="text-[10px] text-cyan-300 truncate">
                    {verificationLabel} · {driverProfile.plateNumber || 'Belum ada pelat'}
                  </p>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  navigate({
                    screen: activeDriverOrder ? 'mobility-driver-active' : 'mobility-driver-orders',
                  })
                }
                aria-label="Navigasi & Pesanan"
                className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#0b0e24]/85 backdrop-blur-md border border-white/15 flex items-center justify-center text-cyan-300 active:scale-95"
              >
                <Compass className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Pusat Notifikasi Driver"
                className="relative min-w-[44px] min-h-[44px] rounded-2xl bg-[#0b0e24]/85 backdrop-blur-md border border-white/15 flex items-center justify-center text-white active:scale-95"
              >
                <Bell className="w-5 h-5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-pink-500 text-[10px] font-bold text-white flex items-center justify-center font-mono-num">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Dual-Mode Switcher + Guard Indicator */}
          <UserModeSwitcherCard compact />

          {/* ONLINE / OFFLINE Bar + Ready Indicator + Simulation Toggle */}
          <div className="rounded-2xl bg-[#0b0e24]/88 backdrop-blur-xl border border-white/15 p-3 space-y-2 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <span
                    className={
                      isApproved && driverProfile.isOnline ? 'text-emerald-300' : 'text-slate-300'
                    }
                  >
                    {isApproved && driverProfile.isOnline
                      ? 'ONLINE · Siap Menerima Pesanan'
                      : 'OFFLINE · Pesanan Baru Dijeda'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span>
                    {latestDeviceGps
                      ? `GPS Aktif (${latestDeviceGps.lat}, ${latestDeviceGps.lng})`
                      : 'Ketuk pusatkan peta untuk GPS perangkat'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      rtdbSyncStatus.isTransmitting
                        ? 'text-cyan-300 font-medium'
                        : 'text-slate-400'
                    }
                  >
                    {rtdbSyncStatus.isTransmitting
                      ? 'RTDB: Lokasi Aktif'
                      : rtdbSyncStatus.blockedReason === 'blocked_offline'
                        ? 'RTDB: Dijeda saat OFFLINE'
                        : rtdbSyncStatus.blockedReason === 'blocked_unverified'
                          ? 'RTDB: Terkunci (Belum Terverifikasi)'
                          : 'RTDB: Siap'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setDriverSimMode(!driverSimMode)}
                  className={`min-h-[40px] px-3 rounded-xl text-[11px] font-bold border transition-colors ${
                    driverSimMode
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-white/[0.05] border-white/15 text-slate-300'
                  }`}
                >
                  {driverSimMode ? 'Simulasi: AKTIF' : 'Simulasi: MATI'}
                </button>

                <button
                  type="button"
                  onClick={handleToggleOnline}
                  disabled={toggling || !isApproved}
                  className={`min-h-[42px] px-4 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    !isApproved
                      ? 'bg-white/[0.06] text-slate-400 border border-white/10'
                      : driverProfile.isOnline
                        ? 'bg-emerald-500/25 border border-emerald-400/55 text-emerald-100'
                        : 'aurora-cta text-white'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>{toggling ? '...' : driverProfile.isOnline ? 'ONLINE' : 'GO ONLINE'}</span>
                </button>
              </div>
            </div>

            {!driverProfile.isOnline && (
              <div className="pt-2 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">
                  Guard OFFLINE: Pengiriman lokasi ke RTDB diblokir kecuali suar darurat aktif.
                </span>
                <button
                  type="button"
                  onClick={() => setEmergencyBeaconActive(!emergencyBeaconActive)}
                  className={`min-h-[32px] px-2.5 rounded-lg font-bold border flex items-center gap-1.5 transition-colors ${
                    emergencyBeaconActive
                      ? 'bg-rose-500/25 border-rose-400/55 text-rose-100'
                      : 'bg-white/[0.05] border-white/15 text-slate-300'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{emergencyBeaconActive ? 'Suar Darurat: AKTIF' : 'Suar Darurat'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Offline Internet Warning */}
          {isNetworkOffline && (
            <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-2 flex items-center gap-2 text-xs text-rose-100">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>Koneksi internet terputus · Data perjalanan tetap tersimpan lokal untuk pemulihan</span>
            </div>
          )}

          {/* Unapproved Notice */}
          {!isApproved && (
            <div className="rounded-2xl bg-pink-500/20 border border-pink-400/40 p-3 flex items-center justify-between gap-3">
              <p className="text-xs text-pink-100">
                Status akun belum disetujui. Lengkapi verifikasi untuk mulai menerima pesanan.
              </p>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-register' })}
                className="min-h-[38px] px-3 rounded-xl aurora-cta text-xs font-bold text-white shrink-0"
              >
                Verifikasi
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Bottom Expandable Glassmorphism Dashboard */}
      <section className="fixed bottom-[calc(4rem+var(--safe-bottom,0px))] inset-x-0 z-30 px-3 sm:px-6 pb-2 pointer-events-none">
        <div className="w-full rounded-3xl bg-[#090d24]/92 backdrop-blur-2xl border border-white/15 shadow-[0_-12px_40px_rgba(0,0,0,0.55)] pointer-events-auto overflow-hidden">
          {/* Handle & Active Callout / Sim Trigger */}
          <div className="px-4 pt-2.5 pb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08]">
            <button
              type="button"
              onClick={() => setSheetExpanded((v) => !v)}
              className="flex items-center gap-2 text-xs font-bold text-white min-h-[36px]"
            >
              <span>Ringkasan Driver Hari Ini</span>
              {sheetExpanded ? (
                <ChevronDown className="w-4 h-4 text-slate-300" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-300" />
              )}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {driverProfile.isOnline && isApproved && !activeDriverOrder && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'mobility-driver-orders' })}
                    className="min-h-[36px] px-3 rounded-xl bg-white/[0.08] border border-white/15 text-[11px] font-bold text-white flex items-center gap-1.5"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-pink-300" />
                    <span>Pesanan Masuk ({nearbySearching.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={triggerSimulatedIncomingOrder}
                    className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-cyan-500/25 via-violet-500/25 to-pink-500/25 border border-cyan-400/45 text-[11px] font-bold text-cyan-200 flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Simulasi Order</span>
                  </button>
                </>
              )}
              {activeDriverOrder && (
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'mobility-driver-active' })}
                  className="min-h-[36px] px-3 rounded-xl aurora-cta text-[11px] font-bold text-white flex items-center gap-1.5"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Lanjutkan Perjalanan</span>
                </button>
              )}
            </div>
          </div>

          {/* Key 3 KPIs always visible */}
          <div className="p-3.5 grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-earnings' })}
              className="p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-left space-y-0.5"
            >
              <p className="text-[10px] text-slate-400">Pendapatan Hari Ini</p>
              <p className="font-mono-num text-sm sm:text-base font-extrabold text-white truncate">
                {formatRupiah(todayRealEarnings)}
              </p>
              {todaySimEarnings > 0 && (
                <p className="font-mono-num text-[10px] text-amber-300 truncate">
                  Simulasi: {formatRupiah(todaySimEarnings)}
                </p>
              )}
            </button>

            <div className="p-2.5 rounded-2xl bg-white/[0.04] space-y-0.5">
              <p className="text-[10px] text-slate-400">Perjalanan Selesai</p>
              <p className="font-mono-num text-sm sm:text-base font-extrabold text-cyan-300">
                {driverProfile.totalTrips}
              </p>
              <p className="text-[10px] text-slate-400 truncate">Trip terverifikasi</p>
            </div>

            <div className="p-2.5 rounded-2xl bg-white/[0.04] space-y-0.5">
              <p className="text-[10px] text-slate-400">Rating Driver</p>
              <p className="font-mono-num text-sm sm:text-base font-extrabold text-amber-300 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-300" />
                <span>{driverProfile.rating.toFixed(2)}</span>
              </p>
              <p className="text-[10px] text-slate-400">{driverProfile.reviewCount} ulasan</p>
            </div>
          </div>

          {/* Expandable Trip History & Quick Links */}
          {sheetExpanded && (
            <div className="px-3.5 pb-3.5 space-y-3 border-t border-white/[0.08] pt-3 max-h-[38dvh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xs font-bold text-white">Riwayat Perjalanan Terbaru</h2>
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'mobility-driver-earnings' })}
                  className="text-[11px] font-semibold text-cyan-300"
                >
                  Lihat Semua
                </button>
              </div>
              <div className="space-y-2">
                {completedHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-white/[0.04] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {item.customerName} · {item.serviceType}
                        {item.isSimulation && (
                          <span className="ml-1.5 text-[10px] text-amber-300 font-bold">
                            SIMULASI
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {item.pickupLabel} → {item.destinationLabel}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                      +{formatRupiah(item.driverNetIncome)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Driver Notification Center Modal */}
      <ModalSheet
        open={notifOpen}
        title="Pusat Notifikasi Driver"
        onClose={() => setNotifOpen(false)}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">
              {unreadNotificationsCount} belum dibaca
            </span>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-xs font-semibold text-cyan-300"
            >
              Tandai Semua Dibaca
            </button>
          </div>
          <div className="space-y-2 max-h-[52dvh] overflow-y-auto">
            {notifications
              .filter((n) => n.category === 'mobility')
              .slice(0, 8)
              .map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    setNotifOpen(false);
                    if (n.targetRoute) navigate(n.targetRoute);
                  }}
                  className={`w-full p-3 rounded-2xl text-left space-y-1 border ${
                    n.isRead
                      ? 'bg-white/[0.03] border-white/[0.07]'
                      : 'bg-violet-500/15 border-violet-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-white">{n.title}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">{n.timestamp}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{n.body}</p>
                </button>
              ))}
          </div>
        </div>
      </ModalSheet>

      <DriverBottomBar activeScreen="mobility-driver" />
    </div>
  );
};

/* ============================================================================
 * B. PENDAFTARAN & VERIFIKASI DRIVER
 * ============================================================================ */
export const MobilityDriverRegisterScreen: React.FC = () => {
  const {
    driverProfile,
    submitDriverVerification,
    reviewDriverVerification,
    resetDriverVerificationForTest,
    canAccessSimulation,
    supabaseBackendStatus,
    showToast,
  } = useApp();

  const [fullName, setFullName] = useState(driverProfile.fullName);
  const [phone, setPhone] = useState(driverProfile.phone);
  const [city, setCity] = useState(driverProfile.city);
  const [avatarUrl, setAvatarUrl] = useState(driverProfile.avatarUrl);
  const [ktpNumber, setKtpNumber] = useState(driverProfile.ktpNumber);
  const [simNumber, setSimNumber] = useState(driverProfile.simNumber);
  const [ktpPhotoUrl, setKtpPhotoUrl] = useState(driverProfile.ktpPhotoUrl);
  const [simPhotoUrl, setSimPhotoUrl] = useState(driverProfile.simPhotoUrl);
  const [vehicleType, setVehicleType] = useState<'motor' | 'mobil'>(driverProfile.vehicleType);
  const [serviceTypes, setServiceTypes] = useState<DriverServiceType[]>(
    driverProfile.serviceTypes && driverProfile.serviceTypes.length > 0
      ? driverProfile.serviceTypes
      : [driverProfile.vehicleType === 'mobil' ? 'mobil' : 'ojek']
  );
  const [vehicleModel, setVehicleModel] = useState(driverProfile.vehicleModel);
  const [plateNumber, setPlateNumber] = useState(driverProfile.plateNumber);
  const [vehiclePhotoUrl, setVehiclePhotoUrl] = useState(driverProfile.vehiclePhotoUrl);
  const [stnkPhotoUrl, setStnkPhotoUrl] = useState(driverProfile.stnkPhotoUrl);
  const [skckPhotoUrl, setSkckPhotoUrl] = useState(driverProfile.skckPhotoUrl);

  const toggleServiceType = (svc: DriverServiceType) => {
    setServiceTypes((prev) => {
      if (prev.includes(svc)) {
        return prev.length > 1 ? prev.filter((item) => item !== svc) : prev;
      }
      return [...prev, svc];
    });
  };

  const handleFilePick = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string | undefined>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setter(URL.createObjectURL(file));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim() || !ktpNumber.trim() || !simNumber.trim() || !plateNumber.trim()) {
      showToast('Lengkapi nama, telepon, nomor KTP, SIM, dan nomor polisi kendaraan');
      return;
    }
    submitDriverVerification({
      fullName: fullName.trim(),
      phone: phone.trim(),
      city: city.trim() || 'Jakarta Selatan',
      avatarUrl,
      ktpNumber: ktpNumber.trim(),
      simNumber: simNumber.trim(),
      ktpPhotoUrl,
      simPhotoUrl,
      vehicleType,
      serviceTypes,
      vehicleModel: vehicleModel.trim() || (vehicleType === 'motor' ? 'Honda PCX 160' : 'Toyota Avanza'),
      plateNumber: plateNumber.trim().toUpperCase(),
      vehiclePhotoUrl,
      stnkPhotoUrl,
      skckPhotoUrl,
    });
  };

  const handleQuickFillSample = () => {
    setPhone('081298765432');
    setKtpNumber('3174091205950003');
    setSimNumber('950512098877');
    setVehicleModel(vehicleType === 'motor' ? 'Honda PCX 160 ABS' : 'Hyundai Ioniq 5');
    setPlateNumber(vehicleType === 'motor' ? 'B 4820 JVL' : 'B 1842 JVL');
    setKtpPhotoUrl(ASSET_IMAGES.driverAvatar);
    setSimPhotoUrl(ASSET_IMAGES.driverAvatar);
    setVehiclePhotoUrl(ASSET_IMAGES.auroraHero);
    setStnkPhotoUrl(ASSET_IMAGES.auroraHero);
    setSkckPhotoUrl(ASSET_IMAGES.auroraHero);
    showToast('Contoh data pendaftaran Driver diisi');
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar title="Pendaftaran & Verifikasi Driver" subtitle="Dokumen Resmi & Kendaraan" />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-5">
          <div className="rounded-2xl crystal-glass p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">Status Verifikasi Saat Ini</span>
              <span
                className={`text-xs font-bold ${
                  driverProfile.verificationStatus === 'approved'
                    ? 'text-emerald-300'
                    : driverProfile.verificationStatus === 'rejected'
                      ? 'text-rose-300'
                      : driverProfile.verificationStatus === 'pending'
                        ? 'text-amber-300'
                        : 'text-slate-300'
                }`}
              >
                {driverProfile.verificationStatus === 'approved'
                  ? 'Disetujui'
                  : driverProfile.verificationStatus === 'pending'
                    ? 'Menunggu Persetujuan'
                    : driverProfile.verificationStatus === 'rejected'
                      ? 'Ditolak'
                      : 'Belum Terdaftar'}
              </span>
            </div>
            {driverProfile.verificationStatus === 'rejected' && driverProfile.rejectionReason && (
              <p className="text-xs text-rose-200">{driverProfile.rejectionReason}</p>
            )}
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Profil Driver disimpan terpisah pada koleksi Firestore{' '}
              <span className="font-mono-num text-cyan-300">drivers/{'{uid}'}</span> dengan dokumen pribadi terisolasi, tanpa menggandakan akun dasar pengguna.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-white">1. Data Pribadi &amp; Identitas</h2>
                <button
                  type="button"
                  onClick={handleQuickFillSample}
                  className="text-xs font-semibold text-cyan-300 hover:text-white"
                >
                  Isi Contoh Data Uji
                </button>
              </div>

              <div className="flex items-center gap-3">
                <Avatar
                  user={{
                    name: fullName || 'Driver',
                    initials: (fullName || 'DR').slice(0, 2).toUpperCase(),
                    avatarUrl,
                    accentGradient: 'from-pink-500 to-violet-500',
                  }}
                  size="lg"
                />
                <label className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-cyan-300" />
                  <span>Unggah Foto Profil</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFilePick(e, setAvatarUrl)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-slate-300">Nama Lengkap Sesuai KTP</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-slate-300">Nomor Telepon Aktif</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-slate-300">Kota Domisili</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-slate-300">NIK KTP (Terproteksi Firebase Rules)</label>
                  <input
                    type="text"
                    value={ktpNumber}
                    onChange={(e) => setKtpNumber(e.target.value)}
                    placeholder="16 digit NIK"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="block text-xs text-slate-300">Nomor SIM Aktif (SIM C / SIM A)</label>
                  <input
                    type="text"
                    value={simNumber}
                    onChange={(e) => setSimNumber(e.target.value)}
                    placeholder="Nomor SIM resmi"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
              <h2 className="font-display text-sm font-semibold text-white">2. Data Kendaraan</h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVehicleType('motor')}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border ${
                    vehicleType === 'motor'
                      ? 'border-violet-400 bg-violet-500/20 text-white'
                      : 'border-white/10 bg-white/[0.04] text-slate-300'
                  }`}
                >
                  <Bike className="w-4 h-4" />
                  <span>Motor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVehicleType('mobil')}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border ${
                    vehicleType === 'mobil'
                      ? 'border-violet-400 bg-violet-500/20 text-white'
                      : 'border-white/10 bg-white/[0.04] text-slate-300'
                  }`}
                >
                  <Car className="w-4 h-4" />
                  <span>Mobil</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-slate-300">Jenis Layanan Driver</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'ojek', label: 'Ojek Motor' },
                      { id: 'mobil', label: 'Mobil' },
                      { id: 'courier', label: 'JIVLAY Courier' },
                      { id: 'food', label: 'JIVLAY Food' },
                    ] as const
                  ).map((svc) => {
                    const selected = serviceTypes.includes(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => toggleServiceType(svc.id)}
                        className={`min-h-[40px] px-2.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                          selected
                            ? 'border-cyan-400 bg-cyan-500/20 text-white'
                            : 'border-white/10 bg-white/[0.04] text-slate-300'
                        }`}
                      >
                        {svc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs text-slate-300">Merek &amp; Model Kendaraan</label>
                  <input
                    type="text"
                    value={vehicleModel}
                    onChange={(e) => setVehicleModel(e.target.value)}
                    placeholder="Contoh: Honda PCX 160"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs text-slate-300">Nomor Polisi (Pelat)</label>
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="Contoh: B 3910 JVL"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white uppercase"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl crystal-glass p-4 space-y-3">
              <h2 className="font-display text-sm font-semibold text-white">3. Dokumen Pendukung &amp; Foto Kendaraan</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Foto KTP', val: ktpPhotoUrl, set: setKtpPhotoUrl },
                  { label: 'Foto SIM', val: simPhotoUrl, set: setSimPhotoUrl },
                  { label: 'Foto Kendaraan', val: vehiclePhotoUrl, set: setVehiclePhotoUrl },
                  { label: 'STNK & SKCK', val: stnkPhotoUrl ?? skckPhotoUrl, set: setStnkPhotoUrl },
                ].map((doc) => (
                  <label
                    key={doc.label}
                    className="min-h-[82px] p-2.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-violet-400/50 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
                  >
                    {doc.val ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Upload className="w-5 h-5 text-slate-400" />
                    )}
                    <span className="text-[11px] font-medium text-white">{doc.label}</span>
                    <span className="text-[10px] text-slate-400">
                      {doc.val ? 'Terunggah' : 'Pilih file'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFilePick(e, doc.set)}
                      className="hidden"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl aurora-cta text-sm font-semibold text-white"
            >
              {driverProfile.verificationStatus === 'unregistered'
                ? 'Kirim Pendaftaran Verifikasi Driver'
                : 'Perbarui & Ajukan Ulang Verifikasi'}
            </button>
          </form>

          {(canAccessSimulation || !supabaseBackendStatus.configured) && (
            <div className="rounded-2xl border border-violet-400/30 bg-violet-500/[0.08] p-4 space-y-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-white">
                  Uji Status Verifikasi &amp; Guard Keamanan (Lingkungan Uji Lokal)
                </p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Uji pemblokiran Mode Driver saat status belum terdaftar, menunggu, atau ditolak sebelum disetujui admin.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => reviewDriverVerification('approved')}
                  className="min-h-[42px] rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-xs font-semibold text-emerald-100 flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Setujui Driver</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    reviewDriverVerification(
                      'rejected',
                      'Simulasi Penolakan: Nomor polisi pada foto kendaraan kurang terbaca.'
                    )
                  }
                  className="min-h-[42px] rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs font-semibold text-rose-100 flex items-center justify-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Tolak (Uji)</span>
                </button>
                <button
                  type="button"
                  onClick={() => resetDriverVerificationForTest('pending')}
                  className="min-h-[40px] rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs font-semibold text-amber-100"
                >
                  Uji Status Pending
                </button>
                <button
                  type="button"
                  onClick={() => resetDriverVerificationForTest('unregistered')}
                  className="min-h-[40px] rounded-xl bg-white/[0.07] border border-white/15 text-xs font-semibold text-slate-200"
                >
                  Reset Belum Daftar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <DriverBottomBar activeScreen="mobility-driver-register" />
    </div>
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
    triggerSimulatedIncomingOrder,
    acceptDriverOrder,
    declineDriverOrder,
    navigate,
  } = useApp();

  const isApproved = driverProfile.verificationStatus === 'approved';
  const searchingOrders = driverOrders.filter((o) => o.status === 'searching');

  const handleAccept = (orderId: string) => {
    const ok = acceptDriverOrder(orderId);
    if (ok) {
      navigate({ screen: 'mobility-driver-active' });
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Pesanan Masuk"
        subtitle={
          driverProfile.isOnline
            ? `ONLINE · ${searchingOrders.length} permintaan aktif`
            : 'Status OFFLINE'
        }
        rightSlot={
          isApproved && driverProfile.isOnline && !activeDriverOrder ? (
            <button
              type="button"
              onClick={triggerSimulatedIncomingOrder}
              className="min-h-[36px] px-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-[11px] font-bold text-cyan-200 flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Simulasi</span>
            </button>
          ) : undefined
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-4">
          {!isApproved ? (
            <div className="rounded-2xl crystal-glass p-6 text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-amber-300 mx-auto" />
              <h2 className="font-display text-base font-bold text-white">
                Verifikasi Driver Diperlukan
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Driver yang belum disetujui tidak diizinkan melihat atau menerima permintaan perjalanan Customer.
              </p>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-register' })}
                className="min-h-[44px] px-5 rounded-xl aurora-cta text-xs font-semibold text-white"
              >
                Buka Pendaftaran Driver
              </button>
            </div>
          ) : !driverProfile.isOnline ? (
            <div className="rounded-2xl crystal-glass p-6 text-center space-y-3">
              <Power className="w-8 h-8 text-cyan-300 mx-auto" />
              <h2 className="font-display text-base font-bold text-white">
                Anda Sedang OFFLINE
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Aktifkan status ONLINE untuk mulai menerima permintaan perjalanan dari Customer atau menguji simulasi order.
              </p>
              <button
                type="button"
                onClick={() => toggleDriverOnline(true)}
                className="min-h-[44px] px-5 rounded-xl aurora-cta text-xs font-semibold text-white"
              >
                Aktifkan Status ONLINE
              </button>
            </div>
          ) : activeDriverOrder ? (
            <div className="rounded-2xl crystal-glass aurora-border-glow p-5 text-center space-y-3">
              <p className="text-sm font-bold text-white">
                Anda masih memiliki perjalanan aktif dengan {activeDriverOrder.customerName}
              </p>
              <p className="text-xs text-slate-300">
                Satu Driver hanya dapat menangani satu perjalanan aktif dalam satu waktu.
              </p>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-active' })}
                className="min-h-[44px] px-5 rounded-xl aurora-cta text-xs font-semibold text-white"
              >
                Buka Perjalanan Aktif
              </button>
            </div>
          ) : searchingOrders.length === 0 ? (
            <div className="rounded-2xl crystal-glass p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-white">Belum ada permintaan pesanan baru</p>
              <p className="text-xs text-slate-400">
                Tekan tombol di bawah untuk memicu simulasi pesanan masuk kapan saja.
              </p>
              <button
                type="button"
                onClick={triggerSimulatedIncomingOrder}
                className="min-h-[44px] px-5 rounded-xl aurora-cta text-xs font-bold text-white inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Picu Simulasi Pesanan Masuk</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {searchingOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl crystal-glass aurora-border-glow p-4 space-y-3.5"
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
                        <p className="text-xs font-semibold text-cyan-300 truncate">
                          {order.serviceType} · {order.paymentMethod}
                          {order.isSimulation ? ' · SIMULASI' : ''}
                        </p>
                        <h3 className="font-display text-base font-bold text-white mt-0.5 truncate">
                          {order.customerName}
                        </h3>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-num text-base font-bold text-violet-300">
                        {formatRupiah(order.driverNetIncome)}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono-num">
                        Tarif {formatRupiah(order.grossFare)}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.04] space-y-2 text-xs">
                    <div className="flex items-start gap-2">
                      <Navigation className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-400">Jemput: </span>
                        <span className="text-white font-medium">{order.pickupLabel}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-pink-300 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="text-slate-400">Tujuan: </span>
                        <span className="text-white font-medium">{order.destinationLabel}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-white/[0.06] text-[11px] text-slate-300 font-mono-num">
                      <span>Ke Jemput: {order.distanceToCustomerKm} km</span>
                      <span>Jarak Trip: {order.distanceKm} km · {order.etaMinutes} mnt</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => declineDriverOrder(order.id)}
                      className="min-h-[44px] rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-white/10 text-xs font-semibold text-slate-200"
                    >
                      TOLAK PESANAN
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAccept(order.id)}
                      className="min-h-[44px] rounded-xl aurora-cta text-xs font-bold text-white"
                    >
                      TERIMA PESANAN
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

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
      .bindTooltip('Driver (Anda)', { direction: 'top', offset: [0, -14] });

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
      <div className="absolute right-3 top-1/2 -translate-y-1/2 z-[450] flex flex-col gap-2">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Perbesar peta"
          className="w-11 h-11 rounded-2xl bg-[#0b0e24]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Perkecil peta"
          className="w-11 h-11 rounded-2xl bg-[#0b0e24]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.panTo([driverCoord.lat, driverCoord.lng], { animate: true })}
          aria-label="Pusatkan lokasi saya"
          className="w-11 h-11 rounded-2xl bg-[#0b0e24]/90 backdrop-blur-md border border-cyan-400/45 text-cyan-300 flex items-center justify-center shadow-lg active:scale-95"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * D & E. HALAMAN PERJALANAN AKTIF + NAVIGASI JALAN + PIN + PEMBAYARAN
 * ============================================================================ */
export const MobilityDriverActiveScreen: React.FC = () => {
  const {
    activeDriverOrder,
    driverSimMode,
    isNetworkOffline,
    latestDeviceGps,
    probeDeviceGps,
    startNavigationToPickup,
    markArrivedAtPickup,
    verifyCustomerTripPin,
    startTripToDestination,
    markArrivedAtDestination,
    confirmDriverPayment,
    completeDriverTrip,
    cancelDriverOrder,
    reportDriverIncident,
    advanceDriverOrderStage,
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
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [navProgress, setNavProgress] = useState<number>(0);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [approachingAlertShown, setApproachingAlertShown] = useState(false);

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
    setPinInput('');
    setPinError(null);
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
        const step = activeDriverOrder.isSimulation || driverSimMode ? 0.14 : 0.08;
        const next = Math.min(1, Number((prev + step).toFixed(2)));
        return next;
      });
    }, 950);

    return () => window.clearInterval(timer);
  }, [activeDriverOrder?.id, activeDriverOrder?.tripStage, activeDriverOrder?.isSimulation, driverSimMode]);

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
    if (latestDeviceGps && !activeDriverOrder.isSimulation) {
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
      <div className="relative w-full h-full overflow-hidden">
        <TopBar
          title="Perjalanan Aktif"
          subtitle="Navigasi & Status"
        />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 flex items-center justify-center p-6">
          <div className="max-w-sm rounded-3xl crystal-glass p-6 text-center space-y-3">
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
              className="w-full min-h-[44px] rounded-xl aurora-cta text-xs font-semibold text-white"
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

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = verifyCustomerTripPin(activeDriverOrder.id, pinInput);
    if (!ok) {
      setPinError(`PIN tidak cocok. Minta 4 digit PIN dari ${activeDriverOrder.customerName}.`);
    } else {
      setPinError(null);
    }
  };

  const handleContinueSimulation = () => {
    if (stage === 'GOING_TO_PICKUP' && navProgress < 1) {
      setNavProgress(1);
      markArrivedAtPickup(activeDriverOrder.id);
      return;
    }
    if (stage === 'ON_TRIP' && navProgress < 1) {
      setNavProgress(1);
      markArrivedAtDestination(activeDriverOrder.id);
      return;
    }
    advanceDriverOrderStage(activeDriverOrder.id);
  };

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

      {/* Floating Top Turn-by-Turn & Status HUD */}
      <header className="absolute top-0 inset-x-0 z-30 pt-safe pl-safe pr-safe">
        <div className="w-full px-3 sm:px-5 pt-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => (canGoBack ? goBack() : resetToRoute({ screen: 'mobility-driver' }))}
              aria-label="Kembali ke halaman sebelumnya"
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#0b0e24]/88 backdrop-blur-md border border-white/15 flex items-center justify-center text-white shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl bg-[#0b0e24]/88 backdrop-blur-md border border-white/15">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                <span className="text-cyan-300 truncate">
                  {stage}
                  {activeDriverOrder.isSimulation ? ' · SIMULASI' : ''}
                </span>
                <span className="font-mono-num text-white shrink-0">
                  {remainingDistKm} km · {remainingEtaMin} mnt
                </span>
              </div>
              <p className="text-xs font-semibold text-white truncate mt-0.5">
                {currentInstruction?.instruction ?? 'Ikuti rute pada peta'}
              </p>
              <p className="text-[10px] text-slate-400 truncate">
                Jalan: {currentInstruction?.streetName ?? activeDriverOrder.pickupLabel} ·{' '}
                {activeRoute.source === 'OSRM_ROAD' ? 'Rute Jalan OSM' : 'Koridor Jalan Lokal'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefreshGps}
              disabled={gpsPending}
              aria-label="Pusatkan GPS Saya"
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#0b0e24]/88 backdrop-blur-md border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0"
            >
              <Crosshair className={`w-5 h-5 ${gpsPending ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {isNetworkOffline && (
            <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-1.5 flex items-center gap-2 text-[11px] text-rose-100">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Koneksi terputus · Mode rute cadangan aktif &amp; status tersimpan lokal</span>
            </div>
          )}

          {stage === 'GOING_TO_PICKUP' && navProgress >= 0.72 && (
            <div className="rounded-xl bg-cyan-500/20 border border-cyan-300/45 px-3 py-2 text-xs font-bold text-cyan-100 text-center">
              {navProgress >= 1
                ? 'ANDA TELAH TIBA DI LOKASI PENJEMPUTAN'
                : 'Anda mendekati titik penjemputan Customer'}
            </div>
          )}

          {stage === 'ARRIVED_AT_PICKUP' && (
            <div className="rounded-xl bg-emerald-500/20 border border-emerald-300/45 px-3 py-2 text-xs font-bold text-emerald-100 text-center">
              ANDA TELAH TIBA DI LOKASI PENJEMPUTAN
            </div>
          )}

          {(stage === 'ARRIVED_AT_DESTINATION' ||
            stage === 'PAYMENT_PENDING' ||
            stage === 'PAYMENT_CONFIRMED') && (
            <div className="rounded-xl bg-pink-500/20 border border-pink-300/45 px-3 py-2 text-xs font-bold text-pink-100 text-center">
              ANDA TELAH SAMPAI DI TUJUAN
            </div>
          )}
        </div>
      </header>

      {/* Bottom Interactive Operational Sheet */}
      <section className="fixed bottom-[calc(4rem+var(--safe-bottom,0px))] inset-x-0 z-30 px-3 sm:px-6 pb-2 pointer-events-none">
        <div className="w-full space-y-2 pointer-events-auto">
          {/* Quick LANJUTKAN SIMULASI Bar */}
          {(activeDriverOrder.isSimulation || driverSimMode) && (
            <div className="rounded-2xl bg-[#101435]/95 backdrop-blur-xl border border-amber-400/45 px-3.5 py-2 flex items-center justify-between gap-2 shadow-lg">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>MODE SIMULASI DRIVER</span>
                </p>
                <p className="text-[10px] text-slate-300 truncate">
                  PIN: {activeDriverOrder.tripPin} · Tahap: {stage}
                </p>
              </div>
              <button
                type="button"
                onClick={handleContinueSimulation}
                className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-pink-500 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0 active:scale-95"
              >
                LANJUTKAN SIMULASI
              </button>
            </div>
          )}

          <div className="rounded-3xl bg-[#090d24]/94 backdrop-blur-2xl border border-white/15 p-4 space-y-3.5 shadow-2xl max-h-[50dvh] overflow-y-auto">
            {/* Stage Progress Bar */}
            <div className="flex items-center justify-between gap-2">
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
                  <p className="font-display text-sm font-bold text-white truncate">
                    {activeDriverOrder.customerName}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {activeDriverOrder.serviceType} · {activeDriverOrder.paymentMethod}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(true)}
                  className="min-h-[36px] px-2.5 rounded-xl bg-white/[0.07] text-[11px] font-semibold text-cyan-200"
                >
                  Detail
                </button>
                {stage !== 'TRIP_COMPLETED' && (
                  <button
                    type="button"
                    onClick={() => setCancelModalOpen(true)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-[11px] font-semibold text-rose-200"
                  >
                    Batalkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openDriverCustomerChat(activeDriverOrder)}
                  aria-label="Chat Customer"
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-white/[0.07] flex items-center justify-center text-cyan-300"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCallModalOpen(true)}
                  aria-label="Telepon Customer"
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-white/[0.07] flex items-center justify-center text-pink-300"
                >
                  <Phone className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* STAGE 3: ORDER_ACCEPTED -> Ready to Navigate to Pickup */}
            {stage === 'ORDER_ACCEPTED' && (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-white/[0.04] text-xs space-y-1.5">
                  <p className="text-slate-300">
                    <strong className="text-cyan-300">Titik Jemput:</strong>{' '}
                    {activeDriverOrder.pickupLabel}
                  </p>
                  <p className="text-slate-300">
                    <strong className="text-pink-300">Tujuan:</strong>{' '}
                    {activeDriverOrder.destinationLabel}
                  </p>
                  <div className="flex justify-between pt-1 border-t border-white/[0.06] font-mono-num text-[11px] text-slate-300">
                    <span>Jarak ke Customer: {remainingDistKm} km</span>
                    <span>Estimasi Tiba: {remainingEtaMin} mnt</span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startNavigationToPickup(activeDriverOrder.id)}
                    className="w-full min-h-[48px] rounded-2xl aurora-cta text-sm font-extrabold text-white flex items-center justify-center gap-2"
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
                    className="w-full min-h-[48px] rounded-2xl bg-white/[0.08] border border-cyan-400/40 text-xs font-bold text-cyan-200 flex items-center justify-center gap-2"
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
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-[width] duration-500"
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
                    className="w-full min-h-[48px] rounded-2xl bg-white/[0.08] border border-cyan-400/40 text-xs font-bold text-cyan-200 flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Navigasi ke Penjemputan</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => markArrivedAtPickup(activeDriverOrder.id)}
                    className="w-full min-h-[48px] rounded-2xl aurora-cta text-sm font-extrabold text-white"
                  >
                    SAYA SUDAH TIBA
                  </button>
                </div>
              </div>
            )}

            {/* STAGE 5: ARRIVED_AT_PICKUP (4-Digit PIN Verification) */}
            {stage === 'ARRIVED_AT_PICKUP' && (
              <form onSubmit={handleVerifyPin} className="space-y-3">
                <div className="p-3 rounded-2xl bg-white/[0.04] text-xs space-y-1">
                  <p className="text-slate-300">
                    Titik Jemput: <strong className="text-white">{activeDriverOrder.pickupLabel}</strong>
                  </p>
                  <p className="text-[11px] text-cyan-300">
                    Masukkan 4 digit PIN perjalanan dari {activeDriverOrder.customerName} sebelum berangkat.
                    {activeDriverOrder.isSimulation && (
                      <span className="ml-1 font-mono-num font-bold text-amber-300">
                        (PIN Simulasi: {activeDriverOrder.tripPin})
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <KeyRound className="w-4 h-4 text-cyan-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                        setPinError(null);
                      }}
                      placeholder="PIN 4 digit"
                      className="w-full min-h-[48px] pl-10 pr-3 rounded-2xl bg-white/[0.06] border border-white/15 font-mono-num text-base font-bold tracking-[0.35em] text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[48px] px-4 rounded-2xl aurora-cta text-xs font-extrabold text-white shrink-0"
                  >
                    Konfirmasi Customer Naik
                  </button>
                </div>
                {pinError && <p className="text-xs text-rose-300">{pinError}</p>}
              </form>
            )}

            {/* STAGE 6 & 7: PASSENGER_PICKED_UP / ON_TRIP */}
            {(stage === 'PASSENGER_PICKED_UP' || stage === 'ON_TRIP') && (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-200">PENUMPANG SUDAH DIJEMPUT</span>
                  <span className="font-mono-num text-white">
                    Sisa {remainingDistKm} km · {remainingEtaMin} mnt
                  </span>
                </div>

                {stage === 'ON_TRIP' && (
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-violet-400 via-pink-500 to-cyan-400 transition-[width] duration-500"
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
                    className="min-h-[44px] rounded-2xl bg-white/[0.08] border border-pink-400/40 text-xs font-bold text-pink-200 flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Navigasi ke Tujuan (Maps)</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setIncidentModalOpen(true)}
                    className="min-h-[44px] rounded-2xl bg-white/[0.07] text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    <span>Laporkan Masalah</span>
                  </button>

                  {stage === 'PASSENGER_PICKED_UP' ? (
                    <button
                      type="button"
                      onClick={() => startTripToDestination(activeDriverOrder.id)}
                      className="min-h-[44px] rounded-2xl aurora-cta text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
                    >
                      <Navigation className="w-4 h-4" />
                      <span>Mulai Antar Tujuan</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => markArrivedAtDestination(activeDriverOrder.id)}
                      className="min-h-[44px] rounded-2xl aurora-cta text-xs font-extrabold text-white"
                    >
                      Selesaikan Perjalanan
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
                <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Tujuan</span>
                    <span className="font-semibold text-white text-right">
                      {activeDriverOrder.destinationLabel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Jarak &amp; Durasi</span>
                    <span className="font-mono-num text-white">
                      {activeDriverOrder.distanceKm} km · {activeDriverOrder.durationMinutes} mnt
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Tarif Perjalanan</span>
                    <span className="font-mono-num text-base font-extrabold aurora-text">
                      {formatRupiah(activeDriverOrder.grossFare)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-white/[0.08]">
                    <span className="text-slate-400">Metode Pembayaran</span>
                    <span className="font-bold text-cyan-300">
                      {activeDriverOrder.paymentMethod}
                    </span>
                  </div>
                </div>

                {activeDriverOrder.paymentStatus !== 'PAID' ? (
                  <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 space-y-2.5">
                    <p className="text-xs text-amber-100 leading-relaxed">
                      {activeDriverOrder.paymentMethod === 'Tunai'
                        ? `Tagih pembayaran tunai sebesar ${formatRupiah(
                            activeDriverOrder.grossFare
                          )} dari Customer sebelum menyelesaikan perjalanan.`
                        : `Pembayaran digital (${activeDriverOrder.paymentMethod}) sedang menunggu konfirmasi sistem.`}
                    </p>
                    <button
                      type="button"
                      onClick={() => confirmDriverPayment(activeDriverOrder.id)}
                      className="w-full min-h-[44px] rounded-xl bg-emerald-500/30 border border-emerald-400/50 text-xs font-extrabold text-emerald-100"
                    >
                      {activeDriverOrder.paymentMethod === 'Tunai'
                        ? `Konfirmasi Terima Tunai ${formatRupiah(activeDriverOrder.grossFare)}`
                        : 'Konfirmasi Pembayaran Digital Lunas'}
                    </button>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-bold text-emerald-200 text-center">
                    PAYMENT_CONFIRMED · Pembayaran Terkonfirmasi Lunas
                  </div>
                )}

                <button
                  type="button"
                  disabled={activeDriverOrder.paymentStatus !== 'PAID'}
                  onClick={() => completeDriverTrip(activeDriverOrder.id)}
                  className={`w-full min-h-[48px] rounded-2xl text-sm font-extrabold transition-all ${
                    activeDriverOrder.paymentStatus === 'PAID'
                      ? 'aurora-cta text-white'
                      : 'bg-white/[0.07] text-slate-400 border border-white/10 cursor-not-allowed'
                  }`}
                >
                  SELESAIKAN PERJALANAN
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Order Detail Modal */}
      <ModalSheet
        open={detailModalOpen}
        title="Detail Pesanan Aktif"
        onClose={() => setDetailModalOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-white/[0.04] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">ID Pesanan</span>
              <span className="font-mono-num text-white">{activeDriverOrder.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Customer</span>
              <span className="font-semibold text-white">{activeDriverOrder.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Layanan</span>
              <span className="text-cyan-300 font-semibold">{activeDriverOrder.serviceType}</span>
            </div>
            {Number(activeDriverOrder.surgePercent) > 0 && Number(activeDriverOrder.surgeBonus) > 0 && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-100">
                Order Jam Sibuk +{activeDriverOrder.surgePercent}% - Bonus{' '}
                {formatRupiah(Number(activeDriverOrder.surgeBonus))}
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-400">Tarif Kotor</span>
              <span className="font-mono-num text-white">{formatRupiah(activeDriverOrder.grossFare)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">
                Komisi JIVLAY ({Math.round(activeDriverOrder.platformFeeRate * 100)}%)
              </span>
              <span className="font-mono-num text-rose-300">
                -{formatRupiah(activeDriverOrder.platformFee)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Pendapatan Bersih Driver</span>
              <span className="font-mono-num font-bold text-emerald-300">
                {formatRupiah(activeDriverOrder.driverNetIncome)}
              </span>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-white/[0.04] space-y-1">
            <p className="text-slate-400">Penjemputan</p>
            <p className="text-white font-medium">{activeDriverOrder.pickupLabel}</p>
            <p className="text-slate-400 pt-1">Tujuan</p>
            <p className="text-white font-medium">{activeDriverOrder.destinationLabel}</p>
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
          <div className="flex flex-wrap gap-2">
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
                className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs text-slate-200"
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
            className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white resize-none"
          />
          <button
            type="button"
            onClick={() => {
              if (!incidentText.trim()) return;
              reportDriverIncident(activeDriverOrder.id, incidentText);
              setIncidentModalOpen(false);
              setIncidentText('');
            }}
            className="w-full min-h-[44px] rounded-xl aurora-cta text-xs font-bold text-white flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Kirim Laporan Masalah</span>
          </button>
        </div>
      </ModalSheet>

      {/* Call Modal */}
      <ModalSheet
        open={callModalOpen}
        title="Panggilan Suara ke Customer"
        onClose={() => setCallModalOpen(false)}
      >
        <div className="space-y-4 text-center py-2">
          <div className="w-16 h-16 rounded-full aurora-cta flex items-center justify-center mx-auto">
            <Phone className="w-7 h-7 text-white" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-base font-bold text-white">
              {activeDriverOrder.customerName}
            </p>
            <p className="font-mono-num text-xs text-cyan-300">
              {activeDriverOrder.customerPhone}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed pt-1">
              Menghubungkan panggilan melalui aplikasi telepon perangkat.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setCallModalOpen(false)}
              className="min-h-[44px] rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs font-semibold text-rose-100 flex items-center justify-center gap-1.5"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Tutup</span>
            </button>
            <a
              href={`tel:${activeDriverOrder.customerPhone}`}
              onClick={() => setCallModalOpen(false)}
              className="min-h-[44px] rounded-xl aurora-cta text-xs font-semibold text-white flex items-center justify-center gap-1.5"
            >
              <Phone className="w-4 h-4" />
              <span>Hubungi Sekarang</span>
            </a>
          </div>
        </div>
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
          <div className="flex flex-wrap gap-2">
            {[
              'Customer tidak merespons di titik jemput',
              'Kendaraan mengalami gangguan teknis',
              'Permintaan pembatalan dari Customer',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCancelReason(preset)}
                className={`px-3 py-2 rounded-xl text-xs transition-colors ${
                  cancelReason === preset
                    ? 'bg-rose-500/25 border border-rose-400/50 text-white'
                    : 'bg-white/[0.06] text-slate-200'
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
            className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white resize-none"
          />
          <button
            type="button"
            onClick={() => {
              if (cancelDriverOrder(activeDriverOrder.id, cancelReason)) {
                setCancelModalOpen(false);
              }
            }}
            className="w-full min-h-[44px] rounded-xl bg-rose-500/30 border border-rose-400/50 text-xs font-bold text-rose-100 flex items-center justify-center gap-2"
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
 * F. PENDAPATAN & RIWAYAT PERJALANAN DRIVER (SEPARATE REAL VS SIMULATION)
 * ============================================================================ */
export const MobilityDriverEarningsScreen: React.FC = () => {
  const {
    driverProfile,
    driverOrders,
    driverPayouts,
    requestDriverPayout,
    supabaseBackendStatus,
    navigate,
  } = useApp();

  const [ledgerType, setLedgerType] = useState<'real' | 'simulation'>('real');
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState('100000');
  const [bankLabel, setBankLabel] = useState('BCA •••• 8821');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<DriverOrderRequest | null>(null);

  const completedOrders = useMemo(
    () =>
      driverOrders.filter(
        (o) =>
          o.status === 'completed' &&
          (ledgerType === 'simulation' ? o.isSimulation : !o.isSimulation)
      ),
    [driverOrders, ledgerType]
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

  const handlePayoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(payoutAmount.replace(/\D/g, ''));
    if (requestDriverPayout(num, bankLabel)) {
      setPayoutModalOpen(false);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Riwayat & Pendapatan Driver"
        subtitle="Komisi, Saldo & Arsip Transaksi"
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-5">
          {/* Balance Card */}
          <section className="rounded-3xl crystal-glass aurora-border-glow p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-slate-300">
                {ledgerType === 'real' ? 'Saldo Asli Driver Tersedia' : 'Saldo Uji Simulasi (Non-Tunai)'}
              </p>
              <p className="font-mono-num text-2xl sm:text-3xl font-bold aurora-text">
                {formatRupiah(
                  ledgerType === 'real'
                    ? driverProfile.availableBalance
                    : driverProfile.simulationBalance
                )}
              </p>
              <p className="text-[11px] text-slate-400">
                {ledgerType === 'simulation'
                  ? 'Data simulasi terisolasi dan tidak pernah masuk ke saldo keuangan asli'
                  : supabaseBackendStatus.configured
                    ? 'Siap dicairkan ke rekening terdaftar'
                    : 'Payment gateway belum dikonfigurasi · pencairan tercatat lokal'}
              </p>
            </div>
            {ledgerType === 'real' && (
              <button
                type="button"
                onClick={() => setPayoutModalOpen(true)}
                className="min-h-[44px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white shrink-0"
              >
                Cairkan Saldo
              </button>
            )}
          </section>

          {/* Real vs Simulation Ledger Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl crystal-glass">
            <button
              type="button"
              onClick={() => setLedgerType('real')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                ledgerType === 'real' ? 'bg-white/15 text-white' : 'text-slate-400'
              }`}
            >
              Transaksi Asli
            </button>
            <button
              type="button"
              onClick={() => setLedgerType('simulation')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                ledgerType === 'simulation' ? 'bg-amber-500/25 text-amber-200' : 'text-slate-400'
              }`}
            >
              Riwayat Simulasi
            </button>
          </div>

          {/* Period Tabs: Harian / Mingguan / Bulanan */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl crystal-glass">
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
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  period === tab.id ? 'bg-white/15 text-white' : 'text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Dynamic Tariff & Commission Breakdown */}
          <section className="rounded-2xl crystal-glass p-4 space-y-2.5 text-xs">
            <h2 className="font-display text-sm font-semibold text-white">
              Rincian Tarif &amp; Komisi ({periodOrders.length} perjalanan)
            </h2>
            <div className="flex justify-between text-slate-300">
              <span>Total Tarif Kotor</span>
              <span className="font-mono-num font-semibold text-white">{formatRupiah(totalGross)}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>
                Komisi JIVLAY ({totalGross > 0 ? Math.round((totalFee / totalGross) * 100) : 5}%)
              </span>
              <span className="font-mono-num font-semibold text-rose-300">-{formatRupiah(totalFee)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/[0.08]">
              <span>Total Pendapatan Bersih</span>
              <span className="font-mono-num text-emerald-300">{formatRupiah(totalNet)}</span>
            </div>
          </section>

          {/* Completed Orders History */}
          <section className="space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Riwayat Pesanan Selesai</h2>
            {periodOrders.length === 0 ? (
              <div className="rounded-2xl crystal-glass p-6 text-center text-xs text-slate-400">
                Belum ada riwayat perjalanan pada kategori &amp; periode ini.
              </div>
            ) : (
              periodOrders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setSelectedOrderDetail(ord)}
                  className="w-full rounded-2xl crystal-glass p-4 space-y-2 text-left hover:bg-white/[0.07] transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-cyan-300">
                        {ord.serviceType} · {ord.completedAt ?? ord.createdAt}
                        {ord.isSimulation ? ' · SIMULASI' : ''}
                      </p>
                      <p className="text-sm font-bold text-white mt-0.5">{ord.customerName}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-num text-sm font-bold text-emerald-300">
                        +{formatRupiah(ord.driverNetIncome)}
                      </p>
                      <p className="font-mono-num text-[11px] text-slate-400">
                        {ord.paymentMethod} · {ord.paymentStatus === 'PAID' ? 'Lunas' : 'Menunggu'}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300">
                    {ord.pickupLabel} → {ord.destinationLabel} ({ord.distanceKm} km)
                  </p>
                </button>
              ))
            )}
          </section>

          {ledgerType === 'real' && (
            <section className="space-y-2.5">
              <h2 className="font-display text-sm font-semibold text-white">Riwayat Pencairan</h2>
              {driverPayouts.map((pay) => (
                <div
                  key={pay.id}
                  className="rounded-2xl crystal-glass p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{pay.bankLabel}</p>
                    <p className="text-slate-400">{pay.createdAt} · {pay.status}</p>
                  </div>
                  <span className="font-mono-num font-bold text-violet-300">
                    {formatRupiah(pay.amount)}
                  </span>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>

      <ModalSheet
        open={Boolean(selectedOrderDetail)}
        title="Detail Transaksi Perjalanan"
        onClose={() => setSelectedOrderDetail(null)}
      >
        {selectedOrderDetail && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-white/[0.04] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Customer</span>
                <span className="font-semibold text-white">{selectedOrderDetail.customerName}</span>
              </div>
              {Number(selectedOrderDetail.surgePercent) > 0 && Number(selectedOrderDetail.surgeBonus) > 0 && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-100">
                  Order Jam Sibuk +{selectedOrderDetail.surgePercent}% - Bonus{' '}
                  {formatRupiah(Number(selectedOrderDetail.surgeBonus))}
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">Tarif Perjalanan</span>
                <span className="font-mono-num text-white">
                  {formatRupiah(selectedOrderDetail.grossFare)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">
                  Komisi JIVLAY ({Math.round(selectedOrderDetail.platformFeeRate * 100)}%)
                </span>
                <span className="font-mono-num text-rose-300">
                  -{formatRupiah(selectedOrderDetail.platformFee)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-white pt-1.5 border-t border-white/[0.08]">
                <span>Pendapatan Bersih</span>
                <span className="font-mono-num text-emerald-300">
                  {formatRupiah(selectedOrderDetail.driverNetIncome)}
                </span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-slate-400">Pembayaran</span>
                <span className="text-cyan-300 font-semibold">
                  {selectedOrderDetail.paymentMethod} ({selectedOrderDetail.paymentStatus})
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <Receipt className="w-3.5 h-3.5" />
              <span>
                {selectedOrderDetail.isSimulation
                  ? 'Tercatat pada arsip SIMULASI (terpisah dari saldo asli).'
                  : 'Tercatat pada buku besar pendapatan Driver.'}
              </span>
            </div>
          </div>
        )}
      </ModalSheet>

      <ModalSheet
        open={payoutModalOpen}
        title="Pencairan Saldo Driver"
        onClose={() => setPayoutModalOpen(false)}
      >
        <form onSubmit={handlePayoutSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">Rekening Bank Tujuan</label>
            <input
              type="text"
              value={bankLabel}
              onChange={(e) => setBankLabel(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs text-slate-300">
              Nominal (Maks {formatRupiah(driverProfile.availableBalance)})
            </label>
            <input
              type="number"
              min={10000}
              max={driverProfile.availableBalance}
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl aurora-cta text-sm font-semibold text-white"
          >
            Ajukan Pencairan
          </button>
        </form>
      </ModalSheet>

      <DriverBottomBar activeScreen="mobility-driver-earnings" />
    </div>
  );
};

/* ============================================================================
 * G. PROFIL & PENGATURAN DRIVER
 * ============================================================================ */
export const MobilityDriverProfileScreen: React.FC = () => {
  const {
    driverProfile,
    mobilityRole,
    updateDriverProfileSettings,
    navigate,
    openConfirmDialog,
    closeConfirmDialog,
    logoutUser,
  } = useApp();

  const [fullName, setFullName] = useState(driverProfile.fullName);
  const [phone, setPhone] = useState(driverProfile.phone);
  const [city, setCity] = useState(driverProfile.city);
  const [vehicleModel, setVehicleModel] = useState(driverProfile.vehicleModel);
  const [plateNumber, setPlateNumber] = useState(driverProfile.plateNumber);
  const [helpOpen, setHelpOpen] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateDriverProfileSettings({
      fullName: fullName.trim() || driverProfile.fullName,
      phone: phone.trim(),
      city: city.trim() || driverProfile.city,
      vehicleModel: vehicleModel.trim() || driverProfile.vehicleModel,
      plateNumber: plateNumber.trim().toUpperCase(),
    });
  };

  const handleLogout = () => {
    openConfirmDialog({
      title: 'Keluar Akun Driver',
      message: 'Anda akan keluar dari sesi akun JIVLAY dan kembali ke halaman masuk.',
      confirmLabel: 'Keluar Akun',
      onConfirm: () => {
        closeConfirmDialog();
        logoutUser();
      },
    });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Profil & Pengaturan Driver"
        subtitle={`Peran Akun: ${mobilityRole}`}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-5">
          <form onSubmit={handleSave} className="rounded-2xl crystal-glass p-4 space-y-3.5">
            <h2 className="font-display text-sm font-semibold text-white">
              Edit Profil &amp; Informasi Kendaraan
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs text-slate-300">Nama Driver</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-300">Nomor Telepon</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-300">Kota Operasi</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-slate-300">Model Kendaraan</label>
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs text-slate-300">Nomor Polisi</label>
                <input
                  type="text"
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white uppercase"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl aurora-cta text-xs font-semibold text-white"
            >
              Simpan Perubahan Driver
            </button>
          </form>

          <section className="rounded-2xl crystal-glass p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-300" />
                <h2 className="font-display text-sm font-semibold text-white">Dokumen Verifikasi</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-register' })}
                className="text-violet-300 hover:text-white font-semibold"
              >
                Kelola Dokumen
              </button>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Status Verifikasi</span>
              <span className="font-semibold text-white capitalize">{driverProfile.verificationStatus}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>NIK KTP (Terproteksi)</span>
              <span className="font-mono-num">{maskIdentityNumber(driverProfile.ktpNumber)}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Nomor SIM (Terproteksi)</span>
              <span className="font-mono-num">{maskIdentityNumber(driverProfile.simNumber)}</span>
            </div>
          </section>

          <section className="rounded-2xl crystal-glass p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-pink-300" />
              <h2 className="font-display text-sm font-semibold text-white">Pengaturan Notifikasi Driver</h2>
            </div>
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
                  className="w-full flex items-center justify-between gap-3 py-2 text-left border-t border-white/[0.06] first:border-t-0"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">{item.label}</p>
                    <p className="text-[11px] text-slate-400">{item.desc}</p>
                  </div>
                  <span
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      checked ? 'bg-violet-500' : 'bg-white/15'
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
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[48px] rounded-2xl crystal-glass text-xs font-semibold text-white flex items-center justify-center gap-2"
            >
              <HelpCircle className="w-4 h-4 text-cyan-300" />
              <span>Pusat Bantuan Driver</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[48px] rounded-2xl bg-rose-500/15 border border-rose-400/35 text-xs font-semibold text-rose-200 flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar Akun</span>
            </button>
          </div>
        </div>
      </div>

      <ModalSheet open={helpOpen} title="Pusat Bantuan Mitra Driver" onClose={() => setHelpOpen(false)}>
        <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
          <div className="p-3 rounded-xl bg-white/[0.04] space-y-1">
            <p className="font-semibold text-white flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-cyan-300" />
              <span>Syarat Menerima Pesanan</span>
            </p>
            <p>
              Akun harus memiliki status verifikasi disetujui, peran driver atau customer_driver aktif, dan tombol kerja berada pada posisi ONLINE.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white/[0.04] space-y-1">
            <p className="font-semibold text-white">Alur 10 Status &amp; Pemisahan Simulasi</p>
            <p>
              Semua perjalanan melewati verifikasi PIN 4 digit di lokasi jemput dan konfirmasi pembayaran sebelum TRIP_COMPLETED. Data simulasi terpisah penuh dari saldo transaksi asli.
            </p>
          </div>
        </div>
      </ModalSheet>

      <DriverBottomBar activeScreen="mobility-driver-profile" />
    </div>
  );
};
