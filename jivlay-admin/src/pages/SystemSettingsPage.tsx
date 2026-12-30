import React, { useCallback, useEffect, useState } from 'react';
import { Database, Lock, MapPin, RefreshCw, RotateCcw, Save, Settings2, Zap } from 'lucide-react';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ErrorAlertStrip,
  RoleBlockedState,
  SemanticStatusText,
} from '../components/AdminUI';
import { SurgePricingCard } from '../components/SurgePricingCard';
import { WilayahImportCard } from '../components/WilayahImportCard';
import { db } from '../config/firebase';
import { fetchCollectionCountSafe, fetchDocSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  DEFAULT_SERVICE_RATES,
  GenericFirestoreDoc,
  ORDERED_SERVICE_PRICING_LIST,
  ServiceRateKey,
} from '../types/admin';
import {
  DEFAULT_SURGE_SLOTS,
  LOCKED_COMMISSION_PERCENT,
  LOCKED_DAILY_APP_RENTAL_FEE,
  LOCKED_SERVICE_FEE_FLAT,
  SurgeSlot,
  normalizeSurgeSlots,
} from '../utils/surgePricing';

interface RegistryItem {
  name: string;
  area: 'APP_JIVLAY' | 'GFLY_ADMIN';
  purpose: string;
}

const COLLECTION_REGISTRY: RegistryItem[] = [
  // A. Aplikasi JIVLAY
  { name: 'pengguna', area: 'APP_JIVLAY', purpose: 'Profil pengguna publik JIVLAY' },
  { name: 'users', area: 'APP_JIVLAY', purpose: 'Direktori akun pengguna aplikasi' },
  { name: 'customers', area: 'APP_JIVLAY', purpose: 'Profil operasional customer' },
  { name: 'user_settings', area: 'APP_JIVLAY', purpose: 'Preferensi bahasa, tema & privasi' },
  { name: 'drivers', area: 'APP_JIVLAY', purpose: 'Profil & status mitra driver' },
  { name: 'driver_vehicles', area: 'APP_JIVLAY', purpose: 'Data kendaraan aktif driver' },
  { name: 'vehicles', area: 'APP_JIVLAY', purpose: 'Koleksi kendaraan pendukung' },
  { name: 'driver_verifications', area: 'APP_JIVLAY', purpose: 'Antrean verifikasi berkas driver' },
  { name: 'postingan', area: 'APP_JIVLAY', purpose: 'Feed postingan sosial utama' },
  { name: 'posts', area: 'APP_JIVLAY', purpose: 'Koleksi posts pendukung' },
  { name: 'videos', area: 'APP_JIVLAY', purpose: 'Video pendek JIVLAY' },
  { name: 'like', area: 'APP_JIVLAY', purpose: 'Interaksi suka postingan' },
  { name: 'likes', area: 'APP_JIVLAY', purpose: 'Koleksi likes pendukung' },
  { name: 'komentar', area: 'APP_JIVLAY', purpose: 'Komentar postingan' },
  { name: 'comments', area: 'APP_JIVLAY', purpose: 'Koleksi comments pendukung' },
  { name: 'shares', area: 'APP_JIVLAY', purpose: 'Log aktivitas bagikan konten' },
  { name: 'followers', area: 'APP_JIVLAY', purpose: 'Relasi mengikuti antar pengguna' },
  { name: 'notifikasi', area: 'APP_JIVLAY', purpose: 'Notifikasi pengguna' },
  { name: 'notifications', area: 'APP_JIVLAY', purpose: 'Koleksi notifications pendukung' },
  { name: 'chat', area: 'APP_JIVLAY', purpose: 'Ruang percakapan pengguna' },
  { name: 'messages', area: 'APP_JIVLAY', purpose: 'Pesan pendukung aplikasi' },
  { name: 'trips', area: 'APP_JIVLAY', purpose: 'Order & perjalanan ojek/mobil' },
  { name: 'orders', area: 'APP_JIVLAY', purpose: 'Pesanan operasional JIVLAY' },
  { name: 'mobility', area: 'APP_JIVLAY', purpose: 'Status mobilitas aplikasi' },
  { name: 'trip_tracking', area: 'APP_JIVLAY', purpose: 'Koordinat GPS live perjalanan' },
  { name: 'locations', area: 'APP_JIVLAY', purpose: 'Data lokasi perangkat' },
  { name: 'gps', area: 'APP_JIVLAY', purpose: 'Telemetri GPS aplikasi' },
  { name: 'trip_alerts', area: 'APP_JIVLAY', purpose: 'Peringatan rute & perjalanan' },
  { name: 'laporan', area: 'APP_JIVLAY', purpose: 'Laporan pengguna & konten' },
  { name: 'user_reports', area: 'APP_JIVLAY', purpose: 'Laporan akun & pelanggaran pengguna' },
  { name: 'video_reports', area: 'APP_JIVLAY', purpose: 'Laporan konten video' },
  { name: 'sos_alerts', area: 'APP_JIVLAY', purpose: 'Peringatan darurat SOS' },
  { name: 'emergency_cases', area: 'APP_JIVLAY', purpose: 'Kasus penanganan darurat' },
  { name: 'wilayah', area: 'APP_JIVLAY', purpose: 'Wilayah Indonesia (Provinsi, Kota, Kecamatan)' },

  // B. Dashboard Admin GFly (Finance, Smart Wallet, Security, Audit)
  { name: 'platform_wallets', area: 'GFLY_ADMIN', purpose: 'Dompet utama platform' },
  { name: 'platform_wallet_transactions', area: 'GFLY_ADMIN', purpose: 'Buku besar dompet platform' },
  { name: 'customer_wallets', area: 'GFLY_ADMIN', purpose: 'Dompet digital customer' },
  { name: 'driver_wallets', area: 'GFLY_ADMIN', purpose: 'Dompet pendapatan driver' },
  { name: 'wallet_transactions', area: 'GFLY_ADMIN', purpose: 'Mutasi saldo internal' },
  { name: 'payments', area: 'GFLY_ADMIN', purpose: 'Catatan pembayaran' },
  { name: 'commissions', area: 'GFLY_ADMIN', purpose: 'Komisi & biaya platform' },
  { name: 'revenue', area: 'GFLY_ADMIN', purpose: 'Pendapatan platform' },
  { name: 'expenses', area: 'GFLY_ADMIN', purpose: 'Beban & pengeluaran' },
  { name: 'top_ups', area: 'GFLY_ADMIN', purpose: 'Transaksi isi saldo' },
  { name: 'topups', area: 'GFLY_ADMIN', purpose: 'Koleksi topups pendukung' },
  { name: 'withdrawals', area: 'GFLY_ADMIN', purpose: 'Penarikan saldo driver' },
  { name: 'payouts', area: 'GFLY_ADMIN', purpose: 'Pencairan / payout mitra' },
  { name: 'refunds', area: 'GFLY_ADMIN', purpose: 'Pengembalian dana' },
  { name: 'financial_reports', area: 'GFLY_ADMIN', purpose: 'Laporan keuangan tersimpan' },
  { name: 'incident_cases', area: 'GFLY_ADMIN', purpose: 'Kasus keamanan & insiden' },
  { name: 'moderation_queue', area: 'GFLY_ADMIN', purpose: 'Antrean moderasi konten & akun' },
  { name: 'moderator_actions', area: 'GFLY_ADMIN', purpose: 'Riwayat keputusan moderator' },
  { name: 'ai_security_events', area: 'GFLY_ADMIN', purpose: 'Deteksi risiko & anomali' },
  { name: 'risk_scores', area: 'GFLY_ADMIN', purpose: 'Skor risiko akun' },
  { name: 'admin_users', area: 'GFLY_ADMIN', purpose: 'Daftar administrator' },
  { name: 'admin_roles', area: 'GFLY_ADMIN', purpose: 'Definisi peran RBAC' },
  { name: 'admin_sessions', area: 'GFLY_ADMIN', purpose: 'Sesi aktif administrator' },
  { name: 'admin_logs', area: 'GFLY_ADMIN', purpose: 'Audit log admin permanen' },
  { name: 'audit_logs', area: 'GFLY_ADMIN', purpose: 'Audit log keuangan & sistem' },
  { name: 'pricing_settings', area: 'GFLY_ADMIN', purpose: 'Pengaturan tarif & komisi' },
  { name: 'pengaturan_harga', area: 'GFLY_ADMIN', purpose: 'Pengaturan harga, komisi, biaya layanan & sewa app (Super Admin)' },
  { name: 'security_settings', area: 'GFLY_ADMIN', purpose: 'Pengaturan keamanan' },
  { name: 'app_settings', area: 'GFLY_ADMIN', purpose: 'Konfigurasi aplikasi pusat' },
  { name: 'system_settings', area: 'GFLY_ADMIN', purpose: 'Konfigurasi sistem GFly' },
];

