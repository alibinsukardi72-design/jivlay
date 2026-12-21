import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Radio,
  Star,
  User,
  Wallet,
  X,
} from 'lucide-react';
import motorEvImg from '../../assets/images/futuristic_ev_motor_1797843668623.jpg';
import auroraMobilLImg from '../../assets/images/aurora_mobil_l_1797851702039.jpg';
import auroraMobilXlImg from '../../assets/images/aurora_mobil_xl_1797851702884.jpg';
import auroraPickupBakImg from '../../assets/images/aurora_pickup_bak_1797851702879.jpg';
import auroraPickupBoxImg from '../../assets/images/aurora_pickup_box_1797851703242.jpg';
import auroraMobilVanImg from '../../assets/images/aurora_mobil_van_1797851704265.jpg';
import auroraEngkelImg from '../../assets/images/aurora_engkel_1797851702015.jpg';
import payCashImg from '../../assets/images/pay_icon_cash_1797844497922.jpg';
import payQrisImg from '../../assets/images/pay_icon_qris_1797844498651.jpg';
import payBankImg from '../../assets/images/pay_icon_bank_1797844499764.jpg';
import payEwalletImg from '../../assets/images/pay_icon_ewallet_1797844499887.jpg';
import payJivpayImg from '../../assets/images/pay_icon_jivpay_1797844498432.jpg';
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
type BankCode = 'BCA' | 'BRI' | 'Mandiri' | 'BNI';
type EwalletCode = 'GoPay' | 'OVO' | 'DANA' | 'ShopeePay';

interface PaymentOptionConfig {
  id: PaymentOptionId;
  method: DriverPaymentMethod;
  title: string;
  subtitle: string;
  ctaSuffix: string;
  image: string;
}

const PAYMENT_OPTIONS: PaymentOptionConfig[] = [
  {
    id: 'cash',
    method: 'Tunai',
    title: 'Tunai / Cash',
    subtitle: 'Bayar langsung ke Driver',
    ctaSuffix: 'Bayar Tunai',
    image: payCashImg,
  },
  {
    id: 'qris',
    method: 'QRIS',
    title: 'QRIS',
    subtitle: 'Scan QR, semua e-wallet bisa',
    ctaSuffix: 'Bayar QRIS',
    image: payQrisImg,
  },
  {
    id: 'bank_transfer',
    method: 'Transfer Bank',
    title: 'Transfer Bank / Virtual Account',
    subtitle: 'BCA, BRI, Mandiri, BNI',
    ctaSuffix: 'Transfer Bank',
    image: payBankImg,
  },
  {
    id: 'ewallet',
    method: 'E-Wallet',
    title: 'E-Wallet',
    subtitle: 'GoPay, OVO, DANA, ShopeePay',
    ctaSuffix: 'E-Wallet',
    image: payEwalletImg,
  },
  {
    id: 'jivpay',
    method: 'Saldo JIVPay',
    title: 'Saldo JIVPay',
    subtitle: 'Potong saldo otomatis',
    ctaSuffix: 'Saldo JIVPay',
    image: payJivpayImg,
  },
];

const BANK_CODES: BankCode[] = ['BCA', 'BRI', 'Mandiri', 'BNI'];
const EWALLET_CODES: EwalletCode[] = ['GoPay', 'OVO', 'DANA', 'ShopeePay'];
const TOPUP_PRESETS = [25000, 50000, 100000, 200000];

const BANK_VA_PREFIX: Record<BankCode, string> = {
  BCA: '82770',
  BRI: '88810',
  Mandiri: '89508',
  BNI: '80220',
};

function generateVirtualAccount(bank: BankCode, seedSource: string): string {
  const digits = seedSource.replace(/\D/g, '');
  const tail = (digits.length >= 10 ? digits.slice(-10) : `812${digits}4920371`).slice(0, 10);
  return `${BANK_VA_PREFIX[bank]}${tail}`;
}

function formatVaDisplay(va: string): string {
  return va.replace(/(\d{5})(\d{5})(\d+)/, '$1 $2 $3');
}

const QrisMatrixSvg: React.FC<{ value: string }> = ({ value }) => {
  const size = 25;
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const isFinder = (r: number, c: number) => {
      const topLeft = r < 7 && c < 7;
      const topRight = r < 7 && c >= size - 7;
      const bottomLeft = r >= size - 7 && c < 7;
      return topLeft || topRight || bottomLeft;
    };
    const drawFinder = (r: number, c: number, ox: number, oy: number) => {
      const dr = r - oy;
      const dc = c - ox;
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    };
    const filled: Array<{ r: number; c: number }> = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        let on = false;
        if (r < 7 && c < 7) {
          on = drawFinder(r, c, 0, 0);
        } else if (r < 7 && c >= size - 7) {
          on = drawFinder(r, c, size - 7, 0);
        } else if (r >= size - 7 && c < 7) {
          on = drawFinder(r, c, 0, size - 7);
        } else if (r === 6 || c === 6) {
          on = (r + c) % 2 === 0;
        } else if (r >= 16 && r <= 20 && c >= 16 && c <= 20) {
          const ar = r - 16;
          const ac = c - 16;
          on = ar === 0 || ar === 4 || ac === 0 || ac === 4 || (ar === 2 && ac === 2);
        } else if (!isFinder(r, c)) {
          hash ^= (r * 31 + c * 17 + 7);
          hash = Math.imul(hash, 16777619);
          on = ((hash >>> 0) % 100) < 48;
        }
        if (on) filled.push({ r, c });
      }
    }
    return filled;
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="Kode QR pembayaran QRIS"
      className="w-44 h-44 mx-auto block"
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#ffffff" />
      {cells.map((cell) => (
        <rect
          key={`${cell.r}-${cell.c}`}
          x={cell.c}
          y={cell.r}
          width={1}
          height={1}
          fill="#060a18"
        />
      ))}
    </svg>
  );
};

