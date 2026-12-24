import * as admin from 'firebase-admin';
import { FieldValue as AdminFieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

if (!admin.apps.length) {
  admin.initializeApp();
}

const FIRESTORE_DATABASE_ID = (
  process.env.FIRESTORE_DATABASE_ID ||
  'ai-studio-jivlaysuperapp-d3e7ed4f-805f-4879-b305-bc6b06f1deb2'
).trim();

export const db =
  FIRESTORE_DATABASE_ID && FIRESTORE_DATABASE_ID !== '(default)'
    ? getFirestore(admin.app(), FIRESTORE_DATABASE_ID)
    : admin.firestore();
export const authAdmin = admin.auth();
export const FieldValue = AdminFieldValue;

export type AdminRole =
  | 'super_admin'
  | 'security_admin'
  | 'operational_admin'
  | 'finance_admin'
  | 'moderator';

export interface VerifiedAdminContext {
  uid: string;
  email: string;
  role: AdminRole;
  displayName: string;
  canReadPlatformWallet: boolean;
}

export async function requireAdminRole(
  request: { auth?: { uid: string; token: Record<string, unknown> } },
  allowedRoles: AdminRole[],
  options?: { allowWalletPermissionOverride?: boolean }
): Promise<VerifiedAdminContext> {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Autentikasi Firebase diperlukan.');
  }

  const uid = request.auth.uid;
  const emailVerified = request.auth.token.email_verified === true;
  if (!emailVerified) {
    throw new HttpsError('permission-denied', 'Email petugas harus terverifikasi terlebih dahulu.');
  }

  const snap = await db.collection('admin_users').doc(uid).get();
  if (!snap.exists) {
    throw new HttpsError('permission-denied', 'Akun ini tidak terdaftar sebagai petugas JIVLAY ADMIN.');
  }

  const data = snap.data() as {
    role?: AdminRole;
    status?: string;
    email?: string;
    displayName?: string;
    canReadPlatformWallet?: boolean;
  };

  if (data.status !== 'active' || !data.role) {
    throw new HttpsError('permission-denied', 'Akun petugas berstatus nonaktif atau ditangguhkan.');
  }

  const tokenRole = request.auth.token.adminRole as AdminRole | undefined;
  if (!tokenRole || tokenRole !== data.role) {
    throw new HttpsError(
      'permission-denied',
      'Custom claim role tidak sinkron. Silakan login ulang atau hubungi Super Admin.'
    );
  }

  const hasRoleAccess = allowedRoles.includes(data.role);
  const hasWalletOverride = Boolean(options?.allowWalletPermissionOverride && data.canReadPlatformWallet);

  if (!hasRoleAccess && !hasWalletOverride) {
    throw new HttpsError(
      'permission-denied',
      `Role ${data.role} tidak memiliki hak akses untuk tindakan ini.`
    );
  }

  return {
    uid,
    email: data.email || String(request.auth.token.email || ''),
    role: data.role,
    displayName: data.displayName || 'Officer',
    canReadPlatformWallet: Boolean(data.canReadPlatformWallet || data.role === 'super_admin' || data.role === 'finance_admin'),
  };
}

export async function writeAdminAuditLog(params: {
  actorUid: string;
  actorRole: AdminRole | string;
  action: string;
  targetCollection: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await db.collection('admin_logs').add({
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    action: params.action,
    targetCollection: params.targetCollection,
    targetId: params.targetId,
    metadata: params.metadata ?? {},
    createdAt: FieldValue.serverTimestamp(),
  });
}
