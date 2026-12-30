export type AdminRole =
  | 'super_admin'
  | 'security_admin'
  | 'operational_admin'
  | 'finance_admin'
  | 'moderator';

export type AdminModuleId =
  | 'overview'
  | 'gplay_monitoring'
  | 'user_management'
  | 'security_center'
  | 'live_mobility'
  | 'platform_wallet'
  | 'user_driver_wallets'
  | 'transactions_payments'
  | 'financial_management'
  | 'video_finance'
  | 'promo_management'
  | 'video_moderation'
  | 'driver_management'
  | 'customer_management'
  | 'order_dispatch'
  | 'emergency_incidents'
  | 'admin_management'
  | 'analytics_reports'
  | 'system_settings';

export interface GenericFirestoreDoc {
  id: string;
  [key: string]: unknown;
}

export interface AdminUserRecord extends GenericFirestoreDoc {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole | 'revoked';
  previousRole?: AdminRole;
  status: 'active' | 'suspended' | 'blocked';
  canReadPlatformWallet?: boolean;
  totpEnabled?: boolean;
  lastDevice?: string;
  lastLoginAt?: unknown;
  blockedReason?: string;
  blockedAt?: unknown;
  blockedBy?: string;
  blockedByEmail?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PromoDoc extends GenericFirestoreDoc {
  code: string;
  title: string;
  description?: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrder?: number;
  maxDiscount?: number;
  budget: number;
  budgetUsed: number;
  quota: number;
  quotaUsed: number;
  active: boolean;
  expiresAt?: string;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogDoc extends GenericFirestoreDoc {
  action: string;
  actorUid?: string;
  actorEmail?: string;
  actorRole?: string;
  targetCollection?: string;
  targetId?: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  reason?: string;
  createdAt?: unknown;
}

export interface WithdrawalWhitelistDoc extends GenericFirestoreDoc {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  active: boolean;
  otpVerified?: boolean;
  otpApprovalId?: string;
  otpVerifiedAt?: unknown;
  addedBy?: string;
  addedByEmail?: string;
  updatedBy?: string;
  updatedByEmail?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminSessionRecord extends GenericFirestoreDoc {
  sessionId: string;
  uid: string;
  role: AdminRole;
  deviceLabel: string;
  status: 'active' | 'revoked';
  createdAt?: unknown;
  lastActiveAt?: unknown;
}

export interface CollectionFetchResult<T> {
  items: T[];
  collectionExists: boolean;
  isEmpty: boolean;
  error?: string;
}

export interface UserAccountDoc extends GenericFirestoreDoc {
  uid?: string;
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  location?: string;
  accountStatus?: 'active' | 'restricted' | 'suspended' | 'banned';
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
  totalTrips?: number;
  createdAt?: unknown;
}

export interface DriverDoc extends GenericFirestoreDoc {
  uid?: string;
  fullName?: string;
  city?: string;
  vehicleType?:
    | 'motor'
    | 'mobil'
    | 'mobil_l'
    | 'mobil_xl'
    | 'pickup'
    | 'pickup_bak'
    | 'pickup_box'
    | 'box'
    | 'mobil_van'
    | 'engkel'
    | 'van_besar'
    | 'truck'
    | string;
  vehicleModel?: string;
  vehicleColor?: string;
  plateNumber?: string;
  verificationStatus?: 'unregistered' | 'pending' | 'approved' | 'rejected';
  operationalStatus?: 'OFFLINE' | 'ONLINE' | 'ON_TRIP';
  isOnline?: boolean;
  rating?: number;
  totalTrips?: number;
  accountStatus?: 'active' | 'restricted' | 'suspended' | 'banned';
  warningCount?: number;
  lastWarningReason?: string;
  moderationReason?: string;
  lat?: number;
  lng?: number;
}

export interface VehicleFleetDoc extends GenericFirestoreDoc {
  driverId?: string;
  driverName?: string;
  vehicleType?: string;
  vehicleModel?: string;
  vehicleColor?: string;
  plateNumber?: string;
  status?: string;
  operationalStatus?: string;
  capacityLabel?: string;
  sourceCollection?: string;
  updatedAt?: unknown;
}

export interface DriverVerificationDoc extends GenericFirestoreDoc {
  driverId?: string;
  fullName?: string;
  ktpNumberMasked?: string;
  simNumberMasked?: string;
  ktpPhotoUrl?: string;
  simPhotoUrl?: string;
  stnkPhotoUrl?: string;
  vehiclePhotoUrl?: string;
  vehicleColor?: string;
  plateNumber?: string;
  status?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  updatedAt?: unknown;
}

export interface TripDoc extends GenericFirestoreDoc {
  orderCode?: string;
  serviceType?:
    | 'motor'
    | 'jivfood'
    | 'jivkurir'
    | 'mobil'
    | 'mobil_l'
    | 'mobil_xl'
    | 'pickup_bak'
    | 'pickup_box'
    | 'mobil_van'
    | 'engkel'
    | 'van_besar'
    | 'kurir'
    | 'food'
    | 'pengiriman_barang'
    | 'barang_besar'
    | string;
  vehicleLabel?: string;
  customerId?: string;
  customerName?: string;
  driverId?: string;
  driverName?: string;
  status?: 'new' | 'searching_driver' | 'active' | 'completed' | 'cancelled' | 'disputed' | string;
  paymentMethod?: 'Tunai' | 'QRIS' | 'Transfer Bank' | 'E-Wallet' | 'Saldo JIVPay' | 'cash' | 'digital_wallet' | 'qris' | string;
  paymentSubProvider?: string;
  virtualAccountNumber?: string;
  paymentStatus?: 'pending' | 'paid' | 'refunded' | string;
  tripPin?: string;
  fareAmount?: number;
  distanceKm?: number;
  pickupLabel?: string;
  destinationLabel?: string;
  pickupLat?: number;
  pickupLng?: number;
  destLat?: number;
  destLng?: number;
  isDelayed?: boolean;
  routeDeviation?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TripTrackingDoc extends GenericFirestoreDoc {
  tripId?: string;
  driverId?: string;
  lat?: number;
  lng?: number;
  speedKmh?: number;
  routeDeviation?: boolean;
  isDelayed?: boolean;
  updatedAt?: unknown;
}

export interface PlatformWalletDoc extends GenericFirestoreDoc {
  balance?: number;
  availableBalance?: number;
  heldBalance?: number;
  totalInflow?: number;
  totalOutflow?: number;
  totalPlatformWithdrawn?: number;
  tripCommissionRevenue?: number;
  serviceFeeRevenue?: number;
  driverRentalRevenue?: number;
  operationalExpenses?: number;
  totalRefunds?: number;
  lastWithdrawalId?: string;
  lastWithdrawalAmount?: number;
  lastDiscrepancy?: number;
  lastReconciledAt?: unknown;
}

export interface PlatformWalletTxDoc extends GenericFirestoreDoc {
  txId?: string;
  source?: string;
  destination?: string;
  amount?: number;
  type?: string;
  description?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  actorUid?: string;
  actorEmail?: string;
  status?: string;
  orderRef?: string;
  createdAt?: unknown;
}

export interface WithdrawalDoc extends GenericFirestoreDoc {
  driverId?: string;
  driverName?: string;
  driverPhotoUrl?: string;
  amount?: number;
  bankName?: string;
  bankCode?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  provider?: string;
  irisReferenceNo?: string;
  irisStatus?: string;
  status?: 'processing' | 'completed' | 'failed' | 'pending' | 'approved' | 'paid' | 'rejected' | string;
  balanceReserved?: boolean;
  deductedOnRequest?: boolean;
  failureReason?: string;
  rejectionReason?: string;
  note?: string;
  processedBy?: string;
  processedByEmail?: string;
  processedAt?: unknown;
  completedAt?: unknown;
  failedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerWalletDoc extends GenericFirestoreDoc {
  customerId?: string;
  balance?: number;
  totalTopUp?: number;
  totalSpent?: number;
  totalRefunded?: number;
  updatedAt?: unknown;
}

export interface DriverWalletDoc extends GenericFirestoreDoc {
  driverId?: string;
  availableBalance?: number;
  heldBalance?: number;
  totalEarnings?: number;
  totalCommissions?: number;
  totalRentalFees?: number;
  totalWithdrawn?: number;
  updatedAt?: unknown;
}

export interface WalletTxDoc extends GenericFirestoreDoc {
  walletType?: 'customer' | 'driver';
  ownerId?: string;
  txType?: string;
  amount?: number;
  status?: string;
  description?: string;
  reason?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  processedBy?: string;
  orderRef?: string;
  createdAt?: unknown;
}

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  security_admin: 'Security Admin',
  operational_admin: 'Operational Admin',
  finance_admin: 'Finance Admin',
  moderator: 'Moderator',
};

export const ROLE_MODULE_MATRIX: Record<AdminRole, AdminModuleId[]> = {
  super_admin: [
    'overview',
    'gplay_monitoring',
    'user_management',
    'customer_management',
    'driver_management',
    'order_dispatch',
    'live_mobility',
    'financial_management',
    'video_finance',
    'platform_wallet',
    'user_driver_wallets',
    'transactions_payments',
    'promo_management',
    'analytics_reports',
    'security_center',
    'video_moderation',
    'emergency_incidents',
    'admin_management',
    'system_settings',
  ],
  security_admin: [
    'overview',
    'gplay_monitoring',
    'user_management',
    'customer_management',
    'driver_management',
    'live_mobility',
    'security_center',
    'video_moderation',
    'emergency_incidents',
  ],
  operational_admin: [
    'overview',
    'gplay_monitoring',
    'user_management',
    'customer_management',
    'driver_management',
    'order_dispatch',
    'live_mobility',
    'emergency_incidents',
  ],
  finance_admin: [
    'overview',
    'gplay_monitoring',
    'customer_management',
    'order_dispatch',
    'financial_management',
    'video_finance',
    'platform_wallet',
    'user_driver_wallets',
    'transactions_payments',
    'analytics_reports',
  ],
  // STRICT: Moderator has ZERO financial, wallet, pricing, promo, analytics, or admin management access
  moderator: [
    'overview',
    'user_management',
    'driver_management',
    'security_center',
    'video_moderation',
    'emergency_incidents',
  ],
};

export type ServiceRateKey =
  | 'motor'
  | 'mobil_l'
  | 'mobil_xl'
  | 'jivkurir'
  | 'jivfood'
  | 'pickup_bak'
  | 'pickup_box'
  | 'mobil_van'
  | 'engkel'
  | 'van_besar';

export interface ServiceRate {
  perKm: number;
  minFare: number;
}

export const ORDERED_SERVICE_PRICING_LIST: {
  id: ServiceRateKey;
  label: string;
  defaultPerKm: number;
  defaultMinFare: number;
}[] = [
  { id: 'motor', label: 'Motor', defaultPerKm: 2600, defaultMinFare: 13000 },
  { id: 'mobil_l', label: 'Mobil L', defaultPerKm: 5000, defaultMinFare: 15000 },
  { id: 'mobil_xl', label: 'Mobil XL', defaultPerKm: 6000, defaultMinFare: 18000 },
  { id: 'jivkurir', label: 'JIVKurir', defaultPerKm: 2300, defaultMinFare: 9200 },
  { id: 'jivfood', label: 'JIVFood', defaultPerKm: 2300, defaultMinFare: 9200 },
  { id: 'pickup_bak', label: 'Pickup Bak', defaultPerKm: 3800, defaultMinFare: 95000 },
  { id: 'pickup_box', label: 'Pickup Box', defaultPerKm: 3800, defaultMinFare: 124000 },
  { id: 'mobil_van', label: 'Mobil Van', defaultPerKm: 3700, defaultMinFare: 85000 },
  { id: 'engkel', label: 'Engkel', defaultPerKm: 5000, defaultMinFare: 240000 },
  { id: 'van_besar', label: 'Van Besar', defaultPerKm: 6000, defaultMinFare: 100000 },
];

export const DEFAULT_SERVICE_RATES: Record<ServiceRateKey, ServiceRate> = {
  motor: { perKm: 2600, minFare: 13000 },
  mobil_l: { perKm: 5000, minFare: 15000 },
  mobil_xl: { perKm: 6000, minFare: 18000 },
  jivkurir: { perKm: 2300, minFare: 9200 },
  jivfood: { perKm: 2300, minFare: 9200 },
  pickup_bak: { perKm: 3800, minFare: 95000 },
  pickup_box: { perKm: 3800, minFare: 124000 },
  mobil_van: { perKm: 3700, minFare: 85000 },
  engkel: { perKm: 5000, minFare: 240000 },
  van_besar: { perKm: 6000, minFare: 100000 },
};

export const ALL_SERVICE_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'Semua Layanan' },
  { id: 'motor', label: 'Motor' },
  { id: 'mobil_l', label: 'Mobil L' },
  { id: 'mobil_xl', label: 'Mobil XL' },
  { id: 'jivkurir', label: 'JIVKurir' },
  { id: 'jivfood', label: 'JIVFood' },
  { id: 'pickup_bak', label: 'Pickup Bak' },
  { id: 'pickup_box', label: 'Pickup Box' },
  { id: 'mobil_van', label: 'Mobil Van' },
  { id: 'engkel', label: 'Engkel' },
  { id: 'van_besar', label: 'Van Besar' },
];

export const PAYMENT_METHOD_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'Semua Metode' },
  { id: 'Tunai', label: 'Tunai' },
  { id: 'QRIS', label: 'QRIS' },
  { id: 'Transfer Bank', label: 'Transfer Bank' },
  { id: 'E-Wallet', label: 'E-Wallet' },
  { id: 'Saldo JIVPay', label: 'Saldo JIVPay' },
];

