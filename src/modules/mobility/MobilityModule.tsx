import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Bike,
  Car,
  Crosshair,
  History,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Radio,
  Star,
  X,
} from 'lucide-react';
import {
  TopBar,
} from '../../components/shared/AppUI';
import { haversineDistanceKm } from '../../components/shared/JivlayMapEngine';
import { formatRupiah } from '../../data/demoData';
import {
  DEFAULT_PRICING_CONFIG,
  type PricingConfig,
  subscribePricingConfig,
} from '../../services/firebaseService';
import { calculateSurgePricing } from '../../utils/surgePricing';
import { reverseGeocodeHumanLabel } from '../../utils/jivlaySound';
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

interface PlaceSuggestion {
  id: string;
  label: string;
  area: string;
  coords: { lat: number; lng: number };
}

const CUSTOMER_POPULAR_DESTINATIONS: PlaceSuggestion[] = [
  {
    id: 'scbd',
    label: 'Kawasan Bisnis SCBD',
    area: 'Jl. Jend. Sudirman',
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
    area: 'Jl. M.H. Thamrin',
    coords: { lat: -6.1936, lng: 106.8219 },
  },
  {
    id: 'kokas',
    label: 'Mall Kota Kasablanka',
    area: 'Jl. Casablanca Raya',
    coords: { lat: -6.2244, lng: 106.8424 },
  },
  {
    id: 'blokm',
    label: 'Taman Literasi Blok M',
    area: 'Jl. Sisingamangaraja',
    coords: { lat: -6.2443, lng: 106.7981 },
  },
  {
    id: 'cgk',
    label: 'Bandara Soekarno-Hatta Terminal 3',
    area: 'Tangerang',
    coords: { lat: -6.1214, lng: 106.6634 },
  },
];

