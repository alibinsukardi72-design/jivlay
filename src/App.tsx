/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect } from 'react';
import {
  BottomNav,
  ConfirmDialogOverlay,
  DesktopSidebar,
  GlobalAuroraBackground,
  ToastOverlay,
} from './components/shared/AppUI';
import { AuthScreen, OnboardingScreen, SplashScreen } from './modules/auth/AuthFlow';
import { CreatePostScreen, GlobalSearchScreen, HomeScreen } from './modules/home/HomeModule';
import { AppProvider, useApp } from './state/AppContext';
import { AppScreenId } from './types/jivlay';
import { initGlobalFullscreen } from './utils/fullscreen';

const StandaloneAdminPage = lazy(() =>
  import('./modules/admin/StandaloneAdminPage').then((m) => ({ default: m.StandaloneAdminPage }))
);

function isAdminPathname(): boolean {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname;
  return p === '/admin' || p.startsWith('/admin/');
}

const VideoFeedScreen = lazy(() =>
  import('./modules/video/VideoModule').then((m) => ({ default: m.VideoFeedScreen }))
);
const UploadVideoScreen = lazy(() =>
  import('./modules/video/VideoModule').then((m) => ({ default: m.UploadVideoScreen }))
);
const SavedVideosScreen = lazy(() =>
  import('./modules/video/VideoModule').then((m) => ({ default: m.SavedVideosScreen }))
);
const VideoHistoryScreen = lazy(() =>
  import('./modules/video/VideoModule').then((m) => ({ default: m.VideoHistoryScreen }))
);
const CreatorVideosScreen = lazy(() =>
  import('./modules/video/VideoModule').then((m) => ({ default: m.CreatorVideosScreen }))
);

const MarketDetailScreen = lazy(() =>
  import('./modules/market/MarketModule').then((m) => ({ default: m.MarketDetailScreen }))
);
const MarketCreateEditScreen = lazy(() =>
  import('./modules/market/MarketModule').then((m) => ({ default: m.MarketCreateEditScreen }))
);
const MarketMyListingsScreen = lazy(() =>
  import('./modules/market/MarketModule').then((m) => ({ default: m.MarketMyListingsScreen }))
);
const MarketFavoritesScreen = lazy(() =>
  import('./modules/market/MarketModule').then((m) => ({ default: m.MarketFavoritesScreen }))
);
const MarketOrdersScreen = lazy(() =>
  import('./modules/market/MarketModule').then((m) => ({ default: m.MarketOrdersScreen }))
);

const MobilityPortalScreen = lazy(() =>
  import('./modules/mobility/MobilityPortalScreen').then((m) => ({
    default: m.MobilityPortalScreen,
  }))
);
const MobilityHubScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityHubScreen }))
);
const MobilityDriverHomeScreen = lazy(() =>
  import('./modules/mobility/MobilityDriverModule').then((m) => ({
    default: m.MobilityDriverHomeScreen,
  }))
);
const MobilityDriverRegisterScreen = lazy(() =>
  import('./modules/mobility/MobilityDriverModule').then((m) => ({
    default: m.MobilityDriverRegisterScreen,
  }))
);
const MobilityDriverOrdersScreen = lazy(() =>
  import('./modules/mobility/MobilityDriverModule').then((m) => ({
    default: m.MobilityDriverOrdersScreen,
  }))
);
const MobilityDriverActiveScreen = lazy(() =>
  import('./modules/mobility/MobilityDriverModule').then((m) => ({
    default: m.MobilityDriverActiveScreen,
  }))
);
const DriverTripCompleteScreen = lazy(() =>
  import('./modules/mobility/DriverTripCompleteScreen').then((m) => ({
    default: m.DriverTripCompleteScreen,
  }))
);
const MobilityDriverEarningsScreen = lazy(() =>
  import('./modules/mobility/MobilityDriverModule').then((m) => ({
    default: m.MobilityDriverEarningsScreen,
  }))
);
const MobilityDriverProfileScreen = lazy(() =>
  import('./modules/mobility/MobilityDriverModule').then((m) => ({
    default: m.MobilityDriverProfileScreen,
  }))
);
const MobilityRideScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityRideScreen }))
);
const MobilityRideActiveScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityRideActiveScreen }))
);
const MobilityPickupSimScreen = lazy(() =>
  import('./modules/mobility/MobilityPickupSimScreen').then((m) => ({
    default: m.MobilityPickupSimScreen,
  }))
);
const MobilityFoodScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityFoodScreen }))
);
const MobilityCourierScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityCourierScreen }))
);
const MobilityHistoryScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityHistoryScreen }))
);
const MobilityTicketSearchScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityTicketSearchScreen }))
);
const MobilityTicketResultsScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityTicketResultsScreen }))
);
const MobilityTicketDetailScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityTicketDetailScreen }))
);
const MobilityTicketPassengerScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityTicketPassengerScreen }))
);
const MobilityTicketConfirmScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityTicketConfirmScreen }))
);
const MobilityTicketHistoryScreen = lazy(() =>
  import('./modules/mobility/MobilityModule').then((m) => ({ default: m.MobilityTicketHistoryScreen }))
);

