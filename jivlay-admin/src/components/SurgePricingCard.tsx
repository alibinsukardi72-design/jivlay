import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Lock, Power, Save, Unlock, Zap } from 'lucide-react';
import {
  DAY_OPTIONS,
  DayOfWeekIso,
  LOCKED_COMMISSION_PERCENT,
  LOCKED_DAILY_APP_RENTAL_FEE,
  LOCKED_SERVICE_FEE_FLAT,
  SurgeSlot,
  calculateSurgePricing,
  formatDotTime,
} from '../utils/surgePricing';

interface SurgePricingCardProps {
  slots: SurgeSlot[];
  onChange: (next: SurgeSlot[]) => void;
  onSave: () => void;
  saving: boolean;
  commissionPercent?: number;
  serviceFeeFlat?: number;
  dailyAppRentalFee?: number;
  isSuperAdmin?: boolean;
  onChangeCommission?: (value: string) => void;
  onChangeServiceFee?: (value: string) => void;
  onChangeDailyRental?: (value: string) => void;
}

export const SurgePricingCard: React.FC<SurgePricingCardProps> = ({
  slots,
  onChange,
  onSave,
  saving,
  commissionPercent = LOCKED_COMMISSION_PERCENT,
  serviceFeeFlat = LOCKED_SERVICE_FEE_FLAT,
  dailyAppRentalFee = LOCKED_DAILY_APP_RENTAL_FEE,
  isSuperAdmin = false,
  onChangeCommission,
  onChangeServiceFee,
  onChangeDailyRental,
}) => {
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    const id = globalThis.setInterval(() => setNowTick(new Date()), 30000);
    return () => globalThis.clearInterval(id);
  }, []);

  const livePreview = useMemo(
    () => calculateSurgePricing(10000, slots, nowTick, commissionPercent),
    [commissionPercent, nowTick, slots]
  );

  const updateSlot = (id: SurgeSlot['id'], patch: Partial<SurgeSlot>) => {
    onChange(slots.map((slot) => (slot.id === id ? { ...slot, ...patch } : slot)));
  };

  const toggleDay = (id: SurgeSlot['id'], day: DayOfWeekIso) => {
    onChange(
      slots.map((slot) => {
        if (slot.id !== id) return slot;
        const exists = slot.days.includes(day);
        const nextDays = exists
          ? slot.days.filter((d) => d !== day)
          : [...slot.days, day].sort((a, b) => a - b);
        return { ...slot, days: nextDays };
      })
    );
  };

  return (
    <div className="space-y-4">
      {/* Header & Locked Fair Pricing Rules */}
      <div className="rounded-2xl crystal-panel p-5 space-y-4 border border-amber-400/25">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-300" />
              <h2 className="font-display text-sm sm:text-base font-bold text-white">
                Pengaturan &gt; Harga Jam Sibuk (Surge Pricing · WIB)
              </h2>
            </div>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              Selisih kenaikan harga <b className="text-emerald-300">100% masuk ke Driver</b>. Jika 2 jam sibuk bertabrakan, sistem otomatis memakai persentase yang <b className="text-white">paling besar</b> (tidak ditumpuk).
            </p>
          </div>
          <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2 text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-end gap-1">
              <Clock className="w-3 h-3 text-cyan-300" />
              <span>Waktu Sekarang (Asia/Jakarta)</span>
            </p>
            <p className="font-mono-num text-xs font-bold text-white mt-0.5">
              {livePreview.wibDayName}, {livePreview.wibTimeLabel}
            </p>
          </div>
        </div>

        {/* 3 Editable Values (Super Admin unlock toggle) */}
        <div className="space-y-2.5">
          {isSuperAdmin && (
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                Disimpan langsung ke Firestore <code className="text-violet-300">pengaturan_harga/default</code>
              </p>
              <button
                type="button"
                onClick={() => setIsUnlocked((v) => !v)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                  isUnlocked
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'crystal-subtle border-white/15 text-emerald-200 hover:bg-white/10'
                }`}
              >
                {isUnlocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{isUnlocked ? 'Kunci Kembali' : 'Edit / Buka Kunci'}</span>
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className={`rounded-xl border px-3.5 py-2.5 space-y-1.5 ${isUnlocked ? 'bg-amber-500/10 border-amber-400/40' : 'bg-emerald-500/10 border-emerald-400/25'}`}>
              <span className="text-emerald-100 flex items-center gap-1.5">
                {isUnlocked ? <Unlock className="w-3.5 h-3.5 text-amber-300 shrink-0" /> : <Lock className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                <span>Komisi Ojek JIVLAY (%)</span>
              </span>
              {isUnlocked && onChangeCommission ? (
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={commissionPercent}
                  onChange={(e) => onChangeCommission(e.target.value)}
                  className="w-full min-h-[36px] rounded-lg crystal-input px-2.5 text-xs font-mono-num text-white"
                />
              ) : (
                <p className="font-mono-num font-bold text-emerald-300">{commissionPercent}%</p>
              )}
            </div>
            <div className={`rounded-xl border px-3.5 py-2.5 space-y-1.5 ${isUnlocked ? 'bg-amber-500/10 border-amber-400/40' : 'bg-emerald-500/10 border-emerald-400/25'}`}>
              <span className="text-emerald-100 flex items-center gap-1.5">
                {isUnlocked ? <Unlock className="w-3.5 h-3.5 text-amber-300 shrink-0" /> : <Lock className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                <span>Biaya Layanan / Order (Rp)</span>
              </span>
              {isUnlocked && onChangeServiceFee ? (
                <input
                  type="number"
                  min={0}
                  value={serviceFeeFlat}
                  onChange={(e) => onChangeServiceFee(e.target.value)}
                  className="w-full min-h-[36px] rounded-lg crystal-input px-2.5 text-xs font-mono-num text-white"
                />
              ) : (
                <p className="font-mono-num font-bold text-emerald-300">Rp {serviceFeeFlat.toLocaleString('id-ID')}</p>
              )}
            </div>
            <div className={`rounded-xl border px-3.5 py-2.5 space-y-1.5 ${isUnlocked ? 'bg-amber-500/10 border-amber-400/40' : 'bg-emerald-500/10 border-emerald-400/25'}`}>
              <span className="text-emerald-100 flex items-center gap-1.5">
                {isUnlocked ? <Unlock className="w-3.5 h-3.5 text-amber-300 shrink-0" /> : <Lock className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                <span>Sewa App Driver / Hari (Rp)</span>
              </span>
              {isUnlocked && onChangeDailyRental ? (
                <input
                  type="number"
                  min={0}
                  value={dailyAppRentalFee}
                  onChange={(e) => onChangeDailyRental(e.target.value)}
                  className="w-full min-h-[36px] rounded-lg crystal-input px-2.5 text-xs font-mono-num text-white"
                />
              ) : (
                <p className="font-mono-num font-bold text-emerald-300">Rp {dailyAppRentalFee.toLocaleString('id-ID')}</p>
              )}
            </div>
          </div>
        </div>

        {/* Live Status Simulator Preview */}
        <div
          className={`rounded-xl px-4 py-3 text-xs border flex flex-wrap items-center justify-between gap-2 ${
            livePreview.isActive
              ? 'bg-amber-500/15 border-amber-400/35 text-amber-100'
              : 'bg-white/[0.04] border-white/10 text-slate-300'
          }`}
        >
          <div>
            <p className="font-semibold">
              {livePreview.isActive
                ? `AKTIF SAAT INI: ${livePreview.customerLabel}`
                : 'Saat ini di luar jam sibuk — Tarif normal otomatis aktif'}
            </p>
            {livePreview.isActive && (
              <p className="text-[11px] text-amber-200/90 mt-0.5">
                Tampilan Driver: {livePreview.driverLabel} · Bersih Driver (potong {commissionPercent}%): Rp{' '}
                {livePreview.driverNetIncome.toLocaleString('id-ID')}
              </p>
            )}
          </div>
          <div className="font-mono-num text-xs shrink-0">
            Simulasi:{' '}
            {livePreview.isActive ? (
              <>
                <span className="line-through text-slate-400 mr-1.5">Rp 10.000</span>
                <span className="font-bold text-white">
                  → Rp {livePreview.finalFare.toLocaleString('id-ID')}
                </span>
              </>
            ) : (
              <span className="font-bold text-white">Rp 10.000 (Normal)</span>
            )}
          </div>
        </div>
      </div>

      {/* 3 Surge Slots */}
      <div className="grid grid-cols-1 gap-4">
        {slots.map((slot, idx) => {
          const sampleNormal = 10000;
          const sampleFinal = Math.round(sampleNormal * (1 + slot.percentage / 100));
          const sampleBonus = sampleFinal - sampleNormal;
          const isCurrentlyActive = livePreview.activeSlot?.id === slot.id;

          return (
            <div
              key={slot.id}
              className={`rounded-2xl crystal-panel p-4 sm:p-5 space-y-4 border transition-colors ${
                isCurrentlyActive
                  ? 'border-amber-400/50 bg-amber-500/[0.04]'
                  : slot.enabled
                    ? 'border-white/15'
                    : 'border-white/10 opacity-75'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-xs font-bold text-violet-300">
                      #{idx + 1}
                    </span>
                    <h3 className="font-display text-sm font-bold text-white">
                      {slot.name}
                    </h3>
                    {isCurrentlyActive && (
                      <span className="text-[10px] font-bold text-amber-300">
                        ● AKTIF SEKARANG
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
                    Contoh Rp 10.000 ({formatDotTime(slot.startTime)}–{formatDotTime(slot.endTime)} WIB) →{' '}
                    <span className="text-white font-semibold">
                      Rp {sampleFinal.toLocaleString('id-ID')}
                    </span>{' '}
                    (Bonus Driver Rp {sampleBonus.toLocaleString('id-ID')})
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => updateSlot(slot.id, { enabled: !slot.enabled })}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer border transition-colors ${
                    slot.enabled
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-white/[0.05] border-white/15 text-slate-400'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{slot.enabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Jam Mulai (WIB)
                  </label>
                  <input
                    type="time"
                    value={slot.startTime}
                    onChange={(e) => updateSlot(slot.id, { startTime: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl crystal-input px-3 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Jam Selesai (WIB)
                  </label>
                  <input
                    type="time"
                    value={slot.endTime}
                    onChange={(e) => updateSlot(slot.id, { endTime: e.target.value })}
                    className="w-full min-h-[42px] rounded-xl crystal-input px-3 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Persentase Kenaikan (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={slot.percentage}
                    onChange={(e) =>
                      updateSlot(slot.id, {
                        percentage: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full min-h-[42px] rounded-xl crystal-input px-3 text-xs font-mono-num"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] text-slate-400">Hari Berlaku (Senin – Minggu)</p>
                <div className="flex flex-wrap gap-2">
                  {DAY_OPTIONS.map((d) => {
                    const checked = slot.days.includes(d.value);
                    return (
                      <label
                        key={d.value}
                        className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer border select-none transition-colors ${
                          checked
                            ? 'bg-violet-500/25 border-violet-400/50 text-white'
                            : 'bg-white/[0.03] border-white/10 text-slate-400 hover:bg-white/[0.06]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDay(slot.id, d.value)}
                          className="accent-violet-400"
                        />
                        <span>{d.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Save Action */}
      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={onSave}
          className="min-h-[44px] px-5 rounded-xl aurora-btn text-xs sm:text-sm font-semibold text-white flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}</span>
        </button>
      </div>
    </div>
  );
};
