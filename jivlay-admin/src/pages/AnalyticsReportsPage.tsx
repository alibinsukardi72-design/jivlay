import React, { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import {
  BarChartPanel,
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  formatRupiah,
} from '../components/AdminUI';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

const REPORT_CATEGORIES = [
  { id: 'transactions', label: '1. Laporan Transaksi Harian', collection: 'payments' },
  { id: 'platform_wallet', label: '2. Laporan Dompet Platform', collection: 'platform_wallet_transactions' },
  { id: 'customer_wallet', label: '3. Laporan Dompet Customer', collection: 'customer_wallets' },
  { id: 'driver_wallet', label: '4. Laporan Dompet Driver', collection: 'driver_wallets' },
  { id: 'commissions', label: '5. Laporan Komisi & Biaya Layanan', collection: 'commissions' },
  { id: 'driver_rental', label: '6. Laporan Biaya Sewa Aplikasi Driver', collection: 'wallet_transactions' },
  { id: 'withdrawals', label: '7. Laporan Penarikan Dana Driver', collection: 'withdrawals' },
  { id: 'refunds', label: '8. Laporan Refund', collection: 'refunds' },
  { id: 'trips', label: '9. Laporan Kinerja Order & Perjalanan', collection: 'trips' },
  { id: 'video_mod', label: '10. Laporan Moderasi Video', collection: 'videos' },
  { id: 'incidents', label: '11. Laporan Keamanan & Insiden', collection: 'incident_cases' },
  { id: 'profit_loss', label: '12. Laporan Laba Rugi Platform', collection: 'platform_wallet_transactions' },
  { id: 'revenue', label: '13. Laporan Pendapatan (/revenue)', collection: 'revenue' },
  { id: 'expenses', label: '14. Laporan Beban Operasional (/expenses)', collection: 'expenses' },
  { id: 'top_ups', label: '15. Laporan Top Up Saldo (/top_ups)', collection: 'top_ups' },
  { id: 'payouts', label: '16. Laporan Payout Mitra (/payouts)', collection: 'payouts' },
  { id: 'financial_reports', label: '17. Arsip Financial Reports', collection: 'financial_reports' },
  { id: 'audit_logs', label: '18. Audit Log Keuangan & Sistem', collection: 'audit_logs' },
];

export const AnalyticsReportsPage: React.FC = () => {
  const { canAccessModule, isDemoMode, demoData } = useAdminAuth();
  const canReadWallet = canAccessModule('platform_wallet');

  const [selectedCat, setSelectedCat] = useState(REPORT_CATEGORIES[0].id);
  const [periodPreset, setPeriodPreset] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [rows, setRows] = useState<GenericFirestoreDoc[]>([]);
  const [summaryIncome, setSummaryIncome] = useState(0);
  const [summaryExpense, setSummaryExpense] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCategory = REPORT_CATEGORIES.find((c) => c.id === selectedCat) ?? REPORT_CATEGORIES[0];
  const walletRestricted =
    (activeCategory.id === 'platform_wallet' || activeCategory.id === 'profit_loss') && !canReadWallet;

  const applyPeriodPreset = (preset: 'all' | 'daily' | 'weekly' | 'monthly') => {
    setPeriodPreset(preset);
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const end = new Date();
    const start = new Date();
    if (preset === 'daily') start.setDate(end.getDate() - 1);
    else if (preset === 'weekly') start.setDate(end.getDate() - 7);
    else if (preset === 'monthly') start.setDate(end.getDate() - 30);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  };

  const loadReport = useCallback(async () => {
    if (walletRestricted) {
      setRows([]);
      return;
    }
    setLoading(true);
    if (isDemoMode) {
      const demoMap: Record<string, GenericFirestoreDoc[]> = {
        payments: demoData.payments,
        platform_wallet_transactions: demoData.platformWalletTxs,
        customer_wallets: demoData.customerWallets,
        driver_wallets: demoData.driverWallets,
        commissions: demoData.commissions,
        wallet_transactions: demoData.walletTxs,
        withdrawals: demoData.withdrawals,
        refunds: demoData.refunds,
        trips: demoData.trips,
        videos: demoData.videos,
        incident_cases: [...demoData.sosAlerts, ...demoData.emergencyCases, ...demoData.incidentCases],
        revenue: demoData.gplayEvents,
        payouts: demoData.creatorPayouts,
        audit_logs: demoData.adminLogs,
      };
      setRows(demoMap[activeCategory.collection] ?? []);
      const demoIn =
        demoData.payments.reduce((s, p) => s + Number(p.amount ?? 0), 0) +
        demoData.gplayEvents.reduce((s, g) => s + Number(g.amount ?? 0), 0) +
        demoData.videoGifts.reduce((s, v) => s + Number(v.grossAmountIdr ?? v.amount ?? 0), 0);
      const demoOut =
        demoData.withdrawals.reduce((s, w) => s + Number(w.amount ?? 0), 0) +
        demoData.refunds.reduce((s, r) => s + Number(r.amount ?? 0), 0) +
        demoData.creatorPayouts.reduce((s, p) => s + Number(p.amount ?? 0), 0);
      setSummaryIncome(demoIn);
      setSummaryExpense(demoOut);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [res, revRes, payRes, expRes, refRes, wdRes, poRes] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>(activeCategory.collection, {
        orderByField: 'createdAt',
        maxLimit: 250,
      }),
      fetchCollectionSafe<GenericFirestoreDoc>('revenue', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('payments', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('expenses', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('refunds', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('withdrawals', { maxLimit: 200 }),
      fetchCollectionSafe<GenericFirestoreDoc>('payouts', { maxLimit: 200 }),
    ]);
    const inTotal =
      revRes.items.reduce((s, r) => s + Number(r.amount ?? 0), 0) +
      payRes.items.reduce((s, p) => s + Number(p.amount ?? 0), 0);
    const outTotal =
      expRes.items.reduce((s, e) => s + Number(e.amount ?? 0), 0) +
      refRes.items.reduce((s, r) => s + Number(r.amount ?? 0), 0) +
      wdRes.items.reduce((s, w) => s + Number(w.amount ?? 0), 0) +
      poRes.items.reduce((s, p) => s + Number(p.amount ?? 0), 0);
    setSummaryIncome(inTotal);
    setSummaryExpense(outTotal);
    setErrorMsg(res.error || null);
    setRows(res.items);
    setLoading(false);
  }, [activeCategory.collection, demoData, isDemoMode, walletRestricted]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const filteredRows = rows.filter((r) => {
    if (!startDate && !endDate) return true;
    const raw = r.createdAt;
    let ms = 0;
    if (typeof raw === 'string') ms = Date.parse(raw);
    else if (raw && typeof raw === 'object' && 'seconds' in raw) ms = Number((raw as { seconds: number }).seconds) * 1000;
    if (!ms) return true;
    if (startDate && ms < Date.parse(startDate)) return false;
    if (endDate && ms > Date.parse(endDate) + 86400000) return false;
    return true;
  });

  const exportCsv = () => {
    const keys = Array.from(new Set(filteredRows.flatMap((r) => Object.keys(r))));
    const csv = [
      keys.join(','),
      ...filteredRows.map((r) => keys.map((k) => JSON.stringify(r[k] ?? '')).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jivlay-admin-${activeCategory.id}-${periodPreset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filteredRows, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jivlay-admin-${activeCategory.id}-${periodPreset}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartGroups = new Map<string, number>();
  for (const r of filteredRows) {
    const groupKey = String(r.status || r.type || r.serviceType || 'tercatat').toUpperCase();
    chartGroups.set(groupKey, (chartGroups.get(groupKey) ?? 0) + 1);
  }
  const netBalance = summaryIncome - summaryExpense;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">Laporan Keuangan &amp; Analytics (18 Kategori)</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Ringkasan harian, mingguan, bulanan, perbandingan pemasukan vs pengeluaran, dan ekspor CSV/JSON.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filteredRows.length === 0}
            onClick={exportCsv}
            className="min-h-[38px] px-3.5 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            disabled={filteredRows.length === 0}
            onClick={exportJson}
            className="min-h-[38px] px-3.5 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor JSON</span>
          </button>
        </div>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <div className="rounded-2xl crystal-panel p-4 space-y-1">
          <p className="text-xs text-slate-400">Total Pemasukan</p>
          <p className="font-mono-num text-lg font-bold text-emerald-300">{formatRupiah(summaryIncome)}</p>
          <p className="text-[11px] text-slate-500">Revenue + Payments{isDemoMode ? ' + Video' : ''}</p>
        </div>
        <div className="rounded-2xl crystal-panel p-4 space-y-1">
          <p className="text-xs text-slate-400">Total Pengeluaran</p>
          <p className="font-mono-num text-lg font-bold text-rose-300">{formatRupiah(summaryExpense)}</p>
          <p className="text-[11px] text-slate-500">Expenses + Refund + Tarik + Payout</p>
        </div>
        <div className="rounded-2xl crystal-panel p-4 space-y-1">
          <p className="text-xs text-slate-400">Saldo Bersih (Net)</p>
          <p className={`font-mono-num text-lg font-bold ${netBalance >= 0 ? 'text-white' : 'text-rose-300'}`}>
            {formatRupiah(netBalance)}
          </p>
          <p className="text-[11px] text-slate-500">Pemasukan − Pengeluaran</p>
        </div>
        <div className="rounded-2xl crystal-panel p-4 space-y-1">
          <p className="text-xs text-slate-400">Baris Terfilter</p>
          <p className="font-mono-num text-lg font-bold text-violet-300">{filteredRows.length}</p>
          <p className="text-[11px] text-slate-500">/{activeCategory.collection}</p>
        </div>
      </div>

      <div className="rounded-2xl crystal-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400 mr-1">Periode Laporan:</span>
          {[
            { id: 'daily' as const, label: 'Harian (24 Jam)' },
            { id: 'weekly' as const, label: 'Mingguan (7 Hari)' },
            { id: 'monthly' as const, label: 'Bulanan (30 Hari)' },
            { id: 'all' as const, label: 'Semua Waktu' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPeriodPreset(p.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                periodPreset === p.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-3">
          <select
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
            className="col-span-2 min-h-[42px] rounded-xl crystal-input px-3 text-xs"
          >
            {REPORT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id} className="bg-slate-900">{c.label}</option>
            ))}
          </select>
          <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPeriodPreset('all'); }} className="min-h-[42px] rounded-xl crystal-input px-3 text-xs" />
          <div className="flex gap-2">
            <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPeriodPreset('all'); }} className="flex-1 min-h-[42px] rounded-xl crystal-input px-3 text-xs" />
            <button type="button" onClick={() => void loadReport()} className="min-w-[42px] min-h-[42px] rounded-xl aurora-btn flex items-center justify-center text-white cursor-pointer">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {walletRestricted ? (
        <ErrorAlertStrip message="Kategori laporan Dompet Platform / Laba Rugi dibatasi RBAC khusus Super Admin atau Finance Admin." />
      ) : (
        <div className="grid grid-cols-12 gap-5 items-start">
          <div className="col-span-5 space-y-5">
            <BarChartPanel
              title="Pemasukan vs Pengeluaran"
              subtitle={`Arus kas platform (${periodPreset === 'daily' ? 'Harian' : periodPreset === 'weekly' ? 'Mingguan' : periodPreset === 'monthly' ? 'Bulanan' : 'Semua'})`}
              data={[
                { label: 'Pemasukan', value: Math.round(summaryIncome / 1000) },
                { label: 'Pengeluaran', value: Math.round(summaryExpense / 1000) },
                { label: 'Saldo Net', value: Math.max(0, Math.round(netBalance / 1000)) },
              ]}
            />
            <BarChartPanel
              title={`Distribusi ${activeCategory.label}${isDemoMode ? ' (DEMO)' : ''}`}
              subtitle={`Total ${filteredRows.length} baris dari /${activeCategory.collection}`}
              data={Array.from(chartGroups.entries()).map(([label, value]) => ({ label, value }))}
            />
          </div>

          <div className="col-span-7 min-w-0">
            {filteredRows.length === 0 ? (
              <EmptyCollectionState
                collectionName={activeCategory.collection}
                title="Belum Ada Baris Laporan Pada Rentang Ini"
                description="Data laporan akan terisi otomatis seiring berjalannya transaksi dan aktivitas operasional JIVLAY."
              />
            ) : (
              <div className="rounded-2xl crystal-panel overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="p-3.5">ID Dokumen</th>
                      <th className="p-3.5">Tipe / Status</th>
                      <th className="p-3.5">Nominal / Nilai</th>
                      <th className="p-3.5">Ringkasan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {filteredRows.slice(0, 50).map((r) => (
                      <tr key={r.id}>
                        <td className="p-3.5 font-mono-num text-white">{r.id}</td>
                        <td className="p-3.5 text-violet-300">{String(r.type || r.serviceType || r.status || '-')}</td>
                        <td className="p-3.5 font-mono-num text-white">
                          {r.amount !== undefined
                            ? formatRupiah(r.amount)
                            : r.balance !== undefined
                              ? formatRupiah(r.balance)
                              : r.fareAmount !== undefined
                                ? formatRupiah(r.fareAmount)
                                : '-'}
                        </td>
                        <td className="p-3.5 text-slate-300 truncate max-w-sm">
                          {String(r.description || r.reason || r.orderRef || r.caption || '-')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