const ProfileScreen = lazy(() =>
  import('./modules/profile/ProfileModule').then((m) => ({ default: m.ProfileScreen }))
);
const EditProfileScreen = lazy(() =>
  import('./modules/profile/ProfileModule').then((m) => ({ default: m.EditProfileScreen }))
);
const OtherUserProfileScreen = lazy(() =>
  import('./modules/profile/ProfileModule').then((m) => ({ default: m.OtherUserProfileScreen }))
);
const ActivityHistoryScreen = lazy(() =>
  import('./modules/profile/ProfileModule').then((m) => ({ default: m.ActivityHistoryScreen }))
);

const InboxScreen = lazy(() =>
  import('./modules/messaging/MessagingModule').then((m) => ({ default: m.InboxScreen }))
);
const ChatRoomScreen = lazy(() =>
  import('./modules/messaging/MessagingModule').then((m) => ({ default: m.ChatRoomScreen }))
);

const NotificationsScreen = lazy(() =>
  import('./modules/notifications/NotificationsModule').then((m) => ({ default: m.NotificationsScreen }))
);
const NotificationDetailScreen = lazy(() =>
  import('./modules/notifications/NotificationsModule').then((m) => ({ default: m.NotificationDetailScreen }))
);

const SettingsScreen = lazy(() =>
  import('./modules/settings/SettingsModule').then((m) => ({ default: m.SettingsScreen }))
);
const SettingsOperationalModeScreen = lazy(() =>
  import('./modules/settings/SettingsModule').then((m) => ({
    default: m.SettingsOperationalModeScreen,
  }))
);
const SettingsSubScreen = lazy(() =>
  import('./modules/settings/SettingsModule').then((m) => ({ default: m.SettingsSubScreen }))
);
const SettingsGuidelinesScreen = lazy(() =>
  import('./modules/settings/SettingsGuidelinesAndLegal').then((m) => ({
    default: m.SettingsGuidelinesScreen,
  }))
);
const SettingsLegalHubScreen = lazy(() =>
  import('./modules/settings/SettingsGuidelinesAndLegal').then((m) => ({
    default: m.SettingsLegalHubScreen,
  }))
);
const SettingsLegalDocScreen = lazy(() =>
  import('./modules/settings/SettingsGuidelinesAndLegal').then((m) => ({
    default: m.SettingsLegalDocScreen,
  }))
);
const SettingsHelpScreen = lazy(() =>
  import('./modules/settings/SettingsGuidelinesAndLegal').then((m) => ({
    default: m.SettingsHelpScreen,
  }))
);
const SettingsReportScreen = lazy(() =>
  import('./modules/settings/SettingsModerationScreen').then((m) => ({
    default: m.SettingsReportScreen,
  }))
);
const SettingsModerationScreen = lazy(() =>
  import('./modules/settings/SettingsModerationScreen').then((m) => ({
    default: m.SettingsModerationScreen,
  }))
);

const ScreenLoadingFallback: React.FC = () => (
  <div className="w-full h-full min-w-0 min-h-0 flex items-center justify-center p-6">
    <div className="w-8 h-8 rounded-full border-2 border-violet-400/30 border-t-violet-400 animate-spin" />
  </div>
);

const PRIMARY_TAB_SCREENS = new Set<AppScreenId>([
  'home',
  'mobility-customer',
  'video',
  'mobility',
  'profile',
]);

