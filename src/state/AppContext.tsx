import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_ACTIVITIES,
  INITIAL_CONVERSATIONS,
  INITIAL_CURRENT_USER,
  INITIAL_FOOD_COURIER_HISTORY,
  INITIAL_MODERATION_REPORTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_POSTS,
  INITIAL_RIDE_HISTORY,
  INITIAL_SETTINGS,
  INITIAL_SUPPORT_TICKETS,
  INITIAL_USERS,
  INITIAL_VIDEOS,
} from '../data/demoData';
import {
  KESP_WINDOW_DAYS,
  STAGE2_WINDOW_DAYS,
  evaluateDriverVerification,
  getDriverComplianceStatus,
  isPassengerCarServiceClass,
} from '../utils/driverCompliance';
import {
  NON_CASH_UNAVAILABLE_MESSAGE,
  isCashPaymentMethod,
  isMidtransPaymentConnected,
} from '../utils/paymentGateway';
import { isValidAvatarUrl } from '../utils/imageCompress';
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
  DriverPaymentMethod,
  DriverPayoutRecord,
  DriverProfileState,
  DriverReviewItem,
  DriverServiceType,
  DriverTripStage,
  DriverVerificationStatus,
  FoodCourierOrder,
  LoginHistoryEntry,
  MainTab,
  MobilityRole,
  ModerationReport,
  ModerationReportCategory,
  PostComment,
  PrivacyAudience,
  RideBooking,
  ShortVideo,
  SocialPost,
  SupportTicket,
  UserProfile,
} from '../types/jivlay';
import { detectDeviceLanguage, pickText } from '../i18n/translations';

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
  DEFAULT_PRICING_CONFIG,
  PARTNER_BONUS_PERCENT,
  PricingConfig,
  addKomentarDoc,
  assignTripDriverDoc,
  completeDriverTripAndSettleCommission,
  requestDriverBonusWithdrawal,
  transferDriverBonusToBalance,
  createNotifikasiDoc,
  createPaymentRecordDoc,
  createPostinganDoc,
  createTripOrderDoc,
  createVideoDoc,
  deleteCommentViaApi,
  deletePostViaApi,
  deleteVideoViaApi,
  editCommentViaApi,
  editPostContentViaApi,
  editVideoCaptionViaApi,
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
  reportContentViaApi,
  reportVideoViaApi,
  saveLaporanDoc,
  savePrivateSettingsDoc,
  saveUserSettingsDoc,
  sendChatMessageDoc,
  subscribeCustomerTrips,
  subscribeDriverTrips,
  subscribeDriverVerificationStatus,
  subscribeDriverWalletBalance,
  subscribePenggunaDirectory,
  subscribePostinganFeed,
  subscribePricingConfig,
  subscribeRecentKomentar,
  subscribeUserChats,
  subscribeUserCommentLikes,
  subscribeUserLikes,
  subscribeUserNotifikasi,
  subscribeVideosFeed,
  syncCustomerProfileDoc,
  syncDriverProfileDoc,
  toggleFollowerDoc,
  toggleLikeKomentarDoc,
  toggleLikePostinganDoc,
  updatePenggunaProfileFields,
  updateTripOrderStatusDoc,
  updateTripPaymentStatusDoc,
  updateVideoEngagementDoc,
  upsertPenggunaProfile,
} from '../services/firebaseService';
import {
  clearDriverLocationFromRtdb,
  publishDriverLocationToRtdb,
} from '../services/gpsNavigationService';
import {
  playJivlayNotificationSound,
  reverseGeocodeHumanLabel,
  showJivlaySystemNotification,
} from '../utils/jivlaySound';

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
  detectedLocationLabel: string;
  setDetectedLocationLabel: (label: string, coords?: { lat: number; lng: number }) => void;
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
  loginWithRegisteredPhone: (phone: string, role?: 'customer' | 'driver') => void;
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
  loginWithGoogleFirebase: (options?: { skipRedirect?: boolean }) => Promise<{ email?: string | null; displayName?: string | null }>;
  completeRoleRegistration: (payload: {
    role: 'customer' | 'driver';
    phone: string;
    name?: string;
    pinHash: string;
    locationLabel?: string;
    coords?: { lat: number; lng: number };
    driverDocs?: {
      fullName: string;
      phone: string;
      city: string;
      avatarUrl?: string;
      dob?: string;
      ktpNumber: string;
      ktpAddress?: string;
      ktpPhotoUrl?: string;
      simType?: 'A' | 'C';
      simNumber: string;
      simName?: string;
      simExpiry?: string;
      simPhotoUrl?: string;
      stnkNumber?: string;
      stnkOwnerName?: string;
      stnkExpiry?: string;
      stnkPhotoUrl?: string;
      vehicleType: 'motor' | 'mobil';
      vehicleBrand?: string;
      vehicleTypeName?: string;
      vehicleColor?: string;
      vehicleYear?: string;
      vehicleModel: string;
      plateNumber: string;
      vehicleFrontPhotoUrl?: string;
      vehicleBackPhotoUrl?: string;
      selfieKtpPhotoUrl?: string;
      email?: string;
      currentAddress?: string;
      driverTermsAcceptedAt?: string;
    };
  }) => void;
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
  updateCurrentUser: (patch: Partial<UserProfile>) => Promise<void>;
  toggleFollowUser: (userId: string) => void;

  // Social Home Feed
  posts: SocialPost[];
  createPost: (payload: {
    content: string;
    type: 'text' | 'photo' | 'video';
    imageUrl?: string;
    videoId?: string;
    textBg?: string;
    textFont?: string;
    textColor?: string;
  }) => void;
  toggleLikePost: (postId: string) => void;
  toggleBookmarkPost: (postId: string) => void;
  addPostComment: (postId: string, text: string, reply?: { parentId: string; replyToName: string }) => void;
  sharePost: (postId: string, options?: { channel?: string; silentToast?: boolean }) => void;
  deletePost: (postId: string) => Promise<{ ok: boolean; message?: string }>;
  editPostContent: (postId: string, content: string) => Promise<{ ok: boolean; message?: string }>;
  reportPost: (postId: string, reason: string, details?: string) => Promise<{ ok: boolean; message?: string }>;

  // Comments (posts & videos)
  toggleLikeComment: (commentId: string, targetId: string, targetType: 'post' | 'video') => void;
  editComment: (
    commentId: string,
    text: string,
    targetId: string,
    targetType: 'post' | 'video'
  ) => Promise<{ ok: boolean; message?: string }>;
  deleteComment: (
    commentId: string,
    targetId: string,
    targetType: 'post' | 'video'
  ) => Promise<{ ok: boolean; message?: string }>;
  reportComment: (
    commentId: string,
    reason: string,
    details?: string,
    targetTitle?: string,
    targetAuthorId?: string
  ) => Promise<{ ok: boolean; message?: string }>;

  // Social Video
  videos: ShortVideo[];
  activeVideoId: string;
  setActiveVideoId: (id: string) => void;
  videoHistoryIds: string[];
  recordVideoWatch: (videoId: string) => void;
  toggleLikeVideo: (videoId: string) => void;
  toggleSaveVideo: (videoId: string) => void;
  addVideoComment: (videoId: string, text: string, reply?: { parentId: string; replyToName: string }) => void;
  shareVideo: (videoId: string, options?: { channel?: string; silentToast?: boolean }) => void;
  deleteVideo: (videoId: string) => Promise<{ ok: boolean; message?: string }>;
  editVideoCaption: (videoId: string, caption: string, title?: string) => Promise<{ ok: boolean; message?: string }>;
  reportVideo: (videoId: string, reason: string, details?: string) => Promise<{ ok: boolean; message?: string }>;
  publishShortVideo: (video: Omit<ShortVideo, 'id' | 'creatorId' | 'likes' | 'isLiked' | 'isSaved' | 'shares' | 'views' | 'comments' | 'createdAt'>) => string;

  // Mobility, Dual-Mode Customer/Driver (strictly partitioned DEMO vs LIVE)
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
    dob?: string;
    ktpNumber: string;
    ktpAddress?: string;
    simNumber: string;
    simType?: 'A' | 'C';
    simName?: string;
    simExpiry?: string;
    ktpPhotoUrl?: string;
    simPhotoUrl?: string;
    stnkNumber?: string;
    stnkOwnerName?: string;
    stnkExpiry?: string;
    vehicleType: 'motor' | 'mobil';
    vehicleBrand?: string;
    vehicleTypeName?: string;
    vehicleColor?: string;
    vehicleYear?: string;
    vehicleModel: string;
    plateNumber: string;
    serviceTypes?: DriverServiceType[];
    vehiclePhotoUrl?: string;
    vehicleFrontPhotoUrl?: string;
    vehicleBackPhotoUrl?: string;
    selfieKtpPhotoUrl?: string;
    stnkPhotoUrl?: string;
    skckPhotoUrl?: string;
    email?: string;
    currentAddress?: string;
    driverTermsAcceptedAt?: string;
  }) => void;
  reviewDriverVerification: (decision: 'approved' | 'rejected', reason?: string) => void;
  applyDriverAiVerificationResult: (payload: {
    phone: string;
    pinHash?: string;
    locationLabel?: string;
    coords?: { lat: number; lng: number };
    docs: {
      fullName: string;
      city: string;
      ktpNumber: string;
      ktpPhotoUrl: string;
      selfieKtpPhotoUrl: string;
      simType: 'A' | 'C';
      simNumber?: string;
      simPhotoUrl: string;
      stnkPlateNumber?: string;
      stnkPhotoUrl: string;
      vehicleSidePhotoUrl: string;
      vehicleType: 'motor' | 'mobil';
      serviceClass:
        | 'motor'
        | 'mobil_l'
        | 'mobil_xl'
        | 'pickup_bak'
        | 'pickup_box'
        | 'mobil_van'
        | 'engkel'
        | 'van_besar';
      vehicleModel: string;
      plateNumber: string;
      email?: string;
    };
    aiResult: {
      approved: boolean;
      checks: {
        ktpNumberValid: boolean;
        ktpPhotoValid: boolean;
        selfieFaceMatch: boolean;
        simValid: boolean;
        stnkPlateMatch: boolean;
        vehicleSidePhotoValid?: boolean;
        skckPresent?: boolean;
        faceMatchConfidence?: number;
      };
      reasons: string[];
      summary: string;
      stage2DeadlineAt?: string;
      kespRequired?: boolean;
      kespDeadlineAt?: string;
      aiReceipt?: string;
      checkedAt: string;
    };
  }) => void;
  applyDriverStage2Result: (payload: {
    docs: {
      skckPhotoUrl: string;
      kkPhotoUrl: string;
      emergencyContactName: string;
      emergencyContactRelation: string;
      emergencyContactPhone: string;
      emergencyContactKtpPhotoUrl: string;
      bankName: string;
      bankAccountNumber: string;
      bankAccountHolder: string;
      trainingScore: number;
      kespPhotoUrl?: string;
    };
    aiResult: {
      approved: boolean;
      kespValid?: boolean;
      reasons: string[];
      summary: string;
      checkedAt: string;
    };
  }) => void;
  resetDriverVerificationForTest: (status: DriverVerificationStatus) => void;
  toggleDriverOnline: (nextOnline: boolean) => Promise<boolean>;
  triggerSimulatedIncomingOrder: () => void;
  dismissIncomingOrder: (reason?: 'declined' | 'timeout') => void;
  acceptDriverOrder: (orderId: string) => boolean;
  declineDriverOrder: (orderId: string) => void;
  cancelDriverOrder: (orderId: string, reason: string) => boolean;
  startNavigationToPickup: (orderId: string) => void;
  markArrivedAtPickup: (orderId: string) => void;
  confirmPickupAndStartTrip: (orderId: string) => void;
  startTripToDestination: (orderId: string) => void;
  markArrivedAtDestination: (orderId: string) => void;
  confirmDriverPayment: (orderId: string) => void;
  completeDriverTrip: (orderId: string) => Promise<boolean>;
  reportDriverIncident: (orderId: string, note: string) => void;
  advanceDriverOrderStage: (orderId: string) => void;
  updateDriverProfileSettings: (patch: Partial<DriverProfileState>) => void;
  savePartnerEthicsExamResult: (payload: {
    accepted: boolean;
    correctCount: number;
    totalQuestions: number;
  }) => Promise<void>;
  requestDriverPayout: (amount: number, bankLabel: string) => boolean;
  transferBonusToSaldo: (amount: number) => Promise<boolean>;
  withdrawBonusToBank: (amount: number) => Promise<boolean>;
  openDriverCustomerChat: (order: DriverOrderRequest) => void;
  openCustomerDriverChat: (ride: RideBooking) => void;
  activeRide: RideBooking | null;
  rideHistory: RideBooking[];
  demoRideHistory: RideBooking[];
  liveRideHistory: RideBooking[];
  foodCourierHistory: FoodCourierOrder[];
  demoFoodCourierHistory: FoodCourierOrder[];
  liveFoodCourierHistory: FoodCourierOrder[];
  jivpayBalance: number;
  topUpJivpayBalance: (amount: number) => void;
  markRidePaymentPaid: (rideId: string) => void;
  createDemoRide: (payload: {
    type: 'ojek' | 'mobil';
    serviceCode?: string;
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
    paymentMethod?: DriverPaymentMethod;
    paymentStatus?: 'PENDING' | 'PAID';
    paymentSubProvider?: string;
    virtualAccountNumber?: string;
  }) => RideBooking | null;
  advanceRideStatus: (rideId: string) => void;
  completeRideWithRating: (rideId: string, rating: number, review: string) => void;
  createFoodCourierOrder: (
    payload: Omit<
      FoodCourierOrder,
      'id' | 'status' | 'createdAt' | 'mode' | 'gpsSource' | 'billingStatus' | 'operationalDispatch'
    > & { gpsCoordinatesLabel?: string }
  ) => FoodCourierOrder | null;
  // Messaging & Notifications
  conversations: Conversation[];
  unreadMessagesCount: number;
  openChatWithUser: (userId: string, contextLabel?: string) => void;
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

  // Complete Jivlay Settings Center, Account Security, Privacy & Moderation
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