const JivFoodIconSvg: React.FC = () => (
  <svg viewBox="0 0 96 72" role="img" aria-label="JIVFood piring garpu sendok" className="w-full h-full">
    <defs>
      <linearGradient id="auroraFoodGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#7c3aed" />
        <stop offset="52%" stopColor="#ec4899" />
        <stop offset="100%" stopColor="#2563eb" />
      </linearGradient>
    </defs>
    <rect width="96" height="72" fill="#ffffff" />
    {/* Fork (left) */}
    <path
      d="M21 15v16c0 4 3 6 6 6v20a2 2 0 1 1-4 0V37c-3 0-6-2-6-6V15a1.5 1.5 0 0 1 3 0v11h1.5V15a1.5 1.5 0 0 1 3 0v11H26V15a1.5 1.5 0 0 1 3 0v16"
      fill="none"
      stroke="url(#auroraFoodGrad)"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Plate (center) */}
    <circle cx="48" cy="36" r="19" fill="url(#auroraFoodGrad)" opacity="0.14" />
    <circle cx="48" cy="36" r="19" fill="none" stroke="url(#auroraFoodGrad)" strokeWidth="3.6" />
    <circle cx="48" cy="36" r="12" fill="none" stroke="url(#auroraFoodGrad)" strokeWidth="2.2" />
    {/* Spoon (right) */}
    <ellipse cx="75" cy="24" rx="5.5" ry="9" fill="url(#auroraFoodGrad)" opacity="0.18" stroke="url(#auroraFoodGrad)" strokeWidth="2.8" />
    <path d="M75 33v24" stroke="url(#auroraFoodGrad)" strokeWidth="3.4" strokeLinecap="round" />
  </svg>
);

const JivKurirIconSvg: React.FC = () => (
  <svg viewBox="0 0 96 72" role="img" aria-label="JIVKurir kotak paket" className="w-full h-full">
    <defs>
      <linearGradient id="auroraBoxTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#a855f7" />
        <stop offset="100%" stopColor="#f472b6" />
      </linearGradient>
      <linearGradient id="auroraBoxLeft" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#7c3aed" />
        <stop offset="100%" stopColor="#ec4899" />
      </linearGradient>
      <linearGradient id="auroraBoxRight" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ec4899" />
        <stop offset="100%" stopColor="#2563eb" />
      </linearGradient>
    </defs>
    <rect width="96" height="72" fill="#ffffff" />
    <ellipse cx="48" cy="60" rx="22" ry="4" fill="#cbd5e1" opacity="0.55" />
    {/* Top face */}
    <polygon points="48,13 73,25 48,37 23,25" fill="url(#auroraBoxTop)" />
    {/* Left face */}
    <polygon points="23,25 48,37 48,59 23,47" fill="url(#auroraBoxLeft)" />
    {/* Right face */}
    <polygon points="48,37 73,25 73,47 48,59" fill="url(#auroraBoxRight)" />
    {/* Tape strip */}
    <polygon points="42,16 54,22 39,30 33,27" fill="#ffffff" opacity="0.55" />
    <polygon points="36,31 41,33.5 41,42 36,39.5" fill="#ffffff" opacity="0.45" />
    {/* Crisp edge highlight */}
    <polyline points="23,25 48,37 73,25" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinejoin="round" />
    <line x1="48" y1="37" x2="48" y2="59" stroke="#ffffff" strokeWidth="1.4" opacity="0.8" />
  </svg>
);

const VanBesarAuroraSvg: React.FC = () => (
  <svg viewBox="0 0 160 110" role="img" aria-label="Van Besar 12 Orang warna Aurora" className="w-full h-full">
    <defs>
      <linearGradient id="auroraVanBesarBody" x1="0%" y1="35%" x2="100%" y2="65%">
        <stop offset="0%" stopColor="#6d28d9" />
        <stop offset="48%" stopColor="#ec4899" />
        <stop offset="100%" stopColor="#2563eb" />
      </linearGradient>
      <linearGradient id="auroraVanBesarShine" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
    </defs>
    <rect width="160" height="110" fill="#ffffff" />
    {/* Ground shadow */}
    <ellipse cx="80" cy="88" rx="64" ry="6" fill="#0f172a" opacity="0.14" />
    {/* Main large 12-seater van body */}
    <path
      d="M14 78V45c0-6 3-11 8-14l8-5c4-2 8-3 13-3h95c6 0 10 4 11 10l2 38c0 5-3 9-8 9H21c-4 0-7-2-7-2z"
      fill="url(#auroraVanBesarBody)"
    />
    {/* Glossy roof sheen */}
    <path
      d="M32 25h104c4 0 8 2 9 6H24c2-4 4-6 8-6z"
      fill="url(#auroraVanBesarShine)"
    />
    {/* Panoramic passenger windows (12-seat row) */}
    <path d="M18 46c0-4 2-8 6-10l6-4h16v18H18z" fill="#1e293b" opacity="0.92" />
    <rect x="49" y="32" width="24" height="18" rx="2" fill="#0f172a" opacity="0.9" />
    <rect x="76" y="32" width="24" height="18" rx="2" fill="#0f172a" opacity="0.9" />
    <rect x="103" y="32" width="24" height="18" rx="2" fill="#0f172a" opacity="0.9" />
    <rect x="130" y="32" width="17" height="18" rx="2" fill="#0f172a" opacity="0.88" />
    {/* Subtle window highlights */}
    <line x1="25" y1="36" x2="40" y2="36" stroke="#93c5fd" strokeWidth="1.2" opacity="0.55" />
    <line x1="53" y1="36" x2="68" y2="36" stroke="#f9a8d4" strokeWidth="1.2" opacity="0.45" />
    <line x1="80" y1="36" x2="96" y2="36" stroke="#c4b5fd" strokeWidth="1.2" opacity="0.45" />
    {/* Door seams & beltline */}
    <line x1="48" y1="50" x2="48" y2="79" stroke="#ffffff" strokeWidth="1.1" opacity="0.45" />
    <line x1="100" y1="50" x2="100" y2="79" stroke="#ffffff" strokeWidth="1.1" opacity="0.4" />
    <path d="M18 58h131" stroke="#ffffff" strokeWidth="1.2" opacity="0.28" />
    {/* Headlight & taillight */}
    <path d="M14 58h7c2 0 3 2 2 4l-2 3h-7z" fill="#e0f2fe" />
    <rect x="148" y="54" width="4" height="12" rx="1.5" fill="#fb7185" />
    {/* Wheels */}
    <circle cx="42" cy="80" r="11" fill="#0f172a" />
    <circle cx="42" cy="80" r="6.5" fill="#cbd5e1" />
    <circle cx="42" cy="80" r="2.8" fill="#475569" />
    <circle cx="122" cy="80" r="11" fill="#0f172a" />
    <circle cx="122" cy="80" r="6.5" fill="#cbd5e1" />
    <circle cx="122" cy="80" r="2.8" fill="#475569" />
  </svg>
);

