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
      <div className="w-full bg-[#080a1c] border-y border-white/[0.12] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ArrowRightLeft className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-white break-words">
              {activeUserMode === 'driver' ? 'Mode Partner Aktif' : 'Mode Customer Aktif'}
            </p>
            {isTripLocked && (
              <p className="text-[10px] text-amber-300 flex items-center gap-1 break-words">
                <Lock className="w-2.5 h-2.5 shrink-0" />
                <span>Pesanan aktif mengunci perpindahan mode</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center border border-white/[0.16] rounded-md overflow-hidden shrink-0">
          <button
            type="button"
            onClick={() => switchUserMode('customer')}
            className={`min-h-[34px] px-3 text-[11px] font-bold flex items-center gap-1 transition-colors ${
              activeUserMode === 'customer'
                ? 'bg-violet-700 text-white'
                : isTripLocked
                  ? 'text-slate-500 cursor-not-allowed bg-[#080a1c]'
                  : 'text-slate-300 hover:text-white bg-[#080a1c]'
            }`}
          >
            {isTripLocked && activeUserMode === 'driver' && <Lock className="w-3 h-3" />}
            <span>Customer</span>
          </button>
          <button
            type="button"
            onClick={() => switchUserMode('driver')}
            className={`min-h-[34px] px-3 text-[11px] font-bold flex items-center gap-1 border-l border-white/[0.16] transition-colors ${
              activeUserMode === 'driver'
                ? 'bg-violet-700 text-white'
                : 'text-slate-300 hover:text-white bg-[#080a1c]'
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
      className="w-full bg-[#080a1c] border-b border-white/[0.12] px-4 py-4 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-cyan-300 shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              Satu Akun JIVLAY · Dua Peran
            </span>
          </div>
          <p className="font-display text-sm sm:text-base font-bold text-white break-words">
            {currentUser.name}{' '}
            <span className="text-xs font-normal text-slate-300">
              ({activeUserMode === 'driver' ? 'Sedang di Mode Partner' : 'Sedang di Mode Customer'})
            </span>
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
            verif === 'approved'
              ? 'text-emerald-300'
              : verif === 'pending'
                ? 'text-amber-300'
                : verif === 'rejected'
                  ? 'text-rose-300'
                  : 'text-slate-300'
          }`}
        >
          {verif === 'approved' ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : verif === 'pending' ? (
            <Clock className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{verifLabel}</span>
        </span>
      </div>

      {/* Mode Switcher Segmented Control */}
      <div className="grid grid-cols-2 border border-white/[0.16] rounded-md overflow-hidden">
        <button
          type="button"
          onClick={() => switchUserMode('customer')}
          className={`min-h-[46px] px-3 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-colors ${
            activeUserMode === 'customer'
              ? 'bg-violet-700 text-white'
              : isTripLocked
                ? 'bg-[#080a1c] text-slate-500 cursor-not-allowed'
                : 'bg-[#080a1c] text-slate-300 hover:bg-white/[0.06] hover:text-white'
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
          className={`min-h-[46px] px-3 border-l border-white/[0.16] flex items-center justify-center gap-2 text-xs sm:text-sm font-bold transition-colors ${
            activeUserMode === 'driver'
              ? 'bg-violet-700 text-white'
              : !isDriverApproved
                ? 'bg-[#080a1c] text-slate-400 hover:bg-white/[0.05]'
                : 'bg-[#080a1c] text-slate-300 hover:bg-white/[0.06] hover:text-white'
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
        <div className="border-t border-white/[0.10] pt-3 flex items-start gap-2 text-[11px] text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-300 mt-0.5" />
          <span>
            Pesanan Partner atas nama <strong>{activeDriverOrder?.customerName}</strong> sedang berjalan. Mode Customer dikunci hingga trip selesai atau dibatalkan secara sah.
          </span>
        </div>
      )}

      {!isDriverApproved && (
        <div className="border-t border-white/[0.10] pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <span className="break-words">
            {verif === 'unregistered'
              ? 'Akun belum terdaftar sebagai Partner. Daftar pakai akun JIVLAY yang sama tanpa buat akun baru.'
              : verif === 'pending'
                ? 'Pendaftaran Partner sedang ditinjau Admin. Mode Partner terbuka otomatis setelah disetujui.'
                : `Verifikasi ditolak: ${driverProfile.rejectionReason || 'Perbaiki dokumen Partner Anda.'}`}
          </span>
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-driver-register' })}
            className="min-h-[36px] px-3.5 rounded-md bg-violet-700 hover:bg-violet-600 text-[11px] font-bold text-white shrink-0"
          >
            {verif === 'pending' ? 'Lihat Status Verifikasi' : 'Daftar / Lengkapi Partner'}
          </button>
        </div>
      )}
    </section>
  );
};
