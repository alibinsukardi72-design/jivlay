import { GpsSource, LogisticsServiceId, PlatformMode } from '../state/operationalMode';

export type MainTab = 'home' | 'customer' | 'video' | 'rider' | 'profile';

export type AppScreenId =
  | 'splash'
  | 'onboarding'
  | 'auth'
  | 'home'
  | 'search'
  | 'create-post'
  | 'notifications'
  | 'notification-detail'
  | 'messages'
  | 'chat-room'
  | 'video'
  | 'video-upload'
  | 'video-saved'
  | 'video-history'
  | 'creator-videos'
  | 'market-detail'
  | 'market-create'
  | 'market-edit'
  | 'market-my-listings'
  | 'market-favorites'
  | 'market-orders'
  | 'mobility'
  | 'mobility-customer'
  | 'mobility-driver'
  | 'mobility-driver-register'
  | 'mobility-driver-orders'
  | 'mobility-driver-active'
  | 'mobility-driver-complete'
  | 'mobility-driver-earnings'
  | 'mobility-driver-profile'
  | 'mobility-ride'
  | 'mobility-ride-active'
  | 'mobility-pickup-sim'
  | 'mobility-food'
  | 'mobility-courier'
  | 'mobility-history'
  | 'mobility-tickets'
  | 'mobility-ticket-results'
  | 'mobility-ticket-detail'
  | 'mobility-ticket-passenger'
  | 'mobility-ticket-confirm'
  | 'mobility-ticket-history'
  | 'profile'
  | 'profile-edit'
  | 'profile-other'
  | 'profile-activity'
  | 'settings'
  | 'settings-operational-mode'
  | 'settings-account'
  | 'settings-security'
  | 'settings-privacy'
  | 'settings-password'
  | 'settings-notifications'
  | 'settings-video'
  | 'settings-content'
  | 'settings-downloads'
  | 'settings-storage'
  | 'settings-language'
  | 'settings-about'
  | 'settings-help'
  | 'settings-report'
  | 'settings-moderation'
  | 'settings-guidelines'
  | 'settings-legal'
  | 'settings-terms'
  | 'settings-privacy-policy'
  | 'settings-cookies'
  | 'settings-copyright'
  | 'settings-content-policy'
  | 'settings-live-policy'
  | 'settings-market-policy'
  | 'settings-star-policy'
  | 'settings-developer-info';

export type AppLanguage = 'id' | 'en';

export type PrivacyAudience = 'everyone' | 'followers' | 'friends' | 'none';

export interface AppRoute {
  screen: AppScreenId;
  params?: Record<string, string | number | boolean | undefined>;
}

export interface UserProfile {
  id: string;
  name: string;
  username: string;
  bio: string;
  location: string;
  provinsi_id?: number | null;
  provinsi_nama?: string;
  kota_id?: number | null;
  kota_nama?: string;
  kecamatan_id?: number | null;
  kecamatan_nama?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  isVerifiedAccount?: boolean;
  isDeactivated?: boolean;
  avatarUrl?: string;
  initials: string;
  accentGradient: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isFollowed?: boolean;
  joinedLabel: string;
}

export interface PostComment {
  id: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  text: string;
  timestamp: string;
}

export type FeedItemType = 'text' | 'photo' | 'video' | 'activity' | 'market' | 'travel';

export interface SocialPost {
  id: string;
  type: FeedItemType;
  authorId: string;
  timestamp: string;
  content: string;
  imageUrl?: string;
  videoId?: string;
  marketProductId?: string;
  travelHighlight?: {
    title: string;
    routeLabel: string;
    priceLabel: string;
    transportType: TicketTransportType;
    origin: string;
    destination: string;
  };
  likes: number;
  isLiked: boolean;
  isBookmarked: boolean;
  shares: number;
  comments: PostComment[];
}

export interface ShortVideo {
  id: string;
  creatorId: string;
  title: string;
  caption: string;
  audioTitle: string;
  durationSec: number; // Always <= 60
  thumbnailUrl?: string;
  localVideoUrl?: string;
  visualScene: 'city' | 'alpine' | 'studio' | 'aurora' | 'custom';
  privacy: 'Publik' | 'Pengikut' | 'Pribadi';
  likes: number;
  isLiked: boolean;
  isSaved: boolean;
  shares: number;
  views: number;
  comments: PostComment[];
  createdAt: string;
}

