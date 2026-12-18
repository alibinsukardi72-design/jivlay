import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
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

interface CombinedIncident {
  collectionName: 'sos_alerts' | 'emergency_cases' | 'incident_cases';
  doc: GenericFirestoreDoc;
}

export const EmergencyIncidentPage: React.FC = () => {
  const { showToast, isDemoMode, demoData, updateDemoData } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<CombinedIncident[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<CombinedIncident | null>(null);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('investigating');
  const [submitting, setSubmitting] = useState(false);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    if (isDemoMode) {
      setItems([
        ...demoData.sosAlerts.map((doc) => ({ collectionName: 'sos_alerts' as const, doc })),
        ...demoData.emergencyCases.map((doc) => ({ collectionName: 'emergency_cases' as const, doc })),
        ...demoData.incidentCases.map((doc) => ({ collectionName: 'incident_cases' as const, doc })),
      ]);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [sosRes, emRes, incRes] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('sos_alerts', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('emergency_cases', { orderByField: 'createdAt', maxLimit: 100 }),
      fetchCollectionSafe<GenericFirestoreDoc>('incident_cases', { orderByField: 'createdAt', maxLimit: 100 }),
    ]);
    setErrorMsg(sosRes.error || emRes.error || incRes.error || null);
    setItems([
      ...sosRes.items.map((doc) => ({ collectionName: 'sos_alerts' as const, doc })),
      ...emRes.items.map((doc) => ({ collectionName: 'emergency_cases' as const, doc })),
      ...incRes.items.map((doc) => ({ collectionName: 'incident_cases' as const, doc })),
    ]);
    setLoading(false);
  }, [demoData, isDemoMode]);

  useEffect(() => {
    void loadIncidents();
  }, [loadIncidents]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        sosAlerts:
          selected.collectionName === 'sos_alerts'
            ? prev.sosAlerts.map((d) => (d.id === selected.doc.id ? { ...d, status, resolutionNote: note } : d))
            : prev.sosAlerts,
        emergencyCases:
          selected.collectionName === 'emergency_cases'
            ? prev.emergencyCases.map((d) => (d.id === selected.doc.id ? { ...d, status, resolutionNote: note } : d))
            : prev.emergencyCases,
        incidentCases:
          selected.collectionName === 'incident_cases'
            ? prev.incidentCases.map((d) => (d.id === selected.doc.id ? { ...d, status, resolutionNote: note } : d))
            : prev.incidentCases,
      }));
      showToast(`Status insiden DEMO diperbarui menjadi ${status}.`);
      setSelected(null);
      setNote('');
      return;
    }

    setSubmitting(true);
    try {
      await AdminFunctions.resolveEmergencyIncident({
        collectionName: selected.collectionName,
        docId: selected.doc.id,
        status,
        note: note.trim(),
      });
      showToast('Status insiden darurat berhasil diperbarui dan dicatat.');
      setSelected(null);
      setNote('');
      await loadIncidents();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui insiden.');
    } finally {
      setSubmitting(false);
    }
  };

  const openCount = items.filter((i) => i.doc.status !== 'resolved').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Pusat Darurat SOS &amp; Penanganan Insiden
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Penanganan tombol darurat SOS, kecelakaan, ancaman keselamatan, perselisihan customer-driver, dan barang hilang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadIncidents()}
          className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-3 gap-4">
        <MetricCard label="Total Kasus Tercatat" value={items.length} />
        <MetricCard label="Memerlukan Tindakan" value={openCount} tone={openCount > 0 ? 'danger' : 'neutral'} />
        <MetricCard label="Sudah Diselesaikan" value={items.length - openCount} tone="success" />
      </div>

      {items.length === 0 ? (
        <EmptyCollectionState
          collectionName="sos_alerts, emergency_cases & incident_cases"
          title="Tidak Ada Insiden Darurat Aktif"
          description="Sinyal SOS dari perjalanan, laporan kecelakaan, sengketa pembayaran, dan laporan barang tertinggal masuk ke pusat respons ini."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">Sumber / ID</th>
                <th className="p-3.5">Jenis Insiden</th>
                <th className="p-3.5">Ringkasan</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Waktu</th>
                <th className="p-3.5 text-right">Penanganan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {items.map((item) => (
                <tr key={`${item.collectionName}-${item.doc.id}`}>
                  <td className="p-3.5">
                    <p className="font-mono-num text-white">{item.doc.id}</p>
                    <p className="text-[11px] text-violet-300">/{item.collectionName}</p>
                  </td>
                  <td className="p-3.5 text-slate-200">{String(item.doc.category || item.doc.type || 'SOS Darurat')}</td>
                  <td className="p-3.5 text-slate-300 max-w-xs truncate">{String(item.doc.description || item.doc.locationLabel || '-')}</td>
                  <td className="p-3.5">
                    <SemanticStatusText
                      status={String(item.doc.status || 'open').toUpperCase()}
                      tone={item.doc.status === 'resolved' ? 'success' : 'danger'}
                    />
                  </td>
                  <td className="p-3.5 text-slate-400">{formatTimestamp(item.doc.createdAt)}</td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(item);
                        setStatus(String(item.doc.status || 'investigating'));
                      }}
                      className="min-h-[34px] px-3 rounded-lg aurora-btn text-xs font-semibold text-white"
                    >
                      Tindak Lanjuti
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal open={Boolean(selected)} title={`Penanganan Insiden · ${selected?.doc.id ?? ''}`} onClose={() => setSelected(null)}>
        {selected && (
          <form onSubmit={handleUpdate} className="space-y-4 text-xs">
            <div className="rounded-xl crystal-subtle p-3.5 space-y-1 text-slate-300">
              <p>Pelapor / Pengguna: <span className="text-white">{String(selected.doc.userName || selected.doc.userId || '-')}</span></p>
              <p>Lokasi / Trip: <span className="text-white">{String(selected.doc.locationLabel || selected.doc.tripId || '-')}</span></p>
              <p>Detail: <span className="text-white">{String(selected.doc.description || '-')}</span></p>
            </div>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full min-h-[42px] rounded-xl crystal-input px-3 text-sm"
            >
              <option value="investigating" className="bg-slate-900">Sedang Diinvestigasi Petugas</option>
              <option value="escalated" className="bg-slate-900">Eskalasi ke Tim Lapangan / Kepolisian</option>
              <option value="resolved" className="bg-slate-900">Selesai (Resolved)</option>
            </select>

            <textarea
              required
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan hasil penanganan dan kronologi penyelesaian..."
              className="w-full rounded-xl crystal-input p-3 text-sm"
            />

            <button type="submit" disabled={submitting} className="w-full min-h-[44px] rounded-xl aurora-btn text-sm font-semibold text-white">
              {submitting ? 'Menyimpan...' : 'Simpan Status Penanganan'}
            </button>
          </form>
        )}
      </AdminModal>
    </div>
  );
};
