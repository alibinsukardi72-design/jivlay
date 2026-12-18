import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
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
import { fetchCollectionSafe, fetchDocSafe } from '../repositories/firestoreRepo';
import { AdminFunctions, generateIdempotencyKey } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import { PlatformWalletDoc, PlatformWalletTxDoc } from '../types/admin';

export const PlatformWalletPage: React.FC = () => {
  const { canAccessModule, showToast, isDemoMode, demoData, updateDemoData, adminProfile } = useAdminAuth();
  const allowed = canAccessModule('platform_wallet');

  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState<PlatformWalletDoc | null>(null);
  const [txs, setTxs] = useState<PlatformWalletTxDoc[]>([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadWallet = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setWallet(demoData.platformWallet);
      setTxs(demoData.platformWalletTxs);
      setErrorMsg(null);
      setLoading(false);
      return;
    }
    const [walletRes, txRes] = await Promise.all([
      fetchDocSafe<PlatformWalletDoc>('platform_wallets', 'main'),
      fetchCollectionSafe<PlatformWalletTxDoc>('platform_wallet_transactions', {
        orderByField: 'createdAt',
        maxLimit: 150,
      }),
    ]);
    setErrorMsg(walletRes.error || txRes.error || null);
    setWallet(walletRes.data);
    setTxs(txRes.items);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Dompet Platform JIVLAY"
        requiredRoles="Super Admin, Finance Admin (atau Moderator dengan izin khusus)"
      />
    );
  }

  const handleReconcile = async () => {
    setSubmitting(true);
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        platformWallet: {
          ...prev.platformWallet,
          lastDiscrepancy: 0,
          lastReconciledAt: new Date().toISOString(),
        },
        adminLogs: [
          {
            id: `log-demo-${Date.now()}`,
            action: 'reconcile_ledgers_DEMO',
            actorUid: adminProfile?.uid || 'demo-admin',
            actorRole: adminProfile?.role || 'finance_admin',
            targetCollection: 'platform_wallets',
            targetId: 'main',
            createdAt: new Date().toISOString(),
          },
          ...prev.adminLogs,
        ],
      }));
      showToast('Rekonsiliasi DEMO selesai: selisih Rp 0, 0 duplikat.');
      setSubmitting(false);
      return;
    }

    try {
      const res = await AdminFunctions.reconcileFinancialLedgers();
      showToast(
        `Rekonsiliasi selesai: selisih ${formatRupiah(res.discrepancy)}, duplikat terdeteksi ${res.duplicateSuspectedCount}.`
      );
      await loadWallet();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rekonsiliasi gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(expenseAmount);
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Nominal pengeluaran harus lebih besar dari 0.');
      return;
    }
    setSubmitting(true);
    if (isDemoMode) {
      const nowIso = new Date().toISOString();
      updateDemoData((prev) => ({
        ...prev,
        platformWallet: {
          ...prev.platformWallet,
          balance: Math.max(0, Number(prev.platformWallet.balance ?? 0) - num),
          availableBalance: Math.max(0, Number(prev.platformWallet.availableBalance ?? 0) - num),
          totalOutflow: Number(prev.platformWallet.totalOutflow ?? 0) + num,
          operationalExpenses: Number(prev.platformWallet.operationalExpenses ?? 0) + num,
        },
        platformWalletTxs: [
          {
            id: `ptx-demo-${Date.now()}`,
            txId: `DEMO-EXP-${Date.now().toString().slice(-4)}`,
            source: 'platform_wallets/main',
            destination: expenseDesc.trim(),
            type: 'operational_expense',
            amount: num,
            orderRef: 'EXP-DEMO',
            status: 'posted_demo',
            createdAt: nowIso,
          },
          ...prev.platformWalletTxs,
        ],
      }));
      setExpenseAmount('');
      setExpenseDesc('');
      showToast('Pengeluaran operasional DEMO dicatat.');
      setSubmitting(false);
      return;
    }

    try {
      await AdminFunctions.recordPlatformExpense({
        amount: num,
        description: expenseDesc.trim(),
        idempotencyKey: generateIdempotencyKey('exp'),
      });
      setExpenseAmount('');
      setExpenseDesc('');
      showToast('Pengeluaran operasional dicatat secara atomik.');
      await loadWallet();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencatat pengeluaran.');
    } finally {
      setSubmitting(false);
    }
  };

  const profitLoss =
    Number(wallet?.tripCommissionRevenue ?? 0) +
    Number(wallet?.serviceFeeRevenue ?? 0) +
    Number(wallet?.driverRentalRevenue ?? 0) -
    Number(wallet?.operationalExpenses ?? 0) -
    Number(wallet?.totalRefunds ?? 0);

  const filteredTxs = typeFilter === 'all' ? txs : txs.filter((t) => t.type === typeFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Dompet Platform JIVLAY (Ledger Atomik)
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Seluruh mutasi saldo diproses eksklusif melalui Cloud Functions Transaction (anti saldo ganda &amp; anti selisih).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleReconcile()}
            disabled={submitting}
            className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Rekonsiliasi Otomatis</span>
          </button>
          <button
            type="button"
            onClick={() => void loadWallet()}
            className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Total Saldo Platform" value={formatRupiah(wallet?.balance)} tone="success" />
        <MetricCard label="Saldo Tersedia" value={formatRupiah(wallet?.availableBalance)} />
        <MetricCard label="Saldo Tertahan" value={formatRupiah(wallet?.heldBalance)} tone="warning" />
        <MetricCard label="Total Dana Masuk" value={formatRupiah(wallet?.totalInflow)} />
        <MetricCard label="Total Dana Keluar" value={formatRupiah(wallet?.totalOutflow)} />
        <MetricCard label="Pendapatan Komisi Order" value={formatRupiah(wallet?.tripCommissionRevenue)} tone="success" />
        <MetricCard label="Pendapatan Biaya Layanan" value={formatRupiah(wallet?.serviceFeeRevenue)} />
        <MetricCard label="Pendapatan Sewa App Driver" value={formatRupiah(wallet?.driverRentalRevenue)} />
        <MetricCard label="Pengeluaran Operasional" value={formatRupiah(wallet?.operationalExpenses)} tone="warning" />
        <MetricCard label="Total Refund" value={formatRupiah(wallet?.totalRefunds)} />
        <MetricCard label="Laba / Rugi Bersih" value={formatRupiah(profitLoss)} tone={profitLoss >= 0 ? 'success' : 'danger'} />
        <MetricCard label="Selisih Rekonsiliasi Terakhir" value={formatRupiah(wallet?.lastDiscrepancy)} tone={Number(wallet?.lastDiscrepancy ?? 0) !== 0 ? 'danger' : 'success'} />
      </div>

      <form onSubmit={handleRecordExpense} className="rounded-2xl crystal-panel p-5 space-y-4">
        <h2 className="font-display text-sm font-semibold text-white">Catat Pengeluaran Operasional Resmi</h2>
        <div className="grid grid-cols-3 gap-3">
          <input
            type="number"
            min={1}
            required
            value={expenseAmount}
            onChange={(e) => setExpenseAmount(e.target.value)}
            placeholder="Nominal (IDR)"
            className="min-h-[44px] rounded-xl crystal-input px-3.5 text-sm font-mono-num"
          />
          <input
            type="text"
            required
            value={expenseDesc}
            onChange={(e) => setExpenseDesc(e.target.value)}
            placeholder="Keterangan pengeluaran (misal: Server / Pajak)"
            className="min-h-[44px] rounded-xl crystal-input px-3.5 text-sm col-span-2"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[42px] px-5 rounded-xl aurora-btn text-xs font-semibold text-white"
        >
          Simpan Pengeluaran ke Ledger
        </button>
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">Riwayat Ledger Platform</h2>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="min-h-[38px] rounded-xl crystal-input px-3 text-xs"
          >
            <option value="all" className="bg-slate-900">Semua Jenis Transaksi</option>
            <option value="trip_commission" className="bg-slate-900">Komisi Order</option>
            <option value="service_fee" className="bg-slate-900">Biaya Layanan</option>
            <option value="driver_rental" className="bg-slate-900">Sewa Aplikasi Driver</option>
            <option value="customer_refund" className="bg-slate-900">Refund Customer</option>
            <option value="operational_expense" className="bg-slate-900">Pengeluaran Operasional</option>
          </select>
        </div>

        {filteredTxs.length === 0 ? (
          <EmptyCollectionState
            collectionName="platform_wallet_transactions"
            title="Belum Ada Transaksi Dompet Platform"
            description="Setiap settlement perjalanan, biaya layanan, biaya sewa aplikasi driver, refund, dan pengeluaran operasional akan terekam permanen di ledger ini."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">ID Transaksi</th>
                  <th className="p-3.5">Sumber → Tujuan</th>
                  <th className="p-3.5">Jenis</th>
                  <th className="p-3.5">Nominal</th>
                  <th className="p-3.5">Ref Order</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredTxs.map((tx) => (
                  <tr key={tx.id}>
                    <td className="p-3.5 font-mono-num text-white">{tx.txId || tx.id}</td>
                    <td className="p-3.5 text-slate-300">{tx.source || '-'} → {tx.destination || '-'}</td>
                    <td className="p-3.5 text-violet-300">{tx.type || '-'}</td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(tx.amount)}</td>
                    <td className="p-3.5 font-mono-num text-slate-400">{tx.orderRef || '-'}</td>
                    <td className="p-3.5">
                      <SemanticStatusText status={String(tx.status || 'posted').toUpperCase()} tone="success" />
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(tx.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
