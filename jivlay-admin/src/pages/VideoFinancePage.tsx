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
import { fetchCollectionSafe, fetchDocSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

type VideoFinTab = 'gifts' | 'coins' | 'payouts';

export const VideoFinancePage: React.FC = () => {
  const { canAccessModule, isDemoMode, demoData, updateDemoData, showToast } = useAdminAuth();
  const allowed = canAccessModule('video_finance');

  const [tab, setTab] = useState<VideoFinTab>('gifts');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [gifts, setGifts] = useState<GenericFirestoreDoc[]>([]);
  const [coinTxs, setCoinTxs] = useState<GenericFirestoreDoc[]>([]);
  const [payouts, setPayouts] = useState<GenericFirestoreDoc[]>([]);
  const [coinPriceIdr, setCoinPriceIdr] = useState(250);
  const [videoFeePct, setVideoFeePct] = useState(20);

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setGifts(demoData.videoGifts);
      setCoinTxs(demoData.coinTransactions);
      setPayouts(demoData.creatorPayouts);
      setCoinPriceIdr(demoData.pricingSettings.coinPriceIdr || 250);
      setVideoFeePct(demoData.pricingSettings.videoPlatformFeePercent || 20);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [pricingRes, payoutRes, topUpRes, revRes] = await Promise.all([
      fetchDocSafe<GenericFirestoreDoc>('pricing_settings', 'default'),
      fetchCollectionSafe<GenericFirestoreDoc>('payouts', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('top_ups', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('revenue', { maxLimit: 120 }),
    ]);

    if (pricingRes.data) {
      if (pricingRes.data.coinPriceIdr !== undefined) setCoinPriceIdr(Number(pricingRes.data.coinPriceIdr) || 250);
      if (pricingRes.data.videoPlatformFeePercent !== undefined) {
        setVideoFeePct(Number(pricingRes.data.videoPlatformFeePercent) || 20);
      }
    }

    setGifts(revRes.items.filter((r) => String(r.category || r.type || '').toLowerCase().includes('video') || String(r.category || r.type || '').toLowerCase().includes('gift')));
    setCoinTxs(topUpRes.items);
    setPayouts(payoutRes.items);
    setErrorMsg(payoutRes.error || topUpRes.error || null);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Keuangan Video, Gift & Koin"
        requiredRoles="Super Admin, Finance Admin"
      />
    );
  }

  const handlePayoutDecision = (payoutId: string, nextStatus: 'paid' | 'rejected') => {
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        creatorPayouts: prev.creatorPayouts.map((p) =>
          p.id === payoutId ? { ...p, status: nextStatus } : p
        ),
      }));
      showToast(`Payout creator DEMO #${payoutId} ditandai ${nextStatus}.`);
      return;
    }
    showToast(`Gunakan Cloud Function atomik untuk memproses payout #${payoutId} menjadi ${nextStatus}.`);
  };

  const totalGiftValue = gifts.reduce((s, g) => s + Number(g.idrValue ?? g.amount ?? 0), 0);
  const totalCoinsMoved = coinTxs.reduce((s, c) => s + Math.abs(Number(c.coins ?? 0)), 0);
  const pendingPayouts = payouts.filter((p) => p.status === 'pending').length;
  const totalCreatorPaid = payouts
    .filter((p) => p.status === 'paid')
    .reduce((s, p) => s + Number(p.netPayout ?? p.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Keuangan Video, Gift, Koin &amp; Payout Creator
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pantau pendapatan konten video, pergerakan koin ({formatRupiah(coinPriceIdr)}/koin), potongan platform ({videoFeePct}%), serta pencairan saldo kreator.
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
        <MetricCard label="Pendapatan Gift Video" value={formatRupiah(totalGiftValue)} sublabel={`${gifts.length} transaksi gift`} tone="success" />
        <MetricCard label="Volume Koin Beredar" value={totalCoinsMoved.toLocaleString('id-ID')} sublabel={`Kurs ${formatRupiah(coinPriceIdr)}/koin`} />
        <MetricCard label="Payout Creator Pending" value={pendingPayouts} sublabel="Menunggu pencairan" tone={pendingPayouts > 0 ? 'warning' : 'neutral'} />
        <MetricCard label="Total Payout Cair" value={formatRupiah(totalCreatorPaid)} sublabel={`Fee Platform ${videoFeePct}%`} tone="success" />
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'gifts' as VideoFinTab, label: `Gift & Pendapatan Video (${gifts.length})` },
          { id: 'coins' as VideoFinTab, label: `Transaksi Koin (${coinTxs.length})` },
          { id: 'payouts' as VideoFinTab, label: `Payout Creator (${payouts.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'gifts' && (
        gifts.length === 0 ? (
          <EmptyCollectionState
            collectionName="revenue (video/gift)"
            title="Belum Ada Transaksi Gift Video"
            description="Saat pengguna mengirim gift koin pada video kreator, rincian pendapatan kotor dan potongan platform akan tercatat di sini."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">ID Gift</th>
                  <th className="p-3.5">Nama Gift / Video</th>
                  <th className="p-3.5">Pengirim → Kreator</th>
                  <th className="p-3.5">Koin</th>
                  <th className="p-3.5">Nilai Rupiah</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {gifts.map((g) => (
                  <tr key={g.id}>
                    <td className="p-3.5 font-mono-num text-white">{g.id}</td>
                    <td className="p-3.5 text-white font-semibold">{String(g.giftName || g.videoId || '-')}</td>
                    <td className="p-3.5 font-mono-num text-slate-300">{String(g.senderId || '-')} → {String(g.creatorId || '-')}</td>
                    <td className="p-3.5 font-mono-num text-amber-300">{String(g.coinAmount ?? 0)} koin</td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(g.idrValue ?? g.amount ?? 0)}</td>
                    <td className="p-3.5"><SemanticStatusText status={String(g.status || 'settled').toUpperCase()} tone="success" /></td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(g.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'coins' && (
        coinTxs.length === 0 ? (
          <EmptyCollectionState
            collectionName="top_ups"
            title="Belum Ada Transaksi Koin"
            description="Pembelian paket koin dan pemakaian koin untuk gift video akan muncul di sini."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">ID</th>
                  <th className="p-3.5">User ID</th>
                  <th className="p-3.5">Jenis</th>
                  <th className="p-3.5">Jumlah Koin</th>
                  <th className="p-3.5">Nominal IDR</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {coinTxs.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3.5 font-mono-num text-white">{c.id}</td>
                    <td className="p-3.5 font-mono-num text-slate-300">{String(c.userId || c.customerId || '-')}</td>
                    <td className="p-3.5 uppercase text-violet-300">{String(c.txType || c.type || 'topup')}</td>
                    <td className="p-3.5 font-mono-num text-amber-300">{String(c.coins ?? '-')}</td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">{formatRupiah(c.idrAmount ?? c.amount ?? 0)}</td>
                    <td className="p-3.5"><SemanticStatusText status={String(c.status || 'completed').toUpperCase()} tone="success" /></td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'payouts' && (
        payouts.length === 0 ? (
          <EmptyCollectionState
            collectionName="payouts"
            title="Belum Ada Permintaan Payout Kreator"
            description="Permintaan penarikan pendapatan video oleh kreator akan diproses dan dicatat pada buku besar payout GFly."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">ID</th>
                  <th className="p-3.5">Kreator</th>
                  <th className="p-3.5">Rekening</th>
                  <th className="p-3.5">Kotor / Fee</th>
                  <th className="p-3.5">Net Payout</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3.5 font-mono-num text-white">{p.id}</td>
                    <td className="p-3.5 text-white font-semibold">{String(p.creatorName || p.creatorId || '-')}</td>
                    <td className="p-3.5 text-slate-300">{String(p.bankAccount || '-')}</td>
                    <td className="p-3.5 font-mono-num text-slate-300">
                      {formatRupiah(p.grossAmount ?? p.amount ?? 0)} / {formatRupiah(p.platformFee ?? 0)}
                    </td>
                    <td className="p-3.5 font-mono-num font-semibold text-emerald-300">
                      {formatRupiah(p.netPayout ?? p.amount ?? 0)}
                    </td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={String(p.status || 'pending').toUpperCase()}
                        tone={p.status === 'paid' ? 'success' : p.status === 'rejected' ? 'danger' : 'warning'}
                      />
                    </td>
                    <td className="p-3.5 text-right space-x-1.5">
                      {p.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePayoutDecision(p.id, 'paid')}
                            className="min-h-[30px] px-2.5 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                          >
                            Bayar
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePayoutDecision(p.id, 'rejected')}
                            className="min-h-[30px] px-2.5 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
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
        )
      )}
    </div>
  );
};
