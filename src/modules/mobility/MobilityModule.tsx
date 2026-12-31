import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Crosshair,
  Layers,
  LocateFixed,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Plus,
  Radio,
  Star,
  User,
  Wallet,
  X,
} from 'lucide-react';
import cardMotorImg from '../../assets/images/service-cards/motor.png';
import cardJivFoodImg from '../../assets/images/service-cards/jivfood.png';
import cardJivKurirImg from '../../assets/images/service-cards/jivkurir.png';
import cardMobilLImg from '../../assets/images/service-cards/mobil_l.png';
import cardMobilXlImg from '../../assets/images/service-cards/mobil_xl.png';
import cardPickupBakImg from '../../assets/images/service-cards/pickup_bak.png';
import cardPickupBoxImg from '../../assets/images/pickup_box_card_v2_1798645084719.jpg';
import cardMobilVanImg from '../../assets/images/service-cards/mobil_van.png';
import cardEngkelImg from '../../assets/images/service-cards/engkel.png';
import cardElfImg from '../../assets/images/service-cards/elf.png';
import payCashImg from '../../assets/images/pay_icon_cash_1797844497922.jpg';
import payJivpayImg from '../../assets/images/pay_icon_jivpay_1797844498432.jpg';
import {
  TopBar,
} from '../../components/shared/AppUI';
import {
  BankBuildingIcon,
  BcaLogo,
  BniLogo,
  BriLogo,
  DanaLogo,
  MandiriLogo,
  OvoLogo,
  type PaymentBrandId,
  QrisLogo,
  ShopeePayLogo,
} from '../../components/shared/PaymentBrandLogos';
import { haversineDistanceKm } from '../../components/shared/JivlayMapEngine';
import { formatRupiah } from '../../data/demoData';
import {
  DEFAULT_PRICING_CONFIG,
  type PricingConfig,
  subscribePricingConfig,
} from '../../services/firebaseService';
import {
  NON_CASH_UNAVAILABLE_MESSAGE,
  isCashPaymentMethod,
  isMidtransPaymentConnected,
} from '../../utils/paymentGateway';
import { calculateSurgePricing } from '../../utils/surgePricing';
import { reverseGeocodeHumanLabel } from '../../utils/jivlaySound';
import { buildWhatsappUrl } from '../../utils/whatsapp';
import {
  DriverRtdbLocation,
  subscribeDriverLocationFromRtdb,
} from '../../services/gpsNavigationService';
import {
  LOGISTICS_SERVICES,
  LogisticsServiceId,
} from '../../state/operationalMode';
import { useApp } from '../../state/AppContext';
import type { DriverPaymentMethod } from '../../types/jivlay';

type FuturisticVehicleId =
  | 'motor'
  | 'jivfood'
  | 'jivkurir'
  | 'mobil_l'
  | 'mobil_xl'
  | 'pickup_bak'
  | 'pickup_box'
  | 'mobil_van'
  | 'engkel'
  | 'van_besar';

type PaymentOptionId = 'cash' | 'qris' | 'bank_transfer' | 'ewallet' | 'jivpay';

interface PaymentOptionConfig {
  id: PaymentOptionId;
  method: DriverPaymentMethod;
  title: string;
  subtitle: string;
  ctaSuffix: string;
  image?: string;
}

const PAYMENT_OPTIONS: PaymentOptionConfig[] = [
  {
    id: 'cash',
    method: 'Tunai',
    title: 'Tunai / Cash',
    subtitle: 'Bayar langsung ke Partner',
    ctaSuffix: 'Bayar Tunai',
    image: payCashImg,
  },
  {
    id: 'bank_transfer',
    method: 'Transfer Bank',
    title: 'Transfer Bank',
    subtitle: 'BCA, Mandiri, BRI, BNI',
    ctaSuffix: 'Transfer Bank',
  },
  {
    id: 'ewallet',
    method: 'E-Wallet',
    title: 'E-Wallet',
    subtitle: 'QRIS, OVO, ShopeePay, DANA',
    ctaSuffix: 'E-Wallet',
  },
  {
    id: 'jivpay',
    method: 'Saldo JIVPay',
    title: 'Saldo JIVPay',
    subtitle: 'Belum tersedia · Gunakan Tunai',
    ctaSuffix: 'Saldo JIVPay',
    image: payJivpayImg,
  },
];

const PAYMENT_BRAND_LABELS: Record<PaymentBrandId, string> = {
  qris: 'QRIS',
  bank_transfer: 'Transfer Bank',
  bca: 'Bank BCA',
  bri: 'Bank BRI',
  bni: 'Bank BNI',
  mandiri: 'Bank Mandiri',
  ewallet: 'E-Wallet',
  ovo: 'OVO',
  dana: 'DANA',
  shopeepay: 'ShopeePay',
  jivpay: 'Saldo JIVPay',
};

interface FuturisticVehicleOption {
  id: FuturisticVehicleId;
  group: 'motor' | 'service' | 'vehicle';
  label: string;
  adminLabel: string;
  capacity: string;
  image: string;
  bgImage: string;
  imgFilterClass?: string;
  rideType: 'ojek' | 'mobil';
  fareMultiplier: number;
  baseExtra: number;
  etaFactor: number;
}

const VEHICLE_PRICE_TIER_ORDER: FuturisticVehicleId[] = [
  'motor',
  'jivfood',
  'jivkurir',
  'mobil_l',
  'mobil_xl',
  'pickup_bak',
  'pickup_box',
  'mobil_van',
  'engkel',
  'van_besar',
];

const FUTURISTIC_VEHICLES: FuturisticVehicleOption[] = [
  {
    id: 'motor',
    group: 'motor',
    label: 'Motor',
    adminLabel: 'JIVLAY Motor',
    capacity: '1 Orang',
    image: cardMotorImg,
    bgImage: cardMotorImg,
    rideType: 'ojek',
    fareMultiplier: 1,
    baseExtra: 0,
    etaFactor: 2.3,
  },
  {
    id: 'mobil_l',
    group: 'vehicle',
    label: 'Mobil L',
    adminLabel: 'JIVLAY Mobil L',
    capacity: '4 Orang',
    image: cardMobilLImg,
    bgImage: cardMobilLImg,
    rideType: 'mobil',
    fareMultiplier: 1.25,
    baseExtra: 4000,
    etaFactor: 3.1,
  },
  {
    id: 'jivfood',
    group: 'service',
    label: 'JIVFood',
    adminLabel: 'JIVFood',
    capacity: '',
    image: cardJivFoodImg,
    bgImage: cardJivFoodImg,
    rideType: 'ojek',
    fareMultiplier: 1,
    baseExtra: 4000,
    etaFactor: 3.5,
  },
  {
    id: 'jivkurir',
    group: 'service',
    label: 'JIVKurir',
    adminLabel: 'JIVKurir',
    capacity: '',
    image: cardJivKurirImg,
    bgImage: cardJivKurirImg,
    rideType: 'ojek',
    fareMultiplier: 1.05,
    baseExtra: 5000,
    etaFactor: 3.2,
  },
  {
    id: 'mobil_xl',
    group: 'vehicle',
    label: 'Mobil XL',
    adminLabel: 'JIVLAY Mobil XL',
    capacity: '6 Orang',
    image: cardMobilXlImg,
    bgImage: cardMobilXlImg,
    rideType: 'mobil',
    fareMultiplier: 1.55,
    baseExtra: 10000,
    etaFactor: 3.3,
  },
  {
    id: 'pickup_bak',
    group: 'vehicle',
    label: 'Pickup Bak',
    adminLabel: 'JIVLAY Pickup Bak Kecil',
    capacity: '800 kg',
    image: cardPickupBakImg,
    bgImage: cardPickupBakImg,
    rideType: 'mobil',
    fareMultiplier: 1.8,
    baseExtra: 18000,
    etaFactor: 3.8,
  },
  {
    id: 'pickup_box',
    group: 'vehicle',
    label: 'Pickup Box',
    adminLabel: 'JIVLAY Pickup Box Kecil',
    capacity: '800 kg',
    image: cardPickupBoxImg,
    bgImage: cardPickupBoxImg,
    rideType: 'mobil',
    fareMultiplier: 1.95,
    baseExtra: 24000,
    etaFactor: 3.9,
  },
  {
    id: 'mobil_van',
    group: 'vehicle',
    label: 'Mobil Van',
    adminLabel: 'JIVLAY Mobil Van',
    capacity: 'Gran Max tertutup 600 kg',
    image: cardMobilVanImg,
    bgImage: cardMobilVanImg,
    rideType: 'mobil',
    fareMultiplier: 2.1,
    baseExtra: 30000,
    etaFactor: 3.8,
  },
  {
    id: 'van_besar',
    group: 'vehicle',
    label: 'Elf',
    adminLabel: 'JIVLAY Elf 12 Orang',
    capacity: '12 Orang',
    image: cardElfImg,
    bgImage: cardElfImg,
    rideType: 'mobil',
    fareMultiplier: 2.8,
    baseExtra: 58000,
    etaFactor: 4.2,
  },
  {
    id: 'engkel',
    group: 'vehicle',
    label: 'Engkel',
    adminLabel: 'JIVLAY Engkel',
    capacity: '2 Ton',
    image: cardEngkelImg,
    bgImage: cardEngkelImg,
    rideType: 'mobil',
    fareMultiplier: 2.6,
    baseExtra: 48000,
    etaFactor: 4.5,
  },
];

interface PlaceSuggestion {
  id: string;
  label: string;
  area: string;
  coords: { lat: number; lng: number };
}

const DEFAULT_MAP_CENTER = { lat: -6.2088, lng: 106.8456 };

