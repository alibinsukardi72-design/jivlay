import React, { useCallback, useEffect, useState } from 'react';
import { Ban, RefreshCw, ShieldPlus, Trash2 } from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AdminModal,
  EmptyCollectionState,
  ErrorAlertStrip,
  RoleBlockedState,
  SemanticStatusText,
  formatTimestamp,
} from '../components/AdminUI';
import { db } from '../config/firebase';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import {
  AdminRole,
  AdminSessionRecord,
  AdminUserRecord,
  AuditLogDoc,
  ROLE_LABELS,
  toTimestampMs,
} from '../types/admin';

const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'alibinsukardi72@gmail.com';

export const AdminManagementPage: React.FC = () => {
  const { canAccessModule, showToast, adminProfile } = useAdminAuth();
  const isSuperAdmin = adminProfile?.role === 'super_admin';
  const allowed = canAccessModule('admin_management') && isSuperAdmin;

  const [loading, setLoading] = useState(true);
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRecord[]>([]);
  const [logs, setLogs] = useState<AuditLogDoc[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [targetUid, setTargetUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('moderator');
  const [assignReason, setAssignReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [confirmAction, setConfirmAction] = useState<{
    mode: 'block' | 'delete';
    target: AdminUserRecord;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');

  const writeAuditLog = useCallback(
    async (
      action: string,
      targetCollection: string,
      targetId: string,
      oldValue: Record<string, unknown> | null,
      newValue: Record<string, unknown> | null,
      reason: string
    ) => {
      if (!db || !adminProfile) return;
      const entry = {
        action,
        actorUid: adminProfile.uid,
        actorEmail: adminProfile.email || '',
        actorRole: adminProfile.role,
        targetCollection,
        targetId,
        oldValue,
        newValue,
        reason: reason.slice(0, 500),
        createdAt: serverTimestamp(),
      };
      await Promise.all([
        addDoc(collection(db, 'admin_logs'), entry),
        addDoc(collection(db, 'audit_logs'), entry),
      ]).catch(() => undefined);
    },
    [adminProfile]
  );

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);

    const [aRes, sRes, lRes, audRes] = await Promise.all([
      fetchCollectionSafe<AdminUserRecord>('admin_users', { maxLimit: 120 }),
      fetchCollectionSafe<AdminSessionRecord>('admin_sessions', { orderByField: 'lastActiveAt', maxLimit: 100 }),
      fetchCollectionSafe<AuditLogDoc>('admin_logs', { orderByField: 'createdAt', maxLimit: 150 }),
      fetchCollectionSafe<AuditLogDoc>('audit_logs', { orderByField: 'createdAt', maxLimit: 100 }),
    ]);

    const mergedLogs = [...lRes.items, ...audRes.items].sort(
      (a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt)
    );

    setErrorMsg(aRes.error || sRes.error || lRes.error || null);
    setAdmins(aRes.items);
    setSessions(sRes.items);
    setLogs(mergedLogs);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Manajemen Admin & Moderator"
        requiredRoles="Super Admin"
      />
    );
  }

  const revokeAllSessionsForUid = async (uid: string) => {
    if (!db) return;
    const firestore = db;
    const activeSessions = sessions.filter((s) => s.uid === uid && s.status === 'active');
    await Promise.all(
      activeSessions.map((s) =>
        updateDoc(doc(firestore, 'admin_sessions', s.id), {
          status: 'revoked',
          revokedBy: adminProfile?.uid || '',
          revokedAt: serverTimestamp(),
          lastActiveAt: serverTimestamp(),
        }).catch(() => undefined)
      )
    );
    await AdminFunctions.revokeAdminSession({ targetUid: uid }).catch(() => undefined);
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !adminProfile) return;
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim();
    const cleanUid = targetUid.trim();
    const cleanReason = assignReason.trim() || `Penambahan akun ${ROLE_LABELS[role]}`;

    if (!cleanEmail || !cleanName) {
      showToast('Email dan Nama petugas wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      let savedUid = cleanUid;
      try {
        const res = await AdminFunctions.assignAdminRole({
          targetUid: cleanUid || undefined,
          email: cleanEmail,
          displayName: cleanName,
          role,
          status: 'active',
        });
        savedUid = res.uid || cleanUid;
      } catch {
        // Direct Firestore fallback when Cloud Functions are unavailable
        if (!cleanUid) {
          throw new Error(
            'Cloud Functions belum tersedia. Isi kolom UID Firebase Auth petugas untuk menyimpan langsung ke Firestore.'
          );
        }
        await setDoc(doc(db, 'admin_users', cleanUid), {
          uid: cleanUid,
          email: cleanEmail,
          displayName: cleanName,
          role,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await writeAuditLog(
        'ADMIN_ROLE_ASSIGNED',
        'admin_users',
        savedUid || cleanEmail,
        null,
        { email: cleanEmail, displayName: cleanName, role, status: 'active' },
        cleanReason
      );

      showToast(`Akun ${ROLE_LABELS[role]} berhasil ditambahkan.`);
      setTargetUid('');
      setEmail('');
      setDisplayName('');
      setAssignReason('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menetapkan peran petugas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExecuteConfirm = async () => {
    if (!db || !confirmAction || !adminProfile) return;
    const reason = actionReason.trim();
    if (!reason) {
      showToast('Alasan wajib diisi sebelum melanjutkan.');
      return;
    }

    const { mode, target } = confirmAction;
    const targetEmail = (target.email || '').toLowerCase();
    if (targetEmail === BOOTSTRAPPED_SUPER_ADMIN_EMAIL || target.uid === adminProfile.uid) {
      showToast('Tidak dapat memblokir atau menghapus akun Super Admin utama.');
      return;
    }

    const oldSnapshot: Record<string, unknown> = {
      uid: target.uid || target.id,
      email: target.email || '',
      displayName: target.displayName || '',
      role: target.role,
      status: target.status,
    };

    setSubmitting(true);
    try {
      // Immediately terminate any active session
      await revokeAllSessionsForUid(target.uid || target.id);

      if (mode === 'block') {
        await updateDoc(doc(db, 'admin_users', target.id), {
          status: 'blocked',
          previousRole: target.role !== 'revoked' ? target.role : 'moderator',
          role: 'revoked',
          blockedReason: reason,
          blockedAt: serverTimestamp(),
          blockedBy: adminProfile.uid,
          blockedByEmail: adminProfile.email || '',
          updatedAt: serverTimestamp(),
        });

        await writeAuditLog(
          'MODERATOR_BLOCKED',
          'admin_users',
          target.id,
          oldSnapshot,
          { ...oldSnapshot, status: 'blocked', role: 'revoked', blockedReason: reason },
          reason
        );
        showToast(`Akun ${target.email} diblokir, role dicabut & sesi aktif diputus paksa.`);
      } else {
        await deleteDoc(doc(db, 'admin_users', target.id));
        // Audit logs remain permanently even after the moderator doc is deleted
        await writeAuditLog(
          'MODERATOR_DELETED',
          'admin_users',
          target.id,
          oldSnapshot,
          null,
          reason
        );
        showToast(`Akun ${target.email} dihapus. Riwayat audit log tetap tersimpan permanen.`);
      }

      setConfirmAction(null);
      setActionReason('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menjalankan tindakan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeSession = async (session: AdminSessionRecord) => {
    if (!db || !adminProfile) return;
    try {
      await updateDoc(doc(db, 'admin_sessions', session.id), {
        status: 'revoked',
        revokedBy: adminProfile.uid,
        revokedAt: serverTimestamp(),
        lastActiveAt: serverTimestamp(),
      });
      await writeAuditLog(
        'SESSION_REVOKED',
        'admin_sessions',
        session.id,
        { uid: session.uid, status: 'active' },
        { uid: session.uid, status: 'revoked' },
        'Pemutusan sesi manual oleh Super Admin'
      );
      showToast('Sesi perangkat petugas diputus paksa.');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencabut sesi.');
    }
  };

  const moderators = admins.filter(
    (a) => a.role === 'moderator' || a.previousRole === 'moderator' || a.role === 'revoked'
  );
  const otherAdmins = admins.filter(
    (a) => a.role !== 'moderator' && a.previousRole !== 'moderator' && a.role !== 'revoked'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Manajemen Akun Moderator, Admin &amp; Audit Log
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Khusus Super Admin: kelola moderator, blokir/putus sesi paksa, hapus akun, dan tinjau audit log permanen.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      {/* Form tambah moderator / admin */}
      <form onSubmit={handleAssignRole} className="rounded-2xl crystal-panel p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <ShieldPlus className="w-4 h-4 text-violet-300" />
          <span>Tambah / Tetapkan Peran Moderator atau Admin</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            value={targetUid}
            onChange={(e) => setTargetUid(e.target.value)}
            placeholder="UID Firebase Auth (opsional)"
            className="min-h-[42px] rounded-xl crystal-input px-3 text-xs font-mono-num"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email petugas terdaftar"
            className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
          />
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Nama Lengkap Petugas"
            className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
            className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
          >
            <option value="moderator" className="bg-slate-900">Moderator (Terbatas)</option>
            <option value="super_admin" className="bg-slate-900">Super Admin</option>
          </select>
          <input
            type="text"
            value={assignReason}
            onChange={(e) => setAssignReason(e.target.value)}
            placeholder="Alasan / catatan (audit)"
            className="min-h-[42px] rounded-xl crystal-input px-3 text-xs"
          />
        </div>
        <p className="text-[11px] text-slate-400">
          Catatan: Moderator otomatis diblokir dari semua menu keuangan, E-Wallet, harga/tarif, dan promo di UI maupun aturan server Firestore.
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[42px] px-5 rounded-xl aurora-btn text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Menyimpan...' : 'Simpan Akun Petugas'}
        </button>
      </form>

      {/* Daftar Moderator */}
      <div className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-white">
          Daftar Akun Moderator ({moderators.length})
        </h2>
        {moderators.length === 0 ? (
          <EmptyCollectionState
            collectionName="admin_users"
            title="Belum Ada Akun Moderator"
            description="Tambahkan moderator menggunakan form di atas. Moderator yang diblokir atau dihapus tidak dapat masuk kembali."
          />
        ) : (
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">Nama</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Terakhir Login</th>
                  <th className="p-3.5">Keterangan Blokir</th>
                  <th className="p-3.5 text-right">Aksi Super Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {moderators.map((m) => {
                  const isActive = m.status === 'active' && m.role !== 'revoked';
                  const isProtected =
                    (m.email || '').toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL ||
                    m.uid === adminProfile?.uid;
                  return (
                    <tr key={m.id}>
                      <td className="p-3.5 font-semibold text-white">{m.displayName || m.id}</td>
                      <td className="p-3.5 text-slate-300">{m.email}</td>
                      <td className="p-3.5">
                        <SemanticStatusText
                          status={isActive ? 'AKTIF' : 'NONAKTIF / DIBLOKIR'}
                          tone={isActive ? 'success' : 'danger'}
                        />
                      </td>
                      <td className="p-3.5 text-slate-400">{formatTimestamp(m.lastLoginAt)}</td>
                      <td className="p-3.5 text-slate-400 max-w-[200px] truncate">
                        {m.blockedReason || '-'}
                      </td>
                      <td className="p-3.5 text-right">
                        {!isProtected && (
                          <div className="inline-flex items-center gap-1.5">
                            {isActive && (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmAction({ mode: 'block', target: m });
                                  setActionReason('');
                                }}
                                className="min-h-[32px] px-2.5 rounded-lg bg-amber-600/85 hover:bg-amber-500 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Blokir</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmAction({ mode: 'delete', target: m });
                                setActionReason('');
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Daftar Admin Lain */}
      {otherAdmins.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">
            Akun Super Admin &amp; Petugas Lain ({otherAdmins.length})
          </h2>
          <div className="rounded-2xl crystal-panel overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="p-3.5">Nama</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">Role</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Terakhir Login</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {otherAdmins.map((a) => (
                  <tr key={a.id}>
                    <td className="p-3.5 font-semibold text-white">{a.displayName}</td>
                    <td className="p-3.5 text-slate-300">{a.email}</td>
                    <td className="p-3.5 text-violet-300 font-semibold">
                      {a.role !== 'revoked' ? ROLE_LABELS[a.role] : 'Dicabut'}
                    </td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={a.status === 'active' ? 'AKTIF' : 'NONAKTIF'}
                        tone={a.status === 'active' ? 'success' : 'danger'}
                      />
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(a.lastLoginAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sesi Aktif & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 rounded-2xl crystal-panel p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">Sesi Aktif Petugas</h2>
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada sesi aktif tercatat.</p>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto admin-scroll">
              {sessions.map((s) => (
                <div key={s.id} className="rounded-xl crystal-subtle px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{s.deviceLabel || s.id}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {s.uid} · {s.status} · {formatTimestamp(s.lastActiveAt)}
                    </p>
                  </div>
                  {s.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => void handleRevokeSession(s)}
                      className="min-h-[30px] px-3 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                    >
                      Putus Sesi
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl crystal-panel p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-white">
            Audit Log Permanen (Tidak Dapat Dihapus)
          </h2>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada catatan audit.</p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto admin-scroll">
              {logs.map((l) => (
                <div key={l.id} className="rounded-xl crystal-subtle px-3.5 py-3 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-white">{String(l.action || 'EVENT')}</span>{' '}
                      <span className="text-violet-300">({String(l.actorRole || '-')})</span>
                    </div>
                    <span className="text-[11px] text-slate-400">{formatTimestamp(l.createdAt)}</span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Pelaku: <span className="text-white">{String(l.actorEmail || l.actorUid || '-')}</span> · Target:{' '}
                    <code className="text-violet-300">{String(l.targetCollection || '-')}/{String(l.targetId || '-')}</code>
                  </p>
                  {l.reason && (
                    <p className="text-[11px] text-amber-200">
                      Alasan: <span className="text-white">{String(l.reason)}</span>
                    </p>
                  )}
                  {(l.oldValue || l.newValue) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[10px] font-mono-num">
                      <div className="rounded-lg bg-rose-500/10 border border-rose-400/20 p-2 text-rose-200 break-all">
                        <span className="font-bold block mb-0.5">Nilai Lama:</span>
                        {l.oldValue ? JSON.stringify(l.oldValue) : 'null'}
                      </div>
                      <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/20 p-2 text-emerald-200 break-all">
                        <span className="font-bold block mb-0.5">Nilai Baru:</span>
                        {l.newValue ? JSON.stringify(l.newValue) : 'null'}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal with Mandatory Reason */}
      <AdminModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.mode === 'block'
            ? `Konfirmasi Blokir Moderator · ${confirmAction.target.displayName}`
            : `Konfirmasi Hapus Moderator · ${confirmAction?.target.displayName || ''}`
        }
        onClose={() => setConfirmAction(null)}
      >
        {confirmAction && (
          <div className="space-y-4 text-xs">
            <p className="text-slate-300 leading-relaxed">
              {confirmAction.mode === 'block' ? (
                <>
                  Akun <strong className="text-white">{confirmAction.target.email}</strong> akan langsung{' '}
                  <strong className="text-amber-300">diblokir</strong>, sesi aktifnya diputus paksa saat ini juga,
                  dan role moderatornya dicabut.
                </>
              ) : (
                <>
                  Akun <strong className="text-white">{confirmAction.target.email}</strong> akan{' '}
                  <strong className="text-rose-300">dihapus</strong> sehingga tidak bisa login kembali.
                  Seluruh riwayat audit log moderator ini tetap tersimpan permanen sebagai bukti.
                </>
              )}
            </p>
            <div>
              <label className="block text-slate-300 mb-1">
                Alasan Wajib (misal: &quot;melanggar&quot; atau &quot;sudah dipecat&quot;)
              </label>
              <input
                type="text"
                required
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Tulis alasan blokir / penghapusan..."
                className="w-full min-h-[40px] rounded-xl crystal-input px-3"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[38px] px-4 rounded-xl crystal-subtle text-slate-300 font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting || !actionReason.trim()}
                onClick={() => void handleExecuteConfirm()}
                className={`min-h-[38px] px-4 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-50 ${
                  confirmAction.mode === 'block'
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {submitting
                  ? 'Memproses...'
                  : confirmAction.mode === 'block'
                  ? 'Ya, Blokir & Putus Sesi'
                  : 'Ya, Hapus Moderator'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
