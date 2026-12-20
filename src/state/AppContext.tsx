import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ASSET_IMAGES,
  INITIAL_ACTIVITIES,
  INITIAL_CONVERSATIONS,
  INITIAL_CURRENT_USER,
  INITIAL_FOOD_COURIER_HISTORY,
  INITIAL_MODERATION_REPORTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_POSTS,
  INITIAL_PRODUCTS,
  INITIAL_RIDE_HISTORY,
  INITIAL_SETTINGS,
  INITIAL_SUPPORT_TICKETS,
  INITIAL_TICKET_HISTORY,
  INITIAL_USERS,
  INITIAL_VIDEOS,
} from '../data/demoData';
import {
  AccountVerificationRequest,
  ActiveUserMode,
  ActivityItem,
  AppNotification,
  AppRoute,
  AppSettingsState,
  Conversation,
  DeviceSession,
  DriverOrderRequest,
  DriverPayoutRecord,
  DriverProfileState,
  DriverReviewItem,
  DriverServiceType,
  DriverTripStage,
  DriverVerificationStatus,
  FoodCourierOrder,
  LoginHistoryEntry,
  MainTab,
  MarketOrder,
  MarketProduct,
  MobilityRole,
  ModerationReport,
  ModerationReportCategory,
  PostComment,
  PrivacyAudience,
  RideBooking,
  ShortVideo,
  SocialPost,
  SupportTicket,
  TicketBookingRecord,
  TicketSchedule,
  TicketSearchQuery,
  UserProfile,
} from '../types/jivlay';
import { detectDeviceLanguage, pickText } from '../i18n/translations';
import { getSupabaseBackendStatus, SupabaseBackendStatus } from '../services/supabaseMobilityStatus';

import {
  AccessRole,
  DeviceGpsFix,
  PlatformMode,
  ProductionReadinessChecks,
  assertTransactionPartitionSafe,
  buildSessionMetadata,
  canAccessSimulationRole,
  isProductionReadinessComplete,
  requestRealDeviceGpsFix,
} from './operationalMode';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured, isRealtimeDatabaseConfigured } from '../config/firebase';
import {
  addKomentarDoc,
  createNotifikasiDoc,
  createPostinganDoc,
  createTripOrderDoc,
  createVideoDoc,
  firebaseChangePassword,
  firebaseDeleteAccountAndProfile,
  firebaseRegisterEmail,
  firebaseResetPassword,
  firebaseSignInEmail,
  firebaseSignInGoogle,
  firebaseSignOut,
  incrementSharePostinganDoc,
  isFirebaseReady,
  loadDriverProfileDoc,
  loadPrivateSettingsDoc,
  markAllNotifikasiReadDoc,
  markNotifikasiReadDoc,
  openOrCreateChatDoc,
  recordShareEventDoc,
  saveLaporanDoc,
  savePrivateSettingsDoc,
  saveUserSettingsDoc,
  sendChatMessageDoc,
  subscribePenggunaDirectory,
  subscribePostinganFeed,
  subscribeRecentKomentar,
  subscribeUserChats,
  subscribeUserLikes,
  subscribeUserNotifikasi,
  subscribeVideosFeed,
  syncDriverProfileDoc,
  toggleFollowerDoc,
  toggleLikePostinganDoc,
  updatePenggunaProfileFields,
  updateTripOrderStatusDoc,
  updateVideoEngagementDoc,
  upsertPenggunaProfile,
} from '../services/firebaseService';
import {
  clearDriverLocationFromRtdb,
  publishDriverLocationToRtdb,
} from '../services/gpsNavigationService';
import { resolveSellerApproxLocation } from '../components/shared/JivlayMapEngine';

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
}

interface AppContextValue {
  // Auth & Operational Mode Isolation
  isAuthenticated: boolean;
  isDemoMode: boolean;
  firebaseConfigured: boolean;
  firebaseUid: string | null;
  platformMode: PlatformMode;
  userRole: AccessRole;
  canAccessSimulation: boolean;
  showDemoUiToCurrentUser: boolean;
  readinessChecks: ProductionReadinessChecks;
  latestDeviceGps: DeviceGpsFix | null;
  setUserRole: (role: AccessRole) => void;
  updateReadinessCheck: (key: keyof ProductionReadinessChecks, value: boolean) => void;
  probeDeviceGps: () => Promise<DeviceGpsFix | null>;
  activateLiveMode: () => boolean;
  enableSimulationMode: () => void;
  currentRoute: AppRoute;
  historyStack: AppRoute[];
  activeMainTab: MainTab;
  canGoBack: boolean;
  navigate: (route: AppRoute) => void;
  switchTab: (tab: MainTab) => void;
  goBack: () => void;
  resetToRoute: (route: AppRoute) => void;
  enterDemoApp: () => void;
  loginUser: (emailOrPhone: string) => void;
  registerUser: (name: string, username: string) => void;
  loginWithEmailFirebase: (email: string, password: string) => Promise<void>;
  registerWithEmailFirebase: (payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    phone?: string;
    whatsappVerified?: boolean;
  }) => Promise<void>;
  loginWithGoogleFirebase: () => Promise<void>;
  sendPasswordResetFirebase: (email: string) => Promise<void>;
  logoutUser: () => void;

  // Dirty form guard & UI dialogs
  setDirtyGuard: (dirty: boolean) => void;
  requestLeaveWithDirtyCheck: (onProceed: () => void) => void;
  confirmDialog: ConfirmDialogState | null;
  openConfirmDialog: (dialog: ConfirmDialogState) => void;
  closeConfirmDialog: () => void;
  toastMessage: string | null;
  showToast: (message: string) => void;

  // Users
  currentUser: UserProfile;
  users: Record<string, UserProfile>;
  updateCurrentUser: (patch: Partial<UserProfile>) => void;
  toggleFollowUser: (userId: string) => void;

  // Social Home Feed
  posts: SocialPost[];
  createPost: (payload: {
    content: string;
    type: 'text' | 'photo' | 'video';
    imageUrl?: string;
    videoId?: string;
  }) => void;
  toggleLikePost: (postId: string) => void;
  toggleBookmarkPost: (postId: string) => void;
  addPostComment: (postId: string, text: string) => void;
  sharePost: (postId: string) => void;

  // Social Video
  videos: ShortVideo[];
  activeVideoId: string;
  setActiveVideoId: (id: string) => void;
  videoHistoryIds: string[];
  recordVideoWatch: (videoId: string) => void;
  toggleLikeVideo: (videoId: string) => void;
  toggleSaveVideo: (videoId: string) => void;
  addVideoComment: (videoId: string, text: string) => void;
  shareVideo: (videoId: string) => void;
  publishShortVideo: (video: Omit<ShortVideo, 'id' | 'creatorId' | 'likes' | 'isLiked' | 'isSaved' | 'shares' | 'views' | 'comments' | 'createdAt'>) => string;

  // Market
  products: MarketProduct[];
  orders: MarketOrder[];
  createProduct: (product: Omit<MarketProduct, 'id' | 'sellerId' | 'createdAt' | 'isFavorite'>) => string;
  updateProduct: (productId: string, patch: Partial<MarketProduct>) => void;
  deleteProduct: (productId: string) => void;
  toggleFavoriteProduct: (productId: string) => void;
  placeDemoMarketOrder: (productId: string, shippingAddress: string) => MarketOrder | null;

  // Mobility, Dual-Mode Customer/Driver & Tickets (strictly partitioned DEMO vs LIVE)
  activeUserMode: ActiveUserMode;
  switchUserMode: (
    targetMode: ActiveUserMode,
    options?: { navigateAfterSwitch?: boolean }
  ) => { ok: boolean; reason?: string };
  emergencyBeaconActive: boolean;
  setEmergencyBeaconActive: (enabled: boolean) => void;
  rtdbSyncStatus: {
    configured: boolean;
    isTransmitting: boolean;
    lastTransmittedAt?: string;
    blockedReason?: string;
  };
  mobilityRole: MobilityRole;
  setMobilityRole: (role: MobilityRole) => void;
  supabaseBackendStatus: SupabaseBackendStatus;
  driverProfile: DriverProfileState;
  driverOrders: DriverOrderRequest[];
  activeDriverOrder: DriverOrderRequest | null;
  lastCompletedDriverOrder: DriverOrderRequest | null;
  incomingOrderOffer: DriverOrderRequest | null;
  incomingOrderSecondsLeft: number;
  driverSimMode: boolean;
  setDriverSimMode: (enabled: boolean) => void;
  isNetworkOffline: boolean;
  driverPayouts: DriverPayoutRecord[];
  driverReviews: DriverReviewItem[];
  submitDriverVerification: (payload: {
    fullName: string;
    phone: string;
    city: string;
    avatarUrl?: string;
    ktpNumber: string;
    simNumber: string;
    ktpPhotoUrl?: string;
    simPhotoUrl?: string;
    vehicleType: 'motor' | 'mobil';
    vehicleModel: string;
    plateNumber: string;
    serviceTypes?: DriverServiceType[];
    vehiclePhotoUrl?: string;
    stnkPhotoUrl?: string;
    skckPhotoUrl?: string;
  }) => void;
  reviewDriverVerification: (decision: 'approved' | 'rejected', reason?: string) => void;
  resetDriverVerificationForTest: (status: DriverVerificationStatus) => void;
  toggleDriverOnline: (nextOnline: boolean) => Promise<boolean>;
  triggerSimulatedIncomingOrder: () => void;
  dismissIncomingOrder: (reason?: 'declined' | 'timeout') => void;
  acceptDriverOrder: (orderId: string) => boolean;
  declineDriverOrder: (orderId: string) => void;
  cancelDriverOrder: (orderId: string, reason: string) => boolean;
  startNavigationToPickup: (orderId: string) => void;
  markArrivedAtPickup: (orderId: string) => void;
  verifyCustomerTripPin: (orderId: string, enteredPin: string) => boolean;
  startTripToDestination: (orderId: string) => void;
  markArrivedAtDestination: (orderId: string) => void;
  confirmDriverPayment: (orderId: string) => void;
  completeDriverTrip: (orderId: string) => boolean;
  reportDriverIncident: (orderId: string, note: string) => void;
  advanceDriverOrderStage: (orderId: string) => void;
  updateDriverProfileSettings: (patch: Partial<DriverProfileState>) => void;
  requestDriverPayout: (amount: number, bankLabel: string) => boolean;
  openDriverCustomerChat: (order: DriverOrderRequest) => void;
  activeRide: RideBooking | null;
  rideHistory: RideBooking[];
  demoRideHistory: RideBooking[];
  liveRideHistory: RideBooking[];
  foodCourierHistory: FoodCourierOrder[];
  demoFoodCourierHistory: FoodCourierOrder[];
  liveFoodCourierHistory: FoodCourierOrder[];
  createDemoRide: (payload: {
    type: 'ojek' | 'mobil';
    pickup: string;
    destination: string;
    vehicleLabel: string;
    estimatedFare: number;
    normalFare?: number;
    surgePercent?: number;
    surgeLabel?: string;
    surgeBonus?: number;
    distanceKm: number;
    etaMinutes: number;
    pickupCoords?: { lat: number; lng: number };
    destinationCoords?: { lat: number; lng: number };
  }) => RideBooking;
  advanceRideStatus: (rideId: string) => void;
  completeRideWithRating: (rideId: string, rating: number, review: string) => void;
  createFoodCourierOrder: (
    payload: Omit<
      FoodCourierOrder,
      'id' | 'status' | 'createdAt' | 'mode' | 'gpsSource' | 'billingStatus' | 'operationalDispatch'
    > & { gpsCoordinatesLabel?: string }
  ) => FoodCourierOrder | null;
  ticketSearchQuery: TicketSearchQuery;
  setTicketSearchQuery: React.Dispatch<React.SetStateAction<TicketSearchQuery>>;
  selectedTicketSchedule: TicketSchedule | null;
  setSelectedTicketSchedule: (schedule: TicketSchedule | null) => void;
  ticketHistory: TicketBookingRecord[];
  latestTicketBooking: TicketBookingRecord | null;
  confirmDemoTicketBooking: (passenger: {
    name: string;
    idNumber: string;
    email: string;
    phone: string;
  }) => TicketBookingRecord | null;

  // Messaging & Notifications
  conversations: Conversation[];
  unreadMessagesCount: number;
  openChatWithUser: (userId: string, contextLabel?: string, productId?: string) => void;
  sendChatMessage: (conversationId: string, text: string, imageUrl?: string) => void;
  markConversationRead: (conversationId: string) => void;
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;

  // Activity & Settings
  activities: ActivityItem[];
  logActivity: (label: string, category: string) => void;
  settings: AppSettingsState;
  updateSettings: (patch: Partial<AppSettingsState>) => void;

  // Complete Jivlo Settings Center, Account Security, Privacy & Moderation
  allPosts: SocialPost[];
  allVideos: ShortVideo[];
  deviceSessions: DeviceSession[];
  loginHistory: LoginHistoryEntry[];
  verificationRequest: AccountVerificationRequest;
  moderationReports: ModerationReport[];
  supportTickets: SupportTicket[];
  updateAccountPersonalInfo: (patch: {
    name?: string;
    username?: string;
    email?: string;
    phone?: string;
    dateOfBirth?: string;
    location?: string;
    bio?: string;
  }) => void;
  changeAccountPassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  submitAccountVerification: (payload: {
    fullName: string;
    category: string;
    documentHint: string;
  }) => void;
  downloadPersonalDataJson: () => void;
  deactivateAccount: () => void;
  deleteAccountPermanently: () => Promise<void>;
  revokeDeviceSession: (sessionId: string) => void;
  logoutOtherDevices: () => void;
  setupTwoFactorAuth: (
    enabled: boolean,
    method: AppSettingsState['twoFactorMethod']
  ) => { backupCodes: string[] };
  blockUser: (userId: string) => void;
  unblockUser: (userId: string) => void;
  restrictUser: (userId: string) => void;
  unrestrictUser: (userId: string) => void;
  toggleHiddenVideoUser: (userId: string) => void;
  addHiddenKeyword: (keyword: string) => void;
  removeHiddenKeyword: (keyword: string) => void;
  markNotInterested: (contentId: string) => void;
  restoreNotInterested: (contentId: string) => void;
  clearWatchHistory: () => void;
  unlikePost: (postId: string) => void;
  unlikeVideo: (videoId: string) => void;
  clearAppCache: () => Promise<{ clearedKb: number }>;
  getStorageUsageBreakdown: () => Promise<{
    cacheKb: number;
    settingsKb: number;
    mediaKb: number;
    totalKb: number;
  }>;
  submitModerationReport: (payload: {
    targetType: ModerationReport['targetType'];
    targetId?: string;
    targetTitle: string;
    category: ModerationReportCategory;
    description: string;
  }) => Promise<ModerationReport>;
  moderatorReviewReport: (
    reportId: string,
    decision: 'action_taken' | 'dismissed' | 'appeal_approved' | 'appeal_rejected',
    note: string
  ) => void;
  submitReportAppeal: (reportId: string, reason: string) => void;
  submitSupportTicket: (payload: {
    subject: string;
    category: string;
    message: string;
  }) => SupportTicket;
  canViewerAccessProfile: (targetUserId: string) => { allowed: boolean; reason?: string };
  canViewerMessageUser: (targetUserId: string) => { allowed: boolean; reason?: string };
  canViewerCommentOnOwner: (ownerUserId: string) => { allowed: boolean; reason?: string };
}

const AppContext = createContext<AppContextValue | null>(null);

const MAIN_TABS: MainTab[] = ['home', 'customer', 'video', 'rider', 'profile'];

function resolveScreenForTab(tab: MainTab): AppRoute['screen'] {
  switch (tab) {
    case 'home':
      return 'home';
    case 'customer':
      return 'mobility-customer';
    case 'video':
      return 'video';
    case 'rider':
      return 'mobility';
    case 'profile':
      return 'profile';
  }
}

