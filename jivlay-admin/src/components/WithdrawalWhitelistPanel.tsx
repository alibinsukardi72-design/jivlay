import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { formatTimestamp } from './AdminUI';
import { useAdminAuth } from '../state/AdminAuthContext';
import { WithdrawalWhitelistDoc } from '../types/admin';

interface WithdrawalWhitelistPanelProps {
  accounts: WithdrawalWhitelistDoc[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

interface WhitelistConfigStatus {
  fonnteConfigured: boolean;
  whatsappConfigured: boolean;
  maskedWhatsapp: string | null;
}

export const WithdrawalWhitelistPanel: React.FC<WithdrawalWhitelistPanelProps> = ({
  accounts,
  loading,
  onRefresh,
}) => {
  const { adminProfile, customClaimRole, firebaseUser, forceLockCurrentSession, showToast } =
    useAdminAuth();

  const effectiveRole = customClaimRole || adminProfile?.role;
  const isSuperAdmin = effectiveRole === 'super_admin' && adminProfile?.status === 'active';

  const [configStatus, setConfigStatus] = useState<WhitelistConfigStatus | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'update'>('add');
  const [editingId, setEditingId] = useState<string>('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [reason, setReason] = useState('');

  // OTP step state — OTP code is NEVER generated on client or displayed on screen
  const [otpStep, setOtpStep] = useState<'form' | 'verify'>('form');
  const [challengeId, setChallengeId] = useState('');
  const [maskedTarget, setMaskedTarget] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [expiresAtMs, setExpiresAtMs] = useState(0);
  const [cooldownUntilMs, setCooldownUntilMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<WithdrawalWhitelistDoc | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  const fetchConfigStatus = useCallback(async () => {
    if (!isSuperAdmin || !firebaseUser) return;
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/whitelist/config', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        locked?: boolean;
        message?: string;
        fonnteConfigured?: boolean;
        whatsappConfigured?: boolean;
        maskedWhatsapp?: string | null;
      };
      if (data.locked) {
        await forceLockCurrentSession(data.message || 'Akun dikunci oleh sistem keamanan.');
        return;
      }
      if (res.ok && data.ok) {
        setConfigStatus({
          fonnteConfigured: Boolean(data.fonnteConfigured),
          whatsappConfigured: Boolean(data.whatsappConfigured),
          maskedWhatsapp: data.maskedWhatsapp || null,
        });
      }
    } catch {
      // Keep banner silent on transient failure
    }
  }, [firebaseUser, forceLockCurrentSession, isSuperAdmin]);

  useEffect(() => {
    void fetchConfigStatus();
  }, [fetchConfigStatus]);

  useEffect(() => {
    if (!modalOpen || (expiresAtMs === 0 && cooldownUntilMs === 0)) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntilMs, expiresAtMs, modalOpen]);

  // Strict UI guard: completely hidden from Moderators and all non-Super Admins
  if (!isSuperAdmin) return null;

  const openAddModal = () => {
    setModalMode('add');
    setEditingId('');
    setBankName('');
    setAccountNumber('');
    setAccountHolder('');
    setReason('');
    setOtpStep('form');
    setChallengeId('');
    setMaskedTarget('');
    setOtpCode('');
    setExpiresAtMs(0);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (acct: WithdrawalWhitelistDoc) => {
    setModalMode('update');
    setEditingId(acct.id);
    setBankName(acct.bankName || '');
    setAccountNumber(acct.accountNumber || '');
    setAccountHolder(acct.accountHolder || '');
    setReason('');
    setOtpStep('form');
    setChallengeId('');
    setMaskedTarget('');
    setOtpCode('');
    setExpiresAtMs(0);
    setFormError(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (busy) return;
    setModalOpen(false);
    setOtpCode('');
    setChallengeId('');
    setFormError(null);
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!firebaseUser) {
      setFormError('Sesi Super Admin belum aktif.');
      return;
    }
    const cleanBank = bankName.trim();
    const cleanNum = accountNumber.replace(/\D/g, '');
    const cleanHolder = accountHolder.trim();
    if (cleanBank.length < 2 || cleanNum.length < 4 || cleanHolder.length < 2) {
      setFormError('Nama bank, nomor rekening (min. 4 digit), dan nama pemilik wajib diisi lengkap.');
      return;
    }

    setBusy(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/whitelist/otp/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode: modalMode,
          whitelistId: modalMode === 'update' ? editingId : undefined,
          bankName: cleanBank,
          accountNumber: cleanNum,
          accountHolder: cleanHolder,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        locked?: boolean;
        challengeId?: string;
        maskedWhatsapp?: string;
        expiresInSec?: number;
        cooldownSec?: number;
        retryAfterSec?: number;
        message?: string;
      };
      if (data.locked) {
        setModalOpen(false);
        await forceLockCurrentSession(data.message || 'Akun dikunci oleh sistem keamanan.');
        return;
      }
      if (!res.ok || !data.ok || !data.challengeId) {
        if (data.retryAfterSec) {
          setCooldownUntilMs(Date.now() + data.retryAfterSec * 1000);
        }
        setFormError(data.message || 'Gagal mengirim OTP ke WhatsApp Super Admin.');
        return;
      }

      setChallengeId(data.challengeId);
      setMaskedTarget(data.maskedWhatsapp || '');
      setExpiresAtMs(Date.now() + (data.expiresInSec || 300) * 1000);
      setCooldownUntilMs(Date.now() + (data.cooldownSec || 60) * 1000);
      setOtpCode('');
      setOtpStep('verify');
      showToast(data.message || 'Kode OTP dikirim ke WhatsApp Super Admin.');
    } catch {
      setFormError('Gagal menghubungi server untuk mengirim OTP WhatsApp.');
    } finally {
      setBusy(false);
    }
  };

  const handleCommitWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!firebaseUser) {
      setFormError('Sesi Super Admin belum aktif.');
      return;
    }
    const cleanOtp = otpCode.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setFormError('Masukkan 6 digit kode OTP dari WhatsApp Super Admin.');
      return;
    }

