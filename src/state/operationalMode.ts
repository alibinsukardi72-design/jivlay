export type PlatformMode = 'DEMO' | 'LIVE';

export type AccessRole = 'customer' | 'tester' | 'admin';

export type GpsSource = 'VIRTUAL_ROUTE' | 'DEVICE_GPS';

export type BillingMode = 'SIMULATION_NO_CHARGE' | 'LIVE_OPERATIONAL';

export type LogisticsServiceId =
  | 'food'
  | 'courier-motor'
  | 'pickup'
  | 'box'
  | 'truck';

export interface ProductionReadinessChecks {
  gpsVerified: boolean;
  bookingFlowVerified: boolean;
  securityVerified: boolean;
  operationalTestVerified: boolean;
}

export interface ModeSessionMetadata {
  sessionId: string;
  mode: PlatformMode;
  role: AccessRole;
  gpsSource: GpsSource;
  billingMode: BillingMode;
  operationalDispatch: boolean;
}

export interface DeviceGpsFix {
  lat: number;
  lng: number;
  accuracyMeters: number;
  capturedAt: string;
}

export interface LogisticsServiceSpec {
  id: LogisticsServiceId;
  brandTitle: string;
  shortTitle: string;
  subtitle: string;
  capacityLabel: string;
  baseFare: number;
  perKgFare: number;
  minWeightKg: number;
  maxWeightKg: number;
  defaultWeightKg: number;
  defaultItemTitle: string;
}

export const LOGISTICS_SERVICES: Record<LogisticsServiceId, LogisticsServiceSpec> = {
  food: {
    id: 'food',
    brandTitle: 'JIVLAY Food',
    shortTitle: 'Food',
    subtitle: 'Antar kuliner & restoran lokal',
    capacityLabel: 'Box Thermal Motor (maks. 15 kg)',
    baseFare: 12000,
    perKgFare: 0,
    minWeightKg: 1,
    maxWeightKg: 15,
    defaultWeightKg: 2,
    defaultItemTitle: 'Pesanan Kuliner',
  },
  'courier-motor': {
    id: 'courier-motor',
    brandTitle: 'JIVLAY Courier Motor',
    shortTitle: 'Courier Motor',
    subtitle: 'Dokumen & paket kilat roda dua',
    capacityLabel: 'Tas Kurir Motor (maks. 20 kg)',
    baseFare: 18000,
    perKgFare: 3000,
    minWeightKg: 1,
    maxWeightKg: 20,
    defaultWeightKg: 2,
    defaultItemTitle: 'Dokumen & Paket Kilat',
  },
  pickup: {
    id: 'pickup',
    brandTitle: 'JIVLAY Pickup',
    shortTitle: 'Pickup',
    subtitle: 'Bak terbuka pindahan & material',
    capacityLabel: 'Bak Terbuka (maks. 800 kg)',
    baseFare: 125000,
    perKgFare: 1200,
    minWeightKg: 20,
    maxWeightKg: 800,
    defaultWeightKg: 150,
    defaultItemTitle: 'Peralatan & Muatan Pindahan',
  },
  box: {
    id: 'box',
    brandTitle: 'JIVLAY Box',
    shortTitle: 'Box',
    subtitle: 'Mobil boks tertutup tahan cuaca',
    capacityLabel: 'Boks Tertutup (maks. 1.500 kg)',
    baseFare: 185000,
    perKgFare: 1400,
    minWeightKg: 50,
    maxWeightKg: 1500,
    defaultWeightKg: 300,
    defaultItemTitle: 'Stok Gudang & Karton Usaha',
  },
  truck: {
    id: 'truck',
    brandTitle: 'JIVLAY Truck',
    shortTitle: 'Truck',
    subtitle: 'Kargo berat & logistik antar kota',
    capacityLabel: 'Engkel / CDD (maks. 5.000 kg)',
    baseFare: 450000,
    perKgFare: 1800,
    minWeightKg: 200,
    maxWeightKg: 5000,
    defaultWeightKg: 1200,
    defaultItemTitle: 'Muatan Palet & Kargo Besar',
  },
};

export function canAccessSimulationRole(role: AccessRole): boolean {
  return role === 'admin' || role === 'tester';
}

export function isProductionReadinessComplete(checks: ProductionReadinessChecks): boolean {
  return (
    checks.gpsVerified &&
    checks.bookingFlowVerified &&
    checks.securityVerified &&
    checks.operationalTestVerified
  );
}

/**
 * Resolves the effective transaction execution mode.
 * Regular customers in LIVE mode are strictly locked to LIVE mode and cannot dispatch DEMO transactions.
 * Only authorized admin/tester roles may execute simulation transactions.
 */
export function buildSessionMetadata(
  platformMode: PlatformMode,
  role: AccessRole,
  forceSimulationContext = false
): ModeSessionMetadata {
  const allowSim = canAccessSimulationRole(role);
  const effectiveMode: PlatformMode =
    forceSimulationContext && allowSim ? 'DEMO' : platformMode;

  return {
    sessionId: `sess-${effectiveMode.toLowerCase()}-${Date.now()}`,
    mode: effectiveMode,
    role,
    gpsSource: effectiveMode === 'LIVE' ? 'DEVICE_GPS' : 'VIRTUAL_ROUTE',
    billingMode: effectiveMode === 'LIVE' ? 'LIVE_OPERATIONAL' : 'SIMULATION_NO_CHARGE',
    operationalDispatch: effectiveMode === 'LIVE',
  };
}

/**
 * Guard: prevents DEMO transactions from ever entering LIVE operational queues
 * and prevents simulated billing from deducting real balances.
 */
export function assertTransactionPartitionSafe(
  targetPartition: PlatformMode,
  recordMode: PlatformMode,
  gpsSource: GpsSource
): boolean {
  if (targetPartition !== recordMode) {
    return false;
  }
  if (targetPartition === 'LIVE' && gpsSource === 'VIRTUAL_ROUTE') {
    return false;
  }
  return true;
}

export function requestRealDeviceGpsFix(): Promise<DeviceGpsFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Perangkat atau browser ini tidak mendukung GPS Geolocation.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
          capturedAt: new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        });
      },
      (err) => {
        if (err.code === 1) {
          reject(new Error('Izin akses lokasi GPS ditolak oleh pengguna.'));
        } else if (err.code === 2) {
          reject(new Error('Sinyal lokasi GPS perangkat tidak tersedia saat ini.'));
        } else {
          reject(new Error('Waktu tunggu pengambilan koordinat GPS habis.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 15000,
      }
    );
  });
}
