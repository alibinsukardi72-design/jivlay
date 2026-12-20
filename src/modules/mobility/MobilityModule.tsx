import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bike,
  Bus,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Crosshair,
  History,
  MapPin,
  Navigation,
  Package,
  Plane,
  Radio,
  Search,
  Star,
  Ticket,
  Train,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import {
  DemoNoticeBanner,
  SmartImage,
  TopBar,
} from '../../components/shared/AppUI';
import { haversineDistanceKm } from '../../components/shared/JivlayMapEngine';
import { UserModeSwitcherCard } from '../../components/shared/UserModeSwitcherCard';
import {
  WilayahCascadingSelect,
  type WilayahSelection,
} from '../../components/shared/WilayahCascadingSelect';
import { ASSET_IMAGES, DEMO_TICKET_SCHEDULES, formatRupiah } from '../../data/demoData';
import { subscribeSurgePricingSlots } from '../../services/firebaseService';
import {
  DEFAULT_SURGE_SLOTS,
  type SurgeSlot,
  calculateSurgePricing,
} from '../../utils/surgePricing';
import { pickText } from '../../i18n/translations';
import {
  DriverRtdbLocation,
  subscribeDriverLocationFromRtdb,
} from '../../services/gpsNavigationService';
import {
  LOGISTICS_SERVICES,
  LogisticsServiceId,
} from '../../state/operationalMode';
import { useApp } from '../../state/AppContext';
import { TicketTransportType } from '../../types/jivlay';

