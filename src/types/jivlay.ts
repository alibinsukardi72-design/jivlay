import { GpsSource, LogisticsServiceId, PlatformMode } from '../state/operationalMode';

export type MainTab = 'home' | 'customer' | 'video' | 'rider' | 'profile';

export type AppScreenId =
  | 'splash'
  | 'onboarding'
  | 'auth'
  | 'home'
  | 'leaderboard'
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
  | 'settings-star-policy'
  | 'settings-developer-info'
  | 'groups'
  | 'group-detail'
  | 'group-admin-review';

export type NotificationSoundId = 'jivlay' | 'notif_1' | 'notif_2' | 'notif_3';

export type AppLanguage = 'id' | 'en' | 'ar';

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
  points?: number;
  dailyPoints?: number;
  weeklyPoints?: number;
  createdAtMs?: number;
  isFollowed?: boolean;
  joinedLabel: string;
}

export interface PostComment {
  id: string;
  postId?: string;
  targetType?: 'post' | 'video';
  parentId?: string;
  replyToName?: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  text: string;
  timestamp: string;
  createdAtMs?: number;
  likesCount?: number;
  isLiked?: boolean;
  isEdited?: boolean;
  editedAt?: string;
}

export type FeedItemType = 'text' | 'photo' | 'video' | 'activity';

export interface SocialPost {
  id: string;
  type: FeedItemType;
  authorId: string;
  authorAvatarUrl?: string;
  timestamp: string;
  createdAtMs?: number;
  content: string;
  imageUrl?: string;
  videoId?: string;
  textBg?: string;
  textFont?: string;
  textColor?: string;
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
  textOverlays?: KabarkuTextOverlay[];
  likes: number;
  isLiked: boolean;
  isSaved: boolean;
  shares: number;
  views: number;
  comments: PostComment[];
  createdAt: string;
  createdAtMs?: number;
}

export type KabarkuType = 'text' | 'photo' | 'video';

export interface KabarkuComment {
  id: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  parentId?: string;
  replyToName?: string;
  text: string;
  isEdited?: boolean;
  createdAtMs: number;
}

export interface KabarkuViewer {
  viewerId: string;
  viewerName: string;
  viewerInitials: string;
  viewerAvatarUrl?: string;
  viewedAtMs: number;
  hasLiked?: boolean;
  comments?: string[];
}

export type KabarkuTextColor = 'white' | 'black' | 'yellow' | 'red' | 'green';

export type KabarkuTextBg =
  | 'none'
  | 'black'
  | 'white'
  | 'blue'
  | 'red'
  | 'green'
  | 'purple'
  | 'pink'
  | 'yellow';

export interface KabarkuTextOverlay {
  id: string;
  text: string;
  color: KabarkuTextColor;
  bg?: KabarkuTextBg;
  scale?: number;
  xPct: number;
  yPct: number;
}

export interface KabarkuItem {
  id: string;
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorAvatarUrl?: string;
  type: KabarkuType;
  text: string;
  mediaUrl?: string;
  mediaPending?: boolean;
  mediaMimeType?: string;
  mediaChunkCount?: number;
  mediaSizeBytes?: number;
  textBg?: string;
  textOverlays?: KabarkuTextOverlay[];
  likesCount: number;
  commentsCount: number;
  viewsCount: number;
  createdAtMs: number;
  expiresAtMs: number;
  isLiked?: boolean;
  isViewed?: boolean;
  comments?: KabarkuComment[];
  viewers?: KabarkuViewer[];
}

export type GroupCategory =
  | 'Pengajian'
  | 'Info Wilayah'
  | 'Komunitas'
  | 'Ojek dan Transportasi'
  | 'UMKM dan Jualan'
  | 'Pendidikan'
  | 'Kesehatan'
  | 'Olahraga'
  | 'Hobi'
  | 'Sosial dan Kemanusiaan';

export type GroupPrivacy = 'public' | 'private';

export type GroupStatus = 'active' | 'review' | 'blocked';

export type GroupRole = 'admin' | 'moderator' | 'member';

export interface GroupDoc {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  category: GroupCategory;
  privacy: GroupPrivacy;
  status: GroupStatus;
  reportCount: number;
  createdBy: string;
  createdAtMs: number;
  memberCount: number;
}

export interface GroupMember {
  uid: string;
  role: GroupRole;
  joinedAtMs: number;
}

export interface GroupJoinRequest {
  uid: string;
  requestedAtMs: number;
}

export interface GroupPost {
  id: string;
  authorId: string;
  text: string;
  imageUrl: string;
  createdAtMs: number;
  likeCount: number;
  isLiked?: boolean;
}

export type DirectMobilityType = 'ojek' | 'mobil' | LogisticsServiceId | 'makanan' | 'kurir' | 'pengiriman';

export interface RideBooking {
  id: string;
  type: 'ojek' | 'mobil';
  serviceCode?: string;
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
  driverPhone?: string;
  driverPhotoUrl?: string;
  customerName?: string;
  customerPhone?: string;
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
  driverTripStage?: DriverTripStage;
  paymentMethod?: DriverPaymentMethod;
  paymentStatus?: 'PENDING' | 'PAID';
  paymentSubProvider?: string;
  virtualAccountNumber?: string;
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
  messages: ChatMessage[];
  unreadCount: number;
}

