import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import {
  BarChartPanel,
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import {
  fetchCollectionCountSafe,
  fetchCollectionSafe,
  fetchDocSafe,
} from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  AdminModuleId,
  DriverDoc,
  GenericFirestoreDoc,
  PlatformWalletDoc,
  TripDoc,
} from '../types/admin';

interface OverviewState {
  totalUsers: number;
  totalPosts: number;
  totalDrivers: number;
  onlineDrivers: number;
  offlineDrivers: number;
  activeOrders: number;
  completedTrips: number;
  incomingReports: number;
  totalReports: number;
  pendingVideos: number;
  safetyIncidents: number;
  platformBalance: number | null;
  totalPlatformRevenue: number | null;
  suspiciousTxCount: number;
  criticalAlertsCount: number;
  serviceCounts: { label: string; value: number }[];
  recentAlerts: GenericFirestoreDoc[];
  errors: string[];
}

export const OverviewPage: React.FC<{
  onNavigateModule: (id: AdminModuleId) => void;
}> = ({ onNavigateModule }) => {
  const { canAccessModule, isDemoMode, demoData } = useAdminAuth();
  const canReadWallet = canAccessModule('platform_wallet');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<OverviewState>({
    totalUsers: 0,
    totalPosts: 0,
    totalDrivers: 0,
    onlineDrivers: 0,
    offlineDrivers: 0,
    activeOrders: 0,
    completedTrips: 0,
    incomingReports: 0,
    totalReports: 0,
    pendingVideos: 0,
    safetyIncidents: 0,
    platformBalance: null,
    totalPlatformRevenue: null,
    suspiciousTxCount: 0,
    criticalAlertsCount: 0,
    serviceCounts: [],
    recentAlerts: [],
    errors: [],
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    if (isDemoMode) {
      const onlineDrivers = demoData.drivers.filter(
        (d) => d.operationalStatus === 'ONLINE' || d.operationalStatus === 'ON_TRIP' || d.isOnline === true
      ).length;
      const serviceMap = new Map<string, number>();
      for (const t of demoData.trips) {
        const k = String(t.serviceType || 'lainnya');
        serviceMap.set(k, (serviceMap.get(k) ?? 0) + 1);
      }
      const w = demoData.platformWallet;
      const totalRev =
        Number(w.tripCommissionRevenue ?? 0) +
        Number(w.serviceFeeRevenue ?? 0) +
        Number(w.driverRentalRevenue ?? 0);

      setData({
        totalUsers: demoData.users.length,
        totalPosts: demoData.videos.length,
        totalDrivers: demoData.drivers.length,
        onlineDrivers,
        offlineDrivers: Math.max(0, demoData.drivers.length - onlineDrivers),
        activeOrders: demoData.trips.filter(
          (t) => t.status === 'new' || t.status === 'searching_driver' || t.status === 'active'
        ).length,
        completedTrips: demoData.trips.filter((t) => t.status === 'completed').length,
        incomingReports: demoData.userReports.filter((r) => r.status !== 'resolved').length,
        totalReports: demoData.userReports.length + demoData.videoReports.length,
        pendingVideos:
          demoData.videos.filter((v) => v.moderationStatus === 'pending').length +
          demoData.moderationQueue.filter((q) => q.status === 'pending').length,
        safetyIncidents:
          demoData.sosAlerts.filter((s) => s.status !== 'resolved').length +
          demoData.emergencyCases.filter((e) => e.status !== 'resolved').length,
        platformBalance: Number(w.balance ?? 0),
        totalPlatformRevenue: totalRev,
        suspiciousTxCount: demoData.payments.filter((p) => p.isSuspicious === true || p.duplicateSuspected === true).length,
        criticalAlertsCount: demoData.aiSecurityEvents.filter((a) => a.severity === 'critical' || a.severity === 'high').length,
        serviceCounts: Array.from(serviceMap.entries()).map(([label, value]) => ({
          label: `${label.toUpperCase()} (DEMO)`,
          value,
        })),
        recentAlerts: [...demoData.sosAlerts, ...demoData.aiSecurityEvents].slice(0, 8),
        errors: [],
      });
      setLoading(false);
      return;
    }

    const errors: string[] = [];
    const [
      usersCount,
      penggunaCount,
      postinganCount,
      postsCount,
      laporanCount,
      driversRes,
      tripsRes,
      reportsRes,
      videosRes,
      modQueueRes,
      sosRes,
      emergRes,
      paymentsRes,
      aiRes,
      walletRes,
    ] = await Promise.all([
      fetchCollectionCountSafe('users'),
      fetchCollectionCountSafe('pengguna'),
      fetchCollectionCountSafe('postingan'),
      fetchCollectionCountSafe('posts'),
      fetchCollectionCountSafe('laporan'),
      fetchCollectionSafe<DriverDoc>('drivers', { maxLimit: 300 }),
      fetchCollectionSafe<TripDoc>('trips', { maxLimit: 300 }),
      fetchCollectionSafe<GenericFirestoreDoc>('user_reports', { maxLimit: 150 }),
      fetchCollectionSafe<GenericFirestoreDoc>('videos', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('moderation_queue', { maxLimit: 150 }),
      fetchCollectionSafe<GenericFirestoreDoc>('sos_alerts', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('emergency_cases', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('payments', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('ai_security_events', { maxLimit: 100 }),
      canReadWallet ? fetchDocSafe<PlatformWalletDoc>('platform_wallets', 'main') : Promise.resolve({ data: null, exists: false }),
    ]);

    for (const r of [driversRes, tripsRes, reportsRes, videosRes, modQueueRes, sosRes, emergRes, paymentsRes, aiRes]) {
      if (r.error) errors.push(r.error);
    }

    const onlineDrivers = driversRes.items.filter(
      (d) => d.operationalStatus === 'ONLINE' || d.operationalStatus === 'ON_TRIP' || d.isOnline === true
    ).length;

    const serviceMap = new Map<string, number>();
    for (const t of tripsRes.items) {
      const k = String(t.serviceType || 'lainnya');
      serviceMap.set(k, (serviceMap.get(k) ?? 0) + 1);
    }

    const wallet = walletRes.data;
    const totalRevenue = wallet
      ? Number(wallet.tripCommissionRevenue ?? 0) +
        Number(wallet.serviceFeeRevenue ?? 0) +
        Number(wallet.driverRentalRevenue ?? 0)
      : null;

    setData({
      totalUsers: Math.max(usersCount, penggunaCount),
      totalPosts: postinganCount + postsCount,
      totalDrivers: driversRes.items.length,
      onlineDrivers,
      offlineDrivers: Math.max(0, driversRes.items.length - onlineDrivers),
      activeOrders: tripsRes.items.filter(
        (t) => t.status === 'new' || t.status === 'searching_driver' || t.status === 'active'
      ).length,
      completedTrips: tripsRes.items.filter((t) => t.status === 'completed').length,
      incomingReports: reportsRes.items.filter((r) => r.status !== 'resolved' && r.status !== 'closed').length + laporanCount,
      totalReports: reportsRes.items.length + laporanCount,
      pendingVideos:
        videosRes.items.filter((v) => v.moderationStatus === 'pending' || v.status === 'pending').length +
        modQueueRes.items.filter((q) => q.status === 'pending').length,
      safetyIncidents:
        sosRes.items.filter((s) => s.status !== 'resolved').length +
        emergRes.items.filter((e) => e.status !== 'resolved').length,
      platformBalance: wallet ? Number(wallet.balance ?? 0) : null,
      totalPlatformRevenue: totalRevenue,
      suspiciousTxCount: paymentsRes.items.filter(
        (p) => p.isSuspicious === true || p.duplicateSuspected === true || p.status === 'flagged'
      ).length,
      criticalAlertsCount: aiRes.items.filter((a) => a.severity === 'critical' || a.severity === 'high').length,
      serviceCounts: Array.from(serviceMap.entries()).map(([label, value]) => ({
        label: label.toUpperCase(),
        value,
      })),
      recentAlerts: [...sosRes.items, ...aiRes.items].slice(0, 8),
      errors: Array.from(new Set(errors)),
    });
    setLoading(false);
  }, [canReadWallet, demoData, isDemoMode]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const demoTag = isDemoMode ? ' · DEMO' : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Master Control Overview
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Ringkasan operasional, keamanan 3 lapis, dan keuangan proyek JIVLAY.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateModule('system_settings')}
            className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>Import Wilayah Indonesia</span>
          </button>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Muat Ulang Data</span>
          </button>
        </div>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && data.errors.length > 0 && (
        <ErrorAlertStrip message={`Sebagian koleksi belum terbaca: ${data.errors[0]}`} />
      )}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label={`Total Pengguna${demoTag}`} value={data.totalUsers.toLocaleString('id-ID')} sublabel="Koleksi /users & /pengguna" />
        <MetricCard label={`Total Postingan${demoTag}`} value={data.totalPosts.toLocaleString('id-ID')} sublabel="Koleksi /postingan & /posts" />
        <MetricCard label={`Total Laporan${demoTag}`} value={data.totalReports.toLocaleString('id-ID')} sublabel="Koleksi /laporan & /user_reports" tone={data.totalReports > 0 ? 'warning' : 'neutral'} />
        <MetricCard label={`Total Mitra Driver${demoTag}`} value={data.totalDrivers.toLocaleString('id-ID')} sublabel="Koleksi /drivers" />
        <MetricCard
          label={`Driver Online vs Offline${demoTag}`}
          value={`${data.onlineDrivers} / ${data.offlineDrivers}`}
          sublabel="Status operasional aktif"
          tone={data.onlineDrivers > 0 ? 'success' : 'neutral'}
        />
        <MetricCard label={`Order Aktif Saat Ini${demoTag}`} value={data.activeOrders} sublabel="new · searching · active" tone={data.activeOrders > 0 ? 'warning' : 'neutral'} />
        <MetricCard label={`Perjalanan Selesai${demoTag}`} value={data.completedTrips} sublabel="Koleksi /trips (completed)" tone="success" />
        <MetricCard label={`Laporan Belum Selesai${demoTag}`} value={data.incomingReports} sublabel="Menunggu tindak lanjut" tone={data.incomingReports > 0 ? 'warning' : 'neutral'} />
        <MetricCard label={`Video Menunggu Moderasi${demoTag}`} value={data.pendingVideos} sublabel="/videos & /moderation_queue" tone={data.pendingVideos > 0 ? 'warning' : 'neutral'} />
        <MetricCard label={`Insiden Keselamatan & SOS${demoTag}`} value={data.safetyIncidents} sublabel="/sos_alerts & /emergency_cases" tone={data.safetyIncidents > 0 ? 'danger' : 'neutral'} />
        <MetricCard
          label={`Saldo Dompet Platform${demoTag}`}
          value={canReadWallet ? (data.platformBalance !== null ? formatRupiah(data.platformBalance) : 'Rp 0') : 'Dibatasi RBAC'}
          sublabel={canReadWallet ? '/platform_wallets/main' : 'Khusus Super & Finance Admin'}
        />
        <MetricCard
          label={`Total Pendapatan Platform${demoTag}`}
          value={canReadWallet ? (data.totalPlatformRevenue !== null ? formatRupiah(data.totalPlatformRevenue) : 'Rp 0') : 'Dibatasi RBAC'}
          sublabel="Komisi + Biaya Layanan + Sewa App"
          tone="success"
        />
        <MetricCard
          label={`Transaksi Mencurigakan${demoTag}`}
          value={data.suspiciousTxCount}
          sublabel="Duplikat / anomali nominal"
          tone={data.suspiciousTxCount > 0 ? 'danger' : 'neutral'}
        />
        <MetricCard
          label={`Peringatan Keamanan Kritis${demoTag}`}
          value={data.criticalAlertsCount}
          sublabel="Deteksi Lapis 1 AI"
          tone={data.criticalAlertsCount > 0 ? 'danger' : 'neutral'}
        />
      </div>

      <div className="grid grid-cols-2 gap-6">
        <BarChartPanel
          title={`Distribusi Layanan Order JIVLAY${demoTag}`}
          subtitle="Motor, Mobil, Kurir, Food, Barang & Barang Besar (/trips)"
          data={data.serviceCounts}
        />

        <div className="rounded-2xl crystal-panel p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-white">Peringatan Terbaru (SOS &amp; AI){demoTag}</h3>
              <p className="text-xs text-slate-400">Menunggu verifikasi petugas manusia</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('security_center')}
              className="text-xs font-semibold text-violet-300 hover:text-violet-200"
            >
              Buka Pusat Keamanan →
            </button>
          </div>

          {data.recentAlerts.length === 0 ? (
            <EmptyCollectionState
              collectionName="sos_alerts & ai_security_events"
              title="Belum Ada Peringatan Aktif"
              description="Saat ada tombol SOS darurat atau anomali transaksi/konten dari aplikasi utama JIVLAY, peringatan otomatis muncul di sini."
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
