import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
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
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

type TxTab = 'payments' | 'wallet_tx' | 'top_ups' | 'withdrawals' | 'payouts' | 'refunds';

export const TransactionsPaymentsPage: React.FC = () => {
  const { canAccessModule, isDemoMode, demoData } = useAdminAuth();
  const allowed = canAccessModule('transactions_payments');

  const [tab, setTab] = useState<TxTab>('payments');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<{
    payments: GenericFirestoreDoc[];
    walletTx: GenericFirestoreDoc[];
    topUps: GenericFirestoreDoc[];
    withdrawals: GenericFirestoreDoc[];
    payouts: GenericFirestoreDoc[];
    refunds: GenericFirestoreDoc[];
    tripsCount: number;
  }>({
    payments: [],
    walletTx: [],
    topUps: [],
    withdrawals: [],
    payouts: [],
    refunds: [],
    tripsCount: 0,
  });

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setData({
        payments: demoData.payments,
        walletTx: demoData.walletTxs,
        topUps: [],
        withdrawals: demoData.withdrawals,
        payouts: [],
        refunds: demoData.refunds,
        tripsCount: demoData.trips.length,
      });
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [payRes, wtxRes, top1Res, top2Res, wdrRes, payOutRes, refRes, tripsRes] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('payments', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('wallet_transactions', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('top_ups', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('topups', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('withdrawals', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('payouts', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('refunds', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('trips', { maxLimit: 80 }),
    ]);

    setData({
      payments: payRes.items,
      walletTx: wtxRes.items,
      topUps: [...top1Res.items, ...top2Res.items],
      withdrawals: wdrRes.items,
      payouts: payOutRes.items,
      refunds: refRes.items,
      tripsCount: tripsRes.items.length,
    });
    setErrorMsg(payRes.error || wtxRes.error || wdrRes.error || null);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Transactions & Payments"
        requiredRoles="Super Admin, Finance Admin"
      />
    );
  }

  const tabs: { id: TxTab; label: string; col: string; rows: GenericFirestoreDoc[] }[] = [
    { id: 'payments', label: `Payments (${data.payments.length})`, col: 'payments', rows: data.payments },
    { id: 'wallet_tx', label: `Wallet Tx (${data.walletTx.length})`, col: 'wallet_transactions', rows: data.walletTx },
    { id: 'top_ups', label: `Top Up (${data.topUps.length})`, col: 'top_ups / topups', rows: data.topUps },
    { id: 'withdrawals', label: `Withdrawals (${data.withdrawals.length})`, col: 'withdrawals', rows: data.withdrawals },
    { id: 'payouts', label: `Payouts (${data.payouts.length})`, col: 'payouts', rows: data.payouts },
    { id: 'refunds', label: `Refunds (${data.refunds.length})`, col: 'refunds', rows: data.refunds },
  ];

  const activeTabInfo = tabs.find((t) => t.id === tab) ?? tabs[0];
  const sumAmount = (items: GenericFirestoreDoc[]) =>
    items.reduce((acc, r) => acc + Number(r.amount ?? r.fareAmount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Transactions &amp; Payments Ledger
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Seluruh transaksi keuangan internal GFly (pembayaran, top up, penarikan, payout, refund) terisolasi dari koleksi aplikasi Customer/Driver dan terhubung read-only ke referensi order.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Volume Payments" value={formatRupiah(sumAmount(data.payments))} sublabel={`${data.payments.length} transaksi · Ref ${data.tripsCount} trip`} tone="success" />
        <MetricCard label="Total Top Up" value={formatRupiah(sumAmount(data.topUps))} sublabel="/top_ups + /topups" />
        <MetricCard label="Penarikan & Payout" value={formatRupiah(sumAmount(data.withdrawals) + sumAmount(data.payouts))} sublabel={`${data.withdrawals.length} withdraw · ${data.payouts.length} payout`} />
        <MetricCard label="Total Refund" value={formatRupiah(sumAmount(data.refunds))} sublabel={`${data.refunds.length} catatan refund`} tone={data.refunds.length > 0 ? 'warning' : 'neutral'} />
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTabInfo.rows.length === 0 ? (
        <EmptyCollectionState
          collectionName={activeTabInfo.col}
          title={`Belum Ada Catatan ${activeTabInfo.label}`}
          description="Seluruh pencatatan transaksi keuangan diproses melalui buku besar internal Dashboard Admin GFly dan tetap terpisah dari koleksi publik aplikasi JIVLAY."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">ID Dokumen</th>
                <th className="p-3.5">Referensi / Akun</th>
                <th className="p-3.5">Tipe / Metode</th>
                <th className="p-3.5">Nominal</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Waktu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {activeTabInfo.rows.map((r) => {
                const st = String(r.status || 'recorded').toUpperCase();
                const tone =
                  st.includes('FAIL') || st.includes('REJECT') || st.includes('SUSP')
                    ? 'danger'
                    : st.includes('PEND')
                      ? 'warning'
                      : 'success';
                return (
                  <tr key={r.id}>
                    <td className="p-3.5 font-mono-num text-white">{r.id}</td>
                    <td className="p-3.5 text-slate-300 font-mono-num">
                      {String(r.orderRef || r.ownerId || r.driverId || r.customerId || '-')}
                    </td>
                    <td className="p-3.5 uppercase text-violet-300">
                      {String(r.txType || r.method || r.type || activeTabInfo.id)}
                    </td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">
                      {formatRupiah(r.amount ?? r.fareAmount ?? 0)}
                    </td>
                    <td className="p-3.5">
                      <SemanticStatusText status={st} tone={tone} />
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(r.createdAt || r.updatedAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
