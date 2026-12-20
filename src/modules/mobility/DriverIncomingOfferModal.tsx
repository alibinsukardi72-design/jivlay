import React from 'react';
import { Clock, MapPin, Navigation, Sparkles, Wallet, XCircle } from 'lucide-react';
import { Avatar } from '../../components/shared/AppUI';
import { formatRupiah } from '../../data/demoData';
import { useApp } from '../../state/AppContext';

export const DriverIncomingOfferModal: React.FC = () => {
  const {
    incomingOrderOffer,
    incomingOrderSecondsLeft,
    driverProfile,
    acceptDriverOrder,
    dismissIncomingOrder,
    navigate,
  } = useApp();

  if (!incomingOrderOffer || !driverProfile.isOnline) {
    return null;
  }

  const progressPct = Math.max(0, Math.min(100, (incomingOrderSecondsLeft / 20) * 100));

  const handleAccept = () => {
    const ok = acceptDriverOrder(incomingOrderOffer.id);
    if (ok) {
      navigate({ screen: 'mobility-driver-active' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notifikasi Pesanan Masuk Driver"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/65 backdrop-blur-sm animate-[fadeIn_180ms_ease-out]"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0d102b]/95 border border-violet-400/40 shadow-[0_24px_64px_rgba(6,182,212,0.28)] overflow-hidden pb-safe sm:pb-0">
        {/* Countdown Progress Bar */}
        <div className="h-1.5 w-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-violet-500 to-pink-500 transition-[width] duration-700 ease-linear"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Header with Countdown & Simulation Label */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold text-cyan-300">
                <span>PESANAN MASUK</span>
                <span aria-hidden="true">·</span>
                <span>{incomingOrderOffer.serviceType}</span>
                {incomingOrderOffer.isSimulation && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      SIMULASI
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Status: ORDER_RECEIVED · Kunci otomatis saat diterima
              </p>
            </div>

            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-pink-500/25 to-cyan-500/25 border border-pink-400/40 flex flex-col items-center justify-center shrink-0">
              <span className="font-mono-num text-sm font-extrabold text-white leading-none">
                {incomingOrderSecondsLeft}
              </span>
              <span className="text-[9px] text-slate-300 leading-none mt-0.5">dtk</span>
            </div>
          </div>

          {/* Customer Profile & Fare */}
          <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/[0.05] border border-white/[0.08]">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                user={{
                  name: incomingOrderOffer.customerName,
                  initials: incomingOrderOffer.customerName.slice(0, 2).toUpperCase(),
                  avatarUrl: incomingOrderOffer.customerPhotoUrl,
                  accentGradient: 'from-cyan-500 to-violet-500',
                }}
                size="md"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white truncate">
                  {incomingOrderOffer.customerName}
                </p>
                <p className="text-xs text-slate-300 truncate">
                  {incomingOrderOffer.paymentMethod}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono-num text-base font-extrabold aurora-text">
                {formatRupiah(incomingOrderOffer.grossFare)}
              </p>
              <p className="font-mono-num text-[11px] text-emerald-300">
                Bersih {formatRupiah(incomingOrderOffer.driverNetIncome)}
              </p>
            </div>
          </div>

          {Number(incomingOrderOffer.surgePercent) > 0 && Number(incomingOrderOffer.surgeBonus) > 0 && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-100 text-center">
              Order Jam Sibuk +{incomingOrderOffer.surgePercent}% - Bonus{' '}
              {formatRupiah(Number(incomingOrderOffer.surgeBonus))}
            </div>
          )}

          {/* Pickup & Destination */}
          <div className="p-3.5 rounded-2xl bg-white/[0.04] space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Navigation className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">Lokasi Penjemputan</p>
                <p className="text-white font-semibold leading-snug">
                  {incomingOrderOffer.pickupLabel}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 pt-2 border-t border-white/[0.07]">
              <MapPin className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">Lokasi Tujuan</p>
                <p className="text-white font-semibold leading-snug">
                  {incomingOrderOffer.destinationLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Distance & Duration Metrics */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-white/[0.04]">
              <p className="text-[10px] text-slate-400">Ke Customer</p>
              <p className="font-mono-num text-xs font-bold text-cyan-300 mt-0.5">
                {incomingOrderOffer.distanceToCustomerKm} km
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/[0.04]">
              <p className="text-[10px] text-slate-400">Jarak Trip</p>
              <p className="font-mono-num text-xs font-bold text-white mt-0.5">
                {incomingOrderOffer.distanceKm} km
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-white/[0.04]">
              <p className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3" />
                <span>Estimasi</span>
              </p>
              <p className="font-mono-num text-xs font-bold text-violet-300 mt-0.5">
                {incomingOrderOffer.etaMinutes} mnt
              </p>
            </div>
          </div>

          {/* Payment indicator */}
          <div className="flex items-center justify-between text-xs text-slate-300 px-1">
            <span className="flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-violet-300" />
              <span>Metode Pembayaran</span>
            </span>
            <span className="font-semibold text-white">{incomingOrderOffer.paymentMethod}</span>
          </div>

          {/* Accept / Decline CTA */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => dismissIncomingOrder('declined')}
              className="min-h-[48px] rounded-2xl bg-white/[0.07] hover:bg-rose-500/20 border border-white/15 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
            >
              <XCircle className="w-4 h-4 text-rose-300" />
              <span>TOLAK PESANAN</span>
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="min-h-[48px] rounded-2xl aurora-cta text-xs font-extrabold text-white shadow-lg shadow-violet-500/30 active:scale-[0.98] transition-transform"
            >
              TERIMA PESANAN
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
