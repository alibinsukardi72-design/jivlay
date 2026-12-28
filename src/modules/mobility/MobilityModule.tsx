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
import refPcxScooterWhiteImg from '../../assets/images/ref_pcx_scooter_white_1798185934487.jpg';
import refJivFoodWhiteImg from '../../assets/images/ref_jivfood_white_1797852541455.jpg';
import refJivKurirBoxClosedImg from '../../assets/images/ref_jivkurir_box_closed_1798185934813.jpg';
import whiteMobilLImg from '../../assets/images/white_mobil_l_1797858015017.jpg';
import whiteMobilXlImg from '../../assets/images/white_mobil_xl_1797858015065.jpg';
import whitePickupBakImg from '../../assets/images/white_pickup_bak_1797858016595.jpg';
import whitePickupBoxImg from '../../assets/images/white_pickup_box_1797858015785.jpg';
import refMobilVanGranmaxImg from '../../assets/images/ref_mobil_van_granmax_1798185937387.jpg';
import whiteEngkelImg from '../../assets/images/white_engkel_1797858018212.jpg';
import refElfMinibusSilverImg from '../../assets/images/ref_elf_minibus_silver_1798185937402.jpg';
import jivlayAuroraServicesBg from '../../assets/images/jivlay_aurora_services_bg_1798185936201.jpg';
import payCashImg from '../../assets/images/pay_icon_cash_1797844497922.jpg';
import payJivpayImg from '../../assets/images/pay_icon_jivpay_1797844498432.jpg';
import {
  JivlayLogo,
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
    image: refPcxScooterWhiteImg,
    imgFilterClass: '-scale-x-100',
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
    image: whiteMobilLImg,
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
    image: refJivFoodWhiteImg,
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
    image: refJivKurirBoxClosedImg,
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
    image: whiteMobilXlImg,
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
    image: whitePickupBakImg,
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
    capacity: '1 Ton',
    image: whitePickupBoxImg,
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
    image: refMobilVanGranmaxImg,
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
    image: refElfMinibusSilverImg,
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
    image: whiteEngkelImg,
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
  const [allServicesOpen, setAllServicesOpen] = useState(false);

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

  // Compute live fares directly from Owner's per-service rates in Firestore (pengaturan_harga/default)
  const vehicleFares = useMemo(() => {
    const effectiveKm = hasRoute ? distanceKm : 3.0;
    const serviceFlat = Math.max(0, pricingConfig.serviceFeeFlat);

    const results: Record<
      FuturisticVehicleId,
      ReturnType<typeof calculateSurgePricing> & { etaMinutes: number }
    > = {} as Record<
      FuturisticVehicleId,
      ReturnType<typeof calculateSurgePricing> & { etaMinutes: number }
    >;

    const byId = new Map<FuturisticVehicleId, FuturisticVehicleOption>(
      FUTURISTIC_VEHICLES.map((item) => [item.id, item])
    );

    VEHICLE_PRICE_TIER_ORDER.forEach((tierId) => {
      const v = byId.get(tierId);
      if (!v) return;
      const rate = pricingConfig.serviceRates[v.id];
      const rawFare = Math.max(
        rate.minFare,
        Math.round((effectiveKm * rate.perKm) / 100) * 100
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
        etaMinutes: Math.max(4, Math.round(effectiveKm * v.etaFactor)),
      };
    });

    return results;
  }, [distanceKm, hasRoute, nowTick, pricingConfig]);

  const selectedVehicle = useMemo(
    () => FUTURISTIC_VEHICLES.find((v) => v.id === selectedVehicleId) ?? null,
    [selectedVehicleId]
  );
  const activeFareInfo = selectedVehicle ? vehicleFares[selectedVehicle.id] : null;
  const selectedPayment = useMemo(
    () => PAYMENT_OPTIONS.find((p) => p.id === selectedPaymentId) ?? null,
    [selectedPaymentId]
  );
  const canSubmitOrder = Boolean(
    selectedVehicle &&
      activeFareInfo &&
      selectedPayment &&
      (isMidtransPaymentConnected || selectedPayment.id === 'cash')
  );

  const ctaLabel = useMemo(() => {
    if (!selectedVehicle || !activeFareInfo) return 'Pesan Sekarang';
    if (!selectedPayment) return 'Pilih Metode Pembayaran dulu';
    if (!isMidtransPaymentConnected && selectedPayment.id !== 'cash') {
      return 'Gunakan Pembayaran Tunai';
    }
    return `Pesan Sekarang · ${selectedPayment.ctaSuffix}`;
  }, [activeFareInfo, selectedPayment, selectedVehicle]);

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
    if (activeSearchField === 'pickup') {
      setPickup(place.label);
      setPickupCoords(place.coords);
    } else if (activeSearchField === 'destination') {
      setDestination(place.label);
      setDestinationCoords(place.coords);
    }
    setActiveSearchField(null);
    setRemoteSuggestions([]);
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
      className="relative w-full h-full flex flex-col overflow-hidden bg-[#f6f8fc] text-slate-900"
      style={{
        backgroundImage:
          'radial-gradient(circle at 12% 0%, rgba(196,181,253,0.28), transparent 40%), radial-gradient(circle at 88% 2%, rgba(147,197,253,0.28), transparent 38%), radial-gradient(circle at 52% 10%, rgba(251,207,232,0.18), transparent 42%)',
      }}
    >
      {/* Top Bar — Exact existing JIVLAY Logo + Subtitle */}
      <header className="shrink-0 z-30 pt-safe pl-safe pr-safe bg-white/95 backdrop-blur-xl border-b border-slate-200/70">
        <div className="w-full max-w-6xl mx-auto min-h-[60px] py-2 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => resetToRoute({ screen: 'home' })}
              aria-label="Kembali ke Halaman Utama"
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex flex-col items-start min-w-0 leading-none">
              <JivlayLogo size="sm" />
              <span className="text-[11px] font-medium text-slate-500 mt-0.5 pl-[42px] truncate">
                Mau ke mana hari ini?
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate({ screen: 'profile' })}
            aria-label="Buka Profil"
            className="w-10 h-10 rounded-full bg-white hover:bg-slate-50 border border-slate-200/90 shadow-[0_3px_12px_rgba(15,23,42,0.06)] flex items-center justify-center text-slate-700 overflow-hidden active:scale-95 transition-all shrink-0"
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
      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div className="w-full max-w-6xl mx-auto px-3.5 sm:px-6 pt-3 pb-28 lg:pb-8 space-y-3.5 lg:grid lg:grid-cols-12 lg:gap-6 lg:space-y-0 lg:items-start">
          {/* Active ride banner if any */}
          {activeRide && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-ride-active' })}
              className="lg:col-span-12 w-full rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-semibold text-emerald-900 truncate">
                {activeRide.status} · {activeRide.destination}
              </span>
              <span className="text-xs font-bold text-emerald-700 shrink-0 whitespace-nowrap">Pantau</span>
            </button>
          )}

          {/* LEFT COLUMN (Desktop) / TOP (Mobile): Pickup+Destination Card + Map Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3.5">
            {/* Pickup & Destination Elevated White Card with soft Aurora top-right corner wash */}
            <div className="relative z-20 rounded-2xl bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(15,23,42,0.06)] px-3.5 py-2.5 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 -right-10 w-56 h-32 opacity-70"
                style={{
                  background:
                    'radial-gradient(circle at 70% 35%, rgba(196,181,253,0.45), rgba(244,114,182,0.22) 42%, rgba(147,197,253,0.2) 66%, transparent 80%)',
                }}
              />
              <div className="relative z-10">
                <div
                  aria-hidden="true"
                  className="absolute left-[11px] top-[28px] bottom-[28px] border-l-2 border-dotted border-slate-300"
                />

                {/* Lokasi Penjemputan — KOSONG DARI AWAL, Manual & Bisa Dihapus */}
                <div className="relative flex items-center gap-3 pb-2.5 border-b border-slate-100">
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 shrink-0 rounded-full bg-blue-50 flex items-center justify-center z-10"
                  >
                    <span className="w-3 h-3 rounded-full bg-white border-[3.5px] border-blue-600 shadow-sm" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="jivlay-pickup-input"
                      className="block text-[11px] font-medium text-slate-500 leading-none mb-0.5"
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
                      className="w-full min-h-[28px] bg-transparent text-[15px] font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none truncate"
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
                      className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 shrink-0 active:scale-95 transition-all"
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
                      className="w-9 h-9 rounded-full bg-indigo-50 hover:bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 active:scale-95 transition-all"
                    >
                      <MapPin className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Tujuan — KOSONG DARI AWAL, Manual & Bisa Dihapus */}
                <div className="relative flex items-center gap-3 pt-2.5">
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 shrink-0 rounded-full bg-rose-50 flex items-center justify-center z-10"
                  >
                    <MapPin className="w-4 h-4 text-rose-500 fill-rose-500/20" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="jivlay-destination-input"
                      className="block text-[11px] font-medium text-slate-500 leading-none mb-0.5"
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
                      className="w-full min-h-[28px] bg-transparent text-[15px] font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none truncate"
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
                      className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 shrink-0 active:scale-95 transition-all"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveSearchField((prev) => (prev === 'destination' ? null : 'destination'))}
                      aria-label="Cari alamat tujuan"
                      className="w-9 h-9 rounded-full bg-indigo-50 hover:bg-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 active:scale-95 transition-all"
                    >
                      <Navigation className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {activeSearchField && (
                <div className="mt-2.5 rounded-xl bg-white border border-slate-200 shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                  <div className="flex items-center justify-between px-3 py-2 text-[11px] text-slate-500 sticky top-0 bg-slate-50/95 z-10">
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
                      className="text-indigo-600 font-semibold"
                    >
                      Tutup
                    </button>
                  </div>

                  {activeSearchField === 'pickup' && (
                    <button
                      type="button"
                      onClick={() => void handleManualUseMyGps()}
                      disabled={gpsPending}
                      className="w-full px-3 py-2.5 hover:bg-blue-50/70 text-left flex items-center gap-2.5 text-xs transition-colors"
                    >
                      <Crosshair className={`w-4 h-4 text-blue-600 shrink-0 ${gpsPending ? 'animate-spin' : ''}`} />
                      <div className="min-w-0">
                        <p className="font-semibold text-blue-700">
                          {gpsPending ? 'Membaca lokasi GPS...' : 'Gunakan lokasi saya saat ini (opsional)'}
                        </p>
                        <p className="text-[11px] text-slate-500">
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
                      className="w-full px-3 py-2.5 hover:bg-indigo-50/60 text-left flex items-center gap-2.5 text-xs transition-colors"
                    >
                      <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-indigo-700">Pilih &amp; geser pin di peta</p>
                        <p className="text-[11px] text-slate-500">Atur titik jemput langsung di peta</p>
                      </div>
                    </button>
                  )}

                  {matchingPlaces.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-slate-500">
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
                        className="w-full px-3 py-2.5 hover:bg-indigo-50/60 text-left flex items-center gap-2.5 text-xs transition-colors"
                      >
                        <MapPin
                          className={`w-4 h-4 shrink-0 ${
                            activeSearchField === 'pickup' ? 'text-blue-600' : 'text-rose-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{place.label}</p>
                          <p className="text-[11px] text-slate-500 truncate">{place.area}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Map Preview Card with "Lihat Peta" button */}
            <div className="relative w-full h-[176px] sm:h-[210px] lg:h-[280px] rounded-2xl overflow-hidden border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.06)] bg-[#eef2f9]">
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

            {/* Subtle route info text under map (unboxed, clean typography) */}
            {hasRoute && (
              <div className="flex items-center justify-between gap-2 px-1 text-xs text-slate-600">
                <span>
                  Jarak <strong className="font-mono-num text-slate-900">{distanceKm} km</strong>
                  {activeFareInfo && (
                    <>
                      {' · '}
                      <span>~{activeFareInfo.etaMinutes} mnt</span>
                    </>
                  )}
                </span>
                {activeFareInfo?.isActive && (
                  <span className="text-amber-700 font-semibold truncate max-w-[55%]">
                    {activeFareInfo.customerLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (Desktop) / BOTTOM (Mobile): Pilih Layanan (2-col grid) + Metode Pembayaran */}
          <div className="lg:col-span-7 space-y-4">
            {/* Section Header + 2-Column Service Grid on JIVLAY Aurora Rainbow Background */}
            <section className="relative -mx-3.5 sm:mx-0 px-3.5 sm:px-5 pt-4 pb-5 sm:rounded-3xl overflow-hidden shadow-[0_12px_36px_rgba(91,33,182,0.18)]">
              <img
                src={jivlayAuroraServicesBg}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-fuchsia-500/15"
              />

              <div className="relative z-10 space-y-3">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h2 className="font-display text-[18px] sm:text-[19px] font-extrabold text-[#120d36] tracking-tight drop-shadow-[0_1px_6px_rgba(255,255,255,0.65)]">
                    Pilih Layanan
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAllServicesOpen(true)}
                    className="min-h-[32px] inline-flex items-center gap-0.5 text-[13px] font-semibold text-[#3b1d95] hover:text-[#2e1065] drop-shadow-[0_1px_6px_rgba(255,255,255,0.75)] whitespace-nowrap shrink-0"
                  >
                    <span>Lihat Semua</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* 2-Column Cards — Exact Reference Grid (10 Services) */}
                <div
                  role="radiogroup"
                  aria-label="Pilih Layanan dan Kendaraan"
                  className="grid grid-cols-2 gap-3"
                >
                  {FUTURISTIC_VEHICLES.map((item, idx) => {
                    const isSelected = selectedVehicleId === item.id;
                    const hasSelection = selectedVehicleId !== null;
                    const surfaceClass = isSelected
                      ? 'bg-white border-2 border-emerald-500 shadow-[0_10px_28px_rgba(16,185,129,0.3)] opacity-100 scale-[1.01]'
                      : idx >= 8
                        ? 'bg-white/70 backdrop-blur-md border border-white/65 shadow-[0_8px_20px_rgba(76,29,149,0.16)]'
                        : idx >= 6
                          ? 'bg-white/78 backdrop-blur-md border border-white/70 shadow-[0_8px_20px_rgba(76,29,149,0.15)]'
                          : 'bg-white/95 backdrop-blur-md border border-white/85 shadow-[0_8px_22px_rgba(67,56,202,0.16)]';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSelectedVehicleId(item.id)}
                        className={`group relative rounded-[20px] overflow-hidden text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${surfaceClass} ${
                          !isSelected && hasSelection
                            ? 'opacity-80 hover:opacity-100'
                            : !isSelected
                              ? 'hover:bg-white/95 hover:shadow-[0_10px_26px_rgba(76,29,149,0.22)]'
                              : ''
                        }`}
                      >
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="absolute top-2.5 right-2.5 z-20 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm"
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}

                        <div className="relative z-10 px-3 pt-2.5 pb-3 flex flex-col justify-between min-h-[132px] sm:min-h-[148px]">
                          <div className="flex-1 min-h-[76px] sm:min-h-[88px] w-full flex items-center justify-center pb-1">
                            <img
                              src={item.image}
                              alt={item.label}
                              referrerPolicy="no-referrer"
                              className={`max-h-[74px] sm:max-h-[88px] w-auto max-w-full object-contain mix-blend-multiply brightness-[1.03] contrast-[1.05] transition-transform duration-200 ${
                                item.imgFilterClass ?? ''
                              } ${isSelected ? 'scale-105' : 'group-hover:scale-105'}`}
                            />
                          </div>
                          <div className="shrink-0">
                            <span
                              className={`block font-display text-[15px] sm:text-[16px] font-extrabold leading-tight truncate ${
                                isSelected ? 'text-emerald-700' : 'text-[#0f1742]'
                              }`}
                            >
                              {item.label}
                            </span>
                            {item.capacity ? (
                              <span className="block text-[11px] sm:text-[12px] font-medium text-[#334155] leading-[1.2] mt-0.5 break-words">
                                {item.capacity}
                              </span>
                            ) : (
                              <span aria-hidden="true" className="block h-[14px]" />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Metode Pembayaran — Appears AFTER selecting a service/vehicle */}
            {selectedVehicle && activeFareInfo && (
              <div className="pt-3 space-y-2.5 border-t border-slate-200 animate-[fadeIn_180ms_ease-out]">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1.5">
                    <Wallet className="w-4 h-4 text-indigo-600" />
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      Metode Pembayaran
                    </h3>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-emerald-700">
                    Total {formatRupiah(activeFareInfo.finalFare)}
                  </span>
                </div>

                <div
                  className="grid grid-cols-1 gap-2.5"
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
                          className={`w-full rounded-2xl p-2.5 flex items-center gap-3 text-left transition-all duration-200 ${
                            isSelected
                              ? 'bg-emerald-50 border-2 border-emerald-500 shadow-[0_6px_18px_rgba(16,185,129,0.16)]'
                              : 'bg-white border border-slate-200 hover:border-indigo-300 shadow-[0_2px_10px_rgba(15,23,42,0.04)]'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <img
                              src={opt.image}
                              alt={opt.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-[13px] font-bold leading-tight truncate text-emerald-800">
                              {opt.title}
                            </p>
                            <p className="text-[11px] truncate mt-0.5 text-emerald-700/80">
                              {opt.subtitle} · Aktif
                            </p>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                              isSelected
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-slate-300 bg-white'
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
                        <div
                          key={opt.id}
                          className="w-full rounded-2xl p-3 bg-white border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.04)] space-y-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewPaymentBrand('bank_transfer')}
                            className="w-full flex flex-col items-center text-center gap-1.5 py-1 rounded-xl hover:bg-slate-50 transition-colors"
                          >
                            <BankBuildingIcon size="md" />
                            <div>
                              <p className="font-display text-[13px] font-bold leading-tight text-slate-900">
                                Transfer Bank
                              </p>
                              <p className="text-[11px] text-amber-700 mt-0.5">
                                Belum dapat digunakan · Ketuk logo untuk melihat
                              </p>
                            </div>
                          </button>

                          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('bca')}
                              aria-label="Lihat detail BCA"
                              className="min-h-[46px] rounded-xl bg-white hover:bg-blue-50/40 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <BcaLogo size="sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('mandiri')}
                              aria-label="Lihat detail Mandiri"
                              className="min-h-[46px] rounded-xl bg-white hover:bg-amber-50/40 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <MandiriLogo size="sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('bri')}
                              aria-label="Lihat detail BRI"
                              className="min-h-[46px] rounded-xl bg-white hover:bg-blue-50/40 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <BriLogo size="sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('bni')}
                              aria-label="Lihat detail BNI"
                              className="min-h-[46px] rounded-xl bg-white hover:bg-teal-50/40 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <BniLogo size="sm" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    if (opt.id === 'ewallet') {
                      return (
                        <div
                          key={opt.id}
                          className="w-full rounded-2xl p-3 bg-white border border-slate-200 shadow-[0_2px_10px_rgba(15,23,42,0.04)] space-y-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewPaymentBrand('ewallet')}
                            className="w-full flex items-center justify-between gap-2 text-left rounded-xl hover:bg-slate-50 p-1 transition-colors"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-[13px] font-bold leading-tight text-slate-900">
                                E-Wallet &amp; QRIS
                              </p>
                              <p className="text-[11px] text-amber-700 mt-0.5">
                                QRIS, OVO, ShopeePay, DANA · Ketuk logo untuk melihat
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>

                          <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('qris')}
                              aria-label="Lihat detail QRIS"
                              className="min-h-[54px] rounded-xl bg-white hover:bg-slate-50 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <QrisLogo size="sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('ovo')}
                              aria-label="Lihat detail OVO"
                              className="min-h-[54px] rounded-xl bg-white hover:bg-purple-50/40 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <OvoLogo size="sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('shopeepay')}
                              aria-label="Lihat detail ShopeePay"
                              className="min-h-[54px] rounded-xl bg-white hover:bg-orange-50/40 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <ShopeePayLogo size="sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewPaymentBrand('dana')}
                              aria-label="Lihat detail DANA"
                              className="min-h-[54px] rounded-xl bg-white hover:bg-sky-50/40 border border-slate-200 shadow-[0_1px_4px_rgba(15,23,42,0.06)] flex items-center justify-center p-1.5 transition-all active:scale-95"
                            >
                              <DanaLogo size="sm" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    // Saldo JIVPay (preview only, read-only balance, cannot top up or pay)
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreviewPaymentBrand('jivpay')}
                        className="w-full rounded-2xl p-2.5 flex items-center gap-3 text-left bg-white border border-slate-200 hover:border-indigo-300 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all active:scale-[0.99]"
                      >
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                          <img
                            src={opt.image}
                            alt={opt.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-[13px] font-bold leading-tight truncate text-slate-900">
                            {opt.title}
                          </p>
                          <p className="text-[11px] truncate mt-0.5 text-amber-700">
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
            <div className="hidden lg:block pt-2">
              <button
                type="submit"
                disabled={!canSubmitOrder || resolvingOrderCoords}
                className={`relative w-full min-h-[54px] px-6 rounded-full text-[15px] font-bold tracking-wide flex items-center justify-center transition-all ${
                  canSubmitOrder && !resolvingOrderCoords
                    ? 'bg-gradient-to-r from-[#2563eb] via-[#6d28d9] to-[#c026d3] text-white shadow-[0_12px_30px_rgba(99,102,241,0.36)] hover:brightness-105 active:scale-[0.99]'
                    : 'bg-gradient-to-r from-[#2563eb]/55 via-[#6d28d9]/55 to-[#c026d3]/55 text-white/90 cursor-not-allowed'
                }`}
              >
                <span className="truncate px-8">
                  {resolvingOrderCoords ? 'Menyiapkan peta...' : ctaLabel}
                </span>
                <span className="absolute right-2.5 w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                  <ArrowRight className="w-4 h-4 text-white" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA — Aurora Blue-Purple-Pink Gradient matching Reference */}
      <div className="lg:hidden shrink-0 z-30 px-3.5 pt-2 pb-[calc(0.65rem+var(--safe-bottom,0px))] pl-safe pr-safe bg-gradient-to-t from-white via-white/96 to-white/80 backdrop-blur-md border-t border-slate-200/70">
        <button
          type="submit"
          disabled={!canSubmitOrder || resolvingOrderCoords}
          className={`relative w-full min-h-[50px] px-5 rounded-full text-[15px] font-bold tracking-wide flex items-center justify-center transition-all ${
            canSubmitOrder && !resolvingOrderCoords
              ? 'bg-gradient-to-r from-[#2563eb] via-[#6d28d9] to-[#c026d3] text-white shadow-[0_10px_28px_rgba(99,102,241,0.36)] active:scale-[0.98]'
              : 'bg-gradient-to-r from-[#2563eb]/55 via-[#6d28d9]/55 to-[#c026d3]/55 text-white/90 cursor-not-allowed'
          }`}
        >
          <span className="truncate px-8">
            {resolvingOrderCoords ? 'Menyiapkan peta...' : ctaLabel}
          </span>
          <span className="absolute right-2 w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
            <ArrowRight className="w-4 h-4 text-white" />
          </span>
        </button>
      </div>

      {/* Fullscreen Map Modal when user taps "Lihat Peta" or pin icon */}
      {mapExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Peta Interaktif JIVLAY"
          className="fixed inset-0 z-50 flex flex-col bg-white"
        >
          <div className="shrink-0 px-4 py-2.5 pt-safe flex flex-col gap-2 border-b border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMapExpanded(false)}
                aria-label="Tutup Peta"
                className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <span className="font-display text-sm font-bold text-slate-900">
                Geser Pin di Peta
              </span>
              <button
                type="button"
                onClick={() => setMapExpanded(false)}
                className="min-h-[36px] px-3 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
              >
                Selesai
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setMapPinMode('pickup')}
                className={`min-h-[34px] rounded-lg text-xs font-bold transition-all ${
                  mapPinMode === 'pickup'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Titik Jemput
              </button>
              <button
                type="button"
                onClick={() => setMapPinMode('destination')}
                className={`min-h-[34px] rounded-lg text-xs font-bold transition-all ${
                  mapPinMode === 'destination'
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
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
          <div className="shrink-0 px-4 py-3 pb-safe bg-white border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500">
                {mapPinMode === 'pickup'
                  ? reverseGeocodingPickup
                    ? 'Memperbarui alamat titik jemput...'
                    : 'Titik Jemput (ketuk / geser pin biru)'
                  : 'Tujuan (ketuk / geser pin merah)'}
              </p>
              <p className="text-xs font-bold text-slate-900 truncate">
                {mapPinMode === 'pickup'
                  ? pickup || 'Ketuk peta atau geser pin untuk memilih titik jemput'
                  : destination || 'Ketuk peta atau geser pin untuk memilih tujuan'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMapExpanded(false)}
              className="shrink-0 min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#2563eb] via-[#7c3aed] to-[#c026d3] text-white text-xs font-bold"
            >
              Gunakan Titik
            </button>
          </div>
        </div>
      )}

      {/* Draggable Pickup Pin Confirmation Map — Opens AFTER clicking "Pesan Sekarang" */}
      {pickupConfirmOpen && selectedVehicle && activeFareInfo && selectedPayment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Titik Jemput di Peta"
          className="fixed inset-0 z-50 flex flex-col bg-white"
        >
          <div className="shrink-0 h-14 px-4 pt-safe flex items-center justify-between border-b border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setPickupConfirmOpen(false)}
              aria-label="Kembali ubah pesanan"
              className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="text-center min-w-0">
              <p className="font-display text-sm font-bold text-slate-900 truncate">
                Geser Pin Titik Jemput
              </p>
              <p className="text-[10px] text-slate-500">
                Geser pin biru tepat ke lokasi penjemputan
              </p>
            </div>
            <div className="w-10 h-10 shrink-0" />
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
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[330] px-3.5 py-1.5 rounded-full bg-white/95 border border-blue-200 shadow-md text-[11px] font-semibold text-blue-700 whitespace-nowrap">
              {reverseGeocodingPickup
                ? 'Memperbarui alamat dari pin...'
                : 'Geser pin biru atau ketuk peta'}
            </div>
          </div>

          <div className="shrink-0 px-4 pt-3.5 pb-[calc(0.9rem+var(--safe-bottom,0px))] bg-white border-t border-slate-200 shadow-[0_-8px_28px_rgba(15,23,42,0.08)] space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="confirm-pickup-input"
                className="block text-[11px] font-semibold text-blue-700"
              >
                Alamat Titik Jemput (otomatis berubah saat pin digeser)
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/40 px-3 py-2">
                <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                <input
                  id="confirm-pickup-input"
                  type="text"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="Ketik alamat titik jemput..."
                  className="flex-1 min-w-0 bg-transparent text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                {pickup && (
                  <button
                    type="button"
                    onClick={() => setPickup('')}
                    aria-label="Hapus alamat titik jemput"
                    className="w-7 h-7 rounded-full bg-white hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
              <span className="truncate">
                Ke <strong className="text-slate-900">{destination}</strong>
              </span>
              <span className="font-mono-num font-bold text-emerald-700 shrink-0">
                {formatRupiah(activeFareInfo.finalFare)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleConfirmPickupAndOrder}
              disabled={!pickup.trim() || reverseGeocodingPickup}
              className="w-full min-h-[50px] px-5 rounded-full bg-gradient-to-r from-[#2563eb] via-[#6d28d9] to-[#c026d3] text-white text-sm font-bold shadow-[0_10px_28px_rgba(99,102,241,0.36)] active:scale-[0.98] disabled:opacity-60 transition-all"
            >
              {reverseGeocodingPickup
                ? 'Memperbarui alamat...'
                : 'Konfirmasi Titik Jemput & Pesan'}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Sheet: Semua Layanan (triggered by "Lihat Semua >") */}
      {allServicesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Semua Layanan JIVLAY"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-0 sm:p-5"
          onClick={() => setAllServicesOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[82dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden pb-safe sm:pb-0"
          >
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Semua Layanan ({FUTURISTIC_VEHICLES.length})
              </h3>
              <button
                type="button"
                onClick={() => setAllServicesOpen(false)}
                aria-label="Tutup daftar layanan"
                className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 overflow-y-auto divide-y divide-slate-100">
              {FUTURISTIC_VEHICLES.map((item) => {
                const active = selectedVehicleId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedVehicleId(item.id);
                      setAllServicesOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 flex items-center gap-3 text-left rounded-xl transition-colors ${
                      active ? 'bg-emerald-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-16 h-12 rounded-xl bg-white flex items-center justify-center overflow-hidden shrink-0">
                      <img
                        src={item.image}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        className={`max-h-10 w-auto object-contain mix-blend-multiply brightness-[1.03] contrast-[1.05] ${
                          item.imgFilterClass ?? ''
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-bold truncate ${active ? 'text-emerald-700' : 'text-slate-900'}`}>
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {item.capacity || item.adminLabel}
                      </p>
                    </div>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${active ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300'}`}>
                      {active && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Detail Preview Metode Pembayaran Non-Tunai (hanya lihat logo, pembayaran belum aktif) */}
      {previewPaymentBrand && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail ${PAYMENT_BRAND_LABELS[previewPaymentBrand]}`}
          className="fixed inset-0 z-50 flex flex-col bg-[#f6f8fc] text-slate-900"
        >
          <div className="shrink-0 px-4 py-3 pt-safe flex items-center gap-3 bg-white border-b border-slate-200 shadow-sm">
            <button
              type="button"
              onClick={() => setPreviewPaymentBrand(null)}
              aria-label="Kembali ke Metode Pembayaran"
              className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold text-slate-900 truncate">
                {PAYMENT_BRAND_LABELS[previewPaymentBrand]}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Detail Metode Pembayaran
              </p>
            </div>
          </div>

          <div className="scroll-area flex-1 px-4 py-6">
            <div className="max-w-md mx-auto space-y-5">
              {/* Large Brand Logo Showcase */}
              <div className="rounded-3xl bg-white border border-slate-200 shadow-[0_10px_30px_rgba(15,23,42,0.06)] p-7 flex flex-col items-center justify-center text-center gap-4">
                {previewPaymentBrand === 'ovo' && <OvoLogo size="lg" showLabel />}
                {previewPaymentBrand === 'dana' && <DanaLogo size="lg" showLabel />}
                {previewPaymentBrand === 'shopeepay' && <ShopeePayLogo size="lg" showLabel />}
                {previewPaymentBrand === 'qris' && <QrisLogo size="lg" />}
                {previewPaymentBrand === 'bca' && <BcaLogo size="lg" />}
                {previewPaymentBrand === 'bri' && <BriLogo size="lg" />}
                {previewPaymentBrand === 'bni' && <BniLogo size="lg" />}
                {previewPaymentBrand === 'mandiri' && <MandiriLogo size="lg" />}

                {previewPaymentBrand === 'bank_transfer' && (
                  <div className="w-full flex flex-col items-center gap-4">
                    <BankBuildingIcon size="lg" />
                    <p className="font-display text-lg font-bold text-slate-900">
                      Transfer Bank
                    </p>
                    <div className="w-full grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('bca')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-blue-50/40 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <BcaLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('mandiri')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-amber-50/40 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <MandiriLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('bri')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-blue-50/40 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <BriLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('bni')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-teal-50/40 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <BniLogo size="md" />
                      </button>
                    </div>
                  </div>
                )}

                {previewPaymentBrand === 'ewallet' && (
                  <div className="w-full flex flex-col items-center gap-4">
                    <p className="font-display text-lg font-bold text-slate-900">
                      E-Wallet &amp; QRIS
                    </p>
                    <div className="w-full grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('qris')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <QrisLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('ovo')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-purple-50/40 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <OvoLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('shopeepay')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-orange-50/40 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <ShopeePayLogo size="md" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPaymentBrand('dana')}
                        className="p-3.5 rounded-2xl bg-white hover:bg-sky-50/40 border border-slate-200 shadow-[0_2px_8px_rgba(15,23,42,0.05)] flex items-center justify-center transition-all active:scale-95"
                      >
                        <DanaLogo size="md" />
                      </button>
                    </div>
                  </div>
                )}

                {previewPaymentBrand === 'jivpay' && (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-28 h-28 rounded-3xl overflow-hidden border-2 border-slate-200 shadow-lg bg-slate-100">
                      <img
                        src={payJivpayImg}
                        alt="Saldo JIVPay"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <p className="font-display text-lg font-bold text-slate-900">
                      Saldo JIVPay
                    </p>
                    <div className="px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200">
                      <p className="text-[11px] text-slate-500">Saldo Saat Ini</p>
                      <p className="font-mono-num text-xl font-bold text-slate-800">
                        {formatRupiah(jivpayBalance)}
                      </p>
                    </div>
                  </div>
                )}

                <p className="font-display text-base font-bold text-slate-900">
                  {PAYMENT_BRAND_LABELS[previewPaymentBrand]}
                </p>
              </div>

              {/* Midtrans Notice shown after clicking Bayar or Top Up — No VA numbers, no payment QR codes */}
              {midtransNoticeAction && (
                <div
                  role="alert"
                  className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-4 text-center space-y-1.5 shadow-sm"
                >
                  <p className="text-sm font-bold text-amber-900">
                    {NON_CASH_UNAVAILABLE_MESSAGE}
                  </p>
                  <p className="text-xs text-amber-800/90">
                    Saat ini hanya pembayaran <strong>Tunai</strong> yang dapat dilanjutkan.
                  </p>
                </div>
              )}

              {/* Active Clickable Buttons — Stop at Midtrans notice, zero balance mutation, zero VA/QR */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMidtransNoticeAction('topup');
                    showToast(NON_CASH_UNAVAILABLE_MESSAGE);
                  }}
                  className="min-h-[48px] px-4 rounded-xl bg-gradient-to-r from-[#2563eb] via-[#6d28d9] to-[#c026d3] hover:brightness-105 text-white text-sm font-bold shadow-[0_8px_22px_rgba(99,102,241,0.35)] active:scale-[0.98] transition-all cursor-pointer"
                >
                  Top Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMidtransNoticeAction('bayar');
                    showToast(NON_CASH_UNAVAILABLE_MESSAGE);
                  }}
                  className="min-h-[48px] px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 text-white text-sm font-bold shadow-[0_8px_22px_rgba(16,185,129,0.32)] active:scale-[0.98] transition-all cursor-pointer"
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
                className="w-full min-h-[48px] px-5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md transition-colors"
              >
                Kembali · Gunakan Tunai
              </button>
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
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title="Status Perjalanan" />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] p-6 text-center text-sm text-slate-400">Belum ada perjalanan aktif.</div>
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
    <div className="relative w-full h-full overflow-hidden">
      <TopBar title="Status Perjalanan" subtitle={ride.vehicleLabel} />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">
        {/* Status Stepper */}
        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-white">{statusHeadline}</h2>
            <span className="font-mono-num text-xs text-violet-300 shrink-0">
              ETA {ride.etaMinutes} mnt
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {steps.map((s, idx) => (
              <div key={s} className="space-y-1.5 min-w-0">
                <div
                  className={`h-1.5 rounded-full ${
                    idx <= stepIdx ? 'bg-gradient-to-r from-blue-400 to-pink-400' : 'bg-white/15'
                  }`}
                />
                <p className="text-[9px] leading-tight text-slate-300 line-clamp-2">{s}</p>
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
              <span>Peta &amp; Lokasi Partner</span>
            </div>
            <span className="font-mono-num text-[10px] text-cyan-300">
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
        <div className="rounded-2xl crystal-glass p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              Informasi Partner
            </h3>
          </div>
          <div className="flex items-center gap-3.5">
            <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-white/20 bg-white/[0.06] flex items-center justify-center shadow-lg">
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
              <p className="text-sm font-bold text-white truncate">{ride.driverName}</p>
              <p className="text-xs text-slate-300 mt-0.5 truncate">
                {ride.vehicleModel} · <span className="font-mono-num">{ride.plateNumber}</span>
              </p>
              <div className="flex items-center gap-1 text-amber-300 font-mono-num text-xs font-semibold mt-1">
                <Star className="w-3.5 h-3.5 fill-amber-300" />
                <span>{ride.driverRating}</span>
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-white/[0.08] text-xs text-slate-300 space-y-1">
            <p>Jemput: {ride.pickup}</p>
            <p>Tujuan: {ride.destination}</p>
            <p className="font-mono-num font-semibold text-emerald-300">
              Harga: {formatRupiah(ride.estimatedFare)}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => openCustomerDriverChat(ride)}
              aria-label="Chat Partner"
              className="min-h-[42px] rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-cyan-400/30 text-xs font-semibold text-cyan-200 flex items-center justify-center gap-1.5"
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
                    className="min-h-[42px] rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-1.5"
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
                  className="min-h-[42px] rounded-xl bg-white/[0.06] border border-white/15 text-xs font-semibold text-slate-400 flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>Telepon</span>
                </button>
              );
            })()}
          </div>
        </div>

        {/* Detail Pembayaran & Status */}
        <div className="rounded-2xl crystal-glass p-4 space-y-3 border border-emerald-400/25">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-white">
              Detail Pembayaran
            </h3>
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                ride.paymentStatus === 'PAID'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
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

          {/* Non-cash payments disabled until Midtrans payment gateway + webhook verification is connected */}
          {!isCashPaymentMethod(ride.paymentMethod) && ride.paymentStatus !== 'PAID' && (
            <div className="pt-2 space-y-2.5 border-t border-white/[0.08]">
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 p-3 text-[11px] text-amber-100 leading-relaxed">
                {NON_CASH_UNAVAILABLE_MESSAGE}
              </div>
              <button
                type="button"
                onClick={() => showToast(NON_CASH_UNAVAILABLE_MESSAGE)}
                className="w-full min-h-[44px] rounded-xl bg-white/[0.08] border border-white/15 text-slate-200 text-xs font-bold"
              >
                Pembayaran {ride.paymentMethod} (Belum Tersedia)
              </button>
            </div>
          )}

          {/* Tunai / Cash info */}
          {isCashPaymentMethod(ride.paymentMethod) && ride.paymentStatus !== 'PAID' && (
            <p className="text-[11px] text-slate-300 pt-1 border-t border-white/[0.08]">
              Bayar uang tunai sebesar{' '}
              <strong className="font-mono-num text-white">
                {formatRupiah(ride.estimatedFare)}
              </strong>{' '}
              langsung ke Partner saat tiba di tujuan.
            </p>
          )}

          {/* Paid state message */}
          {ride.paymentStatus === 'PAID' && (
            <div className="pt-1 border-t border-white/[0.08] flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Pembayaran lunas terkonfirmasi</span>
            </div>
          )}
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
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="JIVLAY Food"
        subtitle="Pesan & Antar Kuliner"
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">

        <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-emerald-100 space-y-0.5">
              <p className="font-semibold">Lokasi Pengantaran Fleksibel</p>
              <p className="text-[11px] text-emerald-200/80">
                Ketik alamat penerima secara manual atau gunakan GPS bila perlu.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={gpsPending}
              className="min-h-[38px] px-3 rounded-xl bg-emerald-500/25 border border-emerald-300/40 text-xs font-semibold text-white"
            >
              {gpsPending ? 'Mencari...' : 'Pakai GPS (Opsional)'}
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
          <div className="relative flex items-center">
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ketik alamat pengantaran..."
              className="w-full min-h-[44px] pl-3.5 pr-10 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-400"
            />
            {address && (
              <button
                type="button"
                onClick={() => setAddress('')}
                aria-label="Hapus alamat pengantaran"
                className="absolute right-2 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300"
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
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={spec.brandTitle}
        subtitle={spec.capacityLabel}
      />
      <form onSubmit={handleSubmit} className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-20">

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
            <div className="relative flex items-center">
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Mau kirim ke mana?"
                className="w-full min-h-[48px] pl-3.5 pr-10 rounded-xl bg-white/[0.06] border border-pink-400/25 text-sm text-white placeholder:text-slate-400"
              />
              {destination && (
                <button
                  type="button"
                  onClick={() => setDestination('')}
                  aria-label="Hapus tujuan penerima"
                  className="absolute right-2.5 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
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
                {gpsPending ? 'Mencari...' : 'Pakai GPS (Opsional)'}
              </button>
            </div>
            <div className="relative flex items-center">
              <input
                type="text"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                placeholder="Ketik alamat titik jemput barang..."
                className="w-full min-h-[48px] pl-3.5 pr-10 rounded-xl bg-white/[0.06] border border-cyan-400/25 text-sm text-white placeholder:text-slate-400"
              />
              {pickup && (
                <button
                  type="button"
                  onClick={() => setPickup('')}
                  aria-label="Hapus titik jemput barang"
                  className="absolute right-2.5 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300"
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
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-5">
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
