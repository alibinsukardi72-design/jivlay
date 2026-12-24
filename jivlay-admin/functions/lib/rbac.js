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
exports.FieldValue = exports.authAdmin = exports.db = void 0;
exports.requireAdminRole = requireAdminRole;
exports.writeAdminAuditLog = writeAdminAuditLog;
const admin = __importStar(require("firebase-admin"));
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
if (!admin.apps.length) {
    admin.initializeApp();
}
const FIRESTORE_DATABASE_ID = (process.env.FIRESTORE_DATABASE_ID ||
    'ai-studio-jivlaysuperapp-d3e7ed4f-805f-4879-b305-bc6b06f1deb2').trim();
exports.db = FIRESTORE_DATABASE_ID && FIRESTORE_DATABASE_ID !== '(default)'
    ? (0, firestore_1.getFirestore)(admin.app(), FIRESTORE_DATABASE_ID)
    : admin.firestore();
exports.authAdmin = admin.auth();
exports.FieldValue = firestore_1.FieldValue;
async function requireAdminRole(request, allowedRoles, options) {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Autentikasi Firebase diperlukan.');
    }
    const uid = request.auth.uid;
    const emailVerified = request.auth.token.email_verified === true;
    if (!emailVerified) {
        throw new https_1.HttpsError('permission-denied', 'Email petugas harus terverifikasi terlebih dahulu.');
    }
    const snap = await exports.db.collection('admin_users').doc(uid).get();
    if (!snap.exists) {
        throw new https_1.HttpsError('permission-denied', 'Akun ini tidak terdaftar sebagai petugas JIVLAY ADMIN.');
    }
    const data = snap.data();
    if (data.status !== 'active' || !data.role) {
        throw new https_1.HttpsError('permission-denied', 'Akun petugas berstatus nonaktif atau ditangguhkan.');
    }
    const tokenRole = request.auth.token.adminRole;
    if (!tokenRole || tokenRole !== data.role) {
        throw new https_1.HttpsError('permission-denied', 'Custom claim role tidak sinkron. Silakan login ulang atau hubungi Super Admin.');
    }
    const hasRoleAccess = allowedRoles.includes(data.role);
    const hasWalletOverride = Boolean(options?.allowWalletPermissionOverride && data.canReadPlatformWallet);
    if (!hasRoleAccess && !hasWalletOverride) {
        throw new https_1.HttpsError('permission-denied', `Role ${data.role} tidak memiliki hak akses untuk tindakan ini.`);
    }
    return {
        uid,
        email: data.email || String(request.auth.token.email || ''),
        role: data.role,
        displayName: data.displayName || 'Officer',
        canReadPlatformWallet: Boolean(data.canReadPlatformWallet || data.role === 'super_admin' || data.role === 'finance_admin'),
    };
}
async function writeAdminAuditLog(params) {
    await exports.db.collection('admin_logs').add({
        actorUid: params.actorUid,
        actorRole: params.actorRole,
        action: params.action,
        targetCollection: params.targetCollection,
        targetId: params.targetId,
        metadata: params.metadata ?? {},
        createdAt: exports.FieldValue.serverTimestamp(),
    });
}
//# sourceMappingURL=rbac.js.map