const CustomerBookingOsmMap: React.FC<{
  pickupCoords: { lat: number; lng: number };
  destinationCoords: { lat: number; lng: number } | null;
  onMapPickDestination: (coords: { lat: number; lng: number }) => void;
  onLocateMe: () => void;
}> = ({ pickupCoords, destinationCoords, onMapPickDestination, onLocateMe }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onMapPickDestination);
  onPickRef.current = onMapPickDestination;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;

    const map = L.map(host, {
      center: [pickupCoords.lat, pickupCoords.lng],
      zoom: 15,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (evt: L.LeafletMouseEvent) => {
      onPickRef.current({ lat: evt.latlng.lat, lng: evt.latlng.lng });
    });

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

    // Blue GPS pickup dot (Gojek / Google Maps style)
    const pickupIcon = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center;">
        <div class="jivlay-gps-halo" style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.34);"></div>
        <div style="position:relative;width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(37,99,235,0.7);"></div>
      </div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
    L.marker(pPt, { icon: pickupIcon, zIndexOffset: 700 })
      .addTo(layer)
      .bindTooltip('Titik Penjemputan', { direction: 'top', offset: [0, -14] });

    if (destinationCoords) {
      const dPt: [number, number] = [destinationCoords.lat, destinationCoords.lng];

      L.polyline([pPt, dPt], {
        color: '#2563eb',
        weight: 4,
        opacity: 0.9,
      }).addTo(layer);

      const destIcon = L.divIcon({
        className: 'jivlay-pin-icon-root',
        html: `<div style="position:relative;width:28px;height:34px;display:flex;flex-direction:column;align-items:center;">
          <div style="width:22px;height:22px;border-radius:9999px 9999px 9999px 4px;transform:rotate(-45deg);background:#e11d48;border:2.5px solid #ffffff;box-shadow:0 6px 14px rgba(225,29,72,0.55);display:flex;align-items:center;justify-content:center;">
            <div style="width:7px;height:7px;border-radius:9999px;background:#ffffff;transform:rotate(45deg);"></div>
          </div>
        </div>`,
        iconSize: [28, 34],
        iconAnchor: [14, 30],
      });
      L.marker(dPt, { icon: destIcon, zIndexOffset: 800 })
        .addTo(layer)
        .bindTooltip('Titik Tujuan', { direction: 'top', offset: [0, -24] });

      map.fitBounds(L.latLngBounds([pPt, dPt]), {
        padding: [48, 48],
        maxZoom: 16,
      });
    } else {
      map.setView(pPt, 15, { animate: true });
    }
  }, [
    destinationCoords?.lat,
    destinationCoords?.lng,
    pickupCoords.lat,
    pickupCoords.lng,
  ]);

  const handleRecenter = () => {
    mapRef.current?.setView([pickupCoords.lat, pickupCoords.lng], 15, { animate: true });
    onLocateMe();
  };

  return (
    <div className="relative w-full h-full">
      <div ref={hostRef} className="jivlay-osm-map" />
      <div className="absolute right-3 bottom-3 z-[320] flex flex-col gap-2">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Perbesar peta"
          className="w-10 h-10 rounded-xl bg-[#0b0e24]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Perkecil peta"
          className="w-10 h-10 rounded-xl bg-[#0b0e24]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Pusatkan lokasi GPS saya"
          className="w-10 h-10 rounded-xl bg-[#0b0e24]/90 backdrop-blur-md border border-blue-400/50 text-blue-300 flex items-center justify-center shadow-lg active:scale-95"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const CustomerGojekBooking: React.FC<{
  initialType?: 'ojek' | 'mobil';
  showBack?: boolean;
}> = ({ initialType = 'ojek', showBack = false }) => {
  const {
    activeRide,
    createDemoRide,
    navigate,
    canGoBack,
    goBack,
    setDirtyGuard,
    showToast,
    latestDeviceGps,
    detectedLocationLabel,
    probeDeviceGps,
    settings,
  } = useApp();
  const lang = settings.language;

  const [rideType, setRideType] = useState<'ojek' | 'mobil'>(initialType);
  const [pickup, setPickup] = useState(() => detectedLocationLabel || 'Lokasi Saat Ini');
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number }>(() =>
    latestDeviceGps
      ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
      : { lat: -6.2266, lng: 106.7988 }
  );
  const [destination, setDestination] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [destDropdownOpen, setDestDropdownOpen] = useState(false);
  const [remoteSuggestions, setRemoteSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [gpsPending, setGpsPending] = useState(false);

  // Sync pickup automatically from real GPS on mount / update
  useEffect(() => {
    if (!latestDeviceGps) {
      void probeDeviceGps();
    }
  }, [latestDeviceGps, probeDeviceGps]);

  useEffect(() => {
    if (detectedLocationLabel && (!pickup.trim() || pickup === 'Lokasi Saat Ini')) {
      setPickup(detectedLocationLabel);
    }
  }, [detectedLocationLabel, pickup]);

  useEffect(() => {
    if (latestDeviceGps) {
      setPickupCoords({ lat: latestDeviceGps.lat, lng: latestDeviceGps.lng });
    }
  }, [latestDeviceGps]);

  useEffect(() => {
    setDirtyGuard(Boolean(destination.trim()));
    return () => setDirtyGuard(false);
  }, [destination, setDirtyGuard]);

  // Live place search using OpenStreetMap Nominatim when typing >= 3 chars
  useEffect(() => {
    const query = destination.trim();
    if (!destDropdownOpen || query.length < 3) {
      setRemoteSuggestions([]);
      setSearchingPlace(false);
      return;
    }

    const controller = new AbortController();
    const timer = globalThis.setTimeout(async () => {
      setSearchingPlace(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=id&q=${encodeURIComponent(query)}`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        );
        if (!res.ok) {
          setRemoteSuggestions([]);
          return;
        }
        const data = (await res.json()) as Array<{
          place_id: number;
          display_name: string;
          name?: string;
          lat: string;
          lon: string;
        }>;
        const mapped: PlaceSuggestion[] = data
          .map((item) => {
            const parts = item.display_name.split(',').map((s) => s.trim()).filter(Boolean);
            const label = item.name?.trim() || parts[0] || query;
            const area = parts.slice(1, 3).join(', ') || 'Indonesia';
            return {
              id: `osm-${item.place_id}`,
              label,
              area,
              coords: { lat: Number(item.lat), lng: Number(item.lon) },
            };
          })
          .filter((p) => Number.isFinite(p.coords.lat) && Number.isFinite(p.coords.lng));
        setRemoteSuggestions(mapped);
      } catch {
        setRemoteSuggestions([]);
      } finally {
        setSearchingPlace(false);
      }
    }, 350);

    return () => {
      controller.abort();
      globalThis.clearTimeout(timer);
    };
  }, [destDropdownOpen, destination]);

  const matchingDestinations = useMemo(() => {
    if (remoteSuggestions.length > 0) return remoteSuggestions;
    const q = destination.trim().toLowerCase();
    if (!q) return CUSTOMER_POPULAR_DESTINATIONS;
    const filtered = CUSTOMER_POPULAR_DESTINATIONS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.area.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : CUSTOMER_POPULAR_DESTINATIONS;
  }, [destination, remoteSuggestions]);

  const hasRoute = Boolean(destinationCoords && destination.trim());

  const distanceKm = useMemo(() => {
    if (!destinationCoords) return 0;
    const raw = haversineDistanceKm(pickupCoords, destinationCoords);
    return Math.max(1.0, Number((raw * 1.25).toFixed(1)));
  }, [destinationCoords, pickupCoords]);

  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  useEffect(() => {
    const unsub = subscribePricingConfig(setPricingConfig);
    const timer = globalThis.setInterval(() => setNowTick(new Date()), 30000);
    return () => {
      unsub();
      globalThis.clearInterval(timer);
    };
  }, []);

  const baseFare = useMemo(() => {
    if (!hasRoute) return 0;
    const perKm = rideType === 'ojek' ? pricingConfig.ojekMotorPerKm : pricingConfig.ojekMobilPerKm;
    const minFare = rideType === 'ojek' ? pricingConfig.ojekMotorBaseFare : pricingConfig.ojekMobilBaseFare;
    const tripFare = Math.max(minFare, Math.round((minFare * 0.5 + distanceKm * perKm) / 500) * 500);
    return tripFare + Math.max(0, pricingConfig.serviceFeeFlat);
  }, [distanceKm, hasRoute, pricingConfig, rideType]);

  const activeSurge = useMemo(
    () => calculateSurgePricing(baseFare, pricingConfig.surgeSlots, nowTick, pricingConfig.commissionPercent),
    [baseFare, nowTick, pricingConfig.commissionPercent, pricingConfig.surgeSlots]
  );

  const etaMinutes = hasRoute ? Math.max(4, Math.round(distanceKm * (rideType === 'ojek' ? 2.4 : 3.2))) : 0;

  const handleCaptureGps = async () => {
    setGpsPending(true);
    const fix = await probeDeviceGps();
    if (fix) {
      setPickupCoords({ lat: fix.lat, lng: fix.lng });
      const label = await reverseGeocodeHumanLabel(fix.lat, fix.lng);
      setPickup(label);
    }
    setGpsPending(false);
  };

  const handleMapPickDestination = async (coords: { lat: number; lng: number }) => {
    setDestinationCoords(coords);
    setDestDropdownOpen(false);
    const label = await reverseGeocodeHumanLabel(coords.lat, coords.lng);
    setDestination(label === 'Lokasi Saat Ini' ? 'Titik Pilihan Peta' : label);
  };

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup.trim()) {
      showToast('Tunggu lokasi penjemputan terdeteksi');
      return;
    }
    if (!destination.trim() || !destinationCoords) {
      showToast('Pilih titik tujuan terlebih dahulu');
      setDestDropdownOpen(true);
      return;
    }
    setDirtyGuard(false);
    createDemoRide({
      type: rideType,
      pickup: pickup.trim(),
      destination: destination.trim(),
      pickupCoords,
      destinationCoords,
      vehicleLabel: rideType === 'ojek' ? 'JIVLAY Motor' : 'JIVLAY Mobil',
      estimatedFare: activeSurge.finalFare,
      normalFare: activeSurge.normalFare,
      surgePercent: activeSurge.percentage,
      surgeLabel: activeSurge.customerLabel,
      surgeBonus: activeSurge.bonusAmount,
      distanceKm,
      etaMinutes,
    });
    navigate({ screen: 'mobility-ride-active' });
  };

  return (
    <form
      onSubmit={handleBook}
      className="relative w-full h-full flex flex-col overflow-hidden bg-[#070a1c]"
    >
      {/* Compact Header */}
      <header className="shrink-0 z-30 pt-safe pl-safe pr-safe bg-[#090d24]/92 backdrop-blur-md border-b border-white/[0.08]">
        <div className="w-full h-14 px-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {showBack && canGoBack && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Kembali"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-white hover:opacity-80 active:scale-95 shrink-0"
              >
                <ArrowLeft className={`w-5 h-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            )}
            <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {pickText(lang, 'Pesan Perjalanan', 'Book a Ride', 'احجز رحلة')}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Motor / Mobil segmented switch */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-white/[0.06] border border-white/10">
              <button
                type="button"
                onClick={() => setRideType('ojek')}
                aria-label="Ojek Motor"
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                  rideType === 'ojek' ? 'bg-blue-500 text-white' : 'text-slate-300'
                }`}
              >
                <Bike className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Motor</span>
              </button>
              <button
                type="button"
                onClick={() => setRideType('mobil')}
                aria-label="Mobil"
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                  rideType === 'mobil' ? 'bg-blue-500 text-white' : 'text-slate-300'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Mobil</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-history' })}
              className="min-h-[38px] px-2.5 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/[0.08] flex items-center gap-1.5"
            >
              <History className="w-4 h-4 text-cyan-300" />
              <span className="hidden sm:inline">{pickText(lang, 'Riwayat', 'History', 'السجل')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active ride slim callout if any */}
      {activeRide && (
        <button
          type="button"
          onClick={() => navigate({ screen: 'mobility-ride-active' })}
          className="shrink-0 z-20 mx-3.5 mt-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2 flex items-center justify-between gap-2 text-left"
        >
          <span className="text-xs font-semibold text-emerald-100 truncate">
            {activeRide.status} · {activeRide.destination}
          </span>
          <span className="text-xs font-bold text-emerald-300 shrink-0">Pantau</span>
        </button>
      )}

      {/* EXACTLY 2 BOXES: Titik Penjemputan (GPS) & Titik Tujuan */}
      <div className="shrink-0 relative z-30 px-3.5 sm:px-5 pt-3 pb-2.5 bg-[#070a1c]">
        <div className="rounded-2xl bg-[#0e1330] border border-white/12 p-3 shadow-lg">
          <div className="relative space-y-2.5">
            {/* Vertical connector line */}
            <div
              aria-hidden="true"
              className="absolute left-[13px] top-[26px] bottom-[26px] w-[2px] border-l-2 border-dotted border-white/25"
            />

            {/* Box 1: Titik Penjemputan (otomatis dari GPS) */}
            <div className="relative flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="w-7 h-7 shrink-0 rounded-full bg-blue-500/20 flex items-center justify-center z-10"
              >
                <span className="w-3 h-3 rounded-full bg-blue-500 border-2 border-white shadow-[0_0_8px_rgba(59,130,246,0.85)]" />
              </span>
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="Titik Penjemputan (GPS otomatis)"
                  aria-label="Titik Penjemputan"
                  className="w-full min-h-[46px] pl-3.5 pr-11 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-400"
                />
                <button
                  type="button"
                  onClick={() => void handleCaptureGps()}
                  disabled={gpsPending}
                  aria-label="Perbarui titik penjemputan dari GPS"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-blue-300"
                >
                  <Crosshair className={`w-4 h-4 ${gpsPending ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Box 2: Titik Tujuan */}
            <div className="relative flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="w-7 h-7 shrink-0 rounded-full bg-rose-500/20 flex items-center justify-center z-10"
              >
                <MapPin className="w-4 h-4 text-rose-400" />
              </span>
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={destination}
                  onFocus={() => setDestDropdownOpen(true)}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    setDestDropdownOpen(true);
                  }}
                  placeholder="Titik Tujuan — mau ke mana?"
                  aria-label="Titik Tujuan"
                  className="w-full min-h-[46px] pl-3.5 pr-10 rounded-xl bg-white/[0.07] border border-rose-400/30 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-400"
                />
                {destination && (
                  <button
                    type="button"
                    onClick={() => {
                      setDestination('');
                      setDestinationCoords(null);
                      setDestDropdownOpen(true);
                    }}
                    aria-label="Hapus titik tujuan"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Floating autocomplete list when typing/focusing Titik Tujuan */}
          {destDropdownOpen && (
            <div className="mt-2.5 rounded-xl bg-[#090d24] border border-white/15 max-h-52 overflow-y-auto divide-y divide-white/[0.06]">
              <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-slate-400 sticky top-0 bg-[#090d24]">
                <span>{searchingPlace ? 'Mencari lokasi...' : 'Pilih titik tujuan'}</span>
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
                  className="w-full px-3 py-2.5 hover:bg-white/[0.07] text-left flex items-center gap-2.5 text-xs"
                >
                  <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{place.label}</p>
                    <p className="text-[11px] text-slate-400 truncate">{place.area}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LARGE INTERACTIVE MAP */}
      <div className="relative flex-1 min-h-[240px] w-full overflow-hidden">
        <CustomerBookingOsmMap
          pickupCoords={pickupCoords}
          destinationCoords={destinationCoords}
          onMapPickDestination={(coords) => {
            void handleMapPickDestination(coords);
          }}
          onLocateMe={() => {
            void handleCaptureGps();
          }}
        />
        {!destinationCoords && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[310] rounded-full bg-[#090d24]/85 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-[11px] text-slate-200 whitespace-nowrap shadow-lg">
            Ketuk peta atau ketik Titik Tujuan
          </div>
        )}
      </div>

      {/* BOTTOM STRIP: Jarak, Harga & Tombol Pesan Sekarang */}
      <div className="shrink-0 z-30 bg-[#090d24]/96 backdrop-blur-xl border-t border-white/12 px-4 sm:px-5 pt-3 pb-[calc(4.5rem+var(--safe-bottom,0px))] lg:pb-5 pl-safe pr-safe space-y-2.5 shadow-[0_-10px_32px_rgba(0,0,0,0.45)]">
        {hasRoute && activeSurge.isActive && (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] text-amber-100 font-semibold text-center">
            {activeSurge.customerLabel}
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[11px] text-slate-400">Jarak</p>
            <p className="font-mono-num text-sm sm:text-base font-bold text-white">
              {hasRoute ? `${distanceKm} km` : '—'}
              {hasRoute && (
                <span className="ml-1.5 text-xs font-normal text-slate-400">
                  · {etaMinutes} mnt
                </span>
              )}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-400">Harga</p>
            <p className="font-mono-num text-base sm:text-lg font-bold text-emerald-300 flex items-center justify-end gap-1.5">
              {hasRoute && activeSurge.isActive && (
                <span className="line-through text-xs font-normal text-slate-400">
                  {formatRupiah(activeSurge.normalFare)}
                </span>
              )}
              <span>{hasRoute ? formatRupiah(activeSurge.finalFare) : '—'}</span>
            </p>
          </div>
        </div>

        <button
          type="submit"
          className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm sm:text-base font-bold tracking-wide active:scale-[0.99] transition-transform"
        >
          Pesan Sekarang
        </button>
      </div>
    </form>
  );
};

export const MobilityHubScreen: React.FC = () => {
  return <CustomerGojekBooking initialType="ojek" showBack={false} />;
};

export const MobilityRideScreen: React.FC<{ initialType?: 'ojek' | 'mobil' }> = ({
  initialType = 'ojek',
}) => {
  return <CustomerGojekBooking initialType={initialType} showBack />;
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

  const steps = ['Mencari Pengemudi', 'Menuju Jemput', 'Dalam Perjalanan', 'Selesai'];
  const stepIdx = Math.max(0, steps.indexOf(ride.status));
  const isCompleted = ride.status === 'Selesai';

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar title="Status Perjalanan" subtitle={ride.vehicleLabel} />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">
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

        {/* Peta & Monitor Lokasi Driver */}
        <div className="rounded-2xl crystal-glass overflow-hidden border border-white/15">
          <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.03]">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Radio
                className={`w-4 h-4 ${
                  rtdbDriverLoc ? 'text-emerald-400 animate-pulse' : 'text-cyan-300'
                }`}
              />
              <span>Peta &amp; Lokasi Driver</span>
            </div>
            <span className="font-mono-num text-[10px] text-cyan-300">
              {rtdbDriverLoc
                ? 'Lokasi driver langsung'
                : 'Menunggu lokasi driver'}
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
              Informasi Driver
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
              Estimasi Tarif: {formatRupiah(ride.estimatedFare)}
            </p>
          </div>
        </div>

        {!isCompleted ? (
          <button
            type="button"
            onClick={() => advanceRideStatus(ride.id)}
            className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
          >
            Perbarui Status Perjalanan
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
              placeholder="Tulis ulasan perjalanan Anda (opsional)..."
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
    latestDeviceGps,
    probeDeviceGps,
  } = useApp();
  const [address, setAddress] = useState('Jl. Senopati No. 48, Jakarta Selatan');
  const [gpsPending, setGpsPending] = useState(false);
  const [selectedMenu, setSelectedMenu] = useState([
    { id: 'f1', name: 'Nasi Ayam Bakar Madu', price: 42000, qty: 1 },
    { id: 'f2', name: 'Es Kopi Susu Aurora', price: 28000, qty: 1 },
    { id: 'f3', name: 'Matcha Latte Dingin', price: 34000, qty: 0 },
  ]);

  const deliveryFee = LOGISTICS_SERVICES.food.baseFare;
  const total = useMemo(
    () => selectedMenu.reduce((sum, item) => sum + item.price * item.qty, 0) + deliveryFee,
    [deliveryFee, selectedMenu]
  );

  const handleCaptureGps = async () => {
    setGpsPending(true);
    const fix = await probeDeviceGps();
    if (fix) {
      const label = await reverseGeocodeHumanLabel(fix.lat, fix.lng);
      setAddress(label);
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
      pickup: 'Dapur Nusantara Kemang',
      destination: address,
      estimatedTotal: total,
      gpsCoordinatesLabel: latestDeviceGps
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
        subtitle="Pesan & Antar Kuliner"
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">

        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-emerald-100 space-y-0.5">
              <p className="font-semibold">Lokasi Pengantaran Otomatis</p>
              <p className="text-[11px] text-emerald-200/80">
                {latestDeviceGps
                  ? 'Titik lokasi perangkat aktif'
                  : 'Gunakan lokasi otomatis untuk pengantaran akurat'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={gpsPending}
              className="min-h-[38px] px-3 rounded-xl bg-emerald-500/25 border border-emerald-300/40 text-xs font-semibold text-white"
            >
              {gpsPending ? 'Mencari...' : 'Perbarui Lokasi'}
            </button>
        </div>

        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">
            Menu Tersedia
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
            <span>Total Biaya (Termasuk Ongkir)</span>
            <span className="font-mono-num text-violet-300">{formatRupiah(total)}</span>
          </div>
        </div>

        <button type="submit" className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold">
          Pesan JIVLAY Food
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
    latestDeviceGps,
    detectedLocationLabel,
    probeDeviceGps,
  } = useApp();

  const [serviceId, setServiceId] = useState<Exclude<LogisticsServiceId, 'food'>>(mode);
  const spec = LOGISTICS_SERVICES[serviceId];

  const [pickup, setPickup] = useState(() => detectedLocationLabel || 'Lokasi Saat Ini');
  const [destination, setDestination] = useState('');
  const [itemTitle, setItemTitle] = useState(spec.defaultItemTitle);
  const [weightKg, setWeightKg] = useState(spec.defaultWeightKg);
  const [gpsPending, setGpsPending] = useState(false);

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
    if (fix && detectedLocationLabel) {
      setPickup(detectedLocationLabel);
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
      gpsCoordinatesLabel: latestDeviceGps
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
        subtitle={spec.capacityLabel}
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">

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
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-pink-200">
              Tujuan Penerima
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Mau kirim ke mana?"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-white/[0.06] border border-pink-400/25 text-sm text-white placeholder:text-slate-400"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-cyan-200">
                Titik Jemput Barang
              </label>
              <button
                type="button"
                onClick={() => void handleCaptureGps()}
                disabled={gpsPending}
                className="text-[11px] font-semibold text-cyan-300 hover:text-white"
              >
                {gpsPending ? 'Mencari...' : 'Perbarui Lokasi'}
              </button>
            </div>
            <input
              type="text"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="Titik jemput otomatis dari lokasi Anda"
              className="w-full min-h-[48px] px-3.5 rounded-xl bg-white/[0.06] border border-cyan-400/25 text-sm text-white placeholder:text-slate-400"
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
            Estimasi Tarif
          </span>
          <span className="font-mono-num text-lg font-bold text-violet-300">{formatRupiah(fare)}</span>
        </div>

        <button type="submit" className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold">
          Pesan {spec.brandTitle}
        </button>
      </form>
    </div>
  );
};

export const MobilityHistoryScreen: React.FC = () => {
  const {
    liveRideHistory,
    liveFoodCourierHistory,
  } = useApp();

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Riwayat Perjalanan"
        subtitle="Daftar perjalanan dan pesanan Anda"
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-5">
        <section className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-300">Ojek &amp; Mobil</h2>
          {liveRideHistory.length === 0 ? (
            <div className="rounded-2xl crystal-glass p-4 text-xs text-slate-400">
              Tidak ada pesanan
            </div>
          ) : (
            liveRideHistory.map((r) => (
              <div key={r.id} className="rounded-2xl crystal-glass p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-violet-300">
                    {r.vehicleLabel}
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
          {liveFoodCourierHistory.length === 0 ? (
            <div className="rounded-2xl crystal-glass p-4 text-xs text-slate-400">
              Tidak ada pesanan
            </div>
          ) : (
            liveFoodCourierHistory.map((fc) => (
              <div key={fc.id} className="rounded-2xl crystal-glass p-4 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-pink-300">
                    {fc.serviceName} · {fc.status}
                  </span>
                  <span className="text-slate-400">{fc.createdAt}</span>
                </div>
                <p className="text-sm font-semibold text-white">{fc.title}</p>
                <p className="text-xs text-slate-400">
                  {fc.pickup} → {fc.destination}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    {fc.gpsCoordinatesLabel
                      ? `Lokasi GPS (${fc.gpsCoordinatesLabel})`
                      : 'Pengiriman terdaftar'}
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
