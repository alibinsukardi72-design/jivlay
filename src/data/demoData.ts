import {
  ActivityItem,
  AppNotification,
  AppSettingsState,
  Conversation,
  FoodCourierOrder,
  ModerationReport,
  RideBooking,
  ShortVideo,
  SocialPost,
  SupportTicket,
  UserProfile,
} from '../types/jivlay';

export const INITIAL_CURRENT_USER: UserProfile = {
  id: 'user-me',
  name: 'Raka Pratama',
  username: 'rakapratama',
  bio: 'Kreator visual & penjelajah rute. Berbagi momen harian dan catatan perjalanan di JIVLAY.',
  location: 'Jakarta Selatan',
  email: 'raka.pratama@jivlay.app',
  phone: '081298765432',
  dateOfBirth: '1997-08-14',
  isVerifiedAccount: false,
  isDeactivated: false,
  initials: 'RP',
  accentGradient: 'from-blue-500 via-violet-500 to-pink-500',
  followersCount: 1284,
  followingCount: 342,
  postsCount: 18,
  joinedLabel: 'Anggota sejak 2026',
};

export const INITIAL_USERS: Record<string, UserProfile> = {
  'user-me': INITIAL_CURRENT_USER,
  'user-nadia': {
    id: 'user-nadia',
    name: 'Nadia Kusuma',
    username: 'nadiakusuma',
    bio: 'Desainer visual & fotografer urban. Berbagi inspirasi warna kota dan momen keseharian.',
    location: 'Bandung',
    initials: 'NK',
    accentGradient: 'from-violet-500 to-fuchsia-500',
    followersCount: 4820,
    followingCount: 290,
    postsCount: 64,
    isFollowed: true,
    joinedLabel: 'Anggota sejak 2025',
  },
  'user-dimas': {
    id: 'user-dimas',
    name: 'Dimas Wijaya',
    username: 'dimaswijaya',
    bio: 'Video pendek 60 detik seputar arsitektur kota dan sudut menarik Nusantara.',
    location: 'Jakarta Pusat',
    initials: 'DW',
    accentGradient: 'from-sky-500 to-indigo-500',
    followersCount: 9310,
    followingCount: 184,
    postsCount: 112,
    isFollowed: false,
    joinedLabel: 'Anggota sejak 2025',
  },
  'user-sinta': {
    id: 'user-sinta',
    name: 'Sinta Maharani',
    username: 'sintamaharani',
    bio: 'Pecinta perjalanan dan dokumentasi alam. Berbagi cerita rute harian dan destinasi menarik.',
    location: 'Surabaya',
    initials: 'SM',
    accentGradient: 'from-pink-500 to-violet-500',
    followersCount: 6450,
    followingCount: 410,
    postsCount: 89,
    isFollowed: true,
    joinedLabel: 'Anggota sejak 2026',
  },
  'user-bagus': {
    id: 'user-bagus',
    name: 'Bagus Santoso',
    username: 'bagussantoso',
    bio: 'Penggemar audio & komunitas kreatif area Jabodetabek.',
    location: 'Tangerang Selatan',
    initials: 'BS',
    accentGradient: 'from-blue-500 to-cyan-500',
    followersCount: 2150,
    followingCount: 512,
    postsCount: 41,
    isFollowed: false,
    joinedLabel: 'Anggota sejak 2026',
  },
};

export const INITIAL_VIDEOS: ShortVideo[] = [
  {
    id: 'vid-1',
    creatorId: 'user-dimas',
    title: 'Senja Biru di Sudirman',
    caption: 'Menangkap transisi lampu kota Jakarta saat senja dari dek lantai 42. Durasi tepat 45 detik.',
    audioTitle: 'Suara Asli · Aurora City Ambient',
    durationSec: 45,
    visualScene: 'city',
    privacy: 'Publik',
    likes: 1420,
    isLiked: false,
    isSaved: false,
    shares: 84,
    views: 18400,
    createdAt: '2 jam lalu',
    comments: [
      {
        id: 'vc-1',
        authorId: 'user-nadia',
        authorName: 'Nadia Kusuma',
        authorInitials: 'NK',
        text: 'Warna langit birunya bersih sekali, pakai lensa berapa mm ini?',
        timestamp: '1 jam lalu',
      },
      {
        id: 'vc-2',
        authorId: 'user-sinta',
        authorName: 'Sinta Maharani',
        authorInitials: 'SM',
        text: 'Sudut pengambilan gambarnya rapi banget.',
        timestamp: '42 menit lalu',
      },
    ],
  },
  {
    id: 'vid-2',
    creatorId: 'user-sinta',
    title: 'Panorama Jalur Pegunungan',
    caption: 'Catatan singkat suasana pagi di kawasan pegunungan dengan udara sejuk.',
    audioTitle: 'Morning Horizon · Instrumental',
    durationSec: 58,
    visualScene: 'alpine',
    privacy: 'Publik',
    likes: 3890,
    isLiked: true,
    isSaved: true,
    shares: 312,
    views: 42900,
    createdAt: '5 jam lalu',
    comments: [
      {
        id: 'vc-3',
        authorId: 'user-bagus',
        authorName: 'Bagus Santoso',
        authorInitials: 'BS',
        text: 'Suasananya tenang sekali, cocok buat inspirasi video berikutnya.',
        timestamp: '3 jam lalu',
      },
    ],
  },
  {
    id: 'vid-4',
    creatorId: 'user-sinta',
    title: 'Langit Malam Aurora',
    caption: 'Eksperimen gradasi warna malam dan cahaya ambient dalam video 52 detik.',
    audioTitle: 'Northern Lights · Synth Pad',
    durationSec: 52,
    visualScene: 'aurora',
    privacy: 'Publik',
    likes: 2740,
    isLiked: false,
    isSaved: true,
    shares: 195,
    views: 29100,
    createdAt: '2 hari lalu',
    comments: [],
  },
];

