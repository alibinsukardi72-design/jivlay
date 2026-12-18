import { GeoPoint, haversineDistanceKm } from '../components/shared/JivlayMapEngine';

export interface RouteStepInstruction {
  streetName: string;
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  coord: [number, number];
}

export interface RoadRouteResult {
  coordinates: [number, number][];
  steps: RouteStepInstruction[];
  distanceKm: number;
  durationMinutes: number;
  source: 'OSRM_ROAD' | 'CORRIDOR_FALLBACK';
}

const KNOWN_CORRIDOR_NAMES = [
  'Jl. Jenderal Sudirman',
  'Jl. Sisingamangaraja',
  'Jl. Gatot Subroto',
  'Jl. HR Rasuna Said',
  'Jl. Kemang Raya',
  'Jl. M.H. Thamrin',
  'Jl. Senopati',
  'Jl. Wolter Monginsidi',
];

function formatManeuverIndonesia(type?: string, modifier?: string, roadName?: string): string {
  const road = roadName && roadName.trim().length > 0 ? roadName : 'jalan utama';
  switch (type) {
    case 'depart':
      return `Mulai bergerak melalui ${road}`;
    case 'arrive':
      return `Tiba di titik tujuan pada ${road}`;
    case 'turn':
      if (modifier?.includes('left')) return `Belok kiri ke ${road}`;
      if (modifier?.includes('right')) return `Belok kanan ke ${road}`;
      if (modifier?.includes('uturn')) return `Putar balik di ${road}`;
      return `Ikuti belokan ke ${road}`;
    case 'merge':
      return `Masuk ke jalur ${road}`;
    case 'roundabout':
    case 'rotary':
      return `Masuk bundaran lalu keluar ke ${road}`;
    case 'fork':
      return modifier?.includes('left')
        ? `Ambil jalur kiri menuju ${road}`
        : `Ambil jalur kanan menuju ${road}`;
    default:
      return `Lurus terus mengikuti ${road}`;
  }
}

/**
 * Generates a realistic multi-waypoint street-grid route fallback (Manhattan / arterial bend)
 * rather than a bare straight line when OSRM cannot be reached offline.
 */
export function buildStreetGridFallbackRoute(from: GeoPoint, to: GeoPoint): RoadRouteResult {
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;

  const mid1: [number, number] = [
    Number((from.lat + dLat * 0.36).toFixed(6)),
    Number((from.lng + dLng * 0.08).toFixed(6)),
  ];
  const mid2: [number, number] = [
    Number((from.lat + dLat * 0.42).toFixed(6)),
    Number((from.lng + dLng * 0.62).toFixed(6)),
  ];
  const mid3: [number, number] = [
    Number((from.lat + dLat * 0.85).toFixed(6)),
    Number((from.lng + dLng * 0.68).toFixed(6)),
  ];

  const coordinates: [number, number][] = [
    [from.lat, from.lng],
    mid1,
    mid2,
    mid3,
    [to.lat, to.lng],
  ];

  const directKm = Math.max(0.3, haversineDistanceKm(from, to));
  const roadFactorKm = Number((directKm * 1.24).toFixed(1));
  const durationMinutes = Math.max(2, Math.round(roadFactorKm * 3.1));

  const idxA = Math.abs(Math.round((from.lat + from.lng) * 1000)) % KNOWN_CORRIDOR_NAMES.length;
  const idxB = (idxA + 2) % KNOWN_CORRIDOR_NAMES.length;
  const idxC = (idxA + 4) % KNOWN_CORRIDOR_NAMES.length;

  const steps: RouteStepInstruction[] = [
    {
      streetName: KNOWN_CORRIDOR_NAMES[idxA],
      instruction: `Mulai melaju melalui ${KNOWN_CORRIDOR_NAMES[idxA]}`,
      distanceMeters: Math.round(roadFactorKm * 350),
      durationSeconds: Math.round(durationMinutes * 20),
      coord: [from.lat, from.lng],
    },
    {
      streetName: KNOWN_CORRIDOR_NAMES[idxB],
      instruction: `Belok menuju koridor ${KNOWN_CORRIDOR_NAMES[idxB]}`,
      distanceMeters: Math.round(roadFactorKm * 400),
      durationSeconds: Math.round(durationMinutes * 25),
      coord: mid2,
    },
    {
      streetName: KNOWN_CORRIDOR_NAMES[idxC],
      instruction: `Lanjutkan hingga titik tujuan di ${KNOWN_CORRIDOR_NAMES[idxC]}`,
      distanceMeters: Math.round(roadFactorKm * 250),
      durationSeconds: Math.round(durationMinutes * 15),
      coord: [to.lat, to.lng],
    },
  ];

  return {
    coordinates,
    steps,
    distanceKm: roadFactorKm,
    durationMinutes,
    source: 'CORRIDOR_FALLBACK',
  };
}

