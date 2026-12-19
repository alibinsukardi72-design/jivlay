import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  AdminModal,
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
} from '../components/AdminUI';
import { SafeAdminImage } from '../components/AdminLogo';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import { DriverDoc, DriverVerificationDoc, DriverWalletDoc } from '../types/admin';

export const DriverManagementPage: React.FC<{
  onOpenLiveMap?: () => void;
}> = ({ onOpenLiveMap }) => {
  const { canAccessModule, showToast, isDemoMode, demoData, updateDemoData } = useAdminAuth();
  const allowed = canAccessModule('driver_management');

  const [loading, setLoading] = useState(true);
  const [drivers, setDrivers] = useState<DriverDoc[]>([]);
  const [verifications, setVerifications] = useState<DriverVerificationDoc[]>([]);
  const [wallets, setWallets] = useState<DriverWalletDoc[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'online'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedDriver, setSelectedDriver] = useState<DriverDoc | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDrivers = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setDrivers(demoData.drivers);
      setVerifications(demoData.driverVerifications);
      setWallets(demoData.driverWallets);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [dRes, vRes, wRes] = await Promise.all([
      fetchCollectionSafe<DriverDoc>('drivers', { maxLimit: 200 }),
      fetchCollectionSafe<DriverVerificationDoc>('driver_verifications', { maxLimit: 200 }),
      fetchCollectionSafe<DriverWalletDoc>('driver_wallets', { maxLimit: 200 }),
    ]);
    setErrorMsg(dRes.error || vRes.error || wRes.error || null);
    setDrivers(dRes.items);
    setVerifications(vRes.items);
    setWallets(wRes.items);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadDrivers();
  }, [loadDrivers]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Manajemen & Verifikasi Driver"
        requiredRoles="Super Admin, Operational Admin, Security Admin"
      />
    );
  }

  const handleKyc = async (driverId: string, status: 'approved' | 'rejected') => {
    if (status === 'rejected' && !rejectionReason.trim()) {
      showToast('Isi alasan penolakan dokumen terlebih dahulu.');
      return;
    }
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, verificationStatus: status } : d)),
        driverVerifications: prev.driverVerifications.map((v) =>
          v.id === driverId || v.driverId === driverId ? { ...v, status, rejectionReason: rejectionReason.trim() } : v
        ),
      }));
      showToast(`Verifikasi KYC driver DEMO ${driverId} diperbarui: ${status}.`);
      setSelectedDriver(null);
      setRejectionReason('');
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.verifyDriverApplication({
        driverId,
        status,
        rejectionReason: rejectionReason.trim() || undefined,
      });
      showToast(`Verifikasi driver ${driverId} diperbarui menjadi ${status}.`);
      setSelectedDriver(null);
      setRejectionReason('');
      await loadDrivers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui KYC driver.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAccount = async (driverId: string, accountStatus: 'active' | 'restricted' | 'suspended') => {
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        drivers: prev.drivers.map((d) => (d.id === driverId ? { ...d, accountStatus } : d)),
      }));
      showToast(`Status akun driver DEMO ${driverId}: ${accountStatus}.`);
      setSelectedDriver(null);
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.updateAccountStatus({
        collectionName: 'drivers',
        targetId: driverId,
        accountStatus,
        reason: `Perubahan status akun driver menjadi ${accountStatus} oleh Admin`,
      });
      showToast(`Status akun driver ${driverId}: ${accountStatus}.`);
      await loadDrivers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status driver.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = drivers.filter((d) => {
    if (statusFilter === 'pending') return d.verificationStatus === 'pending';
    if (statusFilter === 'approved') return d.verificationStatus === 'approved';
    if (statusFilter === 'online') return d.operationalStatus === 'ONLINE' || d.operationalStatus === 'ON_TRIP' || d.isOnline;
    return true;
  });

  const selectedVerification = selectedDriver
    ? verifications.find((v) => v.driverId === selectedDriver.id || v.id === selectedDriver.id)
    : undefined;
  const selectedWallet = selectedDriver
    ? wallets.find((w) => w.driverId === selectedDriver.id || w.id === selectedDriver.id)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Manajemen Mitra Driver &amp; Verifikasi KYC
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pemeriksaan KTP, SIM, STNK, foto kendaraan, plat nomor, performa trip, dan persetujuan aktivasi driver.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDrivers()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Total Driver Terdaftar" value={drivers.length} />
        <MetricCard label="Menunggu Verifikasi KYC" value={drivers.filter((d) => d.verificationStatus === 'pending').length} tone="warning" />
        <MetricCard label="Driver Aktif / Disetujui" value={drivers.filter((d) => d.verificationStatus === 'approved').length} tone="success" />
        <MetricCard label="Sedang Online" value={drivers.filter((d) => d.operationalStatus === 'ONLINE' || d.operationalStatus === 'ON_TRIP' || d.isOnline).length} tone="success" />
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all' as const, label: 'Semua' },
          { id: 'pending' as const, label: 'Menunggu KYC' },
          { id: 'approved' as const, label: 'Terverifikasi' },
          { id: 'online' as const, label: 'Online' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatusFilter(f.id)}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold ${statusFilter === f.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyCollectionState
          collectionName="drivers & driver_verifications"
          title="Belum Ada Data Mitra Driver"
          description="Calon mitra driver yang mendaftar melalui mode Driver di aplikasi JIVLAY akan tampil di daftar ini untuk verifikasi dokumen."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">Nama Driver</th>
                <th className="p-3.5">Kendaraan &amp; Plat</th>
                <th className="p-3.5">Verifikasi</th>
                <th className="p-3.5">Operasional / GPS</th>
                <th className="p-3.5">Rating / Trip</th>
                <th className="p-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td className="p-3.5">
                    <p className="font-semibold text-white">{d.fullName || d.id}</p>
                    <p className="text-[11px] text-slate-400">{d.city || '-'}</p>
                  </td>
                  <td className="p-3.5 text-slate-300">
                    <span className="uppercase">{d.vehicleType || '-'}</span> · {d.vehicleColor || '-'} ·{' '}
                    <span className="font-mono-num text-white">{d.plateNumber || '-'}</span>
                  </td>
                  <td className="p-3.5">
                    <SemanticStatusText
                      status={String(d.verificationStatus || 'unregistered').toUpperCase()}
                      tone={d.verificationStatus === 'approved' ? 'success' : d.verificationStatus === 'rejected' ? 'danger' : 'warning'}
                    />
                  </td>
                  <td className="p-3.5 text-slate-300">
                    <p>{d.operationalStatus || 'OFFLINE'}</p>
                    {typeof d.lat === 'number' && typeof d.lng === 'number' ? (
                      <p className="font-mono-num text-[10px] text-sky-300">
                        {d.lat.toFixed(4)}, {d.lng.toFixed(4)}
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-500">GPS belum aktif</p>
                    )}
                  </td>
                  <td className="p-3.5 font-mono-num text-slate-300">
                    {Number(d.rating ?? 0).toFixed(1)} · {d.totalTrips ?? 0} trip
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {onOpenLiveMap && (
                        <button
                          type="button"
                          onClick={onOpenLiveMap}
                          className="min-h-[34px] px-2.5 rounded-lg crystal-subtle text-xs font-semibold text-sky-200 hover:bg-sky-500/15 cursor-pointer"
                        >
                          Peta Live
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedDriver(d)}
                        className="min-h-[34px] px-3 rounded-lg aurora-btn text-xs font-semibold text-white cursor-pointer"
                      >
                        Dokumen &amp; Profil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={Boolean(selectedDriver)} title={`Verifikasi & Profil Driver · ${selectedDriver?.fullName || selectedDriver?.id || ''}`} onClose={() => setSelectedDriver(null)}>
        {selectedDriver && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl crystal-subtle p-4 text-slate-300">
              <p>Kendaraan: <span className="text-white">{selectedDriver.vehicleType} {selectedDriver.vehicleModel}</span></p>
              <p>Warna &amp; Plat: <span className="text-white font-mono-num">{selectedDriver.vehicleColor} · {selectedDriver.plateNumber}</span></p>
              <p>KTP (Tersamarkan): <span className="font-mono-num text-white">{selectedVerification?.ktpNumberMasked || '-'}</span></p>
              <p>SIM (Tersamarkan): <span className="font-mono-num text-white">{selectedVerification?.simNumberMasked || '-'}</span></p>
              <p>Saldo Dompet Driver: <span className="font-mono-num text-emerald-300">{formatRupiah(selectedWallet?.availableBalance)}</span></p>
              <p>Status Akun: <span className="text-white">{selectedDriver.accountStatus || 'active'}</span></p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Foto KTP', url: selectedVerification?.ktpPhotoUrl },
                { label: 'Foto SIM', url: selectedVerification?.simPhotoUrl },
                { label: 'Foto STNK', url: selectedVerification?.stnkPhotoUrl },
                { label: 'Foto Kendaraan', url: selectedVerification?.vehiclePhotoUrl },
              ].map((docImg) => (
                <div key={docImg.label} className="rounded-xl crystal-subtle p-2.5 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-300">{docImg.label}</p>
                  {docImg.url ? (
                    <SafeAdminImage src={docImg.url} alt={docImg.label} className="w-full h-28 object-cover rounded-lg" />
                  ) : (
                    <div className="h-28 rounded-lg bg-white/[0.03] flex items-center justify-center text-[11px] text-slate-500">
                      {isDemoMode ? 'Dokumen KYC (DEMO)' : 'Belum diunggah'}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <input
              type="text"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Alasan penolakan (wajib diisi jika menolak KYC)"
              className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleKyc(selectedDriver.id, 'approved')}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
              >
                Setujui Verifikasi Driver
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleKyc(selectedDriver.id, 'rejected')}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
              >
                Tolak Verifikasi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleToggleAccount(selectedDriver.id, selectedDriver.accountStatus === 'suspended' ? 'active' : 'suspended')}
                className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-amber-200"
              >
                {selectedDriver.accountStatus === 'suspended' ? 'Aktifkan Kembali' : 'Nonaktifkan Sementara'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
