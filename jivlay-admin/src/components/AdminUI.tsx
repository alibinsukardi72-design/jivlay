import React from 'react';
import { Database, Lock, ShieldAlert, X } from 'lucide-react';

export const EmptyCollectionState: React.FC<{
  collectionName: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ collectionName, title, description, action }) => (
  <div className="rounded-2xl crystal-panel p-8 text-center space-y-3">
    <div className="w-12 h-12 rounded-2xl crystal-subtle mx-auto flex items-center justify-center text-violet-300">
      <Database className="w-5 h-5" />
    </div>
    <h3 className="font-display text-base font-semibold text-white">{title}</h3>
    <p className="text-sm text-slate-400 max-w-lg mx-auto leading-relaxed">{description}</p>
    <p className="font-mono-num text-xs text-slate-500">Koleksi Firestore: /{collectionName}</p>
    {action && <div className="pt-2">{action}</div>}
  </div>
);

export const RoleBlockedState: React.FC<{
  moduleLabel: string;
  requiredRoles: string;
}> = ({ moduleLabel, requiredRoles }) => (
  <div className="rounded-2xl crystal-panel p-8 text-center space-y-3 border-rose-500/25">
    <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/25 mx-auto flex items-center justify-center text-rose-300">
      <Lock className="w-5 h-5" />
    </div>
    <h3 className="font-display text-base font-semibold text-white">Akses Dibatasi ({moduleLabel})</h3>
    <p className="text-sm text-slate-300 max-w-md mx-auto">
      Berdasarkan pemisahan hak akses RBAC, modul ini hanya tersedia untuk: {requiredRoles}.
    </p>
  </div>
);

export const MetricCard: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
}> = ({ label, value, sublabel, tone = 'neutral' }) => {
  const toneBorder =
    tone === 'danger'
      ? 'border-rose-500/30'
      : tone === 'warning'
        ? 'border-amber-500/30'
        : tone === 'success'
          ? 'border-emerald-500/25'
          : 'border-white/10';

  return (
    <div className={`rounded-2xl crystal-panel p-4 border ${toneBorder} space-y-1.5`}>
      <p className="text-xs font-medium text-slate-400 truncate">{label}</p>
      <p className="font-mono-num text-2xl font-semibold text-white tracking-tight truncate">
        {value}
      </p>
      {sublabel && <p className="text-xs text-slate-400 truncate">{sublabel}</p>}
    </div>
  );
};

export const SemanticStatusText: React.FC<{
  status: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}> = ({ status, tone = 'neutral' }) => {
  const color =
    tone === 'success'
      ? 'text-emerald-300'
      : tone === 'warning'
        ? 'text-amber-300'
        : tone === 'danger'
          ? 'text-rose-300'
          : tone === 'info'
            ? 'text-sky-300'
            : 'text-slate-300';

  return <span className={`text-xs font-semibold ${color}`}>{status}</span>;
};

export const BarChartPanel: React.FC<{
  title: string;
  subtitle?: string;
  data: { label: string; value: number; displayValue?: string }[];
}> = ({ title, subtitle, data }) => {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="rounded-2xl crystal-panel p-5 space-y-4">
      <div>
        <h3 className="font-display text-sm font-semibold text-white">{title}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      {data.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center">Belum ada data grafik pada koleksi terkait.</p>
      ) : (
        <div className="space-y-3">
          {data.map((row) => {
            const pct = Math.max(2, Math.round((row.value / max) * 100));
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-3">
                  <span className="text-slate-300 truncate">{row.label}</span>
                  <span className="font-mono-num font-semibold text-white shrink-0">
                    {row.displayValue ?? row.value.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 via-violet-500 to-pink-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const AdminModal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#040715]/80 backdrop-blur-md p-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl crystal-panel overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-base font-semibold text-white truncate pr-4">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-300 hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto admin-scroll space-y-4">{children}</div>
      </div>
    </div>
  );
};

export const ErrorAlertStrip: React.FC<{ message: string }> = ({ message }) => (
  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-200">
    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
    <span>{message}</span>
  </div>
);

export const DemoDataBanner: React.FC<{ label?: string }> = ({ label }) => (
  <div className="rounded-xl border border-violet-400/35 bg-violet-500/12 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-violet-100">
    <div className="flex items-center gap-2">
      <span className="px-2 py-0.5 rounded-md bg-violet-500/30 border border-violet-300/40 font-mono-num font-bold text-[11px] text-white">
        DEMO
      </span>
      <span>
        {label || 'Data Simulasi Preview — Firebase belum terhubung. Seluruh angka & transaksi di halaman ini adalah data DEMO, bukan transaksi asli.'}
      </span>
    </div>
  </div>
);

export function formatRupiah(amount: unknown): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return `Rp ${Math.round(num).toLocaleString('id-ID')}`;
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '-';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString('id-ID');
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString('id-ID');
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return new Date(Number((ts as { seconds: number }).seconds) * 1000).toLocaleString('id-ID');
  }
  return '-';
}
