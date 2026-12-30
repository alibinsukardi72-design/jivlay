import React, { Component, ErrorInfo, ReactNode, useCallback, useEffect, useState } from 'react';
import { AdminLayout } from './components/AdminLayout';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminManagementPage } from './pages/AdminManagementPage';
import { AnalyticsReportsPage } from './pages/AnalyticsReportsPage';
import { CustomerManagementPage } from './pages/CustomerManagementPage';
import { DriverManagementPage } from './pages/DriverManagementPage';
import { FinancialManagementPage } from './pages/FinancialManagementPage';
import { GPlayMonitoringPage } from './pages/GPlayMonitoringPage';
import { OrderAndMobilityHubPage } from './pages/OrderAndMobilityHubPage';
import { OverviewPage } from './pages/OverviewPage';
import { PromoManagementPage } from './pages/PromoManagementPage';
import { SecurityCenterHubPage } from './pages/SecurityCenterHubPage';
import { SmartWalletHubPage } from './pages/SmartWalletHubPage';
import { SystemSettingsPage } from './pages/SystemSettingsPage';
import { TransactionsPaymentsPage } from './pages/TransactionsPaymentsPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { VideoFinancePage } from './pages/VideoFinancePage';
import { AdminAuthProvider, useAdminAuth } from './state/AdminAuthContext';
import { AdminModuleId } from './types/admin';

const MODULE_PATH_MAP: Record<AdminModuleId, string> = {
  overview: '/admin',
  gplay_monitoring: '/admin/gplay',
  user_management: '/admin/users',
  customer_management: '/admin/customers',
  driver_management: '/admin/drivers',
  order_dispatch: '/admin/orders',
  live_mobility: '/admin/live-mobility',
  financial_management: '/admin/financial',
  video_finance: '/admin/video-finance',
  platform_wallet: '/admin/platform-wallet',
  user_driver_wallets: '/admin/wallets',
  transactions_payments: '/admin/transactions',
  promo_management: '/admin/promos',
  analytics_reports: '/admin/analytics',
  security_center: '/admin/security',
  video_moderation: '/admin/videos',
  emergency_incidents: '/admin/emergency',
  admin_management: '/admin/admins',
  system_settings: '/admin/settings',
};

function resolveModuleFromPathname(pathname: string): AdminModuleId {
  const clean = pathname.replace(/\/+$/, '') || '/admin';
  const entry = (Object.entries(MODULE_PATH_MAP) as [AdminModuleId, string][]).find(
    ([, path]) => path === clean
  );
  return entry ? entry[0] : 'overview';
}

class AdminErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('JIVLAY ADMIN runtime error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full aurora-admin-bg flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl crystal-panel p-6 space-y-3 text-center">
            <h1 className="font-display text-lg font-bold text-white">Terjadi Gangguan Antarmuka Admin</h1>
            <p className="text-xs text-rose-200">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[42px] px-5 rounded-xl aurora-btn text-xs font-semibold text-white"
            >
              Muat Ulang JIVLAY ADMIN
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AdminRouterShell: React.FC = () => {
  const { authLoading, firebaseUser, adminProfile, mfaVerified, canAccessModule } = useAdminAuth();
  const [historyStack, setHistoryStack] = useState<AdminModuleId[]>(() => [
    resolveModuleFromPathname(typeof window !== 'undefined' ? window.location.pathname : '/admin'),
  ]);

  const requestedModule = historyStack[historyStack.length - 1] ?? 'overview';
  const activeModule =
    adminProfile && adminProfile.status === 'active' && !canAccessModule(requestedModule)
      ? 'overview'
      : requestedModule;

  const handleSelectModule = useCallback((nextModule: AdminModuleId) => {
    if (!canAccessModule(nextModule)) {
      return;
    }
    setHistoryStack((prev) => {
      if (prev[prev.length - 1] === nextModule) return prev;
      const targetUrl = MODULE_PATH_MAP[nextModule] ?? '/admin';
      try {
        window.history.pushState({ adminModule: nextModule }, '', targetUrl);
      } catch {
        // Ignore history pushState restriction in sandboxed environments
      }
      return [...prev, nextModule];
    });
  }, [canAccessModule]);

  const handleGoBack = useCallback(() => {
    if (historyStack.length > 1) {
      try {
        window.history.back();
        return;
      } catch {
        setHistoryStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
        return;
      }
    }
    window.location.assign('/');
  }, [historyStack.length]);

  useEffect(() => {
    const onPopState = () => {
      const nextMod = resolveModuleFromPathname(window.location.pathname);
      setHistoryStack((prev) => {
        if (prev.length > 1 && prev[prev.length - 2] === nextMod) {
          return prev.slice(0, -1);
        }
        return [nextMod];
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen w-full aurora-admin-bg flex items-center justify-center">
        <div className="rounded-2xl crystal-panel px-6 py-4 text-sm text-slate-200">
          Memverifikasi sesi JIVLAY ADMIN...
        </div>
      </div>
    );
  }

  const isAuthenticated =
    Boolean(firebaseUser) &&
    Boolean(adminProfile) &&
    adminProfile?.status === 'active' &&
    adminProfile?.role !== 'revoked' &&
    mfaVerified;

  if (!isAuthenticated) {
    return <AdminLoginPage />;
  }

  const renderModule = () => {
    // Defense-in-depth: never render restricted module component
    if (!canAccessModule(activeModule)) {
      return <OverviewPage onNavigateModule={handleSelectModule} />;
    }
    switch (activeModule) {
      case 'overview':
        return <OverviewPage onNavigateModule={handleSelectModule} />;
      case 'gplay_monitoring':
        return <GPlayMonitoringPage />;
      case 'user_management':
        return <UserManagementPage />;
      case 'customer_management':
        return <CustomerManagementPage />;
      case 'driver_management':
        return <DriverManagementPage onOpenLiveMap={() => handleSelectModule('live_mobility')} />;
      case 'order_dispatch':
        return <OrderAndMobilityHubPage initialTab="orders" />;
      case 'live_mobility':
        return <OrderAndMobilityHubPage initialTab="live_map" />;
      case 'financial_management':
        return <FinancialManagementPage />;
      case 'video_finance':
        return <VideoFinancePage />;
      case 'platform_wallet':
        return <SmartWalletHubPage initialTab="platform" />;
      case 'user_driver_wallets':
        return <SmartWalletHubPage initialTab="users_drivers" />;
      case 'transactions_payments':
        return <TransactionsPaymentsPage />;
      case 'promo_management':
        return <PromoManagementPage />;
      case 'analytics_reports':
        return <AnalyticsReportsPage />;
      case 'security_center':
        return <SecurityCenterHubPage initialTab="security" />;
      case 'video_moderation':
        return <SecurityCenterHubPage initialTab="videos" />;
      case 'emergency_incidents':
        return <SecurityCenterHubPage initialTab="emergency" />;
      case 'admin_management':
        return <AdminManagementPage />;
      case 'system_settings':
        return <SystemSettingsPage />;
      default:
        return <OverviewPage onNavigateModule={handleSelectModule} />;
    }
  };

  return (
    <AdminLayout
      activeModule={activeModule}
      onSelectModule={handleSelectModule}
      canGoBack={historyStack.length > 1}
      onGoBack={handleGoBack}
    >
      {renderModule()}
    </AdminLayout>
  );
};

export function App() {
  return (
    <AdminErrorBoundary>
      <AdminAuthProvider>
        <AdminRouterShell />
      </AdminAuthProvider>
    </AdminErrorBoundary>
  );
}

export default App;
