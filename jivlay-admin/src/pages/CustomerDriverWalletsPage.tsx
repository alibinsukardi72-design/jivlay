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
import { AdminFunctions, generateIdempotencyKey } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  CustomerWalletDoc,
  DriverWalletDoc,
  GenericFirestoreDoc,
  WalletTxDoc,
} from '../types/admin';

export const CustomerDriverWalletsPage: React.FC = () => {
  const { canAccessModule, showToast, isDemoMode, demoData, updateDemoData } = useAdminAuth();
  const allowed = canAccessModule('user_driver_wallets');

  const [tab, setTab] = useState<'customer' | 'driver'>('customer');
  const [loading, setLoading] = useState(true);
  const [customerWallets, setCustomerWallets] = useState<CustomerWalletDoc[]>([]);
  const [driverWallets, setDriverWallets] = useState<DriverWalletDoc[]>([]);
  const [withdrawals, setWithdrawals] = useState<GenericFirestoreDoc[]>([]);
  const [walletTxs, setWalletTxs] = useState<WalletTxDoc[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [customerId, setCustomerId] = useState('usr-demo-01');
  const [topupAmount, setTopupAmount] = useState('50000');
  const [refundOrderRef, setRefundOrderRef] = useState('JVL-DEMO-103');
  const [refundReason, setRefundReason] = useState('');
  const [rentalDriverId, setRentalDriverId] = useState('drv-demo-01');
  const [rentalAmount, setRentalAmount] = useState('15000');

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setCustomerWallets(demoData.customerWallets);
      setDriverWallets(demoData.driverWallets);
      setWithdrawals(demoData.withdrawals);
      setWalletTxs(demoData.walletTxs);
      setErrorMsg(null);
      setLoading(false);
      return;
    }
    const [cwRes, dwRes, wdRes, wtxRes] = await Promise.all([
      fetchCollectionSafe<CustomerWalletDoc>('customer_wallets', { maxLimit: 150 }),
      fetchCollectionSafe<DriverWalletDoc>('driver_wallets', { maxLimit: 150 }),
      fetchCollectionSafe<GenericFirestoreDoc>('withdrawals', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<WalletTxDoc>('wallet_transactions', { orderByField: 'createdAt', maxLimit: 150 }),
    ]);
    setErrorMsg(cwRes.error || dwRes.error || wdRes.error || wtxRes.error || null);
    setCustomerWallets(cwRes.items);
    setDriverWallets(dwRes.items);
    setWithdrawals(wdRes.items);
    setWalletTxs(wtxRes.items);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Dompet Customer & Driver"
        requiredRoles="Super Admin, Finance Admin"
      />
    );
  }

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(topupAmount);
    if (isDemoMode) {
      const targetId = customerId.trim() || 'usr-demo-01';
      updateDemoData((prev) => {
        const exists = prev.customerWallets.some((w) => w.id === targetId || w.customerId === targetId);
        const nextCustomerWallets = exists
          ? prev.customerWallets.map((w) =>
              w.id === targetId || w.customerId === targetId
                ? { ...w, balance: Number(w.balance ?? 0) + num, totalTopUp: Number(w.totalTopUp ?? 0) + num }
                : w
            )
          : [
              { id: targetId, customerId: targetId, balance: num, totalTopUp: num, totalSpent: 0, totalRefunded: 0 },
              ...prev.customerWallets,
            ];
        return {
          ...prev,
          customerWallets: nextCustomerWallets,
          walletTxs: [
            {
              id: `wtx-demo-${Date.now()}`,
              walletType: 'customer',
              ownerId: targetId,
              txType: 'topup_demo',
              amount: num,
              status: 'posted_demo',
              createdAt: new Date().toISOString(),
            },
            ...prev.walletTxs,
          ],
        };
      });
      showToast(`Top-up DEMO ${formatRupiah(num)} ke ${customerId} berhasil.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await AdminFunctions.processCustomerTopUp({
        customerId: customerId.trim(),
        amount: num,
        channel: 'admin_verified_bank',
        idempotencyKey: generateIdempotencyKey('topup'),
      });
      showToast(res.suspiciousFlagged ? 'Top-up selesai & ditandai pengawasan nominal tinggi.' : 'Top-up customer berhasil diproses.');
      setTopupAmount('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Top-up gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(topupAmount);
    if (isDemoMode) {
      const targetId = customerId.trim() || 'usr-demo-01';
      updateDemoData((prev) => ({
        ...prev,
        customerWallets: prev.customerWallets.map((w) =>
          w.id === targetId || w.customerId === targetId
            ? { ...w, balance: Number(w.balance ?? 0) + num, totalRefunded: Number(w.totalRefunded ?? 0) + num }
            : w
        ),
        platformWallet: {
          ...prev.platformWallet,
          balance: Math.max(0, Number(prev.platformWallet.balance ?? 0) - num),
          totalRefunds: Number(prev.platformWallet.totalRefunds ?? 0) + num,
        },
        walletTxs: [
          {
            id: `wtx-demo-${Date.now()}`,
            walletType: 'customer',
            ownerId: targetId,
            txType: 'refund_demo',
            amount: num,
            orderRef: refundOrderRef.trim(),
            status: 'posted_demo',
            createdAt: new Date().toISOString(),
          },
          ...prev.walletTxs,
        ],
      }));
      showToast(`Refund DEMO ${formatRupiah(num)} dikirim ke ${targetId}.`);
      setRefundReason('');
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.processCustomerRefund({
        customerId: customerId.trim(),
        orderRef: refundOrderRef.trim(),
        amount: num,
        reason: refundReason.trim(),
        idempotencyKey: generateIdempotencyKey('refund'),
      });
      showToast('Refund ke dompet customer diproses secara atomik.');
      setRefundOrderRef('');
      setRefundReason('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Refund gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRentalCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(rentalAmount);
    if (isDemoMode) {
      const targetDriver = rentalDriverId.trim() || 'drv-demo-01';
      updateDemoData((prev) => ({
        ...prev,
        driverWallets: prev.driverWallets.map((d) =>
          d.id === targetDriver || d.driverId === targetDriver
            ? {
                ...d,
                availableBalance: Math.max(0, Number(d.availableBalance ?? 0) - num),
                totalRentalFees: Number(d.totalRentalFees ?? 0) + num,
              }
            : d
        ),
        platformWallet: {
          ...prev.platformWallet,
          balance: Number(prev.platformWallet.balance ?? 0) + num,
          driverRentalRevenue: Number(prev.platformWallet.driverRentalRevenue ?? 0) + num,
        },
        walletTxs: [
          {
            id: `wtx-demo-${Date.now()}`,
            walletType: 'driver',
            ownerId: targetDriver,
            txType: 'app_rental_fee_demo',
            amount: num,
            status: 'posted_demo',
            createdAt: new Date().toISOString(),
          },
          ...prev.walletTxs,
        ],
      }));
      showToast(`Biaya sewa aplikasi DEMO ${formatRupiah(num)} dipotong dari ${targetDriver}.`);
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.processDriverAppRentalCharge({
        driverId: rentalDriverId.trim(),
        amount: num,
        idempotencyKey: generateIdempotencyKey('rent'),
      });
      showToast('Biaya sewa aplikasi driver berhasil dipotong dan masuk ke Dompet Platform.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pemotongan biaya sewa gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawal = async (withdrawalId: string, decision: 'paid' | 'reject') => {
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        withdrawals: prev.withdrawals.map((w) =>
          w.id === withdrawalId ? { ...w, status: decision === 'paid' ? 'paid' : 'rejected' } : w
        ),
      }));
      showToast(`Penarikan dana DEMO ${withdrawalId} ditandai ${decision}.`);
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.processDriverWithdrawal({
        withdrawalId,
        decision,
        note: decision === 'paid' ? 'Transfer bank terverifikasi Finance Admin' : 'Ditolak oleh Finance Admin',
      });
      showToast(`Penarikan dana driver ditandai ${decision}.`);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses withdrawal.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalCustBalance = customerWallets.reduce((s, c) => s + Number(c.balance ?? 0), 0);
  const totalDriverAvail = driverWallets.reduce((s, d) => s + Number(d.availableBalance ?? 0), 0);
  const pendingWithdrawCount = withdrawals.filter((w) => w.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Dompet Customer &amp; Dompet Driver
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pemisahan ketat saldo customer dan penghasilan mitra driver melalui Cloud Functions atomik.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-3 gap-4">
        <MetricCard label="Total Saldo Customer" value={formatRupiah(totalCustBalance)} sublabel={`${customerWallets.length} dompet aktif`} />
        <MetricCard label="Total Saldo Tersedia Driver" value={formatRupiah(totalDriverAvail)} sublabel={`${driverWallets.length} dompet driver`} tone="success" />
        <MetricCard label="Antrean Penarikan Dana" value={pendingWithdrawCount} sublabel="/withdrawals (pending)" tone={pendingWithdrawCount > 0 ? 'warning' : 'neutral'} />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('customer')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold ${tab === 'customer' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'}`}
        >
          Dompet Customer
        </button>
        <button
          type="button"
          onClick={() => setTab('driver')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold ${tab === 'driver' ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'}`}
        >
          Dompet Driver &amp; Penarikan
        </button>
      </div>

      {tab === 'customer' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-5">
            <form onSubmit={handleTopUp} className="rounded-2xl crystal-panel p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-white">Proses Top-Up Saldo Customer</h2>
              <input
                type="text"
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                placeholder="UID Customer"
                className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-sm"
              />
              <input
                type="number"
                required
                min={1000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="Nominal Top-Up (Rp)"
                className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-sm font-mono-num"
              />
              <button type="submit" disabled={submitting} className="w-full min-h-[42px] rounded-xl aurora-btn text-xs font-semibold text-white">
                Proses Top-Up Atomik
              </button>
            </form>

            <form onSubmit={handleRefund} className="rounded-2xl crystal-panel p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-white">Proses Refund Pembatalan Order</h2>
              <input
                type="text"
                required
                value={refundOrderRef}
                onChange={(e) => setRefundOrderRef(e.target.value)}
                placeholder="ID / Kode Order"
                className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-sm"
              />
              <input
                type="text"
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Alasan Refund Resmi"
                className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-sm"
              />
              <button type="submit" disabled={submitting} className="w-full min-h-[42px] rounded-xl crystal-subtle hover:bg-white/10 text-xs font-semibold text-amber-200">
                Kirim Refund dari Dompet Platform
              </button>
            </form>
          </div>

          {customerWallets.length === 0 ? (
            <EmptyCollectionState
              collectionName="customer_wallets"
              title="Belum Ada Dokumen Dompet Customer"
              description="Dokumen dompet customer akan terbentuk otomatis saat top-up atau pembayaran digital dilakukan."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">UID Customer</th>
                    <th className="p-3.5">Saldo Aktif</th>
                    <th className="p-3.5">Total Top-Up</th>
                    <th className="p-3.5">Total Pengeluaran</th>
                    <th className="p-3.5">Total Refund</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {customerWallets.map((cw) => (
                    <tr key={cw.id}>
                      <td className="p-3.5 font-mono-num text-white">{cw.customerId || cw.id}</td>
                      <td className="p-3.5 font-mono-num font-semibold text-emerald-300">{formatRupiah(cw.balance)}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{formatRupiah(cw.totalTopUp)}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{formatRupiah(cw.totalSpent)}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{formatRupiah(cw.totalRefunded)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleRentalCharge} className="rounded-2xl crystal-panel p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Potong Biaya Sewa Aplikasi Harian Driver</h2>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={rentalDriverId}
                onChange={(e) => setRentalDriverId(e.target.value)}
                placeholder="UID Driver"
                className="min-h-[42px] rounded-xl crystal-input px-3.5 text-sm"
              />
              <input
                type="number"
                required
                min={1000}
                value={rentalAmount}
                onChange={(e) => setRentalAmount(e.target.value)}
                placeholder="Nominal Sewa (Rp)"
                className="min-h-[42px] rounded-xl crystal-input px-3.5 text-sm font-mono-num"
              />
              <button type="submit" disabled={submitting} className="min-h-[42px] rounded-xl aurora-btn text-xs font-semibold text-white">
                Potong Biaya Sewa
              </button>
            </div>
          </form>

          {withdrawals.length > 0 && (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold text-white">
                Permintaan Penarikan Dana Driver (/withdrawals)
              </div>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">ID</th>
                    <th className="p-3.5">Driver</th>
                    <th className="p-3.5">Nominal</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Aksi Finance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {withdrawals.map((wd) => (
                    <tr key={wd.id}>
                      <td className="p-3.5 font-mono-num text-white">{wd.id}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{String(wd.driverId || '-')}</td>
                      <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(wd.amount)}</td>
                      <td className="p-3.5">
                        <SemanticStatusText status={String(wd.status || 'pending').toUpperCase()} tone={wd.status === 'paid' ? 'success' : wd.status === 'rejected' ? 'danger' : 'warning'} />
                      </td>
                      <td className="p-3.5 text-right space-x-2">
                        {wd.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleWithdrawal(wd.id, 'paid')}
                              className="min-h-[32px] px-3 rounded-lg bg-emerald-600 text-white font-semibold"
                            >
                              Bayar
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleWithdrawal(wd.id, 'reject')}
                              className="min-h-[32px] px-3 rounded-lg bg-rose-600/80 text-white font-semibold"
                            >
                              Tolak
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {driverWallets.length === 0 ? (
            <EmptyCollectionState
              collectionName="driver_wallets"
              title="Belum Ada Dompet Driver"
              description="Penghasilan order, komisi, saldo tertahan, biaya sewa app, dan penarikan driver tampil di tabel ini."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">UID Driver</th>
                    <th className="p-3.5">Saldo Tersedia</th>
                    <th className="p-3.5">Tertahan</th>
                    <th className="p-3.5">Total Penghasilan</th>
                    <th className="p-3.5">Total Komisi</th>
                    <th className="p-3.5">Total Ditarik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {driverWallets.map((dw) => (
                    <tr key={dw.id}>
                      <td className="p-3.5 font-mono-num text-white">{dw.driverId || dw.id}</td>
                      <td className="p-3.5 font-mono-num font-semibold text-emerald-300">{formatRupiah(dw.availableBalance)}</td>
                      <td className="p-3.5 font-mono-num text-amber-300">{formatRupiah(dw.heldBalance)}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{formatRupiah(dw.totalEarnings)}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{formatRupiah(dw.totalCommissions)}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{formatRupiah(dw.totalWithdrawn)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {walletTxs.length > 0 && (
        <div className="rounded-2xl crystal-panel p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-white">Mutasi Terkini (/wallet_transactions)</h3>
          <div className="space-y-2">
            {walletTxs.slice(0, 12).map((tx) => (
              <div key={tx.id} className="rounded-xl crystal-subtle px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-semibold text-white">{tx.txType || 'tx'}</span> · {tx.walletType} ({tx.ownerId})
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num font-semibold text-white">{formatRupiah(tx.amount)}</span>
                  <span className="text-slate-400">{formatTimestamp(tx.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
