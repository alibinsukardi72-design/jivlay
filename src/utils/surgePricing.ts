export type DayOfWeekIso = 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1 = Senin ... 7 = Minggu

export interface SurgeSlot {
  id: 'pagi' | 'siang' | 'sore';
  name: string;
  displayName: string;
  enabled: boolean;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  percentage: number; // e.g. 15 = +15%
  days: DayOfWeekIso[];
}

export interface SurgeCalculationResult {
  isActive: boolean;
  activeSlot: SurgeSlot | null;
  percentage: number;
  normalFare: number;
  finalFare: number;
  bonusAmount: number;
  commissionPercent: number;
  commissionAmount: number;
  driverNetIncome: number;
  customerLabel: string;
  driverLabel: string;
  wibTimeLabel: string;
  wibDayName: string;
}

export const LOCKED_COMMISSION_PERCENT = 5;
export const LOCKED_SERVICE_FEE_FLAT = 0;
export const LOCKED_DAILY_APP_RENTAL_FEE = 0;

export const DAY_OPTIONS: Array<{ value: DayOfWeekIso; label: string; short: string }> = [
  { value: 1, label: 'Senin', short: 'Sen' },
  { value: 2, label: 'Selasa', short: 'Sel' },
  { value: 3, label: 'Rabu', short: 'Rab' },
  { value: 4, label: 'Kamis', short: 'Kam' },
  { value: 5, label: 'Jumat', short: 'Jum' },
  { value: 6, label: 'Sabtu', short: 'Sab' },
  { value: 7, label: 'Minggu', short: 'Min' },
];

const ALL_DAYS: DayOfWeekIso[] = [1, 2, 3, 4, 5, 6, 7];

export const DEFAULT_SURGE_SLOTS: SurgeSlot[] = [
  {
    id: 'pagi',
    name: 'Pagi - Berangkat Kerja',
    displayName: 'Jam Sibuk Pagi',
    enabled: true,
    startTime: '06:00',
    endTime: '09:00',
    percentage: 15,
    days: [...ALL_DAYS],
  },
  {
    id: 'siang',
    name: 'Siang - Jam Makan',
    displayName: 'Jam Sibuk Siang',
    enabled: true,
    startTime: '11:00',
    endTime: '13:00',
    percentage: 10,
    days: [...ALL_DAYS],
  },
  {
    id: 'sore',
    name: 'Sore - Pulang Kerja (Paling Rame)',
    displayName: 'Jam Sibuk Sore',
    enabled: true,
    startTime: '16:00',
    endTime: '20:00',
    percentage: 20,
    days: [...ALL_DAYS],
  },
];

const WEEKDAY_MAP: Record<string, DayOfWeekIso> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

function parseTimeToMinutes(hhmm: string): number {
  const m = String(hhmm || '').trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return -1;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return -1;
  }
  return h * 60 + min;
}

export function formatDotTime(hhmm: string): string {
  return String(hhmm || '').trim().replace(':', '.');
}

function formatRupiahSimple(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

export function normalizeSurgeSlots(raw: unknown): SurgeSlot[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] }));
  }

  return DEFAULT_SURGE_SLOTS.map((def) => {
    const found = raw.find(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null && (item as Record<string, unknown>).id === def.id
    );
    if (!found) return { ...def, days: [...def.days] };

    const validDays = Array.isArray(found.days)
      ? Array.from(
          new Set(
            found.days
              .map((d) => Number(d))
              .filter((d): d is DayOfWeekIso => Number.isInteger(d) && d >= 1 && d <= 7)
          )
        ).sort((a, b) => a - b)
      : [...def.days];

    const pct = Number(found.percentage);
    return {
      id: def.id,
      name: typeof found.name === 'string' && found.name.trim() ? found.name.trim() : def.name,
      displayName:
        typeof found.displayName === 'string' && found.displayName.trim()
          ? found.displayName.trim()
          : def.displayName,
      enabled: typeof found.enabled === 'boolean' ? found.enabled : def.enabled,
      startTime:
        typeof found.startTime === 'string' && parseTimeToMinutes(found.startTime) >= 0
          ? found.startTime.trim().replace('.', ':')
          : def.startTime,
      endTime:
        typeof found.endTime === 'string' && parseTimeToMinutes(found.endTime) >= 0
          ? found.endTime.trim().replace('.', ':')
          : def.endTime,
      percentage: Number.isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : def.percentage,
      days: validDays,
    };
  });
}