export type MarketCondition = 'Baru' | 'Bekas Seperti Baru' | 'Bekas Layak';

export interface MarketProduct {
  id: string;
  sellerId: string;
  title: string;
  category: string;
  price: number;
  condition: MarketCondition;
  location: string;
  province?: string;
  approxLat?: number;
  approxLng?: number;
  approxAreaLabel?: string;
  distanceKm: number;
  description: string;
  images: string[];
  createdAt: string;
  isRecommended?: boolean;
  isFavorite: boolean;
}

export interface MarketOrder {
  id: string;
  productId: string;
  productTitle: string;
  productImage?: string;
  price: number;
  sellerName: string;
  status: 'Menunggu Konfirmasi Demo' | 'Diproses (Simulasi)' | 'Selesai (Demo)';
  createdAt: string;
  shippingAddress: string;
}

export type DirectMobilityType = 'ojek' | 'mobil' | LogisticsServiceId | 'makanan' | 'kurir' | 'pengiriman';

export interface RideBooking {
  id: string;
  type: 'ojek' | 'mobil';
  mode: PlatformMode;
  gpsSource: GpsSource;
  billingStatus: 'NO_CHARGE_SIMULATION' | 'LIVE_READY';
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
  driverName: string;
  driverUid?: string;
  driverRating: number;
  plateNumber: string;
  vehicleModel: string;
  pickupCoords?: { lat: number; lng: number };
  destinationCoords?: { lat: number; lng: number };
  status:
    | 'Mencari Pengemudi (Demo)'
    | 'Menuju Jemput (Demo)'
    | 'Dalam Perjalanan (Demo)'
    | 'Selesai (Demo)'
    | 'Mencari Pengemudi'
    | 'Menuju Jemput'
    | 'Dalam Perjalanan'
    | 'Selesai';
  userRating?: number;
  userReview?: string;
  tripPin?: string;
  driverTripStage?: DriverTripStage;
  createdAt: string;
}

export interface FoodCourierOrder {
  id: string;
  type: LogisticsServiceId | 'makanan' | 'kurir' | 'pengiriman';
  serviceName: string;
  mode: PlatformMode;
  gpsSource: GpsSource;
  billingStatus: 'NO_CHARGE_SIMULATION' | 'LIVE_READY';
  operationalDispatch: boolean;
  gpsCoordinatesLabel?: string;
  title: string;
  summary: string;
  pickup: string;
  destination: string;
  estimatedTotal: number;
  status:
    | 'Menunggu Simulasi'
    | 'Diproses (Demo)'
    | 'Terkirim (Demo)'
    | 'Mencari Mitra Terdekat'
    | 'Dalam Pengantaran'
    | 'Selesai';
  createdAt: string;
}

export type TicketTransportType =
  | 'bus'
  | 'travel'
  | 'kereta'
  | 'pesawat-domestik'
  | 'pesawat-internasional';

export interface TicketSchedule {
  id: string;
  transportType: TicketTransportType;
  operator: string;
  code: string;
  origin: string;
  destination: string;
  departTime: string;
  arriveTime: string;
  durationLabel: string;
  cabinClass: string;
  pricePerPerson: number;
  seatsLeftDemo: number;
  isInternational: boolean;
  facilities: string[];
}

export interface TicketSearchQuery {
  transportType: TicketTransportType;
  origin: string;
  destination: string;
  departDate: string;
  returnDate?: string;
  isRoundTrip: boolean;
  passengers: number;
}

export interface TicketBookingRecord {
  id: string;
  bookingCode: string;
  schedule: TicketSchedule;
  query: TicketSearchQuery;
  passengerName: string;
  passengerIdNumber: string;
  passengerEmail: string;
  passengerPhone: string;
  totalPrice: number;
  status: 'Tiket Demo Terbit';
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  imageUrl?: string;
  timestamp: string;
}

export interface Conversation {
  id: string;
  participantId: string;
  contextLabel?: string;
  productId?: string;
  messages: ChatMessage[];
  unreadCount: number;
}

