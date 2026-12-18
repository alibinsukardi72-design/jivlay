import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';
import { AdminRole } from '../types/admin';

async function callBackendFn<TReq, TRes>(name: string, payload: TReq): Promise<TRes> {
  if (!functions) {
    throw new Error('Firebase Functions belum terhubung. Lengkapi konfigurasi VITE_FIREBASE_* terlebih dahulu.');
  }
  const fn = httpsCallable<TReq, TRes>(functions, name);
  const res = await fn(payload);
  return res.data;
}

export function generateIdempotencyKey(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : String(Date.now());
  return `${prefix}-${Date.now()}-${rand}`;
}

export const AdminFunctions = {
  verifyPasscodeAndOtp: async (payload: {
    passcode: string;
    otpCode?: string;
    deviceLabel: string;
  }) => {
    try {
      return await callBackendFn<typeof payload, { ok: boolean; sessionId: string }>(
        'verifyAdminPasscodeAndOtp',
        payload
      );
    } catch (cfError) {
      // Fallback ke endpoint server Express Cloud Run bila Cloud Functions belum di-deploy
      const res = await fetch('/api/admin/verify-gate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        needsCloudFunctionOrSecret?: boolean;
      };
      if (res.ok && data.ok) {
        return { ok: true, sessionId: `cloudrun-${Date.now()}` };
      }
      if (data.needsCloudFunctionOrSecret) {
        throw cfError instanceof Error ? cfError : new Error(data.message || 'Gagal verifikasi backend.');
      }
      throw new Error(data.message || (cfError instanceof Error ? cfError.message : 'Verifikasi passcode gagal.'));
    }
  },

  bootstrapFirstSuperAdmin: (payload: { bootstrapKey: string; displayName: string }) =>
    callBackendFn<typeof payload, { ok: boolean; role: AdminRole }>('bootstrapFirstSuperAdmin', payload),

  assignAdminRole: (payload: {
    targetUid?: string;
    email?: string;
    displayName: string;
    role: AdminRole;
    status: 'active' | 'suspended';
    canReadPlatformWallet?: boolean;
  }) => callBackendFn<typeof payload, { ok: boolean; uid: string; role: AdminRole }>('assignAdminRole', payload),

  revokeAdminSession: (payload: { sessionId?: string; targetUid?: string }) =>
    callBackendFn<typeof payload, { ok: boolean }>('revokeAdminSession', payload),

  // Atomic Wallet & Ledger Transactions
  processCustomerTopUp: (payload: {
    customerId: string;
    amount: number;
    channel: string;
    idempotencyKey: string;
  }) => callBackendFn<typeof payload, { ok: boolean; txId: string; suspiciousFlagged: boolean }>('processCustomerTopUp', payload),

  processCustomerRefund: (payload: {
    customerId: string;
    orderRef: string;
    amount: number;
    reason: string;
    idempotencyKey: string;
  }) => callBackendFn<typeof payload, { ok: boolean; refundId: string }>('processCustomerRefund', payload),

  processTripSettlement: (payload: {
    orderRef: string;
    customerId: string;
    driverId: string;
    grossFare: number;
    paymentMethod: 'cash' | 'digital_wallet';
    idempotencyKey: string;
  }) =>
    callBackendFn<typeof payload, { ok: boolean; commissionAmount: number; serviceFeeAmount: number; driverNetAmount: number }>(
      'processTripSettlement',
      payload
    ),

  processDriverAppRentalCharge: (payload: {
    driverId: string;
    amount: number;
    idempotencyKey: string;
  }) => callBackendFn<typeof payload, { ok: boolean }>('processDriverAppRentalCharge', payload),

  processDriverWithdrawal: (payload: {
    withdrawalId: string;
    decision: 'paid' | 'reject';
    note: string;
  }) => callBackendFn<typeof payload, { ok: boolean; status: string }>('processDriverWithdrawal', payload),

  recordPlatformExpense: (payload: {
    amount: number;
    description: string;
    idempotencyKey: string;
  }) => callBackendFn<typeof payload, { ok: boolean }>('recordPlatformExpense', payload),

  reconcileFinancialLedgers: () =>
    callBackendFn<
      Record<string, never>,
      {
        ok: boolean;
        recordedBalance: number;
        netLedgerBalance: number;
        discrepancy: number;
        duplicateSuspectedCount: number;
        suspiciousCount: number;
        scannedTransactions: number;
      }
    >('reconcileFinancialLedgers', {}),

  // Security, Moderation, Driver KYC & Incidents
  moderateCaseAction: (payload: {
    sourceCollection: string;
    docId: string;
    targetType: string;
    targetId: string;
    action: string;
    reason: string;
  }) => callBackendFn<typeof payload, { ok: boolean }>('moderateCaseAction', payload),

  verifyDriverApplication: (payload: {
    driverId: string;
    status: 'approved' | 'rejected';
    rejectionReason?: string;
  }) => callBackendFn<typeof payload, { ok: boolean; status: string }>('verifyDriverApplication', payload),

  resolveEmergencyIncident: (payload: {
    collectionName: string;
    docId: string;
    status: string;
    note: string;
  }) => callBackendFn<typeof payload, { ok: boolean }>('resolveEmergencyIncident', payload),

  updateAccountStatus: (payload: {
    collectionName: 'users' | 'drivers';
    targetId: string;
    accountStatus: string;
    reason: string;
  }) => callBackendFn<typeof payload, { ok: boolean }>('updateAccountStatus', payload),

  updatePlatformConfig: (payload: {
    collectionName: 'pricing_settings' | 'security_settings' | 'app_settings';
    payload: Record<string, unknown>;
  }) => callBackendFn<typeof payload, { ok: boolean }>('updatePlatformConfig', payload),
};