export function getJakartaNowParts(date: Date = new Date()): {
  day: DayOfWeekIso;
  dayName: string;
  minutes: number;
  timeLabel: string;
} {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  let hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  if (hour === 24) hour = 0;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const day = WEEKDAY_MAP[weekday] ?? 1;
  const dayName = DAY_OPTIONS.find((d) => d.value === day)?.label ?? 'Senin';
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');

  return {
    day,
    dayName,
    minutes: hour * 60 + minute,
    timeLabel: `${hh}.${mm} WIB`,
  };
}

function isMinuteInSlotRange(nowMin: number, startMin: number, endMin: number): boolean {
  if (startMin < 0 || endMin < 0 || startMin === endMin) return false;
  if (startMin < endMin) {
    return nowMin >= startMin && nowMin < endMin;
  }
  // Overnight window (e.g., 22:00 - 02:00)
  return nowMin >= startMin || nowMin < endMin;
}

export function calculateSurgePricing(
  normalFareInput: number,
  slotsInput: SurgeSlot[] | undefined,
  atDate: Date = new Date(),
  commissionPercentOverride?: number
): SurgeCalculationResult {
  const normalFare = Math.max(0, Math.round(normalFareInput || 0));
  const slots = normalizeSurgeSlots(slotsInput);
  const wib = getJakartaNowParts(atDate);
  const effectiveCommissionPercent =
    typeof commissionPercentOverride === 'number' && Number.isFinite(commissionPercentOverride)
      ? Math.max(0, Math.min(100, commissionPercentOverride))
      : LOCKED_COMMISSION_PERCENT;

  // Pick the single highest-percentage matching slot (never stack overlapping slots)
  let bestSlot: SurgeSlot | null = null;
  for (const slot of slots) {
    if (!slot.enabled || slot.percentage <= 0) continue;
    if (!slot.days.includes(wib.day)) continue;
    const startMin = parseTimeToMinutes(slot.startTime);
    const endMin = parseTimeToMinutes(slot.endTime);
    if (!isMinuteInSlotRange(wib.minutes, startMin, endMin)) continue;
    if (!bestSlot || slot.percentage > bestSlot.percentage) {
      bestSlot = slot;
    }
  }

  const percentage = bestSlot ? bestSlot.percentage : 0;
  const finalFare = bestSlot ? Math.round(normalFare * (1 + percentage / 100)) : normalFare;
  const bonusAmount = Math.max(0, finalFare - normalFare);
  const commissionAmount = Math.round(finalFare * (effectiveCommissionPercent / 100));
  const driverNetIncome = Math.max(0, finalFare - commissionAmount);

  const customerLabel = bestSlot
    ? `Harga Jam Sibuk +${percentage}% - ${bestSlot.displayName} (${formatDotTime(bestSlot.startTime)}-${formatDotTime(bestSlot.endTime)})`
    : '';

  const driverLabel = bestSlot
    ? `Order Jam Sibuk +${percentage}% - Bonus ${formatRupiahSimple(bonusAmount)}`
    : '';

  return {
    isActive: Boolean(bestSlot),
    activeSlot: bestSlot,
    percentage,
    normalFare,
    finalFare,
    bonusAmount,
    commissionPercent: effectiveCommissionPercent,
    commissionAmount,
    driverNetIncome,
    customerLabel,
    driverLabel,
    wibTimeLabel: wib.timeLabel,
    wibDayName: wib.dayName,
  };
}
