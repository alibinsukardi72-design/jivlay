import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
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
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc, TripDoc, UserAccountDoc } from '../types/admin';

export const CustomerManagementPage: React.FC = () => {
  const { canAccessModule, showToast, isDemoMode, demoData, updateDemoData } = useAdminAuth();
  const allowed = canAccessModule('customer_management');

  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<UserAccountDoc[]>([]);
  const [trips, setTrips] = useState<TripDoc[]>([]);
  const [payments, setPayments] = useState<GenericFirestoreDoc[]>([]);
  const [reports, setReports] = useState<GenericFirestoreDoc[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserAccountDoc | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadCustomers = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setCustomers(demoData.users);
      setTrips(demoData.trips);
      setPayments(demoData.payments);
      setReports(demoData.userReports);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [uRes, pRes, tRes, payRes, repRes] = await Promise.all([
      fetchCollectionSafe<UserAccountDoc>('users', { maxLimit: 200 }),
      fetchCollectionSafe<UserAccountDoc>('pengguna', { maxLimit: 200 }),
      fetchCollectionSafe<TripDoc>('trips', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('payments', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('user_reports', { maxLimit: 150 }),
    ]);

    const mergedMap = new Map<string, UserAccountDoc>();
    for (const u of [...pRes.items, ...uRes.items]) {
      mergedMap.set(u.uid || u.id, u);
    }

    setErrorMsg(uRes.error || tRes.error || payRes.error || repRes.error || null);
    setCustomers(Array.from(mergedMap.values()));
    setTrips(tRes.items);
    setPayments(payRes.items);
    setReports(repRes.items);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Manajemen Customer"
        requiredRoles="Super Admin, Operational Admin, Security Admin, Finance Admin"
      />
    );
  }

  const handleStatusChange = async (userId: string, accountStatus: 'active' | 'restricted' | 'suspended') => {
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId || u.uid === userId ? { ...u, accountStatus } : u)),
      }));
      showToast(`Status akun customer DEMO diperbarui: ${accountStatus}.`);
      setSelectedUser(null);
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.updateAccountStatus({
        collectionName: 'users',
        targetId: userId,
        accountStatus,
        reason: `Status akun diubah menjadi ${accountStatus} oleh Admin`,
      });
      showToast(`Status akun customer diperbarui: ${accountStatus}.`);
      setSelectedUser(null);
      await loadCustomers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = customers.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.username || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q)
    );
  });

  const userTrips = selectedUser ? trips.filter((t) => t.customerId === selectedUser.id || t.customerId === selectedUser.uid) : [];
  const userPayments = selectedUser ? payments.filter((p) => p.customerId === selectedUser.id || p.uid === selectedUser.id) : [];
  const userReports = selectedUser ? reports.filter((r) => r.reporterId === selectedUser.id || r.targetId === selectedUser.id) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Manajemen Akun Customer</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Data profil customer (/users &amp; /pengguna), riwayat order, riwayat pembayaran, serta pengendalian status akun.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadCustomers()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-3 gap-4">
        <MetricCard label="Total Akun Customer" value={customers.length} />
        <MetricCard label="Akun Dibatasi / Suspend" value={customers.filter((c) => c.accountStatus === 'restricted' || c.accountStatus === 'suspended').length} tone="warning" />
        <MetricCard label="Akun Risiko Tinggi" value={customers.filter((c) => c.riskLevel === 'high' || c.riskLevel === 'critical').length} tone="danger" />
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama, username, email, atau nomor HP..."
          className="w-full min-h-[42px] rounded-xl crystal-input pl-10 pr-3.5 text-sm"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyCollectionState
          collectionName="users & pengguna"
          title="Belum Ada Data Customer"
          description="Akun pengguna yang mendaftar di aplikasi JIVLAY akan tampil lengkap di daftar ini."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">Nama &amp; Username</th>
                <th className="p-3.5">Email / HP</th>
                <th className="p-3.5">Status Akun</th>
                <th className="p-3.5">Tingkat Risiko</th>
                <th className="p-3.5 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td className="p-3.5">
                    <p className="font-semibold text-white">{c.name || c.id}</p>
                    <p className="text-[11px] text-slate-400">@{c.username || '-'}</p>
                  </td>
                  <td className="p-3.5 text-slate-300">
                    <p>{c.email || '-'}</p>
                    <p className="font-mono-num text-[11px] text-slate-400">{c.phone || '-'}</p>
                  </td>
                  <td className="p-3.5">
                    <SemanticStatusText
                      status={String(c.accountStatus || 'active').toUpperCase()}
                      tone={c.accountStatus === 'suspended' || c.accountStatus === 'banned' ? 'danger' : c.accountStatus === 'restricted' ? 'warning' : 'success'}
                    />
                  </td>
                  <td className="p-3.5 text-slate-300 uppercase">{c.riskLevel || 'low'}</td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedUser(c)}
                      className="min-h-[34px] px-3 rounded-lg aurora-btn text-xs font-semibold text-white"
                    >
                      Riwayat &amp; Aksi
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={Boolean(selectedUser)} title={`Profil Customer · ${selectedUser?.name || selectedUser?.id || ''}`} onClose={() => setSelectedUser(null)}>
        {selectedUser && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl crystal-subtle p-4 space-y-1 text-slate-300">
              <p>UID: <span className="font-mono-num text-white">{selectedUser.uid || selectedUser.id}</span></p>
              <p>Lokasi: <span className="text-white">{selectedUser.location || '-'}</span></p>
              <p>Bergabung: <span className="text-white">{formatTimestamp(selectedUser.createdAt)}</span></p>
              <p>Total Order: <span className="font-mono-num text-white">{userTrips.length}</span> · Pembayaran: <span className="font-mono-num text-white">{userPayments.length}</span> · Laporan: <span className="font-mono-num text-white">{userReports.length}</span></p>
            </div>

            {userTrips.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-semibold text-white">Riwayat Order Terbaru</p>
                {userTrips.slice(0, 5).map((t) => (
                  <div key={t.id} className="rounded-lg crystal-subtle px-3 py-2 flex justify-between">
                    <span className="text-slate-300">{t.orderCode || t.id} ({t.serviceType})</span>
                    <span className="font-mono-num text-white">{formatRupiah(t.fareAmount)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleStatusChange(selectedUser.id, 'active')}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-xs font-semibold text-white"
              >
                Aktifkan Akun
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleStatusChange(selectedUser.id, 'restricted')}
                className="min-h-[40px] px-4 rounded-xl bg-amber-600 text-xs font-semibold text-white"
              >
                Batasi Sementara
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleStatusChange(selectedUser.id, 'suspended')}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-xs font-semibold text-white"
              >
                Suspend Akun
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
