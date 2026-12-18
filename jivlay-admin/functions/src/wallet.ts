import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { db, FieldValue, requireAdminRole, writeAdminAuditLog } from './rbac';

const REGION = 'asia-southeast1';
const SUSPICIOUS_AMOUNT_THRESHOLD = 5_000_000;

function assertPositiveAmount(val: unknown, label: string): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0 || num > 500_000_000) {
    throw new HttpsError('invalid-argument', `${label} harus berupa angka positif yang valid.`);
  }
  return Math.round(num);
}

function assertIdempotencyKey(raw: unknown): string {
  const key = typeof raw === 'string' ? raw.trim() : '';
  if (!key || key.length < 8 || key.length > 128 || !/^[a-zA-Z0-9_\-:]+$/.test(key)) {
    throw new HttpsError('invalid-argument', 'idempotencyKey wajib diisi untuk mencegah transaksi ganda.');
  }
  return key;
}

export const processCustomerTopUp = onCall({ region: REGION }, async (request) => {
  const adminCtx = await requireAdminRole(request, ['super_admin', 'finance_admin']);
  const customerId = String(request.data?.customerId ?? '').trim();
  const amount = assertPositiveAmount(request.data?.amount, 'Nominal Top Up');
  const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);
  const channel = String(request.data?.channel ?? 'digital_transfer').slice(0, 60);

  if (!customerId) {
    throw new HttpsError('invalid-argument', 'customerId wajib diisi.');
  }

  const walletRef = db.collection('customer_wallets').doc(customerId);
  const idemRef = db.collection('wallet_idempotency').doc(idempotencyKey);
  const txRef = db.collection('wallet_transactions').doc();
  const paymentRef = db.collection('payments').doc();
  const isSuspicious = amount >= SUSPICIOUS_AMOUNT_THRESHOLD;

  await db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      throw new HttpsError('already-exists', 'Transaksi Top Up dengan idempotencyKey ini sudah diproses.');
    }

    const walletSnap = await tx.get(walletRef);
    const current = (walletSnap.data() ?? {}) as { balance?: number; totalTopUp?: number };
    const nextBalance = (current.balance ?? 0) + amount;

    tx.set(idemRef, {
      operation: 'customer_top_up',
      actorUid: adminCtx.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      walletRef,
      {
        customerId,
        balance: nextBalance,
        totalTopUp: (current.totalTopUp ?? 0) + amount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(txRef, {
      walletType: 'customer',
      ownerId: customerId,
      txType: 'top_up',
      amount,
      status: 'completed',
      orderRef: `TOPUP-${idempotencyKey.slice(0, 12)}`,
      channel,
      idempotencyKey,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(paymentRef, {
      orderRef: `TOPUP-${idempotencyKey.slice(0, 12)}`,
      customerId,
      method: channel,
      amount,
      status: isSuspicious ? 'flagged' : 'settled',
      isDuplicateSuspected: false,
      isSuspicious,
      createdAt: FieldValue.serverTimestamp(),
    });

    if (isSuspicious) {
      tx.set(db.collection('ai_security_events').doc(), {
        eventType: 'abnormal_transaction',
        targetId: customerId,
        riskScore: 78,
        priority: 'high',
        evidence: `Top Up nominal besar Rp${amount.toLocaleString('id-ID')} via ${channel}`,
        recommendation: 'Verifikasi manual sumber dana oleh Finance / Security Admin.',
        humanReviewRequired: true,
        status: 'pending_human_review',
        createdAt: FieldValue.serverTimestamp(),
      });
    }
  });

  await writeAdminAuditLog({
    actorUid: adminCtx.uid,
    actorRole: adminCtx.role,
    action: 'customer_wallet_top_up',
    targetCollection: 'customer_wallets',
    targetId: customerId,
    metadata: { amount, idempotencyKey, channel },
  });

  return { ok: true, txId: txRef.id, suspiciousFlagged: isSuspicious };
});

export const processCustomerRefund = onCall({ region: REGION }, async (request) => {
  const adminCtx = await requireAdminRole(request, ['super_admin', 'finance_admin']);
  const customerId = String(request.data?.customerId ?? '').trim();
  const orderRef = String(request.data?.orderRef ?? '').trim();
  const reason = String(request.data?.reason ?? 'Pengembalian dana resmi').slice(0, 300);
  const amount = assertPositiveAmount(request.data?.amount, 'Nominal Refund');
  const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);

  if (!customerId || !orderRef) {
    throw new HttpsError('invalid-argument', 'customerId dan orderRef wajib diisi.');
  }

  const platformRef = db.collection('platform_wallets').doc('main');
  const custRef = db.collection('customer_wallets').doc(customerId);
  const idemRef = db.collection('wallet_idempotency').doc(idempotencyKey);
  const refundRef = db.collection('refunds').doc();

  await db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      throw new HttpsError('already-exists', 'Refund ini sudah diproses sebelumnya.');
    }

    const platformSnap = await tx.get(platformRef);
    const pData = (platformSnap.data() ?? {}) as { balance?: number; availableBalance?: number; totalOutflow?: number; totalRefunds?: number };
    const avail = pData.availableBalance ?? 0;
    if (avail < amount) {
      throw new HttpsError('failed-precondition', 'Saldo tersedia Platform Wallet tidak mencukupi untuk refund.');
    }

    const custSnap = await tx.get(custRef);
    const cData = (custSnap.data() ?? {}) as { balance?: number; totalRefunded?: number };

    tx.set(idemRef, {
      operation: 'customer_refund',
      actorUid: adminCtx.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      platformRef,
      {
        balance: (pData.balance ?? 0) - amount,
        availableBalance: avail - amount,
        totalOutflow: (pData.totalOutflow ?? 0) + amount,
        totalRefunds: (pData.totalRefunds ?? 0) + amount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      custRef,
      {
        customerId,
        balance: (cData.balance ?? 0) + amount,
        totalRefunded: (cData.totalRefunded ?? 0) + amount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(refundRef, {
      customerId,
      orderRef,
      amount,
      reason,
      status: 'completed',
      processedBy: adminCtx.uid,
      idempotencyKey,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('platform_wallet_transactions').doc(), {
      txId: `PWT-${Date.now()}`,
      source: 'platform_wallet:main',
      destination: `customer_wallet:${customerId}`,
      amount,
      type: 'refund',
      status: 'completed',
      orderRef,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('wallet_transactions').doc(), {
      walletType: 'customer',
      ownerId: customerId,
      txType: 'refund',
      amount,
      status: 'completed',
      orderRef,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAdminAuditLog({
    actorUid: adminCtx.uid,
    actorRole: adminCtx.role,
    action: 'process_customer_refund',
    targetCollection: 'refunds',
    targetId: refundRef.id,
    metadata: { customerId, orderRef, amount, reason },
  });

  return { ok: true, refundId: refundRef.id };
});

export const processTripSettlement = onCall({ region: REGION }, async (request) => {
  const adminCtx = await requireAdminRole(request, ['super_admin', 'finance_admin', 'operational_admin']);
  const orderRef = String(request.data?.orderRef ?? '').trim();
  const customerId = String(request.data?.customerId ?? '').trim();
  const driverId = String(request.data?.driverId ?? '').trim();
  const paymentMethod = request.data?.paymentMethod === 'cash' ? 'cash' : 'digital_wallet';
  const grossFare = assertPositiveAmount(request.data?.grossFare, 'Tarif Perjalanan');
  const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);

  if (!orderRef || !customerId || !driverId) {
    throw new HttpsError('invalid-argument', 'orderRef, customerId, dan driverId wajib diisi.');
  }

  const pricingSnap = await db.collection('pricing_settings').doc('default').get();
  const pricing = (pricingSnap.data() ?? {}) as { commissionPercent?: number; serviceFeeFlat?: number };
  const commissionPct = typeof pricing.commissionPercent === 'number' ? pricing.commissionPercent : 15;
  const serviceFeeFlat = typeof pricing.serviceFeeFlat === 'number' ? pricing.serviceFeeFlat : 2000;

  const commissionAmount = Math.round((grossFare * commissionPct) / 100);
  const serviceFeeAmount = Math.min(serviceFeeFlat, Math.max(0, grossFare - commissionAmount));
  const driverNetAmount = Math.max(0, grossFare - commissionAmount - serviceFeeAmount);
  const platformTotalCut = commissionAmount + serviceFeeAmount;

  const idemRef = db.collection('wallet_idempotency').doc(idempotencyKey);
  const platformRef = db.collection('platform_wallets').doc('main');
  const custRef = db.collection('customer_wallets').doc(customerId);
  const drvRef = db.collection('driver_wallets').doc(driverId);

  await db.runTransaction(async (tx) => {
    const idemSnap = await tx.get(idemRef);
    if (idemSnap.exists) {
      throw new HttpsError('already-exists', 'Settlement order ini sudah dijalankan sebelumnya (anti-duplikasi).');
    }

    const [pSnap, cSnap, dSnap] = await Promise.all([tx.get(platformRef), tx.get(custRef), tx.get(drvRef)]);
    const pData = (pSnap.data() ?? {}) as {
      balance?: number;
      availableBalance?: number;
      totalInflow?: number;
      tripCommissionRevenue?: number;
      serviceFeeRevenue?: number;
    };
    const cData = (cSnap.data() ?? {}) as { balance?: number; totalSpent?: number };
    const dData = (dSnap.data() ?? {}) as {
      availableBalance?: number;
      totalEarnings?: number;
      totalCommissions?: number;
    };

    if (paymentMethod === 'digital_wallet' && (cData.balance ?? 0) < grossFare) {
      throw new HttpsError('failed-precondition', 'Saldo Customer Wallet tidak mencukupi untuk pembayaran digital.');
    }
    if (paymentMethod === 'cash' && (dData.availableBalance ?? 0) < platformTotalCut) {
      throw new HttpsError('failed-precondition', 'Saldo Driver Wallet tidak cukup untuk potongan komisi pembayaran tunai.');
    }

    tx.set(idemRef, {
      operation: 'trip_settlement',
      orderRef,
      actorUid: adminCtx.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    if (paymentMethod === 'digital_wallet') {
      tx.set(
        custRef,
        {
          customerId,
          balance: (cData.balance ?? 0) - grossFare,
          totalSpent: (cData.totalSpent ?? 0) + grossFare,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      tx.set(db.collection('wallet_transactions').doc(), {
        walletType: 'customer',
        ownerId: customerId,
        txType: 'payment',
        amount: grossFare,
        status: 'completed',
        orderRef,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    const nextDriverBal =
      paymentMethod === 'digital_wallet'
        ? (dData.availableBalance ?? 0) + driverNetAmount
        : (dData.availableBalance ?? 0) - platformTotalCut;

    tx.set(
      drvRef,
      {
        driverId,
        availableBalance: nextDriverBal,
        heldBalance: 0,
        totalEarnings: (dData.totalEarnings ?? 0) + driverNetAmount,
        totalCommissions: (dData.totalCommissions ?? 0) + commissionAmount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      platformRef,
      {
        balance: (pData.balance ?? 0) + platformTotalCut,
        availableBalance: (pData.availableBalance ?? 0) + platformTotalCut,
        totalInflow: (pData.totalInflow ?? 0) + platformTotalCut,
        tripCommissionRevenue: (pData.tripCommissionRevenue ?? 0) + commissionAmount,
        serviceFeeRevenue: (pData.serviceFeeRevenue ?? 0) + serviceFeeAmount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(db.collection('commissions').doc(), {
      orderRef,
      driverId,
      grossFare,
      commissionAmount,
      serviceFeeAmount,
      driverNetAmount,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('payments').doc(), {
      orderRef,
      customerId,
      driverId,
      method: paymentMethod,
      amount: grossFare,
      status: 'settled',
      isDuplicateSuspected: false,
      isSuspicious: grossFare >= SUSPICIOUS_AMOUNT_THRESHOLD,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('platform_wallet_transactions').doc(), {
      txId: `PWT-COM-${Date.now()}`,
      source: `trip:${orderRef}`,
      destination: 'platform_wallet:main',
      amount: commissionAmount,
      type: 'trip_commission',
      status: 'completed',
      orderRef,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('platform_wallet_transactions').doc(), {
      txId: `PWT-FEE-${Date.now()}`,
      source: `trip:${orderRef}`,
      destination: 'platform_wallet:main',
      amount: serviceFeeAmount,
      type: 'service_fee',
      status: 'completed',
      orderRef,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('wallet_transactions').doc(), {
      walletType: 'driver',
      ownerId: driverId,
      txType: 'trip_earning',
      amount: driverNetAmount,
      status: 'completed',
      orderRef,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAdminAuditLog({
    actorUid: adminCtx.uid,
    actorRole: adminCtx.role,
    action: 'process_trip_settlement',
    targetCollection: 'payments',
    targetId: orderRef,
    metadata: { grossFare, commissionAmount, serviceFeeAmount, driverNetAmount, paymentMethod },
  });

  return { ok: true, commissionAmount, serviceFeeAmount, driverNetAmount };
});

export const processDriverAppRentalCharge = onCall({ region: REGION }, async (request) => {
  const adminCtx = await requireAdminRole(request, ['super_admin', 'finance_admin']);
  const driverId = String(request.data?.driverId ?? '').trim();
  const amount = assertPositiveAmount(request.data?.amount, 'Biaya Sewa Aplikasi');
  const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);

  if (!driverId) {
    throw new HttpsError('invalid-argument', 'driverId wajib diisi.');
  }

  const idemRef = db.collection('wallet_idempotency').doc(idempotencyKey);
  const drvRef = db.collection('driver_wallets').doc(driverId);
  const platformRef = db.collection('platform_wallets').doc('main');

  await db.runTransaction(async (tx) => {
    if ((await tx.get(idemRef)).exists) {
      throw new HttpsError('already-exists', 'Penagihan sewa aplikasi ini sudah diproses.');
    }
    const [dSnap, pSnap] = await Promise.all([tx.get(drvRef), tx.get(platformRef)]);
    const dData = (dSnap.data() ?? {}) as { availableBalance?: number; totalRentalFees?: number };
    const pData = (pSnap.data() ?? {}) as {
      balance?: number;
      availableBalance?: number;
      totalInflow?: number;
      driverRentalRevenue?: number;
    };

    if ((dData.availableBalance ?? 0) < amount) {
      throw new HttpsError('failed-precondition', 'Saldo tersedia Driver tidak mencukupi untuk biaya sewa aplikasi.');
    }

    tx.set(idemRef, {
      operation: 'driver_app_rental',
      actorUid: adminCtx.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      drvRef,
      {
        driverId,
        availableBalance: (dData.availableBalance ?? 0) - amount,
        totalRentalFees: (dData.totalRentalFees ?? 0) + amount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(
      platformRef,
      {
        balance: (pData.balance ?? 0) + amount,
        availableBalance: (pData.availableBalance ?? 0) + amount,
        totalInflow: (pData.totalInflow ?? 0) + amount,
        driverRentalRevenue: (pData.driverRentalRevenue ?? 0) + amount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(db.collection('platform_wallet_transactions').doc(), {
      txId: `PWT-RNT-${Date.now()}`,
      source: `driver_wallet:${driverId}`,
      destination: 'platform_wallet:main',
      amount,
      type: 'driver_rental',
      status: 'completed',
      orderRef: `RENTAL-${idempotencyKey.slice(0, 12)}`,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('wallet_transactions').doc(), {
      walletType: 'driver',
      ownerId: driverId,
      txType: 'rental_fee',
      amount,
      status: 'completed',
      orderRef: `RENTAL-${idempotencyKey.slice(0, 12)}`,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAdminAuditLog({
    actorUid: adminCtx.uid,
    actorRole: adminCtx.role,
    action: 'charge_driver_app_rental',
    targetCollection: 'driver_wallets',
    targetId: driverId,
    metadata: { amount, idempotencyKey },
  });

  return { ok: true };
});

export const processDriverWithdrawal = onCall({ region: REGION }, async (request) => {
  const adminCtx = await requireAdminRole(request, ['super_admin', 'finance_admin']);
  const withdrawalId = String(request.data?.withdrawalId ?? '').trim();
  const decision = request.data?.decision === 'reject' ? 'rejected' : 'paid';
  const note = String(request.data?.note ?? '').slice(0, 300);

  if (!withdrawalId) {
    throw new HttpsError('invalid-argument', 'withdrawalId wajib diisi.');
  }

  const wRef = db.collection('withdrawals').doc(withdrawalId);

  await db.runTransaction(async (tx) => {
    const wSnap = await tx.get(wRef);
    if (!wSnap.exists) {
      throw new HttpsError('not-found', 'Data permintaan penarikan tidak ditemukan.');
    }
    const wData = wSnap.data() as { driverId: string; amount: number; status: string };
    if (wData.status !== 'pending' && wData.status !== 'approved') {
      throw new HttpsError('failed-precondition', 'Permintaan penarikan sudah selesai diproses sebelumnya.');
    }

    const drvRef = db.collection('driver_wallets').doc(wData.driverId);
    const dSnap = await tx.get(drvRef);
    const dData = (dSnap.data() ?? {}) as { availableBalance?: number; heldBalance?: number; totalWithdrawn?: number };

    if (decision === 'paid') {
      const held = dData.heldBalance ?? 0;
      const avail = dData.availableBalance ?? 0;
      if (held >= wData.amount) {
        tx.set(
          drvRef,
          {
            heldBalance: held - wData.amount,
            totalWithdrawn: (dData.totalWithdrawn ?? 0) + wData.amount,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      } else if (avail >= wData.amount) {
        tx.set(
          drvRef,
          {
            availableBalance: avail - wData.amount,
            totalWithdrawn: (dData.totalWithdrawn ?? 0) + wData.amount,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        throw new HttpsError('failed-precondition', 'Saldo Driver tidak mencukupi untuk pencairan dana.');
      }
    } else if ((dData.heldBalance ?? 0) >= wData.amount) {
      // Kembalikan saldo tertahan ke saldo tersedia jika penarikan ditolak
      tx.set(
        drvRef,
        {
          heldBalance: (dData.heldBalance ?? 0) - wData.amount,
          availableBalance: (dData.availableBalance ?? 0) + wData.amount,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }

    tx.update(wRef, {
      status: decision,
      processedBy: adminCtx.uid,
      adminNote: note,
      processedAt: FieldValue.serverTimestamp(),
    });

    tx.set(db.collection('wallet_transactions').doc(), {
      walletType: 'driver',
      ownerId: wData.driverId,
      txType: 'withdrawal',
      amount: wData.amount,
      status: decision === 'paid' ? 'completed' : 'rejected',
      orderRef: `WD-${withdrawalId.slice(0, 12)}`,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAdminAuditLog({
    actorUid: adminCtx.uid,
    actorRole: adminCtx.role,
    action: `withdrawal_${decision}`,
    targetCollection: 'withdrawals',
    targetId: withdrawalId,
    metadata: { note },
  });

  return { ok: true, status: decision };
});

export const recordPlatformExpense = onCall({ region: REGION }, async (request) => {
  const adminCtx = await requireAdminRole(request, ['super_admin', 'finance_admin']);
  const amount = assertPositiveAmount(request.data?.amount, 'Nominal Pengeluaran');
  const description = String(request.data?.description ?? '').trim().slice(0, 240);
  const idempotencyKey = assertIdempotencyKey(request.data?.idempotencyKey);

  if (description.length < 4) {
    throw new HttpsError('invalid-argument', 'Deskripsi pengeluaran operasional minimal 4 karakter.');
  }

  const idemRef = db.collection('wallet_idempotency').doc(idempotencyKey);
  const platformRef = db.collection('platform_wallets').doc('main');

  await db.runTransaction(async (tx) => {
    if ((await tx.get(idemRef)).exists) {
      throw new HttpsError('already-exists', 'Pengeluaran ini sudah dicatat.');
    }
    const pSnap = await tx.get(platformRef);
    const pData = (pSnap.data() ?? {}) as {
      balance?: number;
      availableBalance?: number;
      totalOutflow?: number;
      operationalExpenses?: number;
    };
    const avail = pData.availableBalance ?? 0;
    if (avail < amount) {
      throw new HttpsError('failed-precondition', 'Saldo tersedia Platform Wallet tidak cukup.');
    }

    tx.set(idemRef, {
      operation: 'platform_expense',
      actorUid: adminCtx.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(
      platformRef,
      {
        balance: (pData.balance ?? 0) - amount,
        availableBalance: avail - amount,
        totalOutflow: (pData.totalOutflow ?? 0) + amount,
        operationalExpenses: (pData.operationalExpenses ?? 0) + amount,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    tx.set(db.collection('platform_wallet_transactions').doc(), {
      txId: `PWT-EXP-${Date.now()}`,
      source: 'platform_wallet:main',
      destination: `expense:${description.slice(0, 60)}`,
      amount,
      type: 'operational_expense',
      status: 'completed',
      orderRef: `EXP-${idempotencyKey.slice(0, 12)}`,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await writeAdminAuditLog({
    actorUid: adminCtx.uid,
    actorRole: adminCtx.role,
    action: 'record_platform_expense',
    targetCollection: 'platform_wallets',
    targetId: 'main',
    metadata: { amount, description },
  });

  return { ok: true };
});

export const reconcileFinancialLedgers = onCall({ region: REGION }, async (request) => {
  const adminCtx = await requireAdminRole(request, ['super_admin', 'finance_admin']);

  const [platformSnap, pwtSnap, paymentsSnap] = await Promise.all([
    db.collection('platform_wallets').doc('main').get(),
    db.collection('platform_wallet_transactions').orderBy('createdAt', 'desc').limit(500).get(),
    db.collection('payments').orderBy('createdAt', 'desc').limit(500).get(),
  ]);

  let ledgerInflow = 0;
  let ledgerOutflow = 0;
  pwtSnap.forEach((d) => {
    const row = d.data() as { amount?: number; type?: string };
    const amt = Number(row.amount ?? 0);
    if (row.type === 'operational_expense' || row.type === 'refund') {
      ledgerOutflow += amt;
    } else {
      ledgerInflow += amt;
    }
  });

  const seenOrders = new Map<string, number>();
  let duplicateSuspectedCount = 0;
  let suspiciousCount = 0;

  paymentsSnap.forEach((d) => {
    const row = d.data() as { orderRef?: string; isSuspicious?: boolean };
    if (row.orderRef) {
      const cnt = (seenOrders.get(row.orderRef) ?? 0) + 1;
      seenOrders.set(row.orderRef, cnt);
      if (cnt > 1) duplicateSuspectedCount += 1;
    }
    if (row.isSuspicious) suspiciousCount += 1;
  });

  const pData = (platformSnap.data() ?? {}) as { balance?: number };
  const recordedBalance = Number(pData.balance ?? 0);
  const netLedgerBalance = ledgerInflow - ledgerOutflow;
  const discrepancy = recordedBalance - netLedgerBalance;

  await db.collection('platform_wallets').doc('main').set(
    {
      lastReconciledAt: FieldValue.serverTimestamp(),
      lastReconciledBy: adminCtx.uid,
      lastDiscrepancy: discrepancy,
    },
    { merge: true }
  );

  await writeAdminAuditLog({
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
