import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import {
  AdminModal,
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  SemanticStatusText,
  formatTimestamp,
} from '../components/AdminUI';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

type SecurityTab = 'ai_layer1' | 'moderator_layer2' | 'reports_layer3';

export const SecurityCenterPage: React.FC = () => {
  const { showToast, isDemoMode, demoData, updateDemoData, adminProfile } = useAdminAuth();
  const [tab, setTab] = useState<SecurityTab>('ai_layer1');
  const [loading, setLoading] = useState(true);
  const [aiEvents, setAiEvents] = useState<GenericFirestoreDoc[]>([]);
  const [riskScores, setRiskScores] = useState<GenericFirestoreDoc[]>([]);
  const [modQueue, setModQueue] = useState<GenericFirestoreDoc[]>([]);
  const [userReports, setUserReports] = useState<GenericFirestoreDoc[]>([]);
  const [modActions, setModActions] = useState<GenericFirestoreDoc[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const [selectedItem, setSelectedItem] = useState<{
    sourceCollection: string;
    doc: GenericFirestoreDoc;
  } | null>(null);
  const [actionType, setActionType] = useState('warn');
  const [actionReason, setActionReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    if (isDemoMode) {
      setAiEvents(demoData.aiSecurityEvents);
      setRiskScores(demoData.riskScores);
      setModQueue(demoData.moderationQueue);
      setUserReports(demoData.userReports);
      setModActions(demoData.moderatorActions);
      setErrors([]);
      setLoading(false);
      return;
    }
    const [aiRes, riskRes, queueRes, reportRes, actionsRes] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('ai_security_events', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('risk_scores', { maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('moderation_queue', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('user_reports', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('moderator_actions', { orderByField: 'createdAt', maxLimit: 50 }),
    ]);

    const errs = [aiRes.error, riskRes.error, queueRes.error, reportRes.error, actionsRes.error].filter(
      (e): e is string => Boolean(e)
    );
    setErrors(Array.from(new Set(errs)));
    setAiEvents(aiRes.items);
    setRiskScores(riskRes.items);
    setModQueue(queueRes.items);
    setUserReports(reportRes.items);
    setModActions(actionsRes.items);
    setLoading(false);
  }, [demoData, isDemoMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setSubmitting(true);

    if (isDemoMode) {
      const nextStatus = actionType === 'escalate_admin' ? 'escalated' : 'resolved';
      const targetId = String(selectedItem.doc.targetId || selectedItem.doc.reportedUserId || selectedItem.doc.id);
      const nowIso = new Date().toISOString();

      updateDemoData((prev) => ({
        ...prev,
        aiSecurityEvents:
          selectedItem.sourceCollection === 'ai_security_events'
            ? prev.aiSecurityEvents.map((ev) => (ev.id === selectedItem.doc.id ? { ...ev, status: nextStatus } : ev))
            : prev.aiSecurityEvents,
        moderationQueue:
          selectedItem.sourceCollection === 'moderation_queue'
            ? prev.moderationQueue.map((q) => (q.id === selectedItem.doc.id ? { ...q, status: nextStatus } : q))
            : prev.moderationQueue,
        userReports:
          selectedItem.sourceCollection === 'user_reports'
            ? prev.userReports.map((r) => (r.id === selectedItem.doc.id ? { ...r, status: nextStatus } : r))
            : prev.userReports,
        moderatorActions: [
          {
            id: `ma-demo-${Date.now()}`,
            action: actionType,
            targetType: String(selectedItem.doc.targetType || 'account'),
            targetId,
            sourceCollection: selectedItem.sourceCollection,
            reason: `[DEMO] ${actionReason.trim()}`,
            createdAt: nowIso,
          },
          ...prev.moderatorActions,
        ],
        adminLogs: [
          {
            id: `log-demo-${Date.now()}`,
            action: `moderate_${actionType}_DEMO`,
            actorUid: adminProfile?.uid || 'demo-admin',
            actorRole: adminProfile?.role || 'moderator',
            targetCollection: selectedItem.sourceCollection,
            targetId: selectedItem.doc.id,
            createdAt: nowIso,
          },
          ...prev.adminLogs,
        ],
      }));
      showToast('Keputusan moderasi DEMO tersimpan ke simulasi audit log.');
      setSelectedItem(null);
      setActionReason('');
      setSubmitting(false);
      return;
    }

    try {
      await AdminFunctions.moderateCaseAction({
        sourceCollection: selectedItem.sourceCollection,
        docId: selectedItem.doc.id,
        targetType: String(selectedItem.doc.targetType || 'account'),
        targetId: String(selectedItem.doc.targetId || selectedItem.doc.reportedUserId || selectedItem.doc.id),
        action: actionType,
        reason: actionReason.trim(),
      });
      showToast('Keputusan moderasi manusia tersimpan ke audit log.');
      setSelectedItem(null);
      setActionReason('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menjalankan keputusan moderasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Sistem Keamanan 3 Lapis
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Lapis 1 Deteksi AI (tanpa ban permanen otomatis) · Lapis 2 Moderator Manusia · Lapis 3 Eskalasi Admin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Segarkan</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errors.length > 0 && <ErrorAlertStrip message={errors[0]} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Sinyal AI Terdeteksi" value={aiEvents.length} sublabel="/ai_security_events" tone={aiEvents.length > 0 ? 'warning' : 'neutral'} />
        <MetricCard label="Skor Risiko Akun" value={riskScores.length} sublabel="/risk_scores" />
        <MetricCard label="Antrean Moderator" value={modQueue.filter((q) => q.status !== 'resolved').length} sublabel="/moderation_queue" tone="warning" />
        <MetricCard label="Laporan Pengguna" value={userReports.filter((r) => r.status !== 'resolved').length} sublabel="/user_reports" tone="danger" />
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'ai_layer1' as const, label: 'Lapis 1: AI Protection' },
          { id: 'moderator_layer2' as const, label: 'Lapis 2: Moderator Manusia' },
          { id: 'reports_layer3' as const, label: 'Lapis 3: Laporan & Eskalasi' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors ${
              tab === t.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300 hover:bg-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'ai_layer1' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-violet-400/25 bg-violet-500/10 px-4 py-3 text-xs text-violet-100 flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 text-violet-300" />
            <span>
              Aturan Wajib: Lapis 1 AI hanya menandai risiko dan meninjau sementara. AI dilarang melakukan pemblokiran permanen tanpa keputusan Admin/Moderator manusia.
            </span>
          </div>

          {aiEvents.length === 0 ? (
            <EmptyCollectionState
              collectionName="ai_security_events"
              title="Belum Ada Sinyal Anomali AI"
              description="Deteksi spam, kecurangan GPS, akun duplikat, penipuan order, serta konten terlarang akan muncul di tabel ini untuk ditinjau petugas."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">Jenis Deteksi</th>
                    <th className="p-3.5">Target</th>
                    <th className="p-3.5">Tingkat Risiko</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Waktu</th>
                    <th className="p-3.5 text-right">Aksi Manusia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {aiEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-white/[0.03]">
                      <td className="p-3.5 font-semibold text-white">{String(ev.eventType || ev.category || 'Anomali')}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{String(ev.targetId || ev.uid || ev.id)}</td>
                      <td className="p-3.5">
                        <SemanticStatusText
                          status={String(ev.severity || 'medium').toUpperCase()}
                          tone={ev.severity === 'critical' || ev.severity === 'high' ? 'danger' : 'warning'}
                        />
                      </td>
                      <td className="p-3.5 text-slate-300">{String(ev.status || 'pending_review')}</td>
                      <td className="p-3.5 text-slate-400">{formatTimestamp(ev.createdAt)}</td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedItem({ sourceCollection: 'ai_security_events', doc: ev });
                            setActionType('warn');
                          }}
                          className="min-h-[34px] px-3 rounded-lg aurora-btn text-xs font-semibold text-white"
                        >
                          Tinjau Kasus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'moderator_layer2' && (
        <div className="space-y-5">
          {modQueue.length === 0 ? (
            <EmptyCollectionState
              collectionName="moderation_queue"
              title="Antrean Moderasi Manusia Kosong"
              description="Semua kasus konten video, komentar, atau akun yang ditandai untuk verifikasi manusia akan tampil di antrean ini."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">ID Kasus</th>
                    <th className="p-3.5">Tipe Target</th>
                    <th className="p-3.5">Alasan AI / Pelapor</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Keputusan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {modQueue.map((q) => (
                    <tr key={q.id}>
                      <td className="p-3.5 font-mono-num text-white">{q.id}</td>
                      <td className="p-3.5 text-slate-300">{String(q.targetType || 'content')}</td>
                      <td className="p-3.5 text-slate-300">{String(q.reason || q.description || '-')}</td>
                      <td className="p-3.5">
                        <SemanticStatusText status={String(q.status || 'pending')} tone={q.status === 'resolved' ? 'success' : 'warning'} />
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedItem({ sourceCollection: 'moderation_queue', doc: q })}
                          className="min-h-[34px] px-3 rounded-lg aurora-btn text-xs font-semibold text-white"
                        >
                          Putuskan
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="rounded-2xl crystal-panel p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-white">Riwayat Keputusan Moderator (/moderator_actions)</h3>
            {modActions.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada riwayat aksi moderator tersimpan.</p>
            ) : (
              <div className="space-y-2">
                {modActions.slice(0, 10).map((act) => (
                  <div key={act.id} className="rounded-xl crystal-subtle px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-white">{String(act.action)}</span> · Target{' '}
                      <span className="font-mono-num text-violet-300">{String(act.targetId)}</span>
                      <p className="text-slate-400">{String(act.reason || '-')}</p>
                    </div>
                    <span className="text-slate-400">{formatTimestamp(act.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'reports_layer3' && (
        <div>
          {userReports.length === 0 ? (
            <EmptyCollectionState
              collectionName="user_reports"
              title="Belum Ada Laporan Pengguna"
              description="Laporan driver, laporan customer, penyalahgunaan video, serta sengketa pembatalan order akan tercatat dengan nomor kasus resmi."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">Nomor Kasus</th>
                    <th className="p-3.5">Kategori</th>
                    <th className="p-3.5">Pelapor</th>
                    <th className="p-3.5">Prioritas</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {userReports.map((rep) => (
                    <tr key={rep.id}>
                      <td className="p-3.5 font-mono-num text-white">{String(rep.caseNumber || rep.id)}</td>
                      <td className="p-3.5 text-slate-300">{String(rep.category || 'umum')}</td>
                      <td className="p-3.5 font-mono-num text-slate-300">{String(rep.reporterId || '-')}</td>
                      <td className="p-3.5">
                        <SemanticStatusText
                          status={String(rep.priority || 'normal').toUpperCase()}
                          tone={rep.priority === 'critical' || rep.priority === 'high' ? 'danger' : 'info'}
                        />
                      </td>
                      <td className="p-3.5 text-slate-300">{String(rep.status || 'open')}</td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedItem({ sourceCollection: 'user_reports', doc: rep })}
                          className="min-h-[34px] px-3 rounded-lg aurora-btn text-xs font-semibold text-white"
                        >
                          Tangani Kasus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <AdminModal
        open={Boolean(selectedItem)}
        title={`Keputusan Petugas · ${selectedItem?.doc.id ?? ''}`}
        onClose={() => setSelectedItem(null)}
      >
        {selectedItem && (
          <form onSubmit={handleSubmitDecision} className="space-y-4">
            <div className="rounded-xl crystal-subtle p-3.5 text-xs space-y-1 text-slate-300">
              <p>Koleksi: <span className="text-white font-mono-num">/{selectedItem.sourceCollection}</span></p>
              <p>Ringkasan: <span className="text-white">{String(selectedItem.doc.description || selectedItem.doc.reason || selectedItem.doc.eventType || '-')}</span></p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Tindakan Resmi Petugas</label>
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
                className="w-full min-h-[44px] rounded-xl crystal-input px-3.5 text-sm"
              >
                <option value="dismiss" className="bg-slate-900">Abaikan / Tandai Aman (False Positive)</option>
                <option value="warn" className="bg-slate-900">Kirim Peringatan Resmi</option>
                <option value="temp_restrict" className="bg-slate-900">Pembatasan Sementara</option>
                <option value="remove_content" className="bg-slate-900">Hapus Konten Melanggar</option>
                <option value="escalate_admin" className="bg-slate-900">Eskalasi ke Super / Security Admin</option>
                <option value="permanent_ban" className="bg-slate-900">Blokir Permanen (Khusus Super / Security Admin)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Catatan Audit Wajib</label>
              <textarea
                required
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Tuliskan alasan dan bukti keputusan petugas..."
                className="w-full rounded-xl crystal-input p-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white"
            >
              {submitting ? 'Menyimpan Keputusan...' : 'Eksekusi & Catat ke Audit Log'}
            </button>
          </form>
        )}
      </AdminModal>
    </div>
  );
};
