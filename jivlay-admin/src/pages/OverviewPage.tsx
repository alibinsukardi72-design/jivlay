import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import {
  BarChartPanel,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import {
  fetchCollectionCountSafe,
  fetchDocSafe,
  subscribeCollectionSafe,
} from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  AdminModuleId,
  DriverDoc,
  GenericFirestoreDoc,
  ORDERED_SERVICE_PRICING_LIST,
  PlatformWalletDoc,
  TripDoc,
  VehicleFleetDoc,
  normalizeServiceKey,
} from '../types/admin';

export const OverviewPage: React.FC<{
  onNavigateModule: (id: AdminModuleId) => void;
}> = ({ onNavigateModule }) => {
  const { canAccessModule, adminProfile } = useAdminAuth();
  const isModerator = adminProfile?.role === 'moderator';
  const canReadWallet = canAccessModule('platform_wallet') && !isModerator;
  const canReadPayments = canAccessModule('transactions_payments') && !isModerator;
  const canReadSystemSettings = canAccessModule('system_settings') && !isModerator;
  const canReadSosAlerts = !isModerator && canAccessModule('emergency_incidents');
  const [loading, setLoading] = useState(true);

  const [usersDocs, setUsersDocs] = useState<GenericFirestoreDoc[]>([]);
  const [penggunaDocs, setPenggunaDocs] = useState<GenericFirestoreDoc[]>([]);
  const [drivers, setDrivers] = useState<DriverDoc[]>([]);
  const [trips, setTrips] = useState<TripDoc[]>([]);
  const [payments, setPayments] = useState<GenericFirestoreDoc[]>([]);
  const [driverVehicles, setDriverVehicles] = useState<VehicleFleetDoc[]>([]);
  const [vehiclesCol, setVehiclesCol] = useState<VehicleFleetDoc[]>([]);
  const [reports, setReports] = useState<GenericFirestoreDoc[]>([]);
  const [videos, setVideos] = useState<GenericFirestoreDoc[]>([]);
  const [modQueue, setModQueue] = useState<GenericFirestoreDoc[]>([]);
  const [sosAlerts, setSosAlerts] = useState<GenericFirestoreDoc[]>([]);
  const [emergCases, setEmergCases] = useState<GenericFirestoreDoc[]>([]);
  const [aiEvents, setAiEvents] = useState<GenericFirestoreDoc[]>([]);

  const [totalPosts, setTotalPosts] = useState(0);
  const [laporanCount, setLaporanCount] = useState(0);
  const [wallet, setWallet] = useState<PlatformWalletDoc | null>(null);
  const [errorMap, setErrorMap] = useState<Record<string, string>>({});

  const loadStaticMetrics = useCallback(async () => {
    setLoading(true);
    const [postinganCount, postsCount, lapCount, walletRes] = await Promise.all([
      fetchCollectionCountSafe('postingan'),
      fetchCollectionCountSafe('posts'),
      fetchCollectionCountSafe('laporan'),
      canReadWallet ? fetchDocSafe<PlatformWalletDoc>('platform_wallets', 'main') : Promise.resolve({ data: null, exists: false }),
    ]);
    setTotalPosts(postinganCount + postsCount);
    setLaporanCount(lapCount);
    setWallet(walletRes.data);
    setLoading(false);
  }, [canReadWallet]);

  useEffect(() => {
    void loadStaticMetrics();
  }, [loadStaticMetrics]);

  useEffect(() => {
    const clearErr = (k: string) =>
      setErrorMap((prev) => {
        if (!(k in prev)) return prev;
        const next = { ...prev };
        delete next[k];
        return next;
      });
    const setErr = (k: string, msg: string) =>
      setErrorMap((prev) => ({ ...prev, [k]: msg }));

    const unsubs = [
      subscribeCollectionSafe<GenericFirestoreDoc>('users', 300, (items) => {
        setUsersDocs(items);
        clearErr('users');
      }, (msg) => setErr('users', msg)),
      subscribeCollectionSafe<GenericFirestoreDoc>('pengguna', 300, (items) => {
        setPenggunaDocs(items);
        clearErr('pengguna');
      }),
      subscribeCollectionSafe<DriverDoc>('drivers', 300, (items) => {
        setDrivers(items);
        clearErr('drivers');
      }, (msg) => setErr('drivers', msg)),
      subscribeCollectionSafe<TripDoc>('trips', 300, (items) => {
        setTrips(items);
        clearErr('trips');
      }, (msg) => setErr('trips', msg)),
      subscribeCollectionSafe<VehicleFleetDoc>('driver_vehicles', 200, setDriverVehicles),
      subscribeCollectionSafe<VehicleFleetDoc>('vehicles', 200, setVehiclesCol),
      subscribeCollectionSafe<GenericFirestoreDoc>('user_reports', 150, setReports),
      subscribeCollectionSafe<GenericFirestoreDoc>('videos', 200, setVideos),
      subscribeCollectionSafe<GenericFirestoreDoc>('moderation_queue', 150, setModQueue),
      subscribeCollectionSafe<GenericFirestoreDoc>('emergency_cases', 100, setEmergCases),
      subscribeCollectionSafe<GenericFirestoreDoc>('ai_security_events', 100, setAiEvents),
    ];

    if (canReadPayments) {
      unsubs.push(
        subscribeCollectionSafe<GenericFirestoreDoc>('payments', 300, (items) => {
          setPayments(items);
          clearErr('payments');
        }, (msg) => setErr('payments', msg))
      );
    } else {
      setPayments([]);
    }

    if (canReadSosAlerts) {
      unsubs.push(
        subscribeCollectionSafe<GenericFirestoreDoc>('sos_alerts', 100, setSosAlerts)
      );
    } else {
      setSosAlerts([]);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [canReadPayments, canReadSosAlerts]);

  const data = useMemo(() => {
    const userIds = new Set<string>([
      ...usersDocs.map((u) => String(u.uid || u.id)),
      ...penggunaDocs.map((u) => String(u.uid || u.id)),
    ]);
    const onlineDrivers = drivers.filter(
      (d) => d.operationalStatus === 'ONLINE' || d.operationalStatus === 'ON_TRIP' || d.isOnline === true
    ).length;

    const serviceMap = new Map<string, number>();
    for (const t of trips) {
      const k = normalizeServiceKey(t.serviceType);
      serviceMap.set(k, (serviceMap.get(k) ?? 0) + 1);
    }

    const totalVehicles = (() => {
      const plates = new Set<string>();
      const ownerIds = new Set<string>();
      let count = 0;
      for (const v of [...driverVehicles, ...vehiclesCol]) {
        const p = String(v.plateNumber || '').trim().toUpperCase();
        if (p) plates.add(p);
        if (v.driverId) ownerIds.add(String(v.driverId));
        count += 1;
      }
      for (const d of drivers) {
        const p = String(d.plateNumber || '').trim().toUpperCase();
        if (!d.vehicleType && !p) continue;
        if (ownerIds.has(d.id) || (p && plates.has(p))) continue;
        count += 1;
      }
      return count;
    })();

    const totalRevenue = wallet
      ? Number(wallet.tripCommissionRevenue ?? 0) +
        Number(wallet.serviceFeeRevenue ?? 0) +
        Number(wallet.driverRentalRevenue ?? 0)
      : null;

    const totalPaymentVolume = payments.reduce((acc, p) => acc + Number(p.amount ?? p.fareAmount ?? 0), 0);

    return {
      totalUsers: userIds.size,
      totalDrivers: drivers.length,
      totalVehicles,
      onlineDrivers,
      offlineDrivers: Math.max(0, drivers.length - onlineDrivers),
      activeOrders: trips.filter(
        (t) => t.status === 'new' || t.status === 'searching_driver' || t.status === 'active'
      ).length,
      completedTrips: trips.filter((t) => t.status === 'completed').length,
      totalPaymentVolume,
      totalPaymentCount: payments.length,
      incomingReports: reports.filter((r) => r.status !== 'resolved' && r.status !== 'closed').length + laporanCount,
      totalReports: reports.length + laporanCount,
      pendingVideos:
        videos.filter((v) => v.moderationStatus === 'pending' || v.status === 'pending').length +
        modQueue.filter((q) => q.status === 'pending').length,
      safetyIncidents:
        sosAlerts.filter((s) => s.status !== 'resolved').length +
        emergCases.filter((e) => e.status !== 'resolved').length,
      platformBalance: wallet ? Number(wallet.balance ?? 0) : null,
      totalPlatformRevenue: totalRevenue,
      suspiciousTxCount: payments.filter(
        (p) => p.isSuspicious === true || p.duplicateSuspected === true || p.status === 'flagged'
      ).length,
      criticalAlertsCount: aiEvents.filter((a) => a.severity === 'critical' || a.severity === 'high').length,
      serviceCounts: ORDERED_SERVICE_PRICING_LIST.map((svc) => ({
        label: svc.label,
        value: serviceMap.get(svc.id) ?? 0,
      })),
      recentAlerts: [...sosAlerts, ...aiEvents].slice(0, 8),
      errors: Array.from(new Set(Object.values(errorMap))),
    };
  }, [
    usersDocs,
    penggunaDocs,
    drivers,
    trips,
    payments,
    driverVehicles,
    vehiclesCol,
    reports,
    videos,
    modQueue,
    sosAlerts,
    emergCases,
    aiEvents,
    laporanCount,
    wallet,
    errorMap,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
              {isModerator ? 'Dashboard Moderasi JIVLAY' : 'Master Control Overview'}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            {isModerator
              ? 'Pemantauan laporan pengguna, moderasi konten, verifikasi akun pengguna & mitra driver.'
              : 'Pemantauan langsung pesanan, pembayaran, mitra driver, customer, armada kendaraan, dan keamanan JIVLAY.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canReadSystemSettings && (
            <button
              type="button"
              onClick={() => onNavigateModule('system_settings')}
              className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
            >
              <MapPin className="w-4 h-4" />
              <span>Import Wilayah Indonesia</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadStaticMetrics()}
            disabled={loading}
            className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang Data</span>
          </button>
        </div>
      </div>

      {data.errors.length > 0 && (
        <ErrorAlertStrip message={`Sebagian data belum terbaca: ${data.errors[0]}`} />
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Total Pengguna" value={data.totalUsers.toLocaleString('id-ID')} sublabel="Koleksi /users & /pengguna" />
        <MetricCard label="Total Postingan" value={totalPosts.toLocaleString('id-ID')} sublabel="Koleksi /postingan & /posts" />
        <MetricCard label="Total Mitra Driver" value={data.totalDrivers.toLocaleString('id-ID')} sublabel="Koleksi /drivers" />
        <MetricCard label="Total Armada Kendaraan" value={data.totalVehicles.toLocaleString('id-ID')} sublabel="Semua jenis kendaraan" />
        <MetricCard
          label="Driver Online vs Offline"
          value={`${data.onlineDrivers} / ${data.offlineDrivers}`}
          sublabel="Status operasional aktif"
          tone={data.onlineDrivers > 0 ? 'success' : 'neutral'}
        />
        <MetricCard label="Laporan Belum Selesai" value={data.incomingReports} sublabel="Menunggu tindak lanjut" tone={data.incomingReports > 0 ? 'warning' : 'neutral'} />
        <MetricCard label="Video Menunggu Moderasi" value={data.pendingVideos} sublabel="/videos & /moderation_queue" tone={data.pendingVideos > 0 ? 'warning' : 'neutral'} />
        <MetricCard label="Total Laporan" value={data.totalReports.toLocaleString('id-ID')} sublabel="Koleksi /laporan & /user_reports" tone={data.totalReports > 0 ? 'warning' : 'neutral'} />
        <MetricCard label="Insiden Keselamatan" value={data.safetyIncidents} sublabel="Kasus darurat" tone={data.safetyIncidents > 0 ? 'danger' : 'neutral'} />
        <MetricCard
          label="Peringatan Keamanan Kritis"
          value={data.criticalAlertsCount}
          sublabel="Deteksi Lapis 1 AI"
          tone={data.criticalAlertsCount > 0 ? 'danger' : 'neutral'}
        />

        {canReadPayments && (
          <>
            <MetricCard label="Order Aktif Saat Ini" value={data.activeOrders} sublabel="new · searching · active" tone={data.activeOrders > 0 ? 'warning' : 'neutral'} />
            <MetricCard label="Perjalanan Selesai" value={data.completedTrips} sublabel="Koleksi /trips (completed)" tone="success" />
            <MetricCard label="Volume Pembayaran Live" value={formatRupiah(data.totalPaymentVolume)} sublabel={`${data.totalPaymentCount} transaksi tercatat`} tone="success" />
            <MetricCard
              label="Transaksi Mencurigakan"
              value={data.suspiciousTxCount}
              sublabel="Duplikat / anomali nominal"
              tone={data.suspiciousTxCount > 0 ? 'danger' : 'neutral'}
            />
          </>
        )}

        {canReadWallet && (
          <>
            <MetricCard
              label="Saldo Dompet Platform"
              value={data.platformBalance !== null ? formatRupiah(data.platformBalance) : 'Rp 0'}
              sublabel="/platform_wallets/main"
            />
            <MetricCard
              label="Total Pendapatan Platform"
              value={data.totalPlatformRevenue !== null ? formatRupiah(data.totalPlatformRevenue) : 'Rp 0'}
              sublabel="Komisi + Biaya Layanan + Sewa App"
              tone="success"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {!isModerator && (
          <BarChartPanel
            title="Distribusi Layanan Order JIVLAY"
            subtitle="Motor, Mobil L, Mobil XL, JIVKurir, JIVFood, Pickup Bak, Pickup Box, Mobil Van, Engkel & Van Besar"
            data={data.serviceCounts}
          />
        )}

        <div className={`rounded-2xl crystal-panel p-5 space-y-4 ${isModerator ? 'lg:col-span-2' : ''}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-white">Peringatan Terbaru</h3>
              <p className="text-xs text-slate-400">Menunggu verifikasi petugas manusia</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('security_center')}
              className="text-xs font-semibold text-violet-300 hover:text-violet-200 cursor-pointer"
            >
              Buka Pusat Moderasi →
            </button>
          </div>

          {data.recentAlerts.length === 0 ? (
            <EmptyCollectionState
              collectionName="ai_security_events"
              title="Belum Ada Peringatan Aktif"
              description="Saat ada laporan atau anomali konten dari aplikasi utama JIVLAY, peringatan otomatis muncul di sini."
            />
          ) : (
            <div className="divide-y divide-white/10">
              {data.recentAlerts.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {String(item.title || item.eventType || item.category || `Alert #${item.id}`)}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {formatTimestamp(item.createdAt)} · {String(item.description || item.reason || '-')}
                    </p>
                  </div>
                  <SemanticStatusText
                    status={String(item.severity || item.status || 'pending').toUpperCase()}
                    tone={item.severity === 'critical' || item.status === 'open' ? 'danger' : 'warning'}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