export type NotificationCategory = 'sosial' | 'market' | 'mobility' | 'tiket';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  detailText: string;
  timestamp: string;
  isRead: boolean;
  targetRoute?: AppRoute;
}

export interface ActivityItem {
  id: string;
  label: string;
  category: string;
  timestamp: string;
}

export interface AppSettingsState {
  // Privacy
  privateAccount: boolean;
  whoCanViewVideos: PrivacyAudience;
  whoCanViewProfile: PrivacyAudience;
  whoCanMessage: PrivacyAudience;
  whoCanComment: PrivacyAudience;
  whoCanDuetRemix: PrivacyAudience;
  whoCanMentionTag: PrivacyAudience;
  hiddenVideoUserIds: string[];
  showActivityStatus: boolean;
  hideActiveStatus: boolean;
  followersListVisibility: PrivacyAudience;
  followingListVisibility: PrivacyAudience;
  allowVideoDownloads: PrivacyAudience;
  saveWatchHistory: boolean;
  allowTagging: boolean;
  blockedUserIds: string[];
  restrictedUserIds: string[];

  // Security
  twoFactorUiEnabled: boolean;
  twoFactorMethod: 'authenticator' | 'whatsapp_fonnte' | 'email';
  newLoginAlerts: boolean;
  recoveryEmail: string;
  recoveryPhone: string;

  // Notifications (11 dedicated categories + legacy compatibility)
  notifNewFollower: boolean;
  notifLikes: boolean;
  notifComments: boolean;
  notifCommentReplies: boolean;
  notifMessages: boolean;
  notifStarGifts: boolean;
  notifLive: boolean;
  notifMentions: boolean;
  notifFriendActivity: boolean;
  notifJivloAnnouncements: boolean;
  notifSecurityAlerts: boolean;
  notifSocial: boolean;
  notifMarket: boolean;
  notifMobility: boolean;
  notifTicket: boolean;

  // Language & Region
  language: AppLanguage;
  autoDetectLanguage: boolean;
  country: string;
  region: string;
  dateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
  timeFormat: '24h' | '12h';

  // Content & Video Preferences
  autoplayVideo: boolean;
  videoQuality: 'Otomatis' | 'Hemat Data' | 'Tinggi (HD)';
  showVideoCaptions: boolean;
  contentFilterMode: 'standard' | 'strict' | 'off';
  preferredTopics: string[];
  hiddenKeywords: string[];
  notInterestedIds: string[];

  // Storage & Data Usage
  dataSaverEnabled: boolean;
  cellularDataUsage: 'optimal' | 'data_saver' | 'wifi_only';
  wifiOnlyDownload: boolean;
  saveOfflineThumbnails: boolean;
}

export interface DeviceSession {
  id: string;
  deviceName: string;
  platform: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
}

export interface LoginHistoryEntry {
  id: string;
  deviceName: string;
  ipLabel: string;
  location: string;
  method: string;
  status: 'Berhasil' | 'Dibatalkan';
  timestamp: string;
}

export interface AccountVerificationRequest {
  status: 'unverified' | 'pending' | 'verified';
  fullName?: string;
  category?: string;
  documentHint?: string;
  submittedAt?: string;
}

export type ModerationReportCategory =
  | 'dangerous_content'
  | 'harassment'
  | 'fraud'
  | 'privacy_violation'
  | 'prohibited_sexual_content'
  | 'violence'
  | 'copyright_infringement'
  | 'other_violation';

export type ModerationReportStatus =
  | 'pending_ai'
  | 'under_moderator_review'
  | 'action_taken'
  | 'dismissed'
  | 'appeal_submitted'
  | 'appeal_approved'
  | 'appeal_rejected';

export interface ModerationReport {
  id: string;
  reporterId: string;
  targetType: 'post' | 'video' | 'user' | 'product' | 'comment' | 'general';
  targetId?: string;
  targetTitle: string;
  category: ModerationReportCategory;
  description: string;
  status: ModerationReportStatus;
  createdAt: string;
  aiAssessment: {
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    confidencePct: number;
    matchedGuidelineNumbers: number[];
    summary: string;
    engine: string;
    checkedAt: string;
  };
  moderatorReview?: {
    moderatorName: string;
    decision: string;
    actionApplied: string;
    reviewedAt: string;
  };
  appeal?: {
    reason: string;
    submittedAt: string;
    resolutionNote?: string;
  };
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: 'Diterima' | 'Ditinjau' | 'Selesai';
  createdAt: string;
}

