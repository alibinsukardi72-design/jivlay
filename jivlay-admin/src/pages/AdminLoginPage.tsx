import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAdminAuth } from '../state/AdminAuthContext';
import { AdminRole, ROLE_LABELS } from '../types/admin';

export const AdminLoginPage: React.FC = () => {
  const {
    firebaseReady,
    firebaseUser,
    adminProfile,
    mfaVerified,
    failedAttempts,
    lockUntilMs,
    enterDemoPreview,
    signInOfficer,
    signInOfficerGoogle,
    verifySecondFactor,
    bootstrapSuperAdmin,
    sendAdminPasswordReset,
    logoutOfficer,
  } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [demoRole, setDemoRole] = useState<AdminRole>('super_admin');
  const [bootstrapMode, setBootstrapMode] = useState(false);
  const [bootstrapKey, setBootstrapKey] = useState('');
  const [bootstrapName, setBootstrapName] = useState('Super Admin JIVLAY');
  const [forgotMode, setForgotMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (lockUntilMs <= Date.now()) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [lockUntilMs]);

  const remainingLockSec = Math.max(0, Math.ceil((lockUntilMs - nowMs) / 1000));
  const needsMfaStep = Boolean(firebaseUser && adminProfile && adminProfile.status === 'active' && !mfaVerified);
  const unauthorizedAccount = Boolean(firebaseUser && (!adminProfile || adminProfile.status !== 'active'));

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!firebaseReady) {
      enterDemoPreview(demoRole);
      return;
    }
    setSubmitting(true);
    try {
      await signInOfficer(email, password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke akun administrator.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await signInOfficerGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await verifySecondFactor(passcode, otpCode.trim() || undefined);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verifikasi Security Passcode / OTP gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await bootstrapSuperAdmin(bootstrapKey.trim(), bootstrapName.trim());
      setBootstrapMode(false);
      setInfoMsg('Super Admin berhasil diaktifkan. Masukkan Security Passcode untuk membuka Control Center.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bootstrap Super Admin gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await sendAdminPasswordReset(email);
      setInfoMsg('Tautan reset kata sandi telah dikirim ke email petugas terdaftar.');
      setForgotMode(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-screen h-[100dvh] desktop-os-wallpaper flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto admin-scroll flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[500px] rounded-2xl crystal-panel desktop-window-frame overflow-hidden">
          <div className="h-10 px-3.5 border-b border-white/10 bg-[#0b1026] flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <img src="/pwa-192x192.png" alt="JIVLAY ADMIN" className="w-4 h-4 rounded object-cover" />
              <span className="font-display text-xs font-semibold text-white truncate">
                JIVLAY ADMIN — Gerbang Autentikasi Petugas
              </span>
            </div>
            <span className="text-[10px] font-mono-num text-violet-300 shrink-0">DESKTOP OS</span>
          </div>
          <div className="p-6 sm:p-7 space-y-5">
        <div className="flex items-center gap-3.5">
          <img
            src="/pwa-192x192.png"
            alt="Logo JIVLAY ADMIN"
            className="w-12 h-12 rounded-2xl object-cover border border-violet-400/35 shrink-0"
          />
          <div>
            <h1 className="font-display text-xl font-bold tracking-wide aurora-gradient-text">
              JIVLAY ADMIN
            </h1>
            <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">
              GFly · UNIFIED CONTROL CENTER &amp; FINANCE
            </p>
          </div>
        </div>

        {/* 3-Layer Security Status */}
        <div className="grid grid-cols-3 gap-2 text-[10px]">
          <div className={`rounded-xl p-2.5 border ${firebaseUser ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200' : 'crystal-subtle text-slate-300'}`}>
            <p className="font-bold">1. Login Admin</p>
            <p className="text-slate-400 mt-0.5">{firebaseUser ? 'Terautentikasi' : 'Menunggu Login'}</p>
          </div>
          <div className={`rounded-xl p-2.5 border ${mfaVerified ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200' : 'crystal-subtle text-slate-300'}`}>
            <p className="font-bold">2. OTP / Passcode</p>
            <p className="text-slate-400 mt-0.5">{mfaVerified ? 'Terverifikasi' : 'Gerbang Lapis 2'}</p>
          </div>
          <div className={`rounded-xl p-2.5 border ${adminProfile?.status === 'active' ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200' : 'crystal-subtle text-slate-300'}`}>
            <p className="font-bold">3. Role &amp; Audit</p>
            <p className="text-slate-400 mt-0.5">{adminProfile ? ROLE_LABELS[adminProfile.role] : 'RBAC + Log'}</p>
          </div>
        </div>

        {/* Preview Demo Quick Access when Firebase is not connected */}
        {!firebaseReady && (
          <div className="rounded-2xl border border-violet-400/35 bg-violet-500/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Eye className="w-4 h-4 text-violet-300" />
                <span>Mode Preview Dashboard</span>
              </div>
              <span className="px-2 py-0.5 rounded bg-violet-500/30 border border-violet-300/40 font-mono-num text-[10px] font-bold text-white">
                DEMO
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Firebase belum terhubung di Preview. Buka seluruh 14 halaman Control Center dengan data simulasi berlabel <b className="text-white">DEMO</b>.
            </p>
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-slate-300">
                Pilih Peran Admin untuk Diuji:
              </label>
              <select
                value={demoRole}
                onChange={(e) => setDemoRole(e.target.value as AdminRole)}
                className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs"
              >
                {Object.entries(ROLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k} className="bg-slate-900">
                    {label} (DEMO)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => enterDemoPreview(demoRole)}
                className="w-full min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Masuk Dashboard Preview (DEMO)</span>
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
            <span>{infoMsg}</span>
          </div>
        )}

        {remainingLockSec > 0 && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100 font-mono-num">
            Akses terkunci sementara karena percobaan berulang. Tunggu {remainingLockSec} detik.
          </div>
        )}

        {unauthorizedAccount ? (
          <div className="space-y-4">
            <div className="rounded-2xl crystal-subtle p-4 space-y-2 border border-rose-500/40 bg-rose-500/10">
              <p className="text-base font-bold text-rose-200">Akses Ditolak - Hanya Admin</p>
              <p className="text-xs text-slate-200 leading-relaxed">
                Anda masuk sebagai <span className="text-white font-semibold">{firebaseUser?.email}</span>, namun
                akun ini bukan administrator aktif JIVLAY. Anda tetap berada di halaman <code className="text-violet-300">/admin</code>.
              </p>
            </div>

            {!bootstrapMode ? (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setBootstrapMode(true)}
                  className="w-full min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Aktivasi Super Admin Pertama</span>
                </button>
                <button
                  type="button"
                  onClick={() => void logoutOfficer()}
                  className="w-full min-h-[44px] rounded-xl crystal-subtle text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  Ganti Akun Petugas
                </button>
              </div>
            ) : (
              <form onSubmit={handleBootstrap} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nama Tampilan Super Admin</label>
                  <input
                    type="text"
                    required
                    value={bootstrapName}
                    onChange={(e) => setBootstrapName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl crystal-input px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Bootstrap Key (<code className="text-violet-300">BOOTSTRAP_SUPER_ADMIN_KEY</code>)
                  </label>
                  <input
                    type="password"
                    required
                    value={bootstrapKey}
                    onChange={(e) => setBootstrapKey(e.target.value)}
                    placeholder="Masukkan kunci rahasia server"
                    className="w-full min-h-[44px] rounded-xl crystal-input px-3.5 text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {submitting ? 'Memproses...' : 'Klaim Super Admin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBootstrapMode(false)}
                    className="min-h-[44px] px-4 rounded-xl crystal-subtle text-sm text-slate-300"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : needsMfaStep ? (
          <form onSubmit={handleMfaSubmit} className="space-y-4">
            <div className="rounded-2xl crystal-subtle p-3.5 space-y-1">
              <p className="text-xs text-slate-400">Petugas Terotentikasi</p>
              <p className="text-sm font-semibold text-white">{adminProfile?.displayName}</p>
              <p className="text-xs text-violet-300 font-mono-num">{adminProfile?.email}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Security Passcode Internal
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Masukkan passcode gerbang admin"
                  className="w-full min-h-[44px] rounded-xl crystal-input pl-10 pr-3.5 text-sm"
                />
              </div>
            </div>

            {adminProfile?.totpEnabled && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Kode Authenticator (6 Digit TOTP)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full min-h-[44px] rounded-xl crystal-input px-3.5 text-sm font-mono-num tracking-widest"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl aurora-btn text-sm font-semibold text-white disabled:opacity-50"
            >
              {submitting ? 'Memverifikasi Gerbang...' : 'Verifikasi & Buka Control Center'}
            </button>

            <button
              type="button"
              onClick={() => void logoutOfficer()}
              className="w-full min-h-[40px] rounded-xl crystal-subtle text-xs font-medium text-slate-300"
            >
              Batalkan &amp; Keluar
            </button>
          </form>
        ) : forgotMode ? (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Administrator</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@jivlay.com"
                  className="w-full min-h-[44px] rounded-xl crystal-input pl-10 pr-3.5 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{submitting ? 'Mengirim...' : 'Kirim Tautan Reset Password'}</span>
            </button>
            <button
              type="button"
              onClick={() => setForgotMode(false)}
              className="w-full min-h-[40px] rounded-xl crystal-subtle text-xs font-medium text-slate-300"
            >
              Kembali ke Login
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div className="pt-1 border-t border-white/10 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Login Admin (Email &amp; Password)
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Administrator</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required={firebaseReady}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alibinsukardi72@gmail.com"
                    className="w-full min-h-[44px] rounded-xl crystal-input pl-10 pr-3.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Kata Sandi</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required={firebaseReady}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full min-h-[44px] rounded-xl crystal-input pl-10 pr-3.5 text-sm"
                  />
                </div>
              </div>

              {failedAttempts > 0 && (
                <p className="text-xs text-amber-300 font-mono-num">
                  Percobaan gagal: {failedAttempts}/5 sebelum pembatasan 15 menit.
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || remainingLockSec > 0}
                className="w-full min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Mengautentikasi...' : firebaseReady ? 'Masuk ke Dasbor Admin' : 'Masuk Mode Preview (DEMO)'}
              </button>

              {firebaseReady && (
                <>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500">
                    <span className="h-px flex-1 bg-white/10" />
                    <span>atau masuk dengan akun Google admin</span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full min-h-[44px] rounded-xl crystal-subtle hover:bg-white/10 text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-violet-300" />
                    <span>{submitting ? 'Menghubungkan...' : 'Masuk dengan Google (Admin)'}</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setForgotMode(true)}
                className="text-xs text-violet-300 hover:text-violet-200 cursor-pointer"
              >
                Lupa Kata Sandi?
              </button>
              <span className="text-[11px] text-slate-500">Halaman Khusus /admin</span>
            </div>
          </form>
        )}
          </div>
        </div>
      </div>

      <footer className="h-[44px] shrink-0 desktop-taskbar px-4 flex items-center justify-between text-xs text-slate-300">
        <div className="flex items-center gap-3">
          <span className="font-display font-semibold text-white">JIVLAY ADMIN · Desktop Workstation</span>
          <a
            href="/"
            className="px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/10 text-[11px] text-violet-200 hover:bg-white/[0.12]"
          >
            ← Kembali ke Aplikasi JIVLAY
          </a>
        </div>
        <span className="font-mono-num text-[11px] text-slate-400">
          {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
        </span>
      </footer>
    </div>
  );
};
