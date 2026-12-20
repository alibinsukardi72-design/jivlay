import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import {
  AdminModal,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { TripDoc } from '../types/admin';

const SERVICE_FILTERS = [
  { id: 'all', label: 'Semua Layanan' },
  { id: 'motor', label: 'Motor' },
  { id: 'mobil', label: 'Mobil' },
  { id: 'kurir', label: 'Kurir' },
  { id: 'food', label: 'Food' },
  { id: 'pengiriman_barang', label: 'Pengiriman Barang' },
  { id: 'barang_besar', label: 'Barang Besar' },
];

export const OrderDispatchPage: React.FC = () => {
  const { canAccessModule } = useAdminAuth();
  const allowed = canAccessModule('order_dispatch');

  const [loading, setLoading] = useState(true);
  const [trips, setTrips] = useState<TripDoc[]>([]);
  const [serviceFilter, setServiceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<TripDoc | null>(null);

  const loadOrders = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);

    const [res, ordersRes, mobilityRes] = await Promise.all([
      fetchCollectionSafe<TripDoc>('trips', { orderByField: 'createdAt', maxLimit: 250 }),
      fetchCollectionSafe<TripDoc>('orders', { maxLimit: 150 }),
      fetchCollectionSafe<TripDoc>('mobility', { maxLimit: 150 }),
    ]);
    setErrorMsg(res.error || null);
    const seen = new Set(res.items.map((x) => x.id));
    setTrips([
      ...res.items,
      ...ordersRes.items.filter((x) => !seen.has(x.id)),
      ...mobilityRes.items.filter((x) => !seen.has(x.id)),
    ]);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Order & Dispatch Management"
        requiredRoles="Super Admin, Operational Admin, Finance Admin"
      />
    );
  }

  const filtered = trips.filter((t) => {
    if (serviceFilter !== 'all' && t.serviceType !== serviceFilter) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (t.orderCode || t.id).toLowerCase().includes(q) ||
      (t.customerName || t.customerId || '').toLowerCase().includes(q) ||
      (t.driverName || t.driverId || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Order &amp; Dispatch Management</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pantau seluruh pesanan aktif, pencarian driver, perjalanan selesai, pembatalan, PIN verifikasi, dan pembayaran.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Order Baru / Cari Driver" value={trips.filter((t) => t.status === 'new' || t.status === 'searching_driver').length} tone="warning" />
        <MetricCard label="Sedang Berjalan" value={trips.filter((t) => t.status === 'active').length} tone="success" />
        <MetricCard label="Order Selesai" value={trips.filter((t) => t.status === 'completed').length} tone="success" />
        <MetricCard label="Dibatalkan / Sengketa" value={trips.filter((t) => t.status === 'cancelled' || t.status === 'disputed').length} tone="danger" />
      </div>

      <div className="flex flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari kode order, customer, atau driver..."
            className="w-full min-h-[42px] rounded-xl crystal-input pl-10 pr-3.5 text-sm"
          />
        </div>
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
        >
          {SERVICE_FILTERS.map((s) => (
            <option key={s.id} value={s.id} className="bg-slate-900">{s.label}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
        >
          <option value="all" className="bg-slate-900">Semua Status</option>
          <option value="new" className="bg-slate-900">Order Baru</option>
          <option value="searching_driver" className="bg-slate-900">Mencari Driver</option>
          <option value="active" className="bg-slate-900">Berjalan</option>
          <option value="completed" className="bg-slate-900">Selesai</option>
          <option value="cancelled" className="bg-slate-900">Dibatalkan</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyCollectionState
          collectionName="trips"
          title="Belum Ada Data Order"
          description="Pesanan layanan Motor, Mobil, Kurir, Food, Pengiriman Barang, dan Barang Besar dari aplikasi JIVLAY tercatat di sini."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">Kode Order</th>
                <th className="p-3.5">Layanan</th>
                <th className="p-3.5">Customer → Driver</th>
                <th className="p-3.5">Tarif</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="p-3.5 font-mono-num text-white">{t.orderCode || t.id}</td>
                  <td className="p-3.5 uppercase text-violet-300">{t.serviceType || '-'}</td>
                  <td className="p-3.5 text-slate-300">{t.customerName || t.customerId || '-'} → {t.driverName || t.driverId || 'Belum ada'}</td>
                  <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(t.fareAmount)}</td>
                  <td className="p-3.5">
                    <SemanticStatusText
                      status={String(t.status || 'new').toUpperCase()}
                      tone={t.status === 'completed' ? 'success' : t.status === 'cancelled' || t.status === 'disputed' ? 'danger' : 'warning'}
                    />
                  </td>
                  <td className="p-3.5 text-right">
                    <button type="button" onClick={() => setSelectedTrip(t)} className="min-h-[32px] px-3 rounded-lg crystal-subtle text-white">
                      Lihat
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={Boolean(selectedTrip)} title={`Rincian Order ${selectedTrip?.orderCode || selectedTrip?.id || ''}`} onClose={() => setSelectedTrip(null)}>
        {selectedTrip && (
          <div className="space-y-2 text-xs text-slate-300">
            <p>Layanan: <span className="uppercase text-violet-300 font-semibold">{selectedTrip.serviceType || '-'}</span></p>
            <p>Jemput: <span className="text-white">{selectedTrip.pickupLabel || '-'}</span></p>
            <p>Tujuan: <span className="text-white">{selectedTrip.destinationLabel || '-'}</span></p>
            <p>PIN Trip: <span className="font-mono-num text-white">{selectedTrip.tripPin || '-'}</span></p>
            <p>Pembayaran: <span className="text-white">{selectedTrip.paymentMethod || '-'} · {selectedTrip.paymentStatus || '-'}</span></p>
            <p>Tarif: <span className="font-mono-num text-emerald-300">{formatRupiah(selectedTrip.fareAmount)}</span></p>
            <p>Waktu Buat: <span className="text-white">{formatTimestamp(selectedTrip.createdAt)}</span></p>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
