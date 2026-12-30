import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { addDoc, collection, doc, increment, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AdminModal,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
} from '../components/AdminUI';
import { SafeAdminImage } from '../components/AdminLogo';
import { db } from '../config/firebase';
import { fetchCollectionSafe, subscribeCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  DriverDoc,
  DriverVerificationDoc,
  DriverWalletDoc,
  VehicleFleetDoc,
  formatServiceLabel,
  normalizeServiceKey,
} from '../types/admin';

type DriverFilter = 'all' | 'pending' | 'approved' | 'online' | 'vehicles';

export const DriverManagementPage: React.FC<{
  onOpenLiveMap?: () => void;
}> = ({ onOpenLiveMap }) => {
  const { canAccessModule, adminProfile, showToast } = useAdminAuth();
  const isModerator = adminProfile?.role === 'moderator';
  const canSeeWallets = !isModerator && canAccessModule('user_driver_wallets');
  const allowed = canAccessModule('driver_management');

  const [loading, setLoading] = useState(true);
  const [drivers, setDrivers] = useState<DriverDoc[]>([]);
  const [verifications, setVerifications] = useState<DriverVerificationDoc[]>([]);
  const [wallets, setWallets] = useState<DriverWalletDoc[]>([]);
  const [driverVehicles, setDriverVehicles] = useState<VehicleFleetDoc[]>([]);
  const [vehiclesCol, setVehiclesCol] = useState<VehicleFleetDoc[]>([]);
  const [statusFilter, setStatusFilter] = useState<DriverFilter>('all');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedDriver, setSelectedDriver] = useState<DriverDoc | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDrivers = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const [dRes, vRes, wRes, dvRes, vehRes] = await Promise.all([
      fetchCollectionSafe<DriverDoc>('drivers', { maxLimit: 200 }),
      fetchCollectionSafe<DriverVerificationDoc>('driver_verifications', { maxLimit: 200 }),
      canSeeWallets
        ? fetchCollectionSafe<DriverWalletDoc>('driver_wallets', { maxLimit: 200 })
        : Promise.resolve({ items: [] as DriverWalletDoc[], collectionExists: false, isEmpty: true, error: undefined }),
      fetchCollectionSafe<VehicleFleetDoc>('driver_vehicles', { maxLimit: 200 }),
      fetchCollectionSafe<VehicleFleetDoc>('vehicles', { maxLimit: 200 }),
    ]);
    setErrorMsg(dRes.error || vRes.error || wRes.error || null);
    setDrivers(dRes.items);
    setVerifications(vRes.items);
    setWallets(wRes.items);
    setDriverVehicles(dvRes.items);
    setVehiclesCol(vehRes.items);
    setLoading(false);
  }, [allowed, canSeeWallets]);

  useEffect(() => {
    if (!allowed) return;
    setLoading(true);
    const unsubs = [
      subscribeCollectionSafe<DriverDoc>(
        'drivers',
        200,
        (items) => {
          setDrivers(items);
          setErrorMsg(null);
          setLoading(false);
        },
        (msg) => {
          setErrorMsg(msg);
          setLoading(false);
        }
      ),
      subscribeCollectionSafe<DriverVerificationDoc>('driver_verifications', 200, setVerifications),
      subscribeCollectionSafe<VehicleFleetDoc>('driver_vehicles', 200, setDriverVehicles),
      subscribeCollectionSafe<VehicleFleetDoc>('vehicles', 200, setVehiclesCol),
    ];
    if (canSeeWallets) {
      unsubs.push(subscribeCollectionSafe<DriverWalletDoc>('driver_wallets', 200, setWallets));
    } else {
      setWallets([]);
    }
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [allowed, canSeeWallets]);

  const fleetList = useMemo(() => {
    const map = new Map<string, VehicleFleetDoc>();
    const driverById = new Map(drivers.map((d) => [d.id, d]));

    for (const v of driverVehicles) {
      const owner = v.driverId ? driverById.get(v.driverId) : undefined;
      map.set(`dv_${v.id}`, {
        ...v,
        driverName: v.driverName || owner?.fullName || v.driverId || '-',
        operationalStatus: v.operationalStatus || owner?.operationalStatus || (owner?.isOnline ? 'ONLINE' : 'OFFLINE'),
        sourceCollection: 'driver_vehicles',
      });
    }

    for (const v of vehiclesCol) {
      const owner = v.driverId ? driverById.get(v.driverId) : undefined;
      map.set(`veh_${v.id}`, {
        ...v,
        driverName: v.driverName || owner?.fullName || v.driverId || '-',
        operationalStatus: v.operationalStatus || owner?.operationalStatus || (owner?.isOnline ? 'ONLINE' : 'OFFLINE'),
        sourceCollection: 'vehicles',
      });
    }

    const existingPlates = new Set(
      Array.from(map.values())
        .map((v) => String(v.plateNumber || '').trim().toUpperCase())
        .filter(Boolean)
    );
    const existingDriverIds = new Set(
      Array.from(map.values())
        .map((v) => String(v.driverId || '').trim())
        .filter(Boolean)
    );

    for (const d of drivers) {
      const plate = String(d.plateNumber || '').trim().toUpperCase();
      if (!d.vehicleType && !plate) continue;
      if (existingDriverIds.has(d.id) || (plate && existingPlates.has(plate))) continue;
      map.set(`drv_${d.id}`, {
        id: d.id,
        driverId: d.id,
        driverName: d.fullName || d.id,
        vehicleType: d.vehicleType || 'motor',
        vehicleModel: d.vehicleModel || '-',
        vehicleColor: d.vehicleColor || '-',
        plateNumber: d.plateNumber || '-',
        status: d.verificationStatus || 'pending',
        operationalStatus: d.operationalStatus || (d.isOnline ? 'ONLINE' : 'OFFLINE'),
        sourceCollection: 'drivers',
      });
    }

    return Array.from(map.values());
  }, [drivers, driverVehicles, vehiclesCol]);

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

  const handleModerationAction = async (
    driver: DriverDoc,
    action: 'warn' | 'suspend' | 'ban' | 'activate'
  ) => {
    if (!db || !adminProfile) return;
    const reason = rejectionReason.trim();
    if (action !== 'activate' && !reason) {
      showToast('Isi alasan tindakan terlebih dahulu.');
      return;
    }
    const prevStatus = driver.accountStatus || 'active';
    const nextStatus =
      action === 'warn'
        ? 'restricted'
        : action === 'suspend'
        ? 'suspended'
        : action === 'ban'
        ? 'banned'
        : 'active';

    setSubmitting(true);
    try {
      const updatePayload: Record<string, unknown> = {
        accountStatus: nextStatus,
        moderationReason: reason || 'Diaktifkan kembali',
        moderatedBy: adminProfile.uid,
        moderatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (action === 'warn') {
        updatePayload.warningCount = increment(1);
        updatePayload.lastWarningReason = reason;
      }
      await updateDoc(doc(db, 'drivers', driver.id), updatePayload);
      await addDoc(collection(db, 'admin_logs'), {
        action: `DRIVER_${action.toUpperCase()}`,
        actorUid: adminProfile.uid,
        actorEmail: adminProfile.email || '',
        actorRole: adminProfile.role,
        targetCollection: 'drivers',
        targetId: driver.id,
        oldValue: { accountStatus: prevStatus },
        newValue: { accountStatus: nextStatus },
        reason: (reason || 'Diaktifkan kembali').slice(0, 500),
        createdAt: serverTimestamp(),
      }).catch(() => undefined);

      showToast(`Tindakan ${action} pada driver ${driver.fullName || driver.id} berhasil.`);
      setRejectionReason('');
      setSelectedDriver(null);
      await loadDrivers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status driver.');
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

  const filteredFleet = fleetList.filter((v) => {
    if (vehicleTypeFilter === 'all') return true;
    return normalizeServiceKey(v.vehicleType) === vehicleTypeFilter;
  });

  const vehicleTypeOptions = Array.from(
    new Set(fleetList.map((v) => normalizeServiceKey(v.vehicleType)).filter((k) => k && k !== 'lainnya'))
  );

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
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
              Manajemen Mitra Driver &amp; Armada Kendaraan
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Pemeriksaan KTP, SIM, STNK, foto kendaraan, plat nomor, status GPS, dan daftar seluruh armada kendaraan secara langsung.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDrivers()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard label="Total Driver Terdaftar" value={drivers.length} />
        <MetricCard label="Menunggu Verifikasi KYC" value={drivers.filter((d) => d.verificationStatus === 'pending').length} tone="warning" />
        <MetricCard label="Driver Disetujui" value={drivers.filter((d) => d.verificationStatus === 'approved').length} tone="success" />
        <MetricCard label="Sedang Online" value={drivers.filter((d) => d.operationalStatus === 'ONLINE' || d.operationalStatus === 'ON_TRIP' || d.isOnline).length} tone="success" />
        <MetricCard label="Total Armada" value={fleetList.length} sublabel="Semua jenis kendaraan" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all' as const, label: `Semua Driver (${drivers.length})` },
            { id: 'pending' as const, label: 'Menunggu KYC' },
            { id: 'approved' as const, label: 'Terverifikasi' },
            { id: 'online' as const, label: 'Online' },
            { id: 'vehicles' as const, label: `Kendaraan / Armada (${fleetList.length})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${statusFilter === f.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {statusFilter === 'vehicles' && (
          <select
            value={vehicleTypeFilter}
            onChange={(e) => setVehicleTypeFilter(e.target.value)}
            className="min-h-[36px] rounded-xl crystal-input px-3 text-xs"
          >
            <option value="all" className="bg-slate-900">Semua Jenis Kendaraan</option>
            {vehicleTypeOptions.map((key) => (
              <option key={key} value={key} className="bg-slate-900">{formatServiceLabel(key)}</option>
            ))}
          </select>
        )}
      </div>

      {statusFilter === 'vehicles' ? (
        filteredFleet.length === 0 ? (
          <EmptyCollectionState
            collectionName="driver_vehicles & vehicles"
            title="Belum Ada Data Armada Kendaraan"
            description="Setiap kendaraan milik mitra driver (Motor, Mobil L, Mobil XL, Pickup Bak Kecil, Pickup Box Kecil, Mobil Van, Engkel, Van Besar) akan tampil otomatis di sini."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">Jenis Armada</th>
                  <th className="p-3.5">Model &amp; Warna</th>
                  <th className="p-3.5">Plat Nomor</th>
                  <th className="p-3.5">Mitra Driver</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Sumber</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredFleet.map((v) => (
                  <tr key={`${v.sourceCollection}_${v.id}`}>
                    <td className="p-3.5 font-semibold text-violet-300">
                      {formatServiceLabel(v.vehicleType)}
                    </td>
                    <td className="p-3.5 text-slate-200">
                      {String(v.vehicleModel || '-')} · {String(v.vehicleColor || '-')}
                    </td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">
                      {String(v.plateNumber || '-')}
                    </td>
                    <td className="p-3.5 text-slate-300">{String(v.driverName || v.driverId || '-')}</td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={String(v.operationalStatus || v.status || 'OFFLINE').toUpperCase()}
                        tone={v.operationalStatus === 'ONLINE' || v.operationalStatus === 'ON_TRIP' ? 'success' : 'warning'}
                      />
                    </td>
                    <td className="p-3.5 font-mono-num text-[11px] text-slate-500">
                      /{v.sourceCollection}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : filtered.length === 0 ? (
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
                    <span className="text-violet-300 font-medium">{formatServiceLabel(d.vehicleType)}</span> · {d.vehicleColor || '-'} ·{' '}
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
              <p>Kendaraan: <span className="text-white">{formatServiceLabel(selectedDriver.vehicleType)} {selectedDriver.vehicleModel}</span></p>
              <p>Warna &amp; Plat: <span className="text-white font-mono-num">{selectedDriver.vehicleColor} · {selectedDriver.plateNumber}</span></p>
              <p>KTP (Tersamarkan): <span className="font-mono-num text-white">{selectedVerification?.ktpNumberMasked || '-'}</span></p>
              <p>SIM (Tersamarkan): <span className="font-mono-num text-white">{selectedVerification?.simNumberMasked || '-'}</span></p>
              {canSeeWallets && (
                <p>Saldo Dompet Driver: <span className="font-mono-num text-emerald-300">{formatRupiah(selectedWallet?.availableBalance)}</span></p>
              )}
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
                      Belum diunggah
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
              {!isModerator && (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleKyc(selectedDriver.id, 'approved')}
                    className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Setujui Verifikasi Driver
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleKyc(selectedDriver.id, 'rejected')}
                    className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Tolak Verifikasi
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleModerationAction(selectedDriver, 'warn')}
                className="min-h-[40px] px-3.5 rounded-xl bg-sky-600/90 hover:bg-sky-500 text-xs font-semibold text-white cursor-pointer"
              >
                Beri Peringatan
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleModerationAction(selectedDriver, 'suspend')}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-600/90 hover:bg-amber-500 text-xs font-semibold text-white cursor-pointer"
              >
                Suspend
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleModerationAction(selectedDriver, 'ban')}
                className="min-h-[40px] px-3.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-xs font-semibold text-white cursor-pointer"
              >
                Ban Permanen
              </button>
              {selectedDriver.accountStatus && selectedDriver.accountStatus !== 'active' && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleModerationAction(selectedDriver, 'activate')}
                  className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white cursor-pointer"
                >
                  Aktifkan Kembali
                </button>
              )}
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};

