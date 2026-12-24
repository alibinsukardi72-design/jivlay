"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.updatePlatformConfig = exports.updateAccountStatus = exports.resolveEmergencyIncident = exports.verifyDriverApplication = exports.moderateCaseAction = exports.revokeAdminSession = exports.assignAdminRole = exports.bootstrapFirstSuperAdmin = exports.verifyAdminPasscodeAndOtp = void 0;
const crypto = __importStar(require("node:crypto"));
const https_1 = require("firebase-functions/v2/https");
const rbac_1 = require("./rbac");
const REGION = 'asia-southeast1';
function timingSafeTextEqual(a, b) {
    const ha = crypto.createHash('sha256').update(a).digest();
    const hb = crypto.createHash('sha256').update(b).digest();
    return crypto.timingSafeEqual(ha, hb);
}
function verifyTotpCode(secretBase32, code) {
    const cleanCode = code.replace(/\D/g, '');
    if (cleanCode.length !== 6)
        return false;
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const cleanSecret = secretBase32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
    let bits = '';
    for (const ch of cleanSecret) {
        const idx = alphabet.indexOf(ch);
        if (idx === -1)
            return false;
        bits += idx.toString(2).padStart(5, '0');
    }
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
        bytes.push(parseInt(bits.slice(i, i + 8), 2));
    }
    const key = Buffer.from(bytes);
    const step = Math.floor(Date.now() / 1000 / 30);
    for (const delta of [-1, 0, 1]) {
        const buf = Buffer.alloc(8);
        buf.writeBigUInt64BE(BigInt(step + delta));
        const hmac = crypto.createHmac('sha1', key).update(buf).digest();
        const offset = hmac[hmac.length - 1] & 0x0f;
        const bin = ((hmac[offset] & 0x7f) << 24) |
            ((hmac[offset + 1] & 0xff) << 16) |
            ((hmac[offset + 2] & 0xff) << 8) |
            (hmac[offset + 3] & 0xff);
        if (String(bin % 1_000_000).padStart(6, '0') === cleanCode)
            return true;
    }
    return false;
}
exports.verifyAdminPasscodeAndOtp = (0, https_1.onCall)({ region: REGION, secrets: ['ADMIN_SECURITY_PASSCODE'] }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, [
        'super_admin',
        'security_admin',
        'operational_admin',
        'finance_admin',
        'moderator',
    ]);
    const passcode = String(request.data?.passcode ?? '').trim();
    const otpCode = String(request.data?.otpCode ?? '').trim();
    const deviceLabel = String(request.data?.deviceLabel ?? 'Web Browser').slice(0, 120);
    const attemptRef = rbac_1.db.collection('admin_login_attempts').doc(adminCtx.uid);
    const attemptSnap = await attemptRef.get();
    const attemptData = (attemptSnap.data() ?? {});
    const nowMs = Date.now();
    if ((attemptData.lockUntilMs ?? 0) > nowMs) {
        const waitMin = Math.ceil(((attemptData.lockUntilMs ?? 0) - nowMs) / 60000);
        throw new https_1.HttpsError('resource-exhausted', `Akun dikunci sementara. Coba lagi dalam ${waitMin} menit.`);
    }
    const expectedPasscode = (process.env.ADMIN_SECURITY_PASSCODE ?? '').trim();
    if (!expectedPasscode) {
        throw new https_1.HttpsError('failed-precondition', 'Secret ADMIN_SECURITY_PASSCODE belum diset di Cloud Functions.');
    }
    if (!passcode || !timingSafeTextEqual(passcode, expectedPasscode)) {
        const nextFailed = (attemptData.failedCount ?? 0) + 1;
        const lockUntilMs = nextFailed >= 5 ? nowMs + 15 * 60 * 1000 : 0;
        await attemptRef.set({
            failedCount: nextFailed >= 5 ? 0 : nextFailed,
            lockUntilMs,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        });
        throw new https_1.HttpsError('permission-denied', lockUntilMs > 0
            ? '5x percobaan gagal. Login admin dibatasi selama 15 menit.'
            : `Security Passcode salah. Sisa percobaan: ${5 - nextFailed}.`);
    }
    const adminPrivateSnap = await rbac_1.db.collection('admin_users').doc(adminCtx.uid).collection('secrets').doc('totp').get();
    if (adminPrivateSnap.exists) {
        const secret = String(adminPrivateSnap.data()?.base32 ?? '');
        if (secret && !verifyTotpCode(secret, otpCode)) {
            throw new https_1.HttpsError('permission-denied', 'Kode 6-digit Authenticator OTP tidak valid.');
        }
    }
    await attemptRef.set({ failedCount: 0, lockUntilMs: 0, updatedAt: rbac_1.FieldValue.serverTimestamp() });
    const sessionId = crypto.randomUUID();
    await rbac_1.db.collection('admin_sessions').doc(sessionId).set({
        sessionId,
        uid: adminCtx.uid,
        role: adminCtx.role,
        deviceLabel,
        status: 'active',
        createdAt: rbac_1.FieldValue.serverTimestamp(),
        lastActiveAt: rbac_1.FieldValue.serverTimestamp(),
    });
    await rbac_1.db.collection('admin_users').doc(adminCtx.uid).update({
        lastLoginAt: rbac_1.FieldValue.serverTimestamp(),
        lastDevice: deviceLabel,
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: 'admin_mfa_login_verified',
        targetCollection: 'admin_sessions',
        targetId: sessionId,
        metadata: { deviceLabel },
    });
    return { ok: true, sessionId };
});
exports.bootstrapFirstSuperAdmin = (0, https_1.onCall)({ region: REGION, secrets: ['BOOTSTRAP_SUPER_ADMIN_KEY'] }, async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
        throw new https_1.HttpsError('unauthenticated', 'Login dengan email terverifikasi terlebih dahulu.');
    }
    const existingAdmins = await rbac_1.db.collection('admin_users').limit(1).get();
    if (!existingAdmins.empty) {
        throw new https_1.HttpsError('failed-precondition', 'Super Admin sudah aktif. Penambahan petugas dilakukan melalui menu Admin Management.');
    }
    const expectedKey = (process.env.BOOTSTRAP_SUPER_ADMIN_KEY ?? '').trim();
    const suppliedKey = String(request.data?.bootstrapKey ?? '').trim();
    if (!expectedKey || !suppliedKey || !timingSafeTextEqual(suppliedKey, expectedKey)) {
        throw new https_1.HttpsError('permission-denied', 'Bootstrap key Super Admin tidak valid.');
    }
    const uid = request.auth.uid;
    const email = String(request.auth.token.email ?? '');
    const displayName = String(request.data?.displayName ?? request.auth.token.name ?? 'Super Admin JIVLAY').slice(0, 80);
    await rbac_1.authAdmin.setCustomUserClaims(uid, {
        adminRole: 'super_admin',
        canReadPlatformWallet: true,
    });
    await rbac_1.db.runTransaction(async (tx) => {
        tx.set(rbac_1.db.collection('admin_users').doc(uid), {
            uid,
            email,
            displayName,
            role: 'super_admin',
            status: 'active',
            canReadPlatformWallet: true,
            totpEnabled: false,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('platform_wallets').doc('main'), {
            balance: 0,
            availableBalance: 0,
            heldBalance: 0,
            totalInflow: 0,
            totalOutflow: 0,
            tripCommissionRevenue: 0,
            serviceFeeRevenue: 0,
            driverRentalRevenue: 0,
            operationalExpenses: 0,
            totalRefunds: 0,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(rbac_1.db.collection('pricing_settings').doc('default'), {
            commissionPercent: 15,
            serviceFeeFlat: 2000,
            driverDailyRentalFee: 10000,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(rbac_1.db.collection('security_settings').doc('default'), {
            requirePasscode: true,
            requireTotpOtp: false,
            maxLoginAttempts: 5,
            lockoutMinutes: 15,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: uid,
        actorRole: 'super_admin',
        action: 'bootstrap_first_super_admin',
        targetCollection: 'admin_users',
        targetId: uid,
    });
    return { ok: true, role: 'super_admin' };
});
exports.assignAdminRole = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const superAdmin = await (0, rbac_1.requireAdminRole)(request, ['super_admin']);
    const targetUid = String(request.data?.targetUid ?? '').trim();
    const targetEmail = String(request.data?.email ?? '').trim();
    const displayName = String(request.data?.displayName ?? 'Petugas JIVLAY').slice(0, 80);
    const role = String(request.data?.role ?? 'moderator');
    const status = request.data?.status === 'suspended' ? 'suspended' : 'active';
    const canReadPlatformWallet = role === 'super_admin' || role === 'finance_admin' ? true : Boolean(request.data?.canReadPlatformWallet);
    const validRoles = [
        'super_admin',
        'security_admin',
        'operational_admin',
        'finance_admin',
        'moderator',
    ];
    if (!validRoles.includes(role)) {
        throw new https_1.HttpsError('invalid-argument', 'Role tidak valid.');
    }
    let resolvedUid = targetUid;
    if (!resolvedUid && targetEmail) {
        const userRecord = await rbac_1.authAdmin.getUserByEmail(targetEmail);
        resolvedUid = userRecord.uid;
    }
    if (!resolvedUid) {
        throw new https_1.HttpsError('invalid-argument', 'UID atau Email akun Firebase petugas wajib diisi.');
    }
    await rbac_1.authAdmin.setCustomUserClaims(resolvedUid, {
        adminRole: status === 'active' ? role : null,
        canReadPlatformWallet: status === 'active' ? canReadPlatformWallet : false,
    });
    await rbac_1.db.collection('admin_users').doc(resolvedUid).set({
        uid: resolvedUid,
        email: targetEmail,
        displayName,
        role,
        status,
        canReadPlatformWallet,
        updatedBy: superAdmin.uid,
        updatedAt: rbac_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: superAdmin.uid,
        actorRole: superAdmin.role,
        action: 'assign_admin_role',
        targetCollection: 'admin_users',
        targetId: resolvedUid,
        metadata: { role, status, canReadPlatformWallet },
    });
    return { ok: true, uid: resolvedUid, role, status };
});
exports.revokeAdminSession = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const actor = await (0, rbac_1.requireAdminRole)(request, [
        'super_admin',
        'security_admin',
        'operational_admin',
        'finance_admin',
        'moderator',
    ]);
    const sessionId = String(request.data?.sessionId ?? '').trim();
    const targetUid = String(request.data?.targetUid ?? actor.uid).trim();
    if (targetUid !== actor.uid && actor.role !== 'super_admin' && actor.role !== 'security_admin') {
        throw new https_1.HttpsError('permission-denied', 'Anda hanya dapat mencabut sesi perangkat Anda sendiri.');
    }
    if (sessionId) {
        await rbac_1.db.collection('admin_sessions').doc(sessionId).set({
            status: 'revoked',
            revokedBy: actor.uid,
            revokedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
    }
    await rbac_1.authAdmin.revokeRefreshTokens(targetUid);
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: actor.uid,
        actorRole: actor.role,
        action: 'revoke_admin_session',
        targetCollection: 'admin_sessions',
        targetId: sessionId || targetUid,
    });
    return { ok: true };
});
exports.moderateCaseAction = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const actor = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'security_admin', 'moderator']);
    const sourceCollection = String(request.data?.sourceCollection ?? 'moderation_queue');
    const docId = String(request.data?.docId ?? '').trim();
    const targetType = String(request.data?.targetType ?? 'video');
    const targetId = String(request.data?.targetId ?? '').trim();
    const action = String(request.data?.action ?? 'dismiss');
    const reason = String(request.data?.reason ?? '').trim().slice(0, 500);
    if (!docId || !targetId) {
        throw new https_1.HttpsError('invalid-argument', 'docId dan targetId wajib diisi.');
    }
    // AI NEVER executes permanent ban automatically — permanent restrictions require Security/Super Admin human confirmation
    if (action === 'ban_permanent' && actor.role === 'moderator') {
        throw new https_1.HttpsError('permission-denied', 'Moderator tidak dapat menjatuhkan blokir permanen langsung; lakukan eskalasi ke Security Admin atau Super Admin.');
    }
    await rbac_1.db.runTransaction(async (tx) => {
        const queueRef = rbac_1.db.collection(sourceCollection).doc(docId);
        tx.set(queueRef, {
            status: action === 'escalate_admin' ? 'escalated' : 'resolved',
            handledBy: actor.uid,
            decision: action,
            decisionReason: reason,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        if (targetType === 'video' && (action === 'remove_content' || action === 'approve_appeal')) {
            tx.set(rbac_1.db.collection('videos').doc(targetId), {
                moderationStatus: action === 'remove_content' ? 'removed' : 'approved',
                moderatedBy: actor.uid,
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            }, { merge: true });
        }
        if ((action === 'temp_restrict' || action === 'ban_permanent') && targetType === 'account') {
            tx.set(rbac_1.db.collection('users').doc(targetId), {
                accountStatus: action === 'ban_permanent' ? 'banned' : 'restricted',
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            }, { merge: true });
        }
        tx.set(rbac_1.db.collection('moderator_actions').doc(), {
            actorUid: actor.uid,
            actorRole: actor.role,
            action,
            targetType,
            targetId,
            sourceCollection,
            sourceDocId: docId,
            reason,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: actor.uid,
        actorRole: actor.role,
        action: `moderate_${action}`,
        targetCollection: sourceCollection,
        targetId: docId,
        metadata: { targetType, targetId, reason },
    });
    return { ok: true };
});
exports.verifyDriverApplication = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const actor = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'operational_admin', 'security_admin']);
    const driverId = String(request.data?.driverId ?? '').trim();
    const status = request.data?.status === 'approved' ? 'approved' : 'rejected';
    const rejectionReason = String(request.data?.rejectionReason ?? '').slice(0, 300);
    if (!driverId) {
        throw new https_1.HttpsError('invalid-argument', 'driverId wajib diisi.');
    }
    await rbac_1.db.runTransaction(async (tx) => {
        tx.set(rbac_1.db.collection('driver_verifications').doc(driverId), {
            driverId,
            status,
            rejectionReason: status === 'rejected' ? rejectionReason : '',
            reviewedBy: actor.uid,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(rbac_1.db.collection('drivers').doc(driverId), {
            verificationStatus: status,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: actor.uid,
        actorRole: actor.role,
        action: `driver_verification_${status}`,
        targetCollection: 'drivers',
        targetId: driverId,
        metadata: { rejectionReason },
    });
    return { ok: true, status };
});
exports.resolveEmergencyIncident = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const actor = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'security_admin', 'operational_admin']);
    const collectionName = String(request.data?.collectionName ?? 'emergency_cases');
    const docId = String(request.data?.docId ?? '').trim();
    const status = String(request.data?.status ?? 'resolved');
    const note = String(request.data?.note ?? '').slice(0, 500);
    const allowedCols = new Set(['sos_alerts', 'emergency_cases', 'incident_cases', 'trip_alerts']);
    if (!allowedCols.has(collectionName) || !docId) {
        throw new https_1.HttpsError('invalid-argument', 'Koleksi insiden atau docId tidak valid.');
    }
    await rbac_1.db.collection(collectionName).doc(docId).set({
        status,
        assignedAdminId: actor.uid,
        resolutionNote: note,
        updatedAt: rbac_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: actor.uid,
        actorRole: actor.role,
        action: `resolve_incident_${status}`,
        targetCollection: collectionName,
        targetId: docId,
        metadata: { note },
    });
    return { ok: true };
});
exports.updateAccountStatus = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const actor = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'security_admin']);
    const collectionName = request.data?.collectionName === 'drivers' ? 'drivers' : 'users';
    const targetId = String(request.data?.targetId ?? '').trim();
    const accountStatus = String(request.data?.accountStatus ?? 'restricted');
    const reason = String(request.data?.reason ?? '').slice(0, 300);
    if (!targetId) {
        throw new https_1.HttpsError('invalid-argument', 'targetId wajib diisi.');
    }
    await rbac_1.db.collection(collectionName).doc(targetId).set({
        accountStatus,
        statusReason: reason,
        updatedAt: rbac_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: actor.uid,
        actorRole: actor.role,
        action: `account_status_${accountStatus}`,
        targetCollection: collectionName,
        targetId,
        metadata: { reason },
    });
    return { ok: true };
});
exports.updatePlatformConfig = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const collectionName = String(request.data?.collectionName ?? '');
    const allowedCols = new Map([
        ['pricing_settings', ['super_admin']],
        ['pengaturan_harga', ['super_admin']],
        ['security_settings', ['super_admin', 'security_admin']],
        ['app_settings', ['super_admin']],
    ]);
    const allowedRoles = allowedCols.get(collectionName);
    if (!allowedRoles) {
        throw new https_1.HttpsError('invalid-argument', 'Koleksi konfigurasi tidak diizinkan.');
    }
    const actor = await (0, rbac_1.requireAdminRole)(request, allowedRoles);
    const payload = (request.data?.payload ?? {});
    await rbac_1.db.collection(collectionName).doc('default').set({
        ...payload,
        updatedBy: actor.uid,
        updatedAt: rbac_1.FieldValue.serverTimestamp(),
    }, { merge: true });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: actor.uid,
        actorRole: actor.role,
        action: `update_${collectionName}`,
        targetCollection: collectionName,
        targetId: 'default',
        metadata: payload,
    });
    return { ok: true };
});
//# sourceMappingURL=security.js.map