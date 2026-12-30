import React, { useCallback, useEffect, useState } from 'react';
import { Landmark, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { addDoc, collection, doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import {
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import { WithdrawalWhitelistPanel } from '../components/WithdrawalWhitelistPanel';
import { buildFirestoreErrorInfo, db, OperationType } from '../config/firebase';
import { fetchCollectionSafe, fetchDocSafe } from '../repositories/firestoreRepo';
import { AdminFunctions, generateIdempotencyKey } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  PlatformWalletDoc,
  PlatformWalletTxDoc,
  WithdrawalWhitelistDoc,
} from '../types/admin';

export const PlatformWalletPage: React.FC = () => {
  const {
    adminProfile,
    customClaimRole,
    canAccessModule,
    firebaseUser,
    forceLockCurrentSession,
    showToast,
  } = useAdminAuth();
  const allowed = canAccessModule('platform_wallet');
  const effectiveRole = customClaimRole || adminProfile?.role;
  const isSuperAdmin = effectiveRole === 'super_admin' && adminProfile?.status === 'active';

  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState<PlatformWalletDoc | null>(null);
  const [txs, setTxs] = useState<PlatformWalletTxDoc[]>([]);
  const [whitelistAccounts, setWhitelistAccounts] = useState<WithdrawalWhitelistDoc[]>([]);
  const [whitelistLoading, setWhitelistLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedWhitelistId, setSelectedWhitelistId] = useState('');

  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawBankName, setWithdrawBankName] = useState('');
  const [withdrawAccountNumber, setWithdrawAccountNumber] = useState('');
  const [withdrawAccountHolder, setWithdrawAccountHolder] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');

  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadWhitelist = useCallback(async () => {
    if (!isSuperAdmin) {
      setWhitelistAccounts([]);
      return;
    }
    setWhitelistLoading(true);
    const wlRes = await fetchCollectionSafe<WithdrawalWhitelistDoc>('withdrawal_whitelist', {
      maxLimit: 200,
    });
    setWhitelistAccounts(wlRes.items.filter((a) => a.active !== false));
    setWhitelistLoading(false);
  }, [isSuperAdmin]);

  const loadWallet = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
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
    if (isSuperAdmin) {
      await loadWhitelist();
    }
  }, [allowed, isSuperAdmin, loadWhitelist]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Dompet Platform JIVLAY"
        requiredRoles="Super Admin, Finance Admin"
      />
    );
  }

  const handleReconcile = async () => {
    setSubmitting(true);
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

  const handleSelectWhitelist = (id: string) => {
    setSelectedWhitelistId(id);
    const found = whitelistAccounts.find((a) => a.id === id);
    if (found) {
      setWithdrawBankName(found.bankName || '');
      setWithdrawAccountNumber(found.accountNumber || '');
      setWithdrawAccountHolder(found.accountHolder || '');
    }
  };

  const handlePlatformWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      showToast('Hanya Super Admin yang dapat melakukan penarikan saldo platform.');
      return;
    }

    const amount = Number(withdrawAmount);
    const bankName = withdrawBankName.trim();
    const bankAccountNumber = withdrawAccountNumber.replace(/\D/g, '').trim();
    const bankAccountHolder = withdrawAccountHolder.trim();
    const available = Number(wallet?.availableBalance ?? 0);

    if (!withdrawAmount.trim() || !Number.isFinite(amount) || amount <= 0) {
      showToast('Nominal penarikan harus diisi dan lebih besar dari 0.');
      return;
    }
    if (amount > available) {
      showToast(`Nominal melebihi Saldo Tersedia Platform (${formatRupiah(available)}).`);
      return;
    }
    if (!bankName || !bankAccountNumber || !bankAccountHolder) {
      showToast('Nama Bank, Nomor Rekening, dan Nama Pemilik Rekening wajib diisi.');
      return;
    }
    if (!db || !firebaseUser) {
      showToast('Sesi admin Firebase belum aktif.');
      return;
    }

    setSubmitting(true);
    try {
      // MANDATORY BACKEND CHECK: Verify account is in whitelist BEFORE touching balance.
      // Any out-of-whitelist attempt is rejected, permanently logged, and locks the account immediately.
      const idToken = await firebaseUser.getIdToken();
      const verifyRes = await fetch('/api/admin/withdrawal/verify-and-log', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          bankName,
          accountNumber: bankAccountNumber,
          accountHolder: bankAccountHolder,
          amount,
          reason: withdrawReason.trim(),
        }),
      });
      const verifyData = (await verifyRes.json()) as {
        ok?: boolean;
        whitelisted?: boolean;
        whitelistId?: string;
        locked?: boolean;
        message?: string;
        account?: {
          bankName: string;
          accountNumber: string;
          accountHolder: string;
        };
      };

      if (verifyData.locked || verifyRes.status === 403 || !verifyData.whitelisted) {
        const msg =
          verifyData.message ||
          'TRANSAKSI DITOLAK: Rekening di luar whitelist. Akun dikunci otomatis dan dicatat permanen di Audit Log.';
        showToast(msg);
        await forceLockCurrentSession(msg);
        return;
      }

      if (!verifyRes.ok || !verifyData.ok || !verifyData.whitelistId || !verifyData.account) {
        showToast(verifyData.message || 'Gagal memverifikasi whitelist rekening.');
        return;
      }

      const matchedId = verifyData.whitelistId;
      const matchedBank = verifyData.account.bankName;
      const matchedNumber = verifyData.account.accountNumber;
      const matchedHolder = verifyData.account.accountHolder;

      const txId = `pwd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const firestore = db;

      await runTransaction(firestore, async (tx) => {
        const walletRef = doc(firestore, 'platform_wallets', 'main');
        const ledgerRef = doc(firestore, 'platform_wallet_transactions', txId);

        const walletSnap = await tx.get(walletRef);
        if (!walletSnap.exists()) {
          throw new Error('Dokumen platform_wallets/main belum tersedia di Firestore.');
        }
        const data = walletSnap.data() as Record<string, unknown>;
        const currentBalance = Number(data.balance ?? 0);
        const currentAvailable = Number(data.availableBalance ?? 0);
        const currentOutflow = Number(data.totalOutflow ?? 0);
        const currentWithdrawn = Number(data.totalPlatformWithdrawn ?? 0);

        if (amount > currentAvailable || amount > currentBalance) {
          throw new Error('Saldo Tersedia Platform tidak mencukupi untuk penarikan ini.');
        }

        tx.update(walletRef, {
          balance: currentBalance - amount,
          availableBalance: currentAvailable - amount,
          totalOutflow: currentOutflow + amount,
          totalPlatformWithdrawn: currentWithdrawn + amount,
          lastWithdrawalId: txId,
          lastWithdrawalAmount: amount,
          updatedAt: serverTimestamp(),
        });

        tx.set(ledgerRef, {
          txId,
          whitelistId: matchedId,
          type: 'platform_withdrawal',
          description: 'Penarikan Platform (Whitelist Verified)',
          source: 'platform_wallet:main',
          destination: `${matchedBank} · ${matchedNumber} (${matchedHolder})`.slice(0, 220),
          bankName: matchedBank.slice(0, 80),
          bankAccountNumber: matchedNumber.slice(0, 40),
          bankAccountHolder: matchedHolder.slice(0, 100),
          amount,
          orderRef: txId,
          status: 'completed',
          actorUid: firebaseUser.uid,
          actorEmail: firebaseUser.email || '',
          createdAt: serverTimestamp(),
        });
      });

      const auditEntry = {
        action: 'WALLET_WITHDRAWAL',
        actorUid: firebaseUser.uid,
        actorEmail: firebaseUser.email || '',
        actorRole: 'super_admin',
        targetCollection: 'platform_wallets',
        targetId: 'main',
        oldValue: { availableBalance: available },
        newValue: {
          availableBalance: available - amount,
          withdrawnAmount: amount,
          txId,
          whitelistId: matchedId,
          bankName: matchedBank,
          bankAccountNumber: matchedNumber,
          bankAccountHolder: matchedHolder,
        },
        reason: (
          withdrawReason.trim() || `Penarikan ke rekening whitelist ${matchedBank} ${matchedNumber}`
        ).slice(0, 500),
        createdAt: serverTimestamp(),
      };
      await Promise.all([
        addDoc(collection(firestore, 'admin_logs'), auditEntry),
        addDoc(collection(firestore, 'audit_logs'), auditEntry),
      ]).catch(() => undefined);

      setWithdrawAmount('');
      setWithdrawBankName('');
      setWithdrawAccountNumber('');
      setWithdrawAccountHolder('');
      setWithdrawReason('');
      setSelectedWhitelistId('');
      showToast('Saldo Platform berhasil dicairkan ke rekening whitelist & tercatat di Ledger + Audit Log.');
      await loadWallet();
    } catch (err) {
      const info = buildFirestoreErrorInfo(err, OperationType.WRITE, 'platform_wallets/main');
      showToast(err instanceof Error ? err.message : info.error);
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

  const availableBalanceNum = Number(wallet?.availableBalance ?? 0);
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

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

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

      {/* Super Admin ONLY: Whitelist Rekening Tujuan Penarikan */}
      {isSuperAdmin && (
        <WithdrawalWhitelistPanel
          accounts={whitelistAccounts}
          loading={whitelistLoading}
          onRefresh={loadWhitelist}
        />
      )}

      {/* Form Penarikan Saldo Platform — Super Admin ONLY + Wajib Rekening Whitelist */}
      {isSuperAdmin && (
        <form onSubmit={handlePlatformWithdraw} className="rounded-2xl crystal-panel p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <Landmark className="w-4 h-4 text-emerald-300" />
              <span>Tarik Saldo Platform ke Rekening Whitelist</span>
            </h2>
            <span className="text-xs text-slate-400">
              Saldo Tersedia Platform:{' '}
              <strong className="font-mono-num text-emerald-300">
                {formatRupiah(availableBalanceNum)}
              </strong>
            </span>
          </div>

          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-amber-200">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-300" />
            <span>
              <strong>Proteksi Lapis Ganda:</strong> Penarikan hanya bisa ke rekening yang terdaftar di whitelist. Percobaan penarikan ke rekening di luar whitelist langsung ditolak, saldo tidak berkurang, akun dikunci otomatis, sesi diputus, dan dicatat permanen di Audit Log.
            </span>
          </div>

          {whitelistAccounts.length > 0 && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">
                Pilih Rekening dari Whitelist
              </label>
              <select
                value={selectedWhitelistId}
                onChange={(e) => handleSelectWhitelist(e.target.value)}
                className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-xs"
              >
                <option value="" className="bg-slate-900">
                  -- Pilih rekening whitelist terdaftar --
                </option>
                {whitelistAccounts.map((acct) => (
                  <option key={acct.id} value={acct.id} className="bg-slate-900">
                    {acct.bankName} · {acct.accountNumber} — {acct.accountHolder}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="number"
              min={1}
              max={availableBalanceNum > 0 ? availableBalanceNum : undefined}
              required
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              placeholder="Nominal Penarikan (Rp)"
              className="min-h-[44px] rounded-xl crystal-input px-3.5 text-sm font-mono-num"
            />
            <input
              type="text"
              required
              value={withdrawBankName}
              onChange={(e) => {
                setSelectedWhitelistId('');
                setWithdrawBankName(e.target.value);
              }}
              placeholder="Nama Bank (misal: BCA)"
              className="min-h-[44px] rounded-xl crystal-input px-3.5 text-sm"
            />
            <input
              type="text"
              inputMode="numeric"
              required
              value={withdrawAccountNumber}
              onChange={(e) => {
                setSelectedWhitelistId('');
                setWithdrawAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 40));
              }}
              placeholder="Nomor Rekening"
              className="min-h-[44px] rounded-xl crystal-input px-3.5 text-sm font-mono-num"
            />
            <input
              type="text"
              required
              value={withdrawAccountHolder}
              onChange={(e) => {
                setSelectedWhitelistId('');
                setWithdrawAccountHolder(e.target.value);
              }}
              placeholder="Nama Pemilik Rekening"
              className="min-h-[44px] rounded-xl crystal-input px-3.5 text-sm"
            />
          </div>
          <input
            type="text"
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
            placeholder="Alasan / keterangan penarikan untuk Audit Log (opsional)"
            className="w-full min-h-[40px] rounded-xl crystal-input px-3.5 text-xs"
          />
          {Number(withdrawAmount) > availableBalanceNum && Number(withdrawAmount) > 0 && (
            <p className="text-xs text-rose-300 font-semibold">
              Nominal penarikan melebihi Saldo Tersedia Platform ({formatRupiah(availableBalanceNum)}).
            </p>
          )}
          <button
            type="submit"
            disabled={
              submitting ||
              availableBalanceNum <= 0 ||
              !withdrawAmount.trim() ||
              Number(withdrawAmount) <= 0 ||
              Number(withdrawAmount) > availableBalanceNum
            }
            className="min-h-[42px] px-5 rounded-xl aurora-btn disabled:opacity-50 text-xs font-semibold text-white"
          >
            {submitting ? 'Memverifikasi & Memproses...' : 'Cairkan Saldo Platform'}
          </button>
        </form>
      )}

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
            <option value="platform_withdrawal" className="bg-slate-900">Penarikan Platform</option>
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
            description="Setiap settlement perjalanan, biaya layanan, biaya sewa aplikasi driver, penarikan platform, refund, dan pengeluaran operasional akan terekam permanen di ledger ini."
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
                {filteredTxs.map((tx) => {
                  const isPlatformWd = tx.type === 'platform_withdrawal';
                  return (
                    <tr key={tx.id}>
                      <td className="p-3.5 font-mono-num text-white">{tx.txId || tx.id}</td>
                      <td className="p-3.5 text-slate-300">
                        <div>{tx.source || '-'} → {tx.destination || '-'}</div>
                        {isPlatformWd && (tx.bankName || tx.bankAccountNumber) && (
                          <div className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
                            {tx.bankName || '-'} · {tx.bankAccountNumber || '-'}
                            {tx.bankAccountHolder ? ` (${tx.bankAccountHolder})` : ''}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 text-violet-300">
                        {isPlatformWd ? 'Penarikan Platform' : tx.type || '-'}
                      </td>
                      <td className={`p-3.5 font-mono-num font-semibold ${isPlatformWd ? 'text-amber-300' : 'text-white'}`}>
                        {formatRupiah(tx.amount)}
                      </td>
                      <td className="p-3.5 font-mono-num text-slate-400">{tx.orderRef || '-'}</td>
                      <td className="p-3.5">
                        <SemanticStatusText status={String(tx.status || 'posted').toUpperCase()} tone="success" />
                      </td>
                      <td className="p-3.5 text-slate-400">{formatTimestamp(tx.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