export const SERVICE_LABELS: Record<string, string> = {
  motor: 'Motor',
  ojek: 'Motor',
  jivfood: 'JIVFood',
  food: 'JIVFood',
  jivkurir: 'JIVKurir',
  kurir: 'JIVKurir',
  mobil: 'Mobil',
  mobil_l: 'Mobil L',
  mobil_xl: 'Mobil XL',
  pickup: 'Pickup Bak Kecil',
  pickup_bak: 'Pickup Bak Kecil',
  pickup_box: 'Pickup Box Kecil',
  box: 'Pickup Box Kecil',
  mobil_van: 'Mobil Van',
  engkel: 'Engkel',
  van_besar: 'Van Besar',
  truck: 'Engkel',
  pengiriman_barang: 'Pickup Box Kecil',
  barang_besar: 'Engkel',
};

export function normalizeServiceKey(raw?: unknown): string {
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return 'lainnya';
  if (key === 'food') return 'jivfood';
  if (key === 'kurir') return 'jivkurir';
  if (key === 'ojek') return 'motor';
  if (key === 'pickup') return 'pickup_bak';
  if (key === 'box') return 'pickup_box';
  return key;
}

export function formatServiceLabel(raw?: unknown, fallbackLabel?: unknown): string {
  if (typeof fallbackLabel === 'string' && fallbackLabel.trim()) {
    return fallbackLabel.trim();
  }
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return '-';
  return SERVICE_LABELS[key] || String(raw).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function normalizePaymentMethod(raw?: unknown): string {
  const val = String(raw || '').trim().toLowerCase();
  if (!val) return '-';
  if (val === 'cash' || val === 'tunai' || val.includes('tunai')) return 'Tunai';
  if (val === 'qris' || val.includes('qris')) return 'QRIS';
  if (val.includes('transfer') || val.includes('bank') || val.includes('va') || val.includes('virtual')) {
    return 'Transfer Bank';
  }
  if (val.includes('jivpay') || val.includes('saldo')) return 'Saldo JIVPay';
  if (val === 'digital_wallet' || val.includes('wallet') || val.includes('gopay') || val.includes('ovo') || val.includes('dana') || val.includes('shopee')) {
    return 'E-Wallet';
  }
  return String(raw).trim();
}

export function toTimestampMs(val: unknown): number {
  if (!val) return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof val === 'object') {
    const rec = val as { toMillis?: () => number; seconds?: number };
    if (typeof rec.toMillis === 'function') {
      try {
        return rec.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof rec.seconds === 'number') {
      return rec.seconds * 1000;
    }
  }
  return 0;
}

