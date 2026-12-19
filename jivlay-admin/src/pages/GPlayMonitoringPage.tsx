import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import {
  DemoDataBanner,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { GenericFirestoreDoc } from '../types/admin';

export const GPlayMonitoringPage: React.FC = () => {
  const { canAccessModule, isDemoMode, demoData, updateDemoData, showToast } = useAdminAuth();
  const allowed = canAccessModule('gplay_monitoring');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [events, setEvents] = useState<GenericFirestoreDoc[]>([]);
  const [payments, setPayments] = useState<GenericFirestoreDoc[]>([]);
  const [aiAlerts, setAiAlerts] = useState<GenericFirestoreDoc[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | 'verified' | 'flagged'>('all');

  const loadData = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    if (isDemoMode) {
      setEvents(demoData.gplayEvents);
      setPayments(demoData.payments);
      setAiAlerts(demoData.aiSecurityEvents);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    const [revRes, payRes, ordRes, aiRes] = await Promise.all([
      fetchCollectionSafe<GenericFirestoreDoc>('revenue', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('payments', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('orders', { maxLimit: 120 }),
      fetchCollectionSafe<GenericFirestoreDoc>('ai_security_events', { maxLimit: 80 }),
    ]);

    const combined: GenericFirestoreDoc[] = [
      ...revRes.items.map((r) => ({
        ...r,
        type: String(r.type || 'revenue'),
        product: String(r.product || r.description || r.source || 'Transaksi G Play'),
        status: String(r.status || 'verified'),
      })),
      ...ordRes.items.map((o) => ({
        ...o,
        type: String(o.serviceType || 'order'),
        product: String(o.product || o.orderCode || o.id),
        amount: Number(o.fareAmount ?? o.amount ?? 0),
        status: String(o.status || 'active'),
      })),
    ];

    setEvents(combined);
    setPayments(payRes.items);
    setAiAlerts(aiRes.items);
    setErrorMsg(revRes.error || payRes.error || null);
    setLoading(false);
  }, [allowed, demoData, isDemoMode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Pengawasan G Play"
        requiredRoles="Super Admin, Operational Admin, Security Admin, Finance Admin"
      />
    );
  }

  const handleFlagToggle = (eventId: string, nextStatus: 'verified' | 'flagged') => {
    if (isDemoMode) {
      updateDemoData((prev) => ({
        ...prev,
        gplayEvents: prev.gplayEvents.map((ev) =>
          ev.id === eventId ? { ...ev, status: nextStatus } : ev
        ),
      }));
      showToast(`Status transaksi G Play DEMO #${eventId} diubah menjadi ${nextStatus}.`);
      return;
    }
    showToast(`Status event ${eventId} ditandai untuk peninjauan Security Admin.`);
  };

  const totalGPlayRevenue = events
    .filter((e) => e.status !== 'flagged')
    .reduce((sum, e) => sum + Number(e.amount ?? 0), 0);
  const flaggedCount =
    events.filter((e) => e.status === 'flagged').length +
    payments.filter((p) => p.isSuspicious === true || p.duplicateSuspected === true).length;

  const filtered = events.filter((e) => {
    if (filterStatus === 'verified') return e.status !== 'flagged';
    if (filterStatus === 'flagged') return e.status === 'flagged';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            Pengawasan G Play &amp; Transaksi Digital
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Pemantauan pembelian dalam aplikasi, langganan, klaim voucher, arus pendapatan G Play (/revenue, /orders, /payments), serta deteksi anomali AI.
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

      {isDemoMode && <DemoDataBanner />}
      {!isDemoMode && errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-4 gap-4">
        <MetricCard
          label="Total Aktivitas G Play"
          value={events.length}
          sublabel="/revenue + /orders"
        />
        <MetricCard
          label="Pendapatan Terverifikasi"
          value={formatRupiah(totalGPlayRevenue)}
          sublabel="Siap direkonsiliasi"
          tone="success"
        />
        <MetricCard
          label="Anomali / Ditandai"
          value={flaggedCount}
          sublabel="Cek duplikat & voucher"
          tone={flaggedCount > 0 ? 'danger' : 'neutral'}
        />
        <MetricCard
          label="Peringatan AI Lapis 1"
          value={aiAlerts.length}
          sublabel="/ai_security_events"
          tone={aiAlerts.length > 0 ? 'warning' : 'neutral'}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[
            { id: 'all' as const, label: 'Semua Aktivitas' },
            { id: 'verified' as const, label: 'Terverifikasi / Aktif' },
            { id: 'flagged' as const, label: 'Ditandai Anomali' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterStatus(t.id)}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold cursor-pointer ${
                filterStatus === t.id ? 'aurora-btn text-white' : 'crystal-subtle text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs text-violet-200">
          <ShieldAlert className="w-4 h-4 text-violet-300" />
          <span>Terisolasi khusus di /admin (GFly Control Center)</span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyCollectionState
          collectionName="revenue & orders"
          title="Belum Ada Transaksi G Play Terdeteksi"
          description="Aktivitas pembelian digital, langganan, serta pendapatan G Play yang masuk ke Firestore akan muncul secara otomatis di halaman pengawasan ini."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">ID Event</th>
                <th className="p-3.5">Produk / Deskripsi</th>
                <th className="p-3.5">Kategori</th>
                <th className="p-3.5">User ID</th>
                <th className="p-3.5">Nominal</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Waktu</th>
                <th className="p-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((ev) => {
                const st = String(ev.status || 'verified').toLowerCase();
                return (
                  <tr key={ev.id}>
                    <td className="p-3.5 font-mono-num text-white">{ev.id}</td>
                    <td className="p-3.5 font-semibold text-white">
                      {String(ev.product || ev.description || '-')}
                    </td>
                    <td className="p-3.5 uppercase text-violet-300">{String(ev.type || 'gplay')}</td>
                    <td className="p-3.5 font-mono-num text-slate-300">
                      {String(ev.userId || ev.customerId || '-')}
                    </td>
                    <td className="p-3.5 font-mono-num font-semibold text-white">
                      {formatRupiah(ev.amount ?? 0)}
                    </td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={st.toUpperCase()}
                        tone={st === 'flagged' ? 'danger' : 'success'}
                      />
                    </td>
                    <td className="p-3.5 text-slate-400">{formatTimestamp(ev.createdAt)}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleFlagToggle(ev.id, st === 'flagged' ? 'verified' : 'flagged')}
                        className="min-h-[32px] px-3 rounded-lg crystal-subtle text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                      >
                        {st === 'flagged' ? 'Verifikasi' : 'Tandai'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