interface FuturisticVehicleOption {
  id: FuturisticVehicleId;
  group: 'motor' | 'service' | 'vehicle';
  label: string;
  capacity: string;
  image?: string;
  renderIcon?: () => React.ReactNode;
  rideType: 'ojek' | 'mobil';
  fareMultiplier: number;
  baseExtra: number;
  etaFactor: number;
  whiteBg?: boolean;
}

const FUTURISTIC_VEHICLES: FuturisticVehicleOption[] = [
  {
    id: 'motor',
    group: 'motor',
    label: 'Motor',
    capacity: 'Muat 1 Orang',
    image: motorEvImg,
    rideType: 'ojek',
    fareMultiplier: 1,
    baseExtra: 0,
    etaFactor: 2.3,
  },
  {
    id: 'jivfood',
    group: 'service',
    label: 'JIVFood',
    capacity: 'Pesan Antar Makanan',
    renderIcon: () => <JivFoodIconSvg />,
    rideType: 'ojek',
    fareMultiplier: 1,
    baseExtra: 4000,
    etaFactor: 3.5,
    whiteBg: true,
  },
  {
    id: 'jivkurir',
    group: 'service',
    label: 'JIVKurir',
    capacity: 'Antar Paket & Box',
    renderIcon: () => <JivKurirIconSvg />,
    rideType: 'ojek',
    fareMultiplier: 1.05,
    baseExtra: 5000,
    etaFactor: 3.2,
    whiteBg: true,
  },
  {
    id: 'mobil_l',
    group: 'vehicle',
    label: 'Mobil L',
    capacity: '4 Orang',
    image: auroraMobilLImg,
    rideType: 'mobil',
    fareMultiplier: 1.25,
    baseExtra: 4000,
    etaFactor: 3.1,
    whiteBg: true,
  },
  {
    id: 'mobil_xl',
    group: 'vehicle',
    label: 'Mobil XL',
    capacity: '6 Orang',
    image: auroraMobilXlImg,
    rideType: 'mobil',
    fareMultiplier: 1.55,
    baseExtra: 10000,
    etaFactor: 3.3,
    whiteBg: true,
  },
  {
    id: 'pickup_bak',
    group: 'vehicle',
    label: 'Pickup Bak Kecil',
    capacity: 'Single-Cab bak terbuka',
    image: auroraPickupBakImg,
    rideType: 'mobil',
    fareMultiplier: 1.8,
    baseExtra: 18000,
    etaFactor: 3.8,
    whiteBg: true,
  },
  {
    id: 'pickup_box',
    group: 'vehicle',
    label: 'Pickup Box Kecil',
    capacity: 'Single-Cab box tertutup',
    image: auroraPickupBoxImg,
    rideType: 'mobil',
    fareMultiplier: 1.95,
    baseExtra: 24000,
    etaFactor: 3.9,
    whiteBg: true,
  },
  {
    id: 'mobil_van',
    group: 'vehicle',
    label: 'Mobil Van',
    capacity: 'Van Kargo & Penumpang',
    image: auroraMobilVanImg,
    rideType: 'mobil',
    fareMultiplier: 2.1,
    baseExtra: 30000,
    etaFactor: 3.8,
    whiteBg: true,
  },
  {
    id: 'engkel',
    group: 'vehicle',
    label: 'Engkel',
    capacity: 'Bak terbuka sedang',
    image: auroraEngkelImg,
    rideType: 'mobil',
    fareMultiplier: 2.6,
    baseExtra: 48000,
    etaFactor: 4.5,
    whiteBg: true,
  },
  {
    id: 'van_besar',
    group: 'vehicle',
    label: 'Van Besar',
    capacity: '12 Orang',
    renderIcon: () => <VanBesarAuroraSvg />,
    rideType: 'mobil',
    fareMultiplier: 2.8,
    baseExtra: 58000,
    etaFactor: 4.2,
    whiteBg: true,
  },
];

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

    const pickupIcon = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: `<div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;">
        <div class="jivlay-gps-halo" style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.36);"></div>
        <div style="position:relative;width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 2px 12px rgba(37,99,235,0.8);"></div>
      </div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });
    L.marker(pPt, { icon: pickupIcon, zIndexOffset: 700 })
      .addTo(layer)
      .bindTooltip('Titik Penjemputan', { direction: 'top', offset: [0, -14] });

    if (destinationCoords) {
      const dPt: [number, number] = [destinationCoords.lat, destinationCoords.lng];

      L.polyline([pPt, dPt], {
        color: '#10b981',
        weight: 4,
        opacity: 0.92,
      }).addTo(layer);

      const destIcon = L.divIcon({
        className: 'jivlay-pin-icon-root',
        html: `<div style="position:relative;width:28px;height:34px;display:flex;flex-direction:column;align-items:center;">
          <div style="width:22px;height:22px;border-radius:9999px 9999px 9999px 4px;transform:rotate(-45deg);background:#10b981;border:2.5px solid #ffffff;box-shadow:0 6px 16px rgba(16,185,129,0.65);display:flex;align-items:center;justify-content:center;">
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
        padding: [46, 46],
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
          className="w-10 h-10 rounded-xl bg-[#070d20]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Perkecil peta"
          className="w-10 h-10 rounded-xl bg-[#070d20]/90 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg active:scale-95"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Pusatkan lokasi GPS saya"
          className="w-10 h-10 rounded-xl bg-[#070d20]/90 backdrop-blur-md border border-blue-400/50 text-blue-300 flex items-center justify-center shadow-lg active:scale-95"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
      </div>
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
    latestDeviceGps,
    detectedLocationLabel,
    probeDeviceGps,
    currentUser,
    jivpayBalance,
    topUpJivpayBalance,
  } = useApp();

  const [selectedVehicleId, setSelectedVehicleId] = useState<FuturisticVehicleId | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<PaymentOptionId | null>(null);
  const [selectedBank, setSelectedBank] = useState<BankCode | null>(null);
  const [selectedEwallet, setSelectedEwallet] = useState<EwalletCode | null>(null);
  const [topUpModalOpen, setTopUpModalOpen] = useState(false);
  const [customTopUp, setCustomTopUp] = useState('');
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

  // Compute distinct progressive fares for all 4 futuristic vehicles
  // Motor < Mobil < Mobil L < Mobil XL (guaranteed strictly ascending)
  const vehicleFares = useMemo(() => {
    const effectiveKm = hasRoute ? distanceKm : 3.0;
    const motorMin = pricingConfig.ojekMotorBaseFare;
    const motorRaw = Math.max(
      motorMin,
      Math.round((motorMin * 0.5 + effectiveKm * pricingConfig.ojekMotorPerKm) / 500) * 500
    );
    const mobilMin = pricingConfig.ojekMobilBaseFare;
    const mobilRaw = Math.max(
      mobilMin,
      Math.round((mobilMin * 0.5 + effectiveKm * pricingConfig.ojekMobilPerKm) / 500) * 500
    );
    const serviceFlat = Math.max(0, pricingConfig.serviceFeeFlat);

    const results: Record<
      FuturisticVehicleId,
      ReturnType<typeof calculateSurgePricing> & { etaMinutes: number }
    > = {} as Record<
      FuturisticVehicleId,
      ReturnType<typeof calculateSurgePricing> & { etaMinutes: number }
    >;

    let lastFinal = 0;
    FUTURISTIC_VEHICLES.forEach((v) => {
      const base = v.id === 'motor' ? motorRaw : mobilRaw;
      let computedBase =
        Math.round((base * v.fareMultiplier + v.baseExtra) / 500) * 500 + serviceFlat;
      if (computedBase <= lastFinal) {
        computedBase = lastFinal + 4000;
      }
      const surge = calculateSurgePricing(
        computedBase,
        pricingConfig.surgeSlots,
        nowTick,
        pricingConfig.commissionPercent
      );
      lastFinal = computedBase;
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
  const previewVaNumber = useMemo(() => {
    if (!selectedBank) return '';
    return generateVirtualAccount(selectedBank, currentUser.phone || currentUser.id || '81234567890');
  }, [currentUser.id, currentUser.phone, selectedBank]);
  const isJivpayInsufficient = Boolean(
    selectedPaymentId === 'jivpay' && activeFareInfo && jivpayBalance < activeFareInfo.finalFare
  );
  const needsBankPick = selectedPaymentId === 'bank_transfer' && !selectedBank;
  const needsEwalletPick = selectedPaymentId === 'ewallet' && !selectedEwallet;
  const canSubmitOrder = Boolean(
    selectedVehicle &&
      activeFareInfo &&
      selectedPayment &&
      !needsBankPick &&
      !needsEwalletPick &&
      !isJivpayInsufficient
  );

  const ctaLabel = useMemo(() => {
    if (!selectedVehicle || !activeFareInfo) return 'Pilih Kendaraan Dulu';
    if (!selectedPayment) return 'Pilih Metode Pembayaran dulu';
    if (needsBankPick) return 'Pilih Bank Virtual Account dulu';
    if (needsEwalletPick) return 'Pilih E-Wallet dulu';
    if (isJivpayInsufficient) return 'Saldo tidak cukup, Top Up dulu';
    return `Pesan Sekarang - ${selectedPayment.ctaSuffix}`;
  }, [activeFareInfo, isJivpayInsufficient, needsBankPick, needsEwalletPick, selectedPayment, selectedVehicle]);

  const handleCopyVa = async (vaText: string) => {
    try {
      await navigator.clipboard.writeText(vaText);
      showToast('Nomor Virtual Account disalin');
    } catch {
      showToast('Salin nomor VA secara manual');
    }
  };

  const handleConfirmTopUp = (amount: number) => {
    if (!Number.isFinite(amount) || amount < 1000) {
      showToast('Minimal Top Up Rp 1.000');
      return;
    }
    topUpJivpayBalance(amount);
    setCustomTopUp('');
    setTopUpModalOpen(false);
  };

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
    if (!selectedVehicle || !activeFareInfo) {
      showToast('Pilih kendaraan terlebih dahulu');
      return;
    }
    if (!selectedPayment) {
      showToast('Pilih Metode Pembayaran dulu');
      return;
    }
    if (needsBankPick) {
      showToast('Pilih bank Virtual Account terlebih dahulu');
      return;
    }
    if (needsEwalletPick) {
      showToast('Pilih E-Wallet terlebih dahulu');
      return;
    }
    if (isJivpayInsufficient) {
      showToast('Saldo tidak cukup, Top Up dulu');
      setTopUpModalOpen(true);
      return;
    }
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
    const subProvider =
      selectedPayment.id === 'bank_transfer'
        ? (selectedBank ?? undefined)
        : selectedPayment.id === 'ewallet'
          ? (selectedEwallet ?? undefined)
          : undefined;
    const vaNumber =
      selectedPayment.id === 'bank_transfer' && selectedBank
        ? generateVirtualAccount(selectedBank, `${currentUser.phone || ''}${Date.now()}`)
        : undefined;

    createDemoRide({
      type: selectedVehicle.rideType,
      serviceCode: selectedVehicle.id,
      pickup: pickup.trim(),
      destination: destination.trim(),
      pickupCoords,
      destinationCoords,
      vehicleLabel:
        selectedVehicle.group === 'service'
          ? selectedVehicle.label
          : `JIVLAY ${selectedVehicle.label}`,
      estimatedFare: activeFareInfo.finalFare,
      normalFare: activeFareInfo.normalFare,
      surgePercent: activeFareInfo.percentage,
      surgeLabel: activeFareInfo.customerLabel,
      surgeBonus: activeFareInfo.bonusAmount,
      distanceKm,
      etaMinutes: activeFareInfo.etaMinutes,
      paymentMethod: selectedPayment.method,
      paymentStatus: selectedPayment.id === 'jivpay' ? 'PAID' : 'PENDING',
      paymentSubProvider: subProvider,
      virtualAccountNumber: vaNumber,
    });
    navigate({ screen: 'mobility-ride-active' });
  };

  return (
    <form
      onSubmit={handleBook}
      className="relative w-full h-full flex flex-col overflow-hidden bg-[#060a18]"
    >
      {/* Top Bar: ONLY Back button (left) & Profile button (right) — NO vehicle switcher here */}
      <header className="shrink-0 z-30 pt-safe pl-safe pr-safe bg-[#070c1e]/92 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="w-full h-14 px-3.5 sm:px-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => resetToRoute({ screen: 'home' })}
            aria-label="Kembali ke Halaman Utama"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-white active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <span className="font-display text-base font-bold tracking-[0.14em] text-white whitespace-nowrap">
            JIVLAY
          </span>

          <button
            type="button"
            onClick={() => navigate({ screen: 'profile' })}
            aria-label="Buka Profil"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-emerald-300 overflow-hidden active:scale-95 transition-all shrink-0"
          >
            {currentUser.avatarUrl ? (
              <img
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

      {/* Active ride callout if any */}
      {activeRide && (
        <button
          type="button"
          onClick={() => navigate({ screen: 'mobility-ride-active' })}
          className="shrink-0 z-20 mx-3.5 mt-2 rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3.5 py-2 flex items-center justify-between gap-2 text-left"
        >
          <span className="text-xs font-semibold text-emerald-100 truncate">
            {activeRide.status} · {activeRide.destination}
          </span>
          <span className="text-xs font-bold text-emerald-300 shrink-0">Pantau</span>
        </button>
      )}

      {/* TOP: ONLY 2 clean boxes — Titik Penjemputan & Titik Tujuan */}
      <div className="shrink-0 relative z-30 px-3.5 sm:px-5 pt-2.5 pb-2.5 bg-[#060a18]">
        <div className="rounded-2xl bg-[#0b1126]/95 border border-white/12 p-3 shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
          <div className="relative space-y-2">
            <div
              aria-hidden="true"
              className="absolute left-[13px] top-[26px] bottom-[26px] w-[2px] border-l-2 border-dotted border-emerald-400/35"
            />

            {/* Titik Penjemputan (auto GPS) */}
            <div className="relative flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="w-7 h-7 shrink-0 rounded-full bg-blue-500/20 flex items-center justify-center z-10"
              >
                <span className="w-3 h-3 rounded-full bg-blue-500 border-2 border-white shadow-[0_0_10px_rgba(59,130,246,0.9)]" />
              </span>
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={pickup}
                  onChange={(e) => setPickup(e.target.value)}
                  placeholder="Titik Penjemputan"
                  aria-label="Titik Penjemputan"
                  className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-400"
                />
                <button
                  type="button"
                  onClick={() => void handleCaptureGps()}
                  disabled={gpsPending}
                  aria-label="Perbarui titik penjemputan dari GPS"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-blue-300"
                >
                  <Crosshair className={`w-4 h-4 ${gpsPending ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Titik Tujuan */}
            <div className="relative flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="w-7 h-7 shrink-0 rounded-full bg-emerald-500/20 flex items-center justify-center z-10"
              >
                <MapPin className="w-4 h-4 text-emerald-400" />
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
                  placeholder="Titik Tujuan"
                  aria-label="Titik Tujuan"
                  className="w-full min-h-[44px] pl-3.5 pr-10 rounded-xl bg-white/[0.07] border border-emerald-400/25 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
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

          {destDropdownOpen && (
            <div className="mt-2.5 rounded-xl bg-[#070c1e] border border-white/15 max-h-48 overflow-y-auto divide-y divide-white/[0.06]">
              <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-slate-400 sticky top-0 bg-[#070c1e]">
                <span>{searchingPlace ? 'Mencari lokasi...' : 'Pilih titik tujuan'}</span>
                <button
                  type="button"
                  onClick={() => setDestDropdownOpen(false)}
                  className="text-emerald-300 font-semibold"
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
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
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

      {/* MIDDLE: Large Interactive Map */}
      <div className="relative flex-1 min-h-[200px] w-full overflow-hidden">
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
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[310] rounded-xl bg-[#070c1e]/85 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-[11px] text-slate-200 whitespace-nowrap shadow-lg">
            Ketuk peta atau ketik Titik Tujuan
          </div>
        )}
      </div>

      {/* BOTTOM: 4 Futuristic Vehicle Cards + Metode Pembayaran (after vehicle pick) + Pesan Sekarang */}
      <div className="shrink-0 z-30 bg-[#070c1e]/98 backdrop-blur-2xl border-t border-white/12 px-3 sm:px-5 pt-2.5 pb-[calc(0.9rem+var(--safe-bottom,0px))] pl-safe pr-safe space-y-2.5 shadow-[0_-14px_40px_rgba(0,0,0,0.6)] max-h-[60dvh] overflow-y-auto">
        {/* Compact Distance / Surge Info Line */}
        <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
          <span className="text-slate-300 font-medium">
            {hasRoute ? (
              <>
                Jarak <strong className="font-mono-num text-white">{distanceKm} km</strong>
                {activeFareInfo && (
                  <span className="text-slate-400"> · ~{activeFareInfo.etaMinutes} mnt</span>
                )}
              </>
            ) : (
              'Pilih kendaraan futuristik Anda'
            )}
          </span>
          {activeFareInfo?.isActive && (
            <span className="text-amber-300 font-semibold truncate max-w-[58%]">
              {activeFareInfo.customerLabel}
            </span>
          )}
        </div>

        {/* 1. Existing Motor Option (NO price inside box) */}
        <div role="radiogroup" aria-label="Pilihan Motor" className="space-y-2.5">
          {FUTURISTIC_VEHICLES.filter((v) => v.group === 'motor').map((vehicle) => {
            const isSelected = selectedVehicleId === vehicle.id;
            const hasSelection = selectedVehicleId !== null;
            return (
              <button
                key={vehicle.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedVehicleId(vehicle.id)}
                className={`group w-full rounded-2xl p-2 flex items-center gap-3 text-left border transition-all duration-200 ${
                  isSelected
                    ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.4)] opacity-100'
                    : hasSelection
                      ? 'bg-[#0b1126]/70 border-white/[0.08] opacity-60 hover:opacity-90'
                      : 'bg-[#0b1126]/90 border-white/12 opacity-100 hover:border-emerald-400/50'
                }`}
              >
                <div className="w-20 h-14 rounded-xl overflow-hidden bg-[#0a0f24] shrink-0">
                  {vehicle.image && (
                    <img
                      src={vehicle.image}
                      alt={vehicle.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className={`block font-display text-sm font-bold leading-tight ${
                      isSelected ? 'text-emerald-200' : 'text-white'
                    }`}
                  >
                    {vehicle.label}
                  </span>
                  <span className="block text-[11px] text-slate-400 mt-0.5">
                    {vehicle.capacity}
                  </span>
                </div>
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                    isSelected
                      ? 'bg-emerald-400 border-emerald-300 text-slate-950'
                      : 'border-white/25'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </button>
            );
          })}

          {/* 2. Layanan Tambahan: JIVFood & JIVKurir (icon saja tanpa motor, background putih, tanpa harga) */}
          <div className="space-y-1.5 pt-0.5">
            <p className="text-[11px] font-semibold text-slate-300 px-0.5">Layanan Lainnya</p>
            <div className="grid grid-cols-2 gap-2">
              {FUTURISTIC_VEHICLES.filter((v) => v.group === 'service').map((service) => {
                const isSelected = selectedVehicleId === service.id;
                const hasSelection = selectedVehicleId !== null;
                return (
                  <button
                    key={service.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedVehicleId(service.id)}
                    className={`rounded-2xl p-2 flex items-center gap-2.5 text-left border transition-all duration-200 ${
                      isSelected
                        ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.38)] opacity-100'
                        : hasSelection
                          ? 'bg-[#0b1126]/70 border-white/[0.08] opacity-65 hover:opacity-95'
                          : 'bg-[#0b1126]/90 border-white/12 opacity-100 hover:border-emerald-400/50'
                    }`}
                  >
                    <div className="w-12 h-11 rounded-xl overflow-hidden bg-white border border-slate-200/80 shrink-0">
                      {service.renderIcon?.()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span
                        className={`block font-display text-xs font-bold leading-tight truncate ${
                          isSelected ? 'text-emerald-200' : 'text-white'
                        }`}
                      >
                        {service.label}
                      </span>
                      <span className="block text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                        {service.capacity}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Kendaraan Aurora (ungu-pink-biru, background putih, TANPA harga di kotak) */}
          <div className="space-y-1.5 pt-0.5">
            <p className="text-[11px] font-semibold text-slate-300 px-0.5">Pilihan Kendaraan</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FUTURISTIC_VEHICLES.filter((v) => v.group === 'vehicle').map((vehicle) => {
                const isSelected = selectedVehicleId === vehicle.id;
                const hasSelection = selectedVehicleId !== null;
                return (
                  <button
                    key={vehicle.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedVehicleId(vehicle.id)}
                    className={`group relative rounded-2xl p-2 flex flex-col items-center text-center border transition-all duration-200 ${
                      isSelected
                        ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_22px_rgba(16,185,129,0.42)] opacity-100'
                        : hasSelection
                          ? 'bg-[#0b1126]/70 border-white/[0.08] opacity-65 hover:opacity-95'
                          : 'bg-[#0b1126]/90 border-white/12 opacity-100 hover:border-emerald-400/50'
                    }`}
                  >
                    <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-white border border-slate-200/80 mb-1.5 flex items-center justify-center">
                      {vehicle.image ? (
                        <img
                          src={vehicle.image}
                          alt={vehicle.label}
                          referrerPolicy="no-referrer"
                          className={`w-full h-full object-contain transition-transform duration-300 ${
                            isSelected ? 'scale-105' : 'group-hover:scale-105'
                          }`}
                        />
                      ) : (
                        vehicle.renderIcon?.()
                      )}
                    </div>
                    <span
                      className={`font-display text-xs font-bold leading-tight truncate w-full ${
                        isSelected ? 'text-emerald-200' : 'text-white'
                      }`}
                    >
                      {vehicle.label}
                    </span>
                    <span className="text-[10px] text-slate-400 leading-tight mt-0.5 line-clamp-1 w-full">
                      {vehicle.capacity}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Metode Pembayaran — ONLY appears AFTER a vehicle is selected */}
        {selectedVehicle && activeFareInfo && (
          <div className="pt-1 space-y-2 border-t border-white/10 animate-[fadeIn_180ms_ease-out]">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                <h3 className="font-display text-xs font-bold text-white tracking-wide">
                  Metode Pembayaran
                </h3>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                Total {formatRupiah(activeFareInfo.finalFare)}
              </span>
            </div>

            <div
              className="grid grid-cols-1 gap-1.5"
              role="radiogroup"
              aria-label="Metode Pembayaran"
            >
              {PAYMENT_OPTIONS.map((opt) => {
                const isSelected = selectedPaymentId === opt.id;
                const hasPaymentSelection = selectedPaymentId !== null;
                const subtitle =
                  opt.id === 'jivpay'
                    ? `Saldo Anda: ${formatRupiah(jivpayBalance)}`
                    : opt.subtitle;

                return (
                  <div key={opt.id} className="space-y-1.5">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedPaymentId(opt.id)}
                      className={`w-full rounded-2xl p-2 sm:p-2.5 flex items-center gap-3 text-left border transition-all duration-200 ${
                        isSelected
                          ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.34)] opacity-100'
                          : hasPaymentSelection
                            ? 'bg-[#0b1126]/65 border-white/[0.08] opacity-60 hover:opacity-90'
                            : 'bg-[#0b1126]/90 border-white/12 opacity-100 hover:border-emerald-400/45'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#0a0f24] border border-white/10 shrink-0">
                        <img
                          src={opt.image}
                          alt={opt.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`font-display text-xs sm:text-[13px] font-bold leading-tight truncate ${
                            isSelected ? 'text-emerald-200' : 'text-white'
                          }`}
                        >
                          {opt.title}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{subtitle}</p>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                          isSelected
                            ? 'bg-emerald-400 border-emerald-300 text-slate-950'
                            : 'border-white/25 bg-transparent'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>

                    {/* Transfer Bank / Virtual Account sub-selector */}
                    {isSelected && opt.id === 'bank_transfer' && (
                      <div className="ml-2 mr-1 p-2.5 rounded-xl bg-[#0b1126] border border-emerald-400/30 space-y-2">
                        <p className="text-[11px] font-semibold text-emerald-200">
                          Pilih Bank Virtual Account
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          {BANK_CODES.map((bank) => {
                            const active = selectedBank === bank;
                            return (
                              <button
                                key={bank}
                                type="button"
                                onClick={() => setSelectedBank(bank)}
                                className={`min-h-[36px] rounded-xl text-[11px] font-bold border transition-all ${
                                  active
                                    ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.45)]'
                                    : 'bg-white/[0.05] text-slate-200 border-white/10 hover:border-emerald-400/40'
                                }`}
                              >
                                {bank}
                              </button>
                            );
                          })}
                        </div>
                        {selectedBank && previewVaNumber && (
                          <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] text-slate-400">
                                No. Virtual Account {selectedBank}
                              </p>
                              <p className="font-mono-num text-xs font-bold text-emerald-300 tracking-wider truncate">
                                {formatVaDisplay(previewVaNumber)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopyVa(previewVaNumber)}
                              className="shrink-0 min-h-[32px] px-2.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-semibold text-emerald-200 flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Salin</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* E-Wallet sub-selector */}
                    {isSelected && opt.id === 'ewallet' && (
                      <div className="ml-2 mr-1 p-2.5 rounded-xl bg-[#0b1126] border border-emerald-400/30 space-y-2">
                        <p className="text-[11px] font-semibold text-emerald-200">
                          Pilih E-Wallet
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {EWALLET_CODES.map((wallet) => {
                            const active = selectedEwallet === wallet;
                            return (
                              <button
                                key={wallet}
                                type="button"
                                onClick={() => setSelectedEwallet(wallet)}
                                className={`min-h-[36px] rounded-xl text-[11px] font-bold border transition-all ${
                                  active
                                    ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.45)]'
                                    : 'bg-white/[0.05] text-slate-200 border-white/10 hover:border-emerald-400/40'
                                }`}
                              >
                                {wallet}
                              </button>
                            );
                          })}
                        </div>
                        {selectedEwallet && (
                          <p className="text-[11px] text-emerald-300/90">
                            Terhubung ke {selectedEwallet} untuk pembayaran instan setelah pesan.
                          </p>
                        )}
                      </div>
                    )}

                    {/* Saldo JIVPay balance warning & Top Up */}
                    {isSelected && opt.id === 'jivpay' && (
                      <div
                        className={`ml-2 mr-1 p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          isJivpayInsufficient
                            ? 'bg-rose-500/12 border-rose-400/40'
                            : 'bg-emerald-500/10 border-emerald-400/30'
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-[11px] font-semibold ${
                              isJivpayInsufficient ? 'text-rose-200' : 'text-emerald-200'
                            }`}
                          >
                            {isJivpayInsufficient
                              ? 'Saldo tidak cukup, Top Up dulu'
                              : 'Saldo cukup · Terpotong otomatis'}
                          </p>
                          <p className="font-mono-num text-[11px] text-slate-300">
                            Saldo Anda: {formatRupiah(jivpayBalance)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTopUpModalOpen(true)}
                          className="shrink-0 min-h-[34px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold"
                        >
                          Top Up
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Pesan Sekarang CTA — locked until vehicle AND payment method are valid */}
        <button
          type="submit"
          disabled={!canSubmitOrder}
          className={`w-full min-h-[50px] rounded-2xl text-sm sm:text-base font-bold tracking-wide transition-all ${
            canSubmitOrder
              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.45)] active:scale-[0.99]'
              : 'bg-white/[0.08] border border-white/10 text-slate-400 cursor-not-allowed'
          }`}
        >
          {ctaLabel}
        </button>
      </div>

      {/* Inline Top Up JIVPay Modal */}
      {topUpModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Top Up Saldo JIVPay"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/70 backdrop-blur-sm"
        >
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#0b1126] border border-emerald-400/35 p-5 space-y-4 shadow-[0_24px_60px_rgba(16,185,129,0.2)] pb-safe sm:pb-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-white">Top Up Saldo JIVPay</h3>
                <p className="font-mono-num text-xs text-slate-400">
                  Saldo saat ini: {formatRupiah(jivpayBalance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTopUpModalOpen(false)}
                aria-label="Tutup Top Up"
                className="w-9 h-9 rounded-xl bg-white/[0.06] flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {TOPUP_PRESETS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => handleConfirmTopUp(amount)}
                  className="min-h-[46px] rounded-xl bg-white/[0.06] hover:bg-emerald-500/20 border border-white/12 hover:border-emerald-400/50 font-mono-num text-sm font-bold text-white transition-all"
                >
                  +{formatRupiah(amount)}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] text-slate-400">Nominal lainnya</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  inputMode="numeric"
                  value={customTopUp}
                  onChange={(e) => setCustomTopUp(e.target.value)}
                  placeholder="Contoh: 75000"
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-white/[0.06] border border-white/12 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => handleConfirmTopUp(Number(customTopUp))}
                  className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                >
                  Isi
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
    markRidePaymentPaid,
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
            <p className="font-mono-num font-semibold text-emerald-300">
              Harga: {formatRupiah(ride.estimatedFare)}
            </p>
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

          {/* QRIS Code & Confirmation */}
          {ride.paymentMethod === 'QRIS' && ride.paymentStatus !== 'PAID' && (
            <div className="pt-2 space-y-3 border-t border-white/[0.08]">
              <div className="rounded-2xl bg-white p-3.5 text-center space-y-1.5 shadow-lg">
                <p className="text-[11px] font-extrabold tracking-widest text-slate-900">
                  QRIS · JIVLAY
                </p>
                <QrisMatrixSvg value={`${ride.id}-${ride.estimatedFare}`} />
                <p className="font-mono-num text-xs font-bold text-slate-900">
                  {formatRupiah(ride.estimatedFare)}
                </p>
              </div>
              <p className="text-[11px] text-slate-300 text-center">
                Scan QR ini dari GoPay, OVO, DANA, ShopeePay, atau mBanking Anda.
              </p>
              <button
                type="button"
                onClick={() => markRidePaymentPaid(ride.id)}
                className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                Saya Sudah Bayar QRIS
              </button>
            </div>
          )}

          {/* Transfer Bank / Virtual Account */}
          {ride.paymentMethod === 'Transfer Bank' && ride.paymentStatus !== 'PAID' && (
            <div className="pt-2 space-y-2.5 border-t border-white/[0.08]">
              <div className="rounded-xl bg-black/35 border border-white/10 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">
                    Nomor Virtual Account {ride.paymentSubProvider || 'Bank'}
                  </p>
                  <p className="font-mono-num text-sm font-bold text-emerald-300 tracking-wider truncate">
                    {formatVaDisplay(
                      ride.virtualAccountNumber ||
                        generateVirtualAccount('BCA', ride.id)
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const va =
                      ride.virtualAccountNumber || generateVirtualAccount('BCA', ride.id);
                    navigator.clipboard
                      ?.writeText(va)
                      .then(() => showToast('Nomor Virtual Account disalin'))
                      .catch(() => showToast('Salin nomor VA secara manual'));
                  }}
                  className="shrink-0 min-h-[34px] px-3 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-semibold text-emerald-200 flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => markRidePaymentPaid(ride.id)}
                className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                Saya Sudah Transfer
              </button>
            </div>
          )}

          {/* E-Wallet payment trigger */}
          {ride.paymentMethod === 'E-Wallet' && ride.paymentStatus !== 'PAID' && (
            <div className="pt-2 space-y-2.5 border-t border-white/[0.08]">
              <p className="text-[11px] text-slate-300">
                Terhubung dengan {ride.paymentSubProvider || 'E-Wallet'}. Tekan tombol di bawah untuk menyelesaikan pembayaran.
              </p>
              <button
                type="button"
                onClick={() => markRidePaymentPaid(ride.id)}
                className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                Bayar dengan {ride.paymentSubProvider || 'E-Wallet'}
              </button>
            </div>
          )}

          {/* Tunai / Cash info */}
          {(!ride.paymentMethod || ride.paymentMethod === 'Tunai') &&
            ride.paymentStatus !== 'PAID' && (
              <p className="text-[11px] text-slate-300 pt-1 border-t border-white/[0.08]">
                Bayar uang tunai sebesar{' '}
                <strong className="font-mono-num text-white">
                  {formatRupiah(ride.estimatedFare)}
                </strong>{' '}
                langsung ke Driver saat tiba di tujuan.
              </p>
            )}

          {/* Paid state message */}
          {ride.paymentStatus === 'PAID' && (
            <div className="pt-1 border-t border-white/[0.08] flex items-center gap-2 text-xs text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {ride.paymentMethod === 'Saldo JIVPay'
                  ? 'Sudah Dibayar · Saldo JIVPay terpotong otomatis'
                  : 'Pembayaran lunas terkonfirmasi'}
              </span>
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