export type NotificationCategory = 'sosial' | 'mobility';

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

  // Partner (Mobility) Notifications — all default ON
  notifPartnerOrderIncoming: boolean;
  notifPartnerOrderIncomingSound: boolean;
  notifPartnerOrderIncomingVibrate: boolean;
  notifPartnerOrderIncomingSilentOverride: boolean;
  notifPartnerOrderIncomingSoundStyle: 'suara_jivlay';
  notifMobilitySoundId: NotificationSoundId;
  notifSocialSoundId: NotificationSoundId;
  notifPartnerOrderCancelled: boolean;
  notifPartnerPassengerChat: boolean;
  notifPartnerPassengerCall: boolean;
  notifPartnerPaymentToBalance: boolean;
  notifPartnerBonusReceived: boolean;
  notifPartnerLowBalance: boolean;
  notifPartnerTopUpSuccess: boolean;
  notifPartnerWithdrawalSuccess: boolean;
  notifPartnerAccountDocs: boolean;
  notifPartnerPromoHotZone: boolean;

  // Super Admin & Moderator Notifications — all default ON
  notifAdminNewPartner: boolean;
  notifAdminIncomingReport: boolean;
  notifAdminLargeWithdrawal: boolean;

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
  notifJivlayAnnouncements: boolean;
  notifSecurityAlerts: boolean;
  notifSocial: boolean;
  notifMobility: boolean;
  notifVoiceEnabled: boolean;
  notifVoiceGender: 'male' | 'female';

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
  targetType: 'post' | 'video' | 'user' | 'comment' | 'general';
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
  | 'QRIS'
  | 'Transfer Bank'
  | 'E-Wallet'
  | 'Saldo JIVPay'
  | 'QRIS / JIVLAY Pay'
  | 'Saldo JIVLAY';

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
  dob?: string;
  ktpAddress?: string;
  simType?: 'A' | 'C';
  simName?: string;
  simExpiry?: string;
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
  stnkPlateNumber?: string;
  serviceClass?:
    | 'motor'
    | 'mobil_l'
    | 'mobil_xl'
    | 'pickup_bak'
    | 'pickup_box'
    | 'mobil_van'
    | 'engkel'
    | 'van_besar';
  serviceTypes?: DriverServiceType[];
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  vehiclePhotoUrl?: string;
  vehicleSidePhotoUrl?: string;
  vehicleFrontPhotoUrl?: string;
  vehicleBackPhotoUrl?: string;
  selfieKtpPhotoUrl?: string;
  stnkPhotoUrl?: string;
  skckPhotoUrl?: string;
  skckDeferred?: boolean;
  skckDeadlineAt?: string;
  kkPhotoUrl?: string;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  emergencyContactKtpPhotoUrl?: string;
  trainingScore?: number;
  trainingCompletedAt?: string;
  stage2Status?: 'pending' | 'complete' | 'locked';
  stage2DeadlineAt?: string;
  stage2CompletedAt?: string;
  stage2AiSummary?: string;
  stage2RejectionReasons?: string[];
  kespRequired?: boolean;
  kespStatus?: 'not_required' | 'pending' | 'complete';
  kespDeadlineAt?: string;
  kespPhotoUrl?: string;
  email?: string;
  currentAddress?: string;
  driverTermsAcceptedAt?: string;
  codeOfConductAccepted?: boolean;
  codeOfConductAcceptedAt?: string;
  ethicsExamPassed?: boolean;
  ethicsExamScore?: number;
  ethicsExamTotal?: number;
  ethicsExamPassedAt?: string;
  verificationStatus: DriverVerificationStatus;
  operationalStatus?: DriverOperationalStatus;
  rejectionReason?: string;
  aiVerified?: boolean;
  aiVerifiedAt?: string;
  aiVerificationSummary?: string;
  aiRejectionReasons?: string[];
  aiVerificationChecks?: {
    ktpNumberValid: boolean;
    ktpPhotoValid: boolean;
    selfieFaceMatch: boolean;
    simValid: boolean;
    stnkPlateMatch: boolean;
    vehicleSidePhotoValid?: boolean;
    skckPresent?: boolean;
    faceMatchConfidence?: number;
  };
  aiReceipt?: string;
  submittedAt?: string;
  approvedAt?: string;
  isOnline: boolean;
  emergencyBeaconActive?: boolean;
  rtdbLastPublishedAt?: string;
  rating: number;
  reviewCount: number;
  totalTrips: number;
  availableBalance: number;
  bonusBalance?: number;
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
  driverPhone?: string;
  serviceType: string;
  serviceCode?: string;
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
  bonusPercent?: number;
  bonusAmount?: number;
  paymentMethod: DriverPaymentMethod;
  paymentStatus: 'PENDING' | 'PAID';
  paymentSubProvider?: string;
  virtualAccountNumber?: string;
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
  status: 'Menunggu Verifikasi Admin' | 'Belum Terhubung Payment Gateway' | 'Tercatat Lokal';
  createdAt: string;
}

export interface DriverWithdrawalRecord {
  id: string;
  driverId: string;
  driverName?: string;
  driverPhotoUrl?: string;
  amount: number;
  bankName: string;
  bankCode?: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  status: 'processing' | 'completed' | 'failed' | 'pending' | 'approved' | 'paid' | 'rejected';
  failureReason?: string;
  rejectionReason?: string;
  irisReferenceNo?: string;
  irisStatus?: string;
  provider?: string;
  createdAtMs: number;
  createdAtLabel: string;
}

export interface DriverReviewItem {
  id: string;
  customerName: string;
  rating: number;
  comment: string;
  dateLabel: string;
}

