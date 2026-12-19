import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  DemoDataBanner,
  EmptyCollectionState,
  MetricCard,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { TripDoc } from '../types/admin';
import { CustomerDriverWalletsPage } from './CustomerDriverWalletsPage';
import { PlatformWalletPage } from './PlatformWalletPage';

export const SmartWalletHubPage: React.FC<{
  initialTab?: 'platform' | 'users_drivers' | 'order_wallet';
}> = ({ initialTab = 'platform' }) => {
  const { isDemoMode, demoData } = useAdminAuth();
  const [tab, setTab] = useState<'platform' | 'users_drivers' | 'order_wallet'>(initialTab);
  const [orders, setOrders] = useState<TripDoc[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const loadOrderWallet = useCallback(async () => {
    setLoadingOrders(true);
    if (isDemoMode) {
      setOrders(demoData.trips);
      setLoadingOrders(false);
      return;
    }
    const res = await fetchCollectionSafe<TripDoc>('trips', { maxLimit: 200 });
    setOrders(res.items);
    setLoadingOrders(false);
  }, [demoData.trips, isDemoMode]);

  useEffect(() => {
    if (tab === 'order_wallet') {
      void loadOrderWallet();
    }
  }, [loadOrderWallet, tab]);

  const escrowHeld = orders
    .filter((o) => o.status === 'active' || o.status === 'searching_driver' || o.status === 'new')
    .reduce((s, o) => s + Number(o.fareAmount ?? 0), 0);
  const escrowReleased = orders
    .filter((o) => o.status === 'completed')
    .reduce((s, o) => s + Number(o.fareAmount ?? 0), 0);
  const escrowRefunded = orders
    .filter((o) => o.status === 'cancelled' || o.paymentStatus === 'refunded')
    .reduce((s, o) => s + Number(o.fareAmount ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('platform')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'platform' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Smart Wallet Platform (/platform_wallets)
        </button>
        <button
          type="button"
          onClick={() => setTab('users_drivers')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'users_drivers' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Wallet Driver &amp; Customer (/driver_wallets · /customer_wallets)
        </button>
        <button
          type="button"
          onClick={() => setTab('order_wallet')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
            tab === 'order_wallet' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
          }`}
        >
          Wallet Pesanan / Escrow (/trips)
        </button>
      </div>

      {tab === 'platform' && <PlatformWalletPage />}
      {tab === 'users_drivers' && <CustomerDriverWalletsPage />}
      {tab === 'order_wallet' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                Wallet Pesanan / Escrow Perjalanan
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Dana yang ditahan sementara selama pesanan berjalan hingga selesai dilepas ke driver &amp; komisi JIVLAY atau dikembalikan (refund).
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadOrderWallet()}
              className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingOrders ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>

          {isDemoMode && <DemoDataBanner />}

          <div className="grid grid-cols-4 gap-4">
            <MetricCard label="Dana Tertahan (Aktif)" value={formatRupiah(escrowHeld)} sublabel="Order sedang berjalan" tone="warning" />
            <MetricCard label="Dana Dirilis (Selesai)" value={formatRupiah(escrowReleased)} sublabel="Siap/telah settlement" tone="success" />
            <MetricCard label="Dana Batal / Refund" value={formatRupiah(escrowRefunded)} sublabel="Cancelled / refunded" tone={escrowRefunded > 0 ? 'danger' : 'neutral'} />
            <MetricCard label="Total Order Tercatat" value={orders.length} sublabel="Referensi /trips" />
          </div>

          {orders.length === 0 ? (
            <EmptyCollectionState
              collectionName="trips"
              title="Belum Ada Saldo Escrow Pesanan"
              description="Saat ada pesanan perjalanan atau pengiriman berjalan, alokasi dana pesanan sementara akan dipantau di Wallet Pesanan ini."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">Kode Order</th>
                    <th className="p-3.5">Layanan</th>
                    <th className="p-3.5">Customer / Driver</th>
                    <th className="p-3.5">Nominal Escrow</th>
                    <th className="p-3.5">Metode</th>
                    <th className="p-3.5">Status Dana</th>
                    <th className="p-3.5">Waktu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {orders.map((o) => {
                    const isActive = o.status === 'active' || o.status === 'searching_driver' || o.status === 'new';
                    const isDone = o.status === 'completed';
                    return (
                      <tr key={o.id}>
                        <td className="p-3.5 font-mono-num text-white">{o.orderCode || o.id}</td>
                        <td className="p-3.5 uppercase text-violet-300">{String(o.serviceType || '-')}</td>
                        <td className="p-3.5 text-slate-300">
                          {String(o.customerName || o.customerId || '-')} → {String(o.driverName || o.driverId || 'Mencari')}
                        </td>
                        <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(o.fareAmount)}</td>
                        <td className="p-3.5 uppercase text-slate-300">{String(o.paymentMethod || 'qris')}</td>
                        <td className="p-3.5">
                          <SemanticStatusText
                            status={isActive ? 'TERTAHAN' : isDone ? 'DIRILIS' : 'REFUND/BATAL'}
                            tone={isActive ? 'warning' : isDone ? 'success' : 'danger'}
                          />
                        </td>
                        <td className="p-3.5 text-slate-400">{formatTimestamp(o.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