export const INITIAL_POSTS: SocialPost[] = [
  {
    id: 'post-1',
    type: 'text',
    authorId: 'user-sinta',
    timestamp: '25 menit lalu',
    content:
      'Pemandangan senja sore ini begitu tenang. Bagi yang sedang di perjalanan pulang, tetap utamakan keselamatan dan istirahat cukup.',
    likes: 128,
    isLiked: false,
    isBookmarked: false,
    shares: 14,
    comments: [
      {
        id: 'pc-1',
        authorId: 'user-nadia',
        authorName: 'Nadia Kusuma',
        authorInitials: 'NK',
        text: 'Setuju banget, hati-hati di jalan semuanya!',
        timestamp: '12 menit lalu',
      },
    ],
  },
  {
    id: 'post-2',
    type: 'video',
    authorId: 'user-dimas',
    timestamp: '1 jam lalu',
    content:
      'Mengabadikan transisi biru senja Jakarta dalam video vertikal 45 detik. Ketuk untuk menonton dalam layar penuh di JIVLAY Video.',
    videoId: 'vid-1',
    likes: 245,
    isLiked: true,
    isBookmarked: false,
    shares: 29,
    comments: [],
  },
  {
    id: 'post-6',
    type: 'text',
    authorId: 'user-dimas',
    timestamp: 'Kemarin',
    content:
      'Tips merekam video pendek maksimal 60 detik: siapkan kalimat pembuka 3 detik pertama yang jelas dan gunakan pencahayaan alami di dekat jendela.',
    likes: 112,
    isLiked: false,
    isBookmarked: false,
    shares: 22,
    comments: [],
  },
];

export const INITIAL_RIDE_HISTORY: RideBooking[] = [
  {
    id: 'ride-hist-1',
    type: 'ojek',
    mode: 'DEMO',
    gpsSource: 'VIRTUAL_ROUTE',
    billingStatus: 'NO_CHARGE_SIMULATION',
    pickup: 'Stasiun MRT Blok M',
    destination: 'Kantor Kawasan SCBD Lot 10',
    vehicleLabel: 'JIVLAY Ojek Motor',
    estimatedFare: 18000,
    distanceKm: 4.2,
    etaMinutes: 11,
    driverName: 'Hendra Gunawan',
    driverRating: 4.9,
    plateNumber: 'B 4821 JVL',
    vehicleModel: 'Yamaha NMAX Hitam',
    status: 'Selesai (Demo)',
    userRating: 5,
    userReview: 'Perjalanan aman dan pengemudi ramah.',
    createdAt: 'Kemarin, 08:40',
  },
];

export const INITIAL_FOOD_COURIER_HISTORY: FoodCourierOrder[] = [
  {
    id: 'fc-hist-1',
    type: 'food',
    serviceName: 'JIVLAY Food',
    mode: 'DEMO',
    gpsSource: 'VIRTUAL_ROUTE',
    billingStatus: 'NO_CHARGE_SIMULATION',
    operationalDispatch: false,
    title: 'Kopi Susu Gula Aren & Croissant Mentega',
    summary: '2 item · Pesan Makanan',
    pickup: 'Kedai Ruang Senja, Kemang',
    destination: 'Jl. Wijaya II No. 14, Jakarta Selatan',
    estimatedTotal: 78000,
    status: 'Terkirim (Demo)',
    createdAt: '2 hari lalu',
  },
];

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-2',
    participantId: 'user-sinta',
    contextLabel: 'Percakapan Pribadi',
    unreadCount: 1,
    messages: [
      {
        id: 'm-4',
        senderId: 'user-sinta',
        text: 'Aku baru unggah video pendek baru di JIVLAY Video, cek ya!',
        timestamp: 'Kemarin',
      },
    ],
  },
  {
    id: 'conv-3',
    participantId: 'user-nadia',
    contextLabel: 'Percakapan Pribadi',
    unreadCount: 0,
    messages: [
      {
        id: 'm-5',
        senderId: 'user-nadia',
        text: 'Terima kasih sudah berkomentar di video terbaruku.',
        timestamp: '2 hari lalu',
      },
    ],
  },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    category: 'sosial',
    title: 'Nadia Kusuma menyukai postingan Anda',
    body: 'Menyukai catatan perjalanan Anda di Beranda.',
    detailText:
      'Nadia Kusuma berinteraksi dengan postingan Anda 15 menit yang lalu. Anda dapat melihat profilnya atau membalas melalui kotak komentar.',
    timestamp: '15 menit lalu',
    isRead: false,
    targetRoute: { screen: 'profile-other', params: { userId: 'user-nadia' } },
  },
  {
    id: 'notif-3',
    category: 'mobility',
    title: 'Riwayat perjalanan Ojek Motor selesai',
    body: 'Perjalanan Stasiun MRT Blok M ke SCBD Lot 10 telah tercatat.',
    detailText:
      'Ringkasan perjalanan Anda sebesar Rp 18.000 telah tersimpan di Riwayat Mobility.',
    timestamp: 'Kemarin',
    isRead: true,
    targetRoute: { screen: 'mobility-history' },
  },
];

