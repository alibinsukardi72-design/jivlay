import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Minus, Plus } from 'lucide-react';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface MarketRegionInfo {
  city: string;
  province: string;
  areaLabel: string;
  coords: GeoPoint;
}

export const INDONESIA_MARKET_REGIONS: MarketRegionInfo[] = [
  {
    city: 'Jakarta Selatan',
    province: 'DKI Jakarta',
    areaLabel: 'Area Kebayoran / Senopati (Perkiraan)',
    coords: { lat: -6.2415, lng: 106.8095 },
  },
  {
    city: 'Jakarta Pusat',
    province: 'DKI Jakarta',
    areaLabel: 'Area Menteng / Thamrin (Perkiraan)',
    coords: { lat: -6.1865, lng: 106.8286 },
  },
  {
    city: 'Tangerang Selatan',
    province: 'Banten',
    areaLabel: 'Area BSD / Bintaro (Perkiraan)',
    coords: { lat: -6.2886, lng: 106.7179 },
  },
  {
    city: 'Bandung',
    province: 'Jawa Barat',
    areaLabel: 'Area Dago / Riau (Perkiraan)',
    coords: { lat: -6.9034, lng: 107.6186 },
  },
  {
    city: 'Surabaya',
    province: 'Jawa Timur',
    areaLabel: 'Area Gubeng / Tunjungan (Perkiraan)',
    coords: { lat: -7.2653, lng: 112.7425 },
  },
  {
    city: 'Depok',
    province: 'Jawa Barat',
    areaLabel: 'Area Margonda / Beji (Perkiraan)',
    coords: { lat: -6.394, lng: 106.8225 },
  },
  {
    city: 'Bekasi',
    province: 'Jawa Barat',
    areaLabel: 'Area Summarecon / Bekasi Selatan (Perkiraan)',
    coords: { lat: -6.2349, lng: 106.9924 },
  },
  {
    city: 'Yogyakarta',
    province: 'DI Yogyakarta',
    areaLabel: 'Area Gondokusuman / Malioboro (Perkiraan)',
    coords: { lat: -7.7829, lng: 110.3671 },
  },
];

export const MARKET_PROVINCES: string[] = [
  'Semua Provinsi',
  ...Array.from(new Set(INDONESIA_MARKET_REGIONS.map((r) => r.province))),
];

export function findRegionByCity(cityName?: string): MarketRegionInfo {
  const normalized = (cityName ?? '').trim().toLowerCase();
  const match = INDONESIA_MARKET_REGIONS.find(
    (r) => r.city.toLowerCase() === normalized
  );
  return match ?? INDONESIA_MARKET_REGIONS[0];
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Number((R * c).toFixed(1));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Computes an approximate public seller coordinate (never exact home address)
 * by snapping/fuzzing within ~450m-950m of the district centroid.
 */
export function resolveSellerApproxLocation(
  cityName: string,
  seedKey: string,
  explicitApprox?: Partial<GeoPoint>
): {
  city: string;
  province: string;
  areaLabel: string;
  coords: GeoPoint;
} {
  const region = findRegionByCity(cityName);

  if (
    typeof explicitApprox?.lat === 'number' &&
    typeof explicitApprox?.lng === 'number' &&
    Number.isFinite(explicitApprox.lat) &&
    Number.isFinite(explicitApprox.lng)
  ) {
    // Round to 2-3 decimals (~500m grid) so private street precision is never exposed
    return {
      city: region.city,
      province: region.province,
      areaLabel: region.areaLabel,
      coords: {
        lat: Number(explicitApprox.lat.toFixed(3)),
        lng: Number(explicitApprox.lng.toFixed(3)),
      },
    };
  }

  const h1 = hashSeed(`${seedKey}-${region.city}-lat`);
  const h2 = hashSeed(`${seedKey}-${region.city}-lng`);
  const offsetLat = (((h1 % 1000) / 1000) - 0.5) * 0.014;
  const offsetLng = (((h2 % 1000) / 1000) - 0.5) * 0.014;

  return {
    city: region.city,
    province: region.province,
    areaLabel: region.areaLabel,
    coords: {
      lat: Number((region.coords.lat + offsetLat).toFixed(4)),
      lng: Number((region.coords.lng + offsetLng).toFixed(4)),
    },
  };
}

export function findNearestCityFromGps(point: GeoPoint): MarketRegionInfo {
  let nearest = INDONESIA_MARKET_REGIONS[0];
  let bestDist = Infinity;
  for (const reg of INDONESIA_MARKET_REGIONS) {
    const d = haversineDistanceKm(point, reg.coords);
    if (d < bestDist) {
      bestDist = d;
      nearest = reg;
    }
  }
  return nearest;
}

export interface JivlayMapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  priceLabel: string;
  locationLabel: string;
}

