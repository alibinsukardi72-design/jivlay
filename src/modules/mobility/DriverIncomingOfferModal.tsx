import React, { useEffect, useRef, useState } from 'react';
import { Clock, Lock, MapPin, Navigation, Wallet, XCircle, Check } from 'lucide-react';
import { Avatar } from '../../components/shared/AppUI';
import { formatRupiah } from '../../data/demoData';
import { useApp } from '../../state/AppContext';
import {
  startIncomingOrderAlertLoop,
  stopIncomingOrderAlertLoop,
} from '../../utils/jivlaySound';
import { InsufficientBalanceModal } from './InsufficientBalanceModal';

export const DriverIncomingOfferModal: React.FC = () => {
  const {
    incomingOrderOffer,
    driverProfile,
    settings,
    acceptDriverOrder,
    dismissIncomingOrder,
    navigate,
  } = useApp();

  const [balancePopupOpen, setBalancePopupOpen] = useState(false);
  const alertStartedRef = useRef(false);

  const isVisible = Boolean(incomingOrderOffer && driverProfile.isOnline);
  const orderId = incomingOrderOffer?.id ?? null;

  useEffect(() => {
    if (!isVisible || !orderId || !settings.notifPartnerOrderIncoming) {
      if (alertStartedRef.current) {
        alertStartedRef.current = false;
        stopIncomingOrderAlertLoop(true);
      }
      return;
    }
    alertStartedRef.current = true;
    startIncomingOrderAlertLoop({
      soundEnabled: true,
      vibrateEnabled: true,
      allowInSilentMode: settings.notifPartnerOrderIncomingSilentOverride,
      soundId: settings.notifMobilitySoundId,
    });
    return () => {
      if (alertStartedRef.current) {
        alertStartedRef.current = false;
        stopIncomingOrderAlertLoop(true);
      }
    };
  }, [
    isVisible,
    orderId,
    settings.notifPartnerOrderIncoming,
    settings.notifPartnerOrderIncomingSilentOverride,
    settings.notifMobilitySoundId,
  ]);

  if (!incomingOrderOffer || !driverProfile.isOnline) {
    return null;
  }

  const requiredCommission = Math.max(
    0,
    Math.round(
      incomingOrderOffer.platformFee > 0
        ? incomingOrderOffer.platformFee
        : incomingOrderOffer.grossFare * Math.max(0, incomingOrderOffer.platformFeeRate || 0.08)
    )
  );
  const currentBalance = Math.max(0, Math.floor(driverProfile.availableBalance));
  const bonusBalance = Math.max(0, Math.floor(driverProfile.bonusBalance ?? 0));
  const isInsufficient = currentBalance < requiredCommission;
  const commPct = Number(((incomingOrderOffer.platformFeeRate || 0.08) * 100).toFixed(2));

  const handleAccept = () => {
    if (isInsufficient) {
      setBalancePopupOpen(true);
      return;
    }
    const ok = acceptDriverOrder(incomingOrderOffer.id);
    if (ok) {
      alertStartedRef.current = false;
      stopIncomingOrderAlertLoop(true);
      navigate({ screen: 'mobility-driver-active' });
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Order Masuk"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 animate-[fadeIn_180ms_ease-out]"
      >
        <div className="w-full sm:max-w-md bg-[#080a1c] border-t sm:border border-white/[0.14] overflow-hidden pb-safe sm:pb-0">
          <div className="divide-y divide-white/[0.10]">
            {/* Header */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-1.5 text-xs font-bold text-emerald-300">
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
                <p className="font-mono-num text-[11px] text-amber-300">
                  Komisi {commPct}%: {formatRupiah(requiredCommission)}
                </p>
              </div>
            </div>

            {/* Customer Profile */}
            <div className="px-4 py-3 flex items-center justify-between gap-3">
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
                  <p className="font-display text-sm font-bold text-white leading-snug break-words">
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
                      className={`text-[11px] font-bold ${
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
              <div className="px-4 py-2.5 border-l-2 border-l-amber-400 text-xs font-semibold text-amber-100">
                Order Jam Sibuk +{incomingOrderOffer.surgePercent}% · Bonus{' '}
                {formatRupiah(Number(incomingOrderOffer.surgeBonus))}
              </div>
            )}

            {/* Pickup & Destination */}
            <div className="px-4 py-3.5 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Navigation className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400">Titik Penjemputan ({incomingOrderOffer.distanceToCustomerKm} km dari Anda)</p>
                  <p className="text-sm text-white font-semibold leading-snug mt-0.5">
                    {incomingOrderOffer.pickupLabel}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 pt-2.5 border-t border-white/[0.10]">
                <MapPin className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400">Titik Tujuan</p>
                  <p className="text-sm text-white font-semibold leading-snug mt-0.5">
                    {incomingOrderOffer.destinationLabel}
                  </p>
                </div>
              </div>
            </div>

            {/* Terima / Tolak Buttons — per-order balance lock on Terima only */}
            <div className="px-4 py-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  alertStartedRef.current = false;
                  stopIncomingOrderAlertLoop(true);
                  dismissIncomingOrder('declined');
                }}
                className="min-h-[46px] rounded-md border border-white/[0.18] hover:bg-white/[0.06] text-sm font-bold text-slate-100 flex items-center justify-center gap-2 transition-colors"
              >
                <XCircle className="w-4 h-4 text-rose-300" />
                <span>Tolak</span>
              </button>
              <button
                type="button"
                onClick={handleAccept}
                className={`min-h-[46px] rounded-md text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                  isInsufficient
                    ? 'bg-slate-600/80 hover:bg-slate-600 text-amber-200 border border-amber-400/40'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {isInsufficient ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>Terima</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <InsufficientBalanceModal
        open={balancePopupOpen}
        onClose={() => setBalancePopupOpen(false)}
        currentBalance={currentBalance}
        requiredCommission={requiredCommission}
        commissionPercentLabel={commPct}
        bonusBalance={bonusBalance}
      />
    </>
  );
};
