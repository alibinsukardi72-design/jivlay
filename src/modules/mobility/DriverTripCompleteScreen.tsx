import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  Power,
  Receipt,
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
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar title="Perjalanan Selesai" />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+53px)] flex items-center justify-center p-6">
          <div className="w-full max-w-sm text-center space-y-4">
            <p className="text-sm font-semibold text-white">Belum ada ringkasan perjalanan selesai.</p>
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver' })}
              className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-bold text-white"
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
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title="Perjalanan Selesai"
        subtitle="Ringkasan Perjalanan"
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+24px)] pl-safe pr-safe bg-[#080a1c]">
        <div className="w-full max-w-3xl mx-auto">
          {/* Summary Header */}
          <section className="px-4 py-6 border-b border-white/[0.12] text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full border border-emerald-400/45 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-300" />
            </div>

            <div className="space-y-1">
              <h1 className="font-display text-xl font-bold text-white leading-snug">
                Perjalanan Berhasil Diselesaikan
              </h1>
              <p className="text-xs text-slate-300 leading-snug">
                {summaryOrder.serviceType} · Penumpang: {summaryOrder.customerName}
              </p>
            </div>

            <div className="pt-1 space-y-0.5">
              <p className="text-xs text-slate-400">Total Pendapatan Bersih Driver</p>
              <p className="font-mono-num text-3xl font-extrabold text-white">
                {formatRupiah(summaryOrder.driverNetIncome)}
              </p>
            </div>
          </section>

          {/* Financial & Trip Breakdown */}
          <section className="border-b border-white/[0.12] text-xs">
            <h2 className="px-4 pt-4 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Rincian Pendapatan &amp; Perjalanan
            </h2>
            {Number(summaryOrder.surgePercent) > 0 && Number(summaryOrder.surgeBonus) > 0 && (
              <div className="px-4 py-2.5 border-y border-white/[0.10] border-l-2 border-l-amber-400 text-xs font-semibold text-amber-100">
                Order Jam Sibuk +{summaryOrder.surgePercent}% - Bonus{' '}
                {formatRupiah(Number(summaryOrder.surgeBonus))}
              </div>
            )}
            <div className="divide-y divide-white/[0.10]">
              <div className="px-4 py-3 flex justify-between gap-2 text-slate-300">
                <span>ID Perjalanan</span>
                <span className="font-mono-num font-semibold text-white text-right">
                  {summaryOrder.customerOrderId || summaryOrder.id}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2 text-slate-300">
                <span>Total Ongkos</span>
                <span className="font-mono-num font-semibold text-white">
                  {formatRupiah(summaryOrder.grossFare)}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2 text-slate-300">
                <span>
                  Komisi Terpotong ({Number((summaryOrder.platformFeeRate * 100).toFixed(2))}%)
                </span>
                <span className="font-mono-num font-semibold text-rose-300">
                  -{formatRupiah(summaryOrder.platformFee)}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2 text-slate-300">
                <span>Masuk Wallet Admin</span>
                <span className="font-mono-num font-semibold text-violet-300">
                  +{formatRupiah(summaryOrder.platformFee)}
                </span>
              </div>
              <div className="px-4 py-3 flex justify-between gap-2 text-sm font-bold text-white">
                <span>Masuk Wallet Driver</span>
                <span className="font-mono-num text-emerald-300">
                  +{formatRupiah(summaryOrder.driverNetIncome)}
                </span>
              </div>
            </div>

            <div className="border-t border-white/[0.10] grid grid-cols-3 divide-x divide-white/[0.10] text-center">
              <div className="px-2 py-3">
                <p className="font-mono-num text-sm font-bold text-white">
                  {summaryOrder.distanceKm} km
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Jarak</p>
              </div>
              <div className="px-2 py-3">
                <p className="font-mono-num text-sm font-bold text-white">
                  {summaryOrder.durationMinutes} mnt
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Durasi</p>
              </div>
              <div className="px-2 py-3">
                <p className="text-xs font-bold text-cyan-300 leading-snug break-words">
                  {summaryOrder.paymentMethod}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Pembayaran</p>
              </div>
            </div>
          </section>

          {/* Action Buttons */}
          <div className="px-4 py-4 space-y-2.5">
            <button
              type="button"
              onClick={handleReactivateOnline}
              className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-bold text-white flex items-center justify-center gap-2"
            >
              <Power className="w-4 h-4" />
              <span>Aktifkan Kembali Status ONLINE</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDetailOpen(true)}
                className="min-h-[44px] rounded-md border border-white/[0.18] hover:bg-white/[0.05] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
              >
                <Receipt className="w-4 h-4 text-cyan-300" />
                <span>Detail Transaksi</span>
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver-earnings' })}
                className="min-h-[44px] rounded-md border border-white/[0.18] hover:bg-white/[0.05] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
              >
                <ClipboardList className="w-4 h-4 text-pink-300" />
                <span>Riwayat Perjalanan</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver' })}
              className="w-full min-h-[44px] rounded-md border border-white/[0.12] hover:bg-white/[0.05] text-xs font-semibold text-slate-200 flex items-center justify-center gap-2"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Kembali ke Dashboard</span>
            </button>
          </div>
        </div>
      </div>

      <ModalSheet
        open={detailOpen}
        title="Detail Transaksi Perjalanan"
        onClose={() => setDetailOpen(false)}
      >
        <div className="divide-y divide-white/[0.10] text-xs">
          <div className="pb-3 space-y-2">
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">ID Pesanan</span>
              <span className="font-mono-num text-white text-right">{summaryOrder.id}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Status Perjalanan</span>
              <span className="font-semibold text-emerald-300">Selesai</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Status Pembayaran</span>
              <span className="font-semibold text-emerald-300">
                Lunas ({summaryOrder.paymentMethod})
              </span>
            </div>
          </div>
          <div className="pt-3 space-y-1">
            <p className="text-slate-400">Rute Perjalanan</p>
            <p className="text-white font-medium leading-snug">{summaryOrder.pickupLabel}</p>
            <p className="text-slate-500">→</p>
            <p className="text-white font-medium leading-snug">{summaryOrder.destinationLabel}</p>
          </div>
        </div>
      </ModalSheet>
    </div>
  );
};
