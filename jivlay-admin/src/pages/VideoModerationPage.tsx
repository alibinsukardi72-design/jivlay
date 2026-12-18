import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  AdminModal,
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatTimestamp,
} from '../components/AdminUI';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { AdminFunctions } from '../services/functionsClient';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

export const VideoModerationPage: React.FC = () => {
  const { canAccessModule, showToast, isDemoMode, demoData, updateDemoData } = useAdminAuth();
  const allowed = canAccessModule('video_moderation');

  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState<GenericFirestoreDoc[]>([]);
  const [videoReports, setVideoReports] = useState<GenericFirestoreDoc[]>([]);
  const [modActions, setModActions] = useState<GenericFirestoreDoc[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'flagged' | 'appeal'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedVideo, setSelectedVideo] = useState<GenericFirestoreDoc | null>(null);
  const [decision, setDecision] = useState('dismiss');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setVideos(demoData.videos);
      setVideoReports(demoData.videoReports);
      setModActions(demoData.moderatorActions.filter((a) => a.targetType === 'video' || a.sourceCollection === 'videos'));
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [vRes, vrRes, maRes] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('videos', { orderByField: 'createdAt', maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('video_reports', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('moderator_actions', { orderByField: 'createdAt', maxLimit: 80 }),
    ]);
    setErrorMsg(vRes.error || vrRes.error || maRes.error || null);
    setVideos(vRes.items);
    setVideoReports(vrRes.items);
    setModActions(maRes.items.filter((a) => a.targetType === 'video' || a.sourceCollection === 'videos'));
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Moderasi Konten Video"
        requiredRoles="Super Admin, Security Admin, Moderator"
      />
    );
  }

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVideo) return;
    if (isDemoMode) {
      const nextModStatus =
        decision === 'remove_content'
          ? 'removed'
          : decision === 'escalate_admin'
            ? 'flagged'
            : 'approved';
      const nowIso = new Date().toISOString();
      updateDemoData((prev) => ({
        ...prev,
        videos: prev.videos.map((v) =>
          v.id === selectedVideo.id
            ? {
                ...v,
                moderationStatus: nextModStatus,
                appealStatus: decision === 'approve_appeal' ? 'approved' : v.appealStatus,
              }
            : v
        ),
        moderatorActions: [
          {
            id: `ma-demo-${Date.now()}`,
            action: decision,
            targetType: 'video',
            targetId: selectedVideo.id,
            sourceCollection: 'videos',
            reason: `[DEMO] ${reason.trim()}`,
            createdAt: nowIso,
          },
          ...prev.moderatorActions,
        ],
      }));
      showToast('Keputusan moderasi video DEMO berhasil disimpan.');
      setSelectedVideo(null);
      setReason('');
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.moderateCaseAction({
        sourceCollection: 'videos',
        docId: selectedVideo.id,
        targetType: 'video',
        targetId: selectedVideo.id,
        action: decision,
        reason: reason.trim(),
      });
      showToast('Keputusan moderasi video berhasil dicatat.');
      setSelectedVideo(null);
      setReason('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan keputusan video.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredVideos = videos.filter((v) => {
    const st = String(v.moderationStatus || v.status || 'approved');
    if (statusFilter === 'pending') return st === 'pending';
    if (statusFilter === 'flagged') return st === 'flagged' || Number(v.aiRiskScore ?? 0) >= 60;
    if (statusFilter === 'appeal') return v.appealStatus === 'pending';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Moderasi Konten Video &amp; Banding
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pengawasan video feed JIVLAY, skor risiko AI, laporan komentar/video, serta antrean banding pembuat konten.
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

      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Total Video" value={videos.length} sublabel="/videos" />
        <MetricCard label="Menunggu Review" value={videos.filter((v) => v.moderationStatus === 'pending').length} tone="warning" />
        <MetricCard label="Laporan Video Masuk" value={videoReports.length} sublabel="/video_reports" tone={videoReports.length > 0 ? 'danger' : 'neutral'} />
        <MetricCard label="Pengajuan Banding" value={videos.filter((v) => v.appealStatus === 'pending').length} tone="warning" />
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all' as const, label: 'Semua Video' },
          { id: 'pending' as const, label: 'Menunggu Review' },
          { id: 'flagged' as const, label: 'Risiko AI Tinggi' },
          { id: 'appeal' as const, label: 'Antrean Banding' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatusFilter(f.id)}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold ${statusFilter === f.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className={modActions.length > 0 ? 'grid grid-cols-12 gap-5 items-start' : ''}>
        <div className={modActions.length > 0 ? 'col-span-8 min-w-0' : ''}>
          {filteredVideos.length === 0 ? (
            <EmptyCollectionState
              collectionName="videos"
              title="Belum Ada Video yang Perlu Ditinjau"
              description="Video yang diunggah pengguna di aplikasi JIVLAY beserta skor deteksi AI dan laporan pengguna tampil di sini."
            />
          ) : (
            <div className="rounded-2xl crystal-panel overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-3.5">ID Video / Judul</th>
                    <th className="p-3.5">Pembuat</th>
                    <th className="p-3.5">Skor AI</th>
                    <th className="p-3.5">Status Moderasi</th>
                    <th className="p-3.5">Banding</th>
                    <th className="p-3.5 text-right">Keputusan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredVideos.map((v) => (
                    <tr key={v.id}>
                      <td className="p-3.5 text-white">
                        <p className="font-semibold truncate max-w-[220px]">{String(v.caption || v.title || v.id)}</p>
                        <p className="font-mono-num text-[11px] text-slate-400">{v.id}</p>
                      </td>
                      <td className="p-3.5 text-slate-300">{String(v.authorName || v.authorId || v.uid || '-')}</td>
                      <td className="p-3.5 font-mono-num text-amber-300">{Number(v.aiRiskScore ?? 0)}</td>
                      <td className="p-3.5">
                        <SemanticStatusText
                          status={String(v.moderationStatus || v.status || 'approved').toUpperCase()}
                          tone={v.moderationStatus === 'removed' || v.moderationStatus === 'flagged' ? 'danger' : 'success'}
                        />
                      </td>
                      <td className="p-3.5 text-slate-300">{String(v.appealStatus || '-')}</td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedVideo(v)}
                          className="min-h-[34px] px-3 rounded-lg aurora-btn text-xs font-semibold text-white"
                        >
                          Periksa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {modActions.length > 0 && (
          <div className="col-span-4 rounded-2xl crystal-panel p-5 space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-white">Riwayat Tindakan Moderator Video</h3>
            {modActions.slice(0, 8).map((a) => (
              <div key={a.id} className="rounded-xl crystal-subtle px-3.5 py-2.5 flex flex-col gap-1 text-xs text-slate-300">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-white">{String(a.action)}</b>
                  <span className="text-[11px] text-slate-400">{formatTimestamp(a.createdAt)}</span>
                </div>
                <span className="text-slate-300">{String(a.targetId)} · {String(a.reason || '-')}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <AdminModal open={Boolean(selectedVideo)} title={`Pemeriksaan Video · ${selectedVideo?.id ?? ''}`} onClose={() => setSelectedVideo(null)}>
        {selectedVideo && (
          <form onSubmit={handleDecision} className="space-y-4">
            <div className="rounded-xl crystal-subtle p-3.5 text-xs space-y-1.5 text-slate-300">
              <p>Caption: <span className="text-white">{String(selectedVideo.caption || '-')}</span></p>
              <p>Komentar Dilaporkan: <span className="text-white">{String(selectedVideo.reportedCommentsCount ?? 0)}</span></p>
              <p>Alasan Banding: <span className="text-amber-200">{String(selectedVideo.appealReason || 'Tidak ada banding')}</span></p>
              {typeof selectedVideo.videoUrl === 'string' && selectedVideo.videoUrl && (
                <video src={selectedVideo.videoUrl} controls className="w-full max-h-60 rounded-xl bg-black mt-2" />
              )}
            </div>

            <select
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
              className="w-full min-h-[44px] rounded-xl crystal-input px-3.5 text-sm"
            >
              <option value="dismiss" className="bg-slate-900">Setujui / Aman</option>
              <option value="approve_appeal" className="bg-slate-900">Terima Banding &amp; Pulihkan Video</option>
              <option value="warn" className="bg-slate-900">Peringatan Pembuat Konten</option>
              <option value="remove_content" className="bg-slate-900">Hapus Video Permanen</option>
              <option value="escalate_admin" className="bg-slate-900">Eskalasi ke Security Admin</option>
            </select>

            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Catatan alasan keputusan moderasi..."
              className="w-full rounded-xl crystal-input p-3 text-sm"
            />

            <button type="submit" disabled={submitting} className="w-full min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white">
              {submitting ? 'Memproses...' : 'Simpan Keputusan Moderasi'}
            </button>
          </form>
        )}
      </AdminModal>
    </div>
  );
};