export const MobilityHubScreen: React.FC = () => {
  const {
    activeRide,
    navigate,
    canGoBack,
    goBack,
    setTicketSearchQuery,
    platformMode,
    canAccessSimulation,
    userRole,
    latestDeviceGps,
    settings,
  } = useApp();
  const lang = settings.language;

  const isLiveCustomer = platformMode === 'LIVE' && userRole === 'customer';

  const directServices = [
    {
      id: 'ojek',
      title: 'Ojek Motor',
      subtitle: 'Cepat & ringkas',
      icon: Bike,
      onClick: () => navigate({ screen: 'mobility-ride', params: { rideType: 'ojek' } }),
    },
    {
      id: 'mobil',
      title: 'Mobil',
      subtitle: 'Nyaman ber-AC',
      icon: Car,
      onClick: () => navigate({ screen: 'mobility-ride', params: { rideType: 'mobil' } }),
    },
    {
      id: 'food',
      title: LOGISTICS_SERVICES.food.brandTitle,
      subtitle: LOGISTICS_SERVICES.food.subtitle,
      icon: UtensilsCrossed,
      onClick: () => navigate({ screen: 'mobility-food' }),
    },
    {
      id: 'courier-motor',
      title: LOGISTICS_SERVICES['courier-motor'].brandTitle,
      subtitle: LOGISTICS_SERVICES['courier-motor'].subtitle,
      icon: Package,
      onClick: () => navigate({ screen: 'mobility-courier', params: { mode: 'courier-motor' } }),
    },
    {
      id: 'pickup',
      title: LOGISTICS_SERVICES.pickup.brandTitle,
      subtitle: LOGISTICS_SERVICES.pickup.subtitle,
      icon: Truck,
      onClick: () => navigate({ screen: 'mobility-courier', params: { mode: 'pickup' } }),
    },
    {
      id: 'box',
      title: LOGISTICS_SERVICES.box.brandTitle,
      subtitle: LOGISTICS_SERVICES.box.subtitle,
      icon: Truck,
      onClick: () => navigate({ screen: 'mobility-courier', params: { mode: 'box' } }),
    },
    {
      id: 'truck',
      title: LOGISTICS_SERVICES.truck.brandTitle,
      subtitle: LOGISTICS_SERVICES.truck.subtitle,
      icon: Truck,
      onClick: () => navigate({ screen: 'mobility-courier', params: { mode: 'truck' } }),
    },
  ];

  const ticketCategories: {
    type: TicketTransportType;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    presetOrigin: string;
    presetDest: string;
  }[] = [
    {
      type: 'bus',
      label: 'Bus',
      desc: 'Antar kota & sleeper',
      icon: Bus,
      presetOrigin: 'Jakarta',
      presetDest: 'Surabaya',
    },
    {
      type: 'travel',
      label: 'Travel Antarkota',
      desc: 'Shuttle pintu ke pintu',
      icon: Car,
      presetOrigin: 'Jakarta Selatan',
      presetDest: 'Bandung',
    },
    {
      type: 'kereta',
      label: 'Kereta Api',
      desc: 'Eksekutif & panoramic',
      icon: Train,
      presetOrigin: 'Jakarta',
      presetDest: 'Surabaya',
    },
    {
      type: 'pesawat-domestik',
      label: 'Pesawat Domestik',
      desc: 'Contoh: Jakarta → Surabaya',
      icon: Plane,
      presetOrigin: 'Jakarta',
      presetDest: 'Surabaya',
    },
    {
      type: 'pesawat-internasional',
      label: 'Pesawat Internasional',
      desc: 'Contoh: Amerika Serikat → Swiss',
      icon: Plane,
      presetOrigin: 'Amerika Serikat',
      presetDest: 'Swiss',
    },
  ];

  const openTicketPreset = (
    type: TicketTransportType,
    origin: string,
    destination: string
  ) => {
    setTicketSearchQuery((prev) => ({
      ...prev,
      transportType: type,
      origin,
      destination,
    }));
    navigate({ screen: 'mobility-tickets' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <header className="absolute top-0 left-0 right-0 z-30 pt-safe pl-safe pr-safe bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full h-14 px-3.5 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]">
            {canGoBack && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Kembali ke halaman sebelumnya"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-transparent text-white hover:opacity-80 active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <MapPin className="w-5 h-5 text-cyan-300 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
                Customer
              </h1>
              <p className="text-[11px] text-slate-200/85 truncate">
                {pickText(lang, 'Perjalanan Langsung & Tiket', 'Direct Rides & Tickets')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]">
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-history' })}
              className="min-h-[40px] px-2 bg-transparent text-xs font-medium text-white hover:opacity-80 active:scale-95 transition-all flex items-center gap-1.5"
            >
              <History className="w-5 h-5 text-blue-300" />
              <span className="hidden sm:inline">{pickText(lang, 'Riwayat', 'History')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-ticket-history' })}
              className="min-h-[40px] px-2 bg-transparent text-xs font-medium text-white hover:opacity-80 active:scale-95 transition-all flex items-center gap-1.5"
            >
              <Ticket className="w-5 h-5 text-pink-300" />
              <span>{pickText(lang, 'Tiket Saya', 'My Tickets')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.5rem)] pb-24 lg:pb-10 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-6">
          {/* Visible Dual-Mode Switcher (Customer <-> Driver under single JIVLAY account) */}
          <UserModeSwitcherCard />

          {isLiveCustomer && latestDeviceGps && (
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs text-emerald-100 flex items-center justify-between gap-2">
              <span>GPS Perangkat Aktif</span>
              <span className="font-mono-num text-[11px] text-emerald-200">
                {latestDeviceGps.lat}, {latestDeviceGps.lng}
              </span>
            </div>
          )}

          {/* Dedicated Separated 3D Pickup Simulator Entry (Strictly Admin/Tester Only) */}
          {canAccessSimulation && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-pickup-sim' })}
              className="w-full rounded-2xl crystal-glass aurora-border-glow p-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.08] transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl aurora-cta flex items-center justify-center shrink-0">
                  <Navigation className="w-5 h-5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-pink-300">
                    {platformMode === 'LIVE'
                      ? 'Lingkungan Uji Administrator (Terisolasi)'
                      : 'JIVLAY 3D Mobility Simulator'}
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-white truncate">
                    TEST SIMULASI PENJEMPUTAN
                  </p>
                  <p className="text-xs text-slate-300 truncate mt-0.5">
                    Motor &amp; mobil 3D berhelm di atas peta OpenStreetMap interaktif
                  </p>
                </div>
              </div>
              <span className="min-h-[40px] px-3.5 rounded-xl aurora-cta text-xs font-semibold text-white flex items-center gap-1.5 shrink-0">
                <span>Buka</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          )}

          {activeRide && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-ride-active' })}
              className="w-full rounded-2xl crystal-glass aurora-border-glow p-4 flex items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-pink-300">{activeRide.status}</p>
                <p className="text-sm font-bold text-white truncate mt-0.5">
                  {activeRide.pickup} → {activeRide.destination}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">{activeRide.driverName}</p>
              </div>
              <span className="min-h-[38px] px-3.5 rounded-xl aurora-cta text-xs font-semibold text-white flex items-center shrink-0">
                Pantau
              </span>
            </button>
          )}

          {/* GROUP A: PERJALANAN, MAKANAN & LOGISTIK */}
          <section aria-label="Perjalanan & Pengiriman" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                A. Perjalanan, Makanan &amp; Logistik
              </h2>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-history' })}
                className="text-xs text-violet-300 hover:text-white"
              >
                Riwayat Perjalanan
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {directServices.map((srv) => {
                const Icon = srv.icon;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={srv.onClick}
                    className="min-h-[112px] p-4 rounded-2xl crystal-glass hover:border-violet-400/45 transition-all text-left flex flex-col justify-between"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/25 to-violet-500/25 border border-white/15 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-blue-200" />
                    </div>
                    <div className="mt-3">
                      <p className="font-display text-sm font-semibold text-white">{srv.title}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{srv.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* GROUP B: BELI TIKET PERJALANAN */}
          <section aria-label="Beli Tiket Perjalanan" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                B. Beli Tiket Perjalanan
              </h2>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-tickets' })}
                className="text-xs text-pink-300 hover:text-white font-medium"
              >
                Cari Semua Tiket
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ticketCategories.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => openTicketPreset(item.type, item.presetOrigin, item.presetDest)}
                    className="p-4 rounded-2xl crystal-glass hover:border-pink-400/40 transition-all text-left flex items-center gap-3.5"
                  >
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500/25 to-pink-500/25 border border-white/15 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-pink-200" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold text-white">{item.label}</p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">{item.desc}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>

            {/* Featured Route Cards: Domestic & International */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => openTicketPreset('pesawat-domestik', 'Jakarta', 'Surabaya')}
                className="rounded-2xl crystal-glass p-4 text-left hover:bg-white/[0.07] transition-colors flex items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs text-blue-300 font-medium">
                    {isLiveCustomer ? 'Rute Domestik Populer' : 'Contoh Rute Domestik'}
                  </p>
                  <p className="font-display text-base font-bold text-white">Jakarta → Surabaya</p>
                  <p className="text-xs text-slate-400">
                    {isLiveCustomer ? 'Pesawat · Kereta Api · Bus' : 'Pesawat · Kereta Api · Bus (Demo)'}
                  </p>
                </div>
                <span className="font-mono-num text-xs font-semibold text-violet-200 shrink-0">
                  Mulai Rp 420rb
                </span>
              </button>

              <button
                type="button"
                onClick={() => openTicketPreset('pesawat-internasional', 'Amerika Serikat', 'Swiss')}
                className="rounded-2xl crystal-glass overflow-hidden text-left hover:bg-white/[0.07] transition-colors flex items-center justify-between gap-3 p-4"
              >
                <div className="space-y-1">
                  <p className="text-xs text-pink-300 font-medium">
                    {isLiveCustomer ? 'Rute Internasional' : 'Contoh Rute Internasional'}
                  </p>
                  <p className="font-display text-base font-bold text-white">Amerika Serikat → Swiss</p>
                  <p className="text-xs text-slate-400">
                    {isLiveCustomer
                      ? 'Termasuk pengingat paspor & visa'
                      : 'Termasuk pengingat paspor & visa (Demo)'}
                  </p>
                </div>
                <SmartImage
                  src={ASSET_IMAGES.auroraHero}
                  alt="Swiss Route"
                  className="w-16 h-12 rounded-xl object-cover shrink-0"
                />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

const CUSTOMER_POPULAR_DESTINATIONS: {
  id: string;
  label: string;
  area: string;
  coords: { lat: number; lng: number };
}[] = [
  {
    id: 'scbd',
    label: 'Kawasan Bisnis SCBD Jakarta',
    area: 'Jakarta Selatan',
    coords: { lat: -6.2248, lng: 106.8114 },
  },
  {
    id: 'senayan',
    label: 'Stasiun MRT Senayan',
    area: 'Jl. Jend. Sudirman',
    coords: { lat: -6.2266, lng: 106.7988 },
  },
  {
    id: 'hi',
    label: 'Bundaran HI & Plaza Indonesia',
    area: 'Jakarta Pusat',
    coords: { lat: -6.1936, lng: 106.8219 },
  },
  {
    id: 'kokas',
    label: 'Mall Kota Kasablanka',
    area: 'Tebet, Jakarta Selatan',
    coords: { lat: -6.2244, lng: 106.8424 },
  },
  {
    id: 'blokm',
    label: 'Taman Literasi Blok M',
    area: 'Kebayoran Baru',
    coords: { lat: -6.2443, lng: 106.7981 },
  },
  {
    id: 'cgk',
    label: 'Bandara Soekarno-Hatta Terminal 3',
    area: 'Tangerang, Banten',
    coords: { lat: -6.1214, lng: 106.6634 },
  },
];

export const MobilityRideScreen: React.FC<{ initialType?: 'ojek' | 'mobil' }> = ({
  initialType = 'ojek',
}) => {
  const {
    createDemoRide,
    navigate,
    setDirtyGuard,
    showToast,
    platformMode,
    showDemoUiToCurrentUser,
    latestDeviceGps,
    probeDeviceGps,
  } = useApp();
  const [rideType, setRideType] = useState<'ojek' | 'mobil'>(initialType);
  const [pickup, setPickup] = useState('Stasiun MRT Senayan');
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number }>(() =>
    latestDeviceGps
      ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
      : { lat: -6.2266, lng: 106.7988 }
  );
  const [destination, setDestination] = useState('Kawasan Bisnis SCBD Jakarta');
  const [destinationCoords, setDestinationCoords] = useState<{ lat: number; lng: number }>({
    lat: -6.2248,
    lng: 106.8114,
  });
  const [pickupWilayah, setPickupWilayah] = useState<Partial<WilayahSelection>>({});
  const [destWilayah, setDestWilayah] = useState<Partial<WilayahSelection>>({});
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [tier, setTier] = useState<'reguler' | 'prioritas'>('reguler');
  const [gpsPending, setGpsPending] = useState(false);

  const handlePickupWilayahChange = (next: WilayahSelection) => {
    setPickupWilayah(next);
    if (next.formatted) setPickup(next.formatted);
    if (next.latitude !== null && next.longitude !== null) {
      setPickupCoords({ lat: next.latitude, lng: next.longitude });
    }
  };

  const handleDestWilayahChange = (next: WilayahSelection) => {
    setDestWilayah(next);
    if (next.formatted) setDestination(next.formatted);
    if (next.latitude !== null && next.longitude !== null) {
      setDestinationCoords({ lat: next.latitude, lng: next.longitude });
    }
  };

  const isLive = platformMode === 'LIVE';

  useEffect(() => {
    setDirtyGuard(Boolean(pickup.trim() && destination.trim()));
    return () => setDirtyGuard(false);
  }, [destination, pickup, setDirtyGuard]);

  const matchingDestinations = useMemo(() => {
    const q = destination.trim().toLowerCase();
    if (!q) return CUSTOMER_POPULAR_DESTINATIONS;
    const filtered = CUSTOMER_POPULAR_DESTINATIONS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.area.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : CUSTOMER_POPULAR_DESTINATIONS;
  }, [destination]);

  const distanceKm = useMemo(() => {
    const raw = haversineDistanceKm(pickupCoords, destinationCoords);
    return Math.max(1.2, Number((raw * 1.25).toFixed(1)));
  }, [destinationCoords, pickupCoords]);

  const [surgeSlots, setSurgeSlots] = useState<SurgeSlot[]>(
    () => DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] }))
  );
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  useEffect(() => {
    const unsub = subscribeSurgePricingSlots(setSurgeSlots);
    const timer = globalThis.setInterval(() => setNowTick(new Date()), 30000);
    return () => {
      unsub();
      globalThis.clearInterval(timer);
    };
  }, []);

  const baseFare = useMemo(() => {
    const perKm = rideType === 'ojek' ? 3200 : 6800;
    const minFare = rideType === 'ojek' ? 12000 : 28000;
    return Math.max(minFare, Math.round((minFare * 0.5 + distanceKm * perKm) / 500) * 500);
  }, [distanceKm, rideType]);

  const regulerSurge = useMemo(
    () => calculateSurgePricing(baseFare, surgeSlots, nowTick),
    [baseFare, nowTick, surgeSlots]
  );

  const prioritasNormalFare = baseFare + (rideType === 'ojek' ? 6000 : 14000);
  const prioritasSurge = useMemo(
    () => calculateSurgePricing(prioritasNormalFare, surgeSlots, nowTick),
    [nowTick, prioritasNormalFare, surgeSlots]
  );

  const activeSurge = tier === 'prioritas' ? prioritasSurge : regulerSurge;
  const normalFare = activeSurge.normalFare;
  const estimatedFare = activeSurge.finalFare;
  const etaMinutes = Math.max(5, Math.round(distanceKm * (rideType === 'ojek' ? 2.4 : 3.2)));

  const handleCaptureGps = async () => {
    setGpsPending(true);
    const fix = await probeDeviceGps();
    if (fix) {
      setPickup(`GPS Perangkat (${fix.lat}, ${fix.lng})`);
      setPickupCoords({ lat: fix.lat, lng: fix.lng });
    }
    setGpsPending(false);
  };

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup.trim() || !destination.trim()) {
      showToast('Isi lokasi penjemputan dan tujuan');
      return;
    }
    setDirtyGuard(false);
    createDemoRide({
      type: rideType,
      pickup: pickup.trim(),
      destination: destination.trim(),
      pickupCoords,
      destinationCoords,
      vehicleLabel:
        rideType === 'ojek'
          ? tier === 'prioritas'
            ? 'Ojek Motor Nyaman'
            : 'Ojek Motor Reguler'
          : tier === 'prioritas'
            ? 'Mobil Listrik Eksekutif'
            : 'Mobil Reguler',
      estimatedFare,
      normalFare,
      surgePercent: activeSurge.percentage,
      surgeLabel: activeSurge.customerLabel,
      surgeBonus: activeSurge.bonusAmount,
      distanceKm,
      etaMinutes,
    });
    navigate({ screen: 'mobility-ride-active' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={rideType === 'ojek' ? 'Pesan Ojek Motor' : 'Pesan Mobil'}
        subtitle={isLive ? 'Perjalanan Langsung (LIVE)' : 'Mode Simulasi · Tanpa Potong Saldo'}
      />

      <form onSubmit={handleBook} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        {!isLive && showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="MODE SIMULASI (DEMO): Pemesanan perjalanan ini terisolasi dan tidak memotong saldo atau dikirim ke layanan berbayar."
          />
        )}

        {/* Lokasi Penjemputan GPS Perangkat (Gratis via navigator.geolocation) */}
        <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-cyan-100 space-y-0.5 min-w-0">
            <p className="font-semibold flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span>Lokasi Penjemputan GPS Perangkat</span>
            </p>
            <p className="text-[11px] text-cyan-200/85 font-mono-num truncate">
              {latestDeviceGps
                ? `Koordinat Asli: ${latestDeviceGps.lat}, ${latestDeviceGps.lng} (±${latestDeviceGps.accuracyMeters}m)`
                : 'Ketuk tombol untuk mengambil posisi GPS asli perangkat Anda'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCaptureGps}
            disabled={gpsPending}
            className="min-h-[40px] px-3.5 rounded-xl bg-cyan-500/25 border border-cyan-300/40 text-xs font-bold text-white flex items-center gap-1.5 shrink-0"
          >
            <Crosshair className={`w-3.5 h-3.5 ${gpsPending ? 'animate-spin' : ''}`} />
            <span>{gpsPending ? 'Mengambil GPS...' : 'Gunakan GPS Saya'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl crystal-glass">
          <button
            type="button"
            onClick={() => setRideType('ojek')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 ${
              rideType === 'ojek' ? 'bg-white/15 text-white' : 'text-slate-400'
            }`}
          >
            <Bike className="w-4 h-4" />
            <span>Ojek Motor</span>
          </button>
          <button
            type="button"
            onClick={() => setRideType('mobil')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 ${
              rideType === 'mobil' ? 'bg-white/15 text-white' : 'text-slate-400'
            }`}
          >
            <Car className="w-4 h-4" />
            <span>Mobil</span>
          </button>
        </div>

        <div className="rounded-2xl crystal-glass p-4 space-y-4">
          <div className="space-y-2.5 rounded-xl border border-blue-400/20 bg-blue-500/[0.04] p-3">
            <label className="block text-xs font-semibold text-blue-200">
              Lokasi Penjemputan
            </label>
            <WilayahCascadingSelect
              idPrefix="ride-pickup"
              compact
              value={pickupWilayah}
              onChange={handlePickupWilayahChange}
            />
            <div className="relative">
              <Navigation className="w-4 h-4 text-blue-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                placeholder="Detail patokan / alamat jemput..."
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <div className="space-y-2.5 relative rounded-xl border border-pink-400/20 bg-pink-500/[0.04] p-3">
            <label className="block text-xs font-semibold text-pink-200">
              Tujuan Perjalanan
            </label>
            <WilayahCascadingSelect
              idPrefix="ride-dest"
              compact
              value={destWilayah}
              onChange={handleDestWilayahChange}
            />
            <div className="relative">
              <Search className="w-4 h-4 text-pink-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={destination}
                onFocus={() => setDestDropdownOpen(true)}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setDestDropdownOpen(true);
                }}
                placeholder="Detail patokan, stasiun, mall, atau kawasan tujuan..."
                className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-pink-400"
              />
            </div>

            {destDropdownOpen && (
              <div className="rounded-2xl bg-[#0c1028]/98 border border-white/15 p-2 space-y-1 shadow-2xl">
                <div className="flex items-center justify-between px-2 py-1 text-[10px] text-slate-400">
                  <span>Tujuan Populer JIVLAY (Klik untuk memilih koordinat)</span>
                  <button
                    type="button"
                    onClick={() => setDestDropdownOpen(false)}
                    className="text-cyan-300 font-semibold"
                  >
                    Tutup
                  </button>
                </div>
                {matchingDestinations.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => {
                      setDestination(place.label);
                      setDestinationCoords(place.coords);
                      setDestDropdownOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl hover:bg-white/[0.07] text-left flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">{place.label}</p>
                        <p className="text-[10px] text-slate-400 truncate">{place.area}</p>
                      </div>
                    </div>
                    <span className="font-mono-num text-[10px] text-cyan-300 shrink-0">
                      Pilih
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Pilihan Kendaraan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTier('reguler')}
              className={`p-3.5 rounded-xl text-left border transition-colors ${
                tier === 'reguler'
                  ? 'border-violet-400 bg-violet-500/15'
                  : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              <p className="text-sm font-semibold text-white">
                {rideType === 'ojek' ? 'Ojek Motor Reguler' : 'Mobil Reguler'}
              </p>
              <p className="font-mono-num text-xs text-violet-300 mt-1">
                {regulerSurge.isActive && (
                  <span className="line-through text-slate-400 mr-1.5">
                    {formatRupiah(regulerSurge.normalFare)}
                  </span>
                )}
                <span className="font-bold text-white">{formatRupiah(regulerSurge.finalFare)}</span>
                {!isLive ? ' (Demo)' : ''}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTier('prioritas')}
              className={`p-3.5 rounded-xl text-left border transition-colors ${
                tier === 'prioritas'
                  ? 'border-violet-400 bg-violet-500/15'
                  : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              <p className="text-sm font-semibold text-white">
                {rideType === 'ojek' ? 'Ojek Motor Nyaman' : 'Mobil Listrik Eksekutif'}
              </p>
              <p className="font-mono-num text-xs text-violet-300 mt-1">
                {prioritasSurge.isActive && (
                  <span className="line-through text-slate-400 mr-1.5">
                    {formatRupiah(prioritasSurge.normalFare)}
                  </span>
                )}
                <span className="font-bold text-white">{formatRupiah(prioritasSurge.finalFare)}</span>
                {!isLive ? ' (Demo)' : ''}
              </p>
            </button>
          </div>
        </div>

        {/* Kartu Ringkasan Pesanan */}
        <div className="rounded-2xl crystal-glass p-4 space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-white">Kartu Ringkasan Pesanan</h2>
          {activeSurge.isActive && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs text-amber-100 font-semibold">
              {activeSurge.customerLabel}
            </div>
          )}
          <div className="flex justify-between text-xs text-slate-300">
            <span>Estimasi Jarak &amp; Waktu</span>
            <span className="font-mono-num">{distanceKm} km · {etaMinutes} menit</span>
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>Rute</span>
            <span className="text-right truncate max-w-[65%]">{pickup} → {destination}</span>
          </div>
          <div className="flex justify-between text-xs text-emerald-300">
            <span>Biaya Layanan</span>
            <span className="font-mono-num font-semibold">Rp 0 (Gratis)</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-white pt-1.5 border-t border-white/[0.08]">
            <span>{isLive ? 'Total Tarif' : 'Estimasi Biaya Demo'}</span>
            <span className="font-mono-num flex items-center gap-1.5">
              {activeSurge.isActive && (
                <>
                  <span className="line-through text-xs font-normal text-slate-400">
                    {formatRupiah(normalFare)}
                  </span>
                  <span className="text-xs text-amber-300">→</span>
                </>
              )}
              <span className={activeSurge.isActive ? 'text-amber-200 font-extrabold' : 'text-violet-300'}>
                {formatRupiah(estimatedFare)}
              </span>
            </span>
          </div>
          {activeSurge.isActive && (
            <p className="text-[11px] text-emerald-300/90">
              Selisih +{formatRupiah(activeSurge.bonusAmount)} (100%) langsung untuk semangat Driver.
            </p>
          )}
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
        >
          {isLive
            ? `Pesan ${rideType === 'ojek' ? 'Ojek Motor' : 'Mobil'}`
            : 'Pesan Perjalanan (Demo)'}
        </button>
      </form>
    </div>
  );
};

const CustomerDriverMonitorMap: React.FC<{
  pickupCoords: { lat: number; lng: number };
  destinationCoords: { lat: number; lng: number };
  driverCoords: { lat: number; lng: number };
}> = ({ pickupCoords, destinationCoords, driverCoords }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;

    const map = L.map(host, {
      center: [pickupCoords.lat, pickupCoords.lng],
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

    const pPt: [number, number] = [pickupCoords.lat, pickupCoords.lng];
    const dPt: [number, number] = [destinationCoords.lat, destinationCoords.lng];
    const drvPt: [number, number] = [driverCoords.lat, driverCoords.lng];

    L.polyline([drvPt, pPt, dPt], {
      color: '#38bdf8',
      weight: 3.5,
      dashArray: '6 6',
      opacity: 0.85,
    }).addTo(layer);

    const drvPin = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="padding:3px 8px;border-radius:10px;background:linear-gradient(135deg,#06b6d4,#8b5cf6);border:1.5px solid #fff;color:#fff;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(34,211,238,0.6);">DRIVER</div>`,
      iconSize: [58, 22],
      iconAnchor: [29, 11],
    });
    L.marker(drvPt, { icon: drvPin }).addTo(layer);

    const pickupPin = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="width:14px;height:14px;border-radius:9999px;background:#22d3ee;border:2.5px solid #fff;box-shadow:0 0 12px rgba(34,211,238,0.9);"></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    L.marker(pPt, { icon: pickupPin }).addTo(layer).bindTooltip('Titik Jemput');

    const destPin = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="width:14px;height:14px;border-radius:4px;transform:rotate(45deg);background:#ec4899;border:2.5px solid #fff;box-shadow:0 0 12px rgba(236,72,153,0.9);"></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    L.marker(dPt, { icon: destPin }).addTo(layer).bindTooltip('Tujuan');

    map.fitBounds(L.latLngBounds([drvPt, pPt, dPt]), { padding: [36, 36], maxZoom: 15 });
  }, [
    destinationCoords.lat,
    destinationCoords.lng,
    driverCoords.lat,
    driverCoords.lng,
    pickupCoords.lat,
    pickupCoords.lng,
  ]);

  return <div ref={hostRef} className="w-full h-full min-h-[210px]" />;
};

export const MobilityRideActiveScreen: React.FC = () => {
  const {
    activeRide,
    rideHistory,
    advanceRideStatus,
    completeRideWithRating,
    navigate,
    showDemoUiToCurrentUser,
    rtdbSyncStatus,
  } = useApp();
  const ride = activeRide ?? rideHistory[0];
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState('');
  const [rtdbDriverLoc, setRtdbDriverLoc] = useState<DriverRtdbLocation | null>(null);

  useEffect(() => {
    if (!ride?.driverUid) {
      setRtdbDriverLoc(null);
      return;
    }
    return subscribeDriverLocationFromRtdb(ride.driverUid, (loc) => {
      setRtdbDriverLoc(loc);
    });
  }, [ride?.driverUid]);

  if (!ride) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title="Status Perjalanan" />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-6 text-center text-sm text-slate-400">Belum ada perjalanan aktif.</div>
      </div>
    );
  }

  const pickupCoords = ride.pickupCoords ?? { lat: -6.2266, lng: 106.7988 };
  const destCoords = ride.destinationCoords ?? { lat: -6.2248, lng: 106.8114 };
  const driverMapCoords = rtdbDriverLoc
    ? { lat: rtdbDriverLoc.lat, lng: rtdbDriverLoc.lng }
    : {
        lat: Number((pickupCoords.lat + 0.0055).toFixed(6)),
        lng: Number((pickupCoords.lng - 0.0045).toFixed(6)),
      };

  const isRideLive = ride.mode === 'LIVE';
  const steps = isRideLive
    ? ['Mencari Pengemudi', 'Menuju Jemput', 'Dalam Perjalanan', 'Selesai']
    : [
        'Mencari Pengemudi (Demo)',
        'Menuju Jemput (Demo)',
        'Dalam Perjalanan (Demo)',
        'Selesai (Demo)',
      ];
  const stepIdx = Math.max(0, steps.indexOf(ride.status));
  const isCompleted = ride.status === 'Selesai' || ride.status === 'Selesai (Demo)';

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar title="Status Perjalanan" subtitle={ride.vehicleLabel} />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">
        {!isRideLive && showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="Simulasi Perjalanan Langsung: Pengemudi dan pergerakan status bersifat demonstrasi lokal."
          />
        )}

        {/* Status Stepper */}
        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">{ride.status}</h2>
            <span className="font-mono-num text-xs text-violet-300">
              ETA {ride.etaMinutes} mnt
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {steps.map((s, idx) => (
              <div key={s} className="space-y-1.5">
                <div
                  className={`h-1.5 rounded-full ${
                    idx <= stepIdx ? 'bg-gradient-to-r from-blue-400 to-pink-400' : 'bg-white/15'
                  }`}
                />
                <p className="text-[10px] text-slate-400 line-clamp-1">{s.replace(' (Demo)', '')}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Peta & Monitor Lokasi Driver (Hook Firebase RTDB + OpenStreetMap) */}
        <div className="rounded-2xl crystal-glass overflow-hidden border border-white/15">
          <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.03]">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Radio
                className={`w-4 h-4 ${
                  rtdbDriverLoc ? 'text-emerald-400 animate-pulse' : 'text-cyan-300'
                }`}
              />
              <span>Peta &amp; Monitor Lokasi Driver</span>
            </div>
            <span className="font-mono-num text-[10px] text-cyan-300">
              {rtdbDriverLoc
                ? `RTDB Live: ${rtdbDriverLoc.lat}, ${rtdbDriverLoc.lng}`
                : rtdbSyncStatus.configured
                  ? 'Menunggu siaran GPS Driver ONLINE'
                  : 'Mode Peta Lokal · Siap hook Firebase RTDB'}
            </span>
          </div>
          <div className="w-full h-56">
            <CustomerDriverMonitorMap
              pickupCoords={pickupCoords}
              destinationCoords={destCoords}
              driverCoords={driverMapCoords}
            />
          </div>
        </div>

        {/* Informasi Driver yang Menerima */}
        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              {isRideLive ? 'Informasi Driver' : 'Informasi Driver (Demo)'}
            </h3>
            {ride.tripPin && (
              <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200">
                PIN Jemput: {ride.tripPin}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-white">{ride.driverName}</p>
              <p className="text-xs text-slate-300 mt-0.5">
                {ride.vehicleModel} · <span className="font-mono-num">{ride.plateNumber}</span>
              </p>
            </div>
            <div className="flex items-center gap-1 text-amber-300 font-mono-num text-sm font-semibold">
              <Star className="w-4 h-4 fill-amber-300" />
              <span>{ride.driverRating}</span>
            </div>
          </div>
          <div className="pt-2 border-t border-white/[0.08] text-xs text-slate-300 space-y-1">
            <p>Jemput: {ride.pickup}</p>
            <p>Tujuan: {ride.destination}</p>
            <p className="font-mono-num font-semibold text-violet-300">
              {isRideLive ? 'Estimasi Tarif: ' : 'Estimasi Tarif Demo: '}
              {formatRupiah(ride.estimatedFare)}
            </p>
          </div>
        </div>

        {!isCompleted ? (
          <button
            type="button"
            onClick={() => advanceRideStatus(ride.id)}
            className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
          >
            {isRideLive ? 'Perbarui Status Perjalanan' : 'Simulasikan Tahap Berikutnya'}
          </button>
        ) : (
          <div className="rounded-2xl crystal-glass p-4 space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">Penilaian Perjalanan</h3>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.05] flex items-center justify-center"
                >
                  <Star className={`w-5 h-5 ${num <= rating ? 'fill-amber-300 text-amber-300' : 'text-slate-500'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder={
                isRideLive
                  ? 'Tulis ulasan perjalanan Anda (opsional)...'
                  : 'Catatan pengalaman perjalanan demo (opsional)...'
              }
              className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white resize-none"
            />
            <button
              type="button"
              onClick={() => {
                completeRideWithRating(ride.id, rating, review);
                navigate({ screen: 'mobility-history' });
              }}
              className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
            >
              Simpan Penilaian &amp; Selesaikan
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const MobilityFoodScreen: React.FC = () => {
  const {
    createFoodCourierOrder,
    navigate,
    platformMode,
    latestDeviceGps,
    probeDeviceGps,
    showDemoUiToCurrentUser,
  } = useApp();
  const [address, setAddress] = useState('Jl. Senopati No. 48, Jakarta Selatan');
  const [gpsPending, setGpsPending] = useState(false);
  const [selectedMenu, setSelectedMenu] = useState([
    { id: 'f1', name: 'Nasi Ayam Bakar Madu', price: 42000, qty: 1 },
    { id: 'f2', name: 'Es Kopi Susu Aurora', price: 28000, qty: 1 },
    { id: 'f3', name: 'Matcha Latte Dingin', price: 34000, qty: 0 },
  ]);

  const isLive = platformMode === 'LIVE';
  const deliveryFee = LOGISTICS_SERVICES.food.baseFare;
  const total = useMemo(
    () => selectedMenu.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryFee,
    [deliveryFee, selectedMenu]
  );

  const handleCaptureGps = async () => {
    setGpsPending(true);
    const fix = await probeDeviceGps();
    if (fix) {
      setAddress(`Koordinat GPS Perangkat (${fix.lat}, ${fix.lng})`);
    }
    setGpsPending(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const activeItems = selectedMenu.filter((i) => i.qty > 0);
    if (!activeItems.length) return;
    const created = createFoodCourierOrder({
      type: 'food',
      serviceName: LOGISTICS_SERVICES.food.brandTitle,
      title: activeItems.map((i) => `${i.qty}x ${i.name}`).join(', '),
      summary: `${activeItems.length} menu · Ongkir ${formatRupiah(deliveryFee)}`,
      pickup: isLive ? 'Dapur Nusantara Kemang' : 'Dapur Nusantara Kemang (Simulasi)',
      destination: address,
      estimatedTotal: total,
      gpsCoordinatesLabel:
        isLive && latestDeviceGps
          ? `${latestDeviceGps.lat}, ${latestDeviceGps.lng}`
          : undefined,
    });
    if (created) {
      navigate({ screen: 'mobility-history' });
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="JIVLAY Food"
        subtitle={isLive ? 'Pesan & Antar Kuliner (LIVE)' : 'Mode Simulasi · Tanpa Potong Saldo'}
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">
        {!isLive && showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="MODE SIMULASI (DEMO): Pesanan JIVLAY Food tidak dikirim ke sistem operasional dan tidak memotong saldo."
          />
        )}

        {isLive && (
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-emerald-100 space-y-0.5">
              <p className="font-semibold">GPS Perangkat Operasional</p>
              <p className="text-[11px] text-emerald-200/80 font-mono-num">
                {latestDeviceGps
                  ? `Terkunci: ${latestDeviceGps.lat}, ${latestDeviceGps.lng} (±${latestDeviceGps.accuracyMeters}m)`
                  : 'Gunakan lokasi GPS perangkat untuk pengantaran akurat'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={gpsPending}
              className="min-h-[38px] px-3 rounded-xl bg-emerald-500/25 border border-emerald-300/40 text-xs font-semibold text-white"
            >
              {gpsPending ? 'Mengambil GPS...' : 'Ambil GPS Perangkat'}
            </button>
          </div>
        )}

        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">
            {isLive ? 'Menu Tersedia' : 'Pilih Menu Simulasi'}
          </h2>
          {selectedMenu.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.04]">
              <div>
                <p className="text-sm font-semibold text-white">{item.name}</p>
                <p className="font-mono-num text-xs text-violet-300">{formatRupiah(item.price)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedMenu((prev) =>
                      prev.map((m) => (m.id === item.id ? { ...m, qty: Math.max(0, m.qty - 1) } : m))
                    )
                  }
                  className="w-9 h-9 rounded-lg bg-white/10 text-white font-bold"
                >
                  -
                </button>
                <span className="font-mono-num text-sm w-5 text-center text-white">{item.qty}</span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedMenu((prev) =>
                      prev.map((m) => (m.id === item.id ? { ...m, qty: m.qty + 1 } : m))
                    )
                  }
                  className="w-9 h-9 rounded-lg aurora-cta text-white font-bold"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl crystal-glass p-4 space-y-2">
          <label className="block text-xs font-medium text-slate-300">Alamat Pengantaran</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
          />
          <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/[0.08]">
            <span>{isLive ? 'Total Biaya (Termasuk Ongkir)' : 'Ringkasan Biaya Simulasi'}</span>
            <span className="font-mono-num text-violet-300">{formatRupiah(total)}</span>
          </div>
        </div>

        <button type="submit" className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold">
          {isLive ? 'Pesan JIVLAY Food' : 'Jalankan Simulasi JIVLAY Food'}
        </button>
      </form>
    </div>
  );
};

const COURIER_TIER_ORDER: Exclude<LogisticsServiceId, 'food'>[] = [
  'courier-motor',
  'pickup',
  'box',
  'truck',
];

export const MobilityCourierScreen: React.FC<{
  mode?: Exclude<LogisticsServiceId, 'food'>;
}> = ({ mode = 'courier-motor' }) => {
  const {
    createFoodCourierOrder,
    navigate,
    setDirtyGuard,
    showToast,
    platformMode,
    latestDeviceGps,
    probeDeviceGps,
    showDemoUiToCurrentUser,
  } = useApp();

  const [serviceId, setServiceId] = useState<Exclude<LogisticsServiceId, 'food'>>(mode);
  const spec = LOGISTICS_SERVICES[serviceId];

  const [pickup, setPickup] = useState('Jakarta Selatan (Kemang)');
  const [destination, setDestination] = useState('Jakarta Pusat (Thamrin)');
  const [pickupWilayah, setPickupWilayah] = useState<Partial<WilayahSelection>>({});
  const [destWilayah, setDestWilayah] = useState<Partial<WilayahSelection>>({});
  const [itemTitle, setItemTitle] = useState(spec.defaultItemTitle);
  const [weightKg, setWeightKg] = useState(spec.defaultWeightKg);
  const [gpsPending, setGpsPending] = useState(false);

  const handlePickupWilayahChange = (next: WilayahSelection) => {
    setPickupWilayah(next);
    if (next.formatted) setPickup(next.formatted);
  };

  const handleDestWilayahChange = (next: WilayahSelection) => {
    setDestWilayah(next);
    if (next.formatted) setDestination(next.formatted);
  };

  const isLive = platformMode === 'LIVE';

  const handleSelectTier = (nextId: Exclude<LogisticsServiceId, 'food'>) => {
    const nextSpec = LOGISTICS_SERVICES[nextId];
    setServiceId(nextId);
    setItemTitle(nextSpec.defaultItemTitle);
    setWeightKg(nextSpec.defaultWeightKg);
  };

  useEffect(() => {
    setDirtyGuard(Boolean(itemTitle.trim()));
    return () => setDirtyGuard(false);
  }, [itemTitle, setDirtyGuard]);

  const fare = spec.baseFare + weightKg * spec.perKgFare;

  const handleCaptureGps = async () => {
    setGpsPending(true);
    const fix = await probeDeviceGps();
    if (fix) {
      setPickup(`GPS Perangkat (${fix.lat}, ${fix.lng})`);
    }
    setGpsPending(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup.trim() || !destination.trim() || !itemTitle.trim()) {
      showToast('Lengkapi asal, tujuan, dan keterangan barang');
      return;
    }
    setDirtyGuard(false);
    const created = createFoodCourierOrder({
      type: serviceId,
      serviceName: spec.brandTitle,
      title: itemTitle.trim(),
      summary: `${weightKg} kg · ${spec.capacityLabel}`,
      pickup: pickup.trim(),
      destination: destination.trim(),
      estimatedTotal: fare,
      gpsCoordinatesLabel:
        isLive && latestDeviceGps
          ? `${latestDeviceGps.lat}, ${latestDeviceGps.lng}`
          : undefined,
    });
    if (created) {
      navigate({ screen: 'mobility-history' });
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={spec.brandTitle}
        subtitle={
          isLive
            ? `${spec.capacityLabel} · Mode LIVE`
            : `${spec.capacityLabel} · Mode Simulasi`
        }
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">
        {!isLive && showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text={`MODE SIMULASI (DEMO): ${spec.brandTitle} berjalan terisolasi tanpa memotong saldo dan tidak dikirim ke armada operasional nyata.`}
          />
        )}

        {isLive && (
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-emerald-100 space-y-0.5">
              <p className="font-semibold">Lokasi Penjemputan GPS Perangkat</p>
              <p className="text-[11px] text-emerald-200/80 font-mono-num">
                {latestDeviceGps
                  ? `Terkunci: ${latestDeviceGps.lat}, ${latestDeviceGps.lng} (±${latestDeviceGps.accuracyMeters}m)`
                  : 'Mode LIVE menggunakan GPS perangkat pengirim/kurir nyata'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={gpsPending}
              className="min-h-[38px] px-3 rounded-xl bg-emerald-500/25 border border-emerald-300/40 text-xs font-semibold text-white"
            >
              {gpsPending ? 'Mengambil GPS...' : 'Gunakan GPS Saya'}
            </button>
          </div>
        )}

        {/* Armada Switcher: Courier Motor, Pickup, Box, Truck */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {COURIER_TIER_ORDER.map((id) => {
            const tier = LOGISTICS_SERVICES[id];
            const active = serviceId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTier(id)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-violet-400 bg-violet-500/25 text-white'
                    : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                <p className="text-xs font-bold truncate">{tier.brandTitle}</p>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">{tier.capacityLabel}</p>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
          <div className="space-y-2.5 rounded-xl border border-blue-400/20 bg-blue-500/[0.04] p-3">
            <label className="block text-xs font-semibold text-blue-200">
              Lokasi Penjemputan
            </label>
            <WilayahCascadingSelect
              idPrefix="courier-pickup"
              compact
              value={pickupWilayah}
              onChange={handlePickupWilayahChange}
            />
            <input
              type="text"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="Detail patokan / alamat pengirim..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-2.5 rounded-xl border border-pink-400/20 bg-pink-500/[0.04] p-3">
            <label className="block text-xs font-semibold text-pink-200">
              Tujuan Penerima
            </label>
            <WilayahCascadingSelect
              idPrefix="courier-dest"
              compact
              value={destWilayah}
              onChange={handleDestWilayahChange}
            />
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Detail patokan / alamat penerima..."
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">Jenis / Nama Barang</label>
            <input
              type="text"
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Perkiraan Muatan ({spec.capacityLabel})</span>
              <span className="font-mono-num text-violet-300">{weightKg} kg</span>
            </div>
            <input
              type="range"
              min={spec.minWeightKg}
              max={spec.maxWeightKg}
              step={spec.maxWeightKg >= 500 ? 25 : 1}
              value={weightKg}
              onChange={(e) => setWeightKg(Number(e.target.value))}
              className="w-full accent-violet-400"
            />
          </div>
        </div>

        <div className="rounded-2xl crystal-glass p-4 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-300">
            {isLive ? 'Estimasi Tarif' : 'Estimasi Tarif Simulasi (Tanpa Potong Saldo)'}
          </span>
          <span className="font-mono-num text-lg font-bold text-violet-300">{formatRupiah(fare)}</span>
        </div>

        <button type="submit" className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold">
          {isLive ? `Pesan ${spec.brandTitle}` : `Konfirmasi Simulasi ${spec.brandTitle}`}
        </button>
      </form>
    </div>
  );
};

export const MobilityHistoryScreen: React.FC = () => {
  const {
    platformMode,
    canAccessSimulation,
    demoRideHistory,
    liveRideHistory,
    demoFoodCourierHistory,
    liveFoodCourierHistory,
  } = useApp();

  const [historyTab, setHistoryTab] = useState<'LIVE' | 'DEMO'>(
    platformMode === 'LIVE' ? 'LIVE' : 'DEMO'
  );

  // Customers in LIVE mode never see DEMO simulation records mixed into their history
  const effectiveTab = canAccessSimulation ? historyTab : platformMode;
  const shownRides = effectiveTab === 'LIVE' ? liveRideHistory : demoRideHistory;
  const shownOrders = effectiveTab === 'LIVE' ? liveFoodCourierHistory : demoFoodCourierHistory;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Riwayat Mobility"
        subtitle={
          effectiveTab === 'LIVE'
            ? 'Transaksi Operasional LIVE (Terisolasi dari Demo)'
            : 'Arsip Simulasi DEMO (Tidak Memotong Saldo)'
        }
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-5">
        {canAccessSimulation && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl crystal-glass">
            <button
              type="button"
              onClick={() => setHistoryTab('LIVE')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                effectiveTab === 'LIVE' ? 'aurora-cta text-white' : 'text-slate-300'
              }`}
            >
              Operasional LIVE ({liveRideHistory.length + liveFoodCourierHistory.length})
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('DEMO')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                effectiveTab === 'DEMO' ? 'bg-white/15 text-white' : 'text-slate-400'
              }`}
            >
              Simulasi DEMO ({demoRideHistory.length + demoFoodCourierHistory.length})
            </button>
          </div>
        )}

        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-300">Ojek &amp; Mobil</h2>
          {shownRides.length === 0 ? (
            <div className="rounded-2xl crystal-glass p-4 text-xs text-slate-400">
              Belum ada perjalanan {effectiveTab === 'LIVE' ? 'operasional LIVE' : 'simulasi'} yang tercatat.
            </div>
          ) : (
            shownRides.map((r) => (
              <div key={r.id} className="rounded-2xl crystal-glass p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-violet-300">
                    {r.vehicleLabel} · {r.mode}
                  </span>
                  <span className="text-slate-400">{r.createdAt}</span>
                </div>
                <p className="text-sm font-semibold text-white">
                  {r.pickup} → {r.destination}
                </p>
                <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                  <span>
                    {r.driverName} · {r.status}
                  </span>
                  <span className="font-mono-num font-bold text-white">
                    {formatRupiah(r.estimatedFare)}
                  </span>
                </div>
                {r.userRating && (
                  <p className="text-xs text-amber-300">
                    Penilaian Anda: {r.userRating}/5 {r.userReview ? `· "${r.userReview}"` : ''}
                  </p>
                )}
              </div>
            ))
          )}
        </section>

        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-300">
            Food, Courier Motor, Pickup, Box &amp; Truck
          </h2>
          {shownOrders.length === 0 ? (
            <div className="rounded-2xl crystal-glass p-4 text-xs text-slate-400">
              Belum ada pesanan {effectiveTab === 'LIVE' ? 'operasional LIVE' : 'simulasi'} yang tercatat.
            </div>
          ) : (
            shownOrders.map((fc) => (
              <div key={fc.id} className="rounded-2xl crystal-glass p-4 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-pink-300">
                    {fc.serviceName} · {fc.mode} · {fc.status}
                  </span>
                  <span className="text-slate-400">{fc.createdAt}</span>
                </div>
                <p className="text-sm font-semibold text-white">{fc.title}</p>
                <p className="text-xs text-slate-400">
                  {fc.pickup} → {fc.destination}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {fc.gpsSource === 'DEVICE_GPS'
                      ? fc.gpsCoordinatesLabel
                        ? `GPS Perangkat (${fc.gpsCoordinatesLabel})`
                        : 'GPS Perangkat'
                      : 'Rute Virtual · Saldo Tidak Dipotong'}
                  </span>
                  <span className="font-mono-num text-sm font-bold text-violet-300">
                    {formatRupiah(fc.estimatedTotal)}
                  </span>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
};

// ========================
// TICKET BOOKING INSIDE MOBILITY (BAGIAN 7.B)
// ========================

const TRANSPORT_OPTIONS: { id: TicketTransportType; label: string }[] = [
  { id: 'bus', label: 'Bus' },
  { id: 'travel', label: 'Travel Antarkota' },
  { id: 'kereta', label: 'Kereta Api' },
  { id: 'pesawat-domestik', label: 'Pesawat Domestik' },
  { id: 'pesawat-internasional', label: 'Pesawat Internasional' },
];

export const MobilityTicketSearchScreen: React.FC = () => {
  const { ticketSearchQuery, setTicketSearchQuery, navigate, showDemoUiToCurrentUser } = useApp();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({ screen: 'mobility-ticket-results' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Beli Tiket Perjalanan"
        subtitle={showDemoUiToCurrentUser ? 'Bagian dari JIVLAY Mobility · Demo' : 'JIVLAY Mobility'}
        rightSlot={
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-ticket-history' })}
            className="min-h-[38px] px-2 bg-transparent text-xs font-medium text-white hover:opacity-80"
          >
            Tiket Saya
          </button>
        }
      />

      <form onSubmit={handleSearch} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        {showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="Semua jadwal, harga, dan ketersediaan kursi adalah simulasi lokal. Tidak ada pemesanan tiket nyata."
          />
        )}

        {/* Quick Route Presets */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setTicketSearchQuery((q) => ({
                ...q,
                transportType: 'pesawat-domestik',
                origin: 'Jakarta',
                destination: 'Surabaya',
              }))
            }
            className="min-h-[38px] px-3 rounded-xl crystal-glass text-xs font-medium text-blue-200"
          >
            Domestik: Jakarta → Surabaya
          </button>
          <button
            type="button"
            onClick={() =>
              setTicketSearchQuery((q) => ({
                ...q,
                transportType: 'pesawat-internasional',
                origin: 'Amerika Serikat',
                destination: 'Swiss',
              }))
            }
            className="min-h-[38px] px-3 rounded-xl crystal-glass text-xs font-medium text-pink-200"
          >
            Internasional: Amerika Serikat → Swiss
          </button>
        </div>

        {/* 1. Transport Type */}
        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <label className="block text-xs font-semibold text-white">1. Jenis Transportasi</label>
          <div className="flex flex-wrap gap-2">
            {TRANSPORT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setTicketSearchQuery((prev) => ({
                    ...prev,
                    transportType: opt.id,
                    origin:
                      opt.id === 'pesawat-internasional'
                        ? 'Amerika Serikat'
                        : prev.origin === 'Amerika Serikat'
                          ? 'Jakarta'
                          : prev.origin,
                    destination:
                      opt.id === 'pesawat-internasional'
                        ? 'Swiss'
                        : prev.destination === 'Swiss'
                          ? 'Surabaya'
                          : prev.destination,
                  }))
                }
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium transition-colors ${
                  ticketSearchQuery.transportType === opt.id
                    ? 'aurora-cta text-white font-semibold'
                    : 'bg-white/[0.06] text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2 & 3. Origin & Destination + Dates + Passengers */}
        <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">Kota / Negara Asal</label>
              <input
                type="text"
                value={ticketSearchQuery.origin}
                onChange={(e) =>
                  setTicketSearchQuery((q) => ({ ...q, origin: e.target.value }))
                }
                placeholder="Contoh: Jakarta atau Amerika Serikat"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">Kota / Negara Tujuan</label>
              <input
                type="text"
                value={ticketSearchQuery.destination}
                onChange={(e) =>
                  setTicketSearchQuery((q) => ({ ...q, destination: e.target.value }))
                }
                placeholder="Contoh: Surabaya atau Swiss"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-slate-300">Perjalanan Pulang-Pergi</span>
            <button
              type="button"
              onClick={() =>
                setTicketSearchQuery((q) => ({ ...q, isRoundTrip: !q.isRoundTrip }))
              }
              className={`min-h-[34px] px-3.5 rounded-lg text-xs font-semibold ${
                ticketSearchQuery.isRoundTrip
                  ? 'bg-violet-500 text-white'
                  : 'bg-white/[0.08] text-slate-300'
              }`}
            >
              {ticketSearchQuery.isRoundTrip ? 'Aktif (PP)' : 'Sekali Jalan'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">Tanggal Keberangkatan</label>
              <input
                type="date"
                value={ticketSearchQuery.departDate}
                onChange={(e) =>
                  setTicketSearchQuery((q) => ({ ...q, departDate: e.target.value }))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
              />
            </div>
            {ticketSearchQuery.isRoundTrip && (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Tanggal Pulang</label>
                <input
                  type="date"
                  value={ticketSearchQuery.returnDate ?? '2026-12-28'}
                  onChange={(e) =>
                    setTicketSearchQuery((q) => ({ ...q, returnDate: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-slate-300">Jumlah Penumpang</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setTicketSearchQuery((q) => ({
                    ...q,
                    passengers: Math.max(1, q.passengers - 1),
                  }))
                }
                className="w-9 h-9 rounded-lg bg-white/10 text-white font-bold"
              >
                -
              </button>
              <span className="font-mono-num text-sm font-semibold text-white w-8 text-center">
                {ticketSearchQuery.passengers}
              </span>
              <button
                type="button"
                onClick={() =>
                  setTicketSearchQuery((q) => ({
                    ...q,
                    passengers: Math.min(8, q.passengers + 1),
                  }))
                }
                className="w-9 h-9 rounded-lg aurora-cta text-white font-bold"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
        >
          {showDemoUiToCurrentUser ? 'Cari Tiket Demo' : 'Cari Tiket'}
        </button>
      </form>
    </div>
  );
};

export const MobilityTicketResultsScreen: React.FC = () => {
  const { ticketSearchQuery, setSelectedTicketSchedule, navigate, showDemoUiToCurrentUser } = useApp();

  const matchingSchedules = useMemo(() => {
    const exact = DEMO_TICKET_SCHEDULES.filter(
      (s) => s.transportType === ticketSearchQuery.transportType
    );
    return exact.length > 0 ? exact : DEMO_TICKET_SCHEDULES;
  }, [ticketSearchQuery.transportType]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={showDemoUiToCurrentUser ? 'Jadwal & Harga Demo' : 'Jadwal & Harga Tiket'}
        subtitle={`${ticketSearchQuery.origin} → ${ticketSearchQuery.destination} · ${ticketSearchQuery.passengers} penumpang`}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-3 pb-20">
        {showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="Jadwal dan harga di bawah adalah data simulasi lokal untuk pengujian alur pemesanan."
          />
        )}
        {matchingSchedules.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedTicketSchedule(item);
              navigate({ screen: 'mobility-ticket-detail' });
            }}
            className="w-full rounded-2xl crystal-glass hover:border-violet-400/45 p-4 text-left space-y-2.5 transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-white">{item.operator}</p>
                <p className="text-xs text-slate-400">
                  <span className="font-mono-num">{item.code}</span> · {item.cabinClass}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-num text-base font-bold text-violet-300">
                  {formatRupiah(item.pricePerPerson)}
                </p>
                <p className="text-[11px] text-slate-400">per orang (demo)</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/[0.08] text-xs">
              <div>
                <p className="font-mono-num text-sm font-semibold text-white">{item.departTime}</p>
                <p className="text-slate-400">{item.origin}</p>
              </div>
              <div className="text-center text-slate-400">
                <Clock className="w-3.5 h-3.5 mx-auto mb-0.5 text-blue-300" />
                <span>{item.durationLabel}</span>
              </div>
              <div className="text-right">
                <p className="font-mono-num text-sm font-semibold text-white">{item.arriveTime}</p>
                <p className="text-slate-400">{item.destination}</p>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Sisa {item.seatsLeftDemo} kursi simulasi · {item.facilities.join(' · ')}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};

export const MobilityTicketDetailScreen: React.FC = () => {
  const { selectedTicketSchedule, ticketSearchQuery, navigate } = useApp();
  const schedule = selectedTicketSchedule ?? DEMO_TICKET_SCHEDULES[0];

  const isIntl =
    schedule.isInternational || ticketSearchQuery.transportType === 'pesawat-internasional';

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar title="Detail Perjalanan" subtitle={`${schedule.operator} · ${schedule.code}`} />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        <div className="rounded-2xl crystal-glass p-5 space-y-3">
          <p className="text-xs text-violet-300 font-medium">{schedule.cabinClass}</p>
          <h2 className="font-display text-xl font-bold text-white">
            {schedule.origin} → {schedule.destination}
          </h2>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.08] text-xs">
            <div>
              <p className="text-slate-400">Berangkat ({ticketSearchQuery.departDate})</p>
              <p className="font-mono-num text-sm font-semibold text-white mt-0.5">{schedule.departTime}</p>
            </div>
            <div>
              <p className="text-slate-400">Tiba</p>
              <p className="font-mono-num text-sm font-semibold text-white mt-0.5">{schedule.arriveTime}</p>
            </div>
          </div>
          <p className="text-xs text-slate-300 pt-1">
            Fasilitas Simulasi: {schedule.facilities.join(' · ')}
          </p>
        </div>

        {/* International Passport & Visa Reminder */}
        {isIntl && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.08] p-4 space-y-2">
            <div className="flex items-center gap-2 text-amber-200 font-display text-sm font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Pengingat Persyaratan Paspor &amp; Visa</span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed">
              Untuk perjalanan internasional (seperti Amerika Serikat ke Swiss), pastikan paspor masih berlaku minimal 6 bulan dari tanggal kepulangan dan siapkan visa atau otorisasi masuk negara tujuan sesuai ketentuan resmi.
            </p>
            <p className="text-[11px] text-amber-200/90">
              Catatan jujur: Informasi ini hanyalah pengingat statis. JIVLAY tidak memverifikasi persyaratan visa secara langsung.
            </p>
          </div>
        )}

        <div className="rounded-2xl crystal-glass p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-400">
              Total Estimasi ({ticketSearchQuery.passengers} penumpang{ticketSearchQuery.isRoundTrip ? ' · PP' : ''})
            </p>
            <p className="font-mono-num text-xl font-bold text-violet-300 mt-0.5">
              {formatRupiah(
                schedule.pricePerPerson *
                  ticketSearchQuery.passengers *
                  (ticketSearchQuery.isRoundTrip ? 2 : 1)
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-ticket-passenger' })}
            className="min-h-[46px] px-5 rounded-xl aurora-cta text-white text-sm font-semibold"
          >
            Isi Data Penumpang
          </button>
        </div>
      </div>
    </div>
  );
};

export const MobilityTicketPassengerScreen: React.FC = () => {
  const {
    currentUser,
    selectedTicketSchedule,
    ticketSearchQuery,
    confirmDemoTicketBooking,
    navigate,
    setDirtyGuard,
    showToast,
    showDemoUiToCurrentUser,
  } = useApp();

  const schedule = selectedTicketSchedule ?? DEMO_TICKET_SCHEDULES[0];
  const [name, setName] = useState(currentUser.name);
  const [idNumber, setIdNumber] = useState('3174012345670001');
  const [email, setEmail] = useState('raka@jivlay.demo');
  const [phone, setPhone] = useState('0812-0000-1122');

  useEffect(() => {
    setDirtyGuard(Boolean(name.trim() || idNumber.trim()));
    return () => setDirtyGuard(false);
  }, [idNumber, name, setDirtyGuard]);

  const total =
    schedule.pricePerPerson *
    ticketSearchQuery.passengers *
    (ticketSearchQuery.isRoundTrip ? 2 : 1);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !idNumber.trim()) {
      showToast('Lengkapi nama dan nomor identitas/paspor');
      return;
    }
    setDirtyGuard(false);
    confirmDemoTicketBooking({
      name: name.trim(),
      idNumber: idNumber.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
    navigate({ screen: 'mobility-ticket-confirm' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Data Penumpang & Ringkasan"
        subtitle={showDemoUiToCurrentUser ? 'Tahap Simulasi Pembelian Tiket' : 'Konfirmasi Data Penumpang'}
      />
      <form onSubmit={handleConfirm} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        {showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="Tahap frontend ini belum terhubung ke pembayaran nyata. Menekan konfirmasi hanya menerbitkan tiket demo lokal."
          />
        )}

        <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">Nama Lengkap Sesuai Identitas / Paspor</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">Nomor KTP / Paspor (Demo)</label>
            <input
              type="text"
              value={idNumber}
              onChange={(e) => setIdNumber(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">Nomor Telepon</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl crystal-glass p-4 space-y-2">
          <h3 className="font-display text-sm font-semibold text-white">Ringkasan Pemesanan</h3>
          <p className="text-xs text-slate-300">
            {schedule.operator} ({schedule.code}) · {schedule.origin} → {schedule.destination}
          </p>
          <p className="text-xs text-slate-400">
            {ticketSearchQuery.departDate} · {ticketSearchQuery.passengers} penumpang
          </p>
          <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/[0.08]">
            <span>Total Simulasi</span>
            <span className="font-mono-num text-violet-300">{formatRupiah(total)}</span>
          </div>
        </div>

        <button type="submit" className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold">
          {showDemoUiToCurrentUser ? 'Konfirmasi Pemesanan Demo' : 'Konfirmasi Pemesanan Tiket'}
        </button>
      </form>
    </div>
  );
};

export const MobilityTicketConfirmScreen: React.FC = () => {
  const { latestTicketBooking, ticketHistory, navigate, switchTab, activeMainTab, showDemoUiToCurrentUser } = useApp();
  const booking = latestTicketBooking ?? ticketHistory[0];

  if (!booking) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title="Konfirmasi Tiket" />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-6 text-center text-sm text-slate-400">Belum ada tiket tercatat.</div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={showDemoUiToCurrentUser ? 'Konfirmasi Tiket Demo' : 'Konfirmasi Tiket'}
        subtitle={booking.bookingCode}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">
        <div className="rounded-2xl crystal-glass aurora-border-glow p-5 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-blue-300 mx-auto" />
          <h2 className="font-display text-lg font-bold text-white">
            {showDemoUiToCurrentUser ? 'Tiket Demo Lokal Diterbitkan' : 'Tiket Berhasil Diterbitkan'}
          </h2>
          {showDemoUiToCurrentUser && (
            <p className="text-xs text-slate-300 leading-relaxed">
              Ini adalah simulasi tiket frontend. Tidak ada pembayaran nyata yang diproses dan tiket tidak berlaku untuk perjalanan sungguhan.
            </p>
          )}
        </div>

        <div className="rounded-2xl crystal-glass p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-dashed border-white/15 pb-3">
            <div>
              <p className="text-xs text-slate-400">Kode Booking Simulasi</p>
              <p className="font-mono-num text-lg font-bold text-violet-300">{booking.bookingCode}</p>
            </div>
            <span className="text-xs font-semibold text-blue-200">{booking.status}</span>
          </div>
          <p className="font-display text-base font-bold text-white">
            {booking.schedule.origin} → {booking.schedule.destination}
          </p>
          <p className="text-xs text-slate-300">
            {booking.schedule.operator} ({booking.schedule.code}) · {booking.query.departDate} · {booking.schedule.departTime}
          </p>
          <p className="text-xs text-slate-300">
            Penumpang: {booking.passengerName} (<span className="font-mono-num">{booking.passengerIdNumber}</span>)
          </p>
          <p className="font-mono-num text-sm font-bold text-white pt-1">
            Total Demo: {formatRupiah(booking.totalPrice)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-ticket-history' })}
            className="min-h-[46px] rounded-xl crystal-glass text-xs font-semibold text-white"
          >
            Lihat Riwayat Tiket
          </button>
          <button
            type="button"
            onClick={() => switchTab(activeMainTab === 'rider' ? 'rider' : 'customer')}
            className="min-h-[46px] rounded-xl aurora-cta text-xs font-semibold text-white"
          >
            {activeMainTab === 'rider' ? 'Kembali ke Rider' : 'Kembali ke Customer'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const MobilityTicketHistoryScreen: React.FC = () => {
  const { ticketHistory, navigate, showDemoUiToCurrentUser } = useApp();

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={showDemoUiToCurrentUser ? 'Tiket Demo & Riwayat' : 'Tiket & Riwayat Perjalanan'}
        subtitle="Pemesanan tiket dalam JIVLAY Mobility"
        rightSlot={
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-tickets' })}
            className="min-h-[38px] px-2 bg-transparent text-xs font-semibold text-white hover:opacity-80"
          >
            Cari Tiket
          </button>
        }
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-3">
        {showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="Semua e-tiket di halaman ini bersifat simulasi antarmuka lokal."
          />
        )}
        {ticketHistory.map((tb) => (
          <div key={tb.id} className="rounded-2xl crystal-glass p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono-num font-bold text-violet-300">{tb.bookingCode}</span>
              <span className="text-slate-400">{tb.status} · {tb.createdAt}</span>
            </div>
            <p className="font-display text-base font-bold text-white">
              {tb.schedule.origin} → {tb.schedule.destination}
            </p>
            <p className="text-xs text-slate-300">
              {tb.schedule.operator} · {tb.query.departDate} · {tb.passengerName}
            </p>
            <p className="font-mono-num text-sm font-semibold text-white">
              {formatRupiah(tb.totalPrice)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