const CUSTOMER_POPULAR_DESTINATIONS: PlaceSuggestion[] = [
  {
    id: 'monas',
    label: 'Monumen Nasional (Monas)',
    area: 'Gambir, Jakarta Pusat',
    coords: { lat: -6.1754, lng: 106.8272 },
  },
  {
    id: 'scbd',
    label: 'Kawasan Bisnis SCBD',
    area: 'Jl. Jend. Sudirman, Jakarta Selatan',
    coords: { lat: -6.2248, lng: 106.8114 },
  },
  {
    id: 'senayan',
    label: 'Stasiun MRT Senayan',
    area: 'Jl. Jend. Sudirman, Jakarta Selatan',
    coords: { lat: -6.2266, lng: 106.7988 },
  },
  {
    id: 'hi',
    label: 'Bundaran HI & Plaza Indonesia',
    area: 'Jl. M.H. Thamrin, Jakarta Pusat',
    coords: { lat: -6.1936, lng: 106.8219 },
  },
  {
    id: 'gambir',
    label: 'Stasiun Gambir',
    area: 'Jakarta Pusat',
    coords: { lat: -6.1767, lng: 106.8306 },
  },
  {
    id: 'kokas',
    label: 'Mall Kota Kasablanka',
    area: 'Jl. Casablanca Raya, Jakarta Selatan',
    coords: { lat: -6.2244, lng: 106.8424 },
  },
  {
    id: 'bekasi-smb',
    label: 'Summarecon Mall Bekasi',
    area: 'Bekasi Utara, Kota Bekasi',
    coords: { lat: -6.2261, lng: 107.0012 },
  },
  {
    id: 'blokm',
    label: 'Taman Literasi Blok M',
    area: 'Jl. Sisingamangaraja, Jakarta Selatan',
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
  pickupCoords: { lat: number; lng: number } | null;
  destinationCoords: { lat: number; lng: number } | null;
  defaultCenter?: { lat: number; lng: number };
  pinMode?: 'pickup' | 'destination';
  onDragPickup: (coords: { lat: number; lng: number }) => void;
  onDragDestination?: (coords: { lat: number; lng: number }) => void;
  onMapTap?: (coords: { lat: number; lng: number }) => void;
  onLocateMe?: () => void;
  compact?: boolean;
  onOpenFullMap?: () => void;
  showPickupDragHint?: boolean;
  focusOnlyPickup?: boolean;
}> = ({
  pickupCoords,
  destinationCoords,
  defaultCenter = DEFAULT_MAP_CENTER,
  pinMode = 'pickup',
  onDragPickup,
  onDragDestination,
  onMapTap,
  onLocateMe,
  compact = false,
  onOpenFullMap,
  showPickupDragHint = false,
  focusOnlyPickup = false,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const skipNextFitRef = useRef(false);
  const onDragPickupRef = useRef(onDragPickup);
  const onDragDestRef = useRef(onDragDestination);
  const onMapTapRef = useRef(onMapTap);
  onDragPickupRef.current = onDragPickup;
  onDragDestRef.current = onDragDestination;
  onMapTapRef.current = onMapTap;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;

    const initialCenter = pickupCoords ?? destinationCoords ?? defaultCenter;
    const map = L.map(host, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: compact ? 13 : pickupCoords ? 16 : 13,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (evt: L.LeafletMouseEvent) => {
      skipNextFitRef.current = true;
      if (onMapTapRef.current) {
        onMapTapRef.current({ lat: evt.latlng.lat, lng: evt.latlng.lng });
      }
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
  }, [compact]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const pPt: [number, number] | null = pickupCoords ? [pickupCoords.lat, pickupCoords.lng] : null;
    const dPt: [number, number] | null = destinationCoords
      ? [destinationCoords.lat, destinationCoords.lng]
      : null;

    if (pPt && dPt) {
      L.polyline([pPt, dPt], {
        color: '#4f46e5',
        weight: 4.5,
        opacity: 0.9,
      }).addTo(layer);
    }

    if (pPt) {
      const pickupIcon = L.divIcon({
        className: 'jivlay-pin-icon-root',
        html: `<div style="position:relative;width:44px;height:54px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;cursor:grab;">
          ${
            showPickupDragHint
              ? `<div style="margin-bottom:3px;padding:2px 8px;border-radius:9999px;background:#1d4ed8;color:#ffffff;font-size:10px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(29,78,216,0.45);">Geser Pin</div>`
              : ''
          }
          <div style="position:relative;width:30px;height:30px;border-radius:9999px 9999px 9999px 4px;transform:rotate(-45deg);background:linear-gradient(135deg,#2563eb,#06b6d4);border:3px solid #ffffff;box-shadow:0 6px 18px rgba(37,99,235,0.55);display:flex;align-items:center;justify-content:center;">
            <div style="width:9px;height:9px;border-radius:9999px;background:#ffffff;transform:rotate(45deg);"></div>
          </div>
          <div style="width:10px;height:4px;border-radius:9999px;background:rgba(15,23,42,0.35);margin-top:1px;"></div>
        </div>`,
        iconSize: [44, 54],
        iconAnchor: [22, 50],
      });
      const pickupMarker = L.marker(pPt, {
        icon: pickupIcon,
        draggable: true,
        autoPan: true,
        zIndexOffset: 850,
      }).addTo(layer);

      pickupMarker.bindTooltip(
        showPickupDragHint ? 'Geser untuk atur titik jemput' : 'Titik Jemput (bisa digeser)',
        { direction: 'top', offset: [0, -48] }
      );

      pickupMarker.on('dragend', () => {
        const ll = pickupMarker.getLatLng();
        skipNextFitRef.current = true;
        onDragPickupRef.current({ lat: ll.lat, lng: ll.lng });
      });
    }

    if (dPt) {
      const destIcon = L.divIcon({
        className: 'jivlay-pin-icon-root',
        html: `<div style="position:relative;width:34px;height:42px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;cursor:grab;">
          <div style="width:26px;height:26px;border-radius:9999px 9999px 9999px 4px;transform:rotate(-45deg);background:linear-gradient(135deg,#ec4899,#7c3aed);border:2.5px solid #ffffff;box-shadow:0 6px 18px rgba(124,58,237,0.5);display:flex;align-items:center;justify-content:center;">
            <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;transform:rotate(45deg);"></div>
          </div>
          <div style="width:9px;height:3.5px;border-radius:9999px;background:rgba(15,23,42,0.3);margin-top:1px;"></div>
        </div>`,
        iconSize: [34, 42],
        iconAnchor: [17, 38],
      });
      const destMarker = L.marker(dPt, {
        icon: destIcon,
        draggable: Boolean(onDragDestRef.current),
        autoPan: true,
        zIndexOffset: 800,
      }).addTo(layer);

      destMarker.bindTooltip('Tujuan (bisa digeser)', { direction: 'top', offset: [0, -34] });

      destMarker.on('dragend', () => {
        if (!onDragDestRef.current) return;
        const ll = destMarker.getLatLng();
        skipNextFitRef.current = true;
        onDragDestRef.current({ lat: ll.lat, lng: ll.lng });
      });
    }

    if (skipNextFitRef.current) {
      skipNextFitRef.current = false;
      return;
    }

    if (focusOnlyPickup && pPt) {
      map.setView(pPt, 16, { animate: true });
    } else if (pPt && dPt) {
      map.fitBounds(L.latLngBounds([pPt, dPt]), {
        padding: compact ? [28, 28] : [56, 56],
        maxZoom: 16,
      });
    } else if (pPt) {
      map.setView(pPt, compact ? 14 : 16, { animate: true });
    } else if (dPt) {
      map.setView(dPt, compact ? 14 : 15, { animate: true });
    } else {
      map.setView([defaultCenter.lat, defaultCenter.lng], compact ? 12 : 13, { animate: false });
    }
  }, [
    compact,
    defaultCenter.lat,
    defaultCenter.lng,
    destinationCoords?.lat,
    destinationCoords?.lng,
    focusOnlyPickup,
    pickupCoords?.lat,
    pickupCoords?.lng,
    pinMode,
    showPickupDragHint,
  ]);

  const handleRecenter = () => {
    if (pickupCoords) {
      mapRef.current?.setView([pickupCoords.lat, pickupCoords.lng], 16, { animate: true });
    } else if (onLocateMe) {
      onLocateMe();
    } else {
      mapRef.current?.setView([defaultCenter.lat, defaultCenter.lng], 13, { animate: true });
    }
  };

  return (
    <div className="relative w-full h-full bg-[#eef2f9]">
      <div ref={hostRef} className="jivlay-osm-map" style={{ background: '#eef2f9' }} />
      {compact ? (
        onOpenFullMap && (
          <button
            type="button"
            onClick={onOpenFullMap}
            className="absolute right-3 bottom-3 z-[320] min-h-[36px] px-3.5 rounded-xl bg-white/95 hover:bg-white text-slate-900 border border-slate-200/90 shadow-[0_6px_18px_rgba(15,23,42,0.14)] text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
            <span>Lihat Peta</span>
          </button>
        )
      ) : (
        <div className="absolute right-3 bottom-4 z-[320] flex flex-col gap-2">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Perbesar peta"
            className="w-11 h-11 rounded-xl bg-white/95 hover:bg-white border border-slate-200 text-slate-800 flex items-center justify-center shadow-lg active:scale-95"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Perkecil peta"
            className="w-11 h-11 rounded-xl bg-white/95 hover:bg-white border border-slate-200 text-slate-800 flex items-center justify-center shadow-lg active:scale-95"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            aria-label="Pusatkan pin titik jemput"
            className="w-11 h-11 rounded-xl bg-white/95 hover:bg-white border border-indigo-200 text-indigo-600 flex items-center justify-center shadow-lg active:scale-95"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

const CustomerGojekBooking: React.FC = () => {
  const {
    activeRide,
    createDemoRide,
    navigate,
    resetToRoute,
    setDirtyGuard,
    showToast,
    probeDeviceGps,
    currentUser,
    jivpayBalance,
  } = useApp();

  const [selectedVehicleId, setSelectedVehicleId] = useState<FuturisticVehicleId | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<PaymentOptionId | null>('cash');
  const [previewPaymentBrand, setPreviewPaymentBrand] = useState<PaymentBrandId | null>(null);
  const [midtransNoticeAction, setMidtransNoticeAction] = useState<'bayar' | 'topup' | null>(null);

  useEffect(() => {
    setMidtransNoticeAction(null);
  }, [previewPaymentBrand]);

  // Both Pickup & Destination ALWAYS start EMPTY (no auto-GPS, no hardcoded address)
  const [pickup, setPickup] = useState('');
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [destination, setDestination] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [activeSearchField, setActiveSearchField] = useState<'pickup' | 'destination' | null>(null);
  const [remoteSuggestions, setRemoteSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [gpsPending, setGpsPending] = useState(false);
  const [reverseGeocodingPickup, setReverseGeocodingPickup] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [mapPinMode, setMapPinMode] = useState<'pickup' | 'destination'>('pickup');
  const [pickupConfirmOpen, setPickupConfirmOpen] = useState(false);
  const [resolvingOrderCoords, setResolvingOrderCoords] = useState(false);

  useEffect(() => {
    setDirtyGuard(Boolean(pickup.trim() || destination.trim()));
    return () => setDirtyGuard(false);
  }, [destination, pickup, setDirtyGuard]);

  const activeSearchQuery =
    activeSearchField === 'pickup'
      ? pickup.trim()
      : activeSearchField === 'destination'
        ? destination.trim()
        : '';

  useEffect(() => {
    if (!activeSearchField || activeSearchQuery.length < 3) {
      setRemoteSuggestions([]);
      setSearchingPlace(false);
      return;
    }

    const controller = new AbortController();
    const timer = globalThis.setTimeout(async () => {
      setSearchingPlace(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=id&accept-language=id&q=${encodeURIComponent(activeSearchQuery)}`,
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
            const label = item.name?.trim() || parts[0] || activeSearchQuery;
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
    }, 300);

    return () => {
      controller.abort();
      globalThis.clearTimeout(timer);
    };
  }, [activeSearchField, activeSearchQuery]);

  const matchingPlaces = useMemo(() => {
    if (remoteSuggestions.length > 0) return remoteSuggestions;
    const q = activeSearchQuery.toLowerCase();
    if (!q) return CUSTOMER_POPULAR_DESTINATIONS;
    const filtered = CUSTOMER_POPULAR_DESTINATIONS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.area.toLowerCase().includes(q)
    );
    return filtered;
  }, [activeSearchQuery, remoteSuggestions]);

  const hasRoute = Boolean(pickupCoords && destinationCoords && pickup.trim() && destination.trim());

  const distanceKm = useMemo(() => {
    if (!pickupCoords || !destinationCoords) return 0;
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

  // Reset selected vehicle whenever the route is incomplete or cleared
  useEffect(() => {
    if (!hasRoute) {
      setSelectedVehicleId(null);
    }
  }, [hasRoute]);

  const vehicleSectionRef = useRef<HTMLElement | null>(null);
  const paymentSectionRef = useRef<HTMLDivElement | null>(null);

  // Compute live fares ONLY after both pickup & destination coordinates are set.
  // rate.minFare is strictly internal to the calculation and NEVER displayed to users.
  const vehicleFares = useMemo<
    Partial<
      Record<
        FuturisticVehicleId,
        ReturnType<typeof calculateSurgePricing> & { etaMinutes: number }
      >
    >
  >(() => {
    if (!hasRoute || distanceKm <= 0) return {};
    const serviceFlat = Math.max(0, pricingConfig.serviceFeeFlat);

    const results: Partial<
      Record<
        FuturisticVehicleId,
        ReturnType<typeof calculateSurgePricing> & { etaMinutes: number }
      >
    > = {};

    const byId = new Map<FuturisticVehicleId, FuturisticVehicleOption>(
      FUTURISTIC_VEHICLES.map((item) => [item.id, item])
    );

    VEHICLE_PRICE_TIER_ORDER.forEach((tierId) => {
      const v = byId.get(tierId);
      if (!v) return;
      const rate = pricingConfig.serviceRates[v.id];
      const rawFare = Math.max(
        rate.minFare,
        Math.round((distanceKm * rate.perKm) / 100) * 100
      );
      const computedBase = rawFare + serviceFlat;
      const surge = calculateSurgePricing(
        computedBase,
        pricingConfig.surgeSlots,
        nowTick,
        pricingConfig.commissionPercent
      );
      results[v.id] = {
        ...surge,
        etaMinutes: Math.max(4, Math.round(distanceKm * v.etaFactor)),
      };
    });

    return results;
  }, [distanceKm, hasRoute, nowTick, pricingConfig]);

  const selectedVehicle = useMemo(
    () => (hasRoute ? FUTURISTIC_VEHICLES.find((v) => v.id === selectedVehicleId) ?? null : null),
    [hasRoute, selectedVehicleId]
  );
  const activeFareInfo = selectedVehicle ? vehicleFares[selectedVehicle.id] ?? null : null;
  const selectedPayment = useMemo(
    () => PAYMENT_OPTIONS.find((p) => p.id === selectedPaymentId) ?? null,
    [selectedPaymentId]
  );
  const canSubmitOrder = Boolean(
    hasRoute &&
      selectedVehicle &&
      activeFareInfo &&
      selectedPayment &&
      (isMidtransPaymentConnected || selectedPayment.id === 'cash')
  );

  const ctaLabel = useMemo(() => {
    if (!hasRoute) return 'Isi Jemput & Tujuan dulu';
    if (!selectedVehicle || !activeFareInfo) return 'Pilih Kendaraan dulu';
    if (!selectedPayment) return 'Pilih Metode Pembayaran dulu';
    if (!isMidtransPaymentConnected && selectedPayment.id !== 'cash') {
      return 'Gunakan Pembayaran Tunai';
    }
    return `Pesan ${selectedVehicle.label} · ${formatRupiah(activeFareInfo.finalFare)}`;
  }, [activeFareInfo, hasRoute, selectedPayment, selectedVehicle]);

  const geocodeFirstMatch = async (query: string): Promise<PlaceSuggestion | null> => {
    const clean = query.trim();
    if (clean.length < 3) return null;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=id&accept-language=id&q=${encodeURIComponent(clean)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as Array<{
        place_id: number;
        display_name: string;
        name?: string;
        lat: string;
        lon: string;
      }>;
      const first = data[0];
      if (!first) return null;
      const lat = Number(first.lat);
      const lng = Number(first.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const parts = first.display_name.split(',').map((s) => s.trim()).filter(Boolean);
      return {
        id: `osm-${first.place_id}`,
        label: first.name?.trim() || parts[0] || clean,
        area: parts.slice(1, 3).join(', ') || 'Indonesia',
        coords: { lat, lng },
      };
    } catch {
      return null;
    }
  };

  // Manual, opt-in GPS capture only (NEVER runs automatically)
  const handleManualUseMyGps = async () => {
    setGpsPending(true);
    try {
      const fix = await probeDeviceGps();
      if (!fix) {
        showToast('Tidak dapat membaca lokasi GPS. Silakan ketik alamat secara manual.');
        return;
      }
      setPickupCoords({ lat: fix.lat, lng: fix.lng });
      const label = await reverseGeocodeHumanLabel(fix.lat, fix.lng, 'Titik Jemput GPS');
      setPickup(label);
      setActiveSearchField(null);
    } finally {
      setGpsPending(false);
    }
  };

  const handleDragOrPickPickup = async (coords: { lat: number; lng: number }) => {
    setPickupCoords(coords);
    setReverseGeocodingPickup(true);
    try {
      const label = await reverseGeocodeHumanLabel(coords.lat, coords.lng, 'Titik Jemput di Peta');
      setPickup(label);
    } finally {
      setReverseGeocodingPickup(false);
    }
  };

  const handleDragOrPickDestination = async (coords: { lat: number; lng: number }) => {
    setDestinationCoords(coords);
    setActiveSearchField(null);
    const label = await reverseGeocodeHumanLabel(coords.lat, coords.lng, 'Titik Tujuan di Peta');
    setDestination(label);
  };

  const handleSelectSuggestion = (place: PlaceSuggestion) => {
    const field = activeSearchField;
    if (field === 'pickup') {
      setPickup(place.label);
      setPickupCoords(place.coords);
    } else if (field === 'destination') {
      setDestination(place.label);
      setDestinationCoords(place.coords);
    }
    setActiveSearchField(null);
    setRemoteSuggestions([]);

    const willHaveBoth =
      (field === 'pickup' && Boolean(destinationCoords && destination.trim())) ||
      (field === 'destination' && Boolean(pickupCoords && pickup.trim()));
    if (willHaveBoth) {
      globalThis.setTimeout(() => {
        vehicleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  };

  // Explicit route calculation when user types free-text addresses without clicking autocomplete suggestions
  const handleCalculateRoute = async () => {
    if (!pickup.trim()) {
      showToast('Isi titik jemput terlebih dahulu');
      setActiveSearchField('pickup');
      return;
    }
    if (!destination.trim()) {
      showToast('Isi titik tujuan terlebih dahulu');
      setActiveSearchField('destination');
      return;
    }
    setActiveSearchField(null);
    setResolvingOrderCoords(true);
    try {
      let nextPickupCoords = pickupCoords;
      if (!nextPickupCoords) {
        const foundPickup = await geocodeFirstMatch(pickup);
        if (!foundPickup) {
          showToast('Titik jemput tidak ditemukan. Pilih saran alamat atau geser pin di peta.');
          return;
        }
        nextPickupCoords = foundPickup.coords;
        setPickupCoords(nextPickupCoords);
      }

      let nextDestCoords = destinationCoords;
      if (!nextDestCoords) {
        const foundDest = await geocodeFirstMatch(destination);
        if (!foundDest) {
          showToast('Titik tujuan tidak ditemukan. Pilih saran alamat atau geser pin di peta.');
          return;
        }
        nextDestCoords = foundDest.coords;
        setDestinationCoords(nextDestCoords);
      }

      globalThis.setTimeout(() => {
        vehicleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } finally {
      setResolvingOrderCoords(false);
    }
  };

  // Step 1 on "Pesan Sekarang": open the draggable Pickup Pin confirmation Map
  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickup.trim()) {
      showToast('Ketik atau pilih titik penjemputan terlebih dahulu');
      setActiveSearchField('pickup');
      return;
    }
    if (!destination.trim()) {
      showToast('Ketik atau pilih titik tujuan terlebih dahulu');
      setActiveSearchField('destination');
      return;
    }
    if (!selectedVehicle || !activeFareInfo) {
      showToast('Pilih kendaraan terlebih dahulu');
      return;
    }
    if (!selectedPayment) {
      showToast('Pilih Metode Pembayaran dulu');
      return;
    }
    if (!isMidtransPaymentConnected && selectedPayment.id !== 'cash') {
      showToast(NON_CASH_UNAVAILABLE_MESSAGE);
      return;
    }

    setActiveSearchField(null);
    setResolvingOrderCoords(true);
    try {
      let nextPickupCoords = pickupCoords;
      if (!nextPickupCoords) {
        const foundPickup = await geocodeFirstMatch(pickup);
        nextPickupCoords = foundPickup?.coords ?? DEFAULT_MAP_CENTER;
        setPickupCoords(nextPickupCoords);
      }

      let nextDestCoords = destinationCoords;
      if (!nextDestCoords) {
        const foundDest = await geocodeFirstMatch(destination);
        nextDestCoords = foundDest?.coords ?? {
          lat: Number((nextPickupCoords.lat + 0.015).toFixed(6)),
          lng: Number((nextPickupCoords.lng + 0.015).toFixed(6)),
        };
        setDestinationCoords(nextDestCoords);
      }
    } finally {
      setResolvingOrderCoords(false);
    }

    setPickupConfirmOpen(true);
  };

  // Step 2 on Map Confirmation: finalize booking with the dragged pin coords & updated address
  const handleConfirmPickupAndOrder = () => {
    if (!selectedVehicle || !activeFareInfo || !selectedPayment) return;
    if (!pickup.trim()) {
      showToast('Alamat titik jemput tidak boleh kosong');
      return;
    }
    const finalPickupCoords = pickupCoords ?? DEFAULT_MAP_CENTER;
    const finalDestCoords = destinationCoords ?? {
      lat: Number((finalPickupCoords.lat + 0.015).toFixed(6)),
      lng: Number((finalPickupCoords.lng + 0.015).toFixed(6)),
    };

    if (!isMidtransPaymentConnected && selectedPayment.id !== 'cash') {
      showToast(NON_CASH_UNAVAILABLE_MESSAGE);
      return;
    }

    setDirtyGuard(false);
    setPickupConfirmOpen(false);

    createDemoRide({
      type: selectedVehicle.rideType,
      serviceCode: selectedVehicle.id,
      pickup: pickup.trim(),
      destination: destination.trim(),
      pickupCoords: finalPickupCoords,
      destinationCoords: finalDestCoords,
      vehicleLabel: selectedVehicle.adminLabel,
      estimatedFare: activeFareInfo.finalFare,
      normalFare: activeFareInfo.normalFare,
      surgePercent: activeFareInfo.percentage,
      surgeLabel: activeFareInfo.customerLabel,
      surgeBonus: activeFareInfo.bonusAmount,
      distanceKm: Math.max(
        1.0,
        Number((haversineDistanceKm(finalPickupCoords, finalDestCoords) * 1.25).toFixed(1))
      ),
      etaMinutes: activeFareInfo.etaMinutes,
      paymentMethod: 'Tunai',
      paymentStatus: 'PENDING',
    });
    navigate({ screen: 'mobility-ride-active' });
  };

  return (
    <form
      onSubmit={handleBook}
      className="relative w-full h-full flex flex-col overflow-hidden bg-[#080a1c] text-white"
    >
      {/* Plain Flat Top Header */}
      <header className="shrink-0 z-30 pt-[var(--safe-top,0px)] bg-[#080a1c] border-b border-white/[0.12]">
        <div className="w-full min-h-[52px] px-2 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => resetToRoute({ screen: 'home' })}
              aria-label="Kembali ke Halaman Utama"
              className="min-w-[44px] min-h-[44px] rounded-md hover:bg-white/[0.06] flex items-center justify-center text-white shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/aistudio/Screenshot_20261216-120930_bddc8f6c.png"
                alt="JIVLAY"
                draggable={false}
                className="w-10 h-10 rounded-xl object-cover ring-1 ring-white/25 shadow-sm shrink-0"
              />
              <div className="flex flex-col items-start min-w-0 leading-none">
                <span className="font-display text-[19px] font-extrabold tracking-[0.06em] text-white leading-tight">
                  JIVLAY
                </span>
                <span className="text-[11px] font-medium text-slate-400 leading-tight mt-0.5">
                  Mau ke mana hari ini?
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate({ screen: 'profile' })}
            aria-label="Buka Profil"
            className="w-9 h-9 rounded-full bg-[#080a1c] border border-white/[0.18] flex items-center justify-center text-white overflow-hidden shrink-0"
          >
            {currentUser.avatarUrl ? (
              <img
                key={currentUser.avatarUrl}
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar bg-[#080a1c]">
        <div className="w-full pb-24 lg:pb-8 lg:grid lg:grid-cols-12 lg:divide-x lg:divide-white/[0.10] lg:items-start">
          {/* Active ride banner if any */}
          {activeRide && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-ride-active' })}
              className="lg:col-span-12 w-full bg-[#080a1c] border-b border-white/[0.10] hover:bg-white/[0.03] px-4 py-3 flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-semibold text-emerald-300 break-words">
                {activeRide.status} · {activeRide.destination}
              </span>
              <span className="text-xs font-bold text-violet-300 shrink-0 whitespace-nowrap">Pantau</span>
            </button>
          )}

          {/* LEFT COLUMN (Desktop) / TOP (Mobile): Pickup+Destination + Map Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-0">
            {/* Pickup & Destination flat edge-to-edge section */}
            <div className="relative z-20 bg-[#080a1c] border-b border-white/[0.10] px-4 py-3">
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="absolute left-[11px] top-[28px] bottom-[28px] border-l border-dotted border-white/25"
                />

                {/* Lokasi Penjemputan */}
                <div className="relative flex items-center gap-3 pb-3 border-b border-white/[0.08]">
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center z-10 bg-[#080a1c]"
                  >
                    <span className="w-3 h-3 rounded-full bg-[#080a1c] border-[3px] border-blue-400" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="jivlay-pickup-input"
                      className="block text-[11px] font-medium text-slate-400 leading-none mb-1"
                    >
                      Lokasi Penjemputan
                    </label>
                    <input
                      id="jivlay-pickup-input"
                      type="text"
                      autoComplete="off"
                      value={pickup}
                      onFocus={() => setActiveSearchField('pickup')}
                      onChange={(e) => {
                        setPickup(e.target.value);
                        setPickupCoords(null);
                        setActiveSearchField('pickup');
                      }}
                      placeholder="Ketik alamat titik jemput..."
                      className="w-full min-h-[40px] px-4 rounded-full jivlay-search-pill text-sm font-semibold text-white focus:outline-none"
                    />
                  </div>
                  {pickup ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPickup('');
                        setPickupCoords(null);
                        setActiveSearchField('pickup');
                      }}
                      aria-label="Hapus titik penjemputan"
                      className="w-9 h-9 rounded-md border border-white/[0.14] hover:bg-white/[0.06] flex items-center justify-center text-slate-300 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMapPinMode('pickup');
                        setMapExpanded(true);
                      }}
                      aria-label="Pilih titik jemput di peta"
                      title="Pilih titik jemput di peta"
                      className="w-9 h-9 rounded-md border border-white/[0.14] hover:bg-white/[0.06] flex items-center justify-center text-blue-300 shrink-0"
                    >
                      <MapPin className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Tujuan */}
                <div className="relative flex items-center gap-3 pt-3">
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center z-10 bg-[#080a1c]"
                  >
                    <MapPin className="w-4 h-4 text-rose-400" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="jivlay-destination-input"
                      className="block text-[11px] font-medium text-slate-400 leading-none mb-1"
                    >
                      Tujuan
                    </label>
                    <input
                      id="jivlay-destination-input"
                      type="text"
                      autoComplete="off"
                      value={destination}
                      onFocus={() => setActiveSearchField('destination')}
                      onChange={(e) => {
                        setDestination(e.target.value);
                        setDestinationCoords(null);
                        setActiveSearchField('destination');
                      }}
                      placeholder="Mau ke mana?"
                      className="w-full min-h-[40px] px-4 rounded-full jivlay-search-pill text-sm font-semibold text-white focus:outline-none"
                    />
                  </div>
                  {destination ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDestination('');
                        setDestinationCoords(null);
                        setActiveSearchField('destination');
                      }}
                      aria-label="Hapus titik tujuan"
                      className="w-9 h-9 rounded-md border border-white/[0.14] hover:bg-white/[0.06] flex items-center justify-center text-slate-300 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveSearchField((prev) => (prev === 'destination' ? null : 'destination'))}
                      aria-label="Cari alamat tujuan"
                      className="w-9 h-9 rounded-md border border-white/[0.14] hover:bg-white/[0.06] flex items-center justify-center text-violet-300 shrink-0"
                    >
                      <Navigation className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {activeSearchField && (
                <div className="mt-3 border-t border-white/[0.10] max-h-60 overflow-y-auto divide-y divide-white/[0.08]">
                  <div className="flex items-center justify-between py-2 text-[11px] text-slate-400 sticky top-0 jivlay-sticky-bar z-10">
                    <span>
                      {searchingPlace
                        ? 'Mencari alamat...'
                        : activeSearchField === 'pickup'
                          ? 'Cari / pilih titik jemput'
                          : 'Cari / pilih titik tujuan'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveSearchField(null)}
                      className="text-violet-300 font-semibold"
                    >
                      Tutup
                    </button>
                  </div>

                  {activeSearchField === 'pickup' && (
                    <button
                      type="button"
                      onClick={() => void handleManualUseMyGps()}
                      disabled={gpsPending}
                      className="w-full py-2.5 hover:bg-white/[0.03] text-left flex items-center gap-2.5 text-xs transition-colors"
                    >
                      <Crosshair className={`w-4 h-4 text-blue-300 shrink-0 ${gpsPending ? 'animate-spin' : ''}`} />
                      <div className="min-w-0">
                        <p className="font-semibold text-blue-300">
                          {gpsPending ? 'Membaca lokasi GPS...' : 'Gunakan lokasi saya saat ini (opsional)'}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Atau ketik alamat lain untuk memesankan orang lain
                        </p>
                      </div>
                    </button>
                  )}

                  {activeSearchField === 'pickup' && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSearchField(null);
                        setMapPinMode('pickup');
                        setMapExpanded(true);
                      }}
                      className="w-full py-2.5 hover:bg-white/[0.03] text-left flex items-center gap-2.5 text-xs transition-colors"
                    >
                      <Layers className="w-4 h-4 text-violet-300 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-violet-300">Pilih &amp; geser pin di peta</p>
                        <p className="text-[11px] text-slate-400">Atur titik jemput langsung di peta</p>
                      </div>
                    </button>
                  )}

                  {matchingPlaces.length === 0 ? (
                    <div className="py-3 text-xs text-slate-400">
                      {activeSearchQuery.length < 3
                        ? 'Ketik minimal 3 huruf untuk mencari alamat di seluruh Indonesia.'
                        : 'Tidak ada hasil ditemukan. Coba nama jalan, gedung, atau kota lain.'}
                    </div>
                  ) : (
                    matchingPlaces.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => handleSelectSuggestion(place)}
                        className="w-full py-2.5 hover:bg-white/[0.03] text-left flex items-center gap-2.5 text-xs transition-colors"
                      >
                        <MapPin
                          className={`w-4 h-4 shrink-0 ${
                            activeSearchField === 'pickup' ? 'text-blue-400' : 'text-rose-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-white break-words">{place.label}</p>
                          <p className="text-[11px] text-slate-400 break-words">{place.area}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
              {pickup.trim() && destination.trim() && !hasRoute && !activeSearchField && (
                <div className="mt-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    disabled={resolvingOrderCoords}
                    onClick={() => void handleCalculateRoute()}
                    className="w-full min-h-[44px] px-4 rounded-full jivlay-apply-pill jivlay-keep-light-text text-sm font-bold text-white flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-70"
                  >
                    <span>{resolvingOrderCoords ? 'Menghitung jarak & harga...' : 'Cek Jarak & Harga'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Map Preview edge-to-edge */}
            <div className="relative w-full h-[180px] sm:h-[220px] lg:h-[290px] overflow-hidden border-b border-white/[0.12] bg-[#080a1c]">
              <CustomerBookingOsmMap
                pickupCoords={pickupCoords}
                destinationCoords={destinationCoords}
                compact
                pinMode={mapPinMode}
                onOpenFullMap={() => {
                  setMapPinMode(pickupCoords ? 'destination' : 'pickup');
                  setMapExpanded(true);
                }}
                onDragPickup={(coords) => {
                  void handleDragOrPickPickup(coords);
                }}
                onDragDestination={(coords) => {
                  void handleDragOrPickDestination(coords);
                }}
                onMapTap={(coords) => {
                  if (!pickupCoords) {
                    void handleDragOrPickPickup(coords);
                  } else {
                    void handleDragOrPickDestination(coords);
                  }
                }}
              />
            </div>

            {/* Route info text under map */}
            {hasRoute && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/[0.10] text-xs text-slate-300">
                <span>
                  Jarak <strong className="font-mono-num text-white">{distanceKm} km</strong>
                  {activeFareInfo && (
                    <>
                      {' · '}
                      <span>~{activeFareInfo.etaMinutes} mnt</span>
                    </>
                  )}
                </span>
                {activeFareInfo?.isActive && (
                  <span className="text-amber-300 font-semibold break-words">
                    {activeFareInfo.customerLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (Desktop) / BOTTOM (Mobile): Step Guide -> Vehicle List (after route ready) -> Payment */}
          <div className="lg:col-span-7">
            {!hasRoute ? (
              <section className="bg-[#080a1c] px-4 py-6 sm:px-6 sm:py-8 border-b border-white/[0.10] space-y-5">
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-white">
                    Isi Rute Dulu untuk Melihat Kendaraan &amp; Harga
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Daftar kendaraan dan harga jadinya akan muncul otomatis setelah titik jemput dan tujuan terisi lengkap.
                  </p>
                </div>

                <ol className="divide-y divide-white/[0.08] border-y border-white/[0.10]">
                  {[
                    {
                      step: '1',
                      label: 'Isi titik jemput',
                      done: Boolean(pickup.trim() && pickupCoords),
                    },
                    {
                      step: '2',
                      label: 'Isi titik tujuan (Mau ke mana?)',
                      done: Boolean(destination.trim() && destinationCoords),
                    },
                    {
                      step: '3',
                      label: 'Pilih kendaraan dengan harga jadi & langsung pesan',
                      done: false,
                    },
                  ].map((item) => (
                    <li key={item.step} className="py-3 flex items-center gap-3 text-sm">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                          item.done
                            ? 'bg-emerald-500 text-white'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {item.done ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : item.step}
                      </span>
                      <span className={item.done ? 'text-emerald-300 font-semibold' : 'text-slate-300'}>
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : (
              <>
                {/* Section Header + 2-Column Vehicle Cards with FINAL Distance Price */}
                <section
                  ref={vehicleSectionRef}
                  className="bg-[#080a1c] border-b border-white/[0.10]"
                >
                  <div className="px-4 py-3 border-b border-white/[0.10] flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-white">
                      Pilih Kendaraan ({FUTURISTIC_VEHICLES.length})
                    </h2>
                    <span className="font-mono-num text-xs font-semibold text-violet-200 tabular-nums">
                      {distanceKm} km
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Pilih Kendaraan"
                    className="grid grid-cols-2 gap-2.5 p-3 bg-transparent"
                  >
                    {FUTURISTIC_VEHICLES.map((item) => {
                      const isSelected = selectedVehicleId === item.id;
                      const fareInfo = vehicleFares[item.id];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          aria-label={`${item.label} ${fareInfo ? formatRupiah(fareInfo.finalFare) : ''}`}
                          onClick={() => {
                            setSelectedVehicleId(item.id);
                            globalThis.setTimeout(() => {
                              paymentSectionRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'nearest',
                              });
                            }, 80);
                          }}
                          className={`relative flex flex-col w-full rounded-[12px] overflow-hidden p-0 m-0 text-left bg-[#0e1228] transition-all duration-150 ease-out active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                            isSelected
                              ? 'ring-[2.5px] ring-inset ring-violet-500 shadow-[0_0_20px_rgba(124,58,237,0.35)]'
                              : 'border border-white/[0.12] hover:border-white/[0.28]'
                          }`}
                        >
                          <div className="relative w-full aspect-[257/150] overflow-hidden">
                            <img
                              src={item.image}
                              alt={item.capacity ? `${item.label} ${item.capacity}` : item.label}
                              draggable={false}
                              referrerPolicy="no-referrer"
                              className="block w-full h-full object-fill select-none pointer-events-none"
                            />
                            {isSelected && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-md ring-1 ring-white/50"
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <div className="px-2.5 py-2 flex items-center justify-between gap-1.5 bg-[#0e1228] border-t border-white/[0.08]">
                            <span className="text-[11px] font-bold text-white truncate">
                              {item.label}
                            </span>
                            <span className="font-mono-num text-[11px] font-bold text-emerald-300 whitespace-nowrap shrink-0 tabular-nums">
                              {fareInfo ? formatRupiah(fareInfo.finalFare) : '-'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Metode Pembayaran — flat divide-y list */}
                {selectedVehicle && activeFareInfo && (
                  <div ref={paymentSectionRef} className="border-b border-white/[0.10]">
                    <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-white/[0.10]">
                      <div className="flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-violet-300" />
                        <h3 className="font-display text-sm font-bold text-white">
                          Metode Pembayaran
                        </h3>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-emerald-300 tabular-nums">
                        {formatRupiah(activeFareInfo.finalFare)}
                      </span>
                    </div>

                    <div
                      className="divide-y divide-white/[0.10]"
                      role="radiogroup"
                      aria-label="Metode Pembayaran"
                    >
                      {PAYMENT_OPTIONS.map((opt) => {
                        const isCash = opt.id === 'cash';
                        const isSelected = isCash && selectedPaymentId === 'cash';

                        if (opt.id === 'cash') {
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => setSelectedPaymentId('cash')}
                              className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                                isSelected ? 'bg-emerald-950/35' : 'bg-[#080a1c] hover:bg-white/[0.03]'
                              }`}
                            >
                              <div className="w-10 h-10 rounded-md overflow-hidden bg-white shrink-0">
                                <img
                                  src={opt.image}
                                  alt={opt.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="font-display text-sm font-bold leading-tight text-emerald-300">
                                  {opt.title}
                                </p>
                                <p className="text-[11px] mt-0.5 text-slate-300 break-words">
                                  {opt.subtitle} · Aktif
                                </p>
                              </div>
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                                  isSelected
                                    ? 'bg-emerald-500 border-emerald-500 text-white'
                                    : 'border-white/30 bg-[#080a1c]'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                            </button>
                          );
                        }

                        if (opt.id === 'qris') {
                          return null;
                        }

                        if (opt.id === 'bank_transfer') {
                          return (
                            <div key={opt.id} className="w-full px-4 py-3 bg-[#080a1c] space-y-2.5">
                              <button
                                type="button"
                                onClick={() => setPreviewPaymentBrand('bank_transfer')}
                                className="w-full flex items-center gap-3 text-left hover:bg-white/[0.03] py-1"
                              >
                                <div className="rounded-md bg-white p-1 shrink-0">
                                  <BankBuildingIcon size="md" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="font-display text-sm font-bold leading-tight text-white">
                                    Transfer Bank
                                  </p>
                                  <p className="text-[11px] text-amber-300 mt-0.5 break-words">
                                    Belum dapat digunakan · Ketuk logo untuk melihat
                                  </p>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                              </button>

                              <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-white/[0.08]">
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('bca')}
                                  aria-label="Lihat detail BCA"
                                  className="min-h-[44px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <BcaLogo size="sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('mandiri')}
                                  aria-label="Lihat detail Mandiri"
                                  className="min-h-[44px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <MandiriLogo size="sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('bri')}
                                  aria-label="Lihat detail BRI"
                                  className="min-h-[44px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <BriLogo size="sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('bni')}
                                  aria-label="Lihat detail BNI"
                                  className="min-h-[44px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <BniLogo size="sm" />
                                </button>
                              </div>
                            </div>
                          );
                        }

                        if (opt.id === 'ewallet') {
                          return (
                            <div key={opt.id} className="w-full px-4 py-3 bg-[#080a1c] space-y-2.5">
                              <button
                                type="button"
                                onClick={() => setPreviewPaymentBrand('ewallet')}
                                className="w-full flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] py-1"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="font-display text-sm font-bold leading-tight text-white">
                                    E-Wallet &amp; QRIS
                                  </p>
                                  <p className="text-[11px] text-amber-300 mt-0.5 break-words">
                                    QRIS, OVO, ShopeePay, DANA · Ketuk logo untuk melihat
                                  </p>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                              </button>

                              <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-white/[0.08]">
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('qris')}
                                  aria-label="Lihat detail QRIS"
                                  className="min-h-[48px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <QrisLogo size="sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('ovo')}
                                  aria-label="Lihat detail OVO"
                                  className="min-h-[48px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <OvoLogo size="sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('shopeepay')}
                                  aria-label="Lihat detail ShopeePay"
                                  className="min-h-[48px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <ShopeePayLogo size="sm" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewPaymentBrand('dana')}
                                  aria-label="Lihat detail DANA"
                                  className="min-h-[48px] rounded-md bg-white flex items-center justify-center p-1"
                                >
                                  <DanaLogo size="sm" />
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPreviewPaymentBrand('jivpay')}
                            className="w-full px-4 py-3 flex items-center gap-3 text-left bg-[#080a1c] hover:bg-white/[0.03] transition-colors"
                          >
                            <div className="w-10 h-10 rounded-md overflow-hidden bg-white shrink-0">
                              <img
                                src={opt.image}
                                alt={opt.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-sm font-bold leading-tight text-white">
                                {opt.title}
                              </p>
                              <p className="text-[11px] mt-0.5 text-amber-300 break-words">
                                Saldo {formatRupiah(jivpayBalance)} · Belum dapat digunakan
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Desktop inline CTA */}
                <div className="hidden lg:block px-4 py-4">
                  <button
                    type="submit"
                    disabled={!canSubmitOrder || resolvingOrderCoords}
                    className={`w-full min-h-[48px] px-6 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-all jivlay-keep-light-text ${
                      canSubmitOrder && !resolvingOrderCoords
                        ? 'jivlay-apply-pill active:scale-[0.98]'
                        : 'jivlay-apply-pill opacity-75 cursor-not-allowed'
                    }`}
                  >
                    <span>
                      {resolvingOrderCoords ? 'Menyiapkan peta...' : ctaLabel}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA (only shown once route is complete) */}
      {hasRoute && (
        <div className="lg:hidden shrink-0 z-30 px-4 pt-2.5 pb-[calc(0.65rem+var(--safe-bottom,0px))] bg-[#080a1c] border-t border-white/[0.12]">
          <button
            type="submit"
            disabled={!canSubmitOrder || resolvingOrderCoords}
            className={`w-full min-h-[46px] px-6 rounded-full text-sm font-bold flex items-center justify-center gap-2 transition-all jivlay-keep-light-text ${
              canSubmitOrder && !resolvingOrderCoords
                ? 'jivlay-apply-pill active:scale-[0.98]'
                : 'jivlay-apply-pill opacity-75 cursor-not-allowed'
            }`}
          >
            <span>
              {resolvingOrderCoords ? 'Menyiapkan peta...' : ctaLabel}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Fullscreen Map Modal */}
      {mapExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Peta Interaktif JIVLAY"
          className="fixed inset-0 z-50 flex flex-col aurora-global-bg"
        >
          <div className="shrink-0 pt-[var(--safe-top,0px)] border-b border-white/[0.12] jivlay-topbar">
            <div className="px-2 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMapExpanded(false)}
                  aria-label="Tutup Peta"
                  className="min-w-[40px] min-h-[40px] rounded-md hover:bg-white/[0.06] flex items-center justify-center text-white"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <span className="font-display text-sm font-bold text-white">
                  Geser Pin di Peta
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMapExpanded(false)}
                className="min-h-[36px] px-3 rounded-md bg-violet-700 hover:bg-violet-600 text-white text-xs font-semibold mr-2"
              >
                Selesai
              </button>
            </div>
            <div className="grid grid-cols-2 border-t border-white/[0.10]">
              <button
                type="button"
                onClick={() => setMapPinMode('pickup')}
                className={`min-h-[40px] text-xs font-semibold border-b-2 transition-colors ${
                  mapPinMode === 'pickup'
                    ? 'border-blue-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Titik Jemput
              </button>
              <button
                type="button"
                onClick={() => setMapPinMode('destination')}
                className={`min-h-[40px] text-xs font-semibold border-b-2 transition-colors ${
                  mapPinMode === 'destination'
                    ? 'border-pink-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                Titik Tujuan
              </button>
            </div>
          </div>
          <div className="relative flex-1 w-full">
            <CustomerBookingOsmMap
              pickupCoords={pickupCoords}
              destinationCoords={destinationCoords}
              pinMode={mapPinMode}
              showPickupDragHint={mapPinMode === 'pickup'}
              onDragPickup={(coords) => {
                void handleDragOrPickPickup(coords);
              }}
              onDragDestination={(coords) => {
                void handleDragOrPickDestination(coords);
              }}
              onMapTap={(coords) => {
                if (mapPinMode === 'pickup') {
                  void handleDragOrPickPickup(coords);
                } else {
                  void handleDragOrPickDestination(coords);
                }
              }}
              onLocateMe={() => {
                void handleManualUseMyGps();
              }}
            />
          </div>
          <div className="shrink-0 px-4 py-3 pb-safe bg-[#080a1c] border-t border-white/[0.12] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-400">
                {mapPinMode === 'pickup'
                  ? reverseGeocodingPickup
                    ? 'Memperbarui alamat titik jemput...'
                    : 'Titik Jemput (ketuk / geser pin biru)'
                  : 'Tujuan (ketuk / geser pin merah)'}
              </p>
              <p className="text-xs font-bold text-white break-words">
                {mapPinMode === 'pickup'
                  ? pickup || 'Ketuk peta atau geser pin untuk memilih titik jemput'
                  : destination || 'Ketuk peta atau geser pin untuk memilih tujuan'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMapExpanded(false)}
              className="shrink-0 min-h-[40px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-white text-xs font-bold"
            >
              Gunakan Titik
            </button>
          </div>
        </div>
      )}

      {/* Draggable Pickup Pin Confirmation Map */}
      {pickupConfirmOpen && selectedVehicle && activeFareInfo && selectedPayment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Titik Jemput di Peta"
          className="fixed inset-0 z-50 flex flex-col aurora-global-bg"
        >
          <div className="shrink-0 min-h-[52px] px-2 pt-[var(--safe-top,0px)] flex items-center gap-2 border-b border-white/[0.12] jivlay-topbar">
            <button
              type="button"
              onClick={() => setPickupConfirmOpen(false)}
              aria-label="Kembali ubah pesanan"
              className="min-w-[44px] min-h-[44px] rounded-md hover:bg-white/[0.06] flex items-center justify-center text-white"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-white break-words">
                Geser Pin Titik Jemput
              </p>
              <p className="text-[11px] text-slate-400">
                Geser pin biru tepat ke lokasi penjemputan
              </p>
            </div>
          </div>

          <div className="relative flex-1 w-full">
            <CustomerBookingOsmMap
              pickupCoords={pickupCoords ?? DEFAULT_MAP_CENTER}
              destinationCoords={destinationCoords}
              pinMode="pickup"
              showPickupDragHint
              focusOnlyPickup
              onDragPickup={(coords) => {
                void handleDragOrPickPickup(coords);
              }}
              onDragDestination={(coords) => {
                void handleDragOrPickDestination(coords);
              }}
              onMapTap={(coords) => {
                void handleDragOrPickPickup(coords);
              }}
            />
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[330] px-3 py-1 rounded-md bg-[#080a1c] border border-white/[0.18] text-[11px] font-semibold text-blue-300 whitespace-nowrap">
              {reverseGeocodingPickup
                ? 'Memperbarui alamat dari pin...'
                : 'Geser pin biru atau ketuk peta'}
            </div>
          </div>

          <div className="shrink-0 px-4 pt-3 pb-[calc(0.9rem+var(--safe-bottom,0px))] bg-[#080a1c] border-t border-white/[0.12] space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="confirm-pickup-input"
                className="block text-[11px] font-semibold text-blue-300"
              >
                Alamat Titik Jemput (otomatis berubah saat pin digeser)
              </label>
              <div className="flex items-center gap-2 rounded-md border border-white/[0.16] bg-[#080a1c] px-3 py-2">
                <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
                <input
                  id="confirm-pickup-input"
                  type="text"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="Ketik alamat titik jemput..."
                  className="flex-1 min-w-0 bg-transparent text-sm font-bold text-white placeholder:text-slate-500 focus:outline-none"
                />
                {pickup && (
                  <button
                    type="button"
                    onClick={() => setPickup('')}
                    aria-label="Hapus alamat titik jemput"
                    className="w-7 h-7 rounded-md hover:bg-white/[0.08] flex items-center justify-center text-slate-300 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
              <span className="break-words">
                Ke <strong className="text-white">{destination}</strong>
              </span>
              <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                {formatRupiah(activeFareInfo.finalFare)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleConfirmPickupAndOrder}
              disabled={!pickup.trim() || reverseGeocodingPickup}
              className="w-full min-h-[48px] px-5 rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-bold disabled:opacity-60 transition-colors"
            >
              {reverseGeocodingPickup
                ? 'Memperbarui alamat...'
                : 'Konfirmasi Titik Jemput & Pesan'}
            </button>
          </div>
        </div>
      )}

      {/* Detail Preview Metode Pembayaran Non-Tunai */}
      {previewPaymentBrand && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail ${PAYMENT_BRAND_LABELS[previewPaymentBrand]}`}
          className="fixed inset-0 z-50 flex flex-col aurora-global-bg text-white"
        >
          <div className="shrink-0 min-h-[52px] px-2 sm:px-4 pt-[var(--safe-top,0px)] flex items-center gap-2 jivlay-topbar border-b border-white/[0.12]">
            <button
              type="button"
              onClick={() => setPreviewPaymentBrand(null)}
              aria-label="Kembali ke Metode Pembayaran"
              className="min-w-[44px] min-h-[44px] rounded-md hover:bg-white/[0.06] flex items-center justify-center text-white shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold text-white break-words">
                {PAYMENT_BRAND_LABELS[previewPaymentBrand]}
              </h2>
              <p className="text-[11px] text-slate-400">
                Detail Metode Pembayaran
              </p>
            </div>
          </div>

          <div className="scroll-area flex-1 bg-[#080a1c]">
            <div className="divide-y divide-white/[0.10]">
              {/* Large Brand Logo Showcase */}
              <div className="px-4 py-8 flex flex-col items-center justify-center text-center gap-4">
                {previewPaymentBrand === 'ovo' && <div className="rounded-md bg-white p-4"><OvoLogo size="lg" showLabel /></div>}
                {previewPaymentBrand === 'dana' && <div className="rounded-md bg-white p-4"><DanaLogo size="lg" showLabel /></div>}
                {previewPaymentBrand === 'shopeepay' && <div className="rounded-md bg-white p-4"><ShopeePayLogo size="lg" showLabel /></div>}
                {previewPaymentBrand === 'qris' && <div className="rounded-md bg-white p-4"><QrisLogo size="lg" /></div>}
                {previewPaymentBrand === 'bca' && <div className="rounded-md bg-white p-4"><BcaLogo size="lg" /></div>}
                {previewPaymentBrand === 'bri' && <div className="rounded-md bg-white p-4"><BriLogo size="lg" /></div>}
                {previewPaymentBrand === 'bni' && <div className="rounded-md bg-white p-4"><BniLogo size="lg" /></div>}
                {previewPaymentBrand === 'mandiri' && <div className="rounded-md bg-white p-4"><MandiriLogo size="lg" /></div>}

                {previewPaymentBrand === 'bank_transfer' && (
                  <div className="w-full max-w-md flex flex-col items-center gap-4">
                    <div className="rounded-md bg-white p-3"><BankBuildingIcon size="lg" /></div>
                    <p className="font-display text-lg font-bold text-white">
                      Transfer Bank
                    </p>
                    <div className="w-full grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('bca')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <BcaLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('mandiri')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <MandiriLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('bri')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <BriLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('bni')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <BniLogo size="md" />
                      </button>
                    </div>
                  </div>
                )}

                {previewPaymentBrand === 'ewallet' && (
                  <div className="w-full max-w-md flex flex-col items-center gap-4">
                    <p className="font-display text-lg font-bold text-white">
                      E-Wallet &amp; QRIS
                    </p>
                    <div className="w-full grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('qris')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <QrisLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('ovo')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <OvoLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('shopeepay')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <ShopeePayLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('dana')}
                        className="p-3 rounded-md bg-white flex items-center justify-center"
                      >
                        <DanaLogo size="md" />
                      </button>
                    </div>
                  </div>
                )}

                {previewPaymentBrand === 'jivpay' && (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-24 h-24 rounded-md overflow-hidden border border-white/[0.16] bg-white">
                      <img
                        src={payJivpayImg}
                        alt="Saldo JIVPay"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="font-display text-lg font-bold text-white">
                      Saldo JIVPay
                    </p>
                    <div>
                      <p className="text-[11px] text-slate-400">Saldo Saat Ini</p>
                      <p className="font-mono-num text-xl font-bold text-white">
                        {formatRupiah(jivpayBalance)}
                      </p>
                    </div>
                  </div>
                )}

                <p className="font-display text-base font-bold text-white">
                  {PAYMENT_BRAND_LABELS[previewPaymentBrand]}
                </p>
              </div>

              {/* Midtrans Notice */}
              {midtransNoticeAction && (
                <div role="alert" className="px-4 py-4 text-center space-y-1">
                  <p className="text-sm font-bold text-amber-300">
                    {NON_CASH_UNAVAILABLE_MESSAGE}
                  </p>
                  <p className="text-xs text-slate-300">
                    Saat ini hanya pembayaran <strong>Tunai</strong> yang dapat dilanjutkan.
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="px-4 py-4 space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMidtransNoticeAction('topup');
                      showToast(NON_CASH_UNAVAILABLE_MESSAGE);
                    }}
                    className="min-h-[46px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    Top Up
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMidtransNoticeAction('bayar');
                      showToast(NON_CASH_UNAVAILABLE_MESSAGE);
                    }}
                    className="min-h-[46px] px-4 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    Bayar
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewPaymentBrand(null);
                    setSelectedPaymentId('cash');
                  }}
                  className="w-full min-h-[46px] px-5 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.05] text-white text-sm font-bold transition-colors"
                >
                  Kembali · Gunakan Tunai
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </form>
  );
};

export const MobilityHubScreen: React.FC = () => {
  return <CustomerGojekBooking />;
};

export const MobilityRideScreen: React.FC<{ initialType?: 'ojek' | 'mobil' }> = () => {
  return <CustomerGojekBooking />;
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
      html: `<div style="padding:3px 8px;border-radius:10px;background:linear-gradient(135deg,#06b6d4,#8b5cf6);border:1.5px solid #fff;color:#fff;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 4px 12px rgba(34,211,238,0.6);">PARTNER</div>`,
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
    openCustomerDriverChat,
    showToast,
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
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar title="Status Perjalanan" />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+53px)] p-6 text-center text-sm text-slate-400">Belum ada perjalanan aktif.</div>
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

  const serviceDescriptor = `${ride.serviceCode || ''} ${ride.vehicleLabel || ''}`.toLowerCase();
  const isGoodsOrder =
    serviceDescriptor.includes('food') ||
    serviceDescriptor.includes('kurir') ||
    serviceDescriptor.includes('courier') ||
    serviceDescriptor.includes('makan') ||
    serviceDescriptor.includes('kirim') ||
    serviceDescriptor.includes('pickup') ||
    serviceDescriptor.includes('box') ||
    serviceDescriptor.includes('truck');
  const steps = [
    'Mencari Partner',
    'Menuju Jemput',
    'Sampai di titik jemput',
    isGoodsOrder ? 'Barang sudah diambil' : 'Dalam Perjalanan',
    'Selesai',
  ];
  const stage = ride.driverTripStage;
  const stepIdx =
    ride.status === 'Selesai' || stage === 'TRIP_COMPLETED'
      ? 4
      : ride.status === 'Dalam Perjalanan' ||
          stage === 'PASSENGER_PICKED_UP' ||
          stage === 'ON_TRIP' ||
          stage === 'ARRIVED_AT_DESTINATION' ||
          stage === 'PAYMENT_PENDING' ||
          stage === 'PAYMENT_CONFIRMED'
        ? 3
        : stage === 'ARRIVED_AT_PICKUP'
          ? 2
          : ride.status === 'Menuju Jemput' ||
              stage === 'ORDER_ACCEPTED' ||
              stage === 'GOING_TO_PICKUP'
            ? 1
            : 0;
  const statusHeadline =
    stepIdx === 4
      ? 'Selesai'
      : stepIdx === 3
        ? isGoodsOrder
          ? 'Barang sudah diambil'
          : 'Dalam Perjalanan'
        : stepIdx === 2
          ? 'Partner sudah sampai di titik jemput'
          : stepIdx === 1
            ? 'Menuju Jemput'
            : 'Mencari Partner';
  const isCompleted = ride.status === 'Selesai' || stage === 'TRIP_COMPLETED';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar title="Status Perjalanan" subtitle={ride.vehicleLabel} />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c] divide-y divide-white/[0.10]">
        {/* Status Stepper */}
        <div className="px-4 py-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-white break-words">{statusHeadline}</h2>
            <span className="font-mono-num text-xs text-violet-300 shrink-0">
              ETA {ride.etaMinutes} mnt
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {steps.map((s, idx) => (
              <div key={s} className="space-y-1.5 min-w-0">
                <div
                  className={`h-1.5 rounded-full ${
                    idx <= stepIdx ? 'bg-violet-500' : 'bg-white/15'
                  }`}
                />
                <p className="text-[10px] leading-tight text-slate-300 break-words">{s}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Peta & Monitor Lokasi Driver */}
        <div>
          <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.10]">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Radio
                className={`w-4 h-4 ${
                  rtdbDriverLoc ? 'text-emerald-400' : 'text-cyan-300'
                }`}
              />
              <span>Peta &amp; Lokasi Partner</span>
            </div>
            <span className="font-mono-num text-[11px] text-cyan-300">
              {rtdbDriverLoc
                ? 'Lokasi Partner langsung'
                : 'Menunggu lokasi Partner'}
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
        <div className="px-4 py-4 space-y-3">
          <h3 className="font-display text-sm font-semibold text-white">
            Informasi Partner
          </h3>
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-full overflow-hidden shrink-0 border border-white/[0.16] bg-[#080a1c] flex items-center justify-center">
              {ride.driverPhotoUrl ? (
                <img
                  src={ride.driverPhotoUrl}
                  alt={ride.driverName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 text-slate-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white break-words">{ride.driverName}</p>
              <p className="text-xs text-slate-300 mt-0.5 break-words">
                {ride.vehicleModel} · <span className="font-mono-num">{ride.plateNumber}</span>
              </p>
              <div className="flex items-center gap-1 text-amber-300 font-mono-num text-xs font-semibold mt-1">
                <Star className="w-3.5 h-3.5 fill-amber-300" />
                <span>{ride.driverRating}</span>
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-white/[0.08] text-xs text-slate-300 space-y-1">
            <p className="break-words">Jemput: {ride.pickup}</p>
            <p className="break-words">Tujuan: {ride.destination}</p>
            <p className="font-mono-num font-semibold text-emerald-300">
              Harga: {formatRupiah(ride.estimatedFare)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => openCustomerDriverChat(ride)}
              aria-label="Chat Partner"
              className="min-h-[42px] rounded-md bg-[#080a1c] hover:bg-white/[0.05] border border-white/[0.18] text-xs font-semibold text-cyan-300 flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Chat</span>
            </button>
            {(() => {
              const driverWaUrl = buildWhatsappUrl(
                ride.driverPhone,
                `Halo ${ride.driverName}, saya customer JIVLAY untuk penjemputan di ${ride.pickup}.`
              );
              if (driverWaUrl) {
                return (
                  <a
                    href={driverWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Telepon Partner via WhatsApp"
                    className="min-h-[42px] rounded-md bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Telepon</span>
                  </a>
                );
              }
              return (
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      ride.driverUid
                        ? 'Nomor WhatsApp Partner belum tersedia pada orderan ini'
                        : 'Menunggu Partner menerima pesanan terlebih dahulu'
                    )
                  }
                  aria-label="Telepon Partner via WhatsApp"
                  className="min-h-[42px] rounded-md bg-[#080a1c] border border-white/[0.16] text-xs font-semibold text-slate-400 flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>Telepon</span>
                </button>
              );
            })()}
          </div>
        </div>

        {/* Detail Pembayaran & Status */}
        <div className="px-4 py-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              Detail Pembayaran
            </h3>
            <span
              className={`text-xs font-bold ${
                ride.paymentStatus === 'PAID'
                  ? 'text-emerald-300'
                  : 'text-amber-300'
              }`}
            >
              {ride.paymentStatus === 'PAID' ? 'Sudah Dibayar' : 'Belum Dibayar'}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-slate-400">Metode Pembayaran</span>
            <span className="font-semibold text-white text-right">
              {ride.paymentMethod || 'Tunai'}
              {ride.paymentSubProvider ? ` · ${ride.paymentSubProvider}` : ''}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-slate-400">Total Harga</span>
            <span className="font-mono-num text-sm font-bold text-emerald-300">
              {formatRupiah(ride.estimatedFare)}
            </span>
          </div>

          {!isCashPaymentMethod(ride.paymentMethod) && ride.paymentStatus !== 'PAID' && (
            <div className="pt-2 space-y-2.5 border-t border-white/[0.08]">
              <p className="text-xs text-amber-300 leading-relaxed">
                {NON_CASH_UNAVAILABLE_MESSAGE}
              </p>
              <button
                type="button"
                onClick={() => showToast(NON_CASH_UNAVAILABLE_MESSAGE)}
                className="w-full min-h-[44px] rounded-md bg-[#080a1c] border border-white/[0.18] text-slate-200 text-xs font-bold"
              >
                Pembayaran {ride.paymentMethod} (Belum Tersedia)
              </button>
            </div>
          )}

          {isCashPaymentMethod(ride.paymentMethod) && ride.paymentStatus !== 'PAID' && (
            <p className="text-xs text-slate-300 pt-1 border-t border-white/[0.08]">
              Bayar uang tunai sebesar{' '}
              <strong className="font-mono-num text-white">
                {formatRupiah(ride.estimatedFare)}
              </strong>{' '}
              langsung ke Partner saat tiba di tujuan.
            </p>
          )}

          {ride.paymentStatus === 'PAID' && (
            <div className="pt-1 border-t border-white/[0.08] flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Pembayaran lunas terkonfirmasi</span>
            </div>
          )}
        </div>

        {!isCompleted ? (
          <div className="px-4 py-4">
            <button
              type="button"
              onClick={() => advanceRideStatus(ride.id)}
              className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold"
            >
              Perbarui Status Perjalanan
            </button>
          </div>
        ) : (
          <div className="px-4 py-4 space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">Penilaian Perjalanan</h3>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setRating(num)}
                  className="min-w-[44px] min-h-[44px] rounded-md border border-white/[0.14] bg-[#080a1c] flex items-center justify-center"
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
              className="w-full p-3 rounded-md bg-[#080a1c] border border-white/[0.16] text-sm text-white resize-none focus:outline-none focus:border-violet-400"
            />
            <button
              type="button"
              onClick={() => {
                completeRideWithRating(ride.id, rating, review);
                navigate({ screen: 'mobility-history' });
              }}
              className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold"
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
    showToast,
  } = useApp();
  const [address, setAddress] = useState('');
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
    if (!address.trim()) {
      showToast('Ketik alamat pengantaran terlebih dahulu');
      return;
    }
    const activeItems = selectedMenu.filter((i) => i.qty > 0);
    if (!activeItems.length) return;
    const created = createFoodCourierOrder({
      type: 'food',
      serviceName: LOGISTICS_SERVICES.food.brandTitle,
      title: activeItems.map((i) => `${i.qty}x ${i.name}`).join(', '),
      summary: `${activeItems.length} menu · Ongkir ${formatRupiah(deliveryFee)}`,
      pickup: 'Dapur Nusantara Kemang',
      destination: address.trim(),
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
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title="JIVLAY Food"
        subtitle="Pesan & Antar Kuliner"
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c] divide-y divide-white/[0.10]">

        <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-200 space-y-0.5">
            <p className="font-semibold text-emerald-300">Lokasi Pengantaran Fleksibel</p>
            <p className="text-[11px] text-slate-400">
              Ketik alamat penerima secara manual atau gunakan GPS bila perlu.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCaptureGps}
            disabled={gpsPending}
            className="min-h-[38px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.05] text-xs font-semibold text-emerald-300"
          >
            {gpsPending ? 'Mencari...' : 'Pakai GPS (Opsional)'}
          </button>
        </div>

        <div>
          <h2 className="px-4 pt-3.5 pb-2 font-display text-xs font-bold text-slate-300 uppercase tracking-wide">
            Menu Tersedia
          </h2>
          <div className="divide-y divide-white/[0.08]">
            {selectedMenu.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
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
                    className="w-9 h-9 rounded-md border border-white/[0.18] bg-[#080a1c] text-white font-bold"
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
                    className="w-9 h-9 rounded-md bg-violet-700 hover:bg-violet-600 text-white font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-4 py-4 space-y-2.5">
          <label className="block text-xs font-medium text-slate-300">Alamat Pengantaran</label>
          <div className="relative flex items-center">
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ketik alamat pengantaran..."
              className="w-full min-h-[42px] pl-3 pr-10 rounded-md bg-[#080a1c] border border-white/[0.16] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            {address && (
              <button
                type="button"
                onClick={() => setAddress('')}
                aria-label="Hapus alamat pengantaran"
                className="absolute right-2 w-7 h-7 rounded-md hover:bg-white/[0.08] flex items-center justify-center text-slate-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/[0.08]">
            <span>Total Biaya (Termasuk Ongkir)</span>
            <span className="font-mono-num text-violet-300">{formatRupiah(total)}</span>
          </div>
        </div>

        <div className="px-4 py-4">
          <button type="submit" className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold">
            Pesan JIVLAY Food
          </button>
        </div>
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

  const [pickup, setPickup] = useState('');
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
    if (fix) {
      const label = await reverseGeocodeHumanLabel(fix.lat, fix.lng, 'Titik Jemput GPS');
      setPickup(label);
    } else if (detectedLocationLabel) {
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
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title={spec.brandTitle}
        subtitle={spec.capacityLabel}
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c] divide-y divide-white/[0.10]">

        {/* Armada Switcher */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-white/[0.10]">
          {COURIER_TIER_ORDER.map((id) => {
            const tier = LOGISTICS_SERVICES[id];
            const active = serviceId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTier(id)}
                className={`px-3 py-3 text-left transition-colors ${
                  active
                    ? 'bg-violet-950/60 text-white'
                    : 'bg-[#080a1c] text-slate-300 hover:bg-white/[0.03]'
                }`}
              >
                <p className="text-xs font-bold break-words">{tier.brandTitle}</p>
                <p className="text-[11px] text-slate-400 break-words mt-0.5">{tier.capacityLabel}</p>
              </button>
            );
          })}
        </div>

        <div className="px-4 py-4 space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-cyan-300">
                Titik Jemput Barang
              </label>
              <button
                type="button"
                onClick={() => void handleCaptureGps()}
                disabled={gpsPending}
                className="text-[11px] font-semibold text-cyan-300 hover:text-white"
              >
                {gpsPending ? 'Mencari...' : 'Pakai GPS (Opsional)'}
              </button>
            </div>
            <div className="relative flex items-center">
              <input
                type="text"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                placeholder="Ketik alamat titik jemput barang..."
                className="w-full min-h-[44px] pl-3 pr-10 rounded-md bg-[#080a1c] border border-white/[0.16] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
              {pickup && (
                <button
                  type="button"
                  onClick={() => setPickup('')}
                  aria-label="Hapus titik jemput barang"
                  className="absolute right-2 w-7 h-7 rounded-md hover:bg-white/[0.08] flex items-center justify-center text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-pink-300">
              Tujuan Penerima
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Mau kirim ke mana?"
                className="w-full min-h-[44px] pl-3 pr-10 rounded-md bg-[#080a1c] border border-white/[0.16] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
              {destination && (
                <button
                  type="button"
                  onClick={() => setDestination('')}
                  aria-label="Hapus tujuan penerima"
                  className="absolute right-2 w-7 h-7 rounded-md hover:bg-white/[0.08] flex items-center justify-center text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-300">Jenis / Nama Barang</label>
            <input
              type="text"
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.16] text-sm text-white focus:outline-none focus:border-violet-400"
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

        {pickup.trim() && destination.trim() ? (
          <div className="px-4 py-3.5 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-300">
              Harga Jadi
            </span>
            <span className="font-mono-num text-lg font-bold text-violet-300">{formatRupiah(fare)}</span>
          </div>
        ) : (
          <div className="px-4 py-3.5 text-xs text-slate-400">
            Isi titik jemput dan tujuan terlebih dahulu untuk menghitung harga.
          </div>
        )}

        <div className="px-4 py-4">
          <button type="submit" className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold">
            Pesan {spec.brandTitle}
          </button>
        </div>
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
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title="Riwayat Perjalanan"
        subtitle="Daftar perjalanan dan pesanan Anda"
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c] divide-y divide-white/[0.10]">
        <section>
          <h2 className="px-4 pt-3.5 pb-2 font-display text-xs font-bold text-slate-300 uppercase tracking-wide border-b border-white/[0.08]">
            Ojek &amp; Mobil
          </h2>
          {liveRideHistory.length === 0 ? (
            <div className="px-4 py-5 text-xs text-slate-400">
              Tidak ada pesanan
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {liveRideHistory.map((r) => (
                <div key={r.id} className="px-4 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-violet-300">
                      {r.vehicleLabel}
                    </span>
                    <span className="text-slate-400 shrink-0">{r.createdAt}</span>
                  </div>
                  <p className="text-sm font-semibold text-white break-words">
                    {r.pickup} → {r.destination}
                  </p>
                  <div className="flex items-center justify-between text-xs text-slate-300 pt-0.5 gap-2">
                    <span className="break-words">
                      {r.driverName} · {r.status}
                    </span>
                    <span className="font-mono-num font-bold text-white shrink-0">
                      {formatRupiah(r.estimatedFare)}
                    </span>
                  </div>
                  {r.userRating && (
                    <p className="text-xs text-amber-300">
                      Penilaian Anda: {r.userRating}/5 {r.userReview ? `· "${r.userReview}"` : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="px-4 pt-3.5 pb-2 font-display text-xs font-bold text-slate-300 uppercase tracking-wide border-b border-white/[0.08]">
            Food, Courier Motor, Pickup, Box &amp; Truck
          </h2>
          {liveFoodCourierHistory.length === 0 ? (
            <div className="px-4 py-5 text-xs text-slate-400">
              Tidak ada pesanan
            </div>
          ) : (
            <div className="divide-y divide-white/[0.08]">
              {liveFoodCourierHistory.map((fc) => (
                <div key={fc.id} className="px-4 py-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-pink-300">
                      {fc.serviceName} · {fc.status}
                    </span>
                    <span className="text-slate-400 shrink-0">{fc.createdAt}</span>
                  </div>
                  <p className="text-sm font-semibold text-white break-words">{fc.title}</p>
                  <p className="text-xs text-slate-400 break-words">
                    {fc.pickup} → {fc.destination}
                  </p>
                  <div className="flex items-center justify-between pt-0.5 gap-2">
                    <span className="text-[11px] text-slate-400">
                      {fc.gpsCoordinatesLabel
                        ? `Lokasi GPS (${fc.gpsCoordinatesLabel})`
                        : 'Pengiriman terdaftar'}
                    </span>
                    <span className="font-mono-num text-sm font-bold text-violet-300 shrink-0">
                      {formatRupiah(fc.estimatedTotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
