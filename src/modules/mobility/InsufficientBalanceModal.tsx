import React, { useState } from 'react';
import { AlertTriangle, ArrowRightLeft, Wallet, X } from 'lucide-react';
import { formatRupiah } from '../../data/demoData';
import { NON_CASH_UNAVAILABLE_MESSAGE } from '../../utils/paymentGateway';
import { useApp } from '../../state/AppContext';

interface InsufficientBalanceModalProps {
  open: boolean;
  onClose: () => void;
  currentBalance: number;
  requiredCommission: number;
  commissionPercentLabel?: number;
  bonusBalance: number;
  onMovedBonusSuccess?: () => void;
}

export const InsufficientBalanceModal: React.FC<InsufficientBalanceModalProps> = ({
  open,
  onClose,
  currentBalance,
  requiredCommission,
  commissionPercentLabel = 8,
  bonusBalance,
  onMovedBonusSuccess,
}) => {
  const { transferBonusToSaldo, showToast } = useApp();
  const [moving, setMoving] = useState(false);

  if (!open) return null;

  const safeBalance = Math.max(0, Math.floor(currentBalance));
  const safeRequired = Math.max(0, Math.ceil(requiredCommission));
  const shortfall = Math.max(0, safeRequired - safeBalance);
  const safeBonus = Math.max(0, Math.floor(bonusBalance));
  const bonusEnough = safeBonus >= shortfall && shortfall > 0;

  const handleMoveBonus = async () => {
    if (!bonusEnough || moving) return;
    setMoving(true);
    try {
      const ok = await transferBonusToSaldo(shortfall);
      if (ok) {
        onClose();
        onMovedBonusSuccess?.();
      }
    } finally {
      setMoving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Saldo Tidak Cukup"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 animate-[fadeIn_160ms_ease-out]"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#0e102a] border border-amber-400/35 p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-400/35 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-300" />
            </div>
            <h2 className="font-display text-sm font-bold text-white leading-snug">
              Saldo Tidak Cukup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1 rounded-full text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-200 leading-relaxed">
          Mohon maaf, saldo Anda tidak cukup untuk mengambil pesanan ini. Silakan isi ulang saldo Anda.
        </p>

        <div className="rounded-xl bg-[#080a1c] border border-white/[0.12] divide-y divide-white/[0.08] text-xs">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-400">Saldo saat ini</span>
            <span className="font-mono-num font-bold text-white">
              {formatRupiah(safeBalance)}
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-400">
              Komisi yang dibutuhkan ({commissionPercentLabel}%)
            </span>
            <span className="font-mono-num font-bold text-amber-300">
              {formatRupiah(safeRequired)}
            </span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-slate-400">Kekurangannya</span>
            <span className="font-mono-num font-bold text-rose-300">
              {formatRupiah(shortfall)}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          {bonusEnough && (
            <button
              type="button"
              disabled={moving}
              onClick={() => void handleMoveBonus()}
              className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#EC4899] to-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>
                {moving
                  ? 'Memindahkan Bonus...'
                  : `Pindahkan Bonus ke Saldo (${formatRupiah(shortfall)})`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              showToast(NON_CASH_UNAVAILABLE_MESSAGE);
            }}
            className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-bold flex items-center justify-center gap-2"
          >
            <Wallet className="w-4 h-4" />
            <span>Top Up</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[40px] rounded-full border border-white/20 text-xs font-semibold text-slate-200 hover:bg-white/5"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
