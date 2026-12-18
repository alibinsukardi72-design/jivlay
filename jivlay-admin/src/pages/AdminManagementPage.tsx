import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldPlus } from 'lucide-react';
import {
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  RoleBlockedState,
  SemanticStatusText,
  formatTimestamp,
} from '../components/AdminUI';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  AdminRole,
  AdminSessionRecord,
  AdminUserRecord,
  GenericFirestoreDoc,
  ROLE_LABELS,
} from '../types/admin';

export const AdminManagementPage: React.FC = () => {
  const { canAccessModule, showToast, adminProfile, isDemoMode, demoData, updateDemoData } = useAdminAuth();
  const allowed = canAccessModule('admin_management');

  const [loading, setLoading] = useState(true);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRecord[]>([]);
  const [logs, setLogs] = useState<GenericFirestoreDoc[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('moderator');
  const [status, setStatus] = useState<'active' | 'suspended'>('active');
  const [canReadPlatformWallet, setCanReadPlatformWallet] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setAdmins(demoData.adminUsers);
      setSessions(demoData.adminSessions);
      setLogs(demoData.adminLogs);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [aRes, sRes, lRes, audRes] = await Promise.all([
      fetchCollectionSafe<AdminUserRecord>('admin_users', { maxLimit: 100 }),
      fetchCollectionSafe<AdminSessionRecord>('admin_sessions', { orderByField: 'lastActiveAt', maxLimit: 80 }),
      fetchCollectionSafe<GenericFirestoreDoc>('admin_logs', { orderByField: 'createdAt', maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('audit_logs', { orderByField: 'createdAt', maxLimit: 80 }),
    ]);
    setErrorMsg(aRes.error || sRes.error || lRes.error || null);
    setAdmins(aRes.items);
    setSessions(sRes.items);
    setLogs([...lRes.items, ...audRes.items]);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Admin & Moderator Management"
        requiredRoles="Super Admin, Security Admin"
      />
    );
  }

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemoMode) {
      const nowIso = new Date().toISOString();
      const newUid = `demo-${Date.now()}`;
      updateDemoData((prev) => ({
        ...prev,
        adminUsers: [
          {
            id: newUid,
            uid: newUid,
            email: email.trim(),
            displayName: `${displayName.trim()} (DEMO)`,
            role,
            status,
            canReadPlatformWallet: role === 'moderator' ? canReadPlatformWallet : role === 'super_admin' || role === 'finance_admin',
            lastDevice: 'Preview Browser (DEMO)',
            lastLoginAt: nowIso,
          },
          ...prev.adminUsers,
        ],
        adminLogs: [
          {
            id: `log-demo-${Date.now()}`,
            action: 'assign_admin_role_DEMO',
            actorUid: adminProfile?.uid || 'demo-super-admin',
            actorRole: adminProfile?.role || 'super_admin',
            targetCollection: 'admin_users',
            targetId: email.trim(),
            createdAt: nowIso,
          },
          ...prev.adminLogs,
        ],
      }));
      showToast(`Petugas DEMO ${displayName.trim()} (${ROLE_LABELS[role]}) ditambahkan.`);
      setEmail('');
      setDisplayName('');
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.assignAdminRole({
        email: email.trim(),
        displayName: displayName.trim(),
        role,
        status,
        canReadPlatformWallet: role === 'moderator' ? canReadPlatformWallet : undefined,
      });
      showToast(`Custom Claim & hak akses ${ROLE_LABELS[role]} berhasil diperbarui.`);
      setEmail('');
      setDisplayName('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menetapkan peran admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        adminSessions: prev.adminSessions.map((s) => (s.id === sessionId ? { ...s, status: 'revoked' } : s)),
      }));
      showToast('Sesi perangkat petugas DEMO dicabut.');
      return;
    }

    try {
      await AdminFunctions.revokeAdminSession({ sessionId });
      showToast('Sesi perangkat petugas dicabut.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencabut sesi.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Manajemen Admin, Moderator, Sesi &amp; Audit Log
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pengelolaan Firebase Custom Claims RBAC, perangkat aktif, serta catatan aktivitas audit yang tidak dapat dihapus.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      {adminProfile?.role === 'super_admin' && (
        <form onSubmit={handleAssignRole} className="rounded-2xl crystal-panel p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldPlus className="w-4 h-4 text-violet-300" />
            <span>Tambah / Perbarui Peran Administrator (Custom Claims)</span>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email akun petugas terdaftar"
              className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
            />
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nama Tampilan Petugas"
              className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
            >
              {Object.entries(ROLE_LABELS).map(([k, label]) => (
                <option key={k} value={k} className="bg-slate-900">{label}</option>
              ))}
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'active' | 'suspended')}
              className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
            >
              <option value="active" className="bg-slate-900">Aktif</option>
              <option value="suspended" className="bg-slate-900">Suspend</option>
            </select>
          </div>
          {role === 'moderator' && (
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={canReadPlatformWallet}
                onChange={(e) => setCanReadPlatformWallet(e.target.checked)}
              />
              <span>Berikan izin baca khusus Dompet Platform (default Moderator diblokir)</span>
            </label>
          )}
          <button type="submit" disabled={submitting} className="min-h-[42px] px-5 rounded-xl aurora-btn text-xs font-semibold text-white">
            {submitting ? 'Menyimpan...' : 'Tetapkan Peran & Custom Claim'}
          </button>
        </form>
      )}

      {admins.length === 0 ? (
        <EmptyCollectionState
          collectionName="admin_users"
          title="Belum Ada Daftar Petugas"
          description="Akun administrator yang telah diberi peran akan muncul beserta status aktif dan perangkat terakhirnya."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">Petugas</th>
                <th className="p-3.5">Peran</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Perangkat Terakhir</th>
                <th className="p-3.5">Login Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {admins.map((a) => (
                <tr key={a.id}>
                  <td className="p-3.5">
                    <p className="font-semibold text-white">{a.displayName}</p>
                    <p className="text-[11px] text-slate-400">{a.email}</p>
                  </td>
                  <td className="p-3.5 text-violet-300 font-semibold">{ROLE_LABELS[a.role] || a.role}</td>
                  <td className="p-3.5">
                    <SemanticStatusText status={a.status.toUpperCase()} tone={a.status === 'active' ? 'success' : 'danger'} />
                  </td>
                  <td className="p-3.5 text-slate-300 max-w-[200px] truncate">{a.lastDevice || '-'}</td>
                  <td className="p-3.5 text-slate-400">{formatTimestamp(a.lastLoginAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={sessions.length > 0 ? 'grid grid-cols-12 gap-5 items-start' : ''}>
        {sessions.length > 0 && (
          <div className="col-span-5 rounded-2xl crystal-panel p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Sesi Perangkat Administrator (/admin_sessions)</h2>
            <div className="space-y-2">
              {sessions.map((s) => (
                <div key={s.id} className="rounded-xl crystal-subtle px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-white">{s.deviceLabel || s.id}</p>
                    <p className="text-slate-400">UID: {s.uid} · Status: {s.status} · {formatTimestamp(s.lastActiveAt)}</p>
                  </div>
                  {s.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleRevokeSession(s.id)}
                      className="min-h-[32px] px-3 rounded-lg bg-rose-600/80 text-white font-semibold"
                    >
                      Cabut Sesi
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={sessions.length > 0 ? 'col-span-7 rounded-2xl crystal-panel p-5 space-y-3' : 'rounded-2xl crystal-panel p-5 space-y-3'}>
          <h2 className="font-display text-sm font-semibold text-white">Audit Log Permanen (/admin_logs — Append Only)</h2>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada log aktivitas tercatat.</p>
          ) : (
            <div className="space-y-2 max-h-[360px] overflow-y-auto admin-scroll">
              {logs.map((l) => (
                <div key={l.id} className="rounded-xl crystal-subtle px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-white">{String(l.action || 'EVENT')}</span> ·{' '}
                    <span className="text-violet-300">{String(l.actorRole || '-')}</span> ({String(l.actorUid || '-')})
                    <p className="text-slate-400">Target: {String(l.targetCollection || '-')} / {String(l.targetId || '-')}</p>
                  </div>
                  <span className="text-slate-400">{formatTimestamp(l.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
