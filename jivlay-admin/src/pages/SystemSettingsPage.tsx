import React, { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, Save } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  DemoDataBanner,
  ErrorAlertStrip,
  RoleBlockedState,
  SemanticStatusText,
} from '../components/AdminUI';
import { db } from '../config/firebase';
import { fetchCollectionCountSafe, fetchDocSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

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
  { name: 'laporan', area: 'APP_JIVLAY', purpose: 'Laporan pengguna & konten' },
  { name: 'sos_alerts', area: 'APP_JIVLAY', purpose: 'Peringatan darurat SOS' },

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
  { name: 'ai_security_events', area: 'GFLY_ADMIN', purpose: 'Deteksi risiko & anomali' },
  { name: 'admin_users', area: 'GFLY_ADMIN', purpose: 'Daftar administrator' },
  { name: 'admin_roles', area: 'GFLY_ADMIN', purpose: 'Definisi peran RBAC' },
  { name: 'admin_logs', area: 'GFLY_ADMIN', purpose: 'Audit log admin permanen' },
  { name: 'audit_logs', area: 'GFLY_ADMIN', purpose: 'Audit log keuangan & sistem' },
  { name: 'pricing_settings', area: 'GFLY_ADMIN', purpose: 'Pengaturan tarif & komisi' },
  { name: 'security_settings', area: 'GFLY_ADMIN', purpose: 'Pengaturan keamanan' },
  { name: 'app_settings', area: 'GFLY_ADMIN', purpose: 'Konfigurasi aplikasi pusat' },
  { name: 'system_settings', area: 'GFLY_ADMIN', purpose: 'Konfigurasi sistem GFly' },
];

export const SystemSettingsPage: React.FC = () => {
  const { canAccessModule, adminProfile, isDemoMode, showToast } = useAdminAuth();
  const allowed = canAccessModule('system_settings');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [platformName, setPlatformName] = useState('JIVLAY · GFly Ecosystem');
  const [supportEmail, setSupportEmail] = useState('support@jivlay.com');
  const [maxPinAttempts, setMaxPinAttempts] = useState('5');
  const [autoFlagRiskScore, setAutoFlagRiskScore] = useState('75');

  const loadSettings = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    try {
      const [sysRes, secRes] = await Promise.all([
        fetchDocSafe<GenericFirestoreDoc>('system_settings', 'default'),
        fetchDocSafe<GenericFirestoreDoc>('security_settings', 'default'),
      ]);
      if (sysRes.data) {
        if (typeof sysRes.data.maintenanceMode === 'boolean') setMaintenanceMode(sysRes.data.maintenanceMode);
        if (typeof sysRes.data.platformName === 'string') setPlatformName(sysRes.data.platformName);
        if (typeof sysRes.data.supportEmail === 'string') setSupportEmail(sysRes.data.supportEmail);
      }
      if (secRes.data) {
        if (secRes.data.maxPinAttempts !== undefined) setMaxPinAttempts(String(secRes.data.maxPinAttempts));
        if (secRes.data.autoFlagRiskScore !== undefined) setAutoFlagRiskScore(String(secRes.data.autoFlagRiskScore));
      }

      const entries = await Promise.all(
        COLLECTION_REGISTRY.map(async (item) => [item.name, await fetchCollectionCountSafe(item.name)] as const)
      );
      setCounts(Object.fromEntries(entries));
      setErrorMsg(sysRes.error || secRes.error || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat pengaturan sistem.');
    } finally {
      setLoading(false);
    }
  }, [allowed, isDemoMode]);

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) {
      showToast('Pengaturan sistem DEMO disimpan secara lokal.');
      return;
    }
    if (!db) {
      showToast('Firestore belum terhubung.');
      return;
    }
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'system_settings', 'default'),
        {
          maintenanceMode,
          platformName: platformName.trim(),
          supportEmail: supportEmail.trim(),
          updatedBy: adminProfile?.email || adminProfile?.uid || 'admin',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, 'security_settings', 'default'),
        {
          maxPinAttempts: Math.max(1, Number(maxPinAttempts) || 5),
          autoFlagRiskScore: Math.max(1, Math.min(100, Number(autoFlagRiskScore) || 75)),
          updatedBy: adminProfile?.email || adminProfile?.uid || 'admin',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      showToast('Pengaturan sistem & keamanan berhasil disimpan ke Firestore.');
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

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
            />
            <span>Aktifkan Mode Pemeliharaan Sistem (Maintenance Mode)</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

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
    </div>
  );
};
