import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowLeft,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Flag,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Pause,
  Phone,
  PhoneOff,
  Play,
  RotateCcw,
  Route,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
} from 'lucide-react';
import { DemoNoticeBanner, ModalSheet } from '../../components/shared/AppUI';
import { useApp } from '../../state/AppContext';
import {
  MapVehicleLiveState,
  SimVehicleKind,
  ThreeMapVehicleOverlay,
  ThreeVehiclePreviewCanvas,
} from './threeVehicleScene';

/* ============================================================================
 * Jakarta Road Network Graph & Preset Locations (Works without Real GPS)
 * ============================================================================ */
interface LatLngPoint {
  lat: number;
  lng: number;
}

interface PresetLocation {
  id: string;
  label: string;
  area: string;
  nodeId: string;
  coord: LatLngPoint;
}

type SimMode = 'pickup_only' | 'full_trip';
type ScreenStage = 'landing' | 'form' | 'map';
type SimPlayState =
  | 'idle'
  | 'running_pickup'
  | 'paused_pickup'
  | 'arrived_pickup_wait'
  | 'running_trip'
  | 'paused_trip'
  | 'completed';

const ROAD_NODES: Record<string, LatLngPoint> = {
  monas_gambir: { lat: -6.1766, lng: 106.8306 },
  thamrin_north: { lat: -6.1858, lng: 106.8235 },
  bundaran_hi: { lat: -6.1951, lng: 106.823 },
  dukuh_atas: { lat: -6.2008, lng: 106.8228 },
  sudirman_karet: { lat: -6.2112, lng: 106.8208 },
  semanggi: { lat: -6.2206, lng: 106.8162 },
  casablanca_west: { lat: -6.2212, lng: 106.8294 },
  kokas: { lat: -6.2244, lng: 106.8424 },
  scbd_mid: { lat: -6.2248, lng: 106.8114 },
  senopati: { lat: -6.2298, lng: 106.8068 },
  mrt_senayan: { lat: -6.2266, lng: 106.7988 },
  senayan_city: { lat: -6.2272, lng: 106.7972 },
  blok_m: { lat: -6.2443, lng: 106.7981 },
  kemang_north: { lat: -6.2512, lng: 106.8115 },
  kemang_village: { lat: -6.2602, lng: 106.8132 },
  gatot_subroto_e: { lat: -6.2294, lng: 106.8266 },
};

const ROAD_EDGES: [string, string][] = [
  ['monas_gambir', 'thamrin_north'],
  ['thamrin_north', 'bundaran_hi'],
  ['bundaran_hi', 'dukuh_atas'],
  ['dukuh_atas', 'sudirman_karet'],
  ['sudirman_karet', 'semanggi'],
  ['sudirman_karet', 'casablanca_west'],
  ['semanggi', 'scbd_mid'],
  ['semanggi', 'gatot_subroto_e'],
  ['gatot_subroto_e', 'casablanca_west'],
  ['casablanca_west', 'kokas'],
  ['scbd_mid', 'senopati'],
  ['senopati', 'mrt_senayan'],
  ['mrt_senayan', 'senayan_city'],
  ['mrt_senayan', 'blok_m'],
  ['senopati', 'blok_m'],
  ['senopati', 'kemang_north'],
  ['blok_m', 'kemang_north'],
  ['kemang_north', 'kemang_village'],
  ['gatot_subroto_e', 'kemang_north'],
];

const PICKUP_PRESETS: PresetLocation[] = [
  {
    id: 'pk-senayan',
    label: 'Stasiun MRT Senayan',
    area: 'Jl. Sisingamangaraja, Jakarta Selatan',
    nodeId: 'mrt_senayan',
    coord: ROAD_NODES.mrt_senayan,
  },
  {
    id: 'pk-hi',
    label: 'Bundaran HI Thamrin',
    area: 'Jl. M.H. Thamrin, Jakarta Pusat',
    nodeId: 'bundaran_hi',
    coord: ROAD_NODES.bundaran_hi,
  },
  {
    id: 'pk-scbd',
    label: 'Kawasan Bisnis SCBD',
    area: 'Jl. Jend. Sudirman Lot 10',
    nodeId: 'scbd_mid',
    coord: ROAD_NODES.scbd_mid,
  },
  {
    id: 'pk-blokm',
    label: 'Stasiun MRT Blok M',
    area: 'Kebayoran Baru, Jakarta Selatan',
    nodeId: 'blok_m',
    coord: ROAD_NODES.blok_m,
  },
];

const DESTINATION_PRESETS: PresetLocation[] = [
  {
    id: 'dst-gambir',
    label: 'Stasiun Gambir',
    area: 'Medan Merdeka Timur, Jakarta Pusat',
    nodeId: 'monas_gambir',
    coord: ROAD_NODES.monas_gambir,
  },
  {
    id: 'dst-kokas',
    label: 'Kota Kasablanka',
    area: 'Jl. Casablanca Raya, Tebet',
    nodeId: 'kokas',
    coord: ROAD_NODES.kokas,
  },
  {
    id: 'dst-kemang',
    label: 'Kemang Village',
    area: 'Jl. Pangeran Antasari, Kemang',
    nodeId: 'kemang_village',
    coord: ROAD_NODES.kemang_village,
  },
  {
    id: 'dst-sency',
    label: 'Mall Senayan City',
    area: 'Jl. Asia Afrika, Gelora',
    nodeId: 'senayan_city',
    coord: ROAD_NODES.senayan_city,
  },
];