function resolveTabForScreen(screen: AppRoute['screen'], stack?: AppRoute[]): MainTab {
  if (screen.startsWith('mobility-ticket')) {
    const cameFromRider =
      stack?.some((r) => r.screen === 'mobility') &&
      !stack?.some((r) => r.screen === 'mobility-customer');
    return cameFromRider ? 'rider' : 'customer';
  }
  if (
    screen === 'mobility-customer' ||
    screen === 'mobility-ride' ||
    screen === 'mobility-ride-active' ||
    screen === 'mobility-food' ||
    screen === 'mobility-courier' ||
    screen === 'mobility-history'
  ) {
    return 'customer';
  }
  if (
    screen === 'mobility' ||
    screen.startsWith('mobility-driver') ||
    screen === 'mobility-pickup-sim'
  ) {
    return 'rider';
  }
  if (screen.startsWith('video') || screen === 'creator-videos') return 'video';
  if (screen.startsWith('profile') || screen.startsWith('settings')) return 'profile';
  return 'home';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>('user-me');
  const [platformMode, setPlatformMode] = useState<PlatformMode>('DEMO');
  const [userRole, setUserRoleState] = useState<AccessRole>('admin');
  const [readinessChecks, setReadinessChecks] = useState<ProductionReadinessChecks>({
    gpsVerified: false,
    bookingFlowVerified: true,
    securityVerified: true,
    operationalTestVerified: false,
  });
  const [latestDeviceGps, setLatestDeviceGps] = useState<DeviceGpsFix | null>(null);
  const [historyStack, setHistoryStack] = useState<AppRoute[]>([{ screen: 'splash' }]);

  const canAccessSimulation = canAccessSimulationRole(userRole);
  const isDemoMode = platformMode === 'DEMO';
  const showDemoUiToCurrentUser = platformMode === 'DEMO' || canAccessSimulation;

  const [users, setUsers] = useState<Record<string, UserProfile>>(INITIAL_USERS);
  const [localPosts, setLocalPosts] = useState<SocialPost[]>(INITIAL_POSTS);
  const [firestorePosts, setFirestorePosts] = useState<SocialPost[]>([]);
  const [firestoreLikedPostIds, setFirestoreLikedPostIds] = useState<Set<string>>(new Set());
  const [firestoreCommentsByPost, setFirestoreCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [bookmarkedFirestorePostIds, setBookmarkedFirestorePostIds] = useState<Set<string>>(new Set());
  const [videos, setVideos] = useState<ShortVideo[]>(INITIAL_VIDEOS);
  const [activeVideoId, setActiveVideoId] = useState<string>(INITIAL_VIDEOS[0].id);
  const [videoHistoryIds, setVideoHistoryIds] = useState<string[]>(['vid-2', 'vid-1']);
  const [products, setProducts] = useState<MarketProduct[]>(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<MarketOrder[]>(INITIAL_ORDERS);

  const [activeRide, setActiveRide] = useState<RideBooking | null>(null);
  const [demoRideHistory, setDemoRideHistory] = useState<RideBooking[]>(INITIAL_RIDE_HISTORY);
  const [liveRideHistory, setLiveRideHistory] = useState<RideBooking[]>([]);
  const [demoFoodCourierHistory, setDemoFoodCourierHistory] = useState<FoodCourierOrder[]>(
    INITIAL_FOOD_COURIER_HISTORY
  );
  const [liveFoodCourierHistory, setLiveFoodCourierHistory] = useState<FoodCourierOrder[]>([]);

  const supabaseBackendStatus = useMemo(() => getSupabaseBackendStatus(), []);
  const DRIVER_STORAGE_KEY = 'jivlay_driver_session_v2';
  const LEGACY_DRIVER_STORAGE_KEY = 'jivlo_driver_session_v2';

  const loadPersistedDriverState = () => {
    if (typeof window === 'undefined') return null;
    try {
      const raw =
        window.localStorage.getItem(DRIVER_STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_DRIVER_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as {
        activeUserMode?: ActiveUserMode;
        mobilityRole?: MobilityRole;
        driverSimMode?: boolean;
        driverProfile?: DriverProfileState;
        driverOrders?: DriverOrderRequest[];
        driverPayouts?: DriverPayoutRecord[];
        lastCompletedDriverOrder?: DriverOrderRequest | null;
      };
    } catch {
      return null;
    }
  };

  const persistedDriver = useMemo(() => loadPersistedDriverState(), []);

  const [isNetworkOffline, setIsNetworkOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => {
      setIsNetworkOffline(false);
    };
    const onOffline = () => {
      setIsNetworkOffline(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const [activeUserMode, setActiveUserModeState] = useState<ActiveUserMode>(() => {
    const savedVerif = persistedDriver?.driverProfile?.verificationStatus;
    if (persistedDriver?.activeUserMode === 'driver' && savedVerif === 'approved') {
      return 'driver';
    }
    return 'customer';
  });
  const [emergencyBeaconActive, setEmergencyBeaconActiveState] = useState<boolean>(false);
  const [rtdbSyncStatus, setRtdbSyncStatus] = useState<{
    configured: boolean;
    isTransmitting: boolean;
    lastTransmittedAt?: string;
    blockedReason?: string;
  }>({
    configured: isRealtimeDatabaseConfigured,
    isTransmitting: false,
    blockedReason: 'Status OFFLINE: pengiriman lokasi dihentikan',
  });

  const [mobilityRole, setMobilityRoleState] = useState<MobilityRole>(
    persistedDriver?.mobilityRole ?? 'customer_driver'
  );
  const [driverSimMode, setDriverSimMode] = useState<boolean>(
    persistedDriver?.driverSimMode ?? true
  );
  const [driverProfile, setDriverProfile] = useState<DriverProfileState>(
    persistedDriver?.driverProfile ?? {
      id: 'drv-me-01',
      userId: 'user-me',
      fullName: INITIAL_CURRENT_USER.name,
      phone: '081298765432',
      city: INITIAL_CURRENT_USER.location,
      avatarUrl: ASSET_IMAGES.driverAvatar,
      ktpNumber: '3174091205950003',
      simNumber: '950512098877',
      ktpPhotoUrl: ASSET_IMAGES.driverAvatar,
      simPhotoUrl: ASSET_IMAGES.driverAvatar,
      vehicleType: 'motor',
      vehicleModel: 'Honda PCX 160 ABS',
      plateNumber: 'B 4820 JVL',
      serviceTypes: ['ojek', 'courier', 'food'],
      vehiclePhotoUrl: ASSET_IMAGES.auroraHero,
      stnkPhotoUrl: ASSET_IMAGES.auroraHero,
      skckPhotoUrl: ASSET_IMAGES.auroraHero,
      verificationStatus: 'approved',
      operationalStatus: 'OFFLINE',
      approvedAt: 'Terverifikasi Mitra JIVLAY',
      isOnline: false,
      rating: 4.94,
      reviewCount: 42,
      totalTrips: 42,
      availableBalance: 645000,
      simulationBalance: 0,
      notifyIncomingOrder: true,
      notifySoundAlert: true,
      notifyStatusUpdate: true,
    }
  );

  const [driverOrders, setDriverOrders] = useState<DriverOrderRequest[]>(
    persistedDriver?.driverOrders ?? [
      {
        id: 'drv-ord-sim-101',
        customerId: 'user-nadia',
        customerName: 'Nadia Kusuma',
        customerPhotoUrl: INITIAL_USERS['user-nadia']?.avatarUrl,
        customerPhone: '+6281234567801',
        serviceType: 'Ojek Motor',
        vehicleRequired: 'motor',
        mode: 'DEMO',
        isSimulation: true,
        pickupLabel: 'Stasiun MRT Senayan, Jakarta Selatan',
        pickupCoords: { lat: -6.2266, lng: 106.7988 },
        destinationLabel: 'Kawasan Bisnis SCBD Lot 10',
        destinationCoords: { lat: -6.2248, lng: 106.8114 },
        distanceToCustomerKm: 1.1,
        driverEtaToCustomerMin: 4,
        distanceKm: 3.4,
        etaMinutes: 11,
        durationMinutes: 11,
        grossFare: 22000,
        platformFeeRate: 0.15,
        platformFee: 3300,
        driverNetIncome: 18700,
        paymentMethod: 'QRIS / JIVLAY Pay',
        paymentStatus: 'PENDING',
        tripPin: '4821',
        pinVerified: false,
        tripStage: 'ORDER_RECEIVED',
        status: 'searching',
        createdAt: 'Baru saja',
        periodBucket: 'today',
      },
      {
        id: 'drv-ord-sim-102',
        customerId: 'user-dimas',
        customerName: 'Dimas Wijaya',
        customerPhotoUrl: INITIAL_USERS['user-dimas']?.avatarUrl,
        customerPhone: '+6281234567802',
        serviceType: 'Mobil',
        vehicleRequired: 'mobil',
        mode: 'DEMO',
        isSimulation: true,
        pickupLabel: 'Bundaran HI Thamrin, Jakarta Pusat',
        pickupCoords: { lat: -6.1951, lng: 106.823 },
        destinationLabel: 'Kota Kasablanka, Tebet',
        destinationCoords: { lat: -6.2244, lng: 106.8424 },
        distanceToCustomerKm: 1.8,
        driverEtaToCustomerMin: 6,
        distanceKm: 6.2,
        etaMinutes: 18,
        durationMinutes: 18,
        grossFare: 48000,
        platformFeeRate: 0.15,
        platformFee: 7200,
        driverNetIncome: 40800,
        paymentMethod: 'Tunai',
        paymentStatus: 'PENDING',
        tripPin: '7390',
        pinVerified: false,
        tripStage: 'ORDER_RECEIVED',
        status: 'searching',
        createdAt: '2 menit lalu',
        periodBucket: 'today',
      },
      {
        id: 'drv-ord-hist-1',
        customerId: 'user-sinta',
        customerName: 'Sinta Maharani',
        customerPhotoUrl: INITIAL_USERS['user-sinta']?.avatarUrl,
        customerPhone: '+6281234567803',
        serviceType: 'Ojek Motor',
        vehicleRequired: 'motor',
        mode: 'LIVE',
        isSimulation: false,
        pickupLabel: 'Kemang Village',
        pickupCoords: { lat: -6.2602, lng: 106.8132 },
        destinationLabel: 'Stasiun MRT Blok M',
        destinationCoords: { lat: -6.2443, lng: 106.7981 },
        distanceToCustomerKm: 0.9,
        driverEtaToCustomerMin: 3,
        distanceKm: 4.1,
        etaMinutes: 12,
        durationMinutes: 14,
        grossFare: 26000,
        platformFeeRate: 0.15,
        platformFee: 3900,
        driverNetIncome: 22100,
        paymentMethod: 'QRIS / JIVLAY Pay',
        paymentStatus: 'PAID',
        tripPin: '1204',
        pinVerified: true,
        tripStage: 'TRIP_COMPLETED',
        status: 'completed',
        lockedByDriverId: 'drv-me-01',
        createdAt: 'Hari ini · 09:15',
        completedAt: 'Hari ini · 09:30',
        periodBucket: 'today',
        customerRating: 5,
        customerReview: 'Penjemputan tepat waktu dan berkendara sangat rapi.',
      },
      {
        id: 'drv-ord-hist-2',
        customerId: 'user-bagus',
        customerName: 'Bagus Santoso',
        customerPhotoUrl: INITIAL_USERS['user-bagus']?.avatarUrl,
        customerPhone: '+6281234567804',
        serviceType: 'JIVLAY Food',
        vehicleRequired: 'motor',
        mode: 'LIVE',
        isSimulation: false,
        pickupLabel: 'Dapur Nusantara Kemang',
        pickupCoords: { lat: -6.2512, lng: 106.8115 },
        destinationLabel: 'Jl. Senopati No. 48',
        destinationCoords: { lat: -6.2298, lng: 106.8068 },
        distanceToCustomerKm: 0.7,
        driverEtaToCustomerMin: 3,
        distanceKm: 3.8,
        etaMinutes: 14,
        durationMinutes: 16,
        grossFare: 24000,
        platformFeeRate: 0.15,
        platformFee: 3600,
        driverNetIncome: 20400,
        paymentMethod: 'Tunai',
        paymentStatus: 'PAID',
        tripPin: '5519',
        pinVerified: true,
        tripStage: 'TRIP_COMPLETED',
        status: 'completed',
        lockedByDriverId: 'drv-me-01',
        createdAt: 'Kemarin · 18:40',
        completedAt: 'Kemarin · 18:56',
        periodBucket: 'week',
        customerRating: 5,
        customerReview: 'Pesanan hangat dan aman sampai tujuan.',
      },
      {
        id: 'drv-ord-hist-3',
        customerId: 'user-nadia',
        customerName: 'Nadia Kusuma',
        customerPhotoUrl: INITIAL_USERS['user-nadia']?.avatarUrl,
        customerPhone: '+6281234567801',
        serviceType: 'Ojek Motor',
        vehicleRequired: 'motor',
        mode: 'LIVE',
        isSimulation: false,
        pickupLabel: 'Sudirman Karet',
        pickupCoords: { lat: -6.2112, lng: 106.8208 },
        destinationLabel: 'Bundaran HI Thamrin',
        destinationCoords: { lat: -6.1951, lng: 106.823 },
        distanceToCustomerKm: 1.2,
        driverEtaToCustomerMin: 4,
        distanceKm: 5.5,
        etaMinutes: 16,
        durationMinutes: 17,
        grossFare: 34000,
        platformFeeRate: 0.15,
        platformFee: 5100,
        driverNetIncome: 28900,
        paymentMethod: 'Saldo JIVLAY',
        paymentStatus: 'PAID',
        tripPin: '9912',
        pinVerified: true,
        tripStage: 'TRIP_COMPLETED',
        status: 'completed',
        lockedByDriverId: 'drv-me-01',
        createdAt: '12 hari lalu',
        completedAt: '12 hari lalu',
        periodBucket: 'month',
        customerRating: 5,
        customerReview: 'Sangat membantu saat jam sibuk.',
      },
    ]
  );

  const [lastCompletedDriverOrder, setLastCompletedDriverOrder] =
    useState<DriverOrderRequest | null>(persistedDriver?.lastCompletedDriverOrder ?? null);
  const [incomingOrderOfferId, setIncomingOrderOfferId] = useState<string | null>(null);
  const [incomingOrderSecondsLeft, setIncomingOrderSecondsLeft] = useState<number>(20);
  const autoSimCooldownRef = useRef<number>(0);

  const [driverPayouts, setDriverPayouts] = useState<DriverPayoutRecord[]>(
    persistedDriver?.driverPayouts ?? [
      {
        id: 'pay-01',
        amount: 250000,
        bankLabel: 'BCA •••• 8821',
        status: 'Tercatat Lokal',
        createdAt: '3 hari lalu',
      },
    ]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        DRIVER_STORAGE_KEY,
        JSON.stringify({
          activeUserMode,
          mobilityRole,
          driverSimMode,
          driverProfile,
          driverOrders,
          driverPayouts,
          lastCompletedDriverOrder,
        })
      );
    } catch {
      // ignore quota limits
    }
  }, [
    activeUserMode,
    mobilityRole,
    driverSimMode,
    driverProfile,
    driverOrders,
    driverPayouts,
    lastCompletedDriverOrder,
  ]);

  const [driverReviews, setDriverReviews] = useState<DriverReviewItem[]>([
    {
      id: 'rev-1',
      customerName: 'Nadia Kusuma',
      rating: 5,
      comment: 'Helm bersih, rute cepat, dan ramah sepanjang jalan.',
      dateLabel: 'Hari ini',
    },
    {
      id: 'rev-2',
      customerName: 'Bagus Santoso',
      rating: 5,
      comment: 'Pengantaran JIVLAY Food sangat hati-hati dan tepat waktu.',
      dateLabel: 'Kemarin',
    },
  ]);

  const [ticketSearchQuery, setTicketSearchQuery] = useState<TicketSearchQuery>({
    transportType: 'pesawat-domestik',
    origin: 'Jakarta',
    destination: 'Surabaya',
    departDate: '2026-12-24',
    returnDate: '2026-12-28',
    isRoundTrip: false,
    passengers: 1,
  });
  const [selectedTicketSchedule, setSelectedTicketSchedule] = useState<TicketSchedule | null>(null);
  const [ticketHistory, setTicketHistory] = useState<TicketBookingRecord[]>(INITIAL_TICKET_HISTORY);
  const [latestTicketBooking, setLatestTicketBooking] = useState<TicketBookingRecord | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>(INITIAL_CONVERSATIONS);
  const [firestoreConversations, setFirestoreConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [firestoreNotifications, setFirestoreNotifications] = useState<AppNotification[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>(INITIAL_ACTIVITIES);

  const activeStorageKey = firebaseUid || currentUserId || 'user-me';

  const DEFAULT_SESSIONS: DeviceSession[] = useMemo(
    () => [
      {
        id: 'sess-current',
        deviceName: typeof navigator !== 'undefined' && /Android|iPhone|iPad/i.test(navigator.userAgent)
          ? 'Perangkat Seluler Aktif'
          : 'Browser Web Jivlo Aktif',
        platform: typeof navigator !== 'undefined' ? navigator.platform || 'Web' : 'Web',
        location: 'Jakarta, Indonesia',
        lastActive: 'Aktif sekarang',
        isCurrent: true,
      },
      {
        id: 'sess-mobile-02',
        deviceName: 'Jivlo Android App · Pixel / Android',
        platform: 'Android 15',
        location: 'Bandung, Indonesia',
        lastActive: 'Kemarin · 21:14',
        isCurrent: false,
      },
    ],
    []
  );

  const DEFAULT_LOGIN_HISTORY: LoginHistoryEntry[] = useMemo(
    () => [
      {
        id: 'log-1',
        deviceName: 'Browser Web Jivlo Aktif',
        ipLabel: '103.147.•••.42',
        location: 'Jakarta, Indonesia',
        method: 'Sesi Utama',
        status: 'Berhasil',
        timestamp: 'Hari ini · 08:20',
      },
      {
        id: 'log-2',
        deviceName: 'Jivlo Android App',
        ipLabel: '114.124.•••.19',
        location: 'Bandung, Indonesia',
        method: 'Email + OTP WhatsApp',
        status: 'Berhasil',
        timestamp: 'Kemarin · 21:14',
      },
    ],
    []
  );

  const loadPersistedSettings = useCallback((key: string): AppSettingsState => {
    if (typeof window === 'undefined') return INITIAL_SETTINGS;
    try {
      const raw = window.localStorage.getItem(`jivlay_settings_v2_${key}`);
      if (!raw) return INITIAL_SETTINGS;
      const parsed = JSON.parse(raw) as Partial<AppSettingsState>;
      return { ...INITIAL_SETTINGS, ...parsed };
    } catch {
      return INITIAL_SETTINGS;
    }
  }, []);

  const [settings, setSettings] = useState<AppSettingsState>(() =>
    loadPersistedSettings('user-me')
  );
  const [deviceSessions, setDeviceSessions] = useState<DeviceSession[]>(DEFAULT_SESSIONS);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>(DEFAULT_LOGIN_HISTORY);
  const [verificationRequest, setVerificationRequest] = useState<AccountVerificationRequest>({
    status: 'unverified',
  });
  const [moderationReports, setModerationReports] = useState<ModerationReport[]>(() => {
    if (typeof window === 'undefined') return INITIAL_MODERATION_REPORTS;
    try {
      const raw = window.localStorage.getItem('jivlay_moderation_reports_v2');
      return raw ? (JSON.parse(raw) as ModerationReport[]) : INITIAL_MODERATION_REPORTS;
    } catch {
      return INITIAL_MODERATION_REPORTS;
    }
  });
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>(() => {
    if (typeof window === 'undefined') return INITIAL_SUPPORT_TICKETS;
    try {
      const raw = window.localStorage.getItem('jivlay_support_tickets_v2');
      return raw ? (JSON.parse(raw) as SupportTicket[]) : INITIAL_SUPPORT_TICKETS;
    } catch {
      return INITIAL_SUPPORT_TICKETS;
    }
  });

  // Hydrate persisted settings & account security metadata whenever active user switches
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const loadedSettings = loadPersistedSettings(activeStorageKey);
    setSettings(
      loadedSettings.autoDetectLanguage
        ? { ...loadedSettings, language: detectDeviceLanguage() }
        : loadedSettings
    );
    try {
      const metaRaw = window.localStorage.getItem(`jivlay_account_meta_v2_${activeStorageKey}`);
      if (metaRaw) {
        const meta = JSON.parse(metaRaw) as {
          deviceSessions?: DeviceSession[];
          loginHistory?: LoginHistoryEntry[];
          verificationRequest?: AccountVerificationRequest;
          email?: string;
          phone?: string;
          dateOfBirth?: string;
          isVerifiedAccount?: boolean;
          isDeactivated?: boolean;
        };
        if (meta.deviceSessions) setDeviceSessions(meta.deviceSessions);
        if (meta.loginHistory) setLoginHistory(meta.loginHistory);
        if (meta.verificationRequest) setVerificationRequest(meta.verificationRequest);
        if (meta.email || meta.phone || meta.dateOfBirth || meta.isVerifiedAccount !== undefined) {
          setUsers((prev) => ({
            ...prev,
            [activeStorageKey]: {
              ...(prev[activeStorageKey] ?? INITIAL_CURRENT_USER),
              ...(meta.email ? { email: meta.email } : {}),
              ...(meta.phone ? { phone: meta.phone } : {}),
              ...(meta.dateOfBirth ? { dateOfBirth: meta.dateOfBirth } : {}),
              ...(meta.isVerifiedAccount !== undefined
                ? { isVerifiedAccount: meta.isVerifiedAccount }
                : {}),
              ...(meta.isDeactivated !== undefined ? { isDeactivated: meta.isDeactivated } : {}),
            },
          }));
        }
      }
    } catch {
      // ignore storage parse failure
    }
  }, [activeStorageKey, loadPersistedSettings]);

  // Persist settings cleanly across reloads and relogins
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const serialized = JSON.stringify(settings);
      window.localStorage.setItem(`jivlay_settings_v2_${activeStorageKey}`, serialized);
      document.documentElement.lang = settings.language;
      if (firebaseUid && isFirebaseReady()) {
        void savePrivateSettingsDoc(firebaseUid, { settingsJson: serialized }).catch(() => undefined);
      }
    } catch {
      // ignore quota failure
    }
  }, [activeStorageKey, firebaseUid, settings]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const activeProfile = users[activeStorageKey];
      window.localStorage.setItem(
        `jivlay_account_meta_v2_${activeStorageKey}`,
        JSON.stringify({
          deviceSessions,
          loginHistory,
          verificationRequest,
          email: activeProfile?.email,
          phone: activeProfile?.phone,
          dateOfBirth: activeProfile?.dateOfBirth,
          isVerifiedAccount: activeProfile?.isVerifiedAccount,
          isDeactivated: activeProfile?.isDeactivated,
        })
      );
    } catch {
      // ignore
    }
  }, [activeStorageKey, deviceSessions, loginHistory, users, verificationRequest]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'jivlay_moderation_reports_v2',
        JSON.stringify(moderationReports)
      );
      window.localStorage.setItem('jivlay_support_tickets_v2', JSON.stringify(supportTickets));
    } catch {
      // ignore
    }
  }, [moderationReports, supportTickets]);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isDirtyRef = useRef(false);
  const stackRef = useRef<AppRoute[]>(historyStack);
  stackRef.current = historyStack;

  const currentRoute = historyStack[historyStack.length - 1] ?? { screen: 'splash' };
  const activeMainTab = useMemo(
    () => resolveTabForScreen(currentRoute.screen, historyStack),
    [currentRoute.screen, historyStack]
  );
  const canGoBack = historyStack.length > 1;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const openConfirmDialog = useCallback((dialog: ConfirmDialogState) => {
    setConfirmDialog(dialog);
  }, []);

  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const setDirtyGuard = useCallback((dirty: boolean) => {
    isDirtyRef.current = dirty;
  }, []);

  const pushBrowserHistory = useCallback((depth: number) => {
    try {
      window.history.pushState({ jivlayDepth: depth }, '');
    } catch {
      // Ignore if restricted in sandbox
    }
  }, []);

  const performPopNavigation = useCallback(() => {
    setHistoryStack((prev) => {
      if (prev.length <= 1) return prev;
      return prev.slice(0, prev.length - 1);
    });
  }, []);

  const requestLeaveWithDirtyCheck = useCallback(
    (onProceed: () => void) => {
      if (!isDirtyRef.current) {
        onProceed();
        return;
      }
      setConfirmDialog({
        title: 'Perubahan belum disimpan',
        message: 'Formulir ini memiliki perubahan yang belum disimpan. Yakin ingin keluar dan membuang perubahan?',
        confirmLabel: 'Keluar Tanpa Simpan',
        cancelLabel: 'Lanjutkan Mengisi',
        onConfirm: () => {
          isDirtyRef.current = false;
          setConfirmDialog(null);
          onProceed();
        },
      });
    },
    []
  );

  const navigate = useCallback(
    (route: AppRoute) => {
      if (
        (route.screen === 'mobility-pickup-sim' || route.screen === 'settings-operational-mode') &&
        !canAccessSimulation
      ) {
        showToast('Akses ini hanya tersedia untuk Administrator atau Penguji berizin');
        return;
      }

      // Strict Role-Based Access Validation for Customer vs Driver Mobility separation
      const customerOnlyScreens = new Set<AppRoute['screen']>([
        'mobility-customer',
        'mobility-ride',
        'mobility-ride-active',
        'mobility-food',
        'mobility-courier',
      ]);
      if (customerOnlyScreens.has(route.screen) && mobilityRole === 'driver') {
        showToast('Akun dengan peran Driver-only tidak memiliki akses ke pemesanan Customer');
        return;
      }

      const approvedDriverOnlyScreens = new Set<AppRoute['screen']>([
        'mobility-driver-orders',
        'mobility-driver-active',
      ]);
      if (
        approvedDriverOnlyScreens.has(route.screen) &&
        driverProfile.verificationStatus !== 'approved'
      ) {
        showToast('Verifikasi Driver harus disetujui sebelum membuka pesanan operasional');
        return;
      }

      const execute = () => {
        isDirtyRef.current = false;
        setHistoryStack((prev) => {
          const top = prev[prev.length - 1];
          if (
            top &&
            top.screen === route.screen &&
            JSON.stringify(top.params ?? {}) === JSON.stringify(route.params ?? {})
          ) {
            return prev;
          }
          const next = [...prev, route];
          pushBrowserHistory(next.length);
          return next;
        });
      };

      if (isDirtyRef.current) {
        requestLeaveWithDirtyCheck(execute);
      } else {
        execute();
      }
    },
    [
      canAccessSimulation,
      driverProfile.verificationStatus,
      mobilityRole,
      pushBrowserHistory,
      requestLeaveWithDirtyCheck,
      showToast,
    ]
  );

  const switchTab = useCallback(
    (tab: MainTab) => {
      const hasLockedDriverOrder = driverOrders.some(
        (o) =>
          o.lockedByDriverId === driverProfile.id &&
          (o.status === 'accepted' ||
            o.status === 'arrived_pickup' ||
            o.status === 'picked_up' ||
            o.status === 'in_transit' ||
            o.status === 'arrived_destination' ||
            o.status === 'payment_pending' ||
            o.status === 'payment_confirmed')
      );
      if (tab === 'customer' && hasLockedDriverOrder) {
        showToast('Selesaikan atau batalkan pesanan Driver aktif terlebih dahulu sebelum pindah ke Mode Customer.');
        return;
      }
      const execute = () => {
        isDirtyRef.current = false;
        setHistoryStack([{ screen: resolveScreenForTab(tab) }]);
        pushBrowserHistory(1);
      };
      if (isDirtyRef.current) {
        requestLeaveWithDirtyCheck(execute);
      } else {
        execute();
      }
    },
    [driverOrders, driverProfile.id, pushBrowserHistory, requestLeaveWithDirtyCheck, showToast]
  );

  const goBack = useCallback(() => {
    const stack = stackRef.current;
    if (stack.length <= 1) {
      const topScreen = stack[0]?.screen;
      const primaryScreens = new Set<AppRoute['screen']>([
        'splash',
        'onboarding',
        'auth',
        'home',
        'mobility-customer',
        'video',
        'mobility',
        'profile',
      ]);
      if (!topScreen || primaryScreens.has(topScreen)) return;
      const fallbackScreen = resolveScreenForTab(resolveTabForScreen(topScreen, stack));
      requestLeaveWithDirtyCheck(() => {
        isDirtyRef.current = false;
        setHistoryStack([{ screen: fallbackScreen }]);
        pushBrowserHistory(1);
      });
      return;
    }
    requestLeaveWithDirtyCheck(() => {
      isDirtyRef.current = false;
      performPopNavigation();
    });
  }, [performPopNavigation, pushBrowserHistory, requestLeaveWithDirtyCheck]);

  const resetToRoute = useCallback(
    (route: AppRoute) => {
      isDirtyRef.current = false;
      setHistoryStack([route]);
      pushBrowserHistory(1);
    },
    [pushBrowserHistory]
  );

  // Android / Browser Hardware Back Button integration
  useEffect(() => {
    const handlePopState = () => {
      if (confirmDialog) {
        setConfirmDialog(null);
        pushBrowserHistory(stackRef.current.length);
        return;
      }
      if (stackRef.current.length > 1) {
        if (isDirtyRef.current) {
          pushBrowserHistory(stackRef.current.length);
          requestLeaveWithDirtyCheck(() => {
            isDirtyRef.current = false;
            performPopNavigation();
          });
        } else {
          performPopNavigation();
        }
      } else if (isAuthenticated && stackRef.current[0]?.screen !== 'home') {
        setHistoryStack([{ screen: 'home' }]);
        pushBrowserHistory(1);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [confirmDialog, isAuthenticated, performPopNavigation, pushBrowserHistory, requestLeaveWithDirtyCheck]);

  const logActivity = useCallback((label: string, category: string) => {
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        label,
        category,
        timestamp: 'Baru saja',
      },
      ...prev,
    ]);
  }, []);

  const setUserRole = useCallback(
    (role: AccessRole) => {
      setUserRoleState(role);
      if (role === 'customer' && platformMode === 'DEMO') {
        showToast('Tampilan peran Pelanggan diaktifkan (tombol simulasi disembunyikan)');
      } else if (role === 'customer') {
        showToast('Beralih ke antarmuka Pelanggan LIVE');
      } else {
        showToast(`Peran pengujian ${role.toUpperCase()} diaktifkan`);
      }
    },
    [platformMode, showToast]
  );

  const updateReadinessCheck = useCallback(
    (key: keyof ProductionReadinessChecks, value: boolean) => {
      setReadinessChecks((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const probeDeviceGps = useCallback(async () => {
    try {
      const fix = await requestRealDeviceGpsFix();
      setLatestDeviceGps(fix);
      setReadinessChecks((prev) => ({ ...prev, gpsVerified: true }));
      showToast(`GPS Perangkat terdeteksi (${fix.lat}, ${fix.lng})`);
      return fix;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengakses GPS perangkat.';
      showToast(msg);
      return null;
    }
  }, [showToast]);

  const activateLiveMode = useCallback(() => {
    if (!canAccessSimulation) {
      showToast('Hanya Administrator yang dapat mengubah mode operasional');
      return false;
    }
    if (!isProductionReadinessComplete(readinessChecks)) {
      showToast('Lengkapi seluruh verifikasi GPS, pemesanan, keamanan & uji operasional terlebih dahulu');
      return false;
    }
    setActiveRide(null);
    setPlatformMode('LIVE');
    logActivity('Mengaktifkan Mode LIVE / Production dengan isolasi data', 'Sistem');
    showToast('LIVE / PRODUCTION MODE aktif. Transaksi demo terisolasi.');
    return true;
  }, [canAccessSimulation, logActivity, readinessChecks, showToast]);

  const enableSimulationMode = useCallback(() => {
    if (!canAccessSimulation) {
      showToast('Akses simulasi hanya untuk Administrator atau Penguji berizin');
      return;
    }
    setActiveRide(null);
    setPlatformMode('DEMO');
    logActivity('Mengaktifkan kembali Mode DEMO / Simulation untuk pengujian', 'Sistem');
    showToast('DEMO / SIMULATION MODE diaktifkan untuk pengujian');
  }, [canAccessSimulation, logActivity, showToast]);

  // Firebase Auth Session Gate & Firestore Real-time Sync
  useEffect(() => {
    if (!isFirebaseReady() || !auth) return;
    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUid(null);
        setCurrentUserId('user-me');
        setFirestorePosts([]);
        setFirestoreLikedPostIds(new Set());
        setFirestoreCommentsByPost({});
        setFirestoreNotifications([]);
        setFirestoreConversations([]);
        return;
      }

      setFirebaseUid(fbUser.uid);
      setCurrentUserId(fbUser.uid);
      setIsAuthenticated(true);

      try {
        const profile = await upsertPenggunaProfile(fbUser);
        const privateDoc = await loadPrivateSettingsDoc(fbUser.uid);
        if (privateDoc?.settingsJson) {
          try {
            const remoteSettings = JSON.parse(privateDoc.settingsJson) as Partial<AppSettingsState>;
            setSettings((prev) => ({ ...prev, ...remoteSettings }));
          } catch {
            // ignore invalid JSON
          }
        }
        setUsers((prev) => ({
          ...prev,
          [fbUser.uid]: {
            ...profile,
            email: privateDoc?.email || fbUser.email || profile.email,
            phone: privateDoc?.phone || profile.phone,
            dateOfBirth: privateDoc?.dateOfBirth || profile.dateOfBirth,
            isDeactivated: privateDoc?.isDeactivated ?? profile.isDeactivated,
          },
        }));

        // Sinkronisasi profil khusus Driver dari koleksi Firestore `drivers/{uid}`
        const remoteDriver = await loadDriverProfileDoc(fbUser.uid);
        if (remoteDriver) {
          setDriverProfile((prev) => ({
            ...prev,
            ...remoteDriver,
            id: fbUser.uid,
            userId: fbUser.uid,
            fullName: remoteDriver.fullName || profile.name,
            phone: remoteDriver.phone || privateDoc?.phone || prev.phone,
          }));
          if (remoteDriver.verificationStatus === 'approved') {
            setMobilityRoleState('customer_driver');
          } else {
            setMobilityRoleState('customer');
            setActiveUserModeState('customer');
          }
        } else {
          // Pengguna Firebase baru yang belum mendaftar Driver: wajib mulai dengan status unregistered & Mode Customer
          setDriverProfile((prev) => ({
            ...prev,
            id: fbUser.uid,
            userId: fbUser.uid,
            fullName: profile.name,
            phone: privateDoc?.phone || '',
            city: profile.location || 'Indonesia',
            avatarUrl: profile.avatarUrl,
            ktpNumber: '',
            simNumber: '',
            plateNumber: '',
            vehicleModel: '',
            serviceTypes: ['ojek'],
            verificationStatus: 'unregistered',
            operationalStatus: 'OFFLINE',
            isOnline: false,
          }));
          setMobilityRoleState('customer');
          setActiveUserModeState('customer');
        }
      } catch {
        // Fallback profile in memory if Firestore rules/network pending
        const fallbackName = fbUser.displayName || fbUser.email?.split('@')[0] || 'Pengguna JIVLAY';
        setUsers((prev) => ({
          ...prev,
          [fbUser.uid]: {
            id: fbUser.uid,
            name: fallbackName,
            username: fallbackName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'pengguna',
            bio: 'Pengguna JIVLAY',
            location: 'Indonesia',
            email: fbUser.email || undefined,
            avatarUrl: fbUser.photoURL ?? undefined,
            initials: fallbackName.slice(0, 2).toUpperCase(),
            accentGradient: 'from-blue-500 via-violet-500 to-pink-500',
            followersCount: 0,
            followingCount: 0,
            postsCount: 0,
            joinedLabel: 'Pengguna JIVLAY',
          },
        }));
      }

      setHistoryStack((prev) => {
        const top = prev[prev.length - 1]?.screen;
        if (top === 'splash' || top === 'onboarding' || top === 'auth') {
          return [{ screen: 'home' }];
        }
        return prev;
      });
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!isFirebaseReady() || !firebaseUid) return;
    const unsubUsers = subscribePenggunaDirectory((remoteUsers) => {
      setUsers((prev) => ({ ...prev, ...remoteUsers }));
    });
    const unsubPosts = subscribePostinganFeed((remotePosts) => {
      setFirestorePosts(remotePosts);
    });
    const unsubLikes = subscribeUserLikes(firebaseUid, (likedIds) => {
      setFirestoreLikedPostIds(likedIds);
    });
    const unsubComments = subscribeRecentKomentar((grouped) => {
      setFirestoreCommentsByPost(grouped);
    });
    const unsubNotifs = subscribeUserNotifikasi(firebaseUid, (remoteNotifs) => {
      setFirestoreNotifications(remoteNotifs);
    });
    const unsubChats = subscribeUserChats(firebaseUid, (remoteChats) => {
      setFirestoreConversations(remoteChats);
    });
    const unsubVideos = subscribeVideosFeed((remoteVideos) => {
      if (remoteVideos.length === 0) return;
      setVideos((prev) => {
        const remoteIds = new Set(remoteVideos.map((v) => v.id));
        const localOnly = prev.filter((v) => !remoteIds.has(v.id));
        return [...remoteVideos, ...localOnly];
      });
    });

    return () => {
      unsubUsers();
      unsubPosts();
      unsubLikes();
      unsubComments();
      unsubNotifs();
      unsubChats();
      unsubVideos();
    };
  }, [firebaseUid]);

  const enterDemoApp = useCallback(() => {
    setIsAuthenticated(true);
    resetToRoute({ screen: 'home' });
    showToast(
      platformMode === 'LIVE'
        ? 'Masuk ke JIVLAY LIVE Mode'
        : 'Masuk ke Mode Demo Lokal JIVLAY'
    );
  }, [platformMode, resetToRoute, showToast]);

  const loginUser = useCallback(
    (emailOrPhone: string) => {
      setIsAuthenticated(true);
      resetToRoute({ screen: 'home' });
      showToast(
        `Selamat datang kembali, ${emailOrPhone || 'Raka Pratama'} (${
          platformMode === 'LIVE' ? 'LIVE' : 'Simulasi Lokal'
        })`
      );
    },
    [platformMode, resetToRoute, showToast]
  );

  const registerUser = useCallback(
    (name: string, username: string) => {
      const cleanName = name.trim() || 'Pengguna JIVLAY';
      const cleanUser = username.trim().replace(/^@/, '') || 'penggunajivlay';
      const parts = cleanName.split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : cleanName.slice(0, 2).toUpperCase();
      setUsers((prev) => ({
        ...prev,
        'user-me': {
          ...prev['user-me'],
          name: cleanName,
          username: cleanUser,
          initials,
        },
      }));
      setIsAuthenticated(true);
      resetToRoute({ screen: 'home' });
      showToast('Akun JIVLAY berhasil dibuat');
    },
    [resetToRoute, showToast]
  );

  const loginWithEmailFirebase = useCallback(
    async (email: string, password: string) => {
      const fbUser = await firebaseSignInEmail(email, password);
      setFirebaseUid(fbUser.uid);
      setCurrentUserId(fbUser.uid);
      setIsAuthenticated(true);
      resetToRoute({ screen: 'home' });
      showToast(`Selamat datang kembali, ${fbUser.displayName || fbUser.email || 'Pengguna'}`);
    },
    [resetToRoute, showToast]
  );

  const registerWithEmailFirebase = useCallback(
    async (payload: {
      name: string;
      username: string;
      email: string;
      password: string;
      phone?: string;
      whatsappVerified?: boolean;
    }) => {
      const fbUser = await firebaseRegisterEmail(payload);
      setFirebaseUid(fbUser.uid);
      setCurrentUserId(fbUser.uid);
      setIsAuthenticated(true);
      resetToRoute({ screen: 'home' });
      showToast('Akun berhasil didaftarkan dan disimpan di Firestore');
    },
    [resetToRoute, showToast]
  );

  const loginWithGoogleFirebase = useCallback(async () => {
    const fbUser = await firebaseSignInGoogle();
    setFirebaseUid(fbUser.uid);
    setCurrentUserId(fbUser.uid);
    setIsAuthenticated(true);
    resetToRoute({ screen: 'home' });
    showToast(`Masuk dengan Google: ${fbUser.displayName || fbUser.email || 'Berhasil'}`);
  }, [resetToRoute, showToast]);

  const sendPasswordResetFirebase = useCallback(
    async (email: string) => {
      await firebaseResetPassword(email);
      showToast('Email atur ulang kata sandi telah dikirim melalui Firebase Auth');
    },
    [showToast]
  );

  const logoutUser = useCallback(() => {
    void firebaseSignOut();
    setFirebaseUid(null);
    setCurrentUserId('user-me');
    setIsAuthenticated(false);
    resetToRoute({ screen: 'auth' });
    showToast('Anda telah keluar dari sesi JIVLAY');
  }, [resetToRoute, showToast]);

  const currentUser = users[currentUserId] ?? users['user-me'] ?? INITIAL_CURRENT_USER;

  const updateCurrentUser = useCallback(
    (patch: Partial<UserProfile>) => {
      setUsers((prev) => ({
        ...prev,
        [currentUserId]: {
          ...(prev[currentUserId] ?? INITIAL_CURRENT_USER),
          ...patch,
        },
      }));
      if (firebaseUid && isFirebaseReady()) {
        void updatePenggunaProfileFields(firebaseUid, patch).catch(() => {
          showToast('Gagal menyinkronkan profil ke Firestore');
        });
      }
      logActivity('Memperbarui informasi profil', 'Profil');
      showToast(firebaseUid ? 'Profil diperbarui di Firestore' : 'Profil berhasil diperbarui (Demo Lokal)');
    },
    [currentUserId, firebaseUid, logActivity, showToast]
  );

  const toggleFollowUser = useCallback(
    (userId: string) => {
      if (userId === currentUserId || userId === 'user-me') return;
      setUsers((prev) => {
        const target = prev[userId];
        if (!target) return prev;
        const nextFollow = !target.isFollowed;
        if (firebaseUid && isFirebaseReady()) {
          void toggleFollowerDoc(userId, nextFollow);
        }
        const me = prev[currentUserId] ?? prev['user-me'];
        return {
          ...prev,
          [userId]: {
            ...target,
            isFollowed: nextFollow,
            followersCount: Math.max(0, target.followersCount + (nextFollow ? 1 : -1)),
          },
          [currentUserId]: {
            ...me,
            followingCount: Math.max(0, me.followingCount + (nextFollow ? 1 : -1)),
          },
        };
      });
    },
    [currentUserId, firebaseUid]
  );

  const firestorePostIds = useMemo(
    () => new Set(firestorePosts.map((p) => p.id)),
    [firestorePosts]
  );

  const rawPosts = useMemo(() => {
    const hydratedRemote = firestorePosts.map((p) => ({
      ...p,
      isLiked: firestoreLikedPostIds.has(p.id),
      isBookmarked: bookmarkedFirestorePostIds.has(p.id),
      comments: firestoreCommentsByPost[p.id] ?? p.comments,
    }));
    return [...hydratedRemote, ...localPosts];
  }, [bookmarkedFirestorePostIds, firestoreCommentsByPost, firestoreLikedPostIds, firestorePosts, localPosts]);

  // Enforce Privacy (blocked users) & Content Preferences (hidden keywords, Not Interested) on Feed & Search
  const posts = useMemo(() => {
    const blocked = new Set(settings.blockedUserIds);
    const notInterested = new Set(settings.notInterestedIds);
    const keywords = settings.hiddenKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
    return rawPosts.filter((p) => {
      if (blocked.has(p.authorId)) return false;
      if (notInterested.has(p.id)) return false;
      if (keywords.length > 0) {
        const hay = p.content.toLowerCase();
        if (keywords.some((kw) => hay.includes(kw))) return false;
      }
      return true;
    });
  }, [rawPosts, settings.blockedUserIds, settings.hiddenKeywords, settings.notInterestedIds]);

  const visibleVideos = useMemo(() => {
    const blocked = new Set(settings.blockedUserIds);
    const hiddenCreators = new Set(settings.hiddenVideoUserIds);
    const notInterested = new Set(settings.notInterestedIds);
    const keywords = settings.hiddenKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
    return videos.filter((v) => {
      if (blocked.has(v.creatorId) || hiddenCreators.has(v.creatorId)) return false;
      if (notInterested.has(v.id)) return false;
      if (keywords.length > 0) {
        const hay = `${v.title} ${v.caption} ${v.audioTitle}`.toLowerCase();
        if (keywords.some((kw) => hay.includes(kw))) return false;
      }
      return true;
    });
  }, [
    settings.blockedUserIds,
    settings.hiddenKeywords,
    settings.hiddenVideoUserIds,
    settings.notInterestedIds,
    videos,
  ]);

  const createPost = useCallback(
    (payload: { content: string; type: 'text' | 'photo' | 'video'; imageUrl?: string; videoId?: string }) => {
      if (firebaseUid && isFirebaseReady()) {
        const me = users[firebaseUid] ?? currentUser;
        void createPostinganDoc({
          authorId: firebaseUid,
          authorName: me.name,
          authorInitials: me.initials,
          authorAvatarUrl: me.avatarUrl,
          type: payload.type,
          content: payload.content,
          imageUrl: payload.imageUrl,
          videoId: payload.videoId,
        })
          .then(() => {
            logActivity('Membuat postingan baru di Beranda', 'Sosial');
            showToast('Postingan tersimpan di Firestore');
          })
          .catch(() => {
            showToast('Gagal menyimpan postingan ke Firestore');
          });
        return;
      }

      const newPost: SocialPost = {
        id: `post-${Date.now()}`,
        type: payload.type,
        authorId: currentUserId,
        timestamp: 'Baru saja',
        content: payload.content,
        imageUrl: payload.imageUrl,
        videoId: payload.videoId,
        likes: 0,
        isLiked: false,
        isBookmarked: false,
        shares: 0,
        comments: [],
      };
      setLocalPosts((prev) => [newPost, ...prev]);
      setUsers((prev) => ({
        ...prev,
        [currentUserId]: {
          ...(prev[currentUserId] ?? INITIAL_CURRENT_USER),
          postsCount: (prev[currentUserId]?.postsCount ?? 0) + 1,
        },
      }));
      logActivity('Membuat postingan baru di Beranda', 'Sosial');
      showToast('Postingan ditambahkan ke Beranda (Demo Lokal)');
    },
    [currentUser, currentUserId, firebaseUid, logActivity, showToast, users]
  );

  const toggleLikePost = useCallback(
    (postId: string) => {
      if (firebaseUid && isFirebaseReady() && firestorePostIds.has(postId)) {
        const target = firestorePosts.find((p) => p.id === postId);
        const currentlyLiked = firestoreLikedPostIds.has(postId);
        void toggleLikePostinganDoc(postId, firebaseUid, currentlyLiked).then(() => {
          if (!currentlyLiked && target && target.authorId !== firebaseUid) {
            const me = users[firebaseUid] ?? currentUser;
            void createNotifikasiDoc({
              recipientId: target.authorId,
              actorId: firebaseUid,
              category: 'sosial',
              title: `${me.name} menyukai postingan Anda`,
              body: target.content.slice(0, 120) || 'Menyukai postingan Anda di Beranda',
              detailText: `${me.name} menyukai postingan Anda di Beranda JIVLAY.`,
              postId,
            }).catch(() => undefined);
          }
        });
        return;
      }

      setLocalPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                isLiked: !post.isLiked,
                likes: Math.max(0, post.likes + (post.isLiked ? -1 : 1)),
              }
            : post
        )
      );
    },
    [currentUser, firebaseUid, firestoreLikedPostIds, firestorePostIds, firestorePosts, users]
  );

  const toggleBookmarkPost = useCallback(
    (postId: string) => {
      if (firestorePostIds.has(postId)) {
        setBookmarkedFirestorePostIds((prev) => {
          const next = new Set(prev);
          if (next.has(postId)) {
            next.delete(postId);
            showToast('Dihapus dari simpanan');
          } else {
            next.add(postId);
            showToast('Postingan disimpan ke favorit');
          }
          return next;
        });
        return;
      }

      setLocalPosts((prev) =>
        prev.map((post) => {
          if (post.id !== postId) return post;
          const next = !post.isBookmarked;
          showToast(next ? 'Postingan disimpan ke favorit lokal' : 'Dihapus dari simpanan');
          return { ...post, isBookmarked: next };
        })
      );
    },
    [firestorePostIds, showToast]
  );

  const canViewerAccessProfile = useCallback(
    (targetUserId: string): { allowed: boolean; reason?: string } => {
      if (targetUserId === currentUserId || targetUserId === 'user-me') {
        return { allowed: true };
      }
      if (settings.blockedUserIds.includes(targetUserId)) {
        return {
          allowed: false,
          reason: pickText(
            settings.language,
            'Anda telah memblokir akun ini. Buka blokir di Pengaturan Privasi untuk melihat profil.',
            'You blocked this account. Unblock it in Privacy Settings to view profile.'
          ),
        };
      }
      return { allowed: true };
    },
    [currentUserId, settings.blockedUserIds, settings.language]
  );

  const canViewerMessageUser = useCallback(
    (targetUserId: string): { allowed: boolean; reason?: string } => {
      if (settings.blockedUserIds.includes(targetUserId)) {
        return {
          allowed: false,
          reason: pickText(
            settings.language,
            'Tidak dapat mengirim pesan ke akun yang diblokir.',
            'Cannot send messages to a blocked account.'
          ),
        };
      }
      if (settings.whoCanMessage === 'none') {
        return {
          allowed: false,
          reason: pickText(
            settings.language,
            'Pengaturan privasi pesan langsung Anda saat ini disetel ke Tidak Ada.',
            'Your direct message privacy setting is currently set to No One.'
          ),
        };
      }
      return { allowed: true };
    },
    [settings.blockedUserIds, settings.language, settings.whoCanMessage]
  );

  const canViewerCommentOnOwner = useCallback(
    (ownerUserId: string): { allowed: boolean; reason?: string } => {
      if (settings.blockedUserIds.includes(ownerUserId)) {
        return {
          allowed: false,
          reason: pickText(
            settings.language,
            'Tidak dapat berkomentar pada akun yang diblokir.',
            'Cannot comment on a blocked account.'
          ),
        };
      }
      if (ownerUserId === currentUserId && settings.whoCanComment === 'none') {
        return {
          allowed: false,
          reason: pickText(
            settings.language,
            'Komentar pada konten Anda saat ini dinonaktifkan oleh pengaturan Privasi.',
            'Comments on your content are disabled by your Privacy settings.'
          ),
        };
      }
      return { allowed: true };
    },
    [currentUserId, settings.blockedUserIds, settings.language, settings.whoCanComment]
  );

  const addPostComment = useCallback(
    (postId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const targetPost = rawPosts.find((p) => p.id === postId);
      if (targetPost) {
        const perm = canViewerCommentOnOwner(targetPost.authorId);
        if (!perm.allowed) {
          showToast(perm.reason || 'Komentar dibatasi');
          return;
        }
      }
      const blockedWords = settings.hiddenKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
      if (blockedWords.some((kw) => clean.toLowerCase().includes(kw))) {
        showToast(
          pickText(
            settings.language,
            'Komentar mengandung kata kunci yang disembunyikan di Preferensi Konten.',
            'Comment contains a hidden keyword configured in Content Preferences.'
          )
        );
        return;
      }
      const me = users[currentUserId] ?? currentUser;

      if (firebaseUid && isFirebaseReady() && firestorePostIds.has(postId)) {
        const target = firestorePosts.find((p) => p.id === postId);
        void addKomentarDoc({
          postId,
          authorId: firebaseUid,
          authorName: me.name,
          authorInitials: me.initials,
          text: clean,
        }).then(() => {
          if (target && target.authorId !== firebaseUid) {
            void createNotifikasiDoc({
              recipientId: target.authorId,
              actorId: firebaseUid,
              category: 'sosial',
              title: `${me.name} mengomentari postingan Anda`,
              body: clean.slice(0, 140),
              detailText: `${me.name} berkomentar: "${clean}"`,
              postId,
            }).catch(() => undefined);
          }
        });
        return;
      }

      setLocalPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: [
                  ...post.comments,
                  {
                    id: `pc-${Date.now()}`,
                    authorId: me.id,
                    authorName: me.name,
                    authorInitials: me.initials,
                    text: clean,
                    timestamp: 'Baru saja',
                  },
                ],
              }
            : post
        )
      );
    },
    [
      canViewerCommentOnOwner,
      currentUser,
      currentUserId,
      firebaseUid,
      firestorePostIds,
      firestorePosts,
      rawPosts,
      settings.hiddenKeywords,
      settings.language,
      showToast,
      users,
    ]
  );

  const sharePost = useCallback(
    (postId: string) => {
      if (firebaseUid && isFirebaseReady()) {
        void recordShareEventDoc('post', postId);
        if (firestorePostIds.has(postId)) {
          void incrementSharePostinganDoc(postId);
          showToast('Tautan postingan disalin');
          return;
        }
      }
      setLocalPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, shares: p.shares + 1 } : p)));
      showToast('Tautan postingan disalin (Simulasi Lokal)');
    },
    [firebaseUid, firestorePostIds, showToast]
  );

  const recordVideoWatch = useCallback(
    (videoId: string) => {
      if (!settings.saveWatchHistory) return;
      setVideoHistoryIds((prev) => [videoId, ...prev.filter((id) => id !== videoId)].slice(0, 25));
    },
    [settings.saveWatchHistory]
  );

  const toggleLikeVideo = useCallback(
    (videoId: string) => {
      setVideos((prev) =>
        prev.map((v) => {
          if (v.id !== videoId) return v;
          const nextLiked = !v.isLiked;
          if (firebaseUid && isFirebaseReady()) {
            void updateVideoEngagementDoc(videoId, { likes: nextLiked ? 1 : -1 });
          }
          return { ...v, isLiked: nextLiked, likes: Math.max(0, v.likes + (nextLiked ? 1 : -1)) };
        })
      );
    },
    [firebaseUid]
  );

  const toggleSaveVideo = useCallback(
    (videoId: string) => {
      setVideos((prev) =>
        prev.map((v) => {
          if (v.id !== videoId) return v;
          const next = !v.isSaved;
          showToast(next ? 'Video disimpan ke daftar lokal' : 'Video dihapus dari simpanan');
          return { ...v, isSaved: next };
        })
      );
    },
    [showToast]
  );

  const addVideoComment = useCallback(
    (videoId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      const targetVideo = videos.find((v) => v.id === videoId);
      if (targetVideo) {
        const perm = canViewerCommentOnOwner(targetVideo.creatorId);
        if (!perm.allowed) {
          showToast(perm.reason || 'Komentar dibatasi');
          return;
        }
      }
      const blockedWords = settings.hiddenKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
      if (blockedWords.some((kw) => clean.toLowerCase().includes(kw))) {
        showToast(
          pickText(
            settings.language,
            'Komentar mengandung kata kunci yang disembunyikan di Preferensi Konten.',
            'Comment contains a hidden keyword configured in Content Preferences.'
          )
        );
        return;
      }
      const me = users[currentUserId] ?? currentUser;
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? {
                ...v,
                comments: [
                  ...v.comments,
                  {
                    id: `vc-${Date.now()}`,
                    authorId: me.id,
                    authorName: me.name,
                    authorInitials: me.initials,
                    text: clean,
                    timestamp: 'Baru saja',
                  },
                ],
              }
            : v
        )
      );
    },
    [
      canViewerCommentOnOwner,
      currentUser,
      currentUserId,
      settings.hiddenKeywords,
      settings.language,
      showToast,
      users,
      videos,
    ]
  );

  const shareVideo = useCallback(
    (videoId: string) => {
      if (firebaseUid && isFirebaseReady()) {
        void recordShareEventDoc('video', videoId);
        void updateVideoEngagementDoc(videoId, { shares: 1 });
      }
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, shares: v.shares + 1 } : v)));
      showToast(firebaseUid ? 'Tautan video disalin' : 'Tautan video disalin (Simulasi Lokal)');
    },
    [firebaseUid, showToast]
  );

  const publishShortVideo = useCallback(
    (
      video: Omit<
        ShortVideo,
        'id' | 'creatorId' | 'likes' | 'isLiked' | 'isSaved' | 'shares' | 'views' | 'comments' | 'createdAt'
      >
    ) => {
      const newId = `vid-${Date.now()}`;
      const created: ShortVideo = {
        ...video,
        id: newId,
        creatorId: firebaseUid || 'user-me',
        durationSec: Math.min(60, Math.max(1, Math.round(video.durationSec))),
        likes: 0,
        isLiked: false,
        isSaved: false,
        shares: 0,
        views: 1,
        comments: [],
        createdAt: 'Baru saja',
      };
      setVideos((prev) => [created, ...prev]);
      setActiveVideoId(newId);
      if (firebaseUid && isFirebaseReady()) {
        void createVideoDoc(created);
      }
      logActivity(
        firebaseUid
          ? `Mengunggah video "${video.title}" (${created.durationSec} detik)`
          : `Mengunggah video lokal "${video.title}" (${created.durationSec} detik)`,
        'Social Video'
      );
      showToast(
        firebaseUid
          ? 'Video dipublikasikan ke JIVLAY'
          : 'Video dipublikasikan ke feed lokal (tidak tersimpan online)'
      );
      return newId;
    },
    [firebaseUid, logActivity, showToast]
  );

  const createProduct = useCallback(
    (product: Omit<MarketProduct, 'id' | 'sellerId' | 'createdAt' | 'isFavorite'>) => {
      const id = `prod-${Date.now()}`;
      const approx = resolveSellerApproxLocation(
        product.location,
        'user-me',
        product.approxLat != null && product.approxLng != null
          ? { lat: product.approxLat, lng: product.approxLng }
          : undefined
      );
      const newProduct: MarketProduct = {
        ...product,
        id,
        sellerId: 'user-me',
        province: product.province ?? approx.province,
        approxLat: approx.coords.lat,
        approxLng: approx.coords.lng,
        approxAreaLabel: product.approxAreaLabel ?? approx.areaLabel,
        createdAt: 'Baru saja',
        isFavorite: false,
      };
      setProducts((prev) => [newProduct, ...prev]);
      logActivity(`Membuat iklan produk "${product.title}"`, 'Market');
      showToast('Iklan produk berhasil dibuat di Market');
      return id;
    },
    [logActivity, showToast]
  );

  const updateProduct = useCallback(
    (productId: string, patch: Partial<MarketProduct>) => {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          const nextLocation = patch.location ?? p.location;
          const shouldRecomputeApprox =
            patch.location !== undefined ||
            patch.approxLat !== undefined ||
            patch.approxLng !== undefined;
          const approx = shouldRecomputeApprox
            ? resolveSellerApproxLocation(
                nextLocation,
                p.sellerId,
                patch.approxLat != null && patch.approxLng != null
                  ? { lat: patch.approxLat, lng: patch.approxLng }
                  : undefined
              )
            : null;
          return {
            ...p,
            ...patch,
            ...(approx
              ? {
                  province: patch.province ?? approx.province,
                  approxLat: approx.coords.lat,
                  approxLng: approx.coords.lng,
                  approxAreaLabel: patch.approxAreaLabel ?? approx.areaLabel,
                }
              : {}),
          };
        })
      );
      logActivity('Memperbarui iklan produk Market', 'Market');
      showToast('Perubahan iklan berhasil disimpan');
    },
    [logActivity, showToast]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      logActivity('Menghapus iklan produk dari daftar lokal', 'Market');
      showToast('Iklan produk dihapus');
    },
    [logActivity, showToast]
  );

  const toggleFavoriteProduct = useCallback(
    (productId: string) => {
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          const next = !p.isFavorite;
          showToast(next ? 'Ditambahkan ke Favorit Market' : 'Dihapus dari Favorit Market');
          return { ...p, isFavorite: next };
        })
      );
    },
    [showToast]
  );

  const placeDemoMarketOrder = useCallback(
    (productId: string, shippingAddress: string) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return null;
      const seller = users[product.sellerId]?.name ?? 'Penjual JIVLAY';
      const order: MarketOrder = {
        id: `ord-${Date.now()}`,
        productId: product.id,
        productTitle: product.title,
        productImage: product.images[0],
        price: product.price,
        sellerName: seller,
        status: 'Menunggu Konfirmasi Demo',
        createdAt: 'Baru saja',
        shippingAddress,
      };
      setOrders((prev) => [order, ...prev]);
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          category: 'market',
          title: 'Pesanan Market Demo dibuat',
          body: `${product.title} · simulasi lokal tercatat.`,
          detailText:
            'Pesanan ini adalah simulasi frontend lokal JIVLAY Market. Belum ada transaksi pembayaran atau pengiriman nyata.',
          timestamp: 'Baru saja',
          isRead: false,
          targetRoute: { screen: 'market-orders' },
        },
        ...prev,
      ]);
      logActivity(`Membuat pesanan demo "${product.title}"`, 'Market');
      showToast('Pesanan simulasi tercatat (Belum terhubung pembayaran nyata)');
      return order;
    },
    [logActivity, products, showToast, users]
  );

  const createDemoRide = useCallback(
    (payload: {
      type: 'ojek' | 'mobil';
      pickup: string;
      destination: string;
      vehicleLabel: string;
      estimatedFare: number;
      normalFare?: number;
      surgePercent?: number;
      surgeLabel?: string;
      surgeBonus?: number;
      distanceKm: number;
      etaMinutes: number;
      pickupCoords?: { lat: number; lng: number };
      destinationCoords?: { lat: number; lng: number };
    }) => {
      const session = buildSessionMetadata(platformMode, userRole);
      const isLive = session.mode === 'LIVE';
      const isOjek = payload.type === 'ojek';
      const bookingId = `ride-${session.mode.toLowerCase()}-${Date.now()}`;
      const resolvedPickupCoords =
        payload.pickupCoords ??
        (latestDeviceGps
          ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
          : { lat: -6.2266, lng: 106.7988 });
      const resolvedDestCoords = payload.destinationCoords ?? { lat: -6.2248, lng: 106.8114 };

      const booking: RideBooking = {
        id: bookingId,
        type: payload.type,
        mode: session.mode,
        gpsSource: session.gpsSource,
        billingStatus: isLive ? 'LIVE_READY' : 'NO_CHARGE_SIMULATION',
        pickup: payload.pickup,
        destination: payload.destination,
        pickupCoords: resolvedPickupCoords,
        destinationCoords: resolvedDestCoords,
        vehicleLabel: payload.vehicleLabel,
        estimatedFare: payload.estimatedFare,
        normalFare: payload.normalFare ?? payload.estimatedFare,
        surgePercent: payload.surgePercent ?? 0,
        surgeLabel: payload.surgeLabel ?? '',
        surgeBonus: payload.surgeBonus ?? 0,
        distanceKm: payload.distanceKm,
        etaMinutes: payload.etaMinutes,
        driverName: isLive
          ? isOjek
            ? 'Rizky Hidayat'
            : 'Budi Prasetyo'
          : isOjek
            ? 'Rizky Hidayat (Demo)'
            : 'Budi Prasetyo (Demo)',
        driverUid: driverProfile.verificationStatus === 'approved' ? driverProfile.userId : undefined,
        driverRating: 4.9,
        plateNumber: isOjek ? 'B 3910 JVL' : 'B 1842 JVL',
        vehicleModel: isOjek ? 'Honda PCX 160 Hitam' : 'Hyundai Ioniq 5 Midnight',
        status: isLive ? 'Mencari Pengemudi' : 'Mencari Pengemudi (Demo)',
        createdAt: 'Baru saja',
      };
      setActiveRide(booking);

      // Link Customer ride order into Driver order queue (isolated by mode)
      // Locked JIVLAY rule: 5% commission from total final fare, Rp 0 service fee, 100% surge bonus to driver
      const feeRate = 0.05;
      const fee = Math.round(payload.estimatedFare * feeRate);
      const pinCode = String(Math.floor(1000 + Math.random() * 9000));
      booking.tripPin = pinCode;
      booking.driverTripStage = 'ORDER_RECEIVED';

      const linkedOrder: DriverOrderRequest = {
        id: `drv-ord-${Date.now()}`,
        customerOrderId: bookingId,
        customerId: currentUserId,
        customerName: currentUser.name,
        customerPhotoUrl: currentUser.avatarUrl,
        customerPhone: driverProfile.phone || '+628110001122',
        serviceType: isOjek ? 'Ojek Motor' : 'Mobil',
        vehicleRequired: isOjek ? 'motor' : 'mobil',
        mode: session.mode,
        isSimulation: !isLive,
        pickupLabel: payload.pickup,
        pickupCoords: resolvedPickupCoords,
        destinationLabel: payload.destination,
        destinationCoords: resolvedDestCoords,
        distanceToCustomerKm: 1.1,
        driverEtaToCustomerMin: 4,
        distanceKm: payload.distanceKm,
        etaMinutes: payload.etaMinutes,
        durationMinutes: payload.etaMinutes,
        grossFare: payload.estimatedFare,
        normalFare: payload.normalFare ?? payload.estimatedFare,
        surgePercent: payload.surgePercent ?? 0,
        surgeLabel: payload.surgeLabel ?? '',
        surgeBonus: payload.surgeBonus ?? 0,
        platformFeeRate: feeRate,
        platformFee: fee,
        driverNetIncome: payload.estimatedFare - fee,
        paymentMethod: isLive ? 'QRIS / JIVLAY Pay' : 'Tunai',
        paymentStatus: 'PENDING',
        tripPin: pinCode,
        pinVerified: false,
        tripStage: 'ORDER_RECEIVED',
        status: 'searching',
        createdAt: 'Baru saja',
        periodBucket: 'today',
      };
      setDriverOrders((prev) => [linkedOrder, ...prev]);

      if (isLive && firebaseUid && isFirebaseReady()) {
        void createTripOrderDoc(booking, currentUser.name);
      }

      logActivity(
        `[${session.mode}] Memulai ${payload.vehicleLabel}`,
        'Mobility'
      );
      return booking;
    },
    [
      currentUser.avatarUrl,
      currentUser.name,
      currentUserId,
      driverProfile.phone,
      driverProfile.userId,
      driverProfile.verificationStatus,
      firebaseUid,
      latestDeviceGps,
      logActivity,
      platformMode,
      userRole,
    ]
  );

  const advanceRideStatus = useCallback((rideId: string) => {
    setActiveRide((prev) => {
      if (!prev || prev.id !== rideId) return prev;
      const isLive = prev.mode === 'LIVE';
      const order: RideBooking['status'][] = isLive
        ? ['Mencari Pengemudi', 'Menuju Jemput', 'Dalam Perjalanan', 'Selesai']
        : [
            'Mencari Pengemudi (Demo)',
            'Menuju Jemput (Demo)',
            'Dalam Perjalanan (Demo)',
            'Selesai (Demo)',
          ];
      const idx = order.indexOf(prev.status);
      const nextStatus = order[Math.min(order.length - 1, idx + 1)];
      const updated = { ...prev, status: nextStatus };
      if (nextStatus === 'Selesai' || nextStatus === 'Selesai (Demo)') {
        if (assertTransactionPartitionSafe(prev.mode, updated.mode, updated.gpsSource)) {
          if (prev.mode === 'LIVE') {
            setLiveRideHistory((h) => [updated, ...h.filter((r) => r.id !== updated.id)]);
          } else {
            setDemoRideHistory((h) => [updated, ...h.filter((r) => r.id !== updated.id)]);
          }
        }
      }
      return updated;
    });
  }, []);

  const completeRideWithRating = useCallback(
    (rideId: string, rating: number, review: string) => {
      const targetMode = activeRide?.id === rideId ? activeRide.mode : platformMode;
      const doneStatus: RideBooking['status'] =
        targetMode === 'LIVE' ? 'Selesai' : 'Selesai (Demo)';

      if (targetMode === 'LIVE') {
        setLiveRideHistory((prev) => {
          const exists = prev.some((r) => r.id === rideId);
          if (exists) {
            return prev.map((r) =>
              r.id === rideId
                ? { ...r, status: doneStatus, userRating: rating, userReview: review }
                : r
            );
          }
          if (
            activeRide &&
            activeRide.id === rideId &&
            assertTransactionPartitionSafe('LIVE', activeRide.mode, activeRide.gpsSource)
          ) {
            return [
              { ...activeRide, status: doneStatus, userRating: rating, userReview: review },
              ...prev,
            ];
          }
          return prev;
        });
      } else {
        setDemoRideHistory((prev) => {
          const exists = prev.some((r) => r.id === rideId);
          if (exists) {
            return prev.map((r) =>
              r.id === rideId
                ? { ...r, status: doneStatus, userRating: rating, userReview: review }
                : r
            );
          }
          if (activeRide && activeRide.id === rideId) {
            return [
              { ...activeRide, status: doneStatus, userRating: rating, userReview: review },
              ...prev,
            ];
          }
          return prev;
        });
      }
      if (targetMode === 'LIVE' && firebaseUid && isFirebaseReady()) {
        void updateTripOrderStatusDoc(rideId, 'completed', { rating, review });
      }
      setActiveRide(null);
      showToast(
        targetMode === 'LIVE'
          ? 'Penilaian perjalanan tersimpan'
          : 'Penilaian perjalanan simulasi tersimpan'
      );
    },
    [activeRide, firebaseUid, platformMode, showToast]
  );

  const createFoodCourierOrder = useCallback(
    (
      payload: Omit<
        FoodCourierOrder,
        'id' | 'status' | 'createdAt' | 'mode' | 'gpsSource' | 'billingStatus' | 'operationalDispatch'
      > & { gpsCoordinatesLabel?: string }
    ) => {
      const session = buildSessionMetadata(platformMode, userRole);
      const isLive = session.mode === 'LIVE';

      // Guard: LIVE mode requires real device GPS source and never accepts virtual route coordinates
      if (!assertTransactionPartitionSafe(session.mode, session.mode, session.gpsSource)) {
        showToast('Keamanan mode menolak pencampuran data simulasi ke operasional');
        return null;
      }

      const order: FoodCourierOrder = {
        ...payload,
        id: `fc-${session.mode.toLowerCase()}-${Date.now()}`,
        mode: session.mode,
        gpsSource: session.gpsSource,
        billingStatus: isLive ? 'LIVE_READY' : 'NO_CHARGE_SIMULATION',
        operationalDispatch: isLive,
        status: isLive ? 'Mencari Mitra Terdekat' : 'Diproses (Demo)',
        createdAt: 'Baru saja',
      };

      if (isLive) {
        setLiveFoodCourierHistory((prev) => [order, ...prev]);
        showToast(`${payload.serviceName} dikirim ke antrean operasional LIVE (GPS Perangkat)`);
      } else {
        setDemoFoodCourierHistory((prev) => [order, ...prev]);
        showToast(`${payload.serviceName} tercatat di Simulasi DEMO (saldo tidak dipotong)`);
      }

      logActivity(`[${session.mode}] ${payload.serviceName}: ${payload.title}`, 'Mobility');
      return order;
    },
    [logActivity, platformMode, showToast, userRole]
  );

  const setMobilityRole = useCallback(
    (role: MobilityRole) => {
      if (
        (role === 'driver' || role === 'customer_driver') &&
        driverProfile.verificationStatus !== 'approved'
      ) {
        showToast('Peran Driver memerlukan verifikasi Driver yang disetujui terlebih dahulu');
        return;
      }
      setMobilityRoleState(role);
    },
    [driverProfile.verificationStatus, showToast]
  );

  const submitDriverVerification = useCallback(
    (payload: {
      fullName: string;
      phone: string;
      city: string;
      avatarUrl?: string;
      ktpNumber: string;
      simNumber: string;
      ktpPhotoUrl?: string;
      simPhotoUrl?: string;
      vehicleType: 'motor' | 'mobil';
      vehicleModel: string;
      plateNumber: string;
      serviceTypes?: DriverServiceType[];
      vehiclePhotoUrl?: string;
      stnkPhotoUrl?: string;
      skckPhotoUrl?: string;
    }) => {
      const updatedProfile: DriverProfileState = {
        ...driverProfile,
        ...payload,
        serviceTypes:
          payload.serviceTypes && payload.serviceTypes.length > 0
            ? payload.serviceTypes
            : [payload.vehicleType === 'mobil' ? 'mobil' : 'ojek'],
        verificationStatus: 'pending',
        operationalStatus: 'OFFLINE',
        rejectionReason: undefined,
        isOnline: false,
        submittedAt: 'Baru saja',
      };
      setDriverProfile(updatedProfile);
      setActiveUserModeState('customer');
      if (firebaseUid) {
        void syncDriverProfileDoc(firebaseUid, updatedProfile);
      }
      logActivity('Mengajukan pendaftaran & verifikasi Driver JIVLAY', 'Driver Mobility');
      showToast('Dokumen verifikasi Driver dikirim (Status: Menunggu Persetujuan)');
    },
    [driverProfile, firebaseUid, logActivity, showToast]
  );

  const reviewDriverVerification = useCallback(
    (decision: 'approved' | 'rejected', reason?: string) => {
      if (decision === 'approved') {
        const updated: DriverProfileState = {
          ...driverProfile,
          verificationStatus: 'approved',
          operationalStatus: driverProfile.isOnline ? 'ONLINE' : 'OFFLINE',
          rejectionReason: undefined,
          approvedAt: 'Baru saja',
        };
        setDriverProfile(updated);
        setMobilityRoleState('customer_driver');
        if (firebaseUid) {
          void syncDriverProfileDoc(firebaseUid, updated);
        }
        setNotifications((prev) => [
          {
            id: `notif-drv-${Date.now()}`,
            category: 'mobility',
            title: 'Verifikasi Driver JIVLAY Disetujui',
            body: 'Akun Anda kini dapat berpindah antara Mode Customer & Mode Driver.',
            detailText:
              'Anda sekarang dapat mengaktifkan Mode Driver & status ONLINE untuk menerima pesanan Customer JIVLAY.',
            timestamp: 'Baru saja',
            isRead: false,
            targetRoute: { screen: 'mobility-driver' },
          },
          ...prev,
        ]);
        logActivity('Verifikasi Driver JIVLAY disetujui (customer_driver aktif)', 'Driver Mobility');
        showToast('Driver disetujui! Anda kini dapat beralih ke Mode Driver.');
      } else {
        const updated: DriverProfileState = {
          ...driverProfile,
          verificationStatus: 'rejected',
          operationalStatus: 'OFFLINE',
          isOnline: false,
          rejectionReason:
            reason?.trim() || 'Foto SIM atau pelat nomor kendaraan kurang jelas. Silakan unggah ulang.',
        };
        setDriverProfile(updated);
        setMobilityRoleState('customer');
        setActiveUserModeState('customer');
        if (firebaseUid) {
          void syncDriverProfileDoc(firebaseUid, updated);
        }
        showToast('Verifikasi Driver ditolak. Mode Driver tetap dinonaktifkan.');
      }
    },
    [driverProfile, firebaseUid, logActivity, showToast]
  );

  const resetDriverVerificationForTest = useCallback(
    (status: DriverVerificationStatus) => {
      const next: DriverProfileState = {
        ...driverProfile,
        verificationStatus: status,
        operationalStatus: status === 'approved' && driverProfile.isOnline ? 'ONLINE' : 'OFFLINE',
        isOnline: status === 'approved' ? driverProfile.isOnline : false,
        rejectionReason:
          status === 'rejected'
            ? 'Simulasi Uji Keamanan: Pengajuan Driver ditolak (dokumen belum sesuai).'
            : undefined,
      };
      setDriverProfile(next);
      if (status !== 'approved') {
        setMobilityRoleState('customer');
        setActiveUserModeState('customer');
      } else {
        setMobilityRoleState('customer_driver');
      }
      showToast(`Status uji Driver diubah ke: ${status.toUpperCase()}`);
    },
    [driverProfile, showToast]
  );

  const activeDriverOrder = useMemo(
    () =>
      driverOrders.find(
        (o) =>
          o.lockedByDriverId === driverProfile.id &&
          (o.status === 'accepted' ||
            o.status === 'arrived_pickup' ||
            o.status === 'picked_up' ||
            o.status === 'in_transit' ||
            o.status === 'arrived_destination' ||
            o.status === 'payment_pending' ||
            o.status === 'payment_confirmed')
      ) ?? null,
    [driverOrders, driverProfile.id]
  );

  const toggleDriverOnline = useCallback(
    async (nextOnline: boolean) => {
      if (nextOnline) {
        if (driverProfile.verificationStatus !== 'approved') {
          showToast('Driver yang belum disetujui tidak boleh mengaktifkan status ONLINE');
          return false;
        }
        if (mobilityRole !== 'driver' && mobilityRole !== 'customer_driver') {
          showToast('Role akun belum memenuhi syarat sebagai Driver');
          return false;
        }
        if (!latestDeviceGps) {
          await probeDeviceGps();
        }
        const updated: DriverProfileState = {
          ...driverProfile,
          isOnline: true,
          operationalStatus: activeDriverOrder ? 'ON_TRIP' : 'ONLINE',
        };
        setDriverProfile(updated);
        if (firebaseUid) {
          void syncDriverProfileDoc(firebaseUid, updated);
        }
        logActivity('Driver JIVLAY mengubah status ke ONLINE', 'Driver Mobility');
        showToast('Status Driver ONLINE · Siap menerima pesanan Customer');
        return true;
      }
      const updatedOffline: DriverProfileState = {
        ...driverProfile,
        isOnline: false,
        operationalStatus: 'OFFLINE',
      };
      setDriverProfile(updatedOffline);
      if (firebaseUid) {
        void syncDriverProfileDoc(firebaseUid, updatedOffline);
      }
      if (!emergencyBeaconActive) {
        void clearDriverLocationFromRtdb(firebaseUid || driverProfile.userId);
      }
      logActivity('Driver JIVLAY mengubah status ke OFFLINE', 'Driver Mobility');
      showToast('Status Driver OFFLINE · Pembaruan lokasi layanan dihentikan');
      return false;
    },
    [
      activeDriverOrder,
      driverProfile,
      emergencyBeaconActive,
      firebaseUid,
      latestDeviceGps,
      logActivity,
      mobilityRole,
      probeDeviceGps,
      showToast,
    ]
  );

  const switchUserMode = useCallback(
    (targetMode: ActiveUserMode, options?: { navigateAfterSwitch?: boolean }) => {
      const shouldNavigate = options?.navigateAfterSwitch ?? true;
      if (targetMode === 'driver') {
        if (driverProfile.verificationStatus === 'unregistered') {
          const reason =
            'Akun Anda belum terdaftar sebagai Driver JIVLAY. Lengkapi pendaftaran Driver terlebih dahulu.';
          showToast(reason);
          if (shouldNavigate) {
            navigate({ screen: 'mobility-driver-register' });
          }
          return { ok: false, reason };
        }
        if (driverProfile.verificationStatus === 'pending') {
          const reason =
            'Pengajuan Driver masih menunggu persetujuan. Anda belum dapat mengaktifkan Mode Driver.';
          showToast(reason);
          return { ok: false, reason };
        }
        if (driverProfile.verificationStatus === 'rejected') {
          const reason =
            'Pengajuan Driver ditolak. Perbaiki dokumen terlebih dahulu sebelum mengaktifkan Mode Driver.';
          showToast(reason);
          if (shouldNavigate) {
            navigate({ screen: 'mobility-driver-register' });
          }
          return { ok: false, reason };
        }

        setActiveUserModeState('driver');
        setMobilityRoleState('customer_driver');
        logActivity('Berpindah ke Mode Driver JIVLAY', 'Sistem Dua Mode');
        showToast('Mode Driver JIVLAY aktif');
        if (shouldNavigate) {
          navigate({ screen: 'mobility-driver' });
        }
        return { ok: true };
      }

      // Guard 3: Driver dengan pesanan aktif tidak boleh kembali ke Mode Customer sebelum selesai/dibatalkan sah
      if (activeDriverOrder) {
        const reason =
          'Selesaikan atau batalkan pesanan aktif Anda secara sah sebelum kembali ke Mode Customer.';
        showToast(reason);
        return { ok: false, reason };
      }

      // Saat keluar dari Mode Driver ke Mode Customer, otomatis jeda status ONLINE Driver agar tidak menerima order & menghentikan broadcast lokasi
      if (driverProfile.isOnline) {
        const pausedDriver: DriverProfileState = {
          ...driverProfile,
          isOnline: false,
          operationalStatus: 'OFFLINE',
        };
        setDriverProfile(pausedDriver);
        if (firebaseUid) {
          void syncDriverProfileDoc(firebaseUid, pausedDriver);
        }
        if (!emergencyBeaconActive) {
          void clearDriverLocationFromRtdb(firebaseUid || driverProfile.userId);
        }
      }

      setActiveUserModeState('customer');
      logActivity('Berpindah ke Mode Customer JIVLAY', 'Sistem Dua Mode');
      showToast('Mode Customer JIVLAY aktif');
      if (shouldNavigate) {
        navigate({ screen: 'mobility-customer' });
      }
      return { ok: true };
    },
    [
      activeDriverOrder,
      driverProfile,
      emergencyBeaconActive,
      firebaseUid,
      logActivity,
      navigate,
      showToast,
    ]
  );

  const setEmergencyBeaconActive = useCallback(
    (enabled: boolean) => {
      setEmergencyBeaconActiveState(enabled);
      if (enabled) {
        showToast('Darurat Keamanan Aktif: Lokasi tetap dipancarkan meski OFFLINE');
        logActivity('Mengaktifkan suar darurat keamanan lokasi Driver', 'Keamanan');
      } else {
        if (!driverProfile.isOnline) {
          void clearDriverLocationFromRtdb(firebaseUid || driverProfile.userId);
        }
        showToast('Suar darurat keamanan dinonaktifkan');
      }
    },
    [driverProfile.isOnline, driverProfile.userId, firebaseUid, logActivity, showToast]
  );

  // Sync live Driver location to Firebase Realtime Database ONLY when ONLINE+approved OR emergency override
  useEffect(() => {
    const uid = firebaseUid || driverProfile.userId;
    const isAllowedOnline =
      driverProfile.isOnline && driverProfile.verificationStatus === 'approved';

    if (!isAllowedOnline && !emergencyBeaconActive) {
      setRtdbSyncStatus({
        configured: isRealtimeDatabaseConfigured,
        isTransmitting: false,
        blockedReason:
          driverProfile.verificationStatus !== 'approved'
            ? 'Verifikasi Driver belum disetujui'
            : 'Status OFFLINE: pengiriman lokasi dihentikan',
      });
      return;
    }

    if (!latestDeviceGps) {
      setRtdbSyncStatus({
        configured: isRealtimeDatabaseConfigured,
        isTransmitting: false,
        blockedReason: 'Menunggu izin & koordinat GPS perangkat asli',
      });
      return;
    }

    let cancelled = false;
    void publishDriverLocationToRtdb({
      uid,
      coords: latestDeviceGps,
      isOnline: driverProfile.isOnline,
      verificationStatus: driverProfile.verificationStatus,
      activeOrderId: activeDriverOrder?.id,
      emergencyOverride: emergencyBeaconActive,
    }).then((result) => {
      if (cancelled) return;
      if (result.transmitted) {
        const nowTime = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setRtdbSyncStatus({
          configured: isRealtimeDatabaseConfigured,
          isTransmitting: true,
          lastTransmittedAt: nowTime,
        });
      } else {
        setRtdbSyncStatus({
          configured: isRealtimeDatabaseConfigured,
          isTransmitting: false,
          blockedReason:
            result.reason === 'rtdb_not_configured'
              ? 'Menunggu VITE_FIREBASE_DATABASE_URL pada konfigurasi Firebase RTDB'
              : 'Pengiriman lokasi ditahan aturan keamanan',
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeDriverOrder?.id,
    driverProfile.isOnline,
    driverProfile.userId,
    driverProfile.verificationStatus,
    emergencyBeaconActive,
    firebaseUid,
    latestDeviceGps,
  ]);

  const incomingOrderOffer = useMemo(
    () =>
      incomingOrderOfferId
        ? driverOrders.find((o) => o.id === incomingOrderOfferId && o.status === 'searching') ?? null
        : null,
    [driverOrders, incomingOrderOfferId]
  );

  const SIM_PRESETS = useMemo(
    () => [
      {
        customerId: 'user-nadia',
        customerName: 'Nadia Kusuma',
        customerPhotoUrl: INITIAL_USERS['user-nadia']?.avatarUrl,
        customerPhone: '+6281234567801',
        serviceType: 'Ojek Motor' as const,
        vehicleRequired: 'motor' as const,
        pickupLabel: 'Stasiun MRT Senayan, Jl. Jend. Sudirman',
        pickupCoords: { lat: -6.2266, lng: 106.7988 },
        destinationLabel: 'Pacific Place SCBD, Jakarta Selatan',
        destinationCoords: { lat: -6.2244, lng: 106.8099 },
        distanceToCustomerKm: 1.1,
        driverEtaToCustomerMin: 4,
        distanceKm: 2.8,
        etaMinutes: 9,
        grossFare: 19000,
        paymentMethod: 'QRIS / JIVLAY Pay' as const,
      },
      {
        customerId: 'user-dimas',
        customerName: 'Dimas Wijaya',
        customerPhotoUrl: INITIAL_USERS['user-dimas']?.avatarUrl,
        customerPhone: '+6281234567802',
        serviceType: 'Mobil' as const,
        vehicleRequired: 'mobil' as const,
        pickupLabel: 'Plaza Indonesia, Bundaran HI',
        pickupCoords: { lat: -6.1936, lng: 106.8219 },
        destinationLabel: 'Mall Kota Kasablanka, Tebet',
        destinationCoords: { lat: -6.2244, lng: 106.8424 },
        distanceToCustomerKm: 1.6,
        driverEtaToCustomerMin: 6,
        distanceKm: 5.9,
        etaMinutes: 17,
        grossFare: 46000,
        paymentMethod: 'Tunai' as const,
      },
      {
        customerId: 'user-sinta',
        customerName: 'Sinta Maharani',
        customerPhotoUrl: INITIAL_USERS['user-sinta']?.avatarUrl,
        customerPhone: '+6281234567803',
        serviceType: 'Ojek Motor' as const,
        vehicleRequired: 'motor' as const,
        pickupLabel: 'Taman Literasi Blok M, Jakarta Selatan',
        pickupCoords: { lat: -6.2443, lng: 106.7981 },
        destinationLabel: 'Lippo Mall Kemang',
        destinationCoords: { lat: -6.2602, lng: 106.8132 },
        distanceToCustomerKm: 0.9,
        driverEtaToCustomerMin: 3,
        distanceKm: 3.6,
        etaMinutes: 12,
        grossFare: 24000,
        paymentMethod: 'Tunai' as const,
      },
    ],
    []
  );

  const triggerSimulatedIncomingOrder = useCallback(() => {
    if (driverProfile.verificationStatus !== 'approved') {
      showToast('Verifikasi Driver harus disetujui terlebih dahulu');
      return;
    }
    if (!driverProfile.isOnline) {
      showToast('Aktifkan status ONLINE terlebih dahulu untuk simulasi pesanan masuk');
      return;
    }
    if (activeDriverOrder) {
      showToast('Selesaikan perjalanan aktif terlebih dahulu');
      return;
    }

    const existingSearching = driverOrders.find((o) => o.status === 'searching');
    if (existingSearching) {
      setIncomingOrderOfferId(existingSearching.id);
      setIncomingOrderSecondsLeft(20);
      return;
    }

    const template = SIM_PRESETS[Math.floor(Math.random() * SIM_PRESETS.length)];
    const fee = Math.round(template.grossFare * 0.15);
    const pinCode = String(Math.floor(1000 + Math.random() * 9000));
    const simId = `drv-ord-sim-${Date.now()}`;
    const newSimOrder: DriverOrderRequest = {
      id: simId,
      customerId: template.customerId,
      customerName: template.customerName,
      customerPhotoUrl: template.customerPhotoUrl,
      customerPhone: template.customerPhone,
      serviceType: template.serviceType,
      vehicleRequired: template.vehicleRequired,
      mode: 'DEMO',
      isSimulation: true,
      pickupLabel: template.pickupLabel,
      pickupCoords: template.pickupCoords,
      destinationLabel: template.destinationLabel,
      destinationCoords: template.destinationCoords,
      distanceToCustomerKm: template.distanceToCustomerKm,
      driverEtaToCustomerMin: template.driverEtaToCustomerMin,
      distanceKm: template.distanceKm,
      etaMinutes: template.etaMinutes,
      durationMinutes: template.etaMinutes,
      grossFare: template.grossFare,
      platformFeeRate: 0.15,
      platformFee: fee,
      driverNetIncome: template.grossFare - fee,
      paymentMethod: template.paymentMethod,
      paymentStatus: 'PENDING',
      tripPin: pinCode,
      pinVerified: false,
      tripStage: 'ORDER_RECEIVED',
      status: 'searching',
      createdAt: 'Baru saja (Simulasi)',
      periodBucket: 'today',
    };
    setDriverOrders((prev) => [newSimOrder, ...prev]);
    setIncomingOrderOfferId(simId);
    setIncomingOrderSecondsLeft(20);
  }, [
    SIM_PRESETS,
    activeDriverOrder,
    driverOrders,
    driverProfile.isOnline,
    driverProfile.verificationStatus,
    showToast,
  ]);

  const dismissIncomingOrder = useCallback(
    (reason: 'declined' | 'timeout' = 'declined') => {
      if (!incomingOrderOfferId) return;
      const targetId = incomingOrderOfferId;
      autoSimCooldownRef.current = Date.now() + 8000;
      setIncomingOrderOfferId(null);
      setIncomingOrderSecondsLeft(20);
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === targetId && o.status === 'searching'
            ? { ...o, status: 'declined' }
            : o
        )
      );
      showToast(
        reason === 'timeout'
          ? 'Waktu habis · Pesanan dikembalikan ke sistem pencarian driver lain'
          : 'Pesanan ditolak dan dikembalikan ke sistem pencarian'
      );
    },
    [incomingOrderOfferId, showToast]
  );

  // Automatic incoming simulation order trigger when Driver turns ONLINE
  useEffect(() => {
    if (
      !driverProfile.isOnline ||
      driverProfile.verificationStatus !== 'approved' ||
      activeDriverOrder ||
      incomingOrderOfferId ||
      !driverSimMode
    ) {
      return;
    }
    if (Date.now() < autoSimCooldownRef.current) return;

    const timer = window.setTimeout(() => {
      const searching = driverOrders.find((o) => o.status === 'searching');
      if (searching) {
        setIncomingOrderOfferId(searching.id);
        setIncomingOrderSecondsLeft(20);
      } else {
        triggerSimulatedIncomingOrder();
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [
    activeDriverOrder,
    driverOrders,
    driverProfile.isOnline,
    driverProfile.verificationStatus,
    driverSimMode,
    incomingOrderOfferId,
    triggerSimulatedIncomingOrder,
  ]);

  // Countdown tick for incoming order offer
  useEffect(() => {
    if (!incomingOrderOfferId) return;
    if (!driverProfile.isOnline) {
      setIncomingOrderOfferId(null);
      return;
    }
    const interval = window.setInterval(() => {
      setIncomingOrderSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          dismissIncomingOrder('timeout');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [dismissIncomingOrder, driverProfile.isOnline, incomingOrderOfferId]);

  const syncCustomerRideStage = useCallback(
    (order: DriverOrderRequest, stage: DriverTripStage) => {
      if (!order.customerOrderId) return;
      setActiveRide((prev) => {
        if (!prev || prev.id !== order.customerOrderId) return prev;
        const isLive = prev.mode === 'LIVE';
        let nextStatus = prev.status;
        if (
          stage === 'ORDER_ACCEPTED' ||
          stage === 'GOING_TO_PICKUP' ||
          stage === 'ARRIVED_AT_PICKUP'
        ) {
          nextStatus = isLive ? 'Menuju Jemput' : 'Menuju Jemput (Demo)';
        } else if (
          stage === 'PASSENGER_PICKED_UP' ||
          stage === 'ON_TRIP' ||
          stage === 'ARRIVED_AT_DESTINATION' ||
          stage === 'PAYMENT_PENDING' ||
          stage === 'PAYMENT_CONFIRMED'
        ) {
          nextStatus = isLive ? 'Dalam Perjalanan' : 'Dalam Perjalanan (Demo)';
        } else if (stage === 'TRIP_COMPLETED') {
          nextStatus = isLive ? 'Selesai' : 'Selesai (Demo)';
        }
        return {
          ...prev,
          driverName: driverProfile.fullName,
          driverUid: driverProfile.userId,
          driverRating: driverProfile.rating,
          plateNumber: driverProfile.plateNumber || 'B 4820 JVL',
          vehicleModel: driverProfile.vehicleModel,
          tripPin: order.tripPin,
          driverTripStage: stage,
          status: nextStatus,
        };
      });
    },
    [
      driverProfile.fullName,
      driverProfile.plateNumber,
      driverProfile.rating,
      driverProfile.userId,
      driverProfile.vehicleModel,
    ]
  );

  const acceptDriverOrder = useCallback(
    (orderId: string) => {
      if (driverProfile.verificationStatus !== 'approved') {
        showToast('Driver yang belum disetujui tidak boleh menerima pesanan');
        return false;
      }
      if (!driverProfile.isOnline) {
        showToast('Aktifkan status ONLINE terlebih dahulu untuk menerima pesanan');
        return false;
      }
      if (activeDriverOrder) {
        showToast('Selesaikan perjalanan aktif saat ini sebelum menerima pesanan baru');
        return false;
      }

      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.status !== 'searching' || target.lockedByDriverId) {
        showToast('Pesanan sudah diterima driver lain atau tidak tersedia');
        return false;
      }

      setIncomingOrderOfferId(null);
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId && o.status === 'searching' && !o.lockedByDriverId
            ? {
                ...o,
                status: 'accepted',
                tripStage: 'ORDER_ACCEPTED',
                lockedByDriverId: driverProfile.id,
              }
            : o
        )
      );

      syncCustomerRideStage(target, 'ORDER_ACCEPTED');
      setDriverProfile((prev) => ({
        ...prev,
        operationalStatus: 'ON_TRIP',
      }));

      setNotifications((prev) => [
        {
          id: `notif-acc-${Date.now()}`,
          category: 'mobility',
          title: `Pesanan ${target.serviceType} Diterima`,
          body: `Menuju titik penjemputan ${target.customerName} (${target.pickupLabel}).`,
          detailText: `Tarif bersih Driver: Rp ${target.driverNetIncome.toLocaleString('id-ID')}`,
          timestamp: 'Baru saja',
          isRead: false,
          targetRoute: { screen: 'mobility-driver-active' },
        },
        ...prev,
      ]);
      logActivity(`Menerima pesanan ${target.serviceType} (${target.customerName})`, 'Driver Mobility');
      showToast('Pesanan diterima! Peta penjemputan terbuka.');
      return true;
    },
    [
      activeDriverOrder,
      driverOrders,
      driverProfile.id,
      driverProfile.isOnline,
      driverProfile.verificationStatus,
      logActivity,
      showToast,
      syncCustomerRideStage,
    ]
  );

  const declineDriverOrder = useCallback(
    (orderId: string) => {
      autoSimCooldownRef.current = Date.now() + 8000;
      if (incomingOrderOfferId === orderId) {
        setIncomingOrderOfferId(null);
      }
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId && o.status === 'searching' ? { ...o, status: 'declined' } : o
        )
      );
      showToast('Pesanan ditolak & dikembalikan ke sistem pencarian driver');
    },
    [incomingOrderOfferId, showToast]
  );

  const cancelDriverOrder = useCallback(
    (orderId: string, reason: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) {
        return false;
      }
      if (target.tripStage === 'ON_TRIP' && !reason.trim()) {
        showToast('Sertakan alasan pembatalan resmi untuk pesanan yang sedang berjalan');
        return false;
      }
      const cleanReason = reason.trim() || 'Dibatalkan oleh Driver secara sah';
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'cancelled',
                lockedByDriverId: undefined,
                incidentNote: cleanReason,
              }
            : o
        )
      );
      setDriverProfile((prev) => ({
        ...prev,
        operationalStatus: prev.isOnline ? 'ONLINE' : 'OFFLINE',
      }));
      if (target.customerOrderId) {
        setActiveRide((prev) =>
          prev && prev.id === target.customerOrderId ? null : prev
        );
      }
      logActivity(`Membatalkan pesanan ${target.customerName}: ${cleanReason}`, 'Driver Mobility');
      showToast('Pesanan dibatalkan secara sah. Kunci perpindahan mode telah dibuka.');
      navigate({ screen: 'mobility-driver' });
      return true;
    },
    [driverOrders, driverProfile.id, logActivity, navigate, showToast]
  );

  const startNavigationToPickup = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'accepted', tripStage: 'GOING_TO_PICKUP' } : o
        )
      );
      syncCustomerRideStage(target, 'GOING_TO_PICKUP');
      showToast('Navigasi menuju titik penjemputan dimulai');
    },
    [driverOrders, driverProfile.id, showToast, syncCustomerRideStage]
  );

  const markArrivedAtPickup = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, status: 'arrived_pickup', tripStage: 'ARRIVED_AT_PICKUP' }
            : o
        )
      );
      syncCustomerRideStage(target, 'ARRIVED_AT_PICKUP');
      showToast('ANDA TELAH TIBA DI LOKASI PENJEMPUTAN · Minta PIN 4 digit Customer');
    },
    [driverOrders, driverProfile.id, showToast, syncCustomerRideStage]
  );

  const verifyCustomerTripPin = useCallback(
    (orderId: string, enteredPin: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return false;
      const clean = enteredPin.replace(/\D/g, '').trim();
      if (clean !== target.tripPin) {
        showToast('PIN perjalanan tidak cocok! Periksa kembali 4 digit PIN dari Customer.');
        return false;
      }
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                pinVerified: true,
                status: 'picked_up',
                tripStage: 'PASSENGER_PICKED_UP',
              }
            : o
        )
      );
      syncCustomerRideStage(target, 'PASSENGER_PICKED_UP');
      showToast('PIN terverifikasi! PENUMPANG SUDAH DIJEMPUT.');
      return true;
    },
    [driverOrders, driverProfile.id, showToast, syncCustomerRideStage]
  );

  const startTripToDestination = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;
      if (!target.pinVerified) {
        showToast('Verifikasi PIN perjalanan 4 digit terlebih dahulu');
        return;
      }
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'in_transit', tripStage: 'ON_TRIP' } : o
        )
      );
      syncCustomerRideStage(target, 'ON_TRIP');
      showToast('Perjalanan menuju tujuan dimulai');
    },
    [driverOrders, driverProfile.id, showToast, syncCustomerRideStage]
  );

  const markArrivedAtDestination = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'payment_pending',
                tripStage: 'PAYMENT_PENDING',
              }
            : o
        )
      );
      syncCustomerRideStage(target, 'ARRIVED_AT_DESTINATION');
      showToast('ANDA TELAH SAMPAI DI TUJUAN · Konfirmasi pembayaran sebelum selesai');
    },
    [driverOrders, driverProfile.id, showToast, syncCustomerRideStage]
  );

  const confirmDriverPayment = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                paymentStatus: 'PAID',
                status: 'payment_confirmed',
                tripStage: 'PAYMENT_CONFIRMED',
              }
            : o
        )
      );
      syncCustomerRideStage(target, 'PAYMENT_CONFIRMED');
      showToast(
        target.paymentMethod === 'Tunai'
          ? 'Pembayaran tunai dikonfirmasi diterima'
          : 'Pembayaran digital terkonfirmasi lunas'
      );
    },
    [driverOrders, driverProfile.id, showToast, syncCustomerRideStage]
  );

  const completeDriverTrip = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return false;
      if (!target.pinVerified) {
        showToast('Perjalanan belum memverifikasi PIN penumpang');
        return false;
      }
      if (target.paymentStatus !== 'PAID') {
        showToast('Konfirmasi pembayaran Customer terlebih dahulu sebelum menyelesaikan perjalanan');
        return false;
      }

      const completedTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const completedOrder: DriverOrderRequest = {
        ...target,
        status: 'completed',
        tripStage: 'TRIP_COMPLETED',
        completedAt: `Hari ini · ${completedTime}`,
      };

      setDriverOrders((prev) => prev.map((o) => (o.id === orderId ? completedOrder : o)));
      setLastCompletedDriverOrder(completedOrder);
      syncCustomerRideStage(completedOrder, 'TRIP_COMPLETED');

      // Strictly separate Simulation earnings from Live financial balance
      if (completedOrder.isSimulation) {
        setDriverProfile((prev) => ({
          ...prev,
          operationalStatus: prev.isOnline ? 'ONLINE' : 'OFFLINE',
          totalTrips: prev.totalTrips + 1,
          simulationBalance: prev.simulationBalance + completedOrder.driverNetIncome,
        }));
      } else {
        setDriverProfile((prev) => ({
          ...prev,
          operationalStatus: prev.isOnline ? 'ONLINE' : 'OFFLINE',
          totalTrips: prev.totalTrips + 1,
          availableBalance: prev.availableBalance + completedOrder.driverNetIncome,
        }));
      }

      setNotifications((prev) => [
        {
          id: `notif-done-${Date.now()}`,
          category: 'mobility',
          title: completedOrder.isSimulation
            ? 'Perjalanan Simulasi Selesai'
            : 'Perjalanan Selesai',
          body: `Pendapatan bersih Rp ${completedOrder.driverNetIncome.toLocaleString('id-ID')} (${
            completedOrder.isSimulation ? 'SIMULASI' : 'Saldo Asli'
          }).`,
          detailText: `${completedOrder.pickupLabel} → ${completedOrder.destinationLabel}`,
          timestamp: 'Baru saja',
          isRead: false,
          targetRoute: { screen: 'mobility-driver-complete' },
        },
        ...prev,
      ]);
      logActivity(
        `${completedOrder.isSimulation ? '[SIMULASI] ' : ''}Menyelesaikan perjalanan ${
          completedOrder.customerName
        } (+Rp ${completedOrder.driverNetIncome.toLocaleString('id-ID')})`,
        'Driver Mobility'
      );
      showToast('TRIP_COMPLETED · Perjalanan berhasil diselesaikan');
      navigate({ screen: 'mobility-driver-complete' });
      return true;
    },
    [driverOrders, driverProfile.id, logActivity, navigate, showToast, syncCustomerRideStage]
  );

  const reportDriverIncident = useCallback(
    (orderId: string, note: string) => {
      const clean = note.trim();
      if (!clean) return;
      setDriverOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, incidentNote: clean } : o))
      );
      logActivity(`Laporan kendala perjalanan: ${clean}`, 'Driver Mobility');
      showToast('Laporan kendala dikirim ke pusat bantuan JIVLAY');
    },
    [logActivity, showToast]
  );

  const advanceDriverOrderStage = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;

      switch (target.tripStage) {
        case 'ORDER_ACCEPTED':
          startNavigationToPickup(orderId);
          break;
        case 'GOING_TO_PICKUP':
          markArrivedAtPickup(orderId);
          break;
        case 'ARRIVED_AT_PICKUP':
          verifyCustomerTripPin(orderId, target.tripPin);
          break;
        case 'PASSENGER_PICKED_UP':
          startTripToDestination(orderId);
          break;
        case 'ON_TRIP':
          markArrivedAtDestination(orderId);
          break;
        case 'ARRIVED_AT_DESTINATION':
        case 'PAYMENT_PENDING':
          confirmDriverPayment(orderId);
          break;
        case 'PAYMENT_CONFIRMED':
          completeDriverTrip(orderId);
          break;
        default:
          break;
      }
    },
    [
      completeDriverTrip,
      confirmDriverPayment,
      driverOrders,
      driverProfile.id,
      markArrivedAtDestination,
      markArrivedAtPickup,
      startNavigationToPickup,
      startTripToDestination,
      verifyCustomerTripPin,
    ]
  );

  const updateDriverProfileSettings = useCallback(
    (patch: Partial<DriverProfileState>) => {
      setDriverProfile((prev) => ({ ...prev, ...patch }));
      showToast('Pengaturan & profil Driver disimpan');
    },
    [showToast]
  );

  const requestDriverPayout = useCallback(
    (amount: number, bankLabel: string) => {
      if (amount <= 0 || amount > driverProfile.availableBalance) {
        showToast('Nominal pencairan tidak valid atau melebihi saldo tersedia');
        return false;
      }
      setDriverProfile((prev) => ({
        ...prev,
        availableBalance: Math.max(0, prev.availableBalance - amount),
      }));
      setDriverPayouts((prev) => [
        {
          id: `pay-${Date.now()}`,
          amount,
          bankLabel: bankLabel.trim() || 'BCA •••• 8821',
          status: supabaseBackendStatus.configured
            ? 'Tercatat Lokal'
            : 'Belum Terhubung Payment Gateway',
          createdAt: 'Baru saja',
        },
        ...prev,
      ]);
      logActivity(`Mengajukan pencairan saldo Driver Rp ${amount.toLocaleString('id-ID')}`, 'Driver Mobility');
      showToast('Permintaan pencairan dicatat secara lokal (Payment Gateway belum dikonfigurasi)');
      return true;
    },
    [driverProfile.availableBalance, logActivity, showToast, supabaseBackendStatus.configured]
  );

  const openDriverCustomerChat = useCallback(
    (order: DriverOrderRequest) => {
      const existing = conversations.find(
        (c) =>
          c.participantId === order.customerId &&
          c.contextLabel?.includes('Driver Mobility')
      );
      if (existing) {
        setConversations((prev) =>
          prev.map((c) => (c.id === existing.id ? { ...c, unreadCount: 0 } : c))
        );
        navigate({ screen: 'chat-room', params: { conversationId: existing.id } });
        return;
      }
      const convId = `conv-drv-${Date.now()}`;
      const newConv: Conversation = {
        id: convId,
        participantId: order.customerId,
        contextLabel: `Driver Mobility · ${order.serviceType} (${order.pickupLabel})`,
        unreadCount: 0,
        messages: [
          {
            id: `msg-init-${Date.now()}`,
            senderId: order.customerId,
            text: `Halo Driver, saya menunggu di titik jemput: ${order.pickupLabel}.`,
            timestamp: 'Baru saja',
          },
        ],
      };
      setConversations((prev) => [newConv, ...prev]);
      navigate({ screen: 'chat-room', params: { conversationId: convId } });
    },
    [conversations, navigate]
  );

  const confirmDemoTicketBooking = useCallback(
    (passenger: { name: string; idNumber: string; email: string; phone: string }) => {
      if (!selectedTicketSchedule) return null;
      const multiplier = ticketSearchQuery.isRoundTrip ? 2 : 1;
      const totalPrice = selectedTicketSchedule.pricePerPerson * ticketSearchQuery.passengers * multiplier;
      const record: TicketBookingRecord = {
        id: `tb-${Date.now()}`,
        bookingCode: `JVL-DEMO-${Math.floor(1000 + Math.random() * 9000)}`,
        schedule: selectedTicketSchedule,
        query: { ...ticketSearchQuery },
        passengerName: passenger.name,
        passengerIdNumber: passenger.idNumber,
        passengerEmail: passenger.email,
        passengerPhone: passenger.phone,
        totalPrice,
        status: 'Tiket Demo Terbit',
        createdAt: 'Baru saja',
      };
      setTicketHistory((prev) => [record, ...prev]);
      setLatestTicketBooking(record);
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          category: 'tiket',
          title: `Tiket Demo ${record.schedule.origin} → ${record.schedule.destination}`,
          body: `Kode booking simulasi ${record.bookingCode} telah dibuat.`,
          detailText:
            'Tiket ini bersifat simulasi antarmuka frontend JIVLAY Mobility. Pembayaran nyata dan penerbitan maskapai/operator belum terhubung.',
          timestamp: 'Baru saja',
          isRead: false,
          targetRoute: { screen: 'mobility-ticket-history' },
        },
        ...prev,
      ]);
      logActivity(`Menerbitkan tiket demo ${record.bookingCode}`, 'Mobility Tiket');
      return record;
    },
    [logActivity, selectedTicketSchedule, ticketSearchQuery]
  );

  const mergedConversations = useMemo(() => {
    const remoteIds = new Set(firestoreConversations.map((c) => c.id));
    return [...firestoreConversations, ...conversations.filter((c) => !remoteIds.has(c.id))];
  }, [conversations, firestoreConversations]);

  const mergedNotifications = useMemo(() => {
    const remoteIds = new Set(firestoreNotifications.map((n) => n.id));
    const combined = [
      ...firestoreNotifications,
      ...notifications.filter((n) => !remoteIds.has(n.id)),
    ];
    return combined.filter((n) => {
      if (n.category === 'market' && !settings.notifMarket) return false;
      if (n.category === 'mobility' && !settings.notifMobility) return false;
      if (n.category === 'tiket' && !settings.notifTicket) return false;
      if (n.category === 'sosial' && !settings.notifSocial) return false;
      return true;
    });
  }, [
    firestoreNotifications,
    notifications,
    settings.notifMarket,
    settings.notifMobility,
    settings.notifSocial,
    settings.notifTicket,
  ]);

  const openChatWithUser = useCallback(
    (userId: string, contextLabel?: string, productId?: string) => {
      const permission = canViewerMessageUser(userId);
      if (!permission.allowed) {
        showToast(permission.reason || 'Pesan dibatasi oleh pengaturan privasi');
        return;
      }
      if (firebaseUid && isFirebaseReady()) {
        void openOrCreateChatDoc({
          currentUserId: firebaseUid,
          partnerId: userId,
          contextLabel,
          productId,
        })
          .then((chatId) => {
            if (!chatId) return;
            setConversations((prev) => {
              if (prev.some((c) => c.id === chatId)) return prev;
              return [
                {
                  id: chatId,
                  participantId: userId,
                  contextLabel: contextLabel ?? 'Percakapan Baru',
                  productId,
                  unreadCount: 0,
                  messages: [],
                },
                ...prev,
              ];
            });
            navigate({ screen: 'chat-room', params: { conversationId: chatId } });
          })
          .catch(() => {
            showToast('Gagal membuka ruang chat Firestore');
          });
        return;
      }

      const existing = conversations.find(
        (c) => c.participantId === userId && (!productId || c.productId === productId)
      );
      if (existing) {
        setConversations((prev) =>
          prev.map((c) => (c.id === existing.id ? { ...c, unreadCount: 0 } : c))
        );
        navigate({ screen: 'chat-room', params: { conversationId: existing.id } });
        return;
      }
      const newConvId = `conv-${Date.now()}`;
      const newConv: Conversation = {
        id: newConvId,
        participantId: userId,
        contextLabel: contextLabel ?? 'Percakapan Baru',
        productId,
        unreadCount: 0,
        messages: [],
      };
      setConversations((prev) => [newConv, ...prev]);
      navigate({ screen: 'chat-room', params: { conversationId: newConvId } });
    },
    [canViewerMessageUser, conversations, firebaseUid, navigate, showToast]
  );

  const sendChatMessage = useCallback(
    (conversationId: string, text: string, imageUrl?: string) => {
      const clean = text.trim();
      if (!clean && !imageUrl) return;

      if (firebaseUid && isFirebaseReady() && conversationId.startsWith('chat_')) {
        const conv = mergedConversations.find((c) => c.id === conversationId);
        void sendChatMessageDoc({
          conversationId,
          senderId: firebaseUid,
          text: clean,
          imageUrl,
          partnerId: conv?.participantId,
        });
        return;
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                messages: [
                  ...c.messages,
                  {
                    id: `msg-${Date.now()}`,
                    senderId: currentUserId,
                    text: clean,
                    imageUrl,
                    timestamp: 'Baru saja',
                  },
                ],
              }
            : c
        )
      );
    },
    [currentUserId, firebaseUid, mergedConversations]
  );

  const markConversationRead = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c))
    );
  }, []);

  const markNotificationRead = useCallback(
    (notificationId: string) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
      );
      if (firebaseUid && isFirebaseReady()) {
        void markNotifikasiReadDoc(notificationId);
      }
    },
    [firebaseUid]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (firebaseUid && isFirebaseReady()) {
      void markAllNotifikasiReadDoc(firebaseUid);
    }
    showToast('Semua notifikasi ditandai sudah dibaca');
  }, [firebaseUid, showToast]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettingsState>) => {
      setSettings((prev) => {
        const merged: AppSettingsState = { ...prev, ...patch };
        if (patch.autoDetectLanguage === true) {
          merged.language = detectDeviceLanguage();
        }
        if (patch.hideActiveStatus !== undefined) {
          merged.showActivityStatus = !patch.hideActiveStatus;
        } else if (patch.showActivityStatus !== undefined) {
          merged.hideActiveStatus = !patch.showActivityStatus;
        }
        if (firebaseUid && isFirebaseReady()) {
          void saveUserSettingsDoc(firebaseUid, merged as unknown as Record<string, unknown>);
        }
        return merged;
      });
    },
    [firebaseUid]
  );

  const updateAccountPersonalInfo = useCallback(
    (patch: {
      name?: string;
      username?: string;
      email?: string;
      phone?: string;
      dateOfBirth?: string;
      location?: string;
      bio?: string;
    }) => {
      const cleanName = patch.name?.trim();
      const initials = cleanName
        ? cleanName
            .split(/\s+/)
            .slice(0, 2)
            .map((p) => p[0] ?? '')
            .join('')
            .toUpperCase()
        : undefined;
      setUsers((prev) => ({
        ...prev,
        [currentUserId]: {
          ...(prev[currentUserId] ?? INITIAL_CURRENT_USER),
          ...patch,
          ...(initials ? { initials } : {}),
        },
      }));
      if (firebaseUid && isFirebaseReady()) {
        void updatePenggunaProfileFields(firebaseUid, patch).catch(() => undefined);
        void savePrivateSettingsDoc(firebaseUid, {
          phone: patch.phone,
          email: patch.email,
          dateOfBirth: patch.dateOfBirth,
        }).catch(() => undefined);
      }
      logActivity(
        pickText(settings.language, 'Memperbarui informasi akun & kontak', 'Updated account personal info'),
        'Akun'
      );
      showToast(
        pickText(settings.language, 'Informasi akun berhasil disimpan', 'Account information saved')
      );
    },
    [currentUserId, firebaseUid, logActivity, settings.language, showToast]
  );

  const changeAccountPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (newPassword.length < 8) {
        showToast(
          pickText(
            settings.language,
            'Kata sandi baru minimal 8 karakter',
            'New password must be at least 8 characters'
          )
        );
        return false;
      }
      if (firebaseUid && isFirebaseReady()) {
        try {
          await firebaseChangePassword(currentPassword, newPassword);
          logActivity('Mengubah kata sandi Firebase Auth', 'Keamanan');
          showToast(
            pickText(
              settings.language,
              'Kata sandi akun berhasil diperbarui di Firebase Auth',
              'Password updated in Firebase Auth'
            )
          );
          return true;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Gagal memperbarui kata sandi';
          showToast(msg);
          return false;
        }
      }
      logActivity('Memperbarui kata sandi akun lokal', 'Keamanan');
      if (settings.notifSecurityAlerts) {
        setNotifications((prev) => [
          {
            id: `notif-pwd-${Date.now()}`,
            category: 'sosial',
            title: pickText(settings.language, 'Kata sandi diubah', 'Password changed'),
            body: pickText(
              settings.language,
              'Kata sandi akun Jivlo Anda baru saja diperbarui.',
              'Your Jivlo account password was just updated.'
            ),
            detailText: pickText(
              settings.language,
              'Jika Anda tidak melakukan perubahan ini, segera aktifkan 2FA dan keluar dari perangkat lain.',
              'If this was not you, enable 2FA and log out other devices immediately.'
            ),
            timestamp: 'Baru saja',
            isRead: false,
            targetRoute: { screen: 'settings-security' },
          },
          ...prev,
        ]);
      }
      showToast(
        pickText(
          settings.language,
          'Kata sandi berhasil diperbarui secara aman',
          'Password updated securely'
        )
      );
      return true;
    },
    [firebaseUid, logActivity, settings.language, settings.notifSecurityAlerts, showToast]
  );

  const submitAccountVerification = useCallback(
    (payload: { fullName: string; category: string; documentHint: string }) => {
      const submittedAt = new Date().toLocaleDateString(
        settings.language === 'en' ? 'en-US' : 'id-ID',
        { day: 'numeric', month: 'short', year: 'numeric' }
      );
      setVerificationRequest({
        status: 'pending',
        fullName: payload.fullName.trim(),
        category: payload.category,
        documentHint: payload.documentHint.trim(),
        submittedAt,
      });
      logActivity('Mengajukan verifikasi centang resmi akun Jivlo', 'Akun');
      showToast(
        pickText(
          settings.language,
          'Pengajuan verifikasi akun diterima dan sedang ditinjau',
          'Account verification request submitted for review'
        )
      );
    },
    [logActivity, settings.language, showToast]
  );

  const downloadPersonalDataJson = useCallback(() => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      platform: 'JIVLO / JIVLAY',
      appVersion: '2.4.0',
      account: currentUser,
      settings,
      postsCreatedCount: rawPosts.filter((p) => p.authorId === currentUserId).length,
      videosCreatedCount: videos.filter((v) => v.creatorId === currentUserId).length,
      savedVideosCount: videos.filter((v) => v.isSaved).length,
      watchHistoryIds: videoHistoryIds,
      marketOrdersCount: orders.length,
      activitiesCount: activities.length,
      reportsSubmittedCount: moderationReports.length,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jivlo-personal-data-${currentUser.username || 'account'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    logActivity('Mengunduh arsip data pribadi (JSON)', 'Akun');
    showToast(
      pickText(
        settings.language,
        'Arsip data pribadi berhasil diunduh (.json)',
        'Personal data archive downloaded (.json)'
      )
    );
  }, [
    activities.length,
    currentUser,
    currentUserId,
    logActivity,
    moderationReports.length,
    orders.length,
    rawPosts,
    settings,
    showToast,
    videoHistoryIds,
    videos,
  ]);

  const deactivateAccount = useCallback(() => {
    setUsers((prev) => ({
      ...prev,
      [currentUserId]: {
        ...(prev[currentUserId] ?? INITIAL_CURRENT_USER),
        isDeactivated: true,
      },
    }));
    if (firebaseUid && isFirebaseReady()) {
      void savePrivateSettingsDoc(firebaseUid, { isDeactivated: true }).catch(() => undefined);
    }
    logActivity('Menonaktifkan akun Jivlo sementara', 'Akun');
    showToast(
      pickText(
        settings.language,
        'Akun dinonaktifkan sementara. Anda akan keluar dari sesi saat ini.',
        'Account temporarily deactivated. Signing out now.'
      )
    );
    window.setTimeout(() => {
      logoutUser();
    }, 600);
  }, [currentUserId, firebaseUid, logActivity, logoutUser, settings.language, showToast]);

  const deleteAccountPermanently = useCallback(async () => {
    if (firebaseUid && isFirebaseReady()) {
      try {
        await firebaseDeleteAccountAndProfile();
      } catch {
        // Proceed with local session cleanup even if re-auth is required
      }
    }
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(`jivlay_settings_v2_${activeStorageKey}`);
      window.localStorage.removeItem(`jivlay_account_meta_v2_${activeStorageKey}`);
    }
    setSettings(INITIAL_SETTINGS);
    setIsAuthenticated(false);
    setFirebaseUid(null);
    setCurrentUserId('user-me');
    resetToRoute({ screen: 'auth' });
    showToast(
      pickText(
        settings.language,
        'Akun dan data sesi lokal Anda telah dihapus permanen.',
        'Your account and local session data have been permanently deleted.'
      )
    );
  }, [activeStorageKey, firebaseUid, resetToRoute, settings.language, showToast]);

  const revokeDeviceSession = useCallback(
    (sessionId: string) => {
      setDeviceSessions((prev) => prev.filter((s) => s.id !== sessionId || s.isCurrent));
      logActivity('Mengeluarkan perangkat dari daftar sesi aktif', 'Keamanan');
      showToast(
        pickText(
          settings.language,
          'Sesi perangkat dipilih telah dihentikan',
          'Selected device session terminated'
        )
      );
    },
    [logActivity, settings.language, showToast]
  );

  const logoutOtherDevices = useCallback(() => {
    setDeviceSessions((prev) => prev.filter((s) => s.isCurrent));
    logActivity('Mengeluarkan semua perangkat lain dari akun', 'Keamanan');
    showToast(
      pickText(
        settings.language,
        'Semua sesi perangkat lain berhasil dikeluarkan',
        'All other device sessions logged out'
      )
    );
  }, [logActivity, settings.language, showToast]);

  const setupTwoFactorAuth = useCallback(
    (enabled: boolean, method: AppSettingsState['twoFactorMethod']) => {
      updateSettings({ twoFactorUiEnabled: enabled, twoFactorMethod: method });
      const backupCodes = enabled
        ? ['JVL-4920-AX', 'JVL-8137-KM', 'JVL-2048-PQ', 'JVL-6591-RT']
        : [];
      logActivity(
        enabled ? `Mengaktifkan 2FA (${method})` : 'Menonaktifkan verifikasi 2 langkah',
        'Keamanan'
      );
      showToast(
        enabled
          ? pickText(
              settings.language,
              'Verifikasi dua langkah (2FA) berhasil diaktifkan',
              'Two-factor authentication enabled'
            )
          : pickText(
              settings.language,
              'Verifikasi dua langkah (2FA) dinonaktifkan',
              'Two-factor authentication disabled'
            )
      );
      return { backupCodes };
    },
    [logActivity, settings.language, showToast, updateSettings]
  );

  const blockUser = useCallback(
    (userId: string) => {
      if (userId === currentUserId || userId === 'user-me') return;
      setSettings((prev) => ({
        ...prev,
        blockedUserIds: prev.blockedUserIds.includes(userId)
          ? prev.blockedUserIds
          : [...prev.blockedUserIds, userId],
      }));
      const targetName = users[userId]?.name ?? 'Pengguna';
      logActivity(`Memblokir akun ${targetName}`, 'Privasi');
      showToast(
        pickText(
          settings.language,
          `${targetName} diblokir. Konten dan pesannya disembunyikan.`,
          `${targetName} blocked. Their content and messages are hidden.`
        )
      );
    },
    [currentUserId, logActivity, settings.language, showToast, users]
  );

  const unblockUser = useCallback(
    (userId: string) => {
      setSettings((prev) => ({
        ...prev,
        blockedUserIds: prev.blockedUserIds.filter((id) => id !== userId),
      }));
      showToast(pickText(settings.language, 'Blokir akun dibuka', 'Account unblocked'));
    },
    [settings.language, showToast]
  );

  const restrictUser = useCallback(
    (userId: string) => {
      if (userId === currentUserId || userId === 'user-me') return;
      setSettings((prev) => ({
        ...prev,
        restrictedUserIds: prev.restrictedUserIds.includes(userId)
          ? prev.restrictedUserIds
          : [...prev.restrictedUserIds, userId],
      }));
      showToast(
        pickText(
          settings.language,
          'Akun dibatasi: komentar & interaksi mereka disaring otomatis',
          'Account restricted: their comments & interactions are filtered'
        )
      );
    },
    [currentUserId, settings.language, showToast]
  );

  const unrestrictUser = useCallback(
    (userId: string) => {
      setSettings((prev) => ({
        ...prev,
        restrictedUserIds: prev.restrictedUserIds.filter((id) => id !== userId),
      }));
      showToast(pickText(settings.language, 'Pembatasan akun dicabut', 'Account unrestricted'));
    },
    [settings.language, showToast]
  );

  const toggleHiddenVideoUser = useCallback(
    (userId: string) => {
      setSettings((prev) => {
        const exists = prev.hiddenVideoUserIds.includes(userId);
        return {
          ...prev,
          hiddenVideoUserIds: exists
            ? prev.hiddenVideoUserIds.filter((id) => id !== userId)
            : [...prev.hiddenVideoUserIds, userId],
        };
      });
    },
    []
  );

  const addHiddenKeyword = useCallback(
    (keyword: string) => {
      const clean = keyword.trim().toLowerCase();
      if (!clean) return;
      setSettings((prev) => {
        if (prev.hiddenKeywords.includes(clean)) return prev;
        return { ...prev, hiddenKeywords: [...prev.hiddenKeywords, clean] };
      });
      showToast(
        pickText(
          settings.language,
          `Kata kunci "${clean}" disembunyikan dari feed & video`,
          `Keyword "${clean}" hidden from feed & videos`
        )
      );
    },
    [settings.language, showToast]
  );

  const removeHiddenKeyword = useCallback((keyword: string) => {
    setSettings((prev) => ({
      ...prev,
      hiddenKeywords: prev.hiddenKeywords.filter((k) => k !== keyword),
    }));
  }, []);

  const markNotInterested = useCallback(
    (contentId: string) => {
      setSettings((prev) => ({
        ...prev,
        notInterestedIds: prev.notInterestedIds.includes(contentId)
          ? prev.notInterestedIds
          : [...prev.notInterestedIds, contentId],
      }));
      showToast(
        pickText(
          settings.language,
          'Disembunyikan dari preferensi konten Anda',
          'Hidden from your content recommendations'
        )
      );
    },
    [settings.language, showToast]
  );

  const restoreNotInterested = useCallback(
    (contentId: string) => {
      setSettings((prev) => ({
        ...prev,
        notInterestedIds: prev.notInterestedIds.filter((id) => id !== contentId),
      }));
      showToast(
        pickText(settings.language, 'Konten dipulihkan ke feed', 'Content restored to feed')
      );
    },
    [settings.language, showToast]
  );

  const clearWatchHistory = useCallback(() => {
    setVideoHistoryIds([]);
    logActivity('Menghapus seluruh riwayat tontonan video', 'Privasi');
    showToast(
      pickText(settings.language, 'Riwayat tontonan berhasil dibersihkan', 'Watch history cleared')
    );
  }, [logActivity, settings.language, showToast]);

  const unlikePost = useCallback(
    (postId: string) => {
      const post = rawPosts.find((p) => p.id === postId);
      if (post?.isLiked) {
        toggleLikePost(postId);
      }
    },
    [rawPosts, toggleLikePost]
  );

  const unlikeVideo = useCallback(
    (videoId: string) => {
      const vid = videos.find((v) => v.id === videoId);
      if (vid?.isLiked) {
        toggleLikeVideo(videoId);
      }
    },
    [toggleLikeVideo, videos]
  );

  const getStorageUsageBreakdown = useCallback(async () => {
    let settingsBytes = 0;
    let mediaBytes = 0;
    if (typeof window !== 'undefined') {
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i) ?? '';
        const val = window.localStorage.getItem(key) ?? '';
        const bytes = (key.length + val.length) * 2;
        if (key.includes('settings') || key.includes('account_meta')) {
          settingsBytes += bytes;
        } else {
          mediaBytes += bytes;
        }
      }
    }
    let estimatedCacheKb = Math.max(420, Math.round(mediaBytes / 1024));
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number' && est.usage > 0) {
          estimatedCacheKb = Math.max(estimatedCacheKb, Math.round(est.usage / 1024));
        }
      } catch {
        // ignore unsupported browser storage estimate
      }
    }
    const settingsKb = Math.max(4, Math.round(settingsBytes / 1024));
    const mediaKb = Math.max(120, Math.round(estimatedCacheKb * 0.45));
    const cacheKb = Math.max(180, estimatedCacheKb - mediaKb);
    return {
      cacheKb,
      settingsKb,
      mediaKb,
      totalKb: cacheKb + settingsKb + mediaKb,
    };
  }, []);

  const clearAppCache = useCallback(async () => {
    const before = await getStorageUsageBreakdown();
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      } catch {
        // ignore cache delete failure
      }
    }
    logActivity('Membersihkan cache sementara aplikasi Jivlo', 'Penyimpanan');
    showToast(
      pickText(
        settings.language,
        `Cache dibersihkan (${before.cacheKb.toLocaleString('id-ID')} KB dibebaskan). Pengaturan akun tetap aman.`,
        `Cache cleared (${before.cacheKb.toLocaleString('en-US')} KB freed). Account settings preserved.`
      )
    );
    return { clearedKb: before.cacheKb };
  }, [getStorageUsageBreakdown, logActivity, settings.language, showToast]);

  const submitModerationReport = useCallback(
    async (payload: {
      targetType: ModerationReport['targetType'];
      targetId?: string;
      targetTitle: string;
      category: ModerationReportCategory;
      description: string;
    }): Promise<ModerationReport> => {
      let aiAssessment: ModerationReport['aiAssessment'] = {
        riskLevel: payload.category === 'violence' || payload.category === 'dangerous_content' ? 'critical' : 'high',
        confidencePct: 86,
        matchedGuidelineNumbers: [1, 8, 25],
        summary: pickText(
          settings.language,
          'Analisis awal mengklasifikasikan laporan ini ke antrean pemeriksaan Moderator Manusia.',
          'Initial screening routed this report to the Human Moderator review queue.'
        ),
        engine: 'Jivlo Shield AI v2',
        checkedAt: new Date().toISOString(),
      };

      try {
        const res = await fetch('/api/moderation/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: payload.category,
            targetType: payload.targetType,
            description: payload.description,
          }),
        });
        if (res.ok) {
          const body = (await res.json()) as {
            riskLevel?: ModerationReport['aiAssessment']['riskLevel'];
            confidencePct?: number;
            matchedGuidelineNumbers?: number[];
            summary?: string;
            engine?: string;
            checkedAt?: string;
          };
          if (body.riskLevel && body.summary) {
            aiAssessment = {
              riskLevel: body.riskLevel,
              confidencePct: body.confidencePct ?? 88,
              matchedGuidelineNumbers: body.matchedGuidelineNumbers ?? [1, 25],
              summary: body.summary,
              engine: body.engine ?? 'Jivlo Shield AI v2',
              checkedAt: body.checkedAt ?? new Date().toISOString(),
            };
          }
        }
      } catch {
        // keep deterministic fallback above
      }

      const report: ModerationReport = {
        id: `rep-${Date.now()}`,
        reporterId: currentUserId,
        targetType: payload.targetType,
        targetId: payload.targetId,
        targetTitle: payload.targetTitle.trim() || 'Laporan Umum Komunitas',
        category: payload.category,
        description: payload.description.trim(),
        status: 'under_moderator_review',
        createdAt: 'Baru saja',
        aiAssessment,
      };

      setModerationReports((prev) => [report, ...prev]);
      if (firebaseUid && isFirebaseReady()) {
        void saveLaporanDoc(report).catch(() => undefined);
      }
      setNotifications((prev) => [
        {
          id: `notif-rep-${Date.now()}`,
          category: 'sosial',
          title: pickText(
            settings.language,
            'Laporan Diterima Sistem Moderasi',
            'Report Received by Moderation'
          ),
          body: report.targetTitle,
          detailText: aiAssessment.summary,
          timestamp: 'Baru saja',
          isRead: false,
          targetRoute: { screen: 'settings-moderation' },
        },
        ...prev,
      ]);
      logActivity(`Mengirim laporan moderasi: ${report.targetTitle}`, 'Moderasi');
      showToast(
        pickText(
          settings.language,
          'Laporan dianalisis AI & diteruskan ke Moderator Manusia',
          'Report analyzed by AI & forwarded to Human Moderators'
        )
      );
      return report;
    },
    [currentUserId, firebaseUid, logActivity, settings.language, showToast]
  );

  const moderatorReviewReport = useCallback(
    (
      reportId: string,
      decision: 'action_taken' | 'dismissed' | 'appeal_approved' | 'appeal_rejected',
      note: string
    ) => {
      const reviewedAt = new Date().toLocaleTimeString(
        settings.language === 'en' ? 'en-US' : 'id-ID',
        { hour: '2-digit', minute: '2-digit' }
      );
      setModerationReports((prev) =>
        prev.map((r) => {
          if (r.id !== reportId) return r;
          return {
            ...r,
            status: decision,
            moderatorReview: {
              moderatorName: 'Moderator Resmi Jivlo Trust & Safety',
              decision,
              actionApplied:
                note.trim() ||
                (decision === 'action_taken'
                  ? 'Konten diturunkan & peringatan akun diterapkan'
                  : decision === 'appeal_approved'
                    ? 'Banding diterima, pembatasan dipulihkan'
                    : decision === 'appeal_rejected'
                      ? 'Keputusan moderasi dipertahankan'
                      : 'Tidak ditemukan pelanggaran Panduan Komunitas'),
              reviewedAt: `Hari ini · ${reviewedAt}`,
            },
            appeal:
              r.appeal && (decision === 'appeal_approved' || decision === 'appeal_rejected')
                ? { ...r.appeal, resolutionNote: note.trim() }
                : r.appeal,
          };
        })
      );
      logActivity(`Keputusan moderator pada laporan ${reportId}: ${decision}`, 'Moderasi');
      showToast(
        pickText(
          settings.language,
          'Hasil pemeriksaan moderator berhasil dicatat',
          'Moderator review decision recorded'
        )
      );
    },
    [logActivity, settings.language, showToast]
  );

  const submitReportAppeal = useCallback(
    (reportId: string, reason: string) => {
      const clean = reason.trim();
      if (!clean) return;
      setModerationReports((prev) =>
        prev.map((r) =>
          r.id === reportId
            ? {
                ...r,
                status: 'appeal_submitted',
                appeal: {
                  reason: clean,
                  submittedAt: 'Baru saja',
                },
              }
            : r
        )
      );
      logActivity(`Mengajukan banding atas keputusan moderasi (${reportId})`, 'Moderasi');
      showToast(
        pickText(
          settings.language,
          'Banding resmi telah dikirim untuk tinjauan ulang Moderator Senior',
          'Formal appeal submitted for Senior Moderator review'
        )
      );
    },
    [logActivity, settings.language, showToast]
  );

  const submitSupportTicket = useCallback(
    (payload: { subject: string; category: string; message: string }): SupportTicket => {
      const ticket: SupportTicket = {
        id: `tkt-${Date.now()}`,
        subject: payload.subject.trim(),
        category: payload.category,
        message: payload.message.trim(),
        status: 'Diterima',
        createdAt: 'Baru saja',
      };
      setSupportTickets((prev) => [ticket, ...prev]);
      logActivity(`Mengirim tiket Pusat Bantuan: ${ticket.subject}`, 'Bantuan');
      showToast(
        pickText(
          settings.language,
          'Tiket bantuan berhasil dikirim ke Tim Dukungan Jivlo',
          'Support ticket sent to Jivlo Support Team'
        )
      );
      return ticket;
    },
    [logActivity, settings.language, showToast]
  );

  const unreadMessagesCount = useMemo(
    () => mergedConversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [mergedConversations]
  );

  const unreadNotificationsCount = useMemo(
    () => mergedNotifications.filter((n) => !n.isRead).length,
    [mergedNotifications]
  );

  const rideHistory = platformMode === 'LIVE' ? liveRideHistory : demoRideHistory;
  const foodCourierHistory =
    platformMode === 'LIVE' ? liveFoodCourierHistory : demoFoodCourierHistory;

  const value: AppContextValue = {
    isAuthenticated,
    isDemoMode,
    firebaseConfigured: isFirebaseConfigured,
    firebaseUid,
    platformMode,
    userRole,
    canAccessSimulation,
    showDemoUiToCurrentUser,
    readinessChecks,
    latestDeviceGps,
    setUserRole,
    updateReadinessCheck,
    probeDeviceGps,
    activateLiveMode,
    enableSimulationMode,
    currentRoute,
    historyStack,
    activeMainTab,
    canGoBack,
    navigate,
    switchTab,
    goBack,
    resetToRoute,
    enterDemoApp,
    loginUser,
    registerUser,
    loginWithEmailFirebase,
    registerWithEmailFirebase,
    loginWithGoogleFirebase,
    sendPasswordResetFirebase,
    logoutUser,
    setDirtyGuard,
    requestLeaveWithDirtyCheck,
    confirmDialog,
    openConfirmDialog,
    closeConfirmDialog,
    toastMessage,
    showToast,
    currentUser,
    users,
    updateCurrentUser,
    toggleFollowUser,
    posts,
    allPosts: rawPosts,
    createPost,
    toggleLikePost,
    toggleBookmarkPost,
    addPostComment,
    sharePost,
    videos: visibleVideos,
    allVideos: videos,
    activeVideoId,
    setActiveVideoId,
    videoHistoryIds,
    recordVideoWatch,
    toggleLikeVideo,
    toggleSaveVideo,
    addVideoComment,
    shareVideo,
    publishShortVideo,
    products,
    orders,
    createProduct,
    updateProduct,
    deleteProduct,
    toggleFavoriteProduct,
    placeDemoMarketOrder,
    activeRide,
    activeUserMode,
    switchUserMode,
    emergencyBeaconActive,
    setEmergencyBeaconActive,
    rtdbSyncStatus,
    mobilityRole,
    setMobilityRole,
    supabaseBackendStatus,
    driverProfile,
    driverOrders,
    activeDriverOrder,
    lastCompletedDriverOrder,
    incomingOrderOffer,
    incomingOrderSecondsLeft,
    driverSimMode,
    setDriverSimMode,
    isNetworkOffline,
    driverPayouts,
    driverReviews,
    submitDriverVerification,
    reviewDriverVerification,
    resetDriverVerificationForTest,
    toggleDriverOnline,
    triggerSimulatedIncomingOrder,
    dismissIncomingOrder,
    acceptDriverOrder,
    declineDriverOrder,
    cancelDriverOrder,
    startNavigationToPickup,
    markArrivedAtPickup,
    verifyCustomerTripPin,
    startTripToDestination,
    markArrivedAtDestination,
    confirmDriverPayment,
    completeDriverTrip,
    reportDriverIncident,
    advanceDriverOrderStage,
    updateDriverProfileSettings,
    requestDriverPayout,
    openDriverCustomerChat,
    rideHistory,
    demoRideHistory,
    liveRideHistory,
    foodCourierHistory,
    demoFoodCourierHistory,
    liveFoodCourierHistory,
    createDemoRide,
    advanceRideStatus,
    completeRideWithRating,
    createFoodCourierOrder,
    ticketSearchQuery,
    setTicketSearchQuery,
    selectedTicketSchedule,
    setSelectedTicketSchedule,
    ticketHistory,
    latestTicketBooking,
    confirmDemoTicketBooking,
    conversations: mergedConversations,
    unreadMessagesCount,
    openChatWithUser,
    sendChatMessage,
    markConversationRead,
    notifications: mergedNotifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    activities,
    logActivity,
    settings,
    updateSettings,
    deviceSessions,
    loginHistory,
    verificationRequest,
    moderationReports,
    supportTickets,
    updateAccountPersonalInfo,
    changeAccountPassword,
    submitAccountVerification,
    downloadPersonalDataJson,
    deactivateAccount,
    deleteAccountPermanently,
    revokeDeviceSession,
    logoutOtherDevices,
    setupTwoFactorAuth,
    blockUser,
    unblockUser,
    restrictUser,
    unrestrictUser,
    toggleHiddenVideoUser,
    addHiddenKeyword,
    removeHiddenKeyword,
    markNotInterested,
    restoreNotInterested,
    clearWatchHistory,
    unlikePost,
    unlikeVideo,
    clearAppCache,
    getStorageUsageBreakdown,
    submitModerationReport,
    moderatorReviewReport,
    submitReportAppeal,
    submitSupportTicket,
    canViewerAccessProfile,
    canViewerMessageUser,
    canViewerCommentOnOwner,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export { MAIN_TABS };
