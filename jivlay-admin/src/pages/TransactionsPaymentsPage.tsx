import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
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
  GenericFirestoreDoc,
  PAYMENT_METHOD_FILTERS,
  formatServiceLabel,
  normalizePaymentMethod,
  toTimestampMs,
} from '../types/admin';

type TxTab = 'payments' | 'wallet_tx' | 'top_ups' | 'withdrawals' | 'payouts' | 'refunds';

export const TransactionsPaymentsPage: React.FC = () => {
  const { canAccessModule } = useAdminAuth();
  const allowed = canAccessModule('transactions_payments');

  const [tab, setTab] = useState<TxTab>('payments');
  const [methodFilter, setMethodFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payments, setPayments] = useState<GenericFirestoreDoc[]>([]);
  const [walletTx, setWalletTx] = useState<GenericFirestoreDoc[]>([]);
  const [topUps1, setTopUps1] = useState<GenericFirestoreDoc[]>([]);
  const [topUps2, setTopUps2] = useState<GenericFirestoreDoc[]>([]);
  const [withdrawals, setWithdrawals] = useState<GenericFirestoreDoc[]>([]);
  const [payouts, setPayouts] = useState<GenericFirestoreDoc[]>([]);
  const [refunds, setRefunds] = useState<GenericFirestoreDoc[]>([]);
  const [tripsCount, setTripsCount] = useState(0);

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const [payRes, wtxRes, top1Res, top2Res, wdrRes, payOutRes, refRes, tripsRes] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('payments', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('wallet_transactions', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('top_ups', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('topups', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('withdrawals', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('payouts', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('refunds', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('trips', { maxLimit: 200 }),
    ]);

    setPayments(payRes.items);
    setWalletTx(wtxRes.items);
    setTopUps1(top1Res.items);
    setTopUps2(top2Res.items);
    setWithdrawals(wdrRes.items);
    setPayouts(payOutRes.items);
    setRefunds(refRes.items);
    setTripsCount(tripsRes.items.length);
    setErrorMsg(payRes.error || wtxRes.error || wdrRes.error || null);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    setLoading(true);
    const unsubs = [
      subscribeCollectionSafe<GenericFirestoreDoc>(
        'payments',
        200,
        (items) => {
          setPayments(items);
          setErrorMsg(null);
          setLoading(false);
        },
        (msg) => {
          setErrorMsg(msg);
          setLoading(false);
        }
      ),
      subscribeCollectionSafe<GenericFirestoreDoc>('wallet_transactions', 120, setWalletTx),
      subscribeCollectionSafe<GenericFirestoreDoc>('top_ups', 100, setTopUps1),
      subscribeCollectionSafe<GenericFirestoreDoc>('topups', 100, setTopUps2),
      subscribeCollectionSafe<GenericFirestoreDoc>('withdrawals', 100, setWithdrawals),
      subscribeCollectionSafe<GenericFirestoreDoc>('payouts', 100, setPayouts),
      subscribeCollectionSafe<GenericFirestoreDoc>('refunds', 100, setRefunds),
      subscribeCollectionSafe<GenericFirestoreDoc>('trips', 200, (items) => setTripsCount(items.length)),
    ];
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [allowed]);

  const topUps = useMemo(() => {
    const map = new Map<string, GenericFirestoreDoc>();
    for (const r of [...topUps1, ...topUps2]) map.set(r.id, r);
    return Array.from(map.values());
  }, [topUps1, topUps2]);

  const sortDesc = useCallback(
    (rows: GenericFirestoreDoc[]) =>
      [...rows].sort(
        (a, b) => toTimestampMs(b.updatedAt || b.createdAt) - toTimestampMs(a.updatedAt || a.createdAt)
      ),
    []
  );

  const methodBreakdown = useMemo(() => {
    const counts = new Map<string, { count: number; total: number }>();
    for (const m of ['Tunai', 'QRIS', 'Transfer Bank', 'E-Wallet', 'Saldo JIVPay']) {
      counts.set(m, { count: 0, total: 0 });
    }
    for (const p of payments) {
      const m = normalizePaymentMethod(p.method ?? p.paymentMethod);
      const prev = counts.get(m) ?? { count: 0, total: 0 };
      counts.set(m, {
        count: prev.count + 1,
        total: prev.total + Number(p.amount ?? p.fareAmount ?? 0),
      });
    }
    return counts;
  }, [payments]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Transactions & Payments"
        requiredRoles="Super Admin, Finance Admin"
      />
    );
  }

  const filteredPayments = sortDesc(
    methodFilter === 'all'
      ? payments
      : payments.filter((p) => normalizePaymentMethod(p.method ?? p.paymentMethod) === methodFilter)
  );

  const tabs: { id: TxTab; label: string; col: string; rows: GenericFirestoreDoc[] }[] = [
    { id: 'payments', label: `Payments (${payments.length})`, col: 'payments', rows: filteredPayments },
    { id: 'wallet_tx', label: `Wallet Tx (${walletTx.length})`, col: 'wallet_transactions', rows: sortDesc(walletTx) },
    { id: 'top_ups', label: `Top Up (${topUps.length})`, col: 'top_ups / topups', rows: sortDesc(topUps) },
    { id: 'withdrawals', label: `Withdrawals (${withdrawals.length})`, col: 'withdrawals', rows: sortDesc(withdrawals) },
    { id: 'payouts', label: `Payouts (${payouts.length})`, col: 'payouts', rows: sortDesc(payouts) },
    { id: 'refunds', label: `Refunds (${refunds.length})`, col: 'refunds', rows: sortDesc(refunds) },
  ];

  const activeTabInfo = tabs.find((t) => t.id === tab) ?? tabs[0];
  const sumAmount = (items: GenericFirestoreDoc[]) =>
    items.reduce((acc, r) => acc + Number(r.amount ?? r.fareAmount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
              Transactions &amp; Payments Ledger
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Live
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Seluruh pembayaran Tunai, QRIS, Transfer Bank, E-Wallet, dan Saldo JIVPay dari semua layanan dan armada tercatat otomatis secara langsung.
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

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Volume Payments" value={formatRupiah(sumAmount(payments))} sublabel={`${payments.length} transaksi · Ref ${tripsCount} trip`} tone="success" />
        <MetricCard label="Total Top Up" value={formatRupiah(sumAmount(topUps))} sublabel="/top_ups + /topups" />
        <MetricCard label="Penarikan & Payout" value={formatRupiah(sumAmount(withdrawals) + sumAmount(payouts))} sublabel={`${withdrawals.length} withdraw · ${payouts.length} payout`} />
        <MetricCard label="Total Refund" value={formatRupiah(sumAmount(refunds))} sublabel={`${refunds.length} catatan refund`} tone={refunds.length > 0 ? 'warning' : 'neutral'} />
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

      {tab === 'payments' && (
        <div className="flex flex-wrap gap-2">
          {PAYMENT_METHOD_FILTERS.map((m) => {
            const stat = m.id === 'all' ? { count: payments.length } : methodBreakdown.get(m.id) ?? { count: 0 };
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethodFilter(m.id)}
                className={`min-h-[34px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer border transition ${
                  methodFilter === m.id
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'crystal-subtle border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {m.label} ({stat.count})
              </button>
            );
          })}
        </div>
      )}

      {activeTabInfo.rows.length === 0 ? (
        <EmptyCollectionState
          collectionName={activeTabInfo.col}
          title={`Belum Ada Catatan ${activeTabInfo.label}`}
          description="Setiap pembayaran order (Tunai, QRIS, Transfer Bank, E-Wallet, Saldo JIVPay) langsung tampil otomatis di tabel ini."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">ID / Order Ref</th>
                <th className="p-3.5">Layanan / Kendaraan</th>
                <th className="p-3.5">Customer / Driver</th>
                <th className="p-3.5">Metode</th>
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
                const methodLabel = normalizePaymentMethod(r.method ?? r.paymentMethod ?? r.txType ?? r.type);
                const subProvider = typeof r.subProvider === 'string' && r.subProvider ? ` · ${r.subProvider}` : '';
                return (
                  <tr key={r.id}>
                    <td className="p-3.5 font-mono-num text-white">
                      {String(r.orderRef || r.tripId || r.id)}
                    </td>
                    <td className="p-3.5 text-violet-300 font-medium">
                      {r.serviceType || r.vehicleLabel
                        ? formatServiceLabel(r.serviceType, r.vehicleLabel)
                        : activeTabInfo.id}
                    </td>
                    <td className="p-3.5 text-slate-300">
                      <p className="text-white">{String(r.customerName || r.ownerId || r.customerId || '-')}</p>
                      {(r.driverName || r.driverId) ? (
                        <p className="text-[10px] text-slate-400">Driver: {String(r.driverName || r.driverId)}</p>
                      ) : null}
                    </td>
                    <td className="p-3.5 text-sky-200 font-medium">
                      {methodLabel}{subProvider}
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