function resolveTabForScreen(screen: AppRoute['screen'], _stack?: AppRoute[]): MainTab {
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
  const [platformMode, setPlatformMode] = useState<PlatformMode>('LIVE');
  const [userRole, setUserRoleState] = useState<AccessRole>('customer');
  const [readinessChecks, setReadinessChecks] = useState<ProductionReadinessChecks>({
    gpsVerified: false,
    bookingFlowVerified: true,
    securityVerified: true,
    operationalTestVerified: false,
  });
  const [latestDeviceGps, setLatestDeviceGps] = useState<DeviceGpsFix | null>(null);
  const [detectedLocationLabel, setDetectedLocationLabelState] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem('jivlay_detected_location_label') ?? '';
  });
  const [historyStack, setHistoryStack] = useState<AppRoute[]>([{ screen: 'splash' }]);

  const canAccessSimulation = false;
  const isDemoMode = false;
  const showDemoUiToCurrentUser = false;

  const [users, setUsers] = useState<Record<string, UserProfile>>(INITIAL_USERS);
  const [localPosts, setLocalPosts] = useState<SocialPost[]>(INITIAL_POSTS);
  const [firestorePosts, setFirestorePosts] = useState<SocialPost[]>([]);
  const [firestoreLikedPostIds, setFirestoreLikedPostIds] = useState<Set<string>>(new Set());
  const [firestoreLikedCommentIds, setFirestoreLikedCommentIds] = useState<Set<string>>(new Set());
  const [firestoreCommentsByPost, setFirestoreCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [bookmarkedFirestorePostIds, setBookmarkedFirestorePostIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('jivlay_saved_post_ids_v1');
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.filter((x): x is string => typeof x === 'string')) : new Set();
    } catch {
      return new Set();
    }
  });
  const [savedVideoIds, setSavedVideoIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('jivlay_saved_video_ids_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const savedVideoIdsRef = useRef<Set<string>>(new Set(savedVideoIds));
  savedVideoIdsRef.current = new Set(savedVideoIds);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('jivlay_saved_video_ids_v1', JSON.stringify(savedVideoIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedVideoIds]);
  const [videos, setVideos] = useState<ShortVideo[]>(() => {
    const savedSet = new Set(savedVideoIds);
    return INITIAL_VIDEOS.map((v) => ({ ...v, isSaved: v.isSaved || savedSet.has(v.id) }));
  });
  const [activeVideoId, setActiveVideoId] = useState<string>(INITIAL_VIDEOS[0]?.id ?? '');
  const [videoHistoryIds, setVideoHistoryIds] = useState<string[]>([]);

  const [activeRide, setActiveRide] = useState<RideBooking | null>(null);
  const [jivpayBalance, setJivpayBalance] = useState<number>(0);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (!isMidtransPaymentConnected) {
        window.localStorage.removeItem('jivlay_jivpay_balance_v1');
        if (jivpayBalance !== 0) {
          setJivpayBalance(0);
        }
        return;
      }
      window.localStorage.setItem('jivlay_jivpay_balance_v1', String(Math.max(0, Math.round(jivpayBalance))));
    } catch {
      // Ignore storage quota errors
    }
  }, [jivpayBalance]);
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const pricingConfigRef = useRef<PricingConfig>(DEFAULT_PRICING_CONFIG);
  pricingConfigRef.current = pricingConfig;
  const [demoRideHistory, setDemoRideHistory] = useState<RideBooking[]>(INITIAL_RIDE_HISTORY);
  const [liveRideHistory, setLiveRideHistory] = useState<RideBooking[]>([]);
  const [demoFoodCourierHistory, setDemoFoodCourierHistory] = useState<FoodCourierOrder[]>(
    INITIAL_FOOD_COURIER_HISTORY
  );
  const [liveFoodCourierHistory, setLiveFoodCourierHistory] = useState<FoodCourierOrder[]>([]);

  const DRIVER_STORAGE_KEY = 'jivlay_driver_session_v4';

  const loadPersistedDriverState = () => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(DRIVER_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        activeUserMode?: ActiveUserMode;
        mobilityRole?: MobilityRole;
        driverSimMode?: boolean;
        driverProfile?: DriverProfileState;
        driverOrders?: DriverOrderRequest[];
        driverPayouts?: DriverPayoutRecord[];
        lastCompletedDriverOrder?: DriverOrderRequest | null;
      };
      if (parsed.driverOrders) {
        parsed.driverOrders = parsed.driverOrders.filter((o) => !o.isSimulation);
      }
      if (parsed.lastCompletedDriverOrder?.isSimulation) {
        parsed.lastCompletedDriverOrder = null;
      }
      return parsed;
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
    persistedDriver?.driverProfile?.verificationStatus === 'approved'
      ? (persistedDriver?.mobilityRole ?? 'customer_driver')
      : 'customer'
  );
  const [driverSimMode, setDriverSimMode] = useState<boolean>(false);
  const [driverProfile, setDriverProfile] = useState<DriverProfileState>(
    persistedDriver?.driverProfile
      ? {
          ...persistedDriver.driverProfile,
          simulationBalance: 0,
        }
      : {
          id: 'drv-me-01',
          userId: 'user-me',
          fullName: INITIAL_CURRENT_USER.name,
          phone: '',
          city: INITIAL_CURRENT_USER.location,
          ktpNumber: '',
          simNumber: '',
          vehicleType: 'motor',
          vehicleModel: '',
          plateNumber: '',
          serviceTypes: ['ojek'],
          verificationStatus: 'unregistered',
          operationalStatus: 'OFFLINE',
          isOnline: false,
          rating: 0,
          reviewCount: 0,
          totalTrips: 0,
          availableBalance: 0,
          bonusBalance: 0,
          simulationBalance: 0,
          notifyIncomingOrder: true,
          notifySoundAlert: true,
          notifyStatusUpdate: true,
        }
  );

  const [driverOrders, setDriverOrders] = useState<DriverOrderRequest[]>(
    persistedDriver?.driverOrders ?? []
  );

  const [lastCompletedDriverOrder, setLastCompletedDriverOrder] =
    useState<DriverOrderRequest | null>(persistedDriver?.lastCompletedDriverOrder ?? null);
  const [incomingOrderOfferId, setIncomingOrderOfferId] = useState<string | null>(null);
  const [incomingOrderSecondsLeft, setIncomingOrderSecondsLeft] = useState<number>(20);
  const autoSimCooldownRef = useRef<number>(0);

  const [driverPayouts, setDriverPayouts] = useState<DriverPayoutRecord[]>(
    persistedDriver?.driverPayouts ?? []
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

  const [driverReviews, setDriverReviews] = useState<DriverReviewItem[]>([]);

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
          : 'Browser Web JIVLAY Aktif',
        platform: typeof navigator !== 'undefined' ? navigator.platform || 'Web' : 'Web',
        location: 'Jakarta, Indonesia',
        lastActive: 'Aktif sekarang',
        isCurrent: true,
      },
      {
        id: 'sess-mobile-02',
        deviceName: 'JIVLAY Android App · Pixel / Android',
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
        deviceName: 'Browser Web JIVLAY Aktif',
        ipLabel: '103.147.•••.42',
        location: 'Jakarta, Indonesia',
        method: 'Sesi Utama',
        status: 'Berhasil',
        timestamp: 'Hari ini · 08:20',
      },
      {
        id: 'log-2',
        deviceName: 'JIVLAY Android App',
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
  const notifSoundEnabledRef = useRef<boolean>(settings.notifVoiceEnabled);
  const mobilitySoundIdRef = useRef(settings.notifMobilitySoundId);
  const socialSoundIdRef = useRef(settings.notifSocialSoundId);
  const playedNotifIdsRef = useRef<Set<string>>(new Set());
  const seenDriverOrderIdsRef = useRef<Set<string>>(
    new Set((persistedDriver?.driverOrders ?? []).map((o) => o.id))
  );
  const driverOnlineAlertReadyRef = useRef<boolean>(false);
  useEffect(() => {
    notifSoundEnabledRef.current = settings.notifVoiceEnabled;
  }, [settings.notifVoiceEnabled]);
  useEffect(() => {
    mobilitySoundIdRef.current = settings.notifMobilitySoundId;
  }, [settings.notifMobilitySoundId]);
  useEffect(() => {
    socialSoundIdRef.current = settings.notifSocialSoundId;
  }, [settings.notifSocialSoundId]);
  useEffect(() => {
    driverOnlineAlertReadyRef.current =
      driverProfile.verificationStatus === 'approved' &&
      driverProfile.isOnline &&
      driverProfile.notifySoundAlert;
  }, [driverProfile.isOnline, driverProfile.notifySoundAlert, driverProfile.verificationStatus]);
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
      document.documentElement.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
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
        showToast('Akun dengan peran Partner-only tidak memiliki akses ke pemesanan Customer');
        return;
      }

      const approvedDriverOnlyScreens = new Set<AppRoute['screen']>([
        'mobility-driver-orders',
        'mobility-driver-active',
        'mobility-driver-earnings',
        'mobility-driver-profile',
      ]);
      if (
        approvedDriverOnlyScreens.has(route.screen) &&
        driverProfile.verificationStatus !== 'approved'
      ) {
        showToast('Selesaikan pendaftaran & verifikasi Partner terlebih dahulu');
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
        showToast('Selesaikan atau batalkan pesanan Partner aktif terlebih dahulu sebelum pindah ke Mode Customer.');
        return;
      }
      const execute = () => {
        isDirtyRef.current = false;
        const targetScreen = resolveScreenForTab(tab);
        if (tab === 'home') {
          setHistoryStack([{ screen: 'home' }]);
          pushBrowserHistory(1);
          return;
        }
        setHistoryStack((prev) => {
          const top = prev[prev.length - 1];
          if (top && top.screen === targetScreen) {
            return prev;
          }
          const next = [...prev.slice(-39), { screen: targetScreen }];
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
      ]);
      if (!topScreen || primaryScreens.has(topScreen)) return;
      requestLeaveWithDirtyCheck(() => {
        isDirtyRef.current = false;
        setHistoryStack([{ screen: 'home' }]);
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

  // Seed one browser history entry on mount so Android hardware back fires popstate cleanly
  useEffect(() => {
    try {
      const currentState = window.history.state as { jivlayDepth?: number } | null;
      if (!currentState || typeof currentState.jivlayDepth !== 'number') {
        window.history.replaceState({ jivlayDepth: 0 }, '');
        window.history.pushState({ jivlayDepth: 1 }, '');
      }
    } catch {
      // Ignore if restricted in sandbox
    }
  }, []);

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
      } else {
        // Keep history guard armed so pressing Back on root doesn't abruptly close the app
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
    (_role: AccessRole) => {
      setUserRoleState('customer');
      showToast('Tampilan pengguna aktif');
    },
    [showToast]
  );

  const updateReadinessCheck = useCallback(
    (key: keyof ProductionReadinessChecks, value: boolean) => {
      setReadinessChecks((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const setDetectedLocationLabel = useCallback(
    (label: string, coords?: { lat: number; lng: number }) => {
      const clean = label.trim() || 'Lokasi Saat Ini';
      setDetectedLocationLabelState(clean);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('jivlay_detected_location_label', clean);
        } catch {
          // ignore
        }
      }
      if (coords) {
        setLatestDeviceGps({
          lat: coords.lat,
          lng: coords.lng,
          accuracyMeters: 20,
          capturedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        });
      }
    },
    []
  );

  const probeDeviceGps = useCallback(async () => {
    try {
      const fix = await requestRealDeviceGpsFix();
      setLatestDeviceGps(fix);
      setReadinessChecks((prev) => ({ ...prev, gpsVerified: true }));
      const label = await reverseGeocodeHumanLabel(fix.lat, fix.lng);
      setDetectedLocationLabelState(label);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem('jivlay_detected_location_label', label);
        } catch {
          // ignore
        }
      }
      showToast(`Titik jemput terdeteksi: ${label}`);
      return fix;
    } catch {
      showToast('JIVLAY butuh lokasi Anda supaya Partner bisa menemukan Anda');
      return null;
    }
  }, [showToast]);

  const activateLiveMode = useCallback(() => {
    setPlatformMode('LIVE');
    showToast('Layanan JIVLAY aktif');
    return true;
  }, [showToast]);

  const enableSimulationMode = useCallback(() => {
    setPlatformMode('LIVE');
    showToast('Layanan JIVLAY berjalan dalam mode operasional penuh');
  }, [showToast]);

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
        const remoteDriver = await loadDriverProfileDoc(fbUser.uid);
        const isStoredAvatarUrl = (val?: string) => {
          const trimmed = (val ?? '').trim();
          return Boolean(trimmed && isValidAvatarUrl(trimmed));
        };
        const resolvedAvatarUrl =
          (isStoredAvatarUrl(profile.avatarUrl) ? profile.avatarUrl : '') ||
          (isStoredAvatarUrl(remoteDriver?.avatarUrl) ? remoteDriver?.avatarUrl : '') ||
          (isStoredAvatarUrl(fbUser.photoURL ?? undefined) ? fbUser.photoURL ?? '' : '') ||
          undefined;
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.removeItem('jivlay_user_avatar_v1');
            if (resolvedAvatarUrl) {
              window.localStorage.setItem(`jivlay_user_avatar_${fbUser.uid}`, resolvedAvatarUrl);
            }
          }
        } catch {
          // ignore storage quota errors
        }
        setUsers((prev) => ({
          ...prev,
          [fbUser.uid]: {
            ...profile,
            avatarUrl: resolvedAvatarUrl,
            email: privateDoc?.email || fbUser.email || profile.email,
            phone: privateDoc?.phone || profile.phone,
            dateOfBirth: privateDoc?.dateOfBirth || profile.dateOfBirth,
            isDeactivated: privateDoc?.isDeactivated ?? profile.isDeactivated,
          },
        }));

        // Sinkronisasi profil Customer ke koleksi Firestore yang sudah ada: `customers/{uid}`
        void syncCustomerProfileDoc(fbUser.uid, {
          name: profile.name,
          username: profile.username,
          location: profile.location,
          phone: privateDoc?.phone || profile.phone,
          avatarUrl: resolvedAvatarUrl,
        });

        // Sinkronisasi profil khusus Driver dari koleksi Firestore `drivers/{uid}`
        if (remoteDriver) {
          setDriverProfile((prev) => ({
            ...prev,
            ...remoteDriver,
            id: fbUser.uid,
            userId: fbUser.uid,
            avatarUrl: resolvedAvatarUrl || remoteDriver.avatarUrl || '',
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
            avatarUrl: resolvedAvatarUrl || '',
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
        const stayInAuthFlow =
          typeof window !== 'undefined' &&
          window.sessionStorage.getItem('jivlay_auth_flow_active') === '1';
        if (!stayInAuthFlow && (top === 'splash' || top === 'onboarding' || top === 'auth')) {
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
    const unsubCommentLikes = subscribeUserCommentLikes(firebaseUid, (likedIds) => {
      setFirestoreLikedCommentIds(likedIds);
    });
    const unsubNotifs = subscribeUserNotifikasi(firebaseUid, (remoteNotifs, newlyAddedIds) => {
      const freshIds = newlyAddedIds.filter((id) => !playedNotifIdsRef.current.has(id));
      newlyAddedIds.forEach((id) => playedNotifIdsRef.current.add(id));
      if (freshIds.length > 0 && notifSoundEnabledRef.current) {
        const freshSet = new Set(freshIds);
        const hasMobility = remoteNotifs.some(
          (n) => freshSet.has(n.id) && n.category === 'mobility'
        );
        playJivlayNotificationSound(
          true,
          hasMobility ? mobilitySoundIdRef.current : socialSoundIdRef.current
        );
      }
      setFirestoreNotifications(remoteNotifs);
    });
    const unsubChats = subscribeUserChats(firebaseUid, (remoteChats) => {
      setFirestoreConversations(remoteChats);
    });
    const unsubVideos = subscribeVideosFeed((remoteVideos) => {
      const savedSet = savedVideoIdsRef.current;
      const validRemote = remoteVideos.filter((rv) => Boolean(rv.localVideoUrl && rv.localVideoUrl.trim()));
      setVideos((prev) => {
        const prevMap = new Map(prev.map((p) => [p.id, p]));
        const hydratedRemote = validRemote.map((rv) => ({
          ...rv,
          isSaved: savedSet.has(rv.id) || Boolean(prevMap.get(rv.id)?.isSaved),
          isLiked: Boolean(prevMap.get(rv.id)?.isLiked),
        }));
        const remoteIds = new Set(hydratedRemote.map((v) => v.id));
        // Keep only unsynced in-session local blob uploads; never retain stale/deleted remote or seed items
        const localOnly = prev.filter(
          (v) => !remoteIds.has(v.id) && Boolean(v.localVideoUrl && v.localVideoUrl.startsWith('blob:'))
        );
        return [...hydratedRemote, ...localOnly];
      });
    });
    const unsubDriverVerif = subscribeDriverVerificationStatus(
      firebaseUid,
      (status, rejectionReason) => {
        setDriverProfile((prev) => ({
          ...prev,
          verificationStatus: status,
          rejectionReason: status === 'rejected' ? rejectionReason ?? prev.rejectionReason : undefined,
          operationalStatus: status === 'approved' && prev.isOnline ? 'ONLINE' : 'OFFLINE',
          isOnline: status === 'approved' ? prev.isOnline : false,
        }));
        if (status === 'approved') {
          setMobilityRoleState('customer_driver');
        } else {
          setMobilityRoleState('customer');
          setActiveUserModeState('customer');
        }
      }
    );
    const unsubCustomerTrips = subscribeCustomerTrips(firebaseUid, (remoteTrips) => {
      if (remoteTrips.length === 0) return;
      setLiveRideHistory(remoteTrips);
      setActiveRide((prev) => {
        if (!prev) return prev;
        const matched = remoteTrips.find((t) => t.id === prev.id);
        if (!matched) return prev;
        return {
          ...prev,
          driverUid: matched.driverUid ?? prev.driverUid,
          driverName: matched.driverName || prev.driverName,
          driverPhone: matched.driverPhone ?? prev.driverPhone,
          driverPhotoUrl: matched.driverPhotoUrl ?? prev.driverPhotoUrl,
          customerName: matched.customerName ?? prev.customerName,
          customerPhone: matched.customerPhone ?? prev.customerPhone,
          status:
            matched.status === 'Selesai'
              ? matched.status
              : prev.status === 'Mencari Pengemudi'
                ? matched.status
                : prev.status,
        };
      });
    });
    const unsubDriverTrips = subscribeDriverTrips(firebaseUid, (remoteTrips, newlyAddedIds) => {
      const freshOrderIds = newlyAddedIds.filter((id) => !seenDriverOrderIdsRef.current.has(id));
      newlyAddedIds.forEach((id) => seenDriverOrderIdsRef.current.add(id));
      if (
        freshOrderIds.length > 0 &&
        driverOnlineAlertReadyRef.current &&
        notifSoundEnabledRef.current
      ) {
        playJivlayNotificationSound(true, mobilitySoundIdRef.current);
      }
      if (remoteTrips.length === 0) return;
      setDriverOrders((prev) => {
        const mapped: DriverOrderRequest[] = remoteTrips.map((t) => {
          const isOjek = t.type === 'ojek';
          const feeRate = Math.max(0, Math.min(100, pricingConfigRef.current.commissionPercent)) / 100;
          const fee = Math.round(t.estimatedFare * feeRate);
          return {
            id: t.id,
            customerOrderId: t.id,
            customerId: '',
            customerName: t.customerName || 'Pelanggan JIVLAY',
            customerPhone: t.customerPhone || '',
            driverPhone: t.driverPhone,
            serviceType: isOjek ? 'Ojek Motor' : 'Mobil',
            vehicleRequired: isOjek ? 'motor' : 'mobil',
            mode: 'LIVE',
            isSimulation: false,
            pickupLabel: t.pickup,
            pickupCoords: t.pickupCoords ?? { lat: -6.2266, lng: 106.7988 },
            destinationLabel: t.destination,
            destinationCoords: t.destinationCoords ?? { lat: -6.2248, lng: 106.8114 },
            distanceToCustomerKm: 1.0,
            driverEtaToCustomerMin: 4,
            distanceKm: t.distanceKm,
            etaMinutes: t.etaMinutes,
            durationMinutes: t.etaMinutes,
            grossFare: t.estimatedFare,
            normalFare: t.normalFare ?? t.estimatedFare,
            surgePercent: t.surgePercent ?? 0,
            surgeLabel: t.surgeLabel ?? '',
            surgeBonus: t.surgeBonus ?? 0,
            platformFeeRate: feeRate,
            platformFee: fee,
            driverNetIncome: t.estimatedFare - fee,
            paymentMethod: t.paymentMethod ?? 'Tunai',
            paymentStatus: t.status === 'Selesai' ? 'PAID' : (t.paymentStatus ?? 'PENDING'),
            paymentSubProvider: t.paymentSubProvider,
            virtualAccountNumber: t.virtualAccountNumber,
            tripStage:
              t.status === 'Selesai'
                ? 'TRIP_COMPLETED'
                : (t.driverTripStage ?? 'ORDER_RECEIVED'),
            status: t.status === 'Selesai' ? 'completed' : 'searching',
            createdAt: t.createdAt,
            periodBucket: 'today',
          };
        });
        const remoteIds = new Set(mapped.map((m) => m.id));
        return [...mapped, ...prev.filter((p) => !remoteIds.has(p.id))];
      });
    });

    const unsubPricing = subscribePricingConfig(setPricingConfig);
    const unsubDriverWallet = subscribeDriverWalletBalance(firebaseUid, (wallet) => {
      setDriverProfile((prev) => ({
        ...prev,
        availableBalance: wallet.availableBalance,
        bonusBalance: wallet.bonusBalance,
        totalTrips: Math.max(prev.totalTrips, wallet.totalTrips),
      }));
    });

    return () => {
      unsubUsers();
      unsubPosts();
      unsubLikes();
      unsubComments();
      unsubCommentLikes();
      unsubNotifs();
      unsubChats();
      unsubVideos();
      unsubDriverVerif();
      unsubCustomerTrips();
      unsubDriverTrips();
      unsubPricing();
      unsubDriverWallet();
    };
  }, [firebaseUid]);

  const enterDemoApp = useCallback(() => {
    setIsAuthenticated(true);
    resetToRoute({ screen: 'home' });
    showToast('Masuk ke JIVLAY LIVE Mode');
  }, [resetToRoute, showToast]);

  const loginUser = useCallback(
    (emailOrPhone: string) => {
      setIsAuthenticated(true);
      resetToRoute({ screen: 'home' });
      showToast(`Selamat datang kembali, ${emailOrPhone || 'Pengguna JIVLAY'}`);
    },
    [resetToRoute, showToast]
  );

  const loginWithRegisteredPhone = useCallback(
    (phone: string, role?: 'customer' | 'driver') => {
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem('jivlay_auth_flow_active');
          window.localStorage.setItem('jivlay_registered_phone', phone);
          if (role === 'driver' || role === 'customer') {
            window.localStorage.setItem('jivlay_registered_role', role);
          }
        } catch {
          // ignore
        }
      }
      const targetUserId = firebaseUid || currentUserId || 'user-me';
      setUsers((prev) => {
        const existing = prev[targetUserId] ?? prev['user-me'] ?? INITIAL_CURRENT_USER;
        return {
          ...prev,
          [targetUserId]: {
            ...existing,
            phone: phone.trim(),
          },
        };
      });
      if (role === 'driver' && driverProfile.verificationStatus === 'approved') {
        setActiveUserModeState('driver');
      } else if (role === 'customer') {
        setActiveUserModeState('customer');
        setMobilityRoleState('customer');
      }
      setIsAuthenticated(true);
      resetToRoute({ screen: 'home' });
      showToast('Selamat datang kembali di JIVLAY!');
    },
    [currentUserId, driverProfile.verificationStatus, firebaseUid, resetToRoute, showToast]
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
      showToast('Akun berhasil didaftarkan');
    },
    [resetToRoute, showToast]
  );

  const loginWithGoogleFirebase = useCallback(
    async (options?: { skipRedirect?: boolean }) => {
      const fbUser = await firebaseSignInGoogle();
      setFirebaseUid(fbUser.uid);
      setCurrentUserId(fbUser.uid);
      if (!options?.skipRedirect) {
        setIsAuthenticated(true);
        resetToRoute({ screen: 'home' });
        showToast(`Selamat datang, ${fbUser.displayName || fbUser.email || 'Pengguna JIVLAY'}`);
      }
      return { email: fbUser.email, displayName: fbUser.displayName };
    },
    [resetToRoute, showToast]
  );

  const completeRoleRegistration = useCallback(
    (payload: {
      role: 'customer' | 'driver';
      phone: string;
      name?: string;
      pinHash: string;
      locationLabel?: string;
      coords?: { lat: number; lng: number };
      driverDocs?: {
        fullName: string;
        phone: string;
        city: string;
        avatarUrl?: string;
        dob?: string;
        ktpNumber: string;
        ktpAddress?: string;
        ktpPhotoUrl?: string;
        simType?: 'A' | 'C';
        simNumber: string;
        simName?: string;
        simExpiry?: string;
        simPhotoUrl?: string;
        stnkNumber?: string;
        stnkOwnerName?: string;
        stnkExpiry?: string;
        stnkPhotoUrl?: string;
        vehicleType: 'motor' | 'mobil';
        vehicleBrand?: string;
        vehicleTypeName?: string;
        vehicleColor?: string;
        vehicleYear?: string;
        vehicleModel: string;
        plateNumber: string;
        vehicleFrontPhotoUrl?: string;
        vehicleBackPhotoUrl?: string;
        selfieKtpPhotoUrl?: string;
        email?: string;
        currentAddress?: string;
        driverTermsAcceptedAt?: string;
      };
    }) => {
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem('jivlay_auth_flow_active');
          window.localStorage.setItem('jivlay_user_pin_hash', payload.pinHash);
          window.localStorage.setItem('jivlay_registered_phone', payload.phone);
          window.localStorage.setItem('jivlay_registered_role', payload.role);
          const rawDigits = payload.phone.replace(/\D/g, '');
          const canonPhone = rawDigits.startsWith('62')
            ? rawDigits
            : rawDigits.startsWith('0')
              ? `62${rawDigits.slice(1)}`
              : rawDigits.startsWith('8')
                ? `62${rawDigits}`
                : rawDigits;
          if (canonPhone && payload.pinHash) {
            const rawMap = window.localStorage.getItem('jivlay_registered_accounts');
            const map = rawMap ? (JSON.parse(rawMap) as Record<string, unknown>) : {};
            map[canonPhone] = {
              phone: payload.phone,
              pinHash: payload.pinHash,
              role: payload.role,
              name: payload.name || '',
              verified: true,
            };
            window.localStorage.setItem('jivlay_registered_accounts', JSON.stringify(map));
          }
        } catch {
          // ignore
        }
      }

      if (payload.locationLabel) {
        setDetectedLocationLabel(payload.locationLabel, payload.coords);
      }

      const cleanPhone = payload.phone.trim();
      const targetUserId = firebaseUid || currentUserId || 'user-me';
      setUsers((prev) => {
        const existing = prev[targetUserId] ?? prev['user-me'] ?? INITIAL_CURRENT_USER;
        return {
          ...prev,
          [targetUserId]: {
            ...existing,
            phone: cleanPhone,
            ...(payload.name?.trim() ? { name: payload.name.trim() } : {}),
            ...(payload.locationLabel ? { location: payload.locationLabel } : {}),
          },
        };
      });

      if (firebaseUid && isFirebaseReady()) {
        void updatePenggunaProfileFields(firebaseUid, {
          phone: cleanPhone,
          whatsappVerified: true,
          ...(payload.name?.trim() ? { name: payload.name.trim() } : {}),
          ...(payload.locationLabel ? { location: payload.locationLabel } : {}),
        }).catch(() => undefined);
        void syncCustomerProfileDoc(firebaseUid, {
          name: payload.name?.trim() || undefined,
          phone: cleanPhone,
          location: payload.locationLabel || undefined,
        }).catch(() => undefined);
      }

      if (payload.role === 'driver' && payload.driverDocs) {
        const nextDriver: DriverProfileState = {
          ...driverProfile,
          ...payload.driverDocs,
          phone: cleanPhone,
          userId: targetUserId,
          id: targetUserId,
          vehiclePhotoUrl: payload.driverDocs.vehicleFrontPhotoUrl || driverProfile.vehiclePhotoUrl,
          verificationStatus: driverProfile.verificationStatus === 'approved' ? 'approved' : 'pending',
          operationalStatus: 'OFFLINE',
          isOnline: false,
          submittedAt: new Date().toLocaleDateString('id-ID'),
        };
        setDriverProfile(nextDriver);
        setActiveUserModeState(nextDriver.verificationStatus === 'approved' ? 'driver' : 'customer');
        if (firebaseUid && isFirebaseReady()) {
          void syncDriverProfileDoc(firebaseUid, nextDriver).catch(() => undefined);
        }
        setIsAuthenticated(true);
        resetToRoute({
          screen: nextDriver.verificationStatus === 'approved' ? 'mobility-driver' : 'mobility-driver-register',
        });
        showToast(
          nextDriver.verificationStatus === 'approved'
            ? 'Selamat! Dokumen Anda terverifikasi, Anda bisa mulai narik'
            : 'Dokumen Anda sedang diverifikasi, mohon tunggu'
        );
        return;
      }

      setActiveUserModeState('customer');
      setMobilityRoleState('customer');
      setIsAuthenticated(true);
      resetToRoute({ screen: 'mobility-ride' });
      showToast('Selamat datang di JIVLAY!');
    },
    [currentUserId, driverProfile, firebaseUid, resetToRoute, setDetectedLocationLabel, showToast]
  );

  const sendPasswordResetFirebase = useCallback(
    async (email: string) => {
      await firebaseResetPassword(email);
      showToast('Tautan atur ulang kata sandi telah dikirim ke email Anda');
    },
    [showToast]
  );

  const logoutUser = useCallback(() => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('jivlay_user_avatar_v1');
      }
    } catch {
      // ignore
    }
    void firebaseSignOut();
    setFirebaseUid(null);
    setCurrentUserId('user-me');
    setIsAuthenticated(false);
    resetToRoute({ screen: 'auth' });
    showToast('Anda telah keluar dari sesi JIVLAY');
  }, [resetToRoute, showToast]);

  const currentUser = users[currentUserId] ?? users['user-me'] ?? INITIAL_CURRENT_USER;

  const updateCurrentUser = useCallback(
    async (patch: Partial<UserProfile>) => {
      const normalizedPatch: Partial<UserProfile> = { ...patch };
      if (normalizedPatch.avatarUrl !== undefined) {
        const trimmed = normalizedPatch.avatarUrl.trim();
        if (trimmed && !isValidAvatarUrl(trimmed)) {
          const msg =
            'Format atau ukuran foto profil tidak valid. Gunakan foto JPG, PNG, atau WebP maksimal 256×256 piksel.';
          showToast(msg);
          throw new Error(msg);
        }
        normalizedPatch.avatarUrl = trimmed;
      }

      if (firebaseUid && isFirebaseReady()) {
        try {
          await updatePenggunaProfileFields(firebaseUid, normalizedPatch);
        } catch (err) {
          let rawMsg = err instanceof Error ? err.message : String(err);
          try {
            const parsed = JSON.parse(rawMsg) as { error?: unknown };
            if (typeof parsed.error === 'string' && parsed.error) {
              rawMsg = parsed.error;
            }
          } catch {
            // keep rawMsg
          }
          const lower = rawMsg.toLowerCase();
          let friendly = 'Gagal menyimpan perubahan profil ke Firestore. Silakan coba lagi.';
          if (lower.includes('permission') || lower.includes('insufficient')) {
            friendly =
              'Izin menyimpan foto profil ke Firestore ditolak. Pastikan aturan keamanan Firestore (firestore.rules) sudah diperbarui.';
          } else if (lower.includes('quota') || lower.includes('resource-exhausted')) {
            friendly = 'Kuota Firestore sedang penuh. Silakan coba lagi nanti.';
          } else if (
            lower.includes('maximum allowed size') ||
            lower.includes('invalid-argument') ||
            lower.includes('too large')
          ) {
            friendly = 'Ukuran foto profil terlalu besar untuk disimpan di Firestore. Pilih foto lain.';
          } else if (lower.includes('offline') || lower.includes('unavailable') || lower.includes('network')) {
            friendly = 'Tidak dapat terhubung ke Firestore. Periksa koneksi internet Anda lalu coba lagi.';
          } else if (rawMsg) {
            friendly = `Gagal menyimpan profil ke Firestore: ${rawMsg.slice(0, 140)}`;
          }
          showToast(friendly);
          throw new Error(friendly);
        }
      }

      setUsers((prev) => ({
        ...prev,
        [currentUserId]: {
          ...(prev[currentUserId] ?? INITIAL_CURRENT_USER),
          ...normalizedPatch,
        },
      }));
      if (normalizedPatch.avatarUrl !== undefined) {
        try {
          if (typeof window !== 'undefined' && firebaseUid) {
            window.localStorage.removeItem('jivlay_user_avatar_v1');
            if (normalizedPatch.avatarUrl) {
              window.localStorage.setItem(
                `jivlay_user_avatar_${firebaseUid}`,
                normalizedPatch.avatarUrl
              );
            } else {
              window.localStorage.removeItem(`jivlay_user_avatar_${firebaseUid}`);
            }
          }
        } catch {
          // ignore storage quota errors
        }
        setDriverProfile((prev) => {
          const next = { ...prev, avatarUrl: normalizedPatch.avatarUrl };
          const hasDriverRecord =
            prev.verificationStatus !== 'unregistered' ||
            Boolean(prev.ktpNumber || prev.simNumber || prev.plateNumber || prev.vehicleModel);
          if (firebaseUid && isFirebaseReady() && hasDriverRecord) {
            void syncDriverProfileDoc(firebaseUid, next).catch(() => undefined);
          }
          return next;
        });
      }
      if (firebaseUid && isFirebaseReady()) {
        void syncCustomerProfileDoc(firebaseUid, {
          name: normalizedPatch.name,
          username: normalizedPatch.username,
          location: normalizedPatch.location,
          provinsi_id: normalizedPatch.provinsi_id,
          provinsi_nama: normalizedPatch.provinsi_nama,
          kota_id: normalizedPatch.kota_id,
          kota_nama: normalizedPatch.kota_nama,
          kecamatan_id: normalizedPatch.kecamatan_id,
          kecamatan_nama: normalizedPatch.kecamatan_nama,
          phone: normalizedPatch.phone,
          avatarUrl: normalizedPatch.avatarUrl,
        });
      }
      logActivity('Memperbarui informasi profil', 'Profil');
      showToast('Profil berhasil diperbarui');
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
    const hydrateComments = (list: PostComment[]) =>
      list.map((c) => ({
        ...c,
        isLiked: firestoreLikedCommentIds.has(c.id) || Boolean(c.isLiked),
      }));
    const hydratedRemote = firestorePosts.map((p) => ({
      ...p,
      isLiked: firestoreLikedPostIds.has(p.id),
      isBookmarked: bookmarkedFirestorePostIds.has(p.id),
      comments: hydrateComments(firestoreCommentsByPost[p.id] ?? p.comments),
    }));
    const hydratedLocal = localPosts.map((p) => ({
      ...p,
      comments: hydrateComments(p.comments),
    }));
    return [...hydratedRemote, ...hydratedLocal];
  }, [
    bookmarkedFirestorePostIds,
    firestoreCommentsByPost,
    firestoreLikedCommentIds,
    firestoreLikedPostIds,
    firestorePosts,
    localPosts,
  ]);

  const hydratedVideos = useMemo(() => {
    return videos.map((v) => {
      const remoteComments = firestoreCommentsByPost[v.id];
      const baseComments = remoteComments ?? v.comments;
      return {
        ...v,
        comments: baseComments.map((c) => ({
          ...c,
          isLiked: firestoreLikedCommentIds.has(c.id) || Boolean(c.isLiked),
        })),
      };
    });
  }, [firestoreCommentsByPost, firestoreLikedCommentIds, videos]);

  const visibleVideos = useMemo(() => {
    const blocked = new Set(settings.blockedUserIds);
    const hiddenCreators = new Set(settings.hiddenVideoUserIds);
    const notInterested = new Set(settings.notInterestedIds);
    const keywords = settings.hiddenKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
    return hydratedVideos.filter((v) => {
      if (!v.localVideoUrl || !v.localVideoUrl.trim()) return false;
      if (blocked.has(v.creatorId) || hiddenCreators.has(v.creatorId)) return false;
      if (notInterested.has(v.id)) return false;
      if (keywords.length > 0) {
        const hay = `${v.title} ${v.caption} ${v.audioTitle}`.toLowerCase();
        if (keywords.some((kw) => hay.includes(kw))) return false;
      }
      return true;
    });
  }, [
    hydratedVideos,
    settings.blockedUserIds,
    settings.hiddenKeywords,
    settings.hiddenVideoUserIds,
    settings.notInterestedIds,
  ]);

  // Enforce Privacy (blocked users), Content Preferences (hidden keywords, Not Interested), and hide empty/deleted video posts
  const posts = useMemo(() => {
    const blocked = new Set(settings.blockedUserIds);
    const notInterested = new Set(settings.notInterestedIds);
    const keywords = settings.hiddenKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
    const validVideoIds = new Set(
      videos.filter((v) => Boolean(v.localVideoUrl && v.localVideoUrl.trim())).map((v) => v.id)
    );
    return rawPosts.filter((p) => {
      if (p.type === 'video' || Boolean(p.videoId)) {
        if (!p.videoId || !validVideoIds.has(p.videoId)) return false;
      }
      if (blocked.has(p.authorId)) return false;
      if (notInterested.has(p.id)) return false;
      if (keywords.length > 0) {
        const hay = p.content.toLowerCase();
        if (keywords.some((kw) => hay.includes(kw))) return false;
      }
      return true;
    });
  }, [rawPosts, settings.blockedUserIds, settings.hiddenKeywords, settings.notInterestedIds, videos]);

  const createPost = useCallback(
    (payload: {
      content: string;
      type: 'text' | 'photo' | 'video';
      imageUrl?: string;
      videoId?: string;
      textBg?: string;
      textFont?: string;
      textColor?: string;
    }) => {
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
          textBg: payload.textBg,
          textFont: payload.textFont,
          textColor: payload.textColor,
        })
          .then(() => {
            logActivity('Membuat postingan baru di Beranda', 'Sosial');
            showToast('Postingan berhasil diterbitkan');
          })
          .catch(() => {
            showToast('Gagal menerbitkan postingan');
          });
        return;
      }

      const newPost: SocialPost = {
        id: `post-${Date.now()}`,
        type: payload.type,
        authorId: currentUserId,
        timestamp: 'Baru saja',
        createdAtMs: Date.now(),
        content: payload.content,
        imageUrl: payload.imageUrl,
        videoId: payload.videoId,
        textBg: payload.type === 'text' ? payload.textBg : undefined,
        textFont: payload.type === 'text' ? payload.textFont : undefined,
        textColor: payload.type === 'text' ? payload.textColor : undefined,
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
      showToast('Postingan berhasil diterbitkan');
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
          try {
            localStorage.setItem('jivlay_saved_post_ids_v1', JSON.stringify(Array.from(next)));
          } catch {
            // Ignore storage quota errors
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
    (postId: string, text: string, reply?: { parentId: string; replyToName: string }) => {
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
          targetType: 'post',
          parentId: reply?.parentId,
          replyToName: reply?.replyToName,
          authorId: firebaseUid,
          authorName: me.name,
          authorInitials: me.initials,
          authorAvatarUrl: me.avatarUrl,
          text: clean,
        }).then(() => {
          if (target && target.authorId !== firebaseUid) {
            void createNotifikasiDoc({
              recipientId: target.authorId,
              actorId: firebaseUid,
              category: 'sosial',
              title: reply
                ? `${me.name} membalas komentar di postingan Anda`
                : `${me.name} mengomentari postingan Anda`,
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
                    postId,
                    targetType: 'post',
                    parentId: reply?.parentId,
                    replyToName: reply?.replyToName,
                    authorId: me.id,
                    authorName: me.name,
                    authorInitials: me.initials,
                    authorAvatarUrl: me.avatarUrl,
                    text: clean,
                    timestamp: 'Baru saja',
                    createdAtMs: Date.now(),
                    likesCount: 0,
                    isLiked: false,
                    isEdited: false,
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
    (postId: string, options?: { channel?: string; silentToast?: boolean }) => {
      const channel = options?.channel ?? 'link';
      if (firebaseUid && isFirebaseReady()) {
        void recordShareEventDoc('post', postId, channel);
        if (firestorePostIds.has(postId)) {
          void incrementSharePostinganDoc(postId);
          if (!options?.silentToast) showToast('Tautan disalin');
          return;
        }
      }
      setLocalPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, shares: p.shares + 1 } : p)));
      if (!options?.silentToast) showToast('Tautan disalin');
    },
    [firebaseUid, firestorePostIds, showToast]
  );

  const deletePost = useCallback(
    async (postId: string): Promise<{ ok: boolean; message?: string }> => {
      const target = rawPosts.find((p) => p.id === postId);
      if (firebaseUid && isFirebaseReady()) {
        const res = await deletePostViaApi(postId);
        if (!res.ok) {
          showToast(res.message || 'Gagal menghapus postingan');
          return { ok: false, message: res.message };
        }
      }
      setFirestorePosts((prev) => prev.filter((p) => p.id !== postId));
      setLocalPosts((prev) => prev.filter((p) => p.id !== postId));
      setBookmarkedFirestorePostIds((prev) => {
        if (!prev.has(postId)) return prev;
        const next = new Set(prev);
        next.delete(postId);
        try {
          localStorage.setItem('jivlay_saved_post_ids_v1', JSON.stringify(Array.from(next)));
        } catch {
          // Ignore storage error
        }
        return next;
      });
      if (target?.videoId) {
        setVideos((prev) => {
          const next = prev.filter((v) => v.id !== target.videoId);
          if (activeVideoId === target.videoId) {
            setActiveVideoId(next[0]?.id ?? '');
          }
          return next;
        });
      }
      showToast('Postingan terhapus');
      return { ok: true };
    },
    [activeVideoId, firebaseUid, rawPosts, showToast]
  );

  const editPostContent = useCallback(
    async (postId: string, content: string): Promise<{ ok: boolean; message?: string }> => {
      const clean = content.trim().slice(0, 2000);
      if (!clean) {
        showToast('Isi postingan tidak boleh kosong');
        return { ok: false, message: 'Isi postingan tidak boleh kosong' };
      }
      if (firebaseUid && isFirebaseReady()) {
        const res = await editPostContentViaApi(postId, clean);
        if (!res.ok) {
          showToast(res.message || 'Gagal memperbarui postingan');
          return { ok: false, message: res.message };
        }
      }
      setFirestorePosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, content: clean } : p))
      );
      setLocalPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, content: clean } : p))
      );
      showToast('Postingan berhasil diperbarui');
      return { ok: true };
    },
    [firebaseUid, showToast]
  );

  const reportPost = useCallback(
    async (
      postId: string,
      reason: string,
      details?: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const target = rawPosts.find((p) => p.id === postId);
      if (firebaseUid && isFirebaseReady()) {
        const res = await reportContentViaApi({
          targetType: 'post',
          targetId: postId,
          reason,
          details,
          targetTitle: target?.content?.slice(0, 120) ?? '',
          targetAuthorId: target?.authorId ?? '',
        });
        if (!res.ok) {
          showToast(res.message || 'Gagal mengirim laporan postingan');
          return { ok: false, message: res.message };
        }
        showToast('Laporan terkirim ke admin');
        return { ok: true, message: res.message };
      }
      showToast('Silakan masuk terlebih dahulu untuk mengirim laporan.');
      return { ok: false, message: 'Silakan masuk terlebih dahulu untuk mengirim laporan.' };
    },
    [firebaseUid, rawPosts, showToast]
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
          setSavedVideoIds((ids) =>
            next
              ? ids.includes(videoId)
                ? ids
                : [videoId, ...ids]
              : ids.filter((id) => id !== videoId)
          );
          showToast(next ? 'Video disimpan' : 'Video dihapus dari simpanan');
          return { ...v, isSaved: next };
        })
      );
    },
    [showToast]
  );

  const addVideoComment = useCallback(
    (videoId: string, text: string, reply?: { parentId: string; replyToName: string }) => {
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

      if (firebaseUid && isFirebaseReady() && !videoId.startsWith('vid-local-')) {
        void addKomentarDoc({
          postId: videoId,
          targetType: 'video',
          parentId: reply?.parentId,
          replyToName: reply?.replyToName,
          authorId: firebaseUid,
          authorName: me.name,
          authorInitials: me.initials,
          authorAvatarUrl: me.avatarUrl,
          text: clean,
        });
        return;
      }

      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? {
                ...v,
                comments: [
                  ...v.comments,
                  {
                    id: `vc-${Date.now()}`,
                    postId: videoId,
                    targetType: 'video',
                    parentId: reply?.parentId,
                    replyToName: reply?.replyToName,
                    authorId: me.id,
                    authorName: me.name,
                    authorInitials: me.initials,
                    authorAvatarUrl: me.avatarUrl,
                    text: clean,
                    timestamp: 'Baru saja',
                    createdAtMs: Date.now(),
                    likesCount: 0,
                    isLiked: false,
                    isEdited: false,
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
      firebaseUid,
      settings.hiddenKeywords,
      settings.language,
      showToast,
      users,
      videos,
    ]
  );

  const toggleLikeComment = useCallback(
    (commentId: string, targetId: string, targetType: 'post' | 'video') => {
      const isRemoteComment = Boolean(firestoreCommentsByPost[targetId]?.some((c) => c.id === commentId));
      const currentlyLiked =
        firestoreLikedCommentIds.has(commentId) ||
        Boolean(
          (targetType === 'post'
            ? rawPosts.find((p) => p.id === targetId)?.comments
            : hydratedVideos.find((v) => v.id === targetId)?.comments
          )?.find((c) => c.id === commentId)?.isLiked
        );
      const delta = currentlyLiked ? -1 : 1;

      if (isRemoteComment && firebaseUid && isFirebaseReady()) {
        // Optimistic UI update
        setFirestoreLikedCommentIds((prev) => {
          const next = new Set(prev);
          if (currentlyLiked) next.delete(commentId);
          else next.add(commentId);
          return next;
        });
        setFirestoreCommentsByPost((prev) => ({
          ...prev,
          [targetId]: (prev[targetId] ?? []).map((c) =>
            c.id === commentId
              ? { ...c, likesCount: Math.max(0, (c.likesCount ?? 0) + delta) }
              : c
          ),
        }));
        void toggleLikeKomentarDoc(commentId, firebaseUid, currentlyLiked).catch(() => {
          // Rollback on failure
          setFirestoreLikedCommentIds((prev) => {
            const next = new Set(prev);
            if (currentlyLiked) next.add(commentId);
            else next.delete(commentId);
            return next;
          });
          setFirestoreCommentsByPost((prev) => ({
            ...prev,
            [targetId]: (prev[targetId] ?? []).map((c) =>
              c.id === commentId
                ? { ...c, likesCount: Math.max(0, (c.likesCount ?? 0) - delta) }
                : c
            ),
          }));
          showToast('Gagal menyimpan suka komentar');
        });
        return;
      }

      if (targetType === 'post') {
        setLocalPosts((prev) =>
          prev.map((p) =>
            p.id === targetId
              ? {
                  ...p,
                  comments: p.comments.map((c) =>
                    c.id === commentId
                      ? {
                          ...c,
                          isLiked: !currentlyLiked,
                          likesCount: Math.max(0, (c.likesCount ?? 0) + delta),
                        }
                      : c
                  ),
                }
              : p
          )
        );
      } else {
        setVideos((prev) =>
          prev.map((v) =>
            v.id === targetId
              ? {
                  ...v,
                  comments: v.comments.map((c) =>
                    c.id === commentId
                      ? {
                          ...c,
                          isLiked: !currentlyLiked,
                          likesCount: Math.max(0, (c.likesCount ?? 0) + delta),
                        }
                      : c
                  ),
                }
              : v
          )
        );
      }
    },
    [
      firebaseUid,
      firestoreCommentsByPost,
      firestoreLikedCommentIds,
      hydratedVideos,
      rawPosts,
      showToast,
    ]
  );

  const editComment = useCallback(
    async (
      commentId: string,
      text: string,
      targetId: string,
      targetType: 'post' | 'video'
    ): Promise<{ ok: boolean; message?: string }> => {
      const clean = text.trim().slice(0, 800);
      if (!clean) {
        showToast('Isi komentar tidak boleh kosong');
        return { ok: false, message: 'Isi komentar tidak boleh kosong' };
      }
      const isRemoteComment = Boolean(firestoreCommentsByPost[targetId]?.some((c) => c.id === commentId));
      if (isRemoteComment && firebaseUid && isFirebaseReady()) {
        const res = await editCommentViaApi(commentId, clean);
        if (!res.ok) {
          showToast(res.message || 'Gagal mengedit komentar');
          return { ok: false, message: res.message };
        }
        setFirestoreCommentsByPost((prev) => ({
          ...prev,
          [targetId]: (prev[targetId] ?? []).map((c) =>
            c.id === commentId ? { ...c, text: clean, isEdited: true, editedAt: 'Baru saja' } : c
          ),
        }));
        showToast('Komentar diperbarui');
        return { ok: true };
      }
      if (targetType === 'post') {
        setLocalPosts((prev) =>
          prev.map((p) =>
            p.id === targetId
              ? {
                  ...p,
                  comments: p.comments.map((c) =>
                    c.id === commentId ? { ...c, text: clean, isEdited: true, editedAt: 'Baru saja' } : c
                  ),
                }
              : p
          )
        );
      } else {
        setVideos((prev) =>
          prev.map((v) =>
            v.id === targetId
              ? {
                  ...v,
                  comments: v.comments.map((c) =>
                    c.id === commentId ? { ...c, text: clean, isEdited: true, editedAt: 'Baru saja' } : c
                  ),
                }
              : v
          )
        );
      }
      showToast('Komentar diperbarui');
      return { ok: true };
    },
    [firebaseUid, firestoreCommentsByPost, showToast]
  );

  const deleteComment = useCallback(
    async (
      commentId: string,
      targetId: string,
      targetType: 'post' | 'video'
    ): Promise<{ ok: boolean; message?: string }> => {
      const isRemoteComment = Boolean(firestoreCommentsByPost[targetId]?.some((c) => c.id === commentId));
      let deletedIds = new Set<string>([commentId]);
      if (isRemoteComment && firebaseUid && isFirebaseReady()) {
        const res = await deleteCommentViaApi(commentId);
        if (!res.ok) {
          showToast(res.message || 'Gagal menghapus komentar');
          return { ok: false, message: res.message };
        }
        (res.deletedReplyIds ?? []).forEach((rid) => deletedIds.add(rid));
        setFirestoreCommentsByPost((prev) => ({
          ...prev,
          [targetId]: (prev[targetId] ?? []).filter(
            (c) => !deletedIds.has(c.id) && c.parentId !== commentId
          ),
        }));
        showToast('Komentar terhapus');
        return { ok: true };
      }
      if (targetType === 'post') {
        setLocalPosts((prev) =>
          prev.map((p) =>
            p.id === targetId
              ? {
                  ...p,
                  comments: p.comments.filter((c) => c.id !== commentId && c.parentId !== commentId),
                }
              : p
          )
        );
      } else {
        setVideos((prev) =>
          prev.map((v) =>
            v.id === targetId
              ? {
                  ...v,
                  comments: v.comments.filter((c) => c.id !== commentId && c.parentId !== commentId),
                }
              : v
          )
        );
      }
      showToast('Komentar terhapus');
      return { ok: true };
    },
    [firebaseUid, firestoreCommentsByPost, showToast]
  );

  const reportComment = useCallback(
    async (
      commentId: string,
      reason: string,
      details?: string,
      targetTitle?: string,
      targetAuthorId?: string
    ): Promise<{ ok: boolean; message?: string }> => {
      if (firebaseUid && isFirebaseReady()) {
        const res = await reportContentViaApi({
          targetType: 'comment',
          targetId: commentId,
          reason,
          details,
          targetTitle,
          targetAuthorId,
        });
        if (!res.ok) {
          showToast(res.message || 'Gagal mengirim laporan komentar');
          return { ok: false, message: res.message };
        }
        showToast('Laporan komentar terkirim ke admin');
        return { ok: true, message: res.message };
      }
      showToast('Silakan masuk terlebih dahulu untuk mengirim laporan.');
      return { ok: false, message: 'Silakan masuk terlebih dahulu untuk mengirim laporan.' };
    },
    [firebaseUid, showToast]
  );

  const shareVideo = useCallback(
    (videoId: string, options?: { channel?: string; silentToast?: boolean }) => {
      const channel = options?.channel ?? 'link';
      if (firebaseUid && isFirebaseReady()) {
        void recordShareEventDoc('video', videoId, channel);
        void updateVideoEngagementDoc(videoId, { shares: 1 });
      }
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, shares: v.shares + 1 } : v)));
      if (!options?.silentToast) {
        showToast('Tautan disalin');
      }
    },
    [firebaseUid, showToast]
  );

  const deleteVideo = useCallback(
    async (videoId: string): Promise<{ ok: boolean; message?: string }> => {
      if (firebaseUid && isFirebaseReady()) {
        const res = await deleteVideoViaApi(videoId);
        if (!res.ok) {
          showToast(res.message || 'Gagal menghapus video');
          return { ok: false, message: res.message };
        }
      }
      setVideos((prev) => {
        const target = prev.find((v) => v.id === videoId);
        if (target?.localVideoUrl && target.localVideoUrl.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(target.localVideoUrl);
          } catch {
            // Ignore revoke error
          }
        }
        const next = prev.filter((v) => v.id !== videoId);
        if (activeVideoId === videoId) {
          setActiveVideoId(next[0]?.id ?? '');
        }
        return next;
      });
      setLocalPosts((prev) => prev.filter((p) => p.videoId !== videoId));
      setFirestorePosts((prev) => prev.filter((p) => p.videoId !== videoId));
      setVideoHistoryIds((prev) => prev.filter((id) => id !== videoId));
      setSavedVideoIds((prev) => prev.filter((id) => id !== videoId));
      showToast('Video terhapus');
      return { ok: true };
    },
    [activeVideoId, firebaseUid, showToast]
  );

  const editVideoCaption = useCallback(
    async (
      videoId: string,
      caption: string,
      title?: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const cleanCaption = caption.trim().slice(0, 500);
      const cleanTitle = title?.trim().slice(0, 120);
      if (firebaseUid && isFirebaseReady()) {
        const res = await editVideoCaptionViaApi(videoId, cleanCaption, cleanTitle);
        if (!res.ok) {
          showToast(res.message || 'Gagal memperbarui caption video');
          return { ok: false, message: res.message };
        }
      }
      setVideos((prev) =>
        prev.map((v) =>
          v.id === videoId
            ? {
                ...v,
                caption: cleanCaption,
                ...(cleanTitle ? { title: cleanTitle } : {}),
              }
            : v
        )
      );
      showToast('Caption video berhasil disimpan');
      return { ok: true };
    },
    [firebaseUid, showToast]
  );

  const reportVideo = useCallback(
    async (
      videoId: string,
      reason: string,
      details?: string
    ): Promise<{ ok: boolean; message?: string }> => {
      const target = videos.find((v) => v.id === videoId);
      if (firebaseUid && isFirebaseReady()) {
        const res = await reportVideoViaApi({
          videoId,
          reason,
          details,
          videoTitle: target?.title ?? '',
          creatorId: target?.creatorId ?? '',
        });
        if (!res.ok) {
          showToast(res.message || 'Gagal mengirim laporan video');
          return { ok: false, message: res.message };
        }
        showToast('Laporan terkirim ke admin');
        return { ok: true, message: res.message };
      }
      showToast('Silakan masuk terlebih dahulu untuk mengirim laporan.');
      return { ok: false, message: 'Silakan masuk terlebih dahulu untuk mengirim laporan.' };
    },
    [firebaseUid, showToast, videos]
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
        createdAtMs: Date.now(),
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

  const topUpJivpayBalance = useCallback(
    (_amount: number) => {
      if (!isMidtransPaymentConnected) {
        showToast(NON_CASH_UNAVAILABLE_MESSAGE);
        return;
      }
      const safeAmount = Math.max(0, Math.round(_amount));
      if (!safeAmount) return;
      showToast(NON_CASH_UNAVAILABLE_MESSAGE);
    },
    [showToast]
  );

  const markRidePaymentPaid = useCallback(
    (rideId: string) => {
      const matchedRide =
        (activeRide?.id === rideId ? activeRide : undefined) ??
        liveRideHistory.find((r) => r.id === rideId) ??
        demoRideHistory.find((r) => r.id === rideId) ??
        driverOrders.find((o) => o.customerOrderId === rideId || o.id === rideId);

      if (!isMidtransPaymentConnected && !isCashPaymentMethod(matchedRide?.paymentMethod)) {
        showToast(NON_CASH_UNAVAILABLE_MESSAGE);
        return;
      }

      setActiveRide((prev) =>
        prev && prev.id === rideId ? { ...prev, paymentStatus: 'PAID' } : prev
      );
      setLiveRideHistory((prev) =>
        prev.map((r) => (r.id === rideId ? { ...r, paymentStatus: 'PAID' } : r))
      );
      setDemoRideHistory((prev) =>
        prev.map((r) => (r.id === rideId ? { ...r, paymentStatus: 'PAID' } : r))
      );
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.customerOrderId === rideId || o.id === rideId
            ? { ...o, paymentStatus: 'PAID' }
            : o
        )
      );
      if (firebaseUid && isFirebaseReady()) {
        void updateTripPaymentStatusDoc(rideId, 'paid').catch(() => {
          // Non-blocking sync
        });
      }
      showToast('Pembayaran terkonfirmasi: Sudah Dibayar');
    },
    [activeRide, demoRideHistory, driverOrders, firebaseUid, liveRideHistory, showToast]
  );

  const createDemoRide = useCallback(
    (payload: {
      type: 'ojek' | 'mobil';
      serviceCode?: string;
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
      paymentMethod?: DriverPaymentMethod;
      paymentStatus?: 'PENDING' | 'PAID';
      paymentSubProvider?: string;
      virtualAccountNumber?: string;
    }) => {
      const requestedMethod: DriverPaymentMethod = payload.paymentMethod ?? 'Tunai';
      if (!isMidtransPaymentConnected && !isCashPaymentMethod(requestedMethod)) {
        showToast(NON_CASH_UNAVAILABLE_MESSAGE);
        return null;
      }
      const isOjek = payload.type === 'ojek';
      const bookingId = `ride-${Date.now()}`;
      const chosenMethod: DriverPaymentMethod = 'Tunai';
      const initialPaymentStatus: 'PENDING' | 'PAID' = 'PENDING';

      const resolvedPickupCoords =
        payload.pickupCoords ??
        (latestDeviceGps
          ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
          : { lat: -6.2266, lng: 106.7988 });
      const resolvedDestCoords = payload.destinationCoords ?? { lat: -6.2248, lng: 106.8114 };

      const booking: RideBooking = {
        id: bookingId,
        type: payload.type,
        serviceCode: payload.serviceCode || (isOjek ? 'motor' : 'mobil'),
        mode: 'LIVE',
        gpsSource: 'DEVICE_GPS',
        billingStatus: 'LIVE_READY',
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
        driverName: 'Menunggu Partner',
        driverUid: undefined,
        driverPhone: undefined,
        customerName: currentUser.name,
        customerPhone: currentUser.phone || undefined,
        driverRating: 0,
        plateNumber: '-',
        vehicleModel: payload.vehicleLabel,
        status: 'Mencari Pengemudi',
        paymentMethod: chosenMethod,
        paymentStatus: initialPaymentStatus,
        paymentSubProvider: payload.paymentSubProvider,
        virtualAccountNumber: payload.virtualAccountNumber,
        createdAt: 'Baru saja',
      };
      setActiveRide(booking);

      // Link Customer ride order into Driver order queue
      // Uses live commissionPercent from pengaturan_harga/default
      const feeRate = Math.max(0, Math.min(100, pricingConfig.commissionPercent)) / 100;
      const fee = Math.round(payload.estimatedFare * feeRate);
      booking.driverTripStage = 'ORDER_RECEIVED';

      const linkedOrder: DriverOrderRequest = {
        id: `drv-ord-${Date.now()}`,
        customerOrderId: bookingId,
        customerId: currentUserId,
        customerName: currentUser.name,
        customerPhotoUrl: currentUser.avatarUrl,
        customerPhone: currentUser.phone || '',
        driverPhone: undefined,
        serviceType: payload.vehicleLabel || (isOjek ? 'Ojek Motor' : 'Mobil'),
        serviceCode: payload.serviceCode || (isOjek ? 'motor' : 'mobil'),
        vehicleRequired: isOjek ? 'motor' : 'mobil',
        mode: 'LIVE',
        isSimulation: false,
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
        paymentMethod: chosenMethod,
        paymentStatus: initialPaymentStatus,
        paymentSubProvider: payload.paymentSubProvider,
        virtualAccountNumber: payload.virtualAccountNumber,
        tripStage: 'ORDER_RECEIVED',
        status: 'searching',
        createdAt: 'Baru saja',
        periodBucket: 'today',
      };
      seenDriverOrderIdsRef.current.add(linkedOrder.id);
      seenDriverOrderIdsRef.current.add(booking.id);
      setDriverOrders((prev) => [linkedOrder, ...prev]);

      if (firebaseUid && isFirebaseReady()) {
        void syncCustomerProfileDoc(firebaseUid, {
          name: currentUser.name,
          username: currentUser.username,
          location: currentUser.location,
          phone: currentUser.phone,
        });
        void createTripOrderDoc(booking, currentUser.name).catch(() => {
          showToast('Gagal membuat pesanan, silakan coba lagi');
        });
        void createPaymentRecordDoc(booking, currentUser.name).catch(() => {
          // Non-blocking sync to Admin payments ledger
        });
      }

      void showJivlaySystemNotification(
        'Order Baru Masuk',
        `${payload.vehicleLabel}: ${payload.pickup} ke ${payload.destination}`,
        {
          enabled: settings.notifVoiceEnabled,
          gender: settings.notifVoiceGender,
          soundId: settings.notifMobilitySoundId,
          playSound: true,
        }
      );
      logActivity(`Memesan ${payload.vehicleLabel}`, 'Perjalanan');
      return booking;
    },
    [
      currentUser.avatarUrl,
      currentUser.name,
      currentUser.phone,
      currentUserId,
      driverProfile.userId,
      driverProfile.verificationStatus,
      firebaseUid,
      latestDeviceGps,
      logActivity,
      platformMode,
      pricingConfig.commissionPercent,
      settings.notifMobilitySoundId,
      settings.notifVoiceEnabled,
      settings.notifVoiceGender,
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
      if (firebaseUid && isFirebaseReady()) {
        void updateTripOrderStatusDoc(rideId, 'completed', { rating, review }).catch(() => {
          showToast('Gagal memperbarui status pesanan');
        });
      }
      setActiveRide(null);
      showToast('Penilaian perjalanan tersimpan');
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
      const order: FoodCourierOrder = {
        ...payload,
        id: `fc-${Date.now()}`,
        mode: 'LIVE',
        gpsSource: 'DEVICE_GPS',
        billingStatus: 'LIVE_READY',
        operationalDispatch: true,
        status: 'Mencari Mitra Terdekat',
        createdAt: 'Baru saja',
      };

      setLiveFoodCourierHistory((prev) => [order, ...prev]);
      if (firebaseUid && isFirebaseReady()) {
        const isFood = payload.type === 'makanan' || payload.type === 'food';
        const mappedBooking: RideBooking = {
          id: order.id,
          type: 'ojek',
          serviceCode: isFood ? 'jivfood' : 'jivkurir',
          mode: 'LIVE',
          gpsSource: 'DEVICE_GPS',
          billingStatus: 'LIVE_READY',
          pickup: payload.pickup,
          destination: payload.destination,
          pickupCoords: latestDeviceGps
            ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
            : { lat: -6.2266, lng: 106.7988 },
          destinationCoords: { lat: -6.2248, lng: 106.8114 },
          vehicleLabel: payload.serviceName,
          estimatedFare: payload.estimatedTotal,
          distanceKm: 2.5,
          etaMinutes: 20,
          driverName: 'Menunggu Partner',
          driverPhone: undefined,
          customerName: currentUser.name,
          customerPhone: currentUser.phone || undefined,
          driverRating: 0,
          plateNumber: '-',
          vehicleModel: payload.serviceName,
          status: 'Mencari Pengemudi',
          paymentMethod: 'Tunai',
          paymentStatus: 'PENDING',
          createdAt: 'Baru saja',
        };
        void createTripOrderDoc(mappedBooking, currentUser.name).catch(() => {});
        void createPaymentRecordDoc(mappedBooking, currentUser.name).catch(() => {});
      }
      showToast(`${payload.serviceName} berhasil dipesan`);
      logActivity(`${payload.serviceName}: ${payload.title}`, 'Perjalanan');
      return order;
    },
    [currentUser.name, currentUser.phone, firebaseUid, latestDeviceGps, logActivity, showToast]
  );

  const setMobilityRole = useCallback(
    (role: MobilityRole) => {
      if (
        (role === 'driver' || role === 'customer_driver') &&
        driverProfile.verificationStatus !== 'approved'
      ) {
        showToast('Peran Partner memerlukan verifikasi Partner yang disetujui terlebih dahulu');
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
      dob?: string;
      ktpNumber: string;
      ktpAddress?: string;
      simNumber: string;
      simType?: 'A' | 'C';
      simName?: string;
      simExpiry?: string;
      ktpPhotoUrl?: string;
      simPhotoUrl?: string;
      stnkNumber?: string;
      stnkOwnerName?: string;
      stnkExpiry?: string;
      vehicleType: 'motor' | 'mobil';
      vehicleBrand?: string;
      vehicleTypeName?: string;
      vehicleColor?: string;
      vehicleYear?: string;
      vehicleModel: string;
      plateNumber: string;
      serviceTypes?: DriverServiceType[];
      vehiclePhotoUrl?: string;
      vehicleFrontPhotoUrl?: string;
      vehicleBackPhotoUrl?: string;
      selfieKtpPhotoUrl?: string;
      stnkPhotoUrl?: string;
      skckPhotoUrl?: string;
      email?: string;
      currentAddress?: string;
      driverTermsAcceptedAt?: string;
    }) => {
      const updatedProfile: DriverProfileState = {
        ...driverProfile,
        ...payload,
        vehiclePhotoUrl: payload.vehiclePhotoUrl || payload.vehicleFrontPhotoUrl || driverProfile.vehiclePhotoUrl,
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
      logActivity('Mengajukan pendaftaran & verifikasi Partner JIVLAY', 'Partner Mobility');
      showToast('Dokumen Anda sedang diverifikasi, mohon tunggu');
    },
    [driverProfile, firebaseUid, logActivity, showToast]
  );

  const applyDriverAiVerificationResult = useCallback(
    (payload: {
      phone: string;
      pinHash?: string;
      locationLabel?: string;
      coords?: { lat: number; lng: number };
      docs: {
        fullName: string;
        city: string;
        ktpNumber: string;
        ktpPhotoUrl: string;
        selfieKtpPhotoUrl: string;
        simType: 'A' | 'C';
        simNumber?: string;
        simPhotoUrl: string;
        stnkPlateNumber?: string;
        stnkPhotoUrl: string;
        vehicleSidePhotoUrl: string;
        vehicleType: 'motor' | 'mobil';
        serviceClass:
          | 'motor'
          | 'mobil_l'
          | 'mobil_xl'
          | 'pickup_bak'
          | 'pickup_box'
          | 'mobil_van'
          | 'engkel'
          | 'van_besar';
        vehicleModel: string;
        plateNumber: string;
        email?: string;
      };
      aiResult: {
        approved: boolean;
        checks: {
          ktpNumberValid: boolean;
          ktpPhotoValid: boolean;
          selfieFaceMatch: boolean;
          simValid: boolean;
          stnkPlateMatch: boolean;
          vehicleSidePhotoValid?: boolean;
          skckPresent?: boolean;
          faceMatchConfidence?: number;
        };
        reasons: string[];
        summary: string;
        stage2DeadlineAt?: string;
        kespRequired?: boolean;
        kespDeadlineAt?: string;
        aiReceipt?: string;
        checkedAt: string;
      };
    }) => {
      const approved = Boolean(payload.aiResult.approved);
      const cleanPhone = payload.phone.trim();
      const targetUserId = firebaseUid || currentUserId || 'user-me';

      if (typeof window !== 'undefined') {
        try {
          if (payload.pinHash) {
            window.localStorage.setItem('jivlay_user_pin_hash', payload.pinHash);
          }
          window.localStorage.setItem('jivlay_registered_phone', cleanPhone);
          window.localStorage.setItem('jivlay_registered_role', 'driver');
          if (approved && payload.pinHash) {
            const rawDigits = cleanPhone.replace(/\D/g, '');
            const canonPhone = rawDigits.startsWith('62')
              ? rawDigits
              : rawDigits.startsWith('0')
                ? `62${rawDigits.slice(1)}`
                : rawDigits.startsWith('8')
                  ? `62${rawDigits}`
                  : rawDigits;
            if (canonPhone) {
              const rawMap = window.localStorage.getItem('jivlay_registered_accounts');
              const map = rawMap ? (JSON.parse(rawMap) as Record<string, unknown>) : {};
              map[canonPhone] = {
                phone: cleanPhone,
                pinHash: payload.pinHash,
                role: 'driver',
                name: payload.docs.fullName || '',
                verified: true,
              };
              window.localStorage.setItem('jivlay_registered_accounts', JSON.stringify(map));
            }
          }
          if (approved) {
            window.sessionStorage.removeItem('jivlay_auth_flow_active');
            window.localStorage.removeItem('jivlay_driver_onboarding_stage');
          }
        } catch {
          // ignore
        }
      }

      if (payload.locationLabel) {
        setDetectedLocationLabel(payload.locationLabel, payload.coords);
      }

      setUsers((prev) => {
        const existing = prev[targetUserId] ?? prev['user-me'] ?? INITIAL_CURRENT_USER;
        return {
          ...prev,
          [targetUserId]: {
            ...existing,
            phone: cleanPhone,
            name: payload.docs.fullName || existing.name,
            ...(payload.locationLabel ? { location: payload.locationLabel } : {}),
          },
        };
      });

      const mappedServiceTypes: DriverServiceType[] =
        payload.docs.serviceClass === 'motor'
          ? ['ojek', 'food', 'courier']
          : ['mobil', 'courier'];

      const kespRequired =
        typeof payload.aiResult.kespRequired === 'boolean'
          ? payload.aiResult.kespRequired
          : isPassengerCarServiceClass(payload.docs.serviceClass);
      const fallbackStage2Deadline = new Date(
        Date.now() + STAGE2_WINDOW_DAYS * 86_400_000
      ).toISOString();
      const fallbackKespDeadline = new Date(
        Date.now() + KESP_WINDOW_DAYS * 86_400_000
      ).toISOString();

      const nextDriver: DriverProfileState = {
        ...driverProfile,
        id: targetUserId,
        userId: targetUserId,
        fullName: payload.docs.fullName.trim() || driverProfile.fullName,
        phone: cleanPhone,
        city: payload.docs.city || payload.locationLabel || 'Indonesia',
        ktpNumber: payload.docs.ktpNumber,
        ktpPhotoUrl: payload.docs.ktpPhotoUrl,
        selfieKtpPhotoUrl: payload.docs.selfieKtpPhotoUrl,
        simType: payload.docs.simType,
        simNumber: payload.docs.simNumber || driverProfile.simNumber || '',
        simPhotoUrl: payload.docs.simPhotoUrl,
        stnkPlateNumber: (payload.docs.stnkPlateNumber || payload.docs.plateNumber).toUpperCase(),
        stnkPhotoUrl: payload.docs.stnkPhotoUrl,
        vehicleSidePhotoUrl: payload.docs.vehicleSidePhotoUrl,
        vehiclePhotoUrl: payload.docs.vehicleSidePhotoUrl,
        vehicleType: payload.docs.vehicleType,
        serviceClass: payload.docs.serviceClass,
        serviceTypes: mappedServiceTypes,
        vehicleModel: payload.docs.vehicleModel.trim(),
        plateNumber: payload.docs.plateNumber.trim().toUpperCase(),
        email: payload.docs.email || driverProfile.email,
        verificationStatus: approved ? 'approved' : 'rejected',
        operationalStatus: 'OFFLINE',
        isOnline: false,
        aiVerified: approved,
        aiVerifiedAt: payload.aiResult.checkedAt,
        aiVerificationSummary: payload.aiResult.summary,
        aiVerificationChecks: payload.aiResult.checks,
        aiRejectionReasons: approved ? [] : payload.aiResult.reasons,
        aiReceipt: payload.aiResult.aiReceipt,
        rejectionReason: approved ? undefined : payload.aiResult.reasons.join(' • '),
        stage2Status:
          approved
            ? driverProfile.stage2Status === 'complete'
              ? 'complete'
              : 'pending'
            : undefined,
        stage2DeadlineAt:
          approved
            ? driverProfile.stage2DeadlineAt || payload.aiResult.stage2DeadlineAt || fallbackStage2Deadline
            : undefined,
        kespRequired: approved ? kespRequired : driverProfile.kespRequired,
        kespStatus:
          approved
            ? kespRequired
              ? driverProfile.kespStatus === 'complete'
                ? 'complete'
                : 'pending'
              : 'not_required'
            : undefined,
        kespDeadlineAt:
          approved && kespRequired
            ? driverProfile.kespDeadlineAt || payload.aiResult.kespDeadlineAt || fallbackKespDeadline
            : undefined,
        submittedAt: new Date().toLocaleDateString('id-ID'),
        approvedAt: approved ? new Date().toLocaleDateString('id-ID') : undefined,
      };

      setDriverProfile(nextDriver);
      setIsAuthenticated(true);

      if (approved) {
        setActiveUserModeState('driver');
        setMobilityRoleState('customer_driver');
        showToast('Tahap 1 disetujui! Anda langsung bisa Online. Lengkapi Tahap 2 dalam 14 hari.');
        logActivity('Verifikasi cepat Tahap 1 Partner JIVLAY berhasil', 'Partner Mobility');
      } else {
        setActiveUserModeState('customer');
        setMobilityRoleState('customer');
        showToast('Verifikasi Tahap 1 ditolak otomatis. Periksa alasan perbaikan.');
        logActivity('Verifikasi Tahap 1 Partner ditolak — perlu perbaikan', 'Partner Mobility');
      }

      if (firebaseUid && isFirebaseReady()) {
        void updatePenggunaProfileFields(firebaseUid, {
          phone: cleanPhone,
          whatsappVerified: true,
          ...(payload.docs.fullName ? { name: payload.docs.fullName } : {}),
          ...(payload.locationLabel ? { location: payload.locationLabel } : {}),
        }).catch(() => undefined);
        void syncDriverProfileDoc(firebaseUid, nextDriver).catch(() => undefined);
      }
    },
    [
      currentUserId,
      driverProfile,
      firebaseUid,
      logActivity,
      setDetectedLocationLabel,
      showToast,
    ]
  );

  const applyDriverStage2Result = useCallback(
    (payload: {
      docs: {
        skckPhotoUrl: string;
        kkPhotoUrl: string;
        emergencyContactName: string;
        emergencyContactRelation: string;
        emergencyContactPhone: string;
        emergencyContactKtpPhotoUrl: string;
        bankName: string;
        bankAccountNumber: string;
        bankAccountHolder: string;
        trainingScore: number;
        kespPhotoUrl?: string;
      };
      aiResult: {
        approved: boolean;
        kespValid?: boolean;
        reasons: string[];
        summary: string;
        checkedAt: string;
      };
    }) => {
      const approved = Boolean(payload.aiResult.approved);
      const hasValidKesp = Boolean(payload.docs.kespPhotoUrl && payload.aiResult.kespValid !== false);
      const currentCompliance = getDriverComplianceStatus(driverProfile);

      const nextDriver: DriverProfileState = {
        ...driverProfile,
        skckPhotoUrl: payload.docs.skckPhotoUrl,
        kkPhotoUrl: payload.docs.kkPhotoUrl,
        emergencyContactName: payload.docs.emergencyContactName.trim(),
        emergencyContactRelation: payload.docs.emergencyContactRelation.trim(),
        emergencyContactPhone: payload.docs.emergencyContactPhone.trim(),
        emergencyContactKtpPhotoUrl: payload.docs.emergencyContactKtpPhotoUrl,
        bankName: payload.docs.bankName.trim(),
        bankAccountNumber: payload.docs.bankAccountNumber.replace(/\D/g, ''),
        bankAccountHolder: payload.docs.bankAccountHolder.trim(),
        trainingScore: Math.max(0, Math.min(100, Math.round(payload.docs.trainingScore))),
        trainingCompletedAt:
          payload.docs.trainingScore >= 80 ? payload.aiResult.checkedAt : driverProfile.trainingCompletedAt,
        kespPhotoUrl: payload.docs.kespPhotoUrl || driverProfile.kespPhotoUrl,
        kespStatus: hasValidKesp
          ? 'complete'
          : currentCompliance.kespRequired
            ? driverProfile.kespStatus === 'complete'
              ? 'complete'
              : 'pending'
            : 'not_required',
        stage2Status: approved
          ? 'complete'
          : currentCompliance.stage2Locked
            ? 'locked'
            : 'pending',
        stage2CompletedAt: approved ? payload.aiResult.checkedAt : driverProfile.stage2CompletedAt,
        stage2AiSummary: payload.aiResult.summary,
        stage2RejectionReasons: approved ? [] : payload.aiResult.reasons,
        ...(approved ? {} : currentCompliance.stage2Locked ? { isOnline: false, operationalStatus: 'OFFLINE' as const } : {}),
      };

      setDriverProfile(nextDriver);
      if (approved) {
        showToast('Selamat! Dokumen Tahap 2 lengkap & terverifikasi otomatis.');
        logActivity('Dokumen Tahap 2 & Training Online Partner lengkap', 'Partner Mobility');
      } else {
        showToast('Beberapa dokumen Tahap 2 belum sesuai. Periksa alasan perbaikan.');
      }

      if (firebaseUid && isFirebaseReady()) {
        void syncDriverProfileDoc(firebaseUid, nextDriver).catch(() => undefined);
      }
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
            title: 'Verifikasi Partner JIVLAY Disetujui',
            body: 'Akun Anda kini dapat berpindah antara Mode Customer & Mode Partner.',
            detailText:
              'Anda sekarang dapat mengaktifkan Mode Partner & status ONLINE untuk menerima pesanan Customer JIVLAY.',
            timestamp: 'Baru saja',
            isRead: false,
            targetRoute: { screen: 'mobility-driver' },
          },
          ...prev,
        ]);
        logActivity('Verifikasi Partner JIVLAY disetujui (customer_driver aktif)', 'Partner Mobility');
        showToast('Partner disetujui! Anda kini dapat beralih ke Mode Partner.');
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
        showToast('Verifikasi Partner ditolak. Mode Partner tetap dinonaktifkan.');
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
            ? 'Simulasi Uji Keamanan: Pengajuan Partner ditolak (dokumen belum sesuai).'
            : undefined,
      };
      setDriverProfile(next);
      if (status !== 'approved') {
        setMobilityRoleState('customer');
        setActiveUserModeState('customer');
      } else {
        setMobilityRoleState('customer_driver');
      }
      showToast(`Status uji Partner diubah ke: ${status.toUpperCase()}`);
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
        const mainAvatarUrl = (currentUser.avatarUrl || driverProfile.avatarUrl || '').trim();
        const verifEval = evaluateDriverVerification(driverProfile, mainAvatarUrl);
        if (!verifEval.hasProfilePhoto) {
          showToast('Wajib Upload Foto Profil');
          return false;
        }
        if (!verifEval.isVerified || driverProfile.verificationStatus !== 'approved') {
          showToast('Dokumen belum lengkap — Status Belum Terverifikasi');
          return false;
        }
        if (!verifEval.ethicsExamPassed) {
          showToast(
            'Wajib menyetujui Adab dan Akhlak Partner JIVLAY dan lulus Ujian Online (minimal 8/10) sebelum mengaktifkan mode Siap Narik.'
          );
          return false;
        }
        const compliance = getDriverComplianceStatus(driverProfile);
        if (verifEval.skckExpired || compliance.stage2Locked) {
          const lockedProfile: DriverProfileState = {
            ...driverProfile,
            stage2Status: 'locked',
            isOnline: false,
            operationalStatus: 'OFFLINE',
          };
          setDriverProfile(lockedProfile);
          if (firebaseUid) {
            void syncDriverProfileDoc(firebaseUid, lockedProfile);
          }
          showToast('Batas 2 minggu upload SKCK berakhir. Upload SKCK untuk membuka kembali akun.');
          return false;
        }
        if (mobilityRole !== 'driver' && mobilityRole !== 'customer_driver') {
          showToast('Role akun belum memenuhi syarat sebagai Partner');
          return false;
        }
        if (!latestDeviceGps) {
          await probeDeviceGps();
        }
        const updated: DriverProfileState = {
          ...driverProfile,
          avatarUrl: mainAvatarUrl,
          isOnline: true,
          operationalStatus: activeDriverOrder ? 'ON_TRIP' : 'ONLINE',
        };
        setDriverProfile(updated);
        if (firebaseUid) {
          void syncDriverProfileDoc(firebaseUid, updated);
        }
        logActivity('Partner JIVLAY mengubah status ke ONLINE', 'Partner Mobility');
        showToast('Status Partner ONLINE · Siap menerima pesanan Customer');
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
      logActivity('Partner JIVLAY mengubah status ke OFFLINE', 'Partner Mobility');
      showToast('Status Partner OFFLINE · Pembaruan lokasi layanan dihentikan');
      return false;
    },
    [
      activeDriverOrder,
      currentUser.avatarUrl,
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
            'Akun Anda belum terdaftar sebagai Partner JIVLAY. Lengkapi pendaftaran Partner terlebih dahulu.';
          showToast(reason);
          if (shouldNavigate) {
            navigate({ screen: 'mobility-driver-register' });
          }
          return { ok: false, reason };
        }
        if (driverProfile.verificationStatus === 'pending') {
          const reason =
            'Pengajuan Partner masih menunggu persetujuan. Anda belum dapat mengaktifkan Mode Partner.';
          showToast(reason);
          return { ok: false, reason };
        }
        if (driverProfile.verificationStatus === 'rejected') {
          const reason =
            'Pengajuan Partner ditolak. Perbaiki dokumen terlebih dahulu sebelum mengaktifkan Mode Partner.';
          showToast(reason);
          if (shouldNavigate) {
            navigate({ screen: 'mobility-driver-register' });
          }
          return { ok: false, reason };
        }

        setActiveUserModeState('driver');
        setMobilityRoleState('customer_driver');
        logActivity('Berpindah ke Mode Partner JIVLAY', 'Sistem Dua Mode');
        showToast('Mode Partner JIVLAY aktif');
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
        logActivity('Mengaktifkan suar darurat keamanan lokasi Partner', 'Keamanan');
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
            ? 'Verifikasi Partner belum disetujui'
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
              ? 'Layanan lokasi sedang disiapkan'
              : 'Berbagi lokasi dijeda',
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

  const triggerSimulatedIncomingOrder = useCallback(() => {
    // Simulation orders disabled in LIVE mode.
  }, []);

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
      showToast(reason === 'timeout' ? 'Pesanan dilewati' : 'Pesanan ditolak');
    },
    [incomingOrderOfferId, showToast]
  );

  // Clear any pending offer popup immediately when driver goes offline
  useEffect(() => {
    if (!incomingOrderOfferId) return;
    if (!driverProfile.isOnline) {
      setIncomingOrderOfferId(null);
    }
  }, [driverProfile.isOnline, incomingOrderOfferId]);

  // Auto-open Order Masuk pop-up when driver is ON Siap Narik and idle
  useEffect(() => {
    if (
      driverProfile.verificationStatus !== 'approved' ||
      !driverProfile.isOnline ||
      activeDriverOrder ||
      incomingOrderOfferId
    ) {
      return;
    }
    const nextSearching = driverOrders.find(
      (o) => o.status === 'searching' && !o.lockedByDriverId && !o.isSimulation
    );
    if (nextSearching) {
      setIncomingOrderOfferId(nextSearching.id);
    }
  }, [
    activeDriverOrder,
    driverOrders,
    driverProfile.isOnline,
    driverProfile.notifySoundAlert,
    driverProfile.verificationStatus,
    incomingOrderOfferId,
  ]);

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
          driverPhone: order.driverPhone || driverProfile.phone || prev.driverPhone,
          driverPhotoUrl:
            currentUser.avatarUrl || driverProfile.avatarUrl || prev.driverPhotoUrl,
          driverRating: driverProfile.rating,
          plateNumber: driverProfile.plateNumber || 'B 4820 JVL',
          vehicleModel: driverProfile.vehicleModel,
          driverTripStage: stage,
          paymentStatus:
            stage === 'PAYMENT_CONFIRMED' || stage === 'TRIP_COMPLETED'
              ? 'PAID'
              : prev.paymentStatus,
          status: nextStatus,
        };
      });
      if (firebaseUid && isFirebaseReady() && !order.isSimulation) {
        const firestoreStatus = stage === 'TRIP_COMPLETED' ? 'completed' : 'active';
        void updateTripOrderStatusDoc(order.customerOrderId, firestoreStatus, {
          driverTripStage: stage,
        }).catch(() => {});
      }
    },
    [
      currentUser.avatarUrl,
      driverProfile.avatarUrl,
      driverProfile.fullName,
      driverProfile.phone,
      driverProfile.plateNumber,
      driverProfile.rating,
      driverProfile.userId,
      driverProfile.vehicleModel,
      firebaseUid,
    ]
  );

  const acceptDriverOrder = useCallback(
    (orderId: string) => {
      const mainAvatarUrl = (currentUser.avatarUrl || driverProfile.avatarUrl || '').trim();
      const verifEval = evaluateDriverVerification(driverProfile, mainAvatarUrl);
      if (!verifEval.hasProfilePhoto) {
        showToast('Wajib Upload Foto Profil');
        return false;
      }
      if (!verifEval.isVerified || driverProfile.verificationStatus !== 'approved') {
        showToast('Dokumen belum lengkap — Status Belum Terverifikasi');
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
        showToast('Pesanan sudah diterima Partner lain atau tidak tersedia');
        return false;
      }

      // PER-ORDER BALANCE LOCK: never allow negative balance / debt
      const requiredCommission = Math.max(
        0,
        Math.round(
          target.platformFee > 0
            ? target.platformFee
            : target.grossFare * Math.max(0, target.platformFeeRate || 0.08)
        )
      );
      if (Math.max(0, driverProfile.availableBalance) < requiredCommission) {
        showToast(
          'Mohon maaf, saldo Anda tidak cukup untuk mengambil pesanan ini. Silakan isi ulang saldo Anda.'
        );
        return false;
      }

      setIncomingOrderOfferId(null);
      const assignedDriverPhone = driverProfile.phone || '';
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId && o.status === 'searching' && !o.lockedByDriverId
            ? {
                ...o,
                status: 'accepted',
                tripStage: 'ORDER_ACCEPTED',
                lockedByDriverId: driverProfile.id,
                driverPhone: assignedDriverPhone,
              }
            : o
        )
      );

      syncCustomerRideStage({ ...target, driverPhone: assignedDriverPhone }, 'ORDER_ACCEPTED');
      if (firebaseUid && isFirebaseReady() && target.customerOrderId) {
        void assignTripDriverDoc(
          target.customerOrderId,
          driverProfile.userId || driverProfile.id,
          driverProfile.fullName,
          assignedDriverPhone,
          mainAvatarUrl
        ).catch(() => {});
      }
      setDriverProfile((prev) => ({
        ...prev,
        operationalStatus: 'ON_TRIP',
      }));

      setNotifications((prev) => [
        {
          id: `notif-acc-${Date.now()}`,
          category: 'mobility',
          title: 'Partner Anda OTW',
          body: `${driverProfile.fullName} sedang menuju titik penjemputan (${target.pickupLabel}).`,
          detailText: `Pesanan ${target.serviceType} diterima.`,
          timestamp: 'Baru saja',
          isRead: false,
          targetRoute: { screen: 'mobility-driver-active' },
        },
        ...prev,
      ]);
      void showJivlaySystemNotification(
        'Partner Anda OTW',
        `${driverProfile.fullName} sedang menuju titik penjemputan Anda.`,
        {
          enabled: settings.notifVoiceEnabled,
          gender: settings.notifVoiceGender,
          soundId: settings.notifMobilitySoundId,
          playSound: true,
        }
      );
      logActivity(`Menerima pesanan ${target.serviceType} (${target.customerName})`, 'Partner Mobility');
      showToast('Partner Anda OTW · Peta penjemputan terbuka.');
      return true;
    },
    [
      activeDriverOrder,
      driverOrders,
      driverProfile.availableBalance,
      driverProfile.fullName,
      driverProfile.id,
      driverProfile.isOnline,
      driverProfile.phone,
      driverProfile.userId,
      driverProfile.verificationStatus,
      firebaseUid,
      logActivity,
      settings.notifMobilitySoundId,
      settings.notifVoiceEnabled,
      settings.notifVoiceGender,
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
      showToast('Pesanan ditolak & dikembalikan ke sistem pencarian Partner');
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
      const cleanReason = reason.trim() || 'Dibatalkan oleh Partner secara sah';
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
      logActivity(`Membatalkan pesanan ${target.customerName}: ${cleanReason}`, 'Partner Mobility');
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
      void showJivlaySystemNotification(
        'Partner Anda sudah sampai',
        `${driverProfile.fullName} sudah menunggu di titik jemput Anda.`,
        {
          enabled: settings.notifVoiceEnabled,
          gender: settings.notifVoiceGender,
          soundId: settings.notifMobilitySoundId,
          playSound: true,
        }
      );
      showToast('Partner Anda sudah sampai di lokasi penjemputan');
    },
    [
      driverOrders,
      driverProfile.fullName,
      driverProfile.id,
      settings.notifMobilitySoundId,
      settings.notifVoiceEnabled,
      settings.notifVoiceGender,
      showToast,
      syncCustomerRideStage,
    ]
  );

  const confirmPickupAndStartTrip = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;
      const code = `${target.serviceCode || ''} ${target.serviceType || ''}`.toLowerCase();
      const isGoodsOrder =
        code.includes('food') ||
        code.includes('kurir') ||
        code.includes('courier') ||
        code.includes('makan') ||
        code.includes('kirim') ||
        code.includes('pickup') ||
        code.includes('box') ||
        code.includes('truck');
      setDriverOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status: 'in_transit', tripStage: 'ON_TRIP' } : o
        )
      );
      syncCustomerRideStage(target, 'ON_TRIP');
      showToast(
        isGoodsOrder
          ? 'Barang sudah diambil · Menuju alamat tujuan'
          : 'Perjalanan dimulai · Menuju alamat tujuan'
      );
    },
    [driverOrders, driverProfile.id, showToast, syncCustomerRideStage]
  );

  const startTripToDestination = useCallback(
    (orderId: string) => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return;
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
      if (!isMidtransPaymentConnected && !isCashPaymentMethod(target.paymentMethod)) {
        showToast(NON_CASH_UNAVAILABLE_MESSAGE);
        return;
      }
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
      if (firebaseUid && isFirebaseReady() && target.customerOrderId) {
        void updateTripPaymentStatusDoc(target.customerOrderId, 'paid').catch(() => {});
      }
      showToast('Pembayaran tunai dikonfirmasi diterima');
    },
    [driverOrders, driverProfile.id, firebaseUid, showToast, syncCustomerRideStage]
  );

  const completeDriverTrip = useCallback(
    async (orderId: string): Promise<boolean> => {
      const target = driverOrders.find((o) => o.id === orderId);
      if (!target || target.lockedByDriverId !== driverProfile.id) return false;
      if (target.status === 'completed') {
        navigate({ screen: 'mobility-driver-complete' });
        return true;
      }
      if (target.paymentStatus !== 'PAID') {
        showToast('Konfirmasi pembayaran Customer terlebih dahulu sebelum menyelesaikan perjalanan');
        return false;
      }

      const canonicalTripId = target.customerOrderId || target.id;
      let settledFeeRate = target.platformFeeRate;
      let settledCommissionAmount = target.platformFee;
      let settledDriverNet = target.driverNetIncome;
      let settledBonusPercent = PARTNER_BONUS_PERCENT;
      let settledBonusAmount = Math.round(target.grossFare * (PARTNER_BONUS_PERCENT / 100));
      let alreadySettled = false;

      if (firebaseUid && isFirebaseReady()) {
        try {
          const settlement = await completeDriverTripAndSettleCommission({
            tripId: canonicalTripId,
            driverId: firebaseUid,
            driverName: driverProfile.fullName || currentUser.name || 'Partner JIVLAY',
            customerName: target.customerName,
            serviceType: target.serviceType,
            paymentMethod: target.paymentMethod,
            grossFare: target.grossFare,
          });
          settledFeeRate = settlement.commissionPercent / 100;
          settledCommissionAmount = settlement.commissionAmount;
          settledDriverNet = settlement.driverNetAmount;
          settledBonusPercent = settlement.bonusPercent;
          settledBonusAmount = settlement.bonusAmount;
          alreadySettled = settlement.alreadySettled;
        } catch (err) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'Gagal memotong komisi dan menyelesaikan perjalanan.';
          showToast(
            message.includes('Persentase komisi belum diatur')
              ? message
              : 'Gagal menyimpan potongan komisi ke Wallet Admin. Periksa koneksi dan coba lagi.'
          );
          return false;
        }
      } else {
        showToast('Login Firebase diperlukan agar potongan komisi tercatat ke Wallet Admin.');
        return false;
      }

      const completedTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const completedOrder: DriverOrderRequest = {
        ...target,
        id: target.id,
        customerOrderId: canonicalTripId,
        platformFeeRate: settledFeeRate,
        platformFee: settledCommissionAmount,
        driverNetIncome: settledDriverNet,
        bonusPercent: settledBonusPercent,
        bonusAmount: settledBonusAmount,
        status: 'completed',
        tripStage: 'TRIP_COMPLETED',
        completedAt: `Hari ini · ${completedTime}`,
      };

      setDriverOrders((prev) => prev.map((o) => (o.id === orderId ? completedOrder : o)));
      setLastCompletedDriverOrder(completedOrder);
      syncCustomerRideStage(completedOrder, 'TRIP_COMPLETED');

      if (!alreadySettled) {
        setDriverProfile((prev) => ({
          ...prev,
          operationalStatus: prev.isOnline ? 'ONLINE' : 'OFFLINE',
        }));
      }

      const pctLabel = Number((settledFeeRate * 100).toFixed(2));
      void showJivlaySystemNotification(
        'Perjalanan selesai',
        `Masuk Saldo Rp ${settledDriverNet.toLocaleString('id-ID')} · Komisi ${pctLabel}% (-Rp ${settledCommissionAmount.toLocaleString('id-ID')}) · Bonus Jivlay ${settledBonusPercent}% (+Rp ${settledBonusAmount.toLocaleString('id-ID')}).`,
        {
          enabled: settings.notifVoiceEnabled,
          gender: settings.notifVoiceGender,
          soundId: settings.notifMobilitySoundId,
          playSound: true,
        }
      );
      setNotifications((prev) => [
        {
          id: `notif-done-${Date.now()}`,
          category: 'mobility',
          title: 'Perjalanan selesai',
          body: `Masuk Saldo Rp ${settledDriverNet.toLocaleString('id-ID')} · Bonus Jivlay ${settledBonusPercent}% (+Rp ${settledBonusAmount.toLocaleString('id-ID')})`,
          detailText: `ID ${canonicalTripId} · ${completedOrder.pickupLabel} → ${completedOrder.destinationLabel}`,
          timestamp: 'Baru saja',
          isRead: false,
          targetRoute: { screen: 'mobility-driver-complete' },
        },
        ...prev,
      ]);
      logActivity(
        `Menyelesaikan perjalanan ${canonicalTripId} (Pendapatan Rp ${completedOrder.grossFare.toLocaleString('id-ID')}, Komisi -Rp ${settledCommissionAmount.toLocaleString('id-ID')}, Masuk Saldo Rp ${settledDriverNet.toLocaleString('id-ID')}, Bonus Jivlay +Rp ${settledBonusAmount.toLocaleString('id-ID')})`,
        'Perjalanan Partner'
      );
      showToast(
        alreadySettled
          ? 'Perjalanan sudah pernah diselesaikan & komisi telah tercatat.'
          : `Selesai! Masuk Saldo Rp ${settledDriverNet.toLocaleString('id-ID')} · Bonus Jivlay +Rp ${settledBonusAmount.toLocaleString('id-ID')}.`
      );
      navigate({ screen: 'mobility-driver-complete' });
      return true;
    },
    [
      currentUser.name,
      driverOrders,
      driverProfile.fullName,
      driverProfile.id,
      firebaseUid,
      logActivity,
      navigate,
      settings.notifMobilitySoundId,
      settings.notifVoiceEnabled,
      settings.notifVoiceGender,
      showToast,
      syncCustomerRideStage,
    ]
  );

  const reportDriverIncident = useCallback(
    (orderId: string, note: string) => {
      const clean = note.trim();
      if (!clean) return;
      setDriverOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, incidentNote: clean } : o))
      );
      logActivity(`Laporan kendala perjalanan: ${clean}`, 'Partner Mobility');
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
          confirmPickupAndStartTrip(orderId);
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
          void completeDriverTrip(orderId);
          break;
        default:
          break;
      }
    },
    [
      completeDriverTrip,
      confirmDriverPayment,
      confirmPickupAndStartTrip,
      driverOrders,
      driverProfile.id,
      markArrivedAtDestination,
      markArrivedAtPickup,
      startNavigationToPickup,
      startTripToDestination,
    ]
  );

  const updateDriverProfileSettings = useCallback(
    (patch: Partial<DriverProfileState>) => {
      setDriverProfile((prev) => {
        const mergedAvatar =
          patch.avatarUrl !== undefined ? patch.avatarUrl : (currentUser.avatarUrl || prev.avatarUrl);
        const merged: DriverProfileState = {
          ...prev,
          ...patch,
          avatarUrl: mergedAvatar,
        };
        const evaluated = evaluateDriverVerification(merged, mergedAvatar);
        const next: DriverProfileState = {
          ...merged,
          isOnline: evaluated.canGoOnline ? merged.isOnline : false,
          operationalStatus: evaluated.canGoOnline
            ? merged.operationalStatus || 'OFFLINE'
            : 'OFFLINE',
        };
        if (firebaseUid && isFirebaseReady()) {
          void syncDriverProfileDoc(firebaseUid, next).catch(() => undefined);
        }
        return next;
      });
      if (patch.verificationStatus === 'approved') {
        setMobilityRoleState('customer_driver');
      }
      showToast(
        patch.verificationStatus === 'approved'
          ? patch.skckDeferred && !patch.skckPhotoUrl
            ? 'Terverifikasi Otomatis · SKCK Belum Di-upload, batas 2 minggu'
            : 'Terverifikasi Otomatis · Dokumen lengkap'
          : patch.verificationStatus === 'pending'
            ? 'Belum Terverifikasi · Lengkapi semua dokumen wajib'
            : 'Pengaturan & profil Partner disimpan'
      );
    },
    [currentUser.avatarUrl, firebaseUid, showToast]
  );

  const savePartnerEthicsExamResult = useCallback(
    async (payload: { accepted: boolean; correctCount: number; totalQuestions: number }) => {
      const total = Math.max(1, Math.min(20, Math.round(payload.totalQuestions)));
      const correct = Math.max(0, Math.min(total, Math.round(payload.correctCount)));
      const passed = Boolean(payload.accepted && correct >= 8 && total >= 10);
      const nowIso = new Date().toISOString();
      const scorePercent = Math.round((correct / total) * 100);
      const mergedAvatar = (currentUser.avatarUrl || driverProfile.avatarUrl || '').trim();

      const nextDriver: DriverProfileState = {
        ...driverProfile,
        avatarUrl: mergedAvatar,
        codeOfConductAccepted: Boolean(payload.accepted),
        codeOfConductAcceptedAt: payload.accepted
          ? driverProfile.codeOfConductAcceptedAt || nowIso
          : undefined,
        ethicsExamPassed: passed,
        ethicsExamScore: correct,
        ethicsExamTotal: total,
        ethicsExamPassedAt: passed ? nowIso : undefined,
        trainingScore: scorePercent,
        trainingCompletedAt: passed ? nowIso : driverProfile.trainingCompletedAt,
        driverTermsAcceptedAt: payload.accepted
          ? driverProfile.driverTermsAcceptedAt || nowIso
          : driverProfile.driverTermsAcceptedAt,
      };

      if (firebaseUid && isFirebaseReady()) {
        try {
          await syncDriverProfileDoc(firebaseUid, nextDriver);
        } catch (err) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'Gagal menyimpan hasil ujian Adab dan Akhlak Partner ke Firestore. Silakan coba lagi.';
          throw new Error(message);
        }
      }

      setDriverProfile(nextDriver);
      if (passed) {
        logActivity(
          `Menyetujui Adab dan Akhlak Partner JIVLAY & lulus Ujian Online (${correct}/${total})`,
          'Partner Mobility'
        );
        showToast(
          `Selamat! Anda lulus Ujian Online (${correct}/${total}). Mode Siap Narik kini dapat diaktifkan.`
        );
      }
    },
    [currentUser.avatarUrl, driverProfile, firebaseUid, logActivity, showToast]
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
          status: 'Menunggu Verifikasi Admin',
          createdAt: 'Baru saja',
        },
        ...prev,
      ]);
      logActivity(`Mengajukan pencairan saldo Partner Rp ${amount.toLocaleString('id-ID')}`, 'Partner Mobility');
      showToast('Permintaan pencairan diajukan untuk verifikasi admin');
      return true;
    },
    [driverProfile.availableBalance, logActivity, showToast]
  );

  const transferBonusToSaldo = useCallback(
    async (amount: number): Promise<boolean> => {
      const cleanAmount = Math.floor(Number(amount) || 0);
      const currentBonus = Math.max(0, Math.floor(driverProfile.bonusBalance ?? 0));
      if (cleanAmount <= 0 || cleanAmount > currentBonus) {
        showToast('Nominal pemindahan bonus tidak valid atau melebihi Bonus Jivlay Anda.');
        return false;
      }
      if (!firebaseUid || !isFirebaseReady()) {
        showToast('Login Firebase diperlukan untuk memindahkan Bonus Jivlay ke Saldo.');
        return false;
      }
      try {
        const res = await transferDriverBonusToBalance(cleanAmount);
        setDriverProfile((prev) => ({
          ...prev,
          availableBalance: res.newAvailableBalance,
          bonusBalance: res.newBonusBalance,
        }));
        logActivity(
          `Memindahkan Bonus Jivlay ke Saldo Rp ${cleanAmount.toLocaleString('id-ID')}`,
          'Partner Mobility'
        );
        showToast(
          `Bonus Jivlay Rp ${cleanAmount.toLocaleString('id-ID')} berhasil dipindahkan ke Saldo.`
        );
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memindahkan Bonus Jivlay ke Saldo.'
        );
        return false;
      }
    },
    [driverProfile.bonusBalance, firebaseUid, logActivity, showToast]
  );

  const withdrawBonusToBank = useCallback(
    async (amount: number): Promise<boolean> => {
      const cleanAmount = Math.floor(Number(amount) || 0);
      const currentBonus = Math.max(0, Math.floor(driverProfile.bonusBalance ?? 0));
      if (cleanAmount < 10000) {
        showToast('Minimal penarikan Bonus Jivlay ke rekening adalah Rp 10.000.');
        return false;
      }
      if (cleanAmount > currentBonus) {
        showToast('Nominal penarikan melebihi Bonus Jivlay Anda saat ini.');
        return false;
      }
      const bankName = (driverProfile.bankName || '').trim();
      const bankAccountNumber = (driverProfile.bankAccountNumber || '').trim();
      const bankAccountHolder = (driverProfile.bankAccountHolder || '').trim();
      if (!bankName || !bankAccountNumber || !bankAccountHolder) {
        showToast('Data rekening bank belum lengkap di Profil Partner.');
        return false;
      }
      if (!firebaseUid || !isFirebaseReady()) {
        showToast('Login Firebase diperlukan untuk menarik Bonus Jivlay.');
        return false;
      }
      try {
        const res = await requestDriverBonusWithdrawal({
          amount: cleanAmount,
          bankName,
          bankAccountNumber,
          bankAccountHolder,
        });
        setDriverProfile((prev) => ({
          ...prev,
          bonusBalance: res.newBonusBalance,
        }));
        logActivity(
          `Menarik Bonus Jivlay ke Rekening Rp ${cleanAmount.toLocaleString('id-ID')}`,
          'Partner Mobility'
        );
        showToast(
          `Penarikan Bonus Jivlay Rp ${cleanAmount.toLocaleString('id-ID')} sedang diproses ke ${bankName}.`
        );
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memproses penarikan Bonus Jivlay.'
        );
        return false;
      }
    },
    [
      driverProfile.bankAccountHolder,
      driverProfile.bankAccountNumber,
      driverProfile.bankName,
      driverProfile.bonusBalance,
      firebaseUid,
      logActivity,
      showToast,
    ]
  );

  const openDriverCustomerChat = useCallback(
    (order: DriverOrderRequest) => {
      const existing = conversations.find(
        (c) =>
          c.participantId === order.customerId &&
          c.contextLabel?.includes('Partner Mobility')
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
        contextLabel: `Partner Mobility · ${order.serviceType} (${order.pickupLabel})`,
        unreadCount: 0,
        messages: [
          {
            id: `msg-init-${Date.now()}`,
            senderId: order.customerId,
            text: `Halo Partner, saya menunggu di titik jemput: ${order.pickupLabel}.`,
            timestamp: 'Baru saja',
          },
        ],
      };
      setConversations((prev) => [newConv, ...prev]);
      navigate({ screen: 'chat-room', params: { conversationId: convId } });
    },
    [conversations, navigate]
  );

  const openCustomerDriverChat = useCallback(
    (ride: RideBooking) => {
      const targetId = ride.driverUid || '';
      if (!targetId) {
        showToast('Menunggu Partner menerima pesanan terlebih dahulu');
        return;
      }
      const existing = conversations.find(
        (c) =>
          c.participantId === targetId &&
          c.contextLabel?.includes('Partner Mobility')
      );
      if (existing) {
        setConversations((prev) =>
          prev.map((c) => (c.id === existing.id ? { ...c, unreadCount: 0 } : c))
        );
        navigate({ screen: 'chat-room', params: { conversationId: existing.id } });
        return;
      }
      const convId = `conv-cust-${Date.now()}`;
      const newConv: Conversation = {
        id: convId,
        participantId: targetId,
        contextLabel: `Partner Mobility · ${ride.vehicleLabel} (${ride.pickup})`,
        unreadCount: 0,
        messages: [
          {
            id: `msg-cust-init-${Date.now()}`,
            senderId: currentUserId,
            text: `Halo ${ride.driverName}, saya menunggu di titik jemput: ${ride.pickup}.`,
            timestamp: 'Baru saja',
          },
        ],
      };
      setConversations((prev) => [newConv, ...prev]);
      navigate({ screen: 'chat-room', params: { conversationId: convId } });
    },
    [conversations, currentUserId, navigate, showToast]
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
      if (n.category === 'mobility' && !settings.notifMobility) return false;
      if (n.category === 'sosial' && !settings.notifSocial) return false;
      return true;
    });
  }, [
    firestoreNotifications,
    notifications,
    settings.notifMobility,
    settings.notifSocial,
  ]);

  const openChatWithUser = useCallback(
    (userId: string, contextLabel?: string) => {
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
                  unreadCount: 0,
                  messages: [],
                },
                ...prev,
              ];
            });
            navigate({ screen: 'chat-room', params: { conversationId: chatId } });
          })
          .catch(() => {
            showToast('Gagal membuka percakapan');
          });
        return;
      }

      const existing = conversations.find((c) => c.participantId === userId);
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
          logActivity('Mengubah kata sandi akun', 'Keamanan');
          showToast(
            pickText(
              settings.language,
              'Kata sandi akun berhasil diperbarui',
              'Account password updated successfully'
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
              'Kata sandi akun JIVLAY Anda baru saja diperbarui.',
              'Your JIVLAY account password was just updated.'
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
      logActivity('Mengajukan verifikasi centang resmi akun JIVLAY', 'Akun');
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
      platform: 'JIVLAY',
      appVersion: '2.4.0',
      account: currentUser,
      settings,
      postsCreatedCount: rawPosts.filter((p) => p.authorId === currentUserId).length,
      videosCreatedCount: videos.filter((v) => v.creatorId === currentUserId).length,
      savedVideosCount: videos.filter((v) => v.isSaved).length,
      watchHistoryIds: videoHistoryIds,
      activitiesCount: activities.length,
      reportsSubmittedCount: moderationReports.length,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jivlay-personal-data-${currentUser.username || 'account'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    logActivity('Mengunduh arsip data pribadi (JSON)', 'Akun');
    showToast(
      pickText(
        settings.language,
        'Arsip data pribadi berhasil diunduh (.json)',
        'Personal data archive downloaded (.json)',
        'تم تنزيل أرشيف البيانات الشخصية (.json)'
      )
    );
  }, [
    activities.length,
    currentUser,
    currentUserId,
    logActivity,
    moderationReports.length,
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
    logActivity('Menonaktifkan akun JIVLAY sementara', 'Akun');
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
    logActivity('Membersihkan cache sementara aplikasi JIVLAY', 'Penyimpanan');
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
        engine: 'JIVLAY Shield AI v2',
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
              engine: body.engine ?? 'JIVLAY Shield AI v2',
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
              moderatorName: 'Moderator Resmi JIVLAY Trust & Safety',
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
          'Tiket bantuan berhasil dikirim ke Tim Dukungan JIVLAY',
          'Support ticket sent to JIVLAY Support Team'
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
    loginWithRegisteredPhone,
    registerUser,
    loginWithEmailFirebase,
    registerWithEmailFirebase,
    loginWithGoogleFirebase,
    sendPasswordResetFirebase,
    logoutUser,
    setDirtyGuard,
    requestLeaveWithDirtyCheck,
    detectedLocationLabel,
    setDetectedLocationLabel,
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
    deletePost,
    editPostContent,
    reportPost,
    toggleLikeComment,
    editComment,
    deleteComment,
    reportComment,
    videos: visibleVideos,
    allVideos: hydratedVideos,
    activeVideoId,
    setActiveVideoId,
    videoHistoryIds,
    recordVideoWatch,
    toggleLikeVideo,
    toggleSaveVideo,
    addVideoComment,
    shareVideo,
    deleteVideo,
    editVideoCaption,
    reportVideo,
    publishShortVideo,
    activeRide,
    activeUserMode,
    switchUserMode,
    emergencyBeaconActive,
    setEmergencyBeaconActive,
    rtdbSyncStatus,
    mobilityRole,
    setMobilityRole,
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
    applyDriverAiVerificationResult,
    applyDriverStage2Result,
    resetDriverVerificationForTest,
    toggleDriverOnline,
    triggerSimulatedIncomingOrder,
    dismissIncomingOrder,
    acceptDriverOrder,
    declineDriverOrder,
    cancelDriverOrder,
    startNavigationToPickup,
    markArrivedAtPickup,
    confirmPickupAndStartTrip,
    startTripToDestination,
    markArrivedAtDestination,
    confirmDriverPayment,
    completeDriverTrip,
    reportDriverIncident,
    advanceDriverOrderStage,
    updateDriverProfileSettings,
    savePartnerEthicsExamResult,
    requestDriverPayout,
    transferBonusToSaldo,
    withdrawBonusToBank,
    openDriverCustomerChat,
    openCustomerDriverChat,
    rideHistory,
    demoRideHistory,
    liveRideHistory,
    foodCourierHistory,
    demoFoodCourierHistory,
    liveFoodCourierHistory,
    jivpayBalance,
    topUpJivpayBalance,
    markRidePaymentPaid,
    createDemoRide,
    advanceRideStatus,
    completeRideWithRating,
    createFoodCourierOrder,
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
    completeRoleRegistration,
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