type ServiceRateInputs = Record<ServiceRateKey, { perKm: string; minFare: string }>;

function createDefaultServiceRateInputs(): ServiceRateInputs {
  const out = {} as ServiceRateInputs;
  for (const svc of ORDERED_SERVICE_PRICING_LIST) {
    out[svc.id] = {
      perKm: String(svc.defaultPerKm),
      minFare: String(svc.defaultMinFare),
    };
  }
  return out;
}

export const SystemSettingsPage: React.FC = () => {
  const { canAccessModule, adminProfile, showToast } = useAdminAuth();
  const allowed = canAccessModule('system_settings');
  const isSuperAdmin = adminProfile?.role === 'super_admin';

  const [activeTab, setActiveTab] = useState<'surge' | 'system' | 'wilayah' | 'registry'>('system');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [platformName, setPlatformName] = useState('JIVLAY · GFly Ecosystem');
  const [supportEmail, setSupportEmail] = useState('support@jivlay.com');
  const [maxPinAttempts, setMaxPinAttempts] = useState('5');
  const [autoFlagRiskScore, setAutoFlagRiskScore] = useState('75');

  const [serviceRates, setServiceRates] = useState<ServiceRateInputs>(() =>
    createDefaultServiceRateInputs()
  );
  const [coinPriceIdr, setCoinPriceIdr] = useState('200');
  const [videoPlatformFeePercent, setVideoPlatformFeePercent] = useState('20');
  const [commissionPercent, setCommissionPercent] = useState(String(LOCKED_COMMISSION_PERCENT));
  const [serviceFeeFlat, setServiceFeeFlat] = useState(String(LOCKED_SERVICE_FEE_FLAT));
  const [dailyAppRentalFee, setDailyAppRentalFee] = useState(String(LOCKED_DAILY_APP_RENTAL_FEE));
  const [baseFareGlobal, setBaseFareGlobal] = useState('0');
  const [pricingChangeReason, setPricingChangeReason] = useState('');
  const [lastPricingSnapshot, setLastPricingSnapshot] = useState<Record<string, unknown> | null>(null);
  const [surgeSlots, setSurgeSlots] = useState<SurgeSlot[]>(
    () => DEFAULT_SURGE_SLOTS.map((s) => ({ ...s, days: [...s.days] }))
  );

  const loadSettings = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);

    try {
      const [sysRes, secRes, hargaRes, priceRes, appRes] = await Promise.all([
        fetchDocSafe<GenericFirestoreDoc>('system_settings', 'default'),
        fetchDocSafe<GenericFirestoreDoc>('security_settings', 'default'),
        fetchDocSafe<GenericFirestoreDoc>('pengaturan_harga', 'default'),
        fetchDocSafe<GenericFirestoreDoc>('pricing_settings', 'default'),
        fetchDocSafe<GenericFirestoreDoc>('app_settings', 'default'),
      ]);
      if (appRes.data && !sysRes.data) {
        if (typeof appRes.data.platformName === 'string') setPlatformName(appRes.data.platformName);
        if (typeof appRes.data.supportEmail === 'string') setSupportEmail(appRes.data.supportEmail);
      }
      if (sysRes.data) {
        setMaintenanceMode(sysRes.data.maintenanceMode === true);
        if (typeof sysRes.data.platformName === 'string') setPlatformName(sysRes.data.platformName);
        if (typeof sysRes.data.supportEmail === 'string') setSupportEmail(sysRes.data.supportEmail);
      } else {
        setMaintenanceMode(false);
      }
      if (secRes.data) {
        if (secRes.data.maxPinAttempts !== undefined) setMaxPinAttempts(String(secRes.data.maxPinAttempts));
        if (secRes.data.autoFlagRiskScore !== undefined) setAutoFlagRiskScore(String(secRes.data.autoFlagRiskScore));
      }
      const activePriceData = hargaRes.data ?? priceRes.data;
      if (activePriceData) {
        const rawRates =
          activePriceData.serviceRates && typeof activePriceData.serviceRates === 'object'
            ? (activePriceData.serviceRates as Record<string, Record<string, unknown>>)
            : {};
        const nextRates = createDefaultServiceRateInputs();
        for (const svc of ORDERED_SERVICE_PRICING_LIST) {
          const entry = rawRates[svc.id];
          if (entry && typeof entry === 'object') {
            if (entry.perKm !== undefined && Number.isFinite(Number(entry.perKm))) {
              nextRates[svc.id].perKm = String(Math.max(0, Number(entry.perKm)));
            }
            if (entry.minFare !== undefined && Number.isFinite(Number(entry.minFare))) {
              nextRates[svc.id].minFare = String(Math.max(0, Number(entry.minFare)));
            }
          } else if (svc.id === 'motor') {
            if (activePriceData.ojekMotorPerKm !== undefined && Number.isFinite(Number(activePriceData.ojekMotorPerKm))) {
              nextRates.motor.perKm = String(Math.max(0, Number(activePriceData.ojekMotorPerKm)));
            }
            if (activePriceData.ojekMotorBaseFare !== undefined && Number.isFinite(Number(activePriceData.ojekMotorBaseFare))) {
              nextRates.motor.minFare = String(Math.max(0, Number(activePriceData.ojekMotorBaseFare)));
            }
          } else if (svc.id === 'mobil_l') {
            if (activePriceData.ojekMobilPerKm !== undefined && Number.isFinite(Number(activePriceData.ojekMobilPerKm))) {
              nextRates.mobil_l.perKm = String(Math.max(0, Number(activePriceData.ojekMobilPerKm)));
            }
            if (activePriceData.ojekMobilBaseFare !== undefined && Number.isFinite(Number(activePriceData.ojekMobilBaseFare))) {
              nextRates.mobil_l.minFare = String(Math.max(0, Number(activePriceData.ojekMobilBaseFare)));
            }
          }
        }
        setServiceRates(nextRates);
        if (activePriceData.coinPriceIdr !== undefined) setCoinPriceIdr(String(activePriceData.coinPriceIdr));
        if (activePriceData.videoPlatformFeePercent !== undefined) setVideoPlatformFeePercent(String(activePriceData.videoPlatformFeePercent));
        if (activePriceData.commissionPercent !== undefined) setCommissionPercent(String(activePriceData.commissionPercent));
        if (activePriceData.serviceFeeFlat !== undefined) setServiceFeeFlat(String(activePriceData.serviceFeeFlat));
        if (activePriceData.dailyAppRentalFee !== undefined) setDailyAppRentalFee(String(activePriceData.dailyAppRentalFee));
        if (activePriceData.baseFare !== undefined) setBaseFareGlobal(String(activePriceData.baseFare));
        setSurgeSlots(normalizeSurgeSlots(activePriceData.surgeSlots));
        setLastPricingSnapshot({
          baseFare: activePriceData.baseFare ?? 0,
          commissionPercent: activePriceData.commissionPercent ?? LOCKED_COMMISSION_PERCENT,
          serviceFeeFlat: activePriceData.serviceFeeFlat ?? LOCKED_SERVICE_FEE_FLAT,
          dailyAppRentalFee: activePriceData.dailyAppRentalFee ?? LOCKED_DAILY_APP_RENTAL_FEE,
          ojekMotorPerKm: activePriceData.ojekMotorPerKm ?? DEFAULT_SERVICE_RATES.motor.perKm,
          ojekMotorBaseFare: activePriceData.ojekMotorBaseFare ?? DEFAULT_SERVICE_RATES.motor.minFare,
        });
      }

      const entries = await Promise.all(
        COLLECTION_REGISTRY.map(async (item) => [item.name, await fetchCollectionCountSafe(item.name)] as const)
      );
      setCounts(Object.fromEntries(entries));
      setErrorMsg(sysRes.error || secRes.error || (hargaRes.data ? null : hargaRes.error) || priceRes.error || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat pengaturan sistem.');
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="System Settings"
        requiredRoles="Super Admin, Security Admin"
      />
    );
  }

  const parseNonNeg = (raw: string, fallback: number, max?: number) => {
    if (raw.trim() === '') return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    const clamped = Math.max(0, n);
    return max !== undefined ? Math.min(max, clamped) : clamped;
  };

  const updateServiceRateField = (
    key: ServiceRateKey,
    field: 'perKm' | 'minFare',
    value: string
  ) => {
    setServiceRates((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }));
  };

  const handleResetDefaultRates = () => {
    setServiceRates(createDefaultServiceRateInputs());
    showToast('Nilai harga dikembalikan ke standar Gojek / Grab / Lalamove (klik Simpan untuk menerapkan ke Customer).');
  };

  const buildPricingPayload = () => {
    const normalizedServiceRates = {} as Record<ServiceRateKey, { perKm: number; minFare: number }>;
    for (const svc of ORDERED_SERVICE_PRICING_LIST) {
      normalizedServiceRates[svc.id] = {
        perKm: parseNonNeg(serviceRates[svc.id].perKm, DEFAULT_SERVICE_RATES[svc.id].perKm),
        minFare: parseNonNeg(serviceRates[svc.id].minFare, DEFAULT_SERVICE_RATES[svc.id].minFare),
      };
    }
    return {
      baseFare: parseNonNeg(baseFareGlobal, 0),
      serviceRates: normalizedServiceRates,
      ojekMotorBaseFare: normalizedServiceRates.motor.minFare,
      ojekMotorPerKm: normalizedServiceRates.motor.perKm,
      ojekMobilBaseFare: normalizedServiceRates.mobil_l.minFare,
      ojekMobilPerKm: normalizedServiceRates.mobil_l.perKm,
      coinPriceIdr: Math.max(1, parseNonNeg(coinPriceIdr, 200)),
      videoPlatformFeePercent: parseNonNeg(videoPlatformFeePercent, 20, 80),
      commissionPercent: parseNonNeg(commissionPercent, LOCKED_COMMISSION_PERCENT, 100),
      serviceFeeFlat: parseNonNeg(serviceFeeFlat, LOCKED_SERVICE_FEE_FLAT),
      dailyAppRentalFee: parseNonNeg(dailyAppRentalFee, LOCKED_DAILY_APP_RENTAL_FEE),
      surgeSlots: normalizeSurgeSlots(surgeSlots),
    };
  };

  const handleSaveSurgeOnly = async () => {
    if (!isSuperAdmin) {
      showToast('Hanya Owner yang dapat mengubah harga.');
      return;
    }
    const pricingPayload = buildPricingPayload();
    if (!db) {
      showToast('Firestore belum terhubung.');
      return;
    }
    setSaving(true);
    try {
      const updatedBy = adminProfile?.email || adminProfile?.uid || 'owner';
      const payloadWithMeta = {
        ...pricingPayload,
        updatedBy,
        updatedAt: serverTimestamp(),
      };
      await Promise.all([
        setDoc(doc(db, 'pengaturan_harga', 'default'), payloadWithMeta, { merge: true }),
        setDoc(doc(db, 'pricing_settings', 'default'), payloadWithMeta, { merge: true }),
      ]);
      setCommissionPercent(String(pricingPayload.commissionPercent));
      setServiceFeeFlat(String(pricingPayload.serviceFeeFlat));
      setDailyAppRentalFee(String(pricingPayload.dailyAppRentalFee));
      showToast('Harga & Jam Sibuk berhasil disimpan dan langsung aktif di Customer.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan jam sibuk.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) {
      showToast('Firestore belum terhubung.');
      return;
    }
    setSaving(true);
    try {
      const updatedBy = adminProfile?.email || adminProfile?.uid || 'admin';
      const writes: Promise<void>[] = [
        setDoc(
          doc(db, 'system_settings', 'default'),
          {
            maintenanceMode: Boolean(maintenanceMode),
            platformName: platformName.trim(),
            supportEmail: supportEmail.trim(),
            updatedBy,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
        setDoc(
          doc(db, 'security_settings', 'default'),
          {
            maxPinAttempts: Math.max(1, parseNonNeg(maxPinAttempts, 5)),
            autoFlagRiskScore: Math.max(1, parseNonNeg(autoFlagRiskScore, 75, 100)),
            updatedBy,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ),
      ];
      if (isSuperAdmin) {
        const cleanReason = pricingChangeReason.trim() || 'Pembaruan pengaturan harga oleh Super Admin';
        const pricingPayload = buildPricingPayload();
        const payloadWithMeta = {
          ...pricingPayload,
          updatedBy,
          updatedAt: serverTimestamp(),
        };
        const newSnapshot: Record<string, unknown> = {
          baseFare: pricingPayload.baseFare,
          commissionPercent: pricingPayload.commissionPercent,
          serviceFeeFlat: pricingPayload.serviceFeeFlat,
          dailyAppRentalFee: pricingPayload.dailyAppRentalFee,
          ojekMotorPerKm: pricingPayload.ojekMotorPerKm,
          ojekMotorBaseFare: pricingPayload.ojekMotorBaseFare,
        };
        const auditEntry = {
          action: 'PRICING_UPDATED',
          actorUid: adminProfile?.uid || 'admin',
          actorEmail: adminProfile?.email || '',
          actorRole: adminProfile?.role || 'super_admin',
          targetCollection: 'pengaturan_harga',
          targetId: 'default',
          oldValue: lastPricingSnapshot,
          newValue: newSnapshot,
          reason: cleanReason.slice(0, 500),
          createdAt: serverTimestamp(),
        };
        writes.push(
          setDoc(doc(db, 'pengaturan_harga', 'default'), payloadWithMeta, { merge: true }),
          setDoc(doc(db, 'pricing_settings', 'default'), payloadWithMeta, { merge: true }),
          addDoc(collection(db, 'admin_logs'), auditEntry).then(() => undefined),
          addDoc(collection(db, 'audit_logs'), auditEntry).then(() => undefined)
        );
        setLastPricingSnapshot(newSnapshot);
        setPricingChangeReason('');
        setCommissionPercent(String(pricingPayload.commissionPercent));
        setServiceFeeFlat(String(pricingPayload.serviceFeeFlat));
        setDailyAppRentalFee(String(pricingPayload.dailyAppRentalFee));
      }
      await Promise.all(writes);
      showToast(
        isSuperAdmin
          ? 'Harga 10 layanan & pengaturan sistem tersimpan + tercatat di audit log.'
          : 'Pengaturan sistem tersimpan (harga hanya dapat diubah Super Admin).'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan sistem.');
    } finally {
      setSaving(false);
    }
  };

  const appCollections = COLLECTION_REGISTRY.filter((c) => c.area === 'APP_JIVLAY');
  const adminCollections = COLLECTION_REGISTRY.filter((c) => c.area === 'GFLY_ADMIN');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            System Settings &amp; Firebase Collection Registry
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pengelolaan konfigurasi pusat proyek Firebase <code className="text-violet-300">jivplay</code> dan pemantauan pemisahan koleksi Aplikasi JIVLAY vs Admin GFly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSettings()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Periksa Semua Koleksi</span>
        </button>
      </div>

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      {/* Sub-menu Tabs inside Pengaturan */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('system')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer border transition-colors ${
            activeTab === 'system'
              ? 'aurora-btn border-violet-300/40 text-white'
              : 'crystal-subtle border-white/10 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Settings2 className="w-4 h-4" />
          <span>Harga 10 Layanan &amp; Sistem</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('surge')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer border transition-colors ${
            activeTab === 'surge'
              ? 'aurora-btn border-violet-300/40 text-white'
              : 'crystal-subtle border-white/10 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Zap className="w-4 h-4 text-amber-300" />
          <span>Harga Jam Sibuk</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('wilayah')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer border transition-colors ${
            activeTab === 'wilayah'
              ? 'aurora-btn border-violet-300/40 text-white'
              : 'crystal-subtle border-white/10 text-slate-300 hover:bg-white/10'
          }`}
        >
          <MapPin className="w-4 h-4 text-fuchsia-300" />
          <span>Import Wilayah</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('registry')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer border transition-colors ${
            activeTab === 'registry'
              ? 'aurora-btn border-violet-300/40 text-white'
              : 'crystal-subtle border-white/10 text-slate-300 hover:bg-white/10'
          }`}
        >
          <Database className="w-4 h-4 text-emerald-300" />
          <span>Koleksi Firebase</span>
        </button>
      </div>

      {activeTab === 'surge' && (
        <SurgePricingCard
          slots={surgeSlots}
          onChange={setSurgeSlots}
          onSave={() => void handleSaveSurgeOnly()}
          saving={saving}
          commissionPercent={parseNonNeg(commissionPercent, LOCKED_COMMISSION_PERCENT, 100)}
          serviceFeeFlat={parseNonNeg(serviceFeeFlat, LOCKED_SERVICE_FEE_FLAT)}
          dailyAppRentalFee={parseNonNeg(dailyAppRentalFee, LOCKED_DAILY_APP_RENTAL_FEE)}
          isSuperAdmin={isSuperAdmin}
          onChangeCommission={setCommissionPercent}
          onChangeServiceFee={setServiceFeeFlat}
          onChangeDailyRental={setDailyAppRentalFee}
        />
      )}

      {activeTab === 'wilayah' && <WilayahImportCard />}

      {activeTab === 'system' && (
      <form onSubmit={handleSave} className="rounded-2xl crystal-panel p-5 space-y-4">
        <h2 className="font-display text-sm font-semibold text-white">
          Konfigurasi Pusat (/system_settings/default &amp; /security_settings/default)
        </h2>
        <div className="grid grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Nama Ekosistem</label>
            <input
              type="text"
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Email Dukungan</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Batas Percobaan PIN</label>
            <input
              type="number"
              min={1}
              max={15}
              value={maxPinAttempts}
              onChange={(e) => setMaxPinAttempts(e.target.value)}
              className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Ambang Risiko AI (1-100)</label>
            <input
              type="number"
              min={1}
              max={100}
              value={autoFlagRiskScore}
              onChange={(e) => setAutoFlagRiskScore(e.target.value)}
              className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num"
            />
          </div>
        </div>
        <div className="pt-4 border-t border-white/10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                Harga 10 Layanan — Langsung Aktif ke Customer (/pengaturan_harga/default)
              </h3>
              <p className="text-[11px] text-slate-400">
                {isSuperAdmin
                  ? 'Tidak dikunci. Owner bebas menaikkan atau menurunkan harga kapan saja — perubahan langsung berlaku di aplikasi Customer.'
                  : 'Mode hanya baca. Hanya Owner yang berwenang mengubah harga layanan.'}
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={handleResetDefaultRates}
                className="min-h-[34px] px-3 rounded-lg crystal-subtle border border-white/15 text-xs font-semibold text-sky-200 hover:bg-white/10 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Standar Gojek/Grab/Lalamove</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 w-12">No</th>
                  <th className="py-2.5 px-3">Layanan</th>
                  <th className="py-2.5 px-3">Tarif per km (Rp)</th>
                  <th className="py-2.5 px-3">Tarif Minimal (Rp)</th>
                  <th className="py-2.5 px-3 text-right">Standar Awal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {ORDERED_SERVICE_PRICING_LIST.map((svc, index) => (
                  <tr key={svc.id} className="hover:bg-white/[0.03]">
                    <td className="py-2 px-3 font-mono-num text-slate-400">{index + 1}</td>
                    <td className="py-2 px-3">
                      <span className="font-semibold text-white">{svc.label}</span>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={0}
                        step={100}
                        disabled={!isSuperAdmin}
                        readOnly={!isSuperAdmin}
                        value={serviceRates[svc.id].perKm}
                        onChange={(e) => updateServiceRateField(svc.id, 'perKm', e.target.value)}
                        aria-label={`${svc.label} per km`}
                        className={`w-full max-w-[160px] min-h-[38px] rounded-xl crystal-input px-3 text-xs font-mono-num ${
                          isSuperAdmin ? 'text-white' : 'opacity-70 cursor-not-allowed'
                        }`}
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min={0}
                        step={100}
                        disabled={!isSuperAdmin}
                        readOnly={!isSuperAdmin}
                        value={serviceRates[svc.id].minFare}
                        onChange={(e) => updateServiceRateField(svc.id, 'minFare', e.target.value)}
                        aria-label={`${svc.label} minimal`}
                        className={`w-full max-w-[180px] min-h-[38px] rounded-xl crystal-input px-3 text-xs font-mono-num ${
                          isSuperAdmin ? 'text-white' : 'opacity-70 cursor-not-allowed'
                        }`}
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-[11px] text-slate-400 whitespace-nowrap">
                      Rp {svc.defaultPerKm.toLocaleString('id-ID')}/km · min Rp {svc.defaultMinFare.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                {!isSuperAdmin && <Lock className="w-3 h-3" />}
                <span>Harga Koin Video (Rp)</span>
              </label>
              <input
                type="number"
                min={1}
                disabled={!isSuperAdmin}
                readOnly={!isSuperAdmin}
                value={coinPriceIdr}
                onChange={(e) => setCoinPriceIdr(e.target.value)}
                className={`w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num ${
                  isSuperAdmin ? 'text-white' : 'opacity-70 cursor-not-allowed'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1 flex items-center gap-1">
                {!isSuperAdmin && <Lock className="w-3 h-3" />}
                <span>Fee Platform Video (%)</span>
              </label>
              <input
                type="number"
                min={0}
                max={80}
                disabled={!isSuperAdmin}
                readOnly={!isSuperAdmin}
                value={videoPlatformFeePercent}
                onChange={(e) => setVideoPlatformFeePercent(e.target.value)}
                className={`w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num ${
                  isSuperAdmin ? 'text-white' : 'opacity-70 cursor-not-allowed'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs text-emerald-300 mb-1 flex items-center gap-1">
                {!isSuperAdmin && <Lock className="w-3 h-3" />}
                <span>Komisi Ojek (%)</span>
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                readOnly={!isSuperAdmin}
                disabled={!isSuperAdmin}
                value={commissionPercent}
                onChange={(e) => setCommissionPercent(e.target.value)}
                className={`w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num ${
                  isSuperAdmin ? 'text-white' : 'opacity-70 cursor-not-allowed'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs text-emerald-300 mb-1 flex items-center gap-1">
                {!isSuperAdmin && <Lock className="w-3 h-3" />}
                <span>Biaya Layanan (Rp)</span>
              </label>
              <input
                type="number"
                min={0}
                readOnly={!isSuperAdmin}
                disabled={!isSuperAdmin}
                value={serviceFeeFlat}
                onChange={(e) => setServiceFeeFlat(e.target.value)}
                className={`w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num ${
                  isSuperAdmin ? 'text-white' : 'opacity-70 cursor-not-allowed'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs text-emerald-300 mb-1 flex items-center gap-1">
                {!isSuperAdmin && <Lock className="w-3 h-3" />}
                <span>Sewa App / Hari (Rp)</span>
              </label>
              <input
                type="number"
                min={0}
                readOnly={!isSuperAdmin}
                disabled={!isSuperAdmin}
                value={dailyAppRentalFee}
                onChange={(e) => setDailyAppRentalFee(e.target.value)}
                className={`w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num ${
                  isSuperAdmin ? 'text-white' : 'opacity-70 cursor-not-allowed'
                }`}
              />
            </div>
          </div>

          {isSuperAdmin && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs text-sky-300 mb-1">Tarif Dasar Global / Base Fare (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={baseFareGlobal}
                  onChange={(e) => setBaseFareGlobal(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs font-mono-num text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-amber-200 mb-1">Alasan Perubahan Harga (Audit Log)</label>
                <input
                  type="text"
                  value={pricingChangeReason}
                  onChange={(e) => setPricingChangeReason(e.target.value)}
                  placeholder="Misal: Penyesuaian tarif BBM / promo musim ramai"
                  className="w-full min-h-[40px] rounded-xl crystal-input px-3 text-xs text-white"
                />
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
            />
            <span>Aktifkan Mode Pemeliharaan Sistem (Maintenance Mode — Default Nonaktif)</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}</span>
          </button>
        </div>
      </form>
      )}

      {activeTab === 'registry' && (
      <div className="grid grid-cols-2 gap-5 items-start">
        <div className="rounded-2xl crystal-panel p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-300" />
            <h2 className="font-display text-sm font-semibold text-white">
              A. Koleksi Aplikasi JIVLAY ({appCollections.length})
            </h2>
          </div>
          <div className="divide-y divide-white/10 max-h-[460px] overflow-y-auto admin-scroll">
            {appCollections.map((c) => {
              const cnt = counts[c.name] ?? 0;
              return (
                <div key={c.name} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono-num font-semibold text-white">/{c.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{c.purpose}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <SemanticStatusText
                      status={`${cnt} DOK`}
                      tone={cnt > 0 ? 'success' : 'neutral'}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl crystal-panel p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-violet-300" />
            <h2 className="font-display text-sm font-semibold text-white">
              B. Koleksi Khusus Admin GFly ({adminCollections.length})
            </h2>
          </div>
          <div className="divide-y divide-white/10 max-h-[460px] overflow-y-auto admin-scroll">
            {adminCollections.map((c) => {
              const cnt = counts[c.name] ?? 0;
              return (
                <div key={c.name} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-mono-num font-semibold text-white">/{c.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{c.purpose}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <SemanticStatusText
                      status={`${cnt} DOK`}
                      tone={cnt > 0 ? 'success' : 'neutral'}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      )}
    </div>
  );
};