const DRIVER_START_NODE_BY_PICKUP: Record<string, string> = {
  mrt_senayan: 'sudirman_karet', // ~3.5 km multi-turn Sudirman -> Semanggi -> SCBD -> Senopati -> MRT Senayan
  bundaran_hi: 'semanggi',
  scbd_mid: 'bundaran_hi',
  blok_m: 'sudirman_karet',
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function haversineDistance(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function computeBearingDeg(from: LatLngPoint, to: LatLngPoint): number {
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function normalizeAngleDelta(fromDeg: number, toDegVal: number): number {
  let diff = ((toDegVal - fromDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return fromDeg + diff;
}

function findRoadRoute(startNode: string, endNode: string): LatLngPoint[] {
  if (startNode === endNode) {
    const p = ROAD_NODES[startNode];
    return [
      { lat: p.lat + 0.004, lng: p.lng + 0.003 },
      { lat: p.lat + 0.002, lng: p.lng + 0.001 },
      p,
    ];
  }

  const adj: Record<string, { to: string; weight: number }[]> = {};
  for (const key of Object.keys(ROAD_NODES)) adj[key] = [];
  for (const [u, v] of ROAD_EDGES) {
    const w = haversineDistance(ROAD_NODES[u], ROAD_NODES[v]);
    adj[u].push({ to: v, weight: w });
    adj[v].push({ to: u, weight: w });
  }

  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const unvisited = new Set(Object.keys(ROAD_NODES));

  for (const k of unvisited) {
    dist[k] = Infinity;
    prev[k] = null;
  }
  dist[startNode] = 0;

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    for (const n of unvisited) {
      if (dist[n] < best) {
        best = dist[n];
        curr = n;
      }
    }
    if (!curr || curr === endNode || best === Infinity) break;
    unvisited.delete(curr);

    for (const edge of adj[curr]) {
      if (!unvisited.has(edge.to)) continue;
      const alt = dist[curr] + edge.weight;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
        prev[edge.to] = curr;
      }
    }
  }

  const pathNodes: string[] = [];
  let step: string | null = endNode;
  while (step) {
    pathNodes.unshift(step);
    step = prev[step] ?? null;
  }

  const rawCoords = pathNodes.map((n) => ROAD_NODES[n]);
  // Subdivide long segments slightly so road curves & corner lean feel ultra-fluid
  const smoothed: LatLngPoint[] = [];
  for (let i = 0; i < rawCoords.length - 1; i++) {
    const a = rawCoords[i];
    const b = rawCoords[i + 1];
    smoothed.push(a);
    smoothed.push({
      lat: (a.lat + b.lat) / 2,
      lng: (a.lng + b.lng) / 2,
    });
  }
  smoothed.push(rawCoords[rawCoords.length - 1]);
  return smoothed;
}

interface RouteMetrics {
  cumulativeDistances: number[];
  totalLengthMeters: number;
  segmentBearings: number[];
}

function buildRouteMetrics(points: LatLngPoint[]): RouteMetrics {
  const cumulativeDistances: number[] = [0];
  const segmentBearings: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const segDist = haversineDistance(points[i], points[i + 1]);
    total += segDist;
    cumulativeDistances.push(total);
    segmentBearings.push(computeBearingDeg(points[i], points[i + 1]));
  }
  return {
    cumulativeDistances,
    totalLengthMeters: Math.max(1, total),
    segmentBearings,
  };
}

function sampleRouteAtProgress(
  points: LatLngPoint[],
  metrics: RouteMetrics,
  progress: number
): {
  position: LatLngPoint;
  bearing: number;
  traveledPoints: LatLngPoint[];
  remainingPoints: LatLngPoint[];
} {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0) {
    return {
      position: points[0],
      bearing: metrics.segmentBearings[0] ?? 0,
      traveledPoints: [points[0]],
      remainingPoints: [...points],
    };
  }
  if (p >= 1) {
    const last = points[points.length - 1];
    return {
      position: last,
      bearing: metrics.segmentBearings[metrics.segmentBearings.length - 1] ?? 0,
      traveledPoints: [...points],
      remainingPoints: [last],
    };
  }

  const targetDist = p * metrics.totalLengthMeters;
  let segIdx = 0;
  for (let i = 0; i < metrics.cumulativeDistances.length - 1; i++) {
    if (
      targetDist >= metrics.cumulativeDistances[i] &&
      targetDist <= metrics.cumulativeDistances[i + 1]
    ) {
      segIdx = i;
      break;
    }
  }

  const segStart = metrics.cumulativeDistances[segIdx];
  const segEnd = metrics.cumulativeDistances[segIdx + 1];
  const segLen = Math.max(1e-6, segEnd - segStart);
  const localT = (targetDist - segStart) / segLen;

  const startPt = points[segIdx];
  const endPt = points[segIdx + 1];
  const currentPos: LatLngPoint = {
    lat: startPt.lat + (endPt.lat - startPt.lat) * localT,
    lng: startPt.lng + (endPt.lng - startPt.lng) * localT,
  };

  const currentBearing = metrics.segmentBearings[segIdx] ?? 0;
  const nextBearing =
    metrics.segmentBearings[Math.min(segIdx + 1, metrics.segmentBearings.length - 1)] ??
    currentBearing;
  const turnBlend = localT > 0.72 ? (localT - 0.72) / 0.28 : 0;
  const smoothedTarget = normalizeAngleDelta(currentBearing, nextBearing);
  const bearing = currentBearing + (smoothedTarget - currentBearing) * turnBlend;

  return {
    position: currentPos,
    bearing,
    traveledPoints: [...points.slice(0, segIdx + 1), currentPos],
    remainingPoints: [currentPos, ...points.slice(segIdx + 1)],
  };
}

function createPinHtml(colorTop: string, colorBottom: string, centerDot: string): string {
  return `
    <div style="position:relative;width:40px;height:48px;display:flex;align-items:flex-end;justify-content:center;filter:drop-shadow(0 6px 10px rgba(8,10,29,0.75));">
      <svg viewBox="0 0 40 48" width="36" height="44" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="pin-${centerDot.replace('#', '')}" x1="6" y1="2" x2="34" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${colorTop}"/>
            <stop offset="100%" stop-color="${colorBottom}"/>
          </linearGradient>
        </defs>
        <path d="M20 2C10.6112 2 3 9.61116 3 19C3 31.2 20 46 20 46C20 46 37 31.2 37 19C37 9.61116 29.3888 2 20 2Z" fill="url(#pin-${centerDot.replace('#', '')})" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="20" cy="18.5" r="6.5" fill="#0B0E24" stroke="#FFFFFF" stroke-width="1.8"/>
        <circle cx="20" cy="18.5" r="2.8" fill="${centerDot}"/>
      </svg>
    </div>
  `;
}

function createDriverStartBadgeHtml(): string {
  return `
    <div style="width:22px;height:22px;border-radius:9999px;background:#0b1026;border:3px solid #38bdf8;box-shadow:0 0 12px rgba(56,189,248,0.8);display:flex;align-items:center;justify-content:center;">
      <div style="width:8px;height:8px;border-radius:9999px;background:#e0f2fe;"></div>
    </div>
  `;
}

interface SimChatMessage {
  id: string;
  sender: 'driver' | 'user';
  text: string;
  time: string;
}

const PICKUP_DURATION_MS = 18000;
const TRIP_DURATION_MS = 20000;

export const MobilityPickupSimScreen: React.FC = () => {
  const { goBack, canAccessSimulation, platformMode } = useApp();

  // Stage 1 (landing) -> Stage 2 (form) -> Stage 3 (map)
  const [stage, setStage] = useState<ScreenStage>('landing');
  const [showcaseVehicle, setShowcaseVehicle] = useState<SimVehicleKind>('motor');

  // Booking Simulation Questionnaire State
  const [pickupId, setPickupId] = useState<string>(PICKUP_PRESETS[0].id);
  const [customPickupLabel, setCustomPickupLabel] = useState<string>(PICKUP_PRESETS[0].label);
  const [destId, setDestId] = useState<string>(DESTINATION_PRESETS[0].id);
  const [customDestLabel, setCustomDestLabel] = useState<string>(DESTINATION_PRESETS[0].label);
  const [vehicleKind, setVehicleKind] = useState<SimVehicleKind>('motor');
  const [simMode, setSimMode] = useState<SimMode>('full_trip');

  // Map Simulation Playback State
  const [playState, setPlayState] = useState<SimPlayState>('idle');
  const [phaseProgress, setPhaseProgress] = useState<number>(0);
  const [arrivalNoticeVisible, setArrivalNoticeVisible] = useState<boolean>(false);

  // Simulated Call & Chat Modals
  const [chatOpen, setChatOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<SimChatMessage[]>([
    {
      id: 'sim-m1',
      sender: 'driver',
      text: 'Halo! Saya Bima Pratama (Partner Simulasi). Saya siap meluncur ke titik penjemputan sesuai rute.',
      time: 'Simulasi',
    },
  ]);

  const pickupPreset = useMemo(
    () => PICKUP_PRESETS.find((p) => p.id === pickupId) ?? PICKUP_PRESETS[0],
    [pickupId]
  );
  const destPreset = useMemo(
    () => DESTINATION_PRESETS.find((d) => d.id === destId) ?? DESTINATION_PRESETS[0],
    [destId]
  );

  // Build routes for Phase 1 (Driver Start -> Pickup) and Phase 2 (Pickup -> Destination)
  const { pickupWaypoints, tripWaypoints, pickupMetrics, tripMetrics, pickupKmTotal, tripKmTotal } =
    useMemo(() => {
      const startNode = DRIVER_START_NODE_BY_PICKUP[pickupPreset.nodeId] ?? 'sudirman_karet';
      const pWaypoints = findRoadRoute(startNode, pickupPreset.nodeId);
      const tWaypoints = findRoadRoute(pickupPreset.nodeId, destPreset.nodeId);

      const pMetrics = buildRouteMetrics(pWaypoints);
      const tMetrics = buildRouteMetrics(tWaypoints);

      const pKm = Math.max(1.8, Number((pMetrics.totalLengthMeters / 1000).toFixed(1)));
      const tKm = Math.max(1.5, Number((tMetrics.totalLengthMeters / 1000).toFixed(1)));

      return {
        pickupWaypoints: pWaypoints,
        tripWaypoints: tWaypoints,
        pickupMetrics: pMetrics,
        tripMetrics: tMetrics,
        pickupKmTotal: pickupPreset.nodeId === 'mrt_senayan' ? 3.5 : pKm,
        tripKmTotal: tKm,
      };
    }, [pickupPreset.nodeId, destPreset.nodeId]);

  const driverProfile = useMemo(
    () => ({
      name: 'Bima Pratama',
      roleLabel: 'Partner Simulasi',
      rating: '4,9',
      vehicleLabel:
        vehicleKind === 'motor'
          ? 'Motor Listrik Futuristik · JVL-X1'
          : 'Mobil Listrik Aurora · JVL-EV',
      plateNumber: vehicleKind === 'motor' ? 'B 4829 JVL' : 'B 7310 JVL',
      avatarUrl: '',
    }),
    [vehicleKind]
  );

  // Refs for Leaflet & 3D Vehicle Overlay sync
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const activeRemainingLineRef = useRef<L.Polyline | null>(null);
  const traveledLineRef = useRef<L.Polyline | null>(null);
  const tripPreviewLineRef = useRef<L.Polyline | null>(null);
  const currentLatLngRef = useRef<LatLngPoint>(pickupWaypoints[0]);
  const continuousBearingRef = useRef<number>(pickupMetrics.segmentBearings[0] ?? 0);

  const live3DStateRef = useRef<MapVehicleLiveState>({
    screenX: 200,
    screenY: 200,
    bearingDeg: pickupMetrics.segmentBearings[0] ?? 0,
    isMoving: false,
    zoom: 14,
  });

  const rafRef = useRef<number | null>(null);
  const phaseStartTimeRef = useRef<number | null>(null);
  const arrivalWaitTimerRef = useRef<number | null>(null);

  const isInTripPhase =
    playState === 'running_trip' || playState === 'paused_trip' || playState === 'completed';

  const currentTotalKm = isInTripPhase ? tripKmTotal : pickupKmTotal;
  const initialEtaMin = isInTripPhase
    ? Math.max(6, Math.round(tripKmTotal * 2.8))
    : pickupKmTotal === 3.5
      ? 10
      : Math.max(5, Math.round(pickupKmTotal * 2.8));

  const remainingKm =
    playState === 'arrived_pickup_wait' || playState === 'completed'
      ? 0
      : Math.max(0, currentTotalKm * (1 - phaseProgress));

  const remainingEtaMin =
    playState === 'arrived_pickup_wait' || playState === 'completed' || phaseProgress >= 1
      ? 0
      : Math.max(1, Math.ceil(initialEtaMin * (1 - phaseProgress)));

  const formattedDistance = `${remainingKm.toFixed(1).replace('.', ',')} km`;
  const formattedEta =
    playState === 'arrived_pickup_wait'
      ? 'Tiba'
      : playState === 'completed'
        ? 'Selesai'
        : `${remainingEtaMin} menit`;

  const statusHeadline = useMemo(() => {
    switch (playState) {
      case 'idle':
        return 'SIAP MEMULAI SIMULASI';
      case 'running_pickup':
        return 'PARTNER SEDANG MENUJU PENJEMPUTAN';
      case 'paused_pickup':
        return 'SIMULASI DIJEDA · MENUJU JEMPUT';
      case 'arrived_pickup_wait':
        return 'PARTNER TELAH TIBA';
      case 'running_trip':
        return 'PERJALANAN MENUJU LOKASI TUJUAN';
      case 'paused_trip':
        return 'SIMULASI DIJEDA · DALAM PERJALANAN';
      case 'completed':
        return simMode === 'pickup_only' ? 'PARTNER TELAH TIBA' : 'PERJALANAN SIMULASI SELESAI';
    }
  }, [playState, simMode]);

  const update3DOverlayScreenCoords = useCallback((isMoving: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    const pt = map.latLngToContainerPoint([
      currentLatLngRef.current.lat,
      currentLatLngRef.current.lng,
    ]);
    live3DStateRef.current.screenX = pt.x;
    live3DStateRef.current.screenY = pt.y;
    live3DStateRef.current.bearingDeg = continuousBearingRef.current;
    live3DStateRef.current.isMoving = isMoving;
    live3DStateRef.current.zoom = map.getZoom();
  }, []);

  const syncVisualsAtProgress = useCallback(
    (phase: 'pickup' | 'trip', p: number, isMoving: boolean) => {
      const points = phase === 'pickup' ? pickupWaypoints : tripWaypoints;
      const metrics = phase === 'pickup' ? pickupMetrics : tripMetrics;
      const sample = sampleRouteAtProgress(points, metrics, p);

      currentLatLngRef.current = sample.position;
      continuousBearingRef.current = normalizeAngleDelta(
        continuousBearingRef.current,
        sample.bearing
      );

      if (activeRemainingLineRef.current) {
        activeRemainingLineRef.current.setLatLngs(
          sample.remainingPoints.map((pt) => [pt.lat, pt.lng] as [number, number])
        );
      }

      if (traveledLineRef.current) {
        const prefix = phase === 'trip' ? pickupWaypoints : [];
        const combined = [...prefix, ...sample.traveledPoints];
        traveledLineRef.current.setLatLngs(
          combined.map((pt) => [pt.lat, pt.lng] as [number, number])
        );
      }

      if (tripPreviewLineRef.current) {
        tripPreviewLineRef.current.setStyle({
          opacity: phase === 'trip' || simMode === 'pickup_only' ? 0 : 0.45,
        });
      }

      update3DOverlayScreenCoords(isMoving);
    },
    [pickupWaypoints, tripWaypoints, pickupMetrics, tripMetrics, simMode, update3DOverlayScreenCoords]
  );

  // Initialize OpenStreetMap when entering 'map' stage
  useEffect(() => {
    if (stage !== 'map') return;
    const host = mapHostRef.current;
    if (!host || mapRef.current) return;

    const map = L.map(host, {
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const allRoutePoints =
      simMode === 'full_trip' ? [...pickupWaypoints, ...tripWaypoints] : pickupWaypoints;
    const bounds = L.latLngBounds(
      allRoutePoints.map((pt) => [pt.lat, pt.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [52, 52] });

    // Base shadow outline
    L.polyline(
      allRoutePoints.map((pt) => [pt.lat, pt.lng] as [number, number]),
      {
        color: '#0f172a',
        weight: 10,
        opacity: 0.38,
        lineCap: 'round',
        lineJoin: 'round',
      }
    ).addTo(map);

    // Phase 2 preview line (for full trip mode while in phase 1)
    const tripPreviewLine = L.polyline(
      tripWaypoints.map((pt) => [pt.lat, pt.lng] as [number, number]),
      {
        color: '#ec4899',
        weight: 5,
        opacity: simMode === 'full_trip' ? 0.45 : 0,
        dashArray: '8 8',
        lineCap: 'round',
      }
    ).addTo(map);

    // Traveled trail behind driver
    const traveledLine = L.polyline(
      [[pickupWaypoints[0].lat, pickupWaypoints[0].lng]],
      {
        color: '#38bdf8',
        weight: 5,
        opacity: 0.88,
        dashArray: '6 8',
        lineCap: 'round',
      }
    ).addTo(map);

    // Active remaining route line ahead
    const activeRemainingLine = L.polyline(
      pickupWaypoints.map((pt) => [pt.lat, pt.lng] as [number, number]),
      {
        color: '#8b5cf6',
        weight: 6,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }
    ).addTo(map);

    // Driver Start Marker
    const startPt = pickupWaypoints[0];
    const startIcon = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: createDriverStartBadgeHtml(),
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
    L.marker([startPt.lat, startPt.lng], { icon: startIcon, zIndexOffset: 200 })
      .addTo(map)
      .bindTooltip('Posisi Awal Partner', { direction: 'top', offset: [0, -10] });

    // Passenger Pickup Pin
    const pickupPt = pickupWaypoints[pickupWaypoints.length - 1];
    const pickupIcon = L.divIcon({
      className: 'jivlay-pin-icon-root',
      html: createPinHtml('#3b82f6', '#ec4899', '#f472b6'),
      iconSize: [40, 48],
      iconAnchor: [20, 44],
    });
    L.marker([pickupPt.lat, pickupPt.lng], { icon: pickupIcon, zIndexOffset: 300 })
      .addTo(map)
      .bindTooltip(`Jemput: ${customPickupLabel || pickupPreset.label}`, {
        direction: 'top',
        offset: [0, -40],
      });

    // Destination Pin (in full_trip mode)
    if (simMode === 'full_trip') {
      const destPt = tripWaypoints[tripWaypoints.length - 1];
      const destIcon = L.divIcon({
        className: 'jivlay-pin-icon-root',
        html: createPinHtml('#10b981', '#06b6d4', '#34d399'),
        iconSize: [40, 48],
        iconAnchor: [20, 44],
      });
      L.marker([destPt.lat, destPt.lng], { icon: destIcon, zIndexOffset: 310 })
        .addTo(map)
        .bindTooltip(`Tujuan: ${customDestLabel || destPreset.label}`, {
          direction: 'top',
          offset: [0, -40],
        });
    }

    mapRef.current = map;
    activeRemainingLineRef.current = activeRemainingLine;
    traveledLineRef.current = traveledLine;
    tripPreviewLineRef.current = tripPreviewLine;

    currentLatLngRef.current = pickupWaypoints[0];
    continuousBearingRef.current = pickupMetrics.segmentBearings[0] ?? 0;

    const handleMapTransform = () => {
      update3DOverlayScreenCoords(
        live3DStateRef.current.isMoving
      );
    };

    map.on('move zoom moveend zoomend viewreset', handleMapTransform);

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
      map.fitBounds(bounds, { padding: [52, 52] });
      handleMapTransform();
    }, 160);

    return () => {
      window.clearTimeout(resizeTimer);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (arrivalWaitTimerRef.current) window.clearTimeout(arrivalWaitTimerRef.current);
      map.off('move zoom moveend zoomend viewreset', handleMapTransform);
      map.remove();
      mapRef.current = null;
      activeRemainingLineRef.current = null;
      traveledLineRef.current = null;
      tripPreviewLineRef.current = null;
    };
  }, [
    stage,
    simMode,
    pickupWaypoints,
    tripWaypoints,
    pickupMetrics,
    pickupPreset.label,
    destPreset.label,
    customPickupLabel,
    customDestLabel,
    update3DOverlayScreenCoords,
  ]);

  // Animation RAF loop for running_pickup & running_trip
  useEffect(() => {
    if (stage !== 'map') return;

    const isRunningPickup = playState === 'running_pickup';
    const isRunningTrip = playState === 'running_trip';

    if (!isRunningPickup && !isRunningTrip) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      live3DStateRef.current.isMoving = false;
      return;
    }

    const duration = isRunningPickup ? PICKUP_DURATION_MS : TRIP_DURATION_MS;
    const activePhase: 'pickup' | 'trip' = isRunningPickup ? 'pickup' : 'trip';
    phaseStartTimeRef.current = null;

    const tick = (timestamp: number) => {
      if (phaseStartTimeRef.current === null) {
        phaseStartTimeRef.current = timestamp - phaseProgress * duration;
      }
      const elapsed = timestamp - phaseStartTimeRef.current;
      const nextP = Math.min(1, elapsed / duration);

      syncVisualsAtProgress(activePhase, nextP, nextP < 1);
      setPhaseProgress(nextP);

      if (nextP >= 1) {
        rafRef.current = null;
        live3DStateRef.current.isMoving = false;

        if (activePhase === 'pickup') {
          setArrivalNoticeVisible(true);
          if (simMode === 'pickup_only') {
            setPlayState('completed');
          } else {
            setPlayState('arrived_pickup_wait');
            arrivalWaitTimerRef.current = window.setTimeout(() => {
              setArrivalNoticeVisible(false);
              setPhaseProgress(0);
              continuousBearingRef.current = tripMetrics.segmentBearings[0] ?? 0;
              syncVisualsAtProgress('trip', 0, true);
              setPlayState('running_trip');
            }, 2400);
          }
        } else {
          setPlayState('completed');
        }
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [stage, playState, simMode, syncVisualsAtProgress, tripMetrics]); // eslint-disable-line react-hooks/exhaustive-deps

  // Call timer
  useEffect(() => {
    if (!callOpen) {
      setCallSeconds(0);
      return;
    }
    const id = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [callOpen]);

  const handleConfirmForm = (e: React.FormEvent) => {
    e.preventDefault();
    setPlayState('idle');
    setPhaseProgress(0);
    setArrivalNoticeVisible(false);
    setStage('map');
  };

  const handleStartOrResume = () => {
    if (playState === 'idle' || playState === 'completed') {
      if (arrivalWaitTimerRef.current) window.clearTimeout(arrivalWaitTimerRef.current);
      setArrivalNoticeVisible(false);
      setPhaseProgress(0);
      continuousBearingRef.current = pickupMetrics.segmentBearings[0] ?? 0;
      syncVisualsAtProgress('pickup', 0, true);
      setPlayState('running_pickup');
    } else if (playState === 'paused_pickup') {
      setPlayState('running_pickup');
    } else if (playState === 'paused_trip') {
      setPlayState('running_trip');
    }
  };

  const handlePause = () => {
    if (playState === 'running_pickup') setPlayState('paused_pickup');
    else if (playState === 'running_trip') setPlayState('paused_trip');
  };

  const handleReset = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (arrivalWaitTimerRef.current) {
      window.clearTimeout(arrivalWaitTimerRef.current);
      arrivalWaitTimerRef.current = null;
    }
    setArrivalNoticeVisible(false);
    setPlayState('idle');
    setPhaseProgress(0);
    continuousBearingRef.current = pickupMetrics.segmentBearings[0] ?? 0;
    syncVisualsAtProgress('pickup', 0, false);

    if (mapRef.current) {
      const allPts =
        simMode === 'full_trip' ? [...pickupWaypoints, ...tripWaypoints] : pickupWaypoints;
      mapRef.current.fitBounds(
        L.latLngBounds(allPts.map((pt) => [pt.lat, pt.lng] as [number, number])),
        { padding: [52, 52], animate: true }
      );
    }
  };

  const handleRecenter = () => {
    if (!mapRef.current) return;
    const allPts =
      simMode === 'full_trip' ? [...pickupWaypoints, ...tripWaypoints] : pickupWaypoints;
    mapRef.current.fitBounds(
      L.latLngBounds(allPts.map((pt) => [pt.lat, pt.lng] as [number, number])),
      { padding: [52, 52], animate: true }
    );
  };

  const handleSendSimChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: trimmed, time: 'Sekarang' },
    ]);
    setChatInput('');
    window.setTimeout(() => {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `d-${Date.now()}`,
          sender: 'driver',
          text:
            playState === 'arrived_pickup_wait' || playState === 'completed'
              ? `Saya sudah berada di titik penjemputan (${driverProfile.plateNumber}).`
              : `Baik! Saya sedang melaju di rute simulasi (${formattedDistance} lagi).`,
          time: 'Simulasi',
        },
      ]);
    }, 500);
  };

  if (!canAccessSimulation) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 bg-transparent border-0 shadow-none pointer-events-none">
          <div className="min-h-[48px] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={goBack}
              className="min-h-[40px] px-3.5 jivlay-pill-interactive text-xs font-semibold text-white flex items-center gap-1.5 pointer-events-auto shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>KEMBALI</span>
            </button>
            <span className="text-xs font-semibold text-violet-100 jivlay-pill px-3.5 py-2 pointer-events-auto truncate">
              Akses Terbatas
            </span>
          </div>
        </header>
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] flex items-center justify-center p-6 text-center">
          <div className="max-w-sm rounded-2xl crystal-glass p-6 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-rose-300" />
            </div>
            <h1 className="font-display text-lg font-bold text-white">
              Halaman Tidak Tersedia
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Layanan ini tidak tersedia. Silakan kembali ke halaman utama untuk memesan perjalanan.
            </p>
            <button
              type="button"
              onClick={goBack}
              className="w-full min-h-[44px] rounded-xl aurora-cta text-xs font-bold text-white"
            >
              Kembali
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
   * STAGE 1: DEDICATED 3D SIMULATOR LANDING PAGE
   * ============================================================================ */
  if (stage === 'landing') {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 bg-transparent border-0 shadow-none pointer-events-none">
          <div className="min-h-[48px] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={goBack}
              className="min-h-[40px] px-3.5 jivlay-pill-interactive text-xs font-semibold text-white flex items-center gap-1.5 pointer-events-auto shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>KEMBALI</span>
            </button>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-pink-200 jivlay-pill px-3.5 py-2 pointer-events-auto truncate">
              Mode Pengujian 3D
            </span>
          </div>
        </header>

        <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] pl-safe pr-safe pb-safe flex flex-col justify-between px-3.5 sm:px-6 py-5 gap-5">
          <div className="w-full flex-1 flex flex-col lg:grid lg:grid-cols-12 items-center justify-center text-center lg:text-left gap-6">
            <div className="lg:col-span-5 space-y-4 w-full">
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/40 text-[11px] font-semibold text-violet-200">
                  <Sparkles className="w-3.5 h-3.5 text-pink-300" />
                  <span>3D Partner &amp; Route Engine</span>
                </p>
                <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight aurora-text">
                  JIVLAY MOBILITY SIMULATOR
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  Simulasi interaktif penjemputan &amp; perjalanan 3D secara real-time di atas peta
                  OpenStreetMap tanpa pesanan sungguhan.
                </p>
              </div>

              <div className="hidden lg:block space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStage('form')}
                  className="w-full min-h-[54px] px-6 rounded-2xl aurora-cta text-white font-display text-sm sm:text-base font-bold tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform"
                >
                  <Play className="w-5 h-5 fill-white" />
                  <span>MULAI TES PENJEMPUTAN</span>
                </button>

                <DemoNoticeBanner
                  compact
                  text="Mode Demo Simulasi: Tidak terhubung ke pengemudi asli, GPS nyata, pembayaran, atau database."
                />
              </div>
            </div>

            {/* Interactive Three.js 3D Motorcycle & Driver Showcase */}
            <div className="lg:col-span-7 relative w-full h-[270px] sm:h-[340px] lg:h-[420px] rounded-3xl border border-violet-400/35 bg-[#090c20]/90 overflow-hidden shadow-2xl">
              <ThreeVehiclePreviewCanvas vehicleKind={showcaseVehicle} className="w-full h-full" />

              {/* Vehicle Showcase Toggle Overlay (No backdrop-blur over WebGL) */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                <span className="px-2.5 py-1 rounded-lg bg-[#0d112a]/90 border border-white/15 text-[11px] font-medium text-sky-200">
                  Geser untuk putar model 3D
                </span>
                <div className="flex items-center gap-1 bg-[#0d112a]/90 border border-white/15 rounded-xl p-1 pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setShowcaseVehicle('motor')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                      showcaseVehicle === 'motor'
                        ? 'aurora-cta text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Bike className="w-3.5 h-3.5" />
                    <span>Motor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowcaseVehicle('mobil')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                      showcaseVehicle === 'mobil'
                        ? 'aurora-cta text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Car className="w-3.5 h-3.5" />
                    <span>Mobil</span>
                  </button>
                </div>
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-3 py-2 rounded-xl bg-[#0d112a]/90 border border-white/15 text-left pointer-events-none">
                <div>
                  <p className="text-xs font-bold text-white">
                    {showcaseVehicle === 'motor'
                      ? 'Motor Listrik 3D + Partner Berhelm'
                      : 'Mobil Listrik 3D + Partner Kabin'}
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Roda berputar, kemiringan belok &amp; rute jalan OpenStreetMap
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:hidden w-full space-y-3">
              <button
                type="button"
                onClick={() => setStage('form')}
                className="w-full min-h-[54px] px-6 rounded-2xl aurora-cta text-white font-display text-sm sm:text-base font-bold tracking-wide flex items-center justify-center gap-2.5 active:scale-[0.98] transition-transform"
              >
                <Play className="w-5 h-5 fill-white" />
                <span>MULAI TES PENJEMPUTAN</span>
              </button>

              <DemoNoticeBanner
                compact
                text="Mode Demo Simulasi: Tidak terhubung ke pengemudi asli, GPS nyata, pembayaran, atau database."
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================================
   * STAGE 2: INTERACTIVE BOOKING SIMULATION QUESTIONNAIRE
   * ============================================================================ */
  if (stage === 'form') {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 bg-transparent border-0 shadow-none pointer-events-none">
          <div className="min-h-[48px] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStage('landing')}
              className="min-h-[40px] px-3.5 jivlay-pill-interactive text-xs font-semibold text-white flex items-center gap-1.5 pointer-events-auto shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>KEMBALI</span>
            </button>
            <h1 className="font-display text-xs sm:text-sm font-bold text-white truncate pointer-events-auto jivlay-pill px-3.5 py-2 min-w-0">
              Pengaturan Simulasi Penjemputan
            </h1>
            <div className="hidden sm:block w-16 shrink-0" />
          </div>
        </header>

        <form
          onSubmit={handleConfirmForm}
          className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] pl-safe pr-safe pb-safe px-3.5 sm:px-6 py-5 space-y-4"
        >
          <DemoNoticeBanner
            compact
            text="Pilih lokasi contoh di bawah untuk menjalankan simulasi rute OpenStreetMap tanpa memerlukan GPS nyata."
          />

          {/* 1. Lokasi Penjemputan */}
          <div className="rounded-2xl crystal-glass p-4 space-y-3">
            <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
              <Navigation className="w-4 h-4 text-blue-300" />
              <span>1. Dari mana lokasi penjemputan?</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PICKUP_PRESETS.map((item) => {
                const selected = pickupId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPickupId(item.id);
                      setCustomPickupLabel(item.label);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selected
                        ? 'border-blue-400 bg-blue-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    <p className="text-xs font-bold">{item.label}</p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.area}</p>
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={customPickupLabel}
              onChange={(e) => setCustomPickupLabel(e.target.value)}
              placeholder="Label titik jemput simulasi..."
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-xs sm:text-sm text-white focus:outline-none focus:border-blue-400"
            />
          </div>

          {/* 2. Tujuan Perjalanan */}
          <div className="rounded-2xl crystal-glass p-4 space-y-3">
            <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
              <MapPin className="w-4 h-4 text-pink-300" />
              <span>2. Ke mana tujuan perjalanan?</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DESTINATION_PRESETS.map((item) => {
                const selected = destId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDestId(item.id);
                      setCustomDestLabel(item.label);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selected
                        ? 'border-pink-400 bg-pink-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    <p className="text-xs font-bold">{item.label}</p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.area}</p>
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={customDestLabel}
              onChange={(e) => setCustomDestLabel(e.target.value)}
              placeholder="Label tujuan simulasi..."
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-xs sm:text-sm text-white focus:outline-none focus:border-pink-400"
            />
          </div>

          {/* 3. Pilih Kendaraan */}
          <div className="rounded-2xl crystal-glass p-4 space-y-3">
            <label className="block text-xs sm:text-sm font-bold text-white">
              3. Pilih kendaraan 3D:
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVehicleKind('motor')}
                className={`min-h-[68px] p-3.5 rounded-xl border flex items-center gap-3 text-left transition-all ${
                  vehicleKind === 'motor'
                    ? 'border-violet-400 bg-violet-500/25 text-white'
                    : 'border-white/10 bg-white/[0.04] text-slate-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-blue-500/25 flex items-center justify-center shrink-0">
                  <Bike className="w-5 h-5 text-blue-300" />
                </div>
                <div>
                  <p className="text-sm font-bold">MOTOR</p>
                  <p className="text-[11px] text-slate-300">Partner berhelm 3D</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVehicleKind('mobil')}
                className={`min-h-[68px] p-3.5 rounded-xl border flex items-center gap-3 text-left transition-all ${
                  vehicleKind === 'mobil'
                    ? 'border-violet-400 bg-violet-500/25 text-white'
                    : 'border-white/10 bg-white/[0.04] text-slate-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-pink-500/25 flex items-center justify-center shrink-0">
                  <Car className="w-5 h-5 text-pink-300" />
                </div>
                <div>
                  <p className="text-sm font-bold">MOBIL</p>
                  <p className="text-[11px] text-slate-300">Sedan listrik 3D</p>
                </div>
              </button>
            </div>
          </div>

          {/* 4. Pilih Mode Simulasi */}
          <div className="rounded-2xl crystal-glass p-4 space-y-3">
            <label className="block text-xs sm:text-sm font-bold text-white">
              4. Pilih simulasi:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSimMode('pickup_only')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  simMode === 'pickup_only'
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-white/10 bg-white/[0.04] text-slate-300'
                }`}
              >
                <p className="text-xs sm:text-sm font-bold">PARTNER MENJEMPUT</p>
                <p className="text-[11px] text-slate-300 mt-1">
                  Simulasi driver bergerak menuju titik penjemputan hingga tiba.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setSimMode('full_trip')}
                className={`p-3.5 rounded-xl border text-left transition-all ${
                  simMode === 'full_trip'
                    ? 'border-pink-400 bg-pink-500/20 text-white'
                    : 'border-white/10 bg-white/[0.04] text-slate-300'
                }`}
              >
                <p className="text-xs sm:text-sm font-bold">PERJALANAN PENUH</p>
                <p className="text-[11px] text-slate-300 mt-1">
                  Partner menjemput penumpang lalu mengantar sampai lokasi tujuan.
                </p>
              </button>
            </div>
          </div>

          <div className="pt-1 pb-4">
            <button
              type="submit"
              className="w-full min-h-[52px] rounded-2xl aurora-cta text-white font-display text-sm sm:text-base font-bold tracking-wide flex items-center justify-center gap-2"
            >
              <Route className="w-5 h-5" />
              <span>KONFIRMASI SIMULASI</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  /* ============================================================================
   * STAGE 3: INTERACTIVE OPENSTREETMAP + LIVE 3D DRIVER SIMULATION
   * ============================================================================ */
  const isRunning = playState === 'running_pickup' || playState === 'running_trip';
  const isPaused = playState === 'paused_pickup' || playState === 'paused_trip';

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden">
      {/* Unified Floating Pill Top Bar over Fullscreen Map + 3D Canvas */}
      <header className="absolute top-0 left-0 right-0 z-[460] pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 bg-transparent border-0 shadow-none pointer-events-none">
        <div className="min-h-[48px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 max-w-full pointer-events-auto jivlay-pill pl-1 pr-3.5 py-1">
            <button
              type="button"
              onClick={() => {
                handleReset();
                setStage('form');
              }}
              className="min-h-[36px] px-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">KEMBALI</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xs sm:text-sm font-bold text-white truncate leading-tight">
                JIVLAY 3D Pickup Simulator
              </h1>
              <p className="text-[11px] text-violet-100/80 truncate leading-tight">
                {vehicleKind === 'motor' ? 'MOTOR 3D' : 'MOBIL 3D'} ·{' '}
                {simMode === 'full_trip' ? 'PERJALANAN PENUH' : 'PARTNER MENJEMPUT'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRecenter}
            aria-label="Pusatkan rute"
            className="min-h-[40px] px-3 jivlay-pill-interactive text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 pointer-events-auto"
          >
            <LocateFixed className="w-4 h-4 text-violet-200 shrink-0" />
            <span className="hidden sm:inline">Pusatkan</span>
          </button>
        </div>
      </header>

      {/* Main Split: OpenStreetMap + 3D WebGL Overlay on top/left, HUD controls below/right */}
      <div className="flex-1 min-h-0 w-full flex flex-col lg:grid lg:grid-cols-12 relative overflow-hidden">
        {/* Map + Three.js 3D Overlay Container (No backdrop-filter over WebGL canvas!) */}
        <div className="relative flex-1 min-h-[42%] w-full lg:min-h-0 lg:h-full lg:col-span-7 xl:col-span-8 overflow-hidden">
          <div ref={mapHostRef} className="jivlay-osm-map" />

          {/* Live Three.js 3D Motorcycle/Car + Driver synced to OpenStreetMap */}
          <ThreeMapVehicleOverlay vehicleKind={vehicleKind} liveStateRef={live3DStateRef} />

          {/* Status Banner Over Map (Solid RGBA surface, zero backdrop-blur, zero pulsing dot) */}
          <div className="absolute top-[calc(var(--safe-top,0px)+3.75rem)] left-3 right-3 z-[450] flex items-center justify-between gap-2 pointer-events-none">
            <div
              className={`px-3.5 py-2 rounded-2xl border shadow-xl flex items-center gap-2 pointer-events-auto max-w-full ${
                playState === 'arrived_pickup_wait' || playState === 'completed'
                  ? 'bg-[#064e3b]/95 border-emerald-400/60 text-emerald-50'
                  : 'bg-[#0b0e24]/92 border-violet-400/50 text-white'
              }`}
            >
              {playState === 'arrived_pickup_wait' || playState === 'completed' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              ) : (
                <Navigation className="w-4 h-4 text-pink-300 shrink-0" />
              )}
              <span className="text-xs sm:text-sm font-bold truncate">{statusHeadline}</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#0b0e24]/92 border border-white/20 text-xs font-mono-num text-violet-200 shrink-0">
              <span>{formattedDistance}</span>
              <span className="text-white/30">·</span>
              <span>{formattedEta}</span>
            </div>
          </div>

          {/* Visual Arrival Notification Pop-Up Banner */}
          {arrivalNoticeVisible && (
            <div className="absolute top-16 left-3 right-3 z-[460] flex justify-center pointer-events-none">
              <div className="px-4 py-2.5 rounded-2xl bg-[#065f46]/95 border border-emerald-300/60 shadow-2xl flex items-center gap-2.5 text-white">
                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                <div className="text-xs sm:text-sm">
                  <span className="font-bold">PARTNER TELAH TIBA!</span>{' '}
                  <span className="text-emerald-100">
                    {simMode === 'full_trip'
                      ? 'Bersiap melanjutkan perjalanan menuju tujuan...'
                      : `${driverProfile.name} sudah menunggu di titik penjemputan.`}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Map Legend */}
          <div className="absolute bottom-3 left-3 z-[450] px-3 py-1.5 rounded-xl bg-[#0b0e24]/90 border border-white/15 flex items-center gap-3 text-[11px] text-slate-200 pointer-events-none">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-400 inline-block" />
              Rute
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
              {vehicleKind === 'motor' ? 'Motor 3D' : 'Mobil 3D'}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-pink-500 inline-block" />
              Jemput
            </span>
            {simMode === 'full_trip' && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                Tujuan
              </span>
            )}
          </div>
        </div>

        {/* Simulation Info & Control Panel */}
        <aside className="shrink-0 max-h-[47dvh] lg:max-h-none lg:h-full lg:col-span-5 xl:col-span-4 border-t lg:border-t-0 lg:border-l border-white/[0.12] bg-[#0b0e24]/95 overflow-y-auto scroll-area p-4 sm:p-5 pb-safe space-y-3.5">
          {/* Distance & ETA Metrics */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/[0.06] border border-white/12 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <MapPin className="w-3.5 h-3.5 text-pink-300" />
                <span>{isInTripPhase ? 'Sisa ke Tujuan' : 'Jarak ke Penumpang'}</span>
              </div>
              <p className="font-mono-num text-xl font-bold aurora-text">{formattedDistance}</p>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/12 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Clock className="w-3.5 h-3.5 text-blue-300" />
                <span>Estimasi Kedatangan</span>
              </div>
              <p className="font-mono-num text-xl font-bold text-white">{formattedEta}</p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span>
                {isInTripPhase ? 'Progres Menuju Tujuan' : 'Progres Penjemputan Partner'}
              </span>
              <span className="font-mono-num text-violet-300">
                {playState === 'arrived_pickup_wait' || playState === 'completed'
                  ? '100%'
                  : `${Math.round(phaseProgress * 100)}%`}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-400 via-violet-400 to-pink-500 transition-[width] duration-75"
                style={{
                  width: `${
                    playState === 'arrived_pickup_wait' || playState === 'completed'
                      ? 100
                      : Math.round(phaseProgress * 100)
                  }%`,
                }}
              />
            </div>
          </div>

          {/* Driver & Vehicle Info Card */}
          <div className="rounded-2xl bg-white/[0.06] aurora-border-glow p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={driverProfile.avatarUrl}
                  alt={driverProfile.name}
                  className="w-12 h-12 rounded-2xl object-cover ring-2 ring-violet-400/50 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-display text-sm font-bold text-white truncate">
                      {driverProfile.name}
                    </p>
                    <span className="inline-flex items-center gap-0.5 text-xs font-mono-num font-semibold text-amber-300 shrink-0">
                      <Star className="w-3 h-3 fill-amber-300" />
                      {driverProfile.rating}
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-300 font-medium">{driverProfile.roleLabel}</p>
                  <p className="text-xs text-slate-300 truncate">{driverProfile.vehicleLabel}</p>
                  <p className="font-mono-num text-xs font-bold text-pink-300 mt-0.5">
                    {driverProfile.plateNumber}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCallOpen(true)}
                  aria-label="Telepon Partner simulasi"
                  className="min-w-[42px] min-h-[42px] rounded-xl bg-white/[0.08] border border-white/12 hover:bg-white/[0.14] flex items-center justify-center text-blue-300"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  aria-label="Chat Partner simulasi"
                  className="min-w-[42px] min-h-[42px] rounded-xl bg-white/[0.08] border border-white/12 hover:bg-white/[0.14] flex items-center justify-center text-pink-300"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.08] space-y-1 text-xs text-slate-300">
              <p className="truncate flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-blue-300 shrink-0" />
                <span>Jemput: {customPickupLabel || pickupPreset.label}</span>
              </p>
              {simMode === 'full_trip' && (
                <p className="truncate flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>Tujuan: {customDestLabel || destPreset.label}</span>
                </p>
              )}
            </div>
          </div>

          {/* Simulation Controls: MULAI SIMULASI, JEDA, LANJUTKAN, RESET */}
          <div className="grid grid-cols-2 gap-2.5">
            {isRunning ? (
              <button
                type="button"
                onClick={handlePause}
                className="min-h-[48px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Pause className="w-4 h-4 fill-slate-950" />
                <span>JEDA</span>
              </button>
            ) : isPaused ? (
              <button
                type="button"
                onClick={handleStartOrResume}
                className="min-h-[48px] px-4 rounded-xl aurora-cta text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>LANJUTKAN</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartOrResume}
                disabled={playState === 'arrived_pickup_wait'}
                className={`min-h-[48px] px-4 rounded-xl text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2 ${
                  playState === 'arrived_pickup_wait'
                    ? 'bg-emerald-600/60 cursor-wait'
                    : 'aurora-cta active:scale-[0.98]'
                }`}
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{playState === 'completed' ? 'ULANGI SIMULASI' : 'MULAI SIMULASI'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="min-h-[48px] px-4 rounded-xl bg-white/[0.08] border border-white/15 hover:bg-white/[0.14] text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4 text-violet-300" />
              <span>RESET</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Simulated Driver Chat Modal */}
      <ModalSheet
        open={chatOpen}
        title={`Chat Simulasi · ${driverProfile.name}`}
        onClose={() => setChatOpen(false)}
        footer={
          <form onSubmit={handleSendSimChat} className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Kirim pesan simulasi ke Partner..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
            />
            <button
              type="submit"
              aria-label="Kirim pesan simulasi"
              className="min-w-[44px] min-h-[44px] rounded-xl aurora-cta text-white flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        }
      >
        <div className="space-y-2.5">
          {chatMessages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm space-y-1 ${
                  m.sender === 'user'
                    ? 'aurora-cta text-white rounded-br-sm'
                    : 'crystal-glass text-slate-100 rounded-bl-sm'
                }`}
              >
                <p>{m.text}</p>
                <p className="text-[10px] opacity-70 text-right">{m.time}</p>
              </div>
            </div>
          ))}
        </div>
      </ModalSheet>

      {/* Simulated Call Modal */}
      <ModalSheet
        open={callOpen}
        title="Panggilan Simulasi Partner"
        onClose={() => setCallOpen(false)}
      >
        <div className="py-4 flex flex-col items-center text-center space-y-4">
          <img
            src={driverProfile.avatarUrl}
            alt={driverProfile.name}
            className="w-20 h-20 rounded-full object-cover ring-2 ring-violet-400/60"
          />
          <div>
            <p className="font-display text-lg font-bold text-white">{driverProfile.name}</p>
            <p className="text-xs text-slate-300 mt-0.5">
              {driverProfile.vehicleLabel} · {driverProfile.plateNumber}
            </p>
            <p className="font-mono-num text-sm text-pink-300 mt-2">
              Terhubung (Simulasi) · {String(Math.floor(callSeconds / 60)).padStart(2, '0')}:
              {String(callSeconds % 60).padStart(2, '0')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCallOpen(false)}
            className="min-h-[48px] px-6 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Akhiri Panggilan Simulasi</span>
          </button>
        </div>
      </ModalSheet>
    </div>
  );
};
