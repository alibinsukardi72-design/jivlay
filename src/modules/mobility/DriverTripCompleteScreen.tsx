import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Power,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { ModalSheet, TopBar } from '../../components/shared/AppUI';
import { formatRupiah } from '../../data/demoData';
import { useApp } from '../../state/AppContext';

export const DriverTripCompleteScreen: React.FC = () => {
  const {
    lastCompletedDriverOrder,
    driverOrders,
    toggleDriverOnline,
    navigate,
  } = useApp();

  const [detailOpen, setDetailOpen] = useState(false);

  const summaryOrder =
    lastCompletedDriverOrder ??
    driverOrders.find((o) => o.status === 'completed') ??
    null;

  if (!summaryOrder) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title="Perjalanan Selesai" />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] flex items-center justify-center p-6">
          <div className="max-w-sm rounded-3xl crystal-glass p-6 text-center space-y-4">
            <p className="text-sm font-semibold text-white">Belum ada ringkasan perjalanan selesai.</p>
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver' })}
              className="w-full min-h-[46px] rounded-xl aurora-cta text-xs font-bold text-white"
            >
              Kembali ke Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleReactivateOnline = async () => {
    await toggleDriverOnline(true);
    navigate({ screen: 'mobility-driver' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Perjalanan Selesai"
        subtitle={summaryOrder.isSimulation ? 'Mode Simulasi · TRIP_COMPLETED' : 'TRIP_COMPLETED'}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-10 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-5 lg:space-y-0 lg:grid lg:grid-cols-12 lg:gap-5 lg:items-start">
          {/* Celebratory Aurora Card */}
          <section className="lg:col-span-5 relative rounded-3xl crystal-glass aurora-border-glow p-6 text-center space-y-4 overflow-hidden">
            <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-gradient-to-tr from-cyan-500/25 via-violet-500/25 to-pink-500/25 blur-3xl" />

            <div className="relative w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-cyan-400/25 via-violet-500/30 to-pink-500/25 border border-cyan-300/40 flex items-center justify-center shadow-[0_0_32px_rgba(34,211,238,0.35)]">
              <CheckCircle2 className="w-10 h-10 text-emerald-300" />
            </div>

            <div className="relative space-y-1.5">
              {summaryOrder.isSimulation && (
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>DATA SIMULASI · Tidak Masuk Transaksi Keuangan Asli</span>
                </p>
              )}
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                Perjalanan Berhasil Diselesaikan
              </h1>
              <p className="text-xs text-slate-300">
                {summaryOrder.serviceType} · Penumpang: {summaryOrder.customerName}
              </p>
            </div>

            <div className="relative pt-2 space-y-1">
              <p className="text-xs text-slate-400">Total Pendapatan Bersih Driver</p>
              <p className="font-mono-num text-3xl sm:text-4xl font-extrabold aurora-text">
                {formatRupiah(summaryOrder.driverNetIncome)}
              </p>
            </div>
          </section>

          <div className="lg:col-span-7 space-y-5">
            {/* Financial & Trip Breakdown */}
            <section className="rounded-3xl crystal-glass p-5 space-y-3 text-xs">
              <h2 className="font-display text-sm font-bold text-white">
                Rincian Pendapatan &amp; Perjalanan
              </h2>
              {Number(summaryOrder.surgePercent) > 0 && Number(summaryOrder.surgeBonus) > 0 && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-100">
                  Order Jam Sibuk +{summaryOrder.surgePercent}% - Bonus{' '}
                  {formatRupiah(Number(summaryOrder.surgeBonus))}
                </div>
              )}
              <div className="flex justify-between text-slate-300">
                <span>Tarif Perjalanan</span>
                <span className="font-mono-num font-semibold text-white">
                  {formatRupiah(summaryOrder.grossFare)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>
                  Komisi JIVLAY ({Math.round(summaryOrder.platformFeeRate * 100)}%)
                </span>
                <span className="font-mono-num font-semibold text-rose-300">
                  -{formatRupiah(summaryOrder.platformFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-white/[0.08]">
                <span>Pendapatan Bersih</span>
                <span className="font-mono-num text-emerald-300">
                  {formatRupiah(summaryOrder.driverNetIncome)}
                </span>
              </div>

              <div className="pt-2 border-t border-white/[0.08] grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-white/[0.04]">
                  <p className="text-[10px] text-slate-400">Jarak</p>
                  <p className="font-mono-num text-xs font-bold text-white mt-0.5">
                    {summaryOrder.distanceKm} km
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.04]">
                  <p className="text-[10px] text-slate-400">Durasi</p>
                  <p className="font-mono-num text-xs font-bold text-white mt-0.5">
                    {summaryOrder.durationMinutes} mnt
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-white/[0.04]">
                  <p className="text-[10px] text-slate-400">Pembayaran</p>
                  <p className="text-xs font-bold text-cyan-300 mt-0.5 truncate">
                    {summaryOrder.paymentMethod}
                  </p>
                </div>
              </div>
            </section>

            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleReactivateOnline}
                className="w-full min-h-[48px] rounded-2xl aurora-cta text-sm font-bold text-white flex items-center justify-center gap-2"
              >
                <Power className="w-4 h-4" />
                <span>Aktifkan Kembali Status ONLINE</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDetailOpen(true)}
                  className="min-h-[46px] rounded-2xl crystal-glass text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <Receipt className="w-4 h-4 text-cyan-300" />
                  <span>Detail Transaksi</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'mobility-driver-earnings' })}
                  className="min-h-[46px] rounded-2xl crystal-glass text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <ClipboardList className="w-4 h-4 text-pink-300" />
                  <span>Riwayat Perjalanan</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver' })}
                className="w-full min-h-[44px] rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-slate-200 flex items-center justify-center gap-2"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Kembali ke Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ModalSheet
        open={detailOpen}
        title="Detail Transaksi Perjalanan"
        onClose={() => setDetailOpen(false)}
      >
        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-white/[0.04] space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">ID Pesanan</span>
              <span className="font-mono-num text-white">{summaryOrder.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Status Perjalanan</span>
              <span className="font-mono-num text-emerald-300">{summaryOrder.tripStage}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Kategori Ledger</span>
              <span className="font-semibold text-amber-300">
                {summaryOrder.isSimulation ? 'SIMULASI (Terpisah)' : 'Transaksi Operasional'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Status Pembayaran</span>
              <span className="font-semibold text-emerald-300">
                Lunas ({summaryOrder.paymentMethod})
              </span>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-white/[0.04] space-y-1">
            <p className="text-slate-400">Rute Perjalanan</p>
            <p className="text-white font-medium">{summaryOrder.pickupLabel}</p>
            <p className="text-slate-400">→</p>
            <p className="text-white font-medium">{summaryOrder.destinationLabel}</p>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