export type ActiveUserMode = 'customer' | 'driver';

export type DriverOperationalStatus = 'OFFLINE' | 'ONLINE' | 'ON_TRIP';

export type DriverServiceType = 'ojek' | 'mobil' | 'courier' | 'food';

export type MobilityRole = 'customer' | 'driver' | 'customer_driver';

export type DriverVerificationStatus = 'unregistered' | 'pending' | 'approved' | 'rejected';

export type DriverTripStage =
  | 'DRIVER_ONLINE'
  | 'ORDER_RECEIVED'
  | 'ORDER_ACCEPTED'
  | 'GOING_TO_PICKUP'
  | 'ARRIVED_AT_PICKUP'
  | 'PASSENGER_PICKED_UP'
  | 'ON_TRIP'
  | 'ARRIVED_AT_DESTINATION'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_CONFIRMED'
  | 'TRIP_COMPLETED';

export type DriverOrderStatus =
  | 'searching'
  | 'accepted'
  | 'arrived_pickup'
  | 'picked_up'
  | 'in_transit'
  | 'arrived_destination'
  | 'payment_pending'
  | 'payment_confirmed'
  | 'completed'
  | 'declined'
  | 'cancelled';

export type DriverPaymentMethod =
  | 'Tunai'
  | 'QRIS / JIVLAY Pay'
  | 'Saldo JIVLAY'
  | 'QRIS / JIVLO Pay'
  | 'Saldo JIVLO';

export interface DriverProfileState {
  id: string;
  userId: string;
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
  verificationStatus: DriverVerificationStatus;
  operationalStatus?: DriverOperationalStatus;
  rejectionReason?: string;
  submittedAt?: string;
  approvedAt?: string;
  isOnline: boolean;
  emergencyBeaconActive?: boolean;
  rtdbLastPublishedAt?: string;
  rating: number;
  reviewCount: number;
  totalTrips: number;
  availableBalance: number;
  simulationBalance: number;
  notifyIncomingOrder: boolean;
  notifySoundAlert: boolean;
  notifyStatusUpdate: boolean;
}

export interface DriverOrderRequest {
  id: string;
  customerOrderId?: string;
  customerId: string;
  customerName: string;
  customerPhotoUrl?: string;
  customerPhone: string;
  serviceType: 'Ojek Motor' | 'Mobil' | 'JIVLAY Food' | 'JIVLAY Courier';
  vehicleRequired: 'motor' | 'mobil';
  mode: PlatformMode;
  isSimulation: boolean;
  pickupLabel: string;
  pickupCoords: { lat: number; lng: number };
  destinationLabel: string;
  destinationCoords: { lat: number; lng: number };
  distanceToCustomerKm: number;
  driverEtaToCustomerMin: number;
  distanceKm: number;
  etaMinutes: number;
  durationMinutes: number;
  grossFare: number;
  normalFare?: number;
  surgePercent?: number;
  surgeLabel?: string;
  surgeBonus?: number;
  platformFeeRate: number;
  platformFee: number;
  driverNetIncome: number;
  paymentMethod: DriverPaymentMethod;
  paymentStatus: 'PENDING' | 'PAID';
  tripPin: string;
  pinVerified: boolean;
  tripStage: DriverTripStage;
  status: DriverOrderStatus;
  lockedByDriverId?: string;
  createdAt: string;
  completedAt?: string;
  periodBucket: 'today' | 'week' | 'month';
  customerRating?: number;
  customerReview?: string;
  incidentNote?: string;
}

export interface DriverPayoutRecord {
  id: string;
  amount: number;
  bankLabel: string;
  status: 'Belum Terhubung Payment Gateway' | 'Tercatat Lokal';
  createdAt: string;
}

export interface DriverReviewItem {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  dateLabel: string;
}