    setBusy(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/whitelist/commit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          challengeId,
          otpCode: cleanOtp,
          mode: modalMode,
          whitelistId: modalMode === 'update' ? editingId : undefined,
          bankName: bankName.trim(),
          accountNumber: accountNumber.replace(/\D/g, ''),
          accountHolder: accountHolder.trim(),
          reason: reason.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        locked?: boolean;
        message?: string;
      };
      if (data.locked) {
        setModalOpen(false);
        await forceLockCurrentSession(data.message || 'Akun dikunci oleh sistem keamanan.');
        return;
      }
      if (!res.ok || !data.ok) {
        setFormError(data.message || 'Verifikasi OTP gagal. Rekening tidak disimpan.');
        return;
      }

      setModalOpen(false);
      setOtpCode('');
      setChallengeId('');
      showToast(data.message || 'Rekening whitelist berhasil diperbarui.');
      await onRefresh();
    } catch {
      setFormError('Gagal memverifikasi OTP ke server.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget || !firebaseUser) return;
    if (deleteReason.trim().length < 3) {
      showToast('Alasan penghapusan rekening wajib diisi (minimal 3 karakter).');
      return;
    }

    setDeleteBusy(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/whitelist/delete', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          whitelistId: deleteTarget.id,
          reason: deleteReason.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        locked?: boolean;
        message?: string;
      };
      if (data.locked) {
        setDeleteTarget(null);
        await forceLockCurrentSession(data.message || 'Akun dikunci oleh sistem keamanan.');
        return;
      }
      if (!res.ok || !data.ok) {
        showToast(data.message || 'Gagal menghapus rekening whitelist.');
        return;
      }
      setDeleteTarget(null);
      setDeleteReason('');
      showToast(data.message || 'Rekening dihapus dari whitelist & dicatat di Audit Log.');
      await onRefresh();
    } catch {
      showToast('Gagal menghubungi server untuk menghapus rekening.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const expiresRemainingSec = Math.max(0, Math.ceil((expiresAtMs - nowMs) / 1000));
  const cooldownRemainingSec = Math.max(0, Math.ceil((cooldownUntilMs - nowMs) / 1000));
  const readyForOtp =
    configStatus?.fonnteConfigured && configStatus?.whatsappConfigured;

  return (
    <section className="rounded-2xl crystal-panel p-5 space-y-4 border border-emerald-500/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm sm:text-base font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span>Whitelist Rekening Tujuan Penarikan (Super Admin Only)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Penarikan saldo HANYA diizinkan ke rekening terdaftar di bawah ({accounts.length} rekening aktif, tanpa batas jumlah). Tambah/ganti wajib OTP WhatsApp Super Admin.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Rekening Whitelist</span>
        </button>
      </div>

      {configStatus && !readyForOtp && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
          <div>
            <strong>Konfigurasi OTP WhatsApp belum lengkap di server Secrets:</strong>{' '}
            {!configStatus.fonnteConfigured && 'FONNTE_TOKEN belum diisi. '}
            {!configStatus.whatsappConfigured && 'SUPER_ADMIN_WHATSAPP_NUMBER belum diisi (format 628xxxxxxxxxx). '}
            Tanpa konfigurasi ini, penambahan atau penggantian rekening whitelist ditolak otomatis (kode OTP tidak pernah ditampilkan di layar).
          </div>
        </div>
      )}

      {configStatus && readyForOtp && (
        <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-200">
          <Lock className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
          <span>
            OTP WhatsApp aktif &amp; terkunci ke nomor Super Admin{' '}
            <strong className="font-mono-num">{configStatus.maskedWhatsapp}</strong> (berlaku 5 menit, sekali pakai).
          </span>
        </div>
      )}

      {loading ? (
        <div className="text-xs text-slate-400 py-4">Memuat daftar rekening whitelist...</div>
      ) : accounts.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-300">
          Belum ada rekening di whitelist. Semua penarikan saldo akan ditolak otomatis sampai minimal satu rekening ditambahkan dengan verifikasi OTP WhatsApp Super Admin.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400 bg-white/[0.03]">
              <tr>
                <th className="p-3">Bank</th>
                <th className="p-3">Nomor Rekening</th>
                <th className="p-3">Nama Pemilik</th>
                <th className="p-3">Status</th>
                <th className="p-3">Terakhir Diperbarui</th>
                <th className="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {accounts.map((acct) => (
                <tr key={acct.id}>
                  <td className="p-3 font-semibold text-white">{acct.bankName}</td>
                  <td className="p-3 font-mono-num text-emerald-300">{acct.accountNumber}</td>
                  <td className="p-3 text-slate-200">{acct.accountHolder}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      {acct.active ? 'Aktif (OTP Verified)' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="p-3 text-slate-400">
                    {formatTimestamp(acct.updatedAt || acct.createdAt)}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(acct)}
                        className="px-2.5 py-1.5 rounded-lg crystal-subtle text-[11px] font-semibold text-slate-200 hover:text-white flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Ganti</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(acct);
                          setDeleteReason('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Whitelist Modal (2-Step WhatsApp OTP) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl crystal-panel border border-white/15 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-300" />
                <span>
                  {modalMode === 'add'
                    ? 'Tambah Rekening Whitelist'
                    : 'Ganti Rekening Whitelist'}
                </span>
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={busy}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 p-3 text-xs text-rose-200 font-medium">
                {formError}
              </div>
            )}

            {otpStep === 'form' ? (
              <form onSubmit={handleRequestOtp} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Nama Bank</label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Contoh: BCA / Mandiri / BRI"
                    className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">Nomor Rekening</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 40))}
                    placeholder="Hanya angka (tanpa spasi/strip)"
                    className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-sm font-mono-num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">
                    Nama Pemilik Rekening
                  </label>
                  <input
                    type="text"
                    required
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    placeholder="Sesuai buku tabungan / rekening"
                    className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">
                    Alasan / Catatan Audit Log (opsional)
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Contoh: Rekening operasional utama PT JIVLAY"
                    className="w-full min-h-[40px] rounded-xl crystal-input px-3.5 text-xs"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Kode OTP 6 digit akan dikirim langsung ke WhatsApp Super Admin dan tidak akan pernah ditampilkan di layar ini.
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={busy}
                    className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-slate-200"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy || cooldownRemainingSec > 0}
                    className="min-h-[40px] px-4 rounded-xl aurora-btn disabled:opacity-50 text-xs font-semibold text-white"
                  >
                    {busy
                      ? 'Mengirim OTP...'
                      : cooldownRemainingSec > 0
                        ? `Tunggu ${cooldownRemainingSec}d`
                        : 'Kirim OTP ke WhatsApp'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCommitWithOtp} className="space-y-3">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-200 space-y-1">
                  <div className="font-semibold">
                    OTP dikirim ke WhatsApp Super Admin ({maskedTarget})
                  </div>
                  <div className="text-[11px] text-emerald-300/90 font-mono-num">
                    Target: {bankName} · {accountNumber} ({accountHolder})
                  </div>
                  <div className="text-[11px] text-amber-200">
                    Sisa waktu berlaku: {Math.floor(expiresRemainingSec / 60)}:
                    {String(expiresRemainingSec % 60).padStart(2, '0')} · Sekali pakai
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300">
                    Masukkan 6 Digit Kode OTP dari WhatsApp
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="••••••"
                    className="w-full min-h-[46px] rounded-xl crystal-input px-3.5 text-center text-lg tracking-[0.5em] font-mono-num"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('form');
                      setOtpCode('');
                      setFormError(null);
                    }}
                    disabled={busy}
                    className="text-xs font-semibold text-slate-300 hover:text-white underline"
                  >
                    Ubah Data / Kirim Ulang
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={busy}
                      className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-slate-200"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={busy || otpCode.length !== 6 || expiresRemainingSec === 0}
                      className="min-h-[40px] px-4 rounded-xl aurora-btn disabled:opacity-50 text-xs font-semibold text-white"
                    >
                      {busy ? 'Memverifikasi...' : 'Verifikasi & Simpan'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmDelete}
            className="w-full max-w-md rounded-2xl crystal-panel border border-rose-500/30 p-5 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Hapus Rekening dari Whitelist?</span>
            </h3>
            <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-slate-200 space-y-0.5 font-mono-num">
              <div className="font-semibold text-white">{deleteTarget.bankName}</div>
              <div className="text-emerald-300">{deleteTarget.accountNumber}</div>
              <div>{deleteTarget.accountHolder}</div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300">
                Alasan Penghapusan (Wajib untuk Audit Log Permanen)
              </label>
              <input
                type="text"
                required
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Contoh: Rekening sudah ditutup / tidak digunakan"
                className="w-full min-h-[42px] rounded-xl crystal-input px-3.5 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteBusy}
                className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-slate-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={deleteBusy || deleteReason.trim().length < 3}
                className="min-h-[40px] px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white"
              >
                {deleteBusy ? 'Menghapus...' : 'Hapus Rekening'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