const JivlayRouter: React.FC = () => {
  const { currentRoute, isAuthenticated } = useApp();
  const { screen, params } = currentRoute;

  const isAuthStage = screen === 'splash' || screen === 'onboarding' || screen === 'auth' || !isAuthenticated;
  const showBottomNav = !isAuthStage && PRIMARY_TAB_SCREENS.has(screen);
  const isVideoFullscreen = !isAuthStage && screen === 'video';

  const renderScreen = () => {
    switch (screen) {
      case 'home':
        return <HomeScreen />;
      case 'search':
        return <GlobalSearchScreen />;
      case 'create-post':
        return <CreatePostScreen />;
      case 'notifications':
        return <NotificationsScreen />;
      case 'notification-detail':
        return <NotificationDetailScreen notificationId={String(params?.notificationId ?? '')} />;
      case 'messages':
        return <InboxScreen />;
      case 'chat-room':
        return <ChatRoomScreen conversationId={String(params?.conversationId ?? '')} />;
      case 'video':
        return <VideoFeedScreen />;
      case 'video-upload':
        return (
          <UploadVideoScreen
            initialVideoUrl={
              typeof params?.cameraVideoUrl === 'string' ? params.cameraVideoUrl : undefined
            }
            initialDurationSec={
              typeof params?.cameraDurationSec === 'number'
                ? params.cameraDurationSec
                : undefined
            }
          />
        );
      case 'video-saved':
        return <SavedVideosScreen />;
      case 'video-history':
        return <VideoHistoryScreen />;
      case 'creator-videos':
        return <CreatorVideosScreen userId={String(params?.userId ?? 'user-dimas')} />;
      case 'market-detail':
        return <MarketDetailScreen productId={String(params?.productId ?? '')} />;
      case 'market-create':
        return <MarketCreateEditScreen />;
      case 'market-edit':
        return <MarketCreateEditScreen productId={String(params?.productId ?? '')} />;
      case 'market-my-listings':
        return <MarketMyListingsScreen />;
      case 'market-favorites':
        return <MarketFavoritesScreen />;
      case 'market-orders':
        return <MarketOrdersScreen />;
      case 'mobility':
        return <MobilityPortalScreen />;
      case 'mobility-customer':
        return <MobilityHubScreen />;
      case 'mobility-driver':
        return <MobilityDriverHomeScreen />;
      case 'mobility-driver-register':
        return <MobilityDriverRegisterScreen />;
      case 'mobility-driver-orders':
        return <MobilityDriverOrdersScreen />;
      case 'mobility-driver-active':
        return <MobilityDriverActiveScreen />;
      case 'mobility-driver-complete':
        return <DriverTripCompleteScreen />;
      case 'mobility-driver-earnings':
        return <MobilityDriverEarningsScreen />;
      case 'mobility-driver-profile':
        return <MobilityDriverProfileScreen />;
      case 'mobility-ride':
        return (
          <MobilityRideScreen
            initialType={params?.rideType === 'mobil' ? 'mobil' : 'ojek'}
          />
        );
      case 'mobility-ride-active':
        return <MobilityRideActiveScreen />;
      case 'mobility-pickup-sim':
        return <MobilityPickupSimScreen />;
      case 'mobility-food':
        return <MobilityFoodScreen />;
      case 'mobility-courier': {
        const rawMode = String(params?.mode ?? 'courier-motor');
        const resolvedMode =
          rawMode === 'pickup' || rawMode === 'box' || rawMode === 'truck'
            ? rawMode
            : rawMode === 'pengiriman'
              ? 'box'
              : 'courier-motor';
        return <MobilityCourierScreen mode={resolvedMode} />;
      }
      case 'mobility-history':
        return <MobilityHistoryScreen />;
      case 'mobility-tickets':
        return <MobilityTicketSearchScreen />;
      case 'mobility-ticket-results':
        return <MobilityTicketResultsScreen />;
      case 'mobility-ticket-detail':
        return <MobilityTicketDetailScreen />;
      case 'mobility-ticket-passenger':
        return <MobilityTicketPassengerScreen />;
      case 'mobility-ticket-confirm':
        return <MobilityTicketConfirmScreen />;
      case 'mobility-ticket-history':
        return <MobilityTicketHistoryScreen />;
      case 'profile':
        return <ProfileScreen />;
      case 'profile-edit':
        return <EditProfileScreen />;
      case 'profile-other':
        return <OtherUserProfileScreen userId={String(params?.userId ?? '')} />;
      case 'profile-activity':
        return <ActivityHistoryScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'settings-operational-mode':
        return <SettingsOperationalModeScreen />;
      case 'settings-guidelines':
        return <SettingsGuidelinesScreen />;
      case 'settings-legal':
        return <SettingsLegalHubScreen />;
      case 'settings-help':
        return <SettingsHelpScreen />;
      case 'settings-report':
        return (
          <SettingsReportScreen
            initialTargetType={
              typeof params?.targetType === 'string'
                ? (params.targetType as 'post' | 'video' | 'user' | 'comment' | 'product' | 'general')
                : undefined
            }
            initialTargetId={typeof params?.targetId === 'string' ? params.targetId : undefined}
            initialTargetTitle={typeof params?.targetTitle === 'string' ? params.targetTitle : undefined}
          />
        );
      case 'settings-moderation':
        return <SettingsModerationScreen />;
      case 'settings-terms':
      case 'settings-privacy-policy':
      case 'settings-cookies':
      case 'settings-copyright':
      case 'settings-content-policy':
      case 'settings-live-policy':
      case 'settings-market-policy':
      case 'settings-star-policy':
      case 'settings-developer-info':
        return <SettingsLegalDocScreen screen={screen} />;
      case 'settings-account':
      case 'settings-security':
      case 'settings-privacy':
      case 'settings-password':
      case 'settings-notifications':
      case 'settings-content':
      case 'settings-video':
      case 'settings-storage':
      case 'settings-downloads':
      case 'settings-language':
      case 'settings-about':
        return <SettingsSubScreen screen={screen} />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <div className="jivlay-fullscreen-shell flex overflow-hidden">
      <GlobalAuroraBackground />
      {isAuthStage ? (
        <main className="relative z-10 flex-1 w-full h-full min-w-0 min-h-0 overflow-hidden">
          <div className="jivlay-fullscreen-screen">
            {screen === 'splash' ? (
              <SplashScreen />
            ) : screen === 'onboarding' ? (
              <OnboardingScreen />
            ) : (
              <AuthScreen />
            )}
          </div>
        </main>
      ) : (
        <>
          <div className="hidden lg:flex relative z-10 h-full shrink-0">
            <DesktopSidebar />
          </div>
          <main className="relative z-10 flex-1 w-full h-full min-w-0 min-h-0 overflow-hidden">
            <Suspense fallback={<ScreenLoadingFallback />}>
              <div className="jivlay-fullscreen-screen">{renderScreen()}</div>
            </Suspense>
          </main>
          {showBottomNav && <BottomNav translucent={isVideoFullscreen} />}
        </>
      )}
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 w-full h-full flex items-center justify-center p-6 bg-[#07091b] text-white">
          <div className="w-full sm:max-w-md rounded-3xl crystal-surface border border-white/15 p-6 text-center space-y-4">
            <h2 className="font-display text-lg font-bold">Terjadi Gangguan Koneksi</h2>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {this.state.message || 'Muat ulang aplikasi untuk menyambungkan ulang sesi.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[46px] rounded-xl aurora-cta text-sm font-semibold text-white"
            >
              Muat Ulang JIVLAY
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const isAdminRoute = isAdminPathname();

  useEffect(() => {
    if (isAdminRoute) return;
    return initGlobalFullscreen();
  }, [isAdminRoute]);

  if (isAdminRoute) {
    return (
      <AppErrorBoundary>
        <Suspense
          fallback={
            <div className="min-h-screen w-full bg-[#050817] flex items-center justify-center text-sm text-slate-300">
              Memuat Dasbor Admin JIVLAY...
            </div>
          }
        >
          <StandaloneAdminPage />
        </Suspense>
      </AppErrorBoundary>
    );
  }

  return (
    <AppErrorBoundary>
      <AppProvider>
        <JivlayRouter />
        <ConfirmDialogOverlay />
        <ToastOverlay />
      </AppProvider>
    </AppErrorBoundary>
  );
}
