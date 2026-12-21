import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { fetchCollectionSafe, subscribeCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  ALL_SERVICE_FILTERS,
  PAYMENT_METHOD_FILTERS,
  TripDoc,
  formatServiceLabel,
  normalizePaymentMethod,
  normalizeServiceKey,
  toTimestampMs,
} from '../types/admin';

export const OrderDispatchPage: React.FC = () => {
  const { canAccessModule } = useAdminAuth();
  const allowed = canAccessModule('order_dispatch');

  const [loading, setLoading] = useState(true);
  const [tripsDocs, setTripsDocs] = useState<TripDoc[]>([]);
  const [ordersDocs, setOrdersDocs] = useState<TripDoc[]>([]);
  const [mobilityDocs, setMobilityDocs] = useState<TripDoc[]>([]);
  const [serviceFilter, setServiceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<TripDoc | null>(null);

  const loadOrders = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const [res, ordersRes, mobilityRes] = await Promise.all([
      fetchCollectionSafe<TripDoc>('trips', { maxLimit: 250 }),
      fetchCollectionSafe<TripDoc>('orders', { maxLimit: 150 }),
      fetchCollectionSafe<TripDoc>('mobility', { maxLimit: 150 }),
    ]);
    setErrorMsg(res.error || null);
    setTripsDocs(res.items);
    setOrdersDocs(ordersRes.items);
    setMobilityDocs(mobilityRes.items);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    setLoading(true);
    let tripsLoaded = false;

    const unsubTrips = subscribeCollectionSafe<TripDoc>(
      'trips',
      250,
      (items) => {
        tripsLoaded = true;
        setTripsDocs(items);
        setErrorMsg(null);
        setLoading(false);
      },
      (msg) => {
        setErrorMsg(msg);
        if (!tripsLoaded) setLoading(false);
      }
    );
    const unsubOrders = subscribeCollectionSafe<TripDoc>('orders', 150, (items) => setOrdersDocs(items));
    const unsubMobility = subscribeCollectionSafe<TripDoc>('mobility', 150, (items) => setMobilityDocs(items));

    return () => {
      unsubTrips();
      unsubOrders();
      unsubMobility();
    };
  }, [allowed]);

  const trips = useMemo(() => {
    const merged = new Map<string, TripDoc>();
    for (const item of [...mobilityDocs, ...ordersDocs, ...tripsDocs]) {
      merged.set(item.id, item);
    }
    return Array.from(merged.values()).sort(
      (a, b) => toTimestampMs(b.createdAt || b.updatedAt) - toTimestampMs(a.createdAt || a.updatedAt)
    );
  }, [tripsDocs, ordersDocs, mobilityDocs]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Order & Dispatch Management"
        requiredRoles="Super Admin, Operational Admin, Finance Admin"
      />
    );
  }

  const filtered = trips.filter((t) => {
    if (serviceFilter !== 'all' && normalizeServiceKey(t.serviceType) !== serviceFilter) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (paymentFilter !== 'all' && normalizePaymentMethod(t.paymentMethod) !== paymentFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (t.orderCode || t.id).toLowerCase().includes(q) ||
      formatServiceLabel(t.serviceType, t.vehicleLabel).toLowerCase().includes(q) ||
      (t.customerName || t.customerId || '').toLowerCase().includes(q) ||
      (t.driverName || t.driverId || '').toLowerCase().includes(q) ||
      normalizePaymentMethod(t.paymentMethod).toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Order &amp; Dispatch Management</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Pantau langsung seluruh pesanan Motor, JIVFood, JIVKurir, Mobil L, Mobil XL, Pickup Bak, Pickup Box, Mobil Van, Engkel, dan Van Besar beserta metode pembayarannya.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Order Baru / Cari Driver" value={trips.filter((t) => t.status === 'new' || t.status === 'searching_driver').length} tone="warning" />
        <MetricCard label="Sedang Berjalan" value={trips.filter((t) => t.status === 'active').length} tone="success" />
        <MetricCard label="Order Selesai" value={trips.filter((t) => t.status === 'completed').length} tone="success" />
        <MetricCard label="Dibatalkan / Sengketa" value={trips.filter((t) => t.status === 'cancelled' || t.status === 'disputed').length} tone="danger" />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari kode order, layanan, customer, driver, atau metode bayar..."
            className="w-full min-h-[42px] rounded-xl crystal-input pl-10 pr-3.5 text-sm"
          />
        </div>
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
        >
          {ALL_SERVICE_FILTERS.map((s) => (
            <option key={s.id} value={s.id} className="bg-slate-900">{s.label}</option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
        >
          {PAYMENT_METHOD_FILTERS.map((p) => (
            <option key={p.id} value={p.id} className="bg-slate-900">{p.label}</option>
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
          description="Pesanan Motor, JIVFood, JIVKurir, Mobil L, Mobil XL, Pickup Bak Kecil, Pickup Box Kecil, Mobil Van, Engkel, dan Van Besar akan muncul otomatis secara langsung di sini."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">Kode Order</th>
                <th className="p-3.5">Layanan / Armada</th>
                <th className="p-3.5">Customer → Driver</th>
                <th className="p-3.5">Pembayaran</th>
                <th className="p-3.5">Tarif</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((t) => {
                const methodLabel = normalizePaymentMethod(t.paymentMethod);
                const payStatus = String(t.paymentStatus || 'pending').toLowerCase();
                return (
                  <tr key={t.id}>
                    <td className="p-3.5">
                      <p className="font-mono-num text-white">{t.orderCode || t.id}</p>
                      <p className="text-[10px] text-slate-500">{formatTimestamp(t.createdAt)}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="text-violet-300 font-semibold">
                        {formatServiceLabel(t.serviceType, t.vehicleLabel)}
                      </p>
                      <p className="text-[10px] text-slate-500 uppercase">{t.serviceType || '-'}</p>
                    </td>
                    <td className="p-3.5 text-slate-300">
                      <p className="text-white">{t.customerName || t.customerId || '-'}</p>
                      <p className="text-[10px] text-slate-400">→ {t.driverName || t.driverId || 'Mencari driver'}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="text-slate-200 font-medium">
                        {methodLabel}
                        {t.paymentSubProvider ? ` · ${t.paymentSubProvider}` : ''}
                      </p>
                      <p className={`text-[10px] font-semibold uppercase ${payStatus === 'paid' ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {payStatus === 'paid' ? 'Sudah Dibayar' : payStatus === 'refunded' ? 'Refund' : 'Belum Dibayar'}
                      </p>
                    </td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(t.fareAmount)}</td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={String(t.status || 'new').toUpperCase()}
                        tone={t.status === 'completed' ? 'success' : t.status === 'cancelled' || t.status === 'disputed' ? 'danger' : 'warning'}
                      />
                    </td>
                    <td className="p-3.5 text-right">
                      <button type="button" onClick={() => setSelectedTrip(t)} className="min-h-[32px] px-3 rounded-lg crystal-subtle text-white cursor-pointer">
                        Lihat
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={Boolean(selectedTrip)} title={`Rincian Order ${selectedTrip?.orderCode || selectedTrip?.id || ''}`} onClose={() => setSelectedTrip(null)}>
        {selectedTrip && (
          <div className="space-y-2 text-xs text-slate-300">
            <p>Layanan / Armada: <span className="text-violet-300 font-semibold">{formatServiceLabel(selectedTrip.serviceType, selectedTrip.vehicleLabel)}</span></p>
            <p>Customer: <span className="text-white">{selectedTrip.customerName || selectedTrip.customerId || '-'}</span></p>
            <p>Driver: <span className="text-white">{selectedTrip.driverName || selectedTrip.driverId || 'Belum ada'}</span></p>
            <p>Jemput: <span className="text-white">{selectedTrip.pickupLabel || '-'}</span></p>
            <p>Tujuan: <span className="text-white">{selectedTrip.destinationLabel || '-'}</span></p>
            <p>PIN Trip: <span className="font-mono-num text-white">{selectedTrip.tripPin || '-'}</span></p>
            <p>
              Pembayaran:{' '}
              <span className="text-white font-semibold">
                {normalizePaymentMethod(selectedTrip.paymentMethod)}
                {selectedTrip.paymentSubProvider ? ` (${selectedTrip.paymentSubProvider})` : ''}
              </span>
              {' · '}
              <span className={String(selectedTrip.paymentStatus).toLowerCase() === 'paid' ? 'text-emerald-300' : 'text-amber-300'}>
                {String(selectedTrip.paymentStatus || 'pending').toUpperCase()}
              </span>
            </p>
            {selectedTrip.virtualAccountNumber && (
              <p>Nomor VA: <span className="font-mono-num text-sky-300">{selectedTrip.virtualAccountNumber}</span></p>
            )}
            <p>Tarif: <span className="font-mono-num text-emerald-300 font-semibold">{formatRupiah(selectedTrip.fareAmount)}</span></p>
            <p>Waktu Buat: <span className="text-white">{formatTimestamp(selectedTrip.createdAt)}</span></p>
          </div>
        )}
      </AdminModal>
    </div>
  );
};

