"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reconcileFinancialLedgers = exports.recordPlatformExpense = exports.processDriverWithdrawal = exports.processDriverAppRentalCharge = exports.processTripSettlement = exports.processCustomerRefund = exports.processCustomerTopUp = void 0;
const https_1 = require("firebase-functions/v2/https");
const rbac_1 = require("./rbac");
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
//# sourceMappingURL=wallet.js.map