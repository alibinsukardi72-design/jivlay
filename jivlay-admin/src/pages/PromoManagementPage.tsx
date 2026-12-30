import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Power, RefreshCw, Tag } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AdminModal,
  EmptyCollectionState,
  ErrorAlertStrip,
  MetricCard,
  RoleBlockedState,
  SemanticStatusText,
  formatRupiah,
  formatTimestamp,
} from '../components/AdminUI';
import { db } from '../config/firebase';
import { fetchCollectionSafe } from '../repositories/firestoreRepo';
import { useAdminAuth } from '../state/AdminAuthContext';
import { PromoDoc } from '../types/admin';

function makePromoId(code: string): string {
  const clean = code
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 48);
  return clean || `promo_${Date.now().toString(36)}`;
}

export const PromoManagementPage: React.FC = () => {
  const { canAccessModule, adminProfile, showToast } = useAdminAuth();
  const isSuperAdmin = adminProfile?.role === 'super_admin';
  const allowed = canAccessModule('promo_management') && isSuperAdmin;

  const [loading, setLoading] = useState(true);
  const [promos, setPromos] = useState<PromoDoc[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromoDoc | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrder, setMinOrder] = useState('15000');
  const [maxDiscount, setMaxDiscount] = useState('25000');
  const [budget, setBudget] = useState('1000000');
  const [budgetUsed, setBudgetUsed] = useState('0');
  const [quota, setQuota] = useState('100');
  const [quotaUsed, setQuotaUsed] = useState('0');
  const [expiresAt, setExpiresAt] = useState('');
  const [active, setActive] = useState(true);
  const [reason, setReason] = useState('');

  const [toggleTarget, setToggleTarget] = useState<PromoDoc | null>(null);
  const [toggleReason, setToggleReason] = useState('');

  const writeAuditLog = useCallback(
    async (
      action: string,
      targetId: string,
      oldValue: Record<string, unknown> | null,
      newValue: Record<string, unknown> | null,
      auditReason: string
    ) => {
      if (!db || !adminProfile) return;
      const entry = {
        action,
        actorUid: adminProfile.uid,
        actorEmail: adminProfile.email || '',
        actorRole: adminProfile.role,
        targetCollection: 'promos',
        targetId,
        oldValue,
        newValue,
        reason: auditReason.slice(0, 500),
        createdAt: serverTimestamp(),
      };
      await Promise.all([
        addDoc(collection(db, 'admin_logs'), entry),
        addDoc(collection(db, 'audit_logs'), entry),
      ]).catch(() => undefined);
    },
    [adminProfile]
  );

  const loadPromos = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const res = await fetchCollectionSafe<PromoDoc>('promos', { maxLimit: 150 });
    setErrorMsg(res.error || null);
    setPromos(res.items);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  if (!allowed) {
    return (
      <RoleBlockedState
        moduleLabel="Manajemen Promo"
        requiredRoles="Super Admin"
      />
    );
  }

  const openCreateModal = () => {
    setEditingPromo(null);
    setCode('');
    setTitle('');
    setDiscountType('percent');
    setDiscountValue('10');
    setMinOrder('15000');
    setMaxDiscount('25000');
    setBudget('1000000');
    setBudgetUsed('0');
    setQuota('100');
    setQuotaUsed('0');
    setExpiresAt('');
    setActive(true);
    setReason('');
    setFormOpen(true);
  };

  const openEditModal = (p: PromoDoc) => {
    setEditingPromo(p);
    setCode(p.code || '');
    setTitle(p.title || '');
    setDiscountType(p.discountType === 'fixed' ? 'fixed' : 'percent');
    setDiscountValue(String(p.discountValue ?? 0));
    setMinOrder(String(p.minOrder ?? 0));
    setMaxDiscount(String(p.maxDiscount ?? 0));
    setBudget(String(p.budget ?? 0));
    setBudgetUsed(String(p.budgetUsed ?? 0));
    setQuota(String(p.quota ?? 0));
    setQuotaUsed(String(p.quotaUsed ?? 0));
    setExpiresAt(typeof p.expiresAt === 'string' ? p.expiresAt : '');
    setActive(Boolean(p.active));
    setReason('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !adminProfile) return;

    const cleanCode = code.trim().toUpperCase();
    const cleanTitle = title.trim();
    const cleanReason = reason.trim();
    const val = Number(discountValue);
    const budgetNum = Math.max(0, Number(budget) || 0);
    const budgetUsedNum = Math.max(0, Number(budgetUsed) || 0);
    const quotaNum = Math.max(0, Math.floor(Number(quota) || 0));
    const quotaUsedNum = Math.max(0, Math.floor(Number(quotaUsed) || 0));
    const minOrderNum = Math.max(0, Number(minOrder) || 0);
    const maxDiscountNum = Math.max(0, Number(maxDiscount) || 0);

    if (cleanCode.length < 2 || cleanTitle.length < 2) {
      showToast('Kode promo dan judul minimal 2 karakter.');
      return;
    }
    if (!Number.isFinite(val) || val <= 0 || (discountType === 'percent' && val > 100)) {
      showToast('Nilai diskon tidak valid (persen harus 1–100).');
      return;
    }
    if (!cleanReason) {
      showToast('Alasan pembuatan/perubahan promo wajib diisi.');
      return;
    }

    const docId = editingPromo ? editingPromo.id : makePromoId(cleanCode);
    const nextSnapshot: Record<string, unknown> = {
      code: cleanCode,
      title: cleanTitle,
      discountType,
      discountValue: val,
      minOrder: minOrderNum,
      maxDiscount: maxDiscountNum,
      budget: budgetNum,
      budgetUsed: budgetUsedNum,
      quota: quotaNum,
      quotaUsed: quotaUsedNum,
      active,
      expiresAt: expiresAt.trim(),
    };

    const oldSnapshot: Record<string, unknown> | null = editingPromo
      ? {
          code: editingPromo.code,
          title: editingPromo.title,
          discountType: editingPromo.discountType,
          discountValue: editingPromo.discountValue,
          minOrder: editingPromo.minOrder ?? 0,
          maxDiscount: editingPromo.maxDiscount ?? 0,
          budget: editingPromo.budget,
          budgetUsed: editingPromo.budgetUsed,
          quota: editingPromo.quota,
          quotaUsed: editingPromo.quotaUsed,
          active: editingPromo.active,
          expiresAt: editingPromo.expiresAt ?? '',
        }
      : null;

    setSubmitting(true);
    try {
      const ref = doc(db, 'promos', docId);
      if (editingPromo) {
        await updateDoc(ref, {
          ...nextSnapshot,
          updatedBy: adminProfile.email || adminProfile.uid,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog('PROMO_UPDATED', docId, oldSnapshot, nextSnapshot, cleanReason);
        showToast(`Promo ${cleanCode} diperbarui dan tercatat di audit log.`);
      } else {
        await setDoc(ref, {
          ...nextSnapshot,
          createdBy: adminProfile.email || adminProfile.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog('PROMO_CREATED', docId, null, nextSnapshot, cleanReason);
        showToast(`Promo ${cleanCode} berhasil dibuat.`);
      }
      setFormOpen(false);
      await loadPromos();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan promo.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!db || !toggleTarget) return;
    const cleanReason = toggleReason.trim();
    if (!cleanReason) {
      showToast('Alasan perubahan status promo wajib diisi.');
      return;
    }
    const nextActive = !toggleTarget.active;
    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'promos', toggleTarget.id), {
        active: nextActive,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog(
        nextActive ? 'PROMO_ACTIVATED' : 'PROMO_DEACTIVATED',
        toggleTarget.id,
        { code: toggleTarget.code, active: toggleTarget.active },
        { code: toggleTarget.code, active: nextActive },
        cleanReason
      );
      showToast(
        `Promo ${toggleTarget.code} ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
      setToggleTarget(null);
      setToggleReason('');
      await loadPromos();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status promo.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalBudget = promos.reduce((sum, p) => sum + Number(p.budget ?? 0), 0);
  const totalBudgetUsed = promos.reduce((sum, p) => sum + Number(p.budgetUsed ?? 0), 0);
  const totalQuotaUsed = promos.reduce((sum, p) => sum + Number(p.quotaUsed ?? 0), 0);
  const activeCount = promos.filter((p) => p.active).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Tag className="w-5 h-5 text-fuchsia-300" />
            <span>Manajemen Promo &amp; Budget</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Khusus Super Admin: buat, ubah, nonaktifkan promo, serta pantau budget dan kuota terpakai.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Promo Baru</span>
          </button>
          <button
            type="button"
            onClick={() => void loadPromos()}
            className="min-h-[40px] px-4 rounded-xl crystal-subtle text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {errorMsg && <ErrorAlertStrip message={errorMsg} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Promo Aktif" value={activeCount} sublabel={`dari ${promos.length} total`} tone="success" />
        <MetricCard label="Total Budget Promo" value={formatRupiah(totalBudget)} />
        <MetricCard label="Budget Terpakai" value={formatRupiah(totalBudgetUsed)} tone={totalBudget > 0 && totalBudgetUsed >= totalBudget ? 'danger' : 'warning'} />
        <MetricCard label="Kuota Terpakai" value={totalQuotaUsed.toLocaleString('id-ID')} sublabel="Total klaim promo" />
      </div>

      {promos.length === 0 ? (
        <EmptyCollectionState
          collectionName="promos"
          title="Belum Ada Promo"
          description="Klik Buat Promo Baru untuk menambahkan kode promo, budget, dan kuota kampanye."
        />
      ) : (
        <div className="rounded-2xl crystal-panel overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="p-3.5">Kode &amp; Nama</th>
                <th className="p-3.5">Diskon</th>
                <th className="p-3.5">Budget Terpakai</th>
                <th className="p-3.5">Kuota Terpakai</th>
                <th className="p-3.5">Berlaku Hingga</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {promos.map((p) => {
                const bPct = p.budget > 0 ? Math.min(100, Math.round((p.budgetUsed / p.budget) * 100)) : 0;
                const qPct = p.quota > 0 ? Math.min(100, Math.round((p.quotaUsed / p.quota) * 100)) : 0;
                return (
                  <tr key={p.id}>
                    <td className="p-3.5">
                      <p className="font-mono-num font-bold text-violet-300">{p.code}</p>
                      <p className="text-white font-medium">{p.title}</p>
                    </td>
                    <td className="p-3.5 font-mono-num text-white">
                      {p.discountType === 'percent' ? `${p.discountValue}%` : formatRupiah(p.discountValue)}
                      {Number(p.minOrder ?? 0) > 0 && (
                        <p className="text-[10px] text-slate-400">Min. {formatRupiah(p.minOrder)}</p>
                      )}
                    </td>
                    <td className="p-3.5 min-w-[170px]">
                      <div className="flex justify-between text-[11px] font-mono-num mb-1">
                        <span className="text-white">{formatRupiah(p.budgetUsed)}</span>
                        <span className="text-slate-400">{bPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-pink-500 to-violet-500"
                          style={{ width: `${bPct}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">dari {formatRupiah(p.budget)}</p>
                    </td>
                    <td className="p-3.5 min-w-[130px]">
                      <div className="flex justify-between text-[11px] font-mono-num mb-1">
                        <span className="text-white">{p.quotaUsed} / {p.quota}</span>
                        <span className="text-slate-400">{qPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-sky-400 to-emerald-400"
                          style={{ width: `${qPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="p-3.5 text-slate-300">
                      {p.expiresAt || 'Tanpa batas'}
                      <p className="text-[10px] text-slate-500">{formatTimestamp(p.updatedAt)}</p>
                    </td>
                    <td className="p-3.5">
                      <SemanticStatusText
                        status={p.active ? 'AKTIF' : 'NONAKTIF'}
                        tone={p.active ? 'success' : 'danger'}
                      />
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="min-h-[32px] px-2.5 rounded-lg crystal-subtle text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToggleTarget(p);
                            setToggleReason('');
                          }}
                          className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer ${
                            p.active ? 'bg-rose-600/85 hover:bg-rose-500' : 'bg-emerald-600/85 hover:bg-emerald-500'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{p.active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminModal
        open={formOpen}
        title={editingPromo ? `Ubah Promo · ${editingPromo.code}` : 'Buat Promo Baru'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Kode Promo</label>
              <input
                type="text"
                required
                disabled={Boolean(editingPromo)}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="HEMAT20"
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Nama / Judul Promo</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Diskon Akhir Pekan"
                className="w-full min-h-[38px] rounded-xl crystal-input px-3"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Tipe Diskon</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3"
              >
                <option value="percent" className="bg-slate-900">Persen (%)</option>
                <option value="fixed" className="bg-slate-900">Nominal (Rp)</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Nilai Diskon</label>
              <input
                type="number"
                required
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Min. Order (Rp)</label>
              <input
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Maks. Diskon (Rp)</label>
              <input
                type="number"
                min={0}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Total Budget (Rp)</label>
              <input
                type="number"
                required
                min={0}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Budget Terpakai (Rp)</label>
              <input
                type="number"
                min={0}
                value={budgetUsed}
                onChange={(e) => setBudgetUsed(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Total Kuota</label>
              <input
                type="number"
                required
                min={0}
                value={quota}
                onChange={(e) => setQuota(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Kuota Terpakai</label>
              <input
                type="number"
                min={0}
                value={quotaUsed}
                onChange={(e) => setQuotaUsed(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3 font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Berlaku Hingga (opsional)</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full min-h-[38px] rounded-xl crystal-input px-3"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              <span>Status Promo Aktif</span>
            </label>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Alasan Perubahan (Wajib untuk Audit Log)</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Misal: Kampanye promo awal bulan"
              className="w-full min-h-[38px] rounded-xl crystal-input px-3"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[38px] px-4 rounded-xl crystal-subtle text-slate-300 font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[38px] px-5 rounded-xl aurora-btn text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : editingPromo ? 'Simpan Perubahan' : 'Buat Promo'}
            </button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(toggleTarget)}
        title={`${toggleTarget?.active ? 'Nonaktifkan' : 'Aktifkan'} Promo · ${toggleTarget?.code || ''}`}
        onClose={() => setToggleTarget(null)}
      >
        {toggleTarget && (
          <div className="space-y-3 text-xs">
            <p className="text-slate-300">
              Konfirmasi {toggleTarget.active ? 'penonaktifan' : 'pengaktifan'} promo{' '}
              <strong className="text-white">{toggleTarget.code}</strong>. Perubahan dicatat permanen di audit log.
            </p>
            <div>
              <label className="block text-slate-300 mb-1">Alasan Wajib</label>
              <input
                type="text"
                required
                value={toggleReason}
                onChange={(e) => setToggleReason(e.target.value)}
                placeholder="Misal: Budget habis / periode berakhir"
                className="w-full min-h-[38px] rounded-xl crystal-input px-3"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToggleTarget(null)}
                className="min-h-[38px] px-4 rounded-xl crystal-subtle text-slate-300 font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting || !toggleReason.trim()}
                onClick={() => void handleConfirmToggle()}
                className={`min-h-[38px] px-4 rounded-xl text-white font-semibold cursor-pointer disabled:opacity-50 ${
                  toggleTarget.active ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {submitting ? 'Memproses...' : 'Konfirmasi'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
