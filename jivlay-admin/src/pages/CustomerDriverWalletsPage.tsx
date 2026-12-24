import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, User, XCircle } from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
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
  const { canAccessModule, firebaseUser, showToast } = useAdminAuth();
  const allowed = canAccessModule('user_driver_wallets');

  const [tab, setTab] = useState<'customer' | 'driver'>('customer');
  const [loading, setLoading] = useState(true);
  const [customerWallets, setCustomerWallets] = useState<CustomerWalletDoc[]>([]);
  const [driverWallets, setDriverWallets] = useState<DriverWalletDoc[]>([]);
  const [pendingWithdrawals, setPendingWithdrawals] = useState<WithdrawalDoc[]>([]);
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

  const [rejectTarget, setRejectTarget] = useState<WithdrawalDoc | null>(null);
  const [rejectReason, setRejectReason] = useState('');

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

  // Real-time pending withdrawals queue from Firestore (/withdrawals where status == 'pending')
  useEffect(() => {
    if (!allowed || !db) return;
    const q = query(
      collection(db, 'withdrawals'),
      where('status', '==', 'pending'),
      limit(100)
    );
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
        setPendingWithdrawals(items);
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
    if (!allowed || !db || pendingWithdrawals.length === 0) return;
    const missingIds = Array.from(
      new Set(
        pendingWithdrawals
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
  }, [allowed, driverMetaMap, pendingWithdrawals]);

  const enrichedPendingWithdrawals = useMemo(
    () =>
      pendingWithdrawals.map((wd) => {
        const uid = String(wd.driverId || '').trim();
        const meta = driverMetaMap[uid];
        return {
          ...wd,
          resolvedDriverName: (wd.driverName || meta?.fullName || '-').trim(),
          resolvedDriverPhoto: (wd.driverPhotoUrl || meta?.avatarUrl || '').trim(),
        };
      }),
    [driverMetaMap, pendingWithdrawals]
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

  const handleApproveWithdrawal = async (wd: WithdrawalDoc) => {
    if (!db || !firebaseUser) {
      showToast('Sesi admin Firebase belum aktif.');
      return;
    }
    const driverId = String(wd.driverId || '').trim();
    const amount = Number(wd.amount ?? 0);
    if (!driverId || !Number.isFinite(amount) || amount <= 0) {
      showToast('Data penarikan tidak valid.');
      return;
    }

    const safeWdId = wd.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const firestore = db;
    setSubmitting(true);
    try {
      await runTransaction(firestore, async (tx) => {
        const wdRef = doc(firestore, 'withdrawals', wd.id);
        const walletRef = doc(firestore, 'driver_wallets', driverId);
        const ledgerRef = doc(firestore, 'wallet_transactions', `${safeWdId}_withdraw_approved`);

        const wdSnap = await tx.get(wdRef);
        if (!wdSnap.exists()) {
          throw new Error('Dokumen penarikan tidak ditemukan di Firestore.');
        }
        const wdData = wdSnap.data() as Record<string, unknown>;
        if (wdData.status !== 'pending') {
          throw new Error('Permintaan penarikan ini sudah diproses sebelumnya.');
        }

        const walletSnap = await tx.get(walletRef);
        if (!walletSnap.exists()) {
          throw new Error('Dompet driver tidak ditemukan di Firestore.');
        }
        const walletData = walletSnap.data() as Record<string, unknown>;
        const currentAvail = Number(walletData.availableBalance ?? 0);
        const currentHeld = Number(walletData.heldBalance ?? 0);
        const currentWithdrawn = Number(walletData.totalWithdrawn ?? 0);

        const isReserved = wdData.balanceReserved === true;
        const isDeducted = wdData.deductedOnRequest === true;

        let nextAvail = currentAvail;
        let nextHeld = currentHeld;
        if (isReserved) {
          if (currentHeld >= amount) {
            nextHeld = currentHeld - amount;
          } else {
            const remainder = amount - currentHeld;
            if (currentAvail < remainder) {
              throw new Error('Saldo driver tidak mencukupi untuk menyetujui penarikan ini.');
            }
            nextHeld = 0;
            nextAvail = currentAvail - remainder;
          }
        } else if (!isDeducted) {
          if (currentAvail < amount) {
            throw new Error('Saldo tersedia driver tidak mencukupi untuk dicairkan.');
          }
          nextAvail = currentAvail - amount;
        }

        tx.update(walletRef, {
          availableBalance: nextAvail,
          heldBalance: nextHeld,
          totalWithdrawn: currentWithdrawn + amount,
          updatedAt: serverTimestamp(),
        });

        tx.update(wdRef, {
          status: 'approved',
          note: 'Disetujui & dicairkan Finance Admin',
          processedBy: firebaseUser.uid,
          processedByEmail: firebaseUser.email || '',
          processedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(ledgerRef, {
          walletType: 'driver',
          ownerId: driverId,
          txType: 'withdrawal',
          amount,
          status: 'approved',
          orderRef: wd.id,
          description: `Pencairan saldo driver ke ${String(wdData.bankName || '-')} (${String(wdData.bankAccountNumber || '-')})`,
          bankName: String(wdData.bankName || ''),
          bankAccountNumber: String(wdData.bankAccountNumber || ''),
          bankAccountHolder: String(wdData.bankAccountHolder || ''),
          processedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      });

      showToast('Pencairan driver disetujui, saldo berkurang permanen & masuk ke Riwayat Ledger.');
      await loadData();
    } catch (err) {
      const info = buildFirestoreErrorInfo(err, OperationType.WRITE, `withdrawals/${wd.id}`);
      showToast(err instanceof Error ? err.message : info.error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenRejectModal = (wd: WithdrawalDoc) => {
    setRejectTarget(wd);
    setRejectReason('');
  };

  const handleConfirmRejectWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      showToast('Alasan penolakan wajib diisi.');
      return;
    }
    if (!db || !firebaseUser) {
      showToast('Sesi admin Firebase belum aktif.');
      return;
    }

    const wd = rejectTarget;
    const driverId = String(wd.driverId || '').trim();
    const amount = Number(wd.amount ?? 0);
    if (!driverId || !Number.isFinite(amount) || amount <= 0) {
      showToast('Data penarikan tidak valid.');
      return;
    }

    const safeWdId = wd.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const firestore = db;
    setSubmitting(true);
    try {
      await runTransaction(firestore, async (tx) => {
        const wdRef = doc(firestore, 'withdrawals', wd.id);
        const walletRef = doc(firestore, 'driver_wallets', driverId);
        const ledgerRef = doc(firestore, 'wallet_transactions', `${safeWdId}_withdraw_rejected`);

        const wdSnap = await tx.get(wdRef);
        if (!wdSnap.exists()) {
          throw new Error('Dokumen penarikan tidak ditemukan di Firestore.');
        }
        const wdData = wdSnap.data() as Record<string, unknown>;
        if (wdData.status !== 'pending') {
          throw new Error('Permintaan penarikan ini sudah diproses sebelumnya.');
        }

        const walletSnap = await tx.get(walletRef);
        if (walletSnap.exists()) {
          const walletData = walletSnap.data() as Record<string, unknown>;
          const currentAvail = Number(walletData.availableBalance ?? 0);
          const currentHeld = Number(walletData.heldBalance ?? 0);
          const currentWithdrawn = Number(walletData.totalWithdrawn ?? 0);
          const isReserved = wdData.balanceReserved === true;
          const isDeducted = wdData.deductedOnRequest === true;

          let nextAvail = currentAvail;
          let nextHeld = currentHeld;
          if (isReserved || currentHeld >= amount) {
            const refund = Math.min(currentHeld, amount);
            nextHeld = currentHeld - refund;
            nextAvail = currentAvail + (isReserved ? amount : refund);
          } else if (isDeducted) {
            nextAvail = currentAvail + amount;
          }

          if (nextAvail !== currentAvail || nextHeld !== currentHeld) {
            tx.update(walletRef, {
              availableBalance: nextAvail,
              heldBalance: nextHeld,
              totalWithdrawn: currentWithdrawn,
              updatedAt: serverTimestamp(),
            });
          }
        }

        tx.update(wdRef, {
          status: 'rejected',
          rejectionReason: reason.slice(0, 500),
          processedBy: firebaseUser.uid,
          processedByEmail: firebaseUser.email || '',
          processedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(ledgerRef, {
          walletType: 'driver',
          ownerId: driverId,
          txType: 'withdrawal_refund',
          amount,
          status: 'rejected',
          orderRef: wd.id,
          reason: reason.slice(0, 500),
          description: `Penarikan ditolak: ${reason.slice(0, 180)}`,
          bankName: String(wdData.bankName || ''),
          bankAccountNumber: String(wdData.bankAccountNumber || ''),
          bankAccountHolder: String(wdData.bankAccountHolder || ''),
          processedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      });

      setRejectTarget(null);
      setRejectReason('');
      showToast('Penarikan ditolak, saldo driver dikembalikan & alasan tercatat permanen.');
      await loadData();
    } catch (err) {
      const info = buildFirestoreErrorInfo(err, OperationType.WRITE, `withdrawals/${wd.id}`);
      showToast(err instanceof Error ? err.message : info.error);
    } finally {
      setSubmitting(false);
    }
  };

  const totalCustBalance = customerWallets.reduce((s, c) => s + Number(c.balance ?? 0), 0);
  const totalDriverAvail = driverWallets.reduce((s, d) => s + Number(d.availableBalance ?? 0), 0);
  const pendingWithdrawCount = pendingWithdrawals.length;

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

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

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

          {/* Section Baru: Antrean Penarikan Driver (Firestore /withdrawals status == 'pending') */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white">
                Antrean Penarikan Driver ({pendingWithdrawCount})
              </h2>
              <span className="text-xs text-slate-400">
                Sumber data asli Firestore: /withdrawals (status pending)
              </span>
            </div>

            {enrichedPendingWithdrawals.length === 0 ? (
              <EmptyCollectionState
                collectionName="withdrawals"
                title="Belum Ada Antrean Penarikan Driver"
                description="Semua permintaan penarikan saldo driver dengan status pending akan muncul langsung di daftar ini."
              />
            ) : (
              <div className="rounded-2xl crystal-panel overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-slate-400">
                    <tr>
                      <th className="p-3.5">Driver</th>
                      <th className="p-3.5">UID Driver</th>
                      <th className="p-3.5">Nominal Penarikan</th>
                      <th className="p-3.5">Bank &amp; Rekening</th>
                      <th className="p-3.5">Pemilik Rekening</th>
                      <th className="p-3.5">Tanggal Minta Cair</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {enrichedPendingWithdrawals.map((wd) => (
                      <tr key={wd.id} className="align-middle">
                        <td className="p-3.5">
                          <div className="flex items-center gap-2.5 min-w-[160px]">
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
                            <span className="font-semibold text-white truncate">
                              {wd.resolvedDriverName}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 font-mono-num text-slate-300">
                          {String(wd.driverId || '-')}
                        </td>
                        <td className="p-3.5 font-mono-num font-semibold text-emerald-300">
                          {formatRupiah(wd.amount)}
                        </td>
                        <td className="p-3.5 text-slate-200">
                          <div className="font-semibold text-white">{String(wd.bankName || '-')}</div>
                          <div className="font-mono-num text-slate-400">
                            {String(wd.bankAccountNumber || '-')}
                          </div>
                        </td>
                        <td className="p-3.5 text-slate-200">
                          {String(wd.bankAccountHolder || '-')}
                        </td>
                        <td className="p-3.5 text-slate-400 whitespace-nowrap">
                          {formatTimestamp(wd.createdAt)}
                        </td>
                        <td className="p-3.5">
                          <SemanticStatusText
                            status={String(wd.status || 'pending').toUpperCase()}
                            tone="warning"
                          />
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleApproveWithdrawal(wd)}
                            className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Setujui Pencairan</span>
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleOpenRejectModal(wd)}
                            className="min-h-[34px] px-3 rounded-lg bg-rose-600/85 hover:bg-rose-500 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        </td>
                      </tr>
                    ))}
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

      <AdminModal
        open={Boolean(rejectTarget)}
        title="Tolak Permintaan Penarikan Driver"
        onClose={() => {
          if (!submitting) {
            setRejectTarget(null);
            setRejectReason('');
          }
        }}
      >
        {rejectTarget && (
          <form onSubmit={handleConfirmRejectWithdrawal} className="space-y-4">
            <div className="rounded-xl crystal-subtle p-3.5 text-xs space-y-1 text-slate-300">
              <p>
                Driver: <strong className="text-white">{String(rejectTarget.driverName || driverMetaMap[String(rejectTarget.driverId || '')]?.fullName || rejectTarget.driverId || '-')}</strong>
              </p>
              <p>
                Nominal: <strong className="font-mono-num text-amber-300">{formatRupiah(rejectTarget.amount)}</strong>
              </p>
              <p>
                Tujuan: <strong className="text-white">{String(rejectTarget.bankName || '-')} · {String(rejectTarget.bankAccountNumber || '-')}</strong>
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-200">
                Alasan Penolakan (Wajib)
              </label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Nomor rekening tidak sesuai nama pemilik / data bank tidak valid"
                className="w-full rounded-xl crystal-input px-3.5 py-2.5 text-sm resize-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-slate-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || !rejectReason.trim()}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white"
              >
                Konfirmasi Tolak &amp; Kembalikan Saldo
              </button>
            </div>
          </form>
        )}
      </AdminModal>
    </div>
  );
};