/**
 * Fetches real road-following route geometry and turn-by-turn street names via OpenStreetMap OSRM.
 * Automatically falls back to multi-segment street corridor routing if offline or OSRM times out.
 */
export async function fetchRoadRoute(from: GeoPoint, to: GeoPoint): Promise<RoadRouteResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return buildStreetGridFallbackRoute(from, to);
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      return buildStreetGridFallbackRoute(from, to);
    }
    const data = await res.json();
    const route = data?.routes?.[0];
    const coordsRaw: [number, number][] | undefined = route?.geometry?.coordinates;
    if (!route || !Array.isArray(coordsRaw) || coordsRaw.length < 2) {
      return buildStreetGridFallbackRoute(from, to);
    }

    const coordinates: [number, number][] = coordsRaw.map(([lng, lat]) => [lat, lng]);
    const legSteps = route.legs?.[0]?.steps ?? [];
    const steps: RouteStepInstruction[] = legSteps
      .filter((s: { name?: string; distance?: number }) => (s.distance ?? 0) >= 0)
      .map(
        (s: {
          name?: string;
          distance?: number;
          duration?: number;
          maneuver?: { type?: string; modifier?: string; location?: [number, number] };
        }) => {
          const streetName =
            s.name && s.name.trim().length > 0 ? s.name.trim() : 'Jalan Raya Setempat';
          const loc = s.maneuver?.location;
          return {
            streetName,
            instruction: formatManeuverIndonesia(s.maneuver?.type, s.maneuver?.modifier, streetName),
            distanceMeters: Math.round(s.distance ?? 0),
            durationSeconds: Math.round(s.duration ?? 0),
            coord: loc ? ([loc[1], loc[0]] as [number, number]) : coordinates[0],
          };
        }
      );

    return {
      coordinates,
      steps: steps.length > 0 ? steps : buildStreetGridFallbackRoute(from, to).steps,
      distanceKm: Math.max(0.2, Number(((route.distance ?? 1000) / 1000).toFixed(1))),
      durationMinutes: Math.max(1, Math.round((route.duration ?? 120) / 60)),
      source: 'OSRM_ROAD',
    };
  } catch {
    return buildStreetGridFallbackRoute(from, to);
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Samples a coordinate along a polyline given normalized progress in [0..1].
 */
export function sampleCoordinateOnRoute(
  coordinates: [number, number][],
  progress: number
): GeoPoint {
  if (!coordinates.length) {
    return { lat: -6.2088, lng: 106.8456 };
  }
  if (coordinates.length === 1 || progress <= 0) {
    return { lat: coordinates[0][0], lng: coordinates[0][1] };
  }
  if (progress >= 1) {
    const last = coordinates[coordinates.length - 1];
    return { lat: last[0], lng: last[1] };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (coordinates.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = coordinates[idx];
  const b = coordinates[Math.min(coordinates.length - 1, idx + 1)];

  return {
    lat: Number((a[0] + (b[0] - a[0]) * frac).toFixed(6)),
    lng: Number((a[1] + (b[1] - a[1]) * frac).toFixed(6)),
  };
}
