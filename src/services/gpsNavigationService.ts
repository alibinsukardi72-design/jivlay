import { off, onValue, ref, remove, set } from 'firebase/database';
import { isRealtimeDatabaseConfigured, rtdb } from '../config/firebase';
import { DriverVerificationStatus } from '../types/jivlay';

export interface GpsCoordinateFix {
  lat: number;
  lng: number;
  accuracyMeters: number;
  capturedAt: string;
}

export interface DriverRtdbLocation {
  uid: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  isOnline: boolean;
  activeOrderId?: string;
  emergencyOverride?: boolean;
  updatedAt: string;
}

export interface RtdbPublishResult {
  transmitted: boolean;
  reason:
    | 'published'
    | 'blocked_offline'
    | 'blocked_unverified'
    | 'rtdb_not_configured';
  payload?: DriverRtdbLocation;
}

/**
 * Mengambil lokasi GPS asli perangkat via Web Geolocation API (tanpa API berbayar).
 * Tidak pernah memalsukan koordinat saat izin ditolak atau GPS tidak tersedia.
 */
export function requestDeviceGpsCoordinates(): Promise<GpsCoordinateFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Browser atau perangkat tidak mendukung GPS geolocation.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
          capturedAt: new Date().toISOString(),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              'Izin lokasi GPS ditolak oleh perangkat. Aktifkan izin lokasi di browser/HP Anda.'
            )
          );
          return;
        }
        if (err.code === err.POSITION_UNAVAILABLE) {
          reject(new Error('Sinyal lokasi GPS perangkat saat ini tidak tersedia.'));
          return;
        }
        reject(new Error('Waktu tunggu pengambilan GPS perangkat habis. Coba lagi.'));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 15000,
      }
    );
  });
}

/**
 * Memantau pergerakan GPS perangkat secara berkelanjutan (Customer & Driver).
 */
export function watchDeviceGpsCoordinates(
  onFix: (fix: GpsCoordinateFix) => void,
  onError?: (message: string) => void
): () => void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    if (onError) onError('GPS tidak didukung pada perangkat ini.');
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onFix({
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        accuracyMeters: Math.round(pos.coords.accuracy || 0),
        capturedAt: new Date().toISOString(),
      });
    },
    (err) => {
      if (onError) {
        onError(
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi GPS ditolak.'
            : 'Gagal memperbarui koordinat GPS perangkat.'
        );
      }
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 10000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}

/**
 * Membuat tautan navigasi otomatis ke aplikasi Google Maps (gratis, tanpa SDK/API berbayar).
 * Digunakan untuk "Navigasi ke Penjemputan" dan "Navigasi ke Tujuan".
 */
export function buildGoogleMapsDirectionsUrl(
  destination: { lat: number; lng: number },
  origin?: { lat: number; lng: number } | null
): string {
  const destStr = `${destination.lat},${destination.lng}`;
  const params = new URLSearchParams({
    api: '1',
    destination: destStr,
    travelmode: 'driving',
  });
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Mengirim lokasi real-time Driver ke Firebase Realtime Database (`driver_locations/{uid}`).
 * Aturan keamanan wajib:
 * - Driver OFFLINE dilarang mengirim pembaruan lokasi (kecuali emergencyOverride === true).
 * - Driver yang belum berstatus 'approved' tidak diizinkan menyiarkan posisi layanan.
 */
export async function publishDriverLocationToRtdb(params: {
  uid: string;
  coords: { lat: number; lng: number; accuracyMeters?: number };
  isOnline: boolean;
  verificationStatus: DriverVerificationStatus;
  activeOrderId?: string;
  emergencyOverride?: boolean;
}): Promise<RtdbPublishResult> {
  if (!params.emergencyOverride) {
    if (params.verificationStatus !== 'approved') {
      return { transmitted: false, reason: 'blocked_unverified' };
    }
    if (!params.isOnline) {
      return { transmitted: false, reason: 'blocked_offline' };
    }
  }

  const payload: DriverRtdbLocation = {
    uid: params.uid,
    lat: Number(params.coords.lat.toFixed(6)),
    lng: Number(params.coords.lng.toFixed(6)),
    accuracyMeters: Math.round(params.coords.accuracyMeters ?? 12),
    isOnline: params.isOnline,
    ...(params.activeOrderId ? { activeOrderId: params.activeOrderId } : {}),
    ...(params.emergencyOverride ? { emergencyOverride: true } : {}),
    updatedAt: new Date().toISOString(),
  };

  if (!isRealtimeDatabaseConfigured || !rtdb) {
    return {
      transmitted: false,
      reason: 'rtdb_not_configured',
      payload,
    };
  }

  try {
    await set(ref(rtdb, `driver_locations/${params.uid}`), payload);
    return {
      transmitted: true,
      reason: 'published',
      payload,
    };
  } catch {
    return {
      transmitted: false,
      reason: 'rtdb_not_configured',
      payload,
    };
  }
}

/**
 * Menghentikan / menghapus jejak lokasi aktif saat Driver berubah ke OFFLINE.
 */
export async function clearDriverLocationFromRtdb(uid: string): Promise<void> {
  if (!isRealtimeDatabaseConfigured || !rtdb || !uid) return;
  try {
    await remove(ref(rtdb, `driver_locations/${uid}`));
  } catch {
    // Abaikan jika aturan / offline
  }
}

/**
 * Listener real-time untuk Customer memantau koordinat Driver pada Firebase Realtime Database.
 */
export function subscribeDriverLocationFromRtdb(
  driverUid: string,
  onUpdate: (loc: DriverRtdbLocation | null) => void
): () => void {
  if (!isRealtimeDatabaseConfigured || !rtdb || !driverUid) {
    return () => {};
  }
  const locationRef = ref(rtdb, `driver_locations/${driverUid}`);
  const listener = onValue(
    locationRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate(null);
        return;
      }
      const val = snapshot.val() as Partial<DriverRtdbLocation>;
      if (typeof val.lat === 'number' && typeof val.lng === 'number') {
        onUpdate({
          uid: String(val.uid ?? driverUid),
          lat: val.lat,
          lng: val.lng,
          accuracyMeters: Number(val.accuracyMeters ?? 0),
          isOnline: Boolean(val.isOnline),
          activeOrderId: typeof val.activeOrderId === 'string' ? val.activeOrderId : undefined,
          emergencyOverride: Boolean(val.emergencyOverride),
          updatedAt: String(val.updatedAt ?? ''),
        });
      } else {
        onUpdate(null);
      }
    },
    () => {
      onUpdate(null);
    }
  );

  return () => {
    off(locationRef, 'value', listener);
  };
}
