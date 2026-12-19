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
  role: AdminRole;
  status: 'active' | 'suspended';
  canReadPlatformWallet?: boolean;
  totpEnabled?: boolean;
  lastDevice?: string;
  lastLoginAt?: unknown;
  createdAt?: unknown;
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
  vehicleType?: 'motor' | 'mobil' | 'pickup' | 'box' | 'truck';
  vehicleModel?: string;
  vehicleColor?: string;
  plateNumber?: string;
  verificationStatus?: 'unregistered' | 'pending' | 'approved' | 'rejected';
  operationalStatus?: 'OFFLINE' | 'ONLINE' | 'ON_TRIP';
  isOnline?: boolean;
  rating?: number;
  totalTrips?: number;
  accountStatus?: 'active' | 'restricted' | 'suspended';
  lat?: number;
  lng?: number;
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
  serviceType?: 'motor' | 'mobil' | 'kurir' | 'food' | 'pengiriman_barang' | 'barang_besar';
  customerId?: string;
  customerName?: string;
  driverId?: string;
  driverName?: string;
  status?: 'new' | 'searching_driver' | 'active' | 'completed' | 'cancelled' | 'disputed';
  paymentMethod?: 'cash' | 'digital_wallet' | 'qris';
  paymentStatus?: 'pending' | 'paid' | 'refunded';
  tripPin?: string;
  fareAmount?: number;
  pickupLabel?: string;
  destinationLabel?: string;
  pickupLat?: number;
  pickupLng?: number;
  destLat?: number;
  destLng?: number;
  isDelayed?: boolean;
  routeDeviation?: boolean;
  createdAt?: unknown;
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
  tripCommissionRevenue?: number;
  serviceFeeRevenue?: number;
  driverRentalRevenue?: number;
  operationalExpenses?: number;
  totalRefunds?: number;
  lastDiscrepancy?: number;
  lastReconciledAt?: unknown;
}

export interface PlatformWalletTxDoc extends GenericFirestoreDoc {
  txId?: string;
  source?: string;
  destination?: string;
  amount?: number;
  type?: string;
  status?: string;
  orderRef?: string;
  createdAt?: unknown;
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
    'admin_management',
    'analytics_reports',
    'system_settings',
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
    'analytics_reports',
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
  moderator: [
    'overview',
    'user_management',
    'security_center',
    'video_moderation',
    'emergency_incidents',
    'analytics_reports',
  ],
};
