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
exports.midtransIrisWebhook = exports.initiateDriverAutoWithdrawal = exports.reconcileFinancialLedgers = exports.recordPlatformExpense = exports.processDriverWithdrawal = exports.processDriverAppRentalCharge = exports.processTripSettlement = exports.processCustomerRefund = exports.processCustomerTopUp = void 0;
const crypto = __importStar(require("crypto"));
const https_1 = require("firebase-functions/v2/https");
const params_1 = require("firebase-functions/params");
const rbac_1 = require("./rbac");
const midtransIrisApiKey = (0, params_1.defineSecret)('MIDTRANS_IRIS_API_KEY');
const REGION = 'asia-southeast1';
const SUSPICIOUS_AMOUNT_THRESHOLD = 5_000_000;
function assertPositiveAmount(val, label) {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0 || num > 500_000_000) {
        throw new https_1.HttpsError('invalid-argument', `${label} harus berupa angka positif yang valid.`);
    }
    return Math.round(num);
}
function assertIdempotencyKey(raw) {
    const key = typeof raw === 'string' ? raw.trim() : '';
    if (!key || key.length < 8 || key.length > 128 || !/^[a-zA-Z0-9_\-:]+$/.test(key)) {
        throw new https_1.HttpsError('invalid-argument', 'idempotencyKey wajib diisi untuk mencegah transaksi ganda.');
    }
    return key;
}
exports.processCustomerTopUp = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'finance_admin']);
    const customerId = String(request.data?.customerId ?? '').trim();
    const amount = assertPositiveAmount(request.data?.amount, 'Nominal Top Up');
    const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);
    const channel = String(request.data?.channel ?? 'digital_transfer').slice(0, 60);
    if (!customerId) {
        throw new https_1.HttpsError('invalid-argument', 'customerId wajib diisi.');
    }
    const walletRef = rbac_1.db.collection('customer_wallets').doc(customerId);
    const idemRef = rbac_1.db.collection('wallet_idempotency').doc(idempotencyKey);
    const txRef = rbac_1.db.collection('wallet_transactions').doc();
    const paymentRef = rbac_1.db.collection('payments').doc();
    const isSuspicious = amount >= SUSPICIOUS_AMOUNT_THRESHOLD;
    await rbac_1.db.runTransaction(async (tx) => {
        const idemSnap = await tx.get(idemRef);
        if (idemSnap.exists) {
            throw new https_1.HttpsError('already-exists', 'Transaksi Top Up dengan idempotencyKey ini sudah diproses.');
        }
        const walletSnap = await tx.get(walletRef);
        const current = (walletSnap.data() ?? {});
        const nextBalance = (current.balance ?? 0) + amount;
        tx.set(idemRef, {
            operation: 'customer_top_up',
            actorUid: adminCtx.uid,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(walletRef, {
            customerId,
            balance: nextBalance,
            totalTopUp: (current.totalTopUp ?? 0) + amount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(txRef, {
            walletType: 'customer',
            ownerId: customerId,
            txType: 'top_up',
            amount,
            status: 'completed',
            orderRef: `TOPUP-${idempotencyKey.slice(0, 12)}`,
            channel,
            idempotencyKey,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(paymentRef, {
            orderRef: `TOPUP-${idempotencyKey.slice(0, 12)}`,
            customerId,
            method: channel,
            amount,
            status: isSuspicious ? 'flagged' : 'settled',
            isDuplicateSuspected: false,
            isSuspicious,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        if (isSuspicious) {
            tx.set(rbac_1.db.collection('ai_security_events').doc(), {
                eventType: 'abnormal_transaction',
                targetId: customerId,
                riskScore: 78,
                priority: 'high',
                evidence: `Top Up nominal besar Rp${amount.toLocaleString('id-ID')} via ${channel}`,
                recommendation: 'Verifikasi manual sumber dana oleh Finance / Security Admin.',
                humanReviewRequired: true,
                status: 'pending_human_review',
                createdAt: rbac_1.FieldValue.serverTimestamp(),
            });
        }
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: 'customer_wallet_top_up',
        targetCollection: 'customer_wallets',
        targetId: customerId,
        metadata: { amount, idempotencyKey, channel },
    });
    return { ok: true, txId: txRef.id, suspiciousFlagged: isSuspicious };
});
exports.processCustomerRefund = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'finance_admin']);
    const customerId = String(request.data?.customerId ?? '').trim();
    const orderRef = String(request.data?.orderRef ?? '').trim();
    const reason = String(request.data?.reason ?? 'Pengembalian dana resmi').slice(0, 300);
    const amount = assertPositiveAmount(request.data?.amount, 'Nominal Refund');
    const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);
    if (!customerId || !orderRef) {
        throw new https_1.HttpsError('invalid-argument', 'customerId dan orderRef wajib diisi.');
    }
    const platformRef = rbac_1.db.collection('platform_wallets').doc('main');
    const custRef = rbac_1.db.collection('customer_wallets').doc(customerId);
    const idemRef = rbac_1.db.collection('wallet_idempotency').doc(idempotencyKey);
    const refundRef = rbac_1.db.collection('refunds').doc();
    await rbac_1.db.runTransaction(async (tx) => {
        const idemSnap = await tx.get(idemRef);
        if (idemSnap.exists) {
            throw new https_1.HttpsError('already-exists', 'Refund ini sudah diproses sebelumnya.');
        }
        const platformSnap = await tx.get(platformRef);
        const pData = (platformSnap.data() ?? {});
        const avail = pData.availableBalance ?? 0;
        if (avail < amount) {
            throw new https_1.HttpsError('failed-precondition', 'Saldo tersedia Platform Wallet tidak mencukupi untuk refund.');
        }
        const custSnap = await tx.get(custRef);
        const cData = (custSnap.data() ?? {});
        tx.set(idemRef, {
            operation: 'customer_refund',
            actorUid: adminCtx.uid,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(platformRef, {
            balance: (pData.balance ?? 0) - amount,
            availableBalance: avail - amount,
            totalOutflow: (pData.totalOutflow ?? 0) + amount,
            totalRefunds: (pData.totalRefunds ?? 0) + amount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(custRef, {
            customerId,
            balance: (cData.balance ?? 0) + amount,
            totalRefunded: (cData.totalRefunded ?? 0) + amount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(refundRef, {
            customerId,
            orderRef,
            amount,
            reason,
            status: 'completed',
            processedBy: adminCtx.uid,
            idempotencyKey,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('platform_wallet_transactions').doc(), {
            txId: `PWT-${Date.now()}`,
            source: 'platform_wallet:main',
            destination: `customer_wallet:${customerId}`,
            amount,
            type: 'refund',
            status: 'completed',
            orderRef,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('wallet_transactions').doc(), {
            walletType: 'customer',
            ownerId: customerId,
            txType: 'refund',
            amount,
            status: 'completed',
            orderRef,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: 'process_customer_refund',
        targetCollection: 'refunds',
        targetId: refundRef.id,
        metadata: { customerId, orderRef, amount, reason },
    });
    return { ok: true, refundId: refundRef.id };
});
exports.processTripSettlement = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'finance_admin', 'operational_admin']);
    const orderRef = String(request.data?.orderRef ?? '').trim();
    const customerId = String(request.data?.customerId ?? '').trim();
    const driverId = String(request.data?.driverId ?? '').trim();
    const paymentMethod = request.data?.paymentMethod === 'cash' ? 'cash' : 'digital_wallet';
    const grossFare = assertPositiveAmount(request.data?.grossFare, 'Tarif Perjalanan');
    const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);
    if (!orderRef || !customerId || !driverId) {
        throw new https_1.HttpsError('invalid-argument', 'orderRef, customerId, dan driverId wajib diisi.');
    }
    const pricingSnap = await rbac_1.db.collection('pricing_settings').doc('default').get();
    const pricing = (pricingSnap.data() ?? {});
    const commissionPct = typeof pricing.commissionPercent === 'number' ? pricing.commissionPercent : 15;
    const serviceFeeFlat = typeof pricing.serviceFeeFlat === 'number' ? pricing.serviceFeeFlat : 2000;
    const commissionAmount = Math.round((grossFare * commissionPct) / 100);
    const serviceFeeAmount = Math.min(serviceFeeFlat, Math.max(0, grossFare - commissionAmount));
    const driverNetAmount = Math.max(0, grossFare - commissionAmount - serviceFeeAmount);
    const platformTotalCut = commissionAmount + serviceFeeAmount;
    const idemRef = rbac_1.db.collection('wallet_idempotency').doc(idempotencyKey);
    const platformRef = rbac_1.db.collection('platform_wallets').doc('main');
    const custRef = rbac_1.db.collection('customer_wallets').doc(customerId);
    const drvRef = rbac_1.db.collection('driver_wallets').doc(driverId);
    await rbac_1.db.runTransaction(async (tx) => {
        const idemSnap = await tx.get(idemRef);
        if (idemSnap.exists) {
            throw new https_1.HttpsError('already-exists', 'Settlement order ini sudah dijalankan sebelumnya (anti-duplikasi).');
        }
        const [pSnap, cSnap, dSnap] = await Promise.all([tx.get(platformRef), tx.get(custRef), tx.get(drvRef)]);
        const pData = (pSnap.data() ?? {});
        const cData = (cSnap.data() ?? {});
        const dData = (dSnap.data() ?? {});
        if (paymentMethod === 'digital_wallet' && (cData.balance ?? 0) < grossFare) {
            throw new https_1.HttpsError('failed-precondition', 'Saldo Customer Wallet tidak mencukupi untuk pembayaran digital.');
        }
        if (paymentMethod === 'cash' && (dData.availableBalance ?? 0) < platformTotalCut) {
            throw new https_1.HttpsError('failed-precondition', 'Saldo Driver Wallet tidak cukup untuk potongan komisi pembayaran tunai.');
        }
        tx.set(idemRef, {
            operation: 'trip_settlement',
            orderRef,
            actorUid: adminCtx.uid,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        if (paymentMethod === 'digital_wallet') {
            tx.set(custRef, {
                customerId,
                balance: (cData.balance ?? 0) - grossFare,
                totalSpent: (cData.totalSpent ?? 0) + grossFare,
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            }, { merge: true });
            tx.set(rbac_1.db.collection('wallet_transactions').doc(), {
                walletType: 'customer',
                ownerId: customerId,
                txType: 'payment',
                amount: grossFare,
                status: 'completed',
                orderRef,
                createdAt: rbac_1.FieldValue.serverTimestamp(),
            });
        }
        const nextDriverBal = paymentMethod === 'digital_wallet'
            ? (dData.availableBalance ?? 0) + driverNetAmount
            : (dData.availableBalance ?? 0) - platformTotalCut;
        tx.set(drvRef, {
            driverId,
            availableBalance: nextDriverBal,
            heldBalance: 0,
            totalEarnings: (dData.totalEarnings ?? 0) + driverNetAmount,
            totalCommissions: (dData.totalCommissions ?? 0) + commissionAmount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(platformRef, {
            balance: (pData.balance ?? 0) + platformTotalCut,
            availableBalance: (pData.availableBalance ?? 0) + platformTotalCut,
            totalInflow: (pData.totalInflow ?? 0) + platformTotalCut,
            tripCommissionRevenue: (pData.tripCommissionRevenue ?? 0) + commissionAmount,
            serviceFeeRevenue: (pData.serviceFeeRevenue ?? 0) + serviceFeeAmount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(rbac_1.db.collection('commissions').doc(), {
            orderRef,
            driverId,
            grossFare,
            commissionAmount,
            serviceFeeAmount,
            driverNetAmount,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('payments').doc(), {
            orderRef,
            customerId,
            driverId,
            method: paymentMethod,
            amount: grossFare,
            status: 'settled',
            isDuplicateSuspected: false,
            isSuspicious: grossFare >= SUSPICIOUS_AMOUNT_THRESHOLD,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('platform_wallet_transactions').doc(), {
            txId: `PWT-COM-${Date.now()}`,
            source: `trip:${orderRef}`,
            destination: 'platform_wallet:main',
            amount: commissionAmount,
            type: 'trip_commission',
            status: 'completed',
            orderRef,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('platform_wallet_transactions').doc(), {
            txId: `PWT-FEE-${Date.now()}`,
            source: `trip:${orderRef}`,
            destination: 'platform_wallet:main',
            amount: serviceFeeAmount,
            type: 'service_fee',
            status: 'completed',
            orderRef,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('wallet_transactions').doc(), {
            walletType: 'driver',
            ownerId: driverId,
            txType: 'trip_earning',
            amount: driverNetAmount,
            status: 'completed',
            orderRef,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: 'process_trip_settlement',
        targetCollection: 'payments',
        targetId: orderRef,
        metadata: { grossFare, commissionAmount, serviceFeeAmount, driverNetAmount, paymentMethod },
    });
    return { ok: true, commissionAmount, serviceFeeAmount, driverNetAmount };
});
exports.processDriverAppRentalCharge = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'finance_admin']);
    const driverId = String(request.data?.driverId ?? '').trim();
    const amount = assertPositiveAmount(request.data?.amount, 'Biaya Sewa Aplikasi');
    const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);
    if (!driverId) {
        throw new https_1.HttpsError('invalid-argument', 'driverId wajib diisi.');
    }
    const idemRef = rbac_1.db.collection('wallet_idempotency').doc(idempotencyKey);
    const drvRef = rbac_1.db.collection('driver_wallets').doc(driverId);
    const platformRef = rbac_1.db.collection('platform_wallets').doc('main');
    await rbac_1.db.runTransaction(async (tx) => {
        if ((await tx.get(idemRef)).exists) {
            throw new https_1.HttpsError('already-exists', 'Penagihan sewa aplikasi ini sudah diproses.');
        }
        const [dSnap, pSnap] = await Promise.all([tx.get(drvRef), tx.get(platformRef)]);
        const dData = (dSnap.data() ?? {});
        const pData = (pSnap.data() ?? {});
        if ((dData.availableBalance ?? 0) < amount) {
            throw new https_1.HttpsError('failed-precondition', 'Saldo tersedia Driver tidak mencukupi untuk biaya sewa aplikasi.');
        }
        tx.set(idemRef, {
            operation: 'driver_app_rental',
            actorUid: adminCtx.uid,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(drvRef, {
            driverId,
            availableBalance: (dData.availableBalance ?? 0) - amount,
            totalRentalFees: (dData.totalRentalFees ?? 0) + amount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(platformRef, {
            balance: (pData.balance ?? 0) + amount,
            availableBalance: (pData.availableBalance ?? 0) + amount,
            totalInflow: (pData.totalInflow ?? 0) + amount,
            driverRentalRevenue: (pData.driverRentalRevenue ?? 0) + amount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(rbac_1.db.collection('platform_wallet_transactions').doc(), {
            txId: `PWT-RNT-${Date.now()}`,
            source: `driver_wallet:${driverId}`,
            destination: 'platform_wallet:main',
            amount,
            type: 'driver_rental',
            status: 'completed',
            orderRef: `RENTAL-${idempotencyKey.slice(0, 12)}`,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('wallet_transactions').doc(), {
            walletType: 'driver',
            ownerId: driverId,
            txType: 'rental_fee',
            amount,
            status: 'completed',
            orderRef: `RENTAL-${idempotencyKey.slice(0, 12)}`,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: 'charge_driver_app_rental',
        targetCollection: 'driver_wallets',
        targetId: driverId,
        metadata: { amount, idempotencyKey },
    });
    return { ok: true };
});
exports.processDriverWithdrawal = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'finance_admin']);
    const withdrawalId = String(request.data?.withdrawalId ?? '').trim();
    const decision = request.data?.decision === 'reject' ? 'rejected' : 'paid';
    const note = String(request.data?.note ?? '').slice(0, 300);
    if (!withdrawalId) {
        throw new https_1.HttpsError('invalid-argument', 'withdrawalId wajib diisi.');
    }
    const wRef = rbac_1.db.collection('withdrawals').doc(withdrawalId);
    await rbac_1.db.runTransaction(async (tx) => {
        const wSnap = await tx.get(wRef);
        if (!wSnap.exists) {
            throw new https_1.HttpsError('not-found', 'Data permintaan penarikan tidak ditemukan.');
        }
        const wData = wSnap.data();
        if (wData.status !== 'pending' && wData.status !== 'approved') {
            throw new https_1.HttpsError('failed-precondition', 'Permintaan penarikan sudah selesai diproses sebelumnya.');
        }
        const drvRef = rbac_1.db.collection('driver_wallets').doc(wData.driverId);
        const dSnap = await tx.get(drvRef);
        const dData = (dSnap.data() ?? {});
        if (decision === 'paid') {
            const held = dData.heldBalance ?? 0;
            const avail = dData.availableBalance ?? 0;
            if (held >= wData.amount) {
                tx.set(drvRef, {
                    heldBalance: held - wData.amount,
                    totalWithdrawn: (dData.totalWithdrawn ?? 0) + wData.amount,
                    updatedAt: rbac_1.FieldValue.serverTimestamp(),
                }, { merge: true });
            }
            else if (avail >= wData.amount) {
                tx.set(drvRef, {
                    availableBalance: avail - wData.amount,
                    totalWithdrawn: (dData.totalWithdrawn ?? 0) + wData.amount,
                    updatedAt: rbac_1.FieldValue.serverTimestamp(),
                }, { merge: true });
            }
            else {
                throw new https_1.HttpsError('failed-precondition', 'Saldo Driver tidak mencukupi untuk pencairan dana.');
            }
        }
        else if ((dData.heldBalance ?? 0) >= wData.amount) {
            // Kembalikan saldo tertahan ke saldo tersedia jika penarikan ditolak
            tx.set(drvRef, {
                heldBalance: (dData.heldBalance ?? 0) - wData.amount,
                availableBalance: (dData.availableBalance ?? 0) + wData.amount,
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            }, { merge: true });
        }
        tx.update(wRef, {
            status: decision,
            processedBy: adminCtx.uid,
            adminNote: note,
            processedAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(rbac_1.db.collection('wallet_transactions').doc(), {
            walletType: 'driver',
            ownerId: wData.driverId,
            txType: 'withdrawal',
            amount: wData.amount,
            status: decision === 'paid' ? 'completed' : 'rejected',
            orderRef: `WD-${withdrawalId.slice(0, 12)}`,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: `withdrawal_${decision}`,
        targetCollection: 'withdrawals',
        targetId: withdrawalId,
        metadata: { note },
    });
    return { ok: true, status: decision };
});
exports.recordPlatformExpense = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'finance_admin']);
    const amount = assertPositiveAmount(request.data?.amount, 'Nominal Pengeluaran');
    const description = String(request.data?.description ?? '').trim().slice(0, 240);
    const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);
    if (description.length < 4) {
        throw new https_1.HttpsError('invalid-argument', 'Deskripsi pengeluaran operasional minimal 4 karakter.');
    }
    const idemRef = rbac_1.db.collection('wallet_idempotency').doc(idempotencyKey);
    const platformRef = rbac_1.db.collection('platform_wallets').doc('main');
    await rbac_1.db.runTransaction(async (tx) => {
        if ((await tx.get(idemRef)).exists) {
            throw new https_1.HttpsError('already-exists', 'Pengeluaran ini sudah dicatat.');
        }
        const pSnap = await tx.get(platformRef);
        const pData = (pSnap.data() ?? {});
        const avail = pData.availableBalance ?? 0;
        if (avail < amount) {
            throw new https_1.HttpsError('failed-precondition', 'Saldo tersedia Platform Wallet tidak cukup.');
        }
        tx.set(idemRef, {
            operation: 'platform_expense',
            actorUid: adminCtx.uid,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(platformRef, {
            balance: (pData.balance ?? 0) - amount,
            availableBalance: avail - amount,
            totalOutflow: (pData.totalOutflow ?? 0) + amount,
            operationalExpenses: (pData.operationalExpenses ?? 0) + amount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        }, { merge: true });
        tx.set(rbac_1.db.collection('platform_wallet_transactions').doc(), {
            txId: `PWT-EXP-${Date.now()}`,
            source: 'platform_wallet:main',
            destination: `expense:${description.slice(0, 60)}`,
            amount,
            type: 'operational_expense',
            status: 'completed',
            orderRef: `EXP-${idempotencyKey.slice(0, 12)}`,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
    });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: 'record_platform_expense',
        targetCollection: 'platform_wallets',
        targetId: 'main',
        metadata: { amount, description },
    });
    return { ok: true };
});
exports.reconcileFinancialLedgers = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const adminCtx = await (0, rbac_1.requireAdminRole)(request, ['super_admin', 'finance_admin']);
    const [platformSnap, pwtSnap, paymentsSnap] = await Promise.all([
        rbac_1.db.collection('platform_wallets').doc('main').get(),
        rbac_1.db.collection('platform_wallet_transactions').orderBy('createdAt', 'desc').limit(500).get(),
        rbac_1.db.collection('payments').orderBy('createdAt', 'desc').limit(500).get(),
    ]);
    let ledgerInflow = 0;
    let ledgerOutflow = 0;
    pwtSnap.forEach((d) => {
        const row = d.data();
        const amt = Number(row.amount ?? 0);
        if (row.type === 'operational_expense' || row.type === 'refund') {
            ledgerOutflow += amt;
        }
        else {
            ledgerInflow += amt;
        }
    });
    const seenOrders = new Map();
    let duplicateSuspectedCount = 0;
    let suspiciousCount = 0;
    paymentsSnap.forEach((d) => {
        const row = d.data();
        if (row.orderRef) {
            const cnt = (seenOrders.get(row.orderRef) ?? 0) + 1;
            seenOrders.set(row.orderRef, cnt);
            if (cnt > 1)
                duplicateSuspectedCount += 1;
        }
        if (row.isSuspicious)
            suspiciousCount += 1;
    });
    const pData = (platformSnap.data() ?? {});
    const recordedBalance = Number(pData.balance ?? 0);
    const netLedgerBalance = ledgerInflow - ledgerOutflow;
    const discrepancy = recordedBalance - netLedgerBalance;
    await rbac_1.db.collection('platform_wallets').doc('main').set({
        lastReconciledAt: rbac_1.FieldValue.serverTimestamp(),
        lastReconciledBy: adminCtx.uid,
        lastDiscrepancy: discrepancy,
    }, { merge: true });
    await (0, rbac_1.writeAdminAuditLog)({
        actorUid: adminCtx.uid,
        actorRole: adminCtx.role,
        action: 'reconcile_financial_ledgers',
        targetCollection: 'platform_wallets',
        targetId: 'main',
        metadata: {
            recordedBalance,
            netLedgerBalance,
            discrepancy,
            duplicateSuspectedCount,
            suspiciousCount,
        },
    });
    return {
        ok: true,
        recordedBalance,
        netLedgerBalance,
        discrepancy,
        duplicateSuspectedCount,
        suspiciousCount,
        scannedTransactions: pwtSnap.size,
    };
});
const MIN_DRIVER_WITHDRAWAL = 10_000;
const DEFAULT_IRIS_BASE_URL = 'https://app.sandbox.midtrans.com/iris/api/v1';
const BANK_CODE_MAP = {
    bca: 'bca',
    'bank central asia': 'bca',
    bri: 'bri',
    'bank rakyat indonesia': 'bri',
    mandiri: 'mandiri',
    'bank mandiri': 'mandiri',
    bni: 'bni',
    'bank negara indonesia': 'bni',
    cimb: 'cimb',
    'cimb niaga': 'cimb',
    permata: 'permata',
    'bank permata': 'permata',
    danamon: 'danamon',
    'bank danamon': 'danamon',
    bsi: 'bsi',
    'bank syariah indonesia': 'bsi',
    btn: 'btn',
    'bank btn': 'btn',
    jago: 'jago',
    'bank jago': 'jago',
    seabank: 'seabank',
    'sea bank': 'seabank',
    neo: 'neo',
    'bank neo': 'neo',
    'bank neo commerce': 'neo',
    bnc: 'neo',
    ocbc: 'ocbc',
    'ocbc nisp': 'ocbc',
    panin: 'panin',
    'bank panin': 'panin',
    mega: 'mega',
    'bank mega': 'mega',
    maybank: 'maybank',
    bukopin: 'bukopin',
    'kb bukopin': 'bukopin',
    sinarmas: 'sinarmas',
    'bank sinarmas': 'sinarmas',
    btpn: 'btpn',
    jenius: 'btpn',
    smbc: 'btpn',
    muamalat: 'muamalat',
    'bank muamalat': 'muamalat',
    gopay: 'gopay',
    ovo: 'ovo',
    dana: 'dana',
    shopeepay: 'shopeepay',
    linkaja: 'linkaja',
};
function resolveMidtransBankCode(rawBankName) {
    const cleaned = rawBankName.trim().toLowerCase().replace(/\s+/g, ' ');
    if (!cleaned)
        return '';
    if (BANK_CODE_MAP[cleaned])
        return BANK_CODE_MAP[cleaned];
    const stripped = cleaned.replace(/^bank\s+/, '').trim();
    if (BANK_CODE_MAP[stripped])
        return BANK_CODE_MAP[stripped];
    const firstToken = stripped.split(' ')[0] || '';
    if (BANK_CODE_MAP[firstToken])
        return BANK_CODE_MAP[firstToken];
    return '';
}
function getIrisBaseUrl() {
    const envUrl = (process.env.MIDTRANS_IRIS_BASE_URL || '').trim().replace(/\/+$/, '');
    return envUrl || DEFAULT_IRIS_BASE_URL;
}
function buildBasicAuthHeader(apiKey) {
    return `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`;
}
async function callMidtransIrisDisbursement(params) {
    const apiKey = (midtransIrisApiKey.value() || process.env.MIDTRANS_IRIS_API_KEY || '').trim();
    if (!apiKey) {
        return {
            outcome: 'failed',
            failureReason: 'MIDTRANS_IRIS_API_KEY belum dikonfigurasi di environment Cloud Functions. Saldo Anda dikembalikan utuh.',
        };
    }
    const baseUrl = getIrisBaseUrl();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
        const res = await fetch(`${baseUrl}/payouts`, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                Authorization: buildBasicAuthHeader(apiKey),
            },
            body: JSON.stringify({
                payouts: [
                    {
                        beneficiary_name: params.bankAccountHolder,
                        beneficiary_account: params.bankAccountNumber,
                        beneficiary_bank: params.bankCode,
                        beneficiary_email: params.beneficiaryEmail,
                        amount: String(params.amount),
                        notes: `Penarikan saldo driver JIVLAY ${params.withdrawalId}`,
                    },
                ],
            }),
            signal: controller.signal,
        });
        const rawText = await res.text();
        let body = {};
        try {
            body = JSON.parse(rawText);
        }
        catch {
            body = {};
        }
        if (!res.ok) {
            const errorDetail = body.error_message ||
                (Array.isArray(body.errors)
                    ? body.errors.join(', ')
                    : body.errors
                        ? Object.values(body.errors).flat().join(', ')
                        : '') ||
                `HTTP ${res.status}`;
            return {
                outcome: 'failed',
                failureReason: `Midtrans Iris menolak penarikan: ${errorDetail}`.slice(0, 400),
            };
        }
        const payout = Array.isArray(body.payouts) ? body.payouts[0] : undefined;
        const referenceNo = String(payout?.reference_no || '').trim();
        let irisStatus = String(payout?.status || '').trim().toLowerCase();
        if (!payout || !referenceNo || irisStatus === 'failed' || irisStatus === 'rejected') {
            return {
                outcome: 'failed',
                referenceNo: referenceNo || undefined,
                irisStatus: irisStatus || 'failed',
                failureReason: String(payout?.error_message || body.error_message || 'Disbursement ditolak oleh Midtrans Iris.').slice(0, 400),
            };
        }
        // Auto-approve when creator returned 'queued' and an approver key is configured
        const approverKey = (process.env.MIDTRANS_IRIS_APPROVER_KEY || '').trim();
        if (irisStatus === 'queued' && approverKey) {
            try {
                const approveRes = await fetch(`${baseUrl}/payouts/approve`, {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        Authorization: buildBasicAuthHeader(approverKey),
                    },
                    body: JSON.stringify({ reference_nos: [referenceNo] }),
                    signal: controller.signal,
                });
                if (approveRes.ok) {
                    const approveData = (await approveRes.json().catch(() => ({})));
                    if (approveData.status) {
                        irisStatus = String(approveData.status).toLowerCase();
                    }
                    else {
                        irisStatus = 'processed';
                    }
                }
            }
            catch {
                // Keep queued -> processing; webhook will finalize when Iris finishes
            }
        }
        if (irisStatus === 'completed' || irisStatus === 'processed' || irisStatus === 'ok') {
            return {
                outcome: 'completed',
                referenceNo,
                irisStatus,
            };
        }
        return {
            outcome: 'processing',
            referenceNo,
            irisStatus: irisStatus || 'queued',
        };
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const reason = msg.toLowerCase().includes('abort')
            ? 'Koneksi ke Midtrans Iris timeout. Saldo Anda dikembalikan utuh.'
            : `Gagal menghubungi Midtrans Iris: ${msg}`.slice(0, 400);
        return {
            outcome: 'failed',
            failureReason: reason,
        };
    }
    finally {
        clearTimeout(timer);
    }
}
async function finalizeWithdrawalInTransaction(params) {
    const wdRef = rbac_1.db.collection('withdrawals').doc(params.withdrawalId);
    const walletRef = rbac_1.db.collection('driver_wallets').doc(params.driverId);
    const lockRef = rbac_1.db.collection('withdrawal_locks').doc(params.driverId);
    await rbac_1.db.runTransaction(async (tx) => {
        const wdSnap = await tx.get(wdRef);
        if (!wdSnap.exists)
            return;
        const wdData = wdSnap.data();
        if (wdData.status !== 'processing') {
            // Already finalized (idempotent)
            return;
        }
        const walletSnap = await tx.get(walletRef);
        const wData = (walletSnap.data() ?? {});
        const currentAvail = Number(wData.availableBalance ?? 0);
        const currentHeld = Number(wData.heldBalance ?? 0);
        const currentWithdrawn = Number(wData.totalWithdrawn ?? 0);
        const reservedAmount = Number(wdData.amount ?? params.amount);
        if (params.outcome === 'processing') {
            tx.update(wdRef, {
                ...(params.referenceNo ? { irisReferenceNo: params.referenceNo } : {}),
                ...(params.irisStatus ? { irisStatus: params.irisStatus } : {}),
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            });
            return;
        }
        if (params.outcome === 'completed') {
            const nextHeld = Math.max(0, currentHeld - reservedAmount);
            tx.set(walletRef, {
                driverId: params.driverId,
                heldBalance: nextHeld,
                totalWithdrawn: currentWithdrawn + reservedAmount,
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            }, { merge: true });
            tx.update(wdRef, {
                status: 'completed',
                balanceReserved: false,
                ...(params.referenceNo ? { irisReferenceNo: params.referenceNo } : {}),
                ...(params.irisStatus ? { irisStatus: params.irisStatus } : {}),
                completedAt: rbac_1.FieldValue.serverTimestamp(),
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            });
            tx.delete(lockRef);
            tx.set(rbac_1.db.collection('wallet_transactions').doc(`${params.withdrawalId}_withdraw_completed`), {
                walletType: 'driver',
                ownerId: params.driverId,
                txType: 'withdrawal',
                amount: reservedAmount,
                status: 'completed',
                orderRef: params.withdrawalId,
                provider: 'midtrans_iris',
                irisReferenceNo: params.referenceNo || '',
                bankName: params.bankName,
                bankAccountNumber: params.bankAccountNumber,
                bankAccountHolder: params.bankAccountHolder,
                description: `Penarikan otomatis Midtrans Iris berhasil ke ${params.bankName} (${params.bankAccountNumber})`,
                createdAt: rbac_1.FieldValue.serverTimestamp(),
            });
        }
        else {
            const refund = wdData.balanceReserved ? reservedAmount : 0;
            const nextHeld = Math.max(0, currentHeld - refund);
            const nextAvail = currentAvail + refund;
            if (refund > 0) {
                tx.set(walletRef, {
                    driverId: params.driverId,
                    availableBalance: nextAvail,
                    heldBalance: nextHeld,
                    updatedAt: rbac_1.FieldValue.serverTimestamp(),
                }, { merge: true });
            }
            const reason = String(params.failureReason || 'Penarikan otomatis gagal diproses Midtrans Iris.').slice(0, 400);
            tx.update(wdRef, {
                status: 'failed',
                balanceReserved: false,
                failureReason: reason,
                ...(params.referenceNo ? { irisReferenceNo: params.referenceNo } : {}),
                ...(params.irisStatus ? { irisStatus: params.irisStatus } : {}),
                failedAt: rbac_1.FieldValue.serverTimestamp(),
                updatedAt: rbac_1.FieldValue.serverTimestamp(),
            });
            tx.delete(lockRef);
            tx.set(rbac_1.db.collection('wallet_transactions').doc(`${params.withdrawalId}_withdraw_failed`), {
                walletType: 'driver',
                ownerId: params.driverId,
                txType: 'withdrawal_refund',
                amount: reservedAmount,
                status: 'failed',
                orderRef: params.withdrawalId,
                provider: 'midtrans_iris',
                reason,
                bankName: params.bankName,
                bankAccountNumber: params.bankAccountNumber,
                bankAccountHolder: params.bankAccountHolder,
                description: `Pengembalian saldo otomatis (gagal Midtrans Iris): ${reason.slice(0, 180)}`,
                createdAt: rbac_1.FieldValue.serverTimestamp(),
            });
        }
    });
}
exports.initiateDriverAutoWithdrawal = (0, https_1.onCall)({ region: REGION, secrets: [midtransIrisApiKey] }, async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
        throw new https_1.HttpsError('unauthenticated', 'Autentikasi Firebase diperlukan untuk menarik saldo.');
    }
    const rawAmount = Number(request.data?.amount);
    if (!Number.isFinite(rawAmount) || rawAmount < MIN_DRIVER_WITHDRAWAL) {
        throw new https_1.HttpsError('invalid-argument', 'Minimal penarikan saldo adalah Rp 10.000.');
    }
    const amount = Math.round(rawAmount);
    if (amount > 500_000_000) {
        throw new https_1.HttpsError('invalid-argument', 'Nominal penarikan melebihi batas sistem.');
    }
    const [driverSnap, privateSnap] = await Promise.all([
        rbac_1.db.collection('drivers').doc(uid).get(),
        rbac_1.db.collection('drivers').doc(uid).collection('private').doc('dokumen').get(),
    ]);
    const driverData = (driverSnap.data() ?? {});
    const privData = (privateSnap.data() ?? {});
    const bankName = String(privData.bankName || '').trim();
    const bankAccountNumber = String(privData.bankAccountNumber || '').replace(/[^\d]/g, '').trim();
    const bankAccountHolder = String(privData.bankAccountHolder || '').trim();
    if (!bankName || !bankAccountNumber || !bankAccountHolder) {
        throw new https_1.HttpsError('failed-precondition', 'Data rekening bank (Nama Bank, Nomor Rekening, dan Nama Pemilik) belum lengkap di Profil Driver.');
    }
    const bankCode = resolveMidtransBankCode(bankName);
    if (!bankCode) {
        throw new https_1.HttpsError('invalid-argument', `Bank "${bankName}" belum didukung untuk transfer otomatis Midtrans Iris. Periksa nama bank di Profil Driver.`);
    }
    const driverName = String(driverData.fullName || 'Mitra Driver').trim().slice(0, 100);
    const driverPhotoUrl = String(driverData.avatarUrl || '').trim();
    const beneficiaryEmail = String(request.auth?.token?.email || 'driver@jivlay.app').trim();
    const wdRef = rbac_1.db.collection('withdrawals').doc();
    const withdrawalId = wdRef.id;
    const walletRef = rbac_1.db.collection('driver_wallets').doc(uid);
    const lockRef = rbac_1.db.collection('withdrawal_locks').doc(uid);
    // Pre-check existing processing withdrawal outside lock to give immediate friendly message
    const existingProcessingSnap = await rbac_1.db
        .collection('withdrawals')
        .where('driverId', '==', uid)
        .where('status', '==', 'processing')
        .limit(1)
        .get();
    if (!existingProcessingSnap.empty) {
        throw new https_1.HttpsError('already-exists', 'Masih ada penarikan yang sedang diproses. Tunggu hingga selesai sebelum menarik saldo lagi.');
    }
    // Atomic reservation & lock creation (prevents race-condition double withdrawals)
    await rbac_1.db.runTransaction(async (tx) => {
        const lockSnap = await tx.get(lockRef);
        if (lockSnap.exists) {
            throw new https_1.HttpsError('already-exists', 'Masih ada penarikan yang sedang diproses. Tunggu hingga selesai sebelum menarik saldo lagi.');
        }
        const walletSnap = await tx.get(walletRef);
        if (!walletSnap.exists) {
            throw new https_1.HttpsError('failed-precondition', 'Dompet driver belum memiliki saldo tersedia.');
        }
        const wData = (walletSnap.data() ?? {});
        const availableBalance = Number(wData.availableBalance ?? 0);
        const heldBalance = Number(wData.heldBalance ?? 0);
        if (amount > availableBalance) {
            throw new https_1.HttpsError('failed-precondition', `Saldo tersedia (Rp ${availableBalance.toLocaleString('id-ID')}) tidak mencukupi untuk penarikan ini.`);
        }
        tx.set(lockRef, {
            driverId: uid,
            withdrawalId,
            amount,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.update(walletRef, {
            availableBalance: availableBalance - amount,
            heldBalance: heldBalance + amount,
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        });
        tx.set(wdRef, {
            driverId: uid,
            driverName,
            driverPhotoUrl,
            amount,
            bankName,
            bankCode,
            bankAccountNumber,
            bankAccountHolder,
            provider: 'midtrans_iris',
            status: 'processing',
            balanceReserved: true,
            deductedOnRequest: false,
            createdAt: rbac_1.FieldValue.serverTimestamp(),
            updatedAt: rbac_1.FieldValue.serverTimestamp(),
        });
    });
    // External HTTP disbursement to Midtrans Iris MUST run outside the Firestore transaction
    const irisResult = await callMidtransIrisDisbursement({
        withdrawalId,
        amount,
        bankCode,
        bankAccountNumber,
        bankAccountHolder,
        beneficiaryEmail,
    });
    await finalizeWithdrawalInTransaction({
        withdrawalId,
        driverId: uid,
        amount,
        bankName,
        bankAccountNumber,
        bankAccountHolder,
        outcome: irisResult.outcome,
        referenceNo: irisResult.referenceNo,
        irisStatus: irisResult.irisStatus,
        failureReason: irisResult.failureReason,
    });
    return {
        ok: irisResult.outcome !== 'failed',
        withdrawalId,
        status: irisResult.outcome,
        irisReferenceNo: irisResult.referenceNo || null,
        failureReason: irisResult.failureReason || null,
    };
});
function verifyIrisSignature(rawBody, headerSignature, merchantKey) {
    if (!headerSignature || !merchantKey)
        return false;
    const expected = crypto.createHash('sha512').update(rawBody + merchantKey).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(headerSignature.trim().toLowerCase(), 'utf8');
    if (a.length !== b.length)
        return false;
    return crypto.timingSafeEqual(a, b);
}
exports.midtransIrisWebhook = (0, https_1.onRequest)({ region: REGION }, async (req, res) => {
    if (req.method !== 'POST') {
        res.status(405).json({ ok: false, error: 'Method not allowed' });
        return;
    }
    const merchantKey = (process.env.MIDTRANS_IRIS_MERCHANT_KEY || '').trim();
    const signatureHeader = String(req.headers['x-signature'] || req.headers['iris-signature'] || '');
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
    if (!merchantKey || !verifyIrisSignature(rawBody, signatureHeader, merchantKey)) {
        res.status(401).json({ ok: false, error: 'Invalid webhook signature' });
        return;
    }
    const payload = (req.body ?? {});
    const referenceNo = String(payload.reference_no || '').trim();
    const rawStatus = String(payload.status || '').trim().toLowerCase();
    if (!referenceNo || !rawStatus) {
        res.status(400).json({ ok: false, error: 'Missing reference_no or status' });
        return;
    }
    const snap = await rbac_1.db
        .collection('withdrawals')
        .where('irisReferenceNo', '==', referenceNo)
        .limit(1)
        .get();
    if (snap.empty) {
        res.status(200).json({ ok: true, ignored: true });
        return;
    }
    const docSnap = snap.docs[0];
    const d = docSnap.data();
    if (d.status !== 'processing') {
        res.status(200).json({ ok: true, alreadyFinalized: true });
        return;
    }
    let outcome = 'processing';
    if (rawStatus === 'completed')
        outcome = 'completed';
    else if (rawStatus === 'failed' || rawStatus === 'rejected')
        outcome = 'failed';
    await finalizeWithdrawalInTransaction({
        withdrawalId: docSnap.id,
        driverId: String(d.driverId || ''),
        amount: Number(d.amount ?? 0),
        bankName: String(d.bankName || ''),
        bankAccountNumber: String(d.bankAccountNumber || ''),
        bankAccountHolder: String(d.bankAccountHolder || ''),
        outcome,
        referenceNo,
        irisStatus: rawStatus,
        failureReason: outcome === 'failed'
            ? String(payload.error_message || 'Transfer ditolak oleh Midtrans Iris. Saldo Anda dikembalikan utuh.')
            : undefined,
    });
    res.status(200).json({ ok: true, withdrawalId: docSnap.id, status: outcome });
});
//# sourceMappingURL=wallet.js.map