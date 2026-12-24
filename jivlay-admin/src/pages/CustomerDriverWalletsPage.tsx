import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, User } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
} from 'firebase/firestore';
import {
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import { buildFirestoreErrorInfo, db, OperationType } from '../config/firebase';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions, generateIdempotencyKey } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  CustomerWalletDoc,
  DriverWalletDoc,
  WalletTxDoc,
  WithdrawalDoc,
} from '../types/admin';

interface DriverMeta {
  fullName?: string;
  avatarUrl?: string;
}

export const CustomerDriverWalletsPage: React.FC = () => {
  const { canAccessModule, showToast } = useAdminAuth();
  const allowed = canAccessModule('user_driver_wallets');

  const [tab, setTab] = useState<'customer' | 'driver'>('customer');
  const [loading, setLoading] = useState(true);
  const [customerWallets, setCustomerWallets] = useState<CustomerWalletDoc[]>([]);
  const [driverWallets, setDriverWallets] = useState<DriverWalletDoc[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalDoc[]>([]);
  const [driverMetaMap, setDriverMetaMap] = useState<Record<string, DriverMeta>>({});
  const [walletTxs, setWalletTxs] = useState<WalletTxDoc[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [customerId, setCustomerId] = useState('');
  const [topupAmount, setTopupAmount] = useState('');
  const [refundOrderRef, setRefundOrderRef] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [rentalDriverId, setRentalDriverId] = useState('');
  const [rentalAmount, setRentalAmount] = useState('');

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const [cwRes, dwRes, wtxRes] = await Promise.all([
      fetchCollectionSafe<CustomerWalletDoc>('customer_wallets', { maxLimit: 150 }),
      fetchCollectionSafe<DriverWalletDoc>('driver_wallets', { maxLimit: 150 }),
      fetchCollectionSafe<WalletTxDoc>('wallet_transactions', { orderByField: 'createdAt', maxLimit: 150 }),
    ]);
    setErrorMsg(cwRes.error || dwRes.error || wtxRes.error || null);
    setCustomerWallets(cwRes.items);
    setDriverWallets(dwRes.items);
    setWalletTxs(wtxRes.items);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Real-time automatic withdrawal history report from Firestore (/withdrawals)
  useEffect(() => {
    if (!allowed || !db) return;
    const q = query(collection(db, 'withdrawals'), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as WithdrawalDoc)
          .sort((a, b) => {
            const getMs = (val: unknown): number => {
              if (!val) return 0;
              if (typeof val === 'number') return val;
              if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
                return (val as { toMillis: () => number }).toMillis();
              }
              const parsed = Date.parse(String(val));
              return Number.isFinite(parsed) ? parsed : 0;
            };
            return getMs(b.createdAt) - getMs(a.createdAt);
          });
        setWithdrawals(items);
      },
      (error) => {
        const info = buildFirestoreErrorInfo(error, OperationType.LIST, 'withdrawals');
        setErrorMsg(info.error);
      }
    );
    return () => unsub();
  }, [allowed]);

  // One-time enrich of missing driver name / profile photo from /drivers/{driverId}
  useEffect(() => {
    if (!allowed || !db || withdrawals.length === 0) return;
    const missingIds = Array.from(
      new Set(
        withdrawals
          .map((w) => String(w.driverId || '').trim())
          .filter((uid) => uid.length > 0 && !(uid in driverMetaMap))
      )
    );
    if (missingIds.length === 0) return;
    let cancelled = false;
    const firestore = db;
    void Promise.all(
      missingIds.map(async (uid) => {
        try {
          const snap = await getDoc(doc(firestore, 'drivers', uid));
          if (!snap.exists()) return [uid, {}] as const;
          const d = snap.data() as Record<string, unknown>;
          return [
            uid,
            {
              fullName: typeof d.fullName === 'string' && d.fullName.trim() ? d.fullName.trim() : undefined,
              avatarUrl: typeof d.avatarUrl === 'string' && d.avatarUrl.trim() ? d.avatarUrl.trim() : undefined,
            },
          ] as const;
        } catch {
          return [uid, {}] as const;
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      setDriverMetaMap((prev) => {
        const next = { ...prev };
        for (const [uid, meta] of entries) {
          next[uid] = meta;
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [allowed, driverMetaMap, withdrawals]);

  const enrichedWithdrawals = useMemo(
    () =>
      withdrawals.map((wd) => {
        const uid = String(wd.driverId || '').trim();
        const meta = driverMetaMap[uid];
        return {
          ...wd,
          resolvedDriverName: (wd.driverName || meta?.fullName || '-').trim(),
          resolvedDriverPhoto: (wd.driverPhotoUrl || meta?.avatarUrl || '').trim(),
        };
      }),
    [driverMetaMap, withdrawals]
  );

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

  const totalCustBalance = customerWallets.reduce((s, c) => s + Number(c.balance ?? 0), 0);
  const totalDriverAvail = driverWallets.reduce((s, d) => s + Number(d.availableBalance ?? 0), 0);
  const attentionWithdrawCount = withdrawals.filter((w) => {
    const st = String(w.status || '').toLowerCase();
    return st === 'processing' || st === 'failed';
  }).length;

  const getWithdrawalDisplayStatus = (rawStatus?: string): { label: string; tone: 'warning' | 'success' | 'danger' } => {
    const st = String(rawStatus || '').toLowerCase();
    if (st === 'completed' || st === 'approved' || st === 'paid') {
      return { label: 'Berhasil', tone: 'success' };
    }
    if (st === 'failed' || st === 'rejected') {
      return { label: 'Gagal', tone: 'danger' };
    }
    return { label: 'Processing', tone: 'warning' };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Dompet Customer &amp; Dompet Driver
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pemisahan ketat saldo customer dan penghasilan mitra driver melalui pencairan otomatis Midtrans Iris.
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

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-3 gap-4">
        <MetricCard label="Total Saldo Customer" value={formatRupiah(totalCustBalance)} sublabel={`${customerWallets.length} dompet aktif`} />
        <MetricCard label="Total Saldo Tersedia Driver" value={formatRupiah(totalDriverAvail)} sublabel={`${driverWallets.length} dompet driver`} tone="success" />
        <MetricCard label="Antrean Penarikan Dana" value={attentionWithdrawCount} sublabel="/withdrawals (processing/gagal)" tone={attentionWithdrawCount > 0 ? 'warning' : 'neutral'} />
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

          {/* Laporan Otomatis: Riwayat Penarikan Driver Otomatis (Midtrans Iris via Cloud Functions) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white">
                Riwayat Penarikan Driver Otomatis ({enrichedWithdrawals.length})
              </h2>
              <span className="text-xs text-slate-400">
                Laporan otomatis Midtrans Iris dari Firestore /withdrawals
              </span>
            </div>

            {enrichedWithdrawals.length === 0 ? (
              <EmptyCollectionState
                collectionName="withdrawals"
                title="Belum Ada Riwayat Penarikan Driver Otomatis"
                description="Semua transaksi pencairan otomatis driver melalui Midtrans Iris akan tampil real-time di laporan ini."
              />
            ) : (
              <div className="rounded-2xl crystal-panel overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="p-3.5">Foto Driver</th>
                      <th className="p-3.5">Nama</th>
                      <th className="p-3.5">Nominal</th>
                      <th className="p-3.5">Bank</th>
                      <th className="p-3.5">Nomor Rekening</th>
                      <th className="p-3.5">Tanggal</th>
                      <th className="p-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {enrichedWithdrawals.map((wd) => {
                      const displayStatus = getWithdrawalDisplayStatus(wd.status);
                      const failReason = wd.failureReason || wd.rejectionReason;
                      return (
                        <tr key={wd.id} className="align-middle">
                          <td className="p-3.5">
                            <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 border border-white/15 bg-white/[0.06] flex items-center justify-center text-slate-400">
                              {wd.resolvedDriverPhoto ? (
                                <img
                                  src={wd.resolvedDriverPhoto}
                                  alt={wd.resolvedDriverName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <User className="w-4 h-4" />
                              )}
                            </div>
                          </td>
                          <td className="p-3.5">
                            <div className="font-semibold text-white">
                              {wd.resolvedDriverName}
                            </div>
                            <div className="font-mono-num text-[11px] text-slate-400">
                              {String(wd.driverId || '-')}
                            </div>
                          </td>
                          <td className="p-3.5 font-mono-num font-semibold text-emerald-300 whitespace-nowrap">
                            {formatRupiah(wd.amount)}
                          </td>
                          <td className="p-3.5 text-slate-200 whitespace-nowrap">
                            <div className="font-semibold text-white">{String(wd.bankName || '-')}</div>
                            {wd.bankAccountHolder && (
                              <div className="text-[11px] text-slate-400">
                                {String(wd.bankAccountHolder)}
                              </div>
                            )}
                          </td>
                          <td className="p-3.5 font-mono-num text-slate-200 whitespace-nowrap">
                            {String(wd.bankAccountNumber || '-')}
                          </td>
                          <td className="p-3.5 text-slate-400 whitespace-nowrap">
                            {formatTimestamp(wd.createdAt)}
                          </td>
                          <td className="p-3.5">
                            <SemanticStatusText
                              status={displayStatus.label}
                              tone={displayStatus.tone}
                            />
                            {wd.irisReferenceNo && (
                              <div className="font-mono-num text-[10px] text-slate-400 mt-1">
                                Ref: {String(wd.irisReferenceNo)}
                              </div>
                            )}
                            {displayStatus.tone === 'danger' && failReason && (
                              <div className="text-[11px] text-rose-300 mt-1 max-w-[260px]">
                                {String(failReason)}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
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
                  {tx.description && <span className="text-slate-400"> · {tx.description}</span>}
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
