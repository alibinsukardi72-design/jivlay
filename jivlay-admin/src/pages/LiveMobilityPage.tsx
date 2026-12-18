import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { RefreshCw, Siren } from 'lucide-react';
import {
  AdminModal,
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import { subscribeCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import { DriverDoc, GenericFirestoreDoc, TripDoc, TripTrackingDoc } from '../types/admin';

export const LiveMobilityPage: React.FC = () => {
  const { canAccessModule, showToast, isDemoMode, demoData, updateDemoData, adminProfile } = useAdminAuth();
  const canView = canAccessModule('live_mobility');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [drivers, setDrivers] = useState<DriverDoc[]>([]);
  const [trips, setTrips] = useState<TripDoc[]>([]);
  const [tracking, setTracking] = useState<TripTrackingDoc[]>([]);
  const [tripAlerts, setTripAlerts] = useState<GenericFirestoreDoc[]>([]);
  const [sosAlerts, setSosAlerts] = useState<GenericFirestoreDoc[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<TripDoc | null>(null);

  useEffect(() => {
    if (!canView) return;
    if (isDemoMode) {
      setDrivers(demoData.drivers);
      setTrips(demoData.trips);
      setTracking(demoData.tripTracking);
      setTripAlerts(demoData.tripAlerts);
      setSosAlerts(demoData.sosAlerts);
      setErrorMsg(null);
      return;
    }

    const unsubs = [
      subscribeCollectionSafe<DriverDoc>('drivers', 150, setDrivers, setErrorMsg),
      subscribeCollectionSafe<TripDoc>('trips', 150, setTrips, setErrorMsg),
      subscribeCollectionSafe<TripTrackingDoc>('trip_tracking', 150, setTracking, setErrorMsg),
      subscribeCollectionSafe<GenericFirestoreDoc>('trip_alerts', 80, setTripAlerts, setErrorMsg),
      subscribeCollectionSafe<GenericFirestoreDoc>('sos_alerts', 80, setSosAlerts, setErrorMsg),
    ];
    return () => unsubs.forEach((u) => u());
  }, [canView, demoData, isDemoMode]);

  useEffect(() => {
    if (!canView || !mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-6.2088, 106.8456],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(mapContainerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, [canView]);

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapInstanceRef.current;
    if (!group || !map) return;

    group.clearLayers();
    const bounds: L.LatLngTuple[] = [];

    for (const d of drivers) {
      if (typeof d.lat === 'number' && typeof d.lng === 'number') {
        bounds.push([d.lat, d.lng]);
        L.circleMarker([d.lat, d.lng], {
          radius: 7,
          color: d.operationalStatus === 'ON_TRIP' ? '#38bdf8' : '#34d399',
          fillOpacity: 0.85,
        })
          .bindPopup(`<b>Driver:</b> ${d.fullName || d.id}<br/>Status: ${d.operationalStatus || 'ONLINE'}`)
          .addTo(group);
      }
    }

    for (const t of tracking) {
      if (typeof t.lat === 'number' && typeof t.lng === 'number') {
        bounds.push([t.lat, t.lng]);
        L.circleMarker([t.lat, t.lng], {
          radius: 8,
          color: t.routeDeviation || t.isDelayed ? '#fb7185' : '#a78bfa',
          fillOpacity: 0.9,
        })
          .bindPopup(`<b>Trip:</b> ${t.tripId || t.id}<br/>Kecepatan: ${t.speedKmh ?? 0} km/j`)
          .addTo(group);
      }
    }

    for (const s of sosAlerts) {
      if (s.status !== 'resolved' && typeof s.lat === 'number' && typeof s.lng === 'number') {
        bounds.push([Number(s.lat), Number(s.lng)]);
        L.circleMarker([Number(s.lat), Number(s.lng)], {
          radius: 11,
          color: '#f43f5e',
          fillColor: '#f43f5e',
          fillOpacity: 0.9,
        })
          .bindPopup(`<b>DARURAT SOS:</b> ${String(s.userName || s.id)}`)
          .addTo(group);
      }
    }

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [drivers, tracking, sosAlerts]);

  if (!canView) {
    return (
      <RoleBlockedState
        moduleLabel="Live Mobility & Map Monitoring"
        requiredRoles="Super Admin, Operational Admin, Security Admin"
      />
    );
  }

  const activeTrips = trips.filter((t) => t.status === 'active' || t.status === 'searching_driver' || t.status === 'new');
  const onlineDrivers = drivers.filter((d) => d.operationalStatus === 'ONLINE' || d.operationalStatus === 'ON_TRIP' || d.isOnline === true);
  const openSos = sosAlerts.filter((s) => s.status !== 'resolved');

  const handleResolveSos = async (docId: string) => {
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        sosAlerts: prev.sosAlerts.map((s) => (s.id === docId ? { ...s, status: 'resolved' } : s)),
        adminLogs: [
          {
            id: `log-demo-${Date.now()}`,
            action: 'resolve_sos_DEMO',
            actorUid: adminProfile?.uid || 'demo-admin',
            actorRole: adminProfile?.role || 'operational_admin',
            targetCollection: 'sos_alerts',
            targetId: docId,
            createdAt: new Date().toISOString(),
          },
          ...prev.adminLogs,
        ],
      }));
      showToast('Status SOS DEMO diperbarui menjadi resolved.');
      return;
    }

    try {
      await AdminFunctions.resolveEmergencyIncident({
        collectionName: 'sos_alerts',
        docId,
        status: 'resolved',
        note: 'Ditangani petugas pemantau perjalanan aktif',
      });
      showToast('Status SOS diperbarui menjadi resolved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyelesaikan SOS.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Live Mobility &amp; Peta Pemantauan GPS
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pemantauan titik driver aktif, telemetri perjalanan, penyimpangan rute, dan peringatan SOS darurat.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-emerald-300">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          <span>{isDemoMode ? 'Simulasi Telemetri DEMO' : 'Sinkronisasi Langsung Firestore'}</span>
        </div>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Driver Online" value={onlineDrivers.length} tone="success" />
        <MetricCard label="Perjalanan Berjalan" value={activeTrips.length} tone="warning" />
        <MetricCard label="Peringatan Rute / Delay" value={tripAlerts.length} tone={tripAlerts.length > 0 ? 'warning' : 'neutral'} />
        <MetricCard label="SOS Darurat Aktif" value={openSos.length} tone={openSos.length > 0 ? 'danger' : 'neutral'} />
      </div>

      {openSos.length > 0 && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-rose-200 font-semibold text-sm">
            <Siren className="w-4 h-4" />
            <span>Peringatan SOS Aktif Membutuhkan Respons Cepat</span>
          </div>
          {openSos.map((s) => (
            <div key={s.id} className="rounded-xl bg-black/30 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-white">SOS #{s.id} · {String(s.userName || s.driverId || 'Pengguna')}</p>
                <p className="text-rose-200">{String(s.locationLabel || '-')} · {formatTimestamp(s.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleResolveSos(s.id)}
                className="min-h-[36px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Tandai Selesai
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-12 gap-5 items-start">
        <div className="col-span-6 rounded-2xl crystal-panel overflow-hidden border border-white/10">
          <div ref={mapContainerRef} className="w-full h-[460px] z-10" />
        </div>

        <div className="col-span-6 min-w-0">
          {activeTrips.length === 0 ? (
            <EmptyCollectionState
              collectionName="trips & trip_tracking"
              title="Belum Ada Perjalanan Aktif Saat Ini"
              description="Peta otomatis menampilkan marker driver dan rute begitu pengguna JIVLAY memulai order perjalanan atau pengiriman."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">Kode Order</th>
                    <th className="p-3.5">Layanan</th>
                    <th className="p-3.5">Rute Jemput → Tujuan</th>
                    <th className="p-3.5">Driver</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {activeTrips.map((t) => (
                    <tr key={t.id}>
                      <td className="p-3.5 font-mono-num text-white">{t.orderCode || t.id}</td>
                      <td className="p-3.5 uppercase text-violet-300">{t.serviceType || '-'}</td>
                      <td className="p-3.5 text-slate-300">{t.pickupLabel || '-'} → {t.destinationLabel || '-'}</td>
                      <td className="p-3.5 text-slate-300">{t.driverName || t.driverId || 'Mencari'}</td>
                      <td className="p-3.5">
                        <SemanticStatusText
                          status={t.routeDeviation ? 'PENYIMPANGAN RUTE' : String(t.status || 'active').toUpperCase()}
                          tone={t.routeDeviation ? 'danger' : 'info'}
                        />
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedTrip(t)}
                          className="min-h-[32px] px-3 rounded-lg crystal-subtle text-white"
                        >
                          Rincian
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <AdminModal open={Boolean(selectedTrip)} title={`Detail Perjalanan ${selectedTrip?.orderCode || selectedTrip?.id || ''}`} onClose={() => setSelectedTrip(null)}>
        {selectedTrip && (
          <div className="space-y-2 text-xs text-slate-300">
            <p>Customer: <span className="text-white">{selectedTrip.customerName || selectedTrip.customerId || '-'}</span></p>
            <p>Driver: <span className="text-white">{selectedTrip.driverName || selectedTrip.driverId || '-'}</span></p>
            <p>Tarif: <span className="font-mono-num text-white">{formatRupiah(selectedTrip.fareAmount)}</span></p>
            <p>PIN Keamanan Trip: <span className="font-mono-num text-violet-300">{selectedTrip.tripPin || '-'}</span></p>
            <p>Metode Bayar: <span className="text-white">{selectedTrip.paymentMethod || '-'}</span> ({selectedTrip.paymentStatus || '-'})</p>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
