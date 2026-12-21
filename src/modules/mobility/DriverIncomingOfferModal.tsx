import React from 'react';
import { Clock, MapPin, Navigation, Wallet, XCircle, Check } from 'lucide-react';
import { Avatar } from '../../components/shared/AppUI';
import { formatRupiah } from '../../data/demoData';
import { useApp } from '../../state/AppContext';

export const DriverIncomingOfferModal: React.FC = () => {
  const {
    incomingOrderOffer,
    driverProfile,
    acceptDriverOrder,
    dismissIncomingOrder,
    navigate,
  } = useApp();

  if (!incomingOrderOffer || !driverProfile.isOnline) {
    return null;
  }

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
      aria-label="Order Masuk"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/65 backdrop-blur-sm animate-[fadeIn_180ms_ease-out]"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#0d102b]/96 border border-emerald-400/35 shadow-[0_24px_64px_rgba(16,185,129,0.22)] overflow-hidden pb-safe sm:pb-0">
        <div className="p-4 sm:p-5 space-y-4">
          {/* Drag indicator on mobile */}
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <span>Order Masuk</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-200">{incomingOrderOffer.serviceType}</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Pesanan baru siap diambil
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-mono-num text-lg font-bold text-white">
                {formatRupiah(incomingOrderOffer.grossFare)}
              </p>
              <p className="font-mono-num text-[11px] text-emerald-300">
                Bersih {formatRupiah(incomingOrderOffer.driverNetIncome)}
              </p>
            </div>
          </div>

          {/* Customer Profile */}
          <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/[0.05] border border-white/[0.08]">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                user={{
                  name: incomingOrderOffer.customerName,
                  initials: incomingOrderOffer.customerName.slice(0, 2).toUpperCase(),
                  avatarUrl: incomingOrderOffer.customerPhotoUrl,
                  accentGradient: 'from-cyan-500 to-blue-500',
                }}
                size="md"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-white truncate">
                  {incomingOrderOffer.customerName}
                </p>
                <p className="text-xs text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5">
                  <Wallet className="w-3 h-3 text-emerald-300 shrink-0" />
                  <span className="font-semibold text-white">
                    {incomingOrderOffer.paymentMethod}
                    {incomingOrderOffer.paymentSubProvider
                      ? ` · ${incomingOrderOffer.paymentSubProvider}`
                      : ''}
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      incomingOrderOffer.paymentMethod === 'Tunai'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {incomingOrderOffer.paymentMethod === 'Tunai'
                      ? '(Tagih tunai)'
                      : '(Non-tunai)'}
                  </span>
                </p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-300 font-mono-num shrink-0">
              <p className="font-semibold text-white">{incomingOrderOffer.distanceKm} km</p>
              <p className="text-[11px] text-slate-400 flex items-center justify-end gap-1 mt-0.5">
                <Clock className="w-3 h-3" />
                <span>{incomingOrderOffer.etaMinutes} mnt</span>
              </p>
            </div>
          </div>

          {Number(incomingOrderOffer.surgePercent) > 0 && Number(incomingOrderOffer.surgeBonus) > 0 && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-100 text-center">
              Order Jam Sibuk +{incomingOrderOffer.surgePercent}% · Bonus{' '}
              {formatRupiah(Number(incomingOrderOffer.surgeBonus))}
            </div>
          )}

          {/* Pickup & Destination */}
          <div className="p-3.5 rounded-2xl bg-white/[0.04] space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <Navigation className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">Titik Penjemputan ({incomingOrderOffer.distanceToCustomerKm} km dari Anda)</p>
                <p className="text-sm text-white font-semibold leading-snug mt-0.5">
                  {incomingOrderOffer.pickupLabel}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 pt-2.5 border-t border-white/[0.07]">
              <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">Titik Tujuan</p>
                <p className="text-sm text-white font-semibold leading-snug mt-0.5">
                  {incomingOrderOffer.destinationLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Terima / Tolak Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => dismissIncomingOrder('declined')}
              className="min-h-[52px] rounded-2xl bg-white/[0.08] hover:bg-rose-500/20 border border-white/15 text-sm font-bold text-slate-100 flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
            >
              <XCircle className="w-4 h-4 text-rose-300" />
              <span>Tolak</span>
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="min-h-[52px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-sm font-bold text-slate-950 flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/30 transition-colors active:scale-[0.98]"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Terima</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
