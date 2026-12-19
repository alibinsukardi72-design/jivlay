import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Save } from 'lucide-react';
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
import { GenericFirestoreDoc } from '../types/admin';

export const FinancialManagementPage: React.FC = () => {
  const { canAccessModule, showToast, isDemoMode, demoData, updateDemoData } = useAdminAuth();
  const allowed = canAccessModule('financial_management');

  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<GenericFirestoreDoc[]>([]);
  const [commissions, setCommissions] = useState<GenericFirestoreDoc[]>([]);
  const [revenueTotal, setRevenueTotal] = useState(0);
  const [expensesTotal, setExpensesTotal] = useState(0);
  const [filterMode, setFilterMode] = useState<'all' | 'suspicious' | 'cash' | 'digital'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [commissionPercent, setCommissionPercent] = useState('15');
  const [serviceFeeFlat, setServiceFeeFlat] = useState('2000');
  const [dailyAppRentalFee, setDailyAppRentalFee] = useState('15000');
  const [savingConfig, setSavingConfig] = useState(false);

  const [orderRef, setOrderRef] = useState('JVL-DEMO-105');
  const [customerId, setCustomerId] = useState('usr-demo-03');
  const [driverId, setDriverId] = useState('drv-demo-01');
  const [grossFare, setGrossFare] = useState('50000');
  const [payMethod, setPayMethod] = useState<'digital_wallet' | 'cash'>('digital_wallet');

  const loadFinancials = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setCommissionPercent(String(demoData.pricingSettings.commissionPercent));
      setServiceFeeFlat(String(demoData.pricingSettings.serviceFeeFlat));
      setDailyAppRentalFee(String(demoData.pricingSettings.dailyAppRentalFee));
      setPayments(demoData.payments);
      setCommissions(demoData.commissions);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [pricingRes, payRes, commRes, revRes, expRes] = await Promise.all([
      fetchDocSafe<GenericFirestoreDoc>('pricing_settings', 'default'),
      fetchCollectionSafe<GenericFirestoreDoc>('payments', { orderByField: 'createdAt', maxLimit: 150 }),
      fetchCollectionSafe<GenericFirestoreDoc>('commissions', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('revenue', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('expenses', { maxLimit: 100 }),
    ]);
    setErrorMsg(pricingRes.error || payRes.error || commRes.error || null);
    if (pricingRes.data) {
      if (pricingRes.data.commissionPercent !== undefined) setCommissionPercent(String(pricingRes.data.commissionPercent));
      if (pricingRes.data.serviceFeeFlat !== undefined) setServiceFeeFlat(String(pricingRes.data.serviceFeeFlat));
      if (pricingRes.data.dailyAppRentalFee !== undefined) setDailyAppRentalFee(String(pricingRes.data.dailyAppRentalFee));
    }
    setPayments(payRes.items);
    setCommissions(commRes.items);
    setRevenueTotal(revRes.items.reduce((s, r) => s + Number(r.amount ?? 0), 0));
    setExpensesTotal(expRes.items.reduce((s, r) => s + Number(r.amount ?? 0), 0));
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadFinancials();
  }, [loadFinancials]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Financial Management"
        requiredRoles="Super Admin, Finance Admin"
      />
    );
  }

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        pricingSettings: {
          ...prev.pricingSettings,
          commissionPercent: Number(commissionPercent),
          serviceFeeFlat: Number(serviceFeeFlat),
          dailyAppRentalFee: Number(dailyAppRentalFee),
        },
      }));
      showToast('Konfigurasi tarif & komisi DEMO diperbarui.');
      return;
    }
    setSavingConfig(true);
    try {
      await AdminFunctions.updatePlatformConfig({
        collectionName: 'pricing_settings',
        payload: {
          commissionPercent: Number(commissionPercent),
          serviceFeeFlat: Number(serviceFeeFlat),
          dailyAppRentalFee: Number(dailyAppRentalFee),
        },
      });
      showToast('Pengaturan komisi, biaya layanan, dan sewa aplikasi driver diperbarui.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan tarif.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSettleTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    const fare = Number(grossFare);
    if (isDemoMode) {
      const pct = Number(commissionPercent) || 15;
      const fee = Number(serviceFeeFlat) || 2000;
      const commissionAmount = Math.round((fare * pct) / 100);
      const driverNetAmount = Math.max(0, fare - commissionAmount - fee);
      const nowIso = new Date().toISOString();

      updateDemoData((prev) => ({
        ...prev,
        payments: [
          {
            id: `pay-demo-${Date.now()}`,
            customerId: customerId.trim(),
            method: payMethod,
            amount: fare,
            status: 'settled_demo',
            isSuspicious: false,
            createdAt: nowIso,
          },
          ...prev.payments,
        ],
        commissions: [
          {
            id: `com-demo-${Date.now()}`,
            orderRef: orderRef.trim(),
            amount: commissionAmount,
            serviceFee: fee,
            status: 'settled_demo',
            createdAt: nowIso,
          },
          ...prev.commissions,
        ],
        platformWallet: {
          ...prev.platformWallet,
          balance: Number(prev.platformWallet.balance ?? 0) + commissionAmount + fee,
          tripCommissionRevenue: Number(prev.platformWallet.tripCommissionRevenue ?? 0) + commissionAmount,
          serviceFeeRevenue: Number(prev.platformWallet.serviceFeeRevenue ?? 0) + fee,
        },
        driverWallets: prev.driverWallets.map((dw) =>
          dw.id === driverId.trim() || dw.driverId === driverId.trim()
            ? {
                ...dw,
                availableBalance: Number(dw.availableBalance ?? 0) + driverNetAmount,
                totalEarnings: Number(dw.totalEarnings ?? 0) + driverNetAmount,
                totalCommissions: Number(dw.totalCommissions ?? 0) + commissionAmount,
              }
            : dw
        ),
      }));
      showToast(`Settlement DEMO sukses: Komisi ${formatRupiah(commissionAmount)}, Net Driver ${formatRupiah(driverNetAmount)}.`);
      return;
    }

    setSavingConfig(true);
    try {
      const res = await AdminFunctions.processTripSettlement({
        orderRef: orderRef.trim(),
        customerId: customerId.trim(),
        driverId: driverId.trim(),
        grossFare: fare,
        paymentMethod: payMethod,
        idempotencyKey: generateIdempotencyKey('settle'),
      });
      showToast(`Settlement sukses: Komisi ${formatRupiah(res.commissionAmount)}, Net Driver ${formatRupiah(res.driverNetAmount)}.`);
      setOrderRef('');
      setGrossFare('');
      await loadFinancials();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memproses settlement.');
    } finally {
      setSavingConfig(false);
    }
  };

  const filteredPayments = payments.filter((p) => {
    if (filterMode === 'suspicious') return p.isSuspicious === true || p.duplicateSuspected === true;
    if (filterMode === 'cash') return p.method === 'cash';
    if (filterMode === 'digital') return p.method !== 'cash';
    return true;
  });

  const cashVolume = payments.filter((p) => p.method === 'cash').reduce((s, p) => s + Number(p.amount ?? 0), 0);
  const digitalVolume = payments.filter((p) => p.method !== 'cash').reduce((s, p) => s + Number(p.amount ?? 0), 0);
  const suspiciousCount = payments.filter((p) => p.isSuspicious === true || p.duplicateSuspected === true).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Financial Management &amp; Tarif Komisi
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pengaturan persentase komisi, biaya layanan, pemantauan tunai vs digital, dan deteksi anomali pembayaran.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadFinancials()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Volume Pembayaran Digital" value={formatRupiah(digitalVolume)} sublabel={`Revenue: ${formatRupiah(revenueTotal)}`} tone="success" />
        <MetricCard label="Volume Pembayaran Tunai" value={formatRupiah(cashVolume)} sublabel={`Expenses: ${formatRupiah(expensesTotal)}`} />
        <MetricCard label="Komisi Tercatat" value={commissions.length} sublabel="/commissions" />
        <MetricCard label="Pembayaran Mencurigakan" value={suspiciousCount} tone={suspiciousCount > 0 ? 'danger' : 'neutral'} />
      </div>

      <div className="grid grid-cols-2 gap-5">
        <div className="rounded-2xl crystal-panel p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Ringkasan Keuangan JIVLAY (G Play &amp; Ekosistem)</h2>
          {(() => {
            const gplayIncome = isDemoMode
              ? demoData.gplayEvents.reduce((s, e) => s + Number(e.amount ?? 0), 0)
              : revenueTotal;
            const videoFeeIncome = isDemoMode
              ? Math.round(
                  demoData.videoGifts.reduce((s, g) => s + Number(g.grossAmountIdr ?? g.amount ?? 0), 0) *
                    ((demoData.pricingSettings.videoPlatformFeePercent || 20) / 100)
                )
              : 0;
            const ojekCommissionTotal = commissions.reduce((s, c) => s + Number(c.amount ?? 0), 0);
            const totalExpense = isDemoMode
              ? demoData.withdrawals.reduce((s, w) => s + Number(w.amount ?? 0), 0) +
                demoData.refunds.reduce((s, r) => s + Number(r.amount ?? 0), 0)
              : expensesTotal;
            const netProfit = gplayIncome + ojekCommissionTotal + videoFeeIncome - totalExpense;
            return (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl crystal-subtle p-3">
                  <p className="text-slate-400">Pemasukan G Play / Revenue</p>
                  <p className="font-mono-num text-base font-bold text-emerald-300 mt-1">{formatRupiah(gplayIncome)}</p>
                </div>
                <div className="rounded-xl crystal-subtle p-3">
                  <p className="text-slate-400">Komisi Ojek + Fee Video</p>
                  <p className="font-mono-num text-base font-bold text-sky-300 mt-1">{formatRupiah(ojekCommissionTotal + videoFeeIncome)}</p>
                </div>
                <div className="rounded-xl crystal-subtle p-3">
                  <p className="text-slate-400">Pengeluaran JIVLAY</p>
                  <p className="font-mono-num text-base font-bold text-rose-300 mt-1">{formatRupiah(totalExpense)}</p>
                </div>
                <div className="rounded-xl crystal-subtle p-3">
                  <p className="text-slate-400">Saldo Laba / Rugi Bersih</p>
                  <p className={`font-mono-num text-base font-bold mt-1 ${netProfit >= 0 ? 'text-white' : 'text-rose-300'}`}>
                    {formatRupiah(netProfit)}
                  </p>
                </div>
              </div>
            );
          })()}
        </div>

        <div className="rounded-2xl crystal-panel p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Keuangan Ojek Online (Order &amp; Komisi)</h2>
          {(() => {
            const totalOrderRevenue = payments.reduce((s, p) => s + Number(p.amount ?? 0), 0);
            const jivlayCommission = commissions.reduce((s, c) => s + Number(c.amount ?? 0) + Number(c.serviceFee ?? 0), 0);
            const driverNetPayout = Math.max(0, totalOrderRevenue - jivlayCommission);
            const sharePct = totalOrderRevenue > 0 ? Math.round((driverNetPayout / totalOrderRevenue) * 100) : 0;
            return (
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl crystal-subtle p-3">
                  <p className="text-slate-400">Pendapatan Order</p>
                  <p className="font-mono-num text-base font-bold text-white mt-1">{formatRupiah(totalOrderRevenue)}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{payments.length} transaksi</p>
                </div>
                <div className="rounded-xl crystal-subtle p-3">
                  <p className="text-slate-400">Hak / Komisi Driver</p>
                  <p className="font-mono-num text-base font-bold text-emerald-300 mt-1">{formatRupiah(driverNetPayout)}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{sharePct}% porsi bersih</p>
                </div>
                <div className="rounded-xl crystal-subtle p-3">
                  <p className="text-slate-400">Komisi JIVLAY</p>
                  <p className="font-mono-num text-base font-bold text-violet-300 mt-1">{formatRupiah(jivlayCommission)}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Fee + {commissionPercent}%</p>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <form onSubmit={handleSavePricing} className="rounded-2xl crystal-panel p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-white">Konfigurasi Tarif &amp; Komisi (/pricing_settings/default)</h2>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Komisi (%)</label>
              <input
                type="number"
                min={0}
                max={50}
                value={commissionPercent}
                onChange={(e) => setCommissionPercent(e.target.value)}
                className="w-full min-h-[42px] rounded-xl crystal-input px-3 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Biaya Layanan (Rp)</label>
              <input
                type="number"
                min={0}
                value={serviceFeeFlat}
                onChange={(e) => setServiceFeeFlat(e.target.value)}
                className="w-full min-h-[42px] rounded-xl crystal-input px-3 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Sewa App Driver (Rp)</label>
              <input
                type="number"
                min={0}
                value={dailyAppRentalFee}
                onChange={(e) => setDailyAppRentalFee(e.target.value)}
                className="w-full min-h-[42px] rounded-xl crystal-input px-3 text-sm font-mono-num"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingConfig}
            className="min-h-[42px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Konfigurasi Tarif</span>
          </button>
        </form>

        <form onSubmit={handleSettleTrip} className="rounded-2xl crystal-panel p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Eksekusi Settlement Order (Atomic Cloud Function)</h2>
          <div className="grid grid-cols-2 gap-3">
            <input type="text" required value={orderRef} onChange={(e) => setOrderRef(e.target.value)} placeholder="Order ID / Ref" className="min-h-[40px] rounded-xl crystal-input px-3 text-xs" />
            <input type="number" required min={1000} value={grossFare} onChange={(e) => setGrossFare(e.target.value)} placeholder="Tarif Kotor (Rp)" className="min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num" />
            <input type="text" required value={customerId} onChange={(e) => setCustomerId(e.target.value)} placeholder="UID Customer" className="min-h-[40px] rounded-xl crystal-input px-3 text-xs" />
            <input type="text" required value={driverId} onChange={(e) => setDriverId(e.target.value)} placeholder="UID Driver" className="min-h-[40px] rounded-xl crystal-input px-3 text-xs" />
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as 'digital_wallet' | 'cash')}
              className="min-h-[40px] rounded-xl crystal-input px-3 text-xs"
            >
              <option value="digital_wallet" className="bg-slate-900">Dompet Digital</option>
              <option value="cash" className="bg-slate-900">Tunai (Cash)</option>
            </select>
            <button type="submit" disabled={savingConfig} className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white">
              Jalankan Settlement Atomik
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">Buku Besar Pembayaran (/payments)</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all' as const, label: 'Semua' },
              { id: 'digital' as const, label: 'Digital' },
              { id: 'cash' as const, label: 'Tunai' },
              { id: 'suspicious' as const, label: 'Mencurigakan / Duplikat' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold ${filterMode === f.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPayments.length === 0 ? (
          <EmptyCollectionState
            collectionName="payments"
            title="Belum Ada Data Pembayaran"
            description="Transaksi pembayaran tunai maupun digital serta tanda deteksi duplikat atau nominal tidak wajar akan tercatat di koleksi ini."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">ID Pembayaran</th>
                  <th className="p-3.5">Metode</th>
                  <th className="p-3.5">Nominal</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3.5 font-mono-num text-white">{p.id}</td>
                    <td className="p-3.5 uppercase text-slate-300">{String(p.method || 'digital')}</td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(p.amount)}</td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={p.isSuspicious || p.duplicateSuspected ? 'MENCURIGAKAN' : String(p.status || 'settled').toUpperCase()}
                        tone={p.isSuspicious || p.duplicateSuspected ? 'danger' : 'success'}
                      />
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(p.createdAt)}</td>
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