interface JivlayOsmMapViewProps {
  markers: JivlayMapMarker[];
  selectedMarkerId?: string | null;
  onSelectMarker?: (id: string) => void;
  userPoint?: GeoPoint | null;
  userLabel?: string;
  radiusKm?: number | null;
  privacyCircleForSelected?: boolean;
  className?: string;
  interactive?: boolean;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createAuroraProductPinHtml(priceLabel: string, selected: boolean): string {
  const safePrice = escapeHtml(priceLabel);
  return `
    <div style="position:relative;display:flex;flex-direction:column;align-items:center;transform:translateY(${selected ? '-4px' : '0'});transition:transform 180ms ease;">
      <div style="
        padding:4px 9px;
        border-radius:12px;
        background:${
          selected
            ? 'linear-gradient(135deg,#ec4899 0%,#8b5cf6 52%,#06b6d4 100%)'
            : 'linear-gradient(135deg,rgba(15,23,42,0.92),rgba(30,27,75,0.92))'
        };
        border:1.5px solid ${selected ? 'rgba(255,255,255,0.92)' : 'rgba(167,139,250,0.65)'};
        box-shadow:${
          selected
            ? '0 10px 26px rgba(236,72,153,0.65), 0 0 18px rgba(56,189,248,0.55)'
            : '0 6px 16px rgba(15,23,42,0.65), 0 0 10px rgba(139,92,246,0.35)'
        };
        color:#ffffff;
        font-family:'JetBrains Mono',monospace;
        font-size:11px;
        font-weight:700;
        white-space:nowrap;
        line-height:1.2;
      ">${safePrice}</div>
      <div style="
        width:${selected ? '16px' : '13px'};
        height:${selected ? '16px' : '13px'};
        margin-top:3px;
        border-radius:9999px;
        background:radial-gradient(circle at 32% 30%, #ffffff 0%, #67e8f9 26%, #a855f7 65%, #ec4899 100%);
        border:2px solid #ffffff;
        box-shadow:0 4px 12px rgba(236,72,153,0.75);
      "></div>
      <div style="
        width:20px;
        height:6px;
        margin-top:1px;
        border-radius:9999px;
        background:radial-gradient(ellipse,rgba(56,189,248,0.65),transparent 72%);
      "></div>
    </div>
  `;
}

function createBuyerGpsPinHtml(): string {
  return `
    <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(34,211,238,0.28);border:1.5px solid rgba(103,232,249,0.75);"></div>
      <div style="width:12px;height:12px;border-radius:9999px;background:radial-gradient(circle at 30% 30%,#ffffff,#06b6d4 70%);border:2px solid #ffffff;box-shadow:0 0 12px rgba(6,182,212,0.9);"></div>
    </div>
  `;
}

export const JivlayOsmMapView: React.FC<JivlayOsmMapViewProps> = ({
  markers,
  selectedMarkerId,
  onSelectMarker,
  userPoint,
  userLabel = 'Lokasi Anda',
  radiusKm,
  privacyCircleForSelected = true,
  className = '',
  interactive = true,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;

    const initialCenter: [number, number] = userPoint
      ? [userPoint.lat, userPoint.lng]
      : markers[0]
        ? [markers[0].lat, markers[0].lng]
        : [-6.2297, 106.8295];

    const map = L.map(host, {
      center: initialCenter,
      zoom: 11,
      zoomControl: false,
      attributionControl: true,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const overlayLayer = L.layerGroup().addTo(map);
    const markerLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    overlayLayerRef.current = overlayLayer;
    markerLayerRef.current = markerLayer;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(host);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      overlayLayerRef.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    const markerLayer = markerLayerRef.current;
    const overlayLayer = overlayLayerRef.current;
    if (!map || !markerLayer || !overlayLayer) return;

    markerLayer.clearLayers();
    overlayLayer.clearLayers();

    if (userPoint) {
      if (radiusKm && radiusKm > 0 && radiusKm <= 100) {
        L.circle([userPoint.lat, userPoint.lng], {
          radius: radiusKm * 1000,
          color: '#22d3ee',
          weight: 1.5,
          opacity: 0.55,
          fillColor: '#06b6d4',
          fillOpacity: 0.08,
          dashArray: '6 6',
        }).addTo(overlayLayer);
      }

      const userIcon = L.divIcon({
        className: 'jivlay-pin-icon-root',
        html: createBuyerGpsPinHtml(),
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([userPoint.lat, userPoint.lng], {
        icon: userIcon,
        zIndexOffset: 300,
      })
        .addTo(overlayLayer)
        .bindTooltip(userLabel, { direction: 'top', offset: [0, -12] });
    }

    markers.forEach((m) => {
      const isSelected = m.id === selectedMarkerId;
      if (isSelected && privacyCircleForSelected) {
        L.circle([m.lat, m.lng], {
          radius: 750,
          color: '#ec4899',
          weight: 1.5,
          opacity: 0.65,
          fillColor: '#a855f7',
          fillOpacity: 0.14,
        }).addTo(overlayLayer);
      }

      const pinIcon = L.divIcon({
        className: 'jivlay-pin-icon-root',
        html: createAuroraProductPinHtml(m.priceLabel, isSelected),
        iconSize: [96, 46],
        iconAnchor: [48, 40],
      });

      const leafletMarker = L.marker([m.lat, m.lng], {
        icon: pinIcon,
        zIndexOffset: isSelected ? 900 : 400,
      }).addTo(markerLayer);

      leafletMarker.on('click', () => {
        onSelectMarker?.(m.id);
      });
    });
  }, [markers, onSelectMarker, privacyCircleForSelected, radiusKm, selectedMarkerId, userLabel, userPoint]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedMarkerId) {
      const target = markers.find((m) => m.id === selectedMarkerId);
      if (target) {
        map.panTo([target.lat, target.lng], { animate: true, duration: 0.45 });
        return;
      }
    }

    const pts: [number, number][] = markers.map((m) => [m.lat, m.lng]);
    if (userPoint) pts.push([userPoint.lat, userPoint.lng]);
    if (pts.length === 1) {
      map.setView(pts[0], 13, { animate: false });
    } else if (pts.length > 1) {
      const bounds = L.latLngBounds(pts);
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 13 });
    }
  }, [markers, selectedMarkerId, userPoint]);

  const handleRecenterAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = markers.map((m) => [m.lat, m.lng]);
    if (userPoint) pts.push([userPoint.lat, userPoint.lng]);
    if (pts.length === 1) {
      map.setView(pts[0], 13, { animate: true });
    } else if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 13 });
    }
  };

  return (
    <div className={`relative w-full h-full overflow-hidden ${className}`}>
      <div ref={hostRef} className="jivlay-osm-map" />

      {interactive && (
        <div className="absolute top-3 right-3 z-[450] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Perbesar peta"
            className="w-9 h-9 rounded-xl bg-[#0b0e24]/88 border border-white/15 text-white flex items-center justify-center hover:bg-white/15 shadow-lg"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Perkecil peta"
            className="w-9 h-9 rounded-xl bg-[#0b0e24]/88 border border-white/15 text-white flex items-center justify-center hover:bg-white/15 shadow-lg"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRecenterAll}
            aria-label="Pusatkan peta"
            className="w-9 h-9 rounded-xl bg-[#0b0e24]/88 border border-violet-400/40 text-cyan-300 flex items-center justify-center hover:bg-white/15 shadow-lg"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