export const INITIAL_ACTIVITIES: ActivityItem[] = [
  {
    id: 'act-1',
    label: 'Menyimpan video "Panorama Jalur Pegunungan"',
    category: 'Social Video',
    timestamp: 'Hari ini, 10:15',
  },
];

export const INITIAL_SETTINGS: AppSettingsState = {
  // Privacy
  privateAccount: false,
  whoCanViewVideos: 'everyone',
  whoCanViewProfile: 'everyone',
  whoCanMessage: 'everyone',
  whoCanComment: 'everyone',
  whoCanDuetRemix: 'everyone',
  whoCanMentionTag: 'everyone',
  hiddenVideoUserIds: [],
  showActivityStatus: true,
  hideActiveStatus: false,
  followersListVisibility: 'everyone',
  followingListVisibility: 'everyone',
  allowVideoDownloads: 'everyone',
  saveWatchHistory: true,
  allowTagging: true,
  blockedUserIds: [],
  restrictedUserIds: [],

  // Security
  twoFactorUiEnabled: false,
  twoFactorMethod: 'whatsapp_fonnte',
  newLoginAlerts: true,
  recoveryEmail: 'raka.pratama@jivlay.app',
  recoveryPhone: '081298765432',

  // Notifications
  notifNewFollower: true,
  notifLikes: true,
  notifComments: true,
  notifCommentReplies: true,
  notifMessages: true,
  notifStarGifts: true,
  notifLive: true,
  notifMentions: true,
  notifFriendActivity: true,
  notifJivloAnnouncements: true,
  notifSecurityAlerts: true,
  notifSocial: true,
  notifMobility: true,

  // Language & Region
  language: 'id',
  autoDetectLanguage: false,
  country: 'ID',
  region: 'Asia/Jakarta',
  dateFormat: 'DD/MM/YYYY',
  timeFormat: '24h',

  // Content & Video Preferences
  autoplayVideo: true,
  videoQuality: 'Otomatis',
  showVideoCaptions: true,
  contentFilterMode: 'standard',
  preferredTopics: ['tech', 'travel', 'culinary', 'music'],
  hiddenKeywords: [],
  notInterestedIds: [],

  // Storage & Data Usage
  dataSaverEnabled: false,
  cellularDataUsage: 'optimal',
  wifiOnlyDownload: true,
  saveOfflineThumbnails: true,
};

export const INITIAL_MODERATION_REPORTS: ModerationReport[] = [
  {
    id: 'rep-init-101',
    reporterId: 'user-me',
    targetType: 'comment',
    targetTitle: 'Komentar promosi tautan mencurigakan pada postingan publik',
    category: 'fraud',
    description: 'Akun mencoba mengarahkan pengguna ke tautan undian berhadiah di luar JIVLAY dengan permintaan kode OTP.',
    status: 'under_moderator_review',
    createdAt: '2 hari lalu',
    aiAssessment: {
      riskLevel: 'high',
      confidencePct: 91,
      matchedGuidelineNumbers: [8, 12, 23],
      summary: 'Terdeteksi indikasi phishing / penipuan sosial dan permintaan kredensial sensitif (Pasal 8, 12, 23).',
      engine: 'JIVLAY Shield AI v2',
      checkedAt: '2 hari lalu',
    },
  },
];

export const INITIAL_SUPPORT_TICKETS: SupportTicket[] = [
  {
    id: 'tkt-init-1',
    subject: 'Verifikasi nomor WhatsApp pemulihan akun',
    category: 'Akun & Keamanan',
    message: 'Memastikan OTP pemulihan terhubung dengan nomor aktif utama.',
    status: 'Selesai',
    createdAt: '5 hari lalu',
  },
];

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}
