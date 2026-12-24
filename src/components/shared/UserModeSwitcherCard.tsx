import React from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Bike,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';

interface UserModeSwitcherCardProps {
  compact?: boolean;
}

export const UserModeSwitcherCard: React.FC<UserModeSwitcherCardProps> = ({
  compact = false,
}) => {
  const {
    activeUserMode,
    switchUserMode,
    driverProfile,
    activeDriverOrder,
    currentUser,
    navigate,
  } = useApp();

  const verif = driverProfile.verificationStatus;
  const isDriverApproved = verif === 'approved';
  const isTripLocked = Boolean(activeDriverOrder);

  const verifLabel = {
    unregistered: 'Belum Terdaftar Partner',
    pending: 'Verifikasi Menunggu Admin',
    approved: driverProfile.isOnline ? 'Partner Terverifikasi · ONLINE' : 'Partner Terverifikasi · OFFLINE',
    rejected: 'Verifikasi Partner Ditolak',
  }[verif];

  if (compact) {
    return (
      <div className="rounded-2xl bg-[#0b0e24]/92 backdrop-blur-xl border border-white/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-2 min-w-0">
          <ArrowRightLeft className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-white truncate">
              {activeUserMode === 'driver' ? 'Mode Partner Aktif' : 'Mode Customer Aktif'}
            </p>
            {isTripLocked && (
              <p className="text-[10px] text-amber-300 truncate flex items-center gap-1">
                <Lock className="w-2.5 h-2.5 shrink-0" />
                <span>Pesanan aktif mengunci perpindahan mode</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-xl bg-white/[0.06] border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => switchUserMode('customer')}
            className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
              activeUserMode === 'customer'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm'
                : isTripLocked
                  ? 'text-slate-500 cursor-not-allowed'
                  : 'text-slate-300 hover:text-white'
            }`}
          >
            {isTripLocked && activeUserMode === 'driver' && <Lock className="w-3 h-3" />}
            <span>Customer</span>
          </button>
          <button
            type="button"
            onClick={() => switchUserMode('driver')}
            className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${
              activeUserMode === 'driver'
                ? 'bg-gradient-to-r from-pink-500 via-violet-600 to-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <span>Partner</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Pengalih Mode Customer dan Partner JIVLAY"
      className="rounded-3xl crystal-glass aurora-border-glow p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-cyan-300 shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              Satu Akun JIVLAY · Dua Peran
            </span>
          </div>
          <p className="font-display text-sm sm:text-base font-bold text-white truncate">
            {currentUser.name}{' '}
            <span className="text-xs font-normal text-slate-300">
              ({activeUserMode === 'driver' ? 'Sedang di Mode Partner' : 'Sedang di Mode Customer'})
            </span>
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-xl border ${
            verif === 'approved'
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : verif === 'pending'
                ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                : verif === 'rejected'
                  ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                  : 'bg-white/[0.06] border-white/15 text-slate-300'
          }`}
        >
          {verif === 'approved' ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : verif === 'pending' ? (
            <Clock className="w-3.5 h-3.5" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5" />
          )}
          <span>{verifLabel}</span>
        </span>
      </div>

      {/* Mode Switcher Segmented Control */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#070a1d]/75 border border-white/10">
        <button
          type="button"
          onClick={() => switchUserMode('customer')}
          className={`min-h-[48px] px-3 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-all ${
            activeUserMode === 'customer'
              ? 'bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600 text-white shadow-[0_8px_24px_rgba(34,211,238,0.28)]'
              : isTripLocked
                ? 'bg-white/[0.03] text-slate-500 border border-white/[0.06] cursor-not-allowed'
                : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          {isTripLocked && activeUserMode === 'driver' ? (
            <Lock className="w-4 h-4 text-amber-300 shrink-0" />
          ) : (
            <MapPin className="w-4 h-4 shrink-0" />
          )}
          <span>Mode Customer</span>
        </button>

        <button
          type="button"
          onClick={() => switchUserMode('driver')}
          className={`min-h-[48px] px-3 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-all ${
            activeUserMode === 'driver'
              ? 'bg-gradient-to-r from-pink-500 via-violet-600 to-blue-600 text-white shadow-[0_8px_24px_rgba(236,72,153,0.3)]'
              : !isDriverApproved
                ? 'bg-white/[0.03] text-slate-400 border border-white/[0.06]'
                : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
          }`}
        >
          {!isDriverApproved ? (
            <Lock className="w-4 h-4 text-pink-300 shrink-0" />
          ) : (
            <Bike className="w-4 h-4 shrink-0" />
          )}
          <span>Mode Partner</span>
        </button>
      </div>

      {/* Contextual Security Guard Hints */}
      {isTripLocked && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 flex items-center gap-2 text-[11px] text-amber-100">
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-300" />
          <span>
            Pesanan Partner atas nama <strong>{activeDriverOrder?.customerName}</strong> sedang berjalan. Mode Customer dikunci hingga trip selesai atau dibatalkan secara sah.
          </span>
        </div>
      )}

      {!isDriverApproved && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 text-[11px] text-slate-300">
          <span>
            {verif === 'unregistered'
              ? 'Akun belum terdaftar sebagai Partner. Daftar pakai akun JIVLAY yang sama tanpa buat akun baru.'
              : verif === 'pending'
                ? 'Pendaftaran Partner sedang ditinjau Admin. Mode Partner terbuka otomatis setelah disetujui.'
                : `Verifikasi ditolak: ${driverProfile.rejectionReason || 'Perbaiki dokumen Partner Anda.'}`}
          </span>
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-driver-register' })}
            className="min-h-[34px] px-3 rounded-lg aurora-cta text-[11px] font-bold text-white shrink-0"
          >
            {verif === 'pending' ? 'Lihat Status Verifikasi' : 'Daftar / Lengkapi Partner'}
          </button>
        </div>
      )}
    </section>
  );
};
