import React from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Car,
  ExternalLink,
  FileWarning,
  LayoutDashboard,
  LogOut,
  PackageSearch,
  Receipt,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { DesktopWindowShell } from './DesktopWindowShell';
import { useAdminAuth } from '../state/AdminAuthContext';
import { AdminModuleId, AdminRole, ROLE_LABELS } from '../types/admin';

export interface NavModuleItem {
  id: AdminModuleId;
  label: string;
  section: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const ADMIN_NAV_ITEMS: NavModuleItem[] = [
  { id: 'overview', label: '1. Dashboard Overview', section: 'Utama', icon: LayoutDashboard },
  { id: 'user_management', label: '2. User Management', section: 'Pengguna & Sosial', icon: UserCog },
  { id: 'customer_management', label: '3. Customer Management', section: 'Operasional', icon: Users },
  { id: 'driver_management', label: '4. Driver Management', section: 'Operasional', icon: Car },
  { id: 'order_dispatch', label: '5. Order & Mobility Monitoring', section: 'Operasional', icon: PackageSearch },
  { id: 'financial_management', label: '6. Finance', section: 'Keuangan', icon: Activity },
  { id: 'platform_wallet', label: '7. Smart Wallet', section: 'Keuangan', icon: Wallet },
  { id: 'transactions_payments', label: '8. Transactions & Payments', section: 'Keuangan', icon: Receipt },
  { id: 'analytics_reports', label: '9. Financial Reports', section: 'Laporan', icon: BarChart3 },
  { id: 'security_center', label: '10. Security Center', section: 'Keamanan', icon: ShieldCheck },
  { id: 'admin_management', label: '11. Admin Management', section: 'Tata Kelola', icon: UserCheck },
  { id: 'system_settings', label: '12. System Settings', section: 'Sistem', icon: Settings },
];

export const AdminLayout: React.FC<{
  activeModule: AdminModuleId;
  onSelectModule: (id: AdminModuleId) => void;
  canGoBack?: boolean;
  onGoBack?: () => void;
  children: React.ReactNode;
}> = ({ activeModule, onSelectModule, canGoBack = false, onGoBack, children }) => {
  const { adminProfile, isDemoMode, switchDemoRole, logoutOfficer, canAccessModule, toastMessage } = useAdminAuth();

  const activeItem = ADMIN_NAV_ITEMS.find((n) => n.id === activeModule) ?? ADMIN_NAV_ITEMS[0];
  const visibleItems = ADMIN_NAV_ITEMS.filter((item) => canAccessModule(item.id));

  return (
    <DesktopWindowShell
      windowTitle="GFly ADMIN — JIVLAY Control Center"
      windowSubtitle={activeItem.label}
      isDemoMode={isDemoMode}
      activeModule={activeModule}
      visibleItems={visibleItems}
      onSelectModule={onSelectModule}
      officerName={adminProfile?.displayName}
      officerRoleLabel={adminProfile?.role ? ROLE_LABELS[adminProfile.role] : 'Petugas'}
      onLogout={() => void logoutOfficer()}
    >
      <div className="h-full w-full aurora-admin-bg flex flex-row overflow-hidden">
        {/* Persistent Left Sidebar inside Desktop Window */}
        <aside className="flex flex-col w-[248px] shrink-0 h-full border-r border-white/10 bg-[#050817]/90 p-3.5 justify-between overflow-hidden">
          <div className="space-y-4 min-h-0 flex-1 flex flex-col">
            <div className="flex items-center gap-2.5 px-1">
              <img
                src="/pwa-192x192.png"
                alt="Logo GFly ADMIN"
                className="w-9 h-9 rounded-xl object-cover shrink-0 border border-violet-400/30"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-display text-sm font-bold tracking-wide aurora-gradient-text whitespace-nowrap">
                    GFly ADMIN
                  </p>
                  {isDemoMode && (
                    <span className="px-1.5 py-0.5 rounded bg-violet-500/30 border border-violet-300/40 text-[10px] font-mono-num font-bold text-white">
                      DEMO
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 truncate">JIVLAY · Control Center</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto admin-scroll pr-1">
              <nav className="space-y-1" aria-label="Navigasi JIVLAY ADMIN">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeModule;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectModule(item.id)}
                      className={`w-full min-h-[38px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'aurora-btn text-white'
                          : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2 shrink-0">
            {isDemoMode && adminProfile && (
              <div className="px-1 space-y-1">
                <label className="block text-[10px] uppercase tracking-wider text-slate-400">
                  Uji Role RBAC (DEMO)
                </label>
                <select
                  value={adminProfile.role}
                  onChange={(e) => switchDemoRole(e.target.value as AdminRole)}
                  className="w-full min-h-[34px] rounded-xl crystal-input px-2.5 text-xs"
                >
                  {Object.entries(ROLE_LABELS).map(([k, label]) => (
                    <option key={k} value={k} className="bg-slate-900">
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="px-1.5">
              <p className="text-xs font-semibold text-white truncate">{adminProfile?.displayName}</p>
              <p className="text-[11px] text-violet-300 truncate">
                {adminProfile?.role ? ROLE_LABELS[adminProfile.role] : 'Petugas'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logoutOfficer()}
              className="w-full min-h-[36px] px-3 rounded-xl crystal-subtle text-xs font-medium text-rose-200 hover:bg-rose-500/15 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isDemoMode ? 'Keluar ke Login' : 'Keluar Sesi'}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace inside Desktop Window */}
        <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
          <header className="shrink-0 border-b border-white/10 bg-[#060919]/85 backdrop-blur-xl px-6 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs min-w-0">
              {onGoBack && (
                <button
                  type="button"
                  onClick={onGoBack}
                  title={canGoBack ? 'Kembali ke halaman admin sebelumnya' : 'Kembali ke Aplikasi JIVLAY'}
                  className="min-h-[32px] px-2.5 rounded-lg crystal-subtle text-xs font-medium text-slate-200 hover:bg-white/10 flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{canGoBack ? 'Kembali' : 'JIVLAY'}</span>
                </button>
              )}
              <span className="text-slate-400 whitespace-nowrap">GFly ADMIN</span>
              <span className="text-slate-600">/</span>
              <span className="font-display text-sm font-semibold text-white truncate">{activeItem.label}</span>
              {isDemoMode && (
                <span className="px-2 py-0.5 rounded-md bg-violet-500/25 border border-violet-300/35 text-[10px] font-mono-num font-bold text-violet-100 shrink-0">
                  MODE DEMO
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {isDemoMode && adminProfile && (
                <select
                  aria-label="Ganti Role Demo"
                  value={adminProfile.role}
                  onChange={(e) => switchDemoRole(e.target.value as AdminRole)}
                  className="min-h-[34px] rounded-xl crystal-input px-2.5 text-xs"
                >
                  {Object.entries(ROLE_LABELS).map(([k, label]) => (
                    <option key={k} value={k} className="bg-slate-900">
                      {label}
                    </option>
                  ))}
                </select>
              )}
              <span className="text-xs text-slate-300 whitespace-nowrap">
                {adminProfile?.displayName} ·{' '}
                <span className="text-violet-300">
                  {adminProfile?.role ? ROLE_LABELS[adminProfile.role] : 'Petugas'}
                </span>
              </span>
              <a
                href="/"
                title="Buka Aplikasi Utama JIVLAY"
                className="min-h-[34px] px-3 rounded-xl crystal-subtle text-xs font-medium text-slate-200 hover:bg-white/10 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>App JIVLAY</span>
              </a>
              <button
                type="button"
                onClick={() => onSelectModule('emergency_incidents')}
                className="min-h-[34px] px-3 rounded-xl crystal-subtle text-xs font-medium text-rose-200 hover:bg-rose-500/15 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileWarning className="w-3.5 h-3.5" />
                <span>Pusat SOS</span>
              </button>
            </div>
          </header>

          <main className="flex-1 min-h-0 overflow-y-auto admin-scroll p-6">
            <div className="max-w-[1520px] w-full mx-auto space-y-6">
              {children}
            </div>
          </main>
        </div>

        {toastMessage && (
          <div className="fixed bottom-16 right-5 z-[90] max-w-sm rounded-xl crystal-panel border-violet-400/35 px-4 py-3 text-xs text-white shadow-2xl">
            {toastMessage}
          </div>
        )}
      </div>
    </DesktopWindowShell>
  );
};
