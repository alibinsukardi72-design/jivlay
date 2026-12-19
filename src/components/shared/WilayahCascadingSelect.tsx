import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../config/firebase';

export interface WilayahDoc {
  id: number;
  nama: string;
  tipe: 'Provinsi' | 'Kota' | 'Kecamatan';
  latitude: number;
  longitude: number;
  induk_id: number | null;
}

export interface WilayahSelection {
  provinsi_id: number | null;
  provinsi_nama: string;
  kota_id: number | null;
  kota_nama: string;
  kecamatan_id: number | null;
  kecamatan_nama: string;
  formatted: string;
  latitude: number | null;
  longitude: number | null;
}

interface WilayahCascadingSelectProps {
  value?: Partial<WilayahSelection>;
  onChange: (next: WilayahSelection) => void;
  labelPrefix?: string;
  compact?: boolean;
  idPrefix?: string;
}

// Module-level caches minimize Firestore reads when switching forms
let cachedProvinces: WilayahDoc[] | null = null;
const cachedChildren = new Map<string, WilayahDoc[]>();

function normalizeWilayahDoc(raw: Record<string, unknown>): WilayahDoc | null {
  const id = Number(raw.id);
  const nama = typeof raw.nama === 'string' ? raw.nama.trim() : '';
  const tipe = raw.tipe;
  const latitude = Number(raw.latitude);
  const longitude = Number(raw.longitude);
  const indukRaw = raw.induk_id;
  const induk_id =
    indukRaw === null || indukRaw === undefined ? null : Number(indukRaw);

  if (
    !Number.isFinite(id) ||
    !nama ||
    (tipe !== 'Provinsi' && tipe !== 'Kota' && tipe !== 'Kecamatan')
  ) {
    return null;
  }

  return {
    id,
    nama,
    tipe,
    latitude: Number.isFinite(latitude) ? latitude : 0,
    longitude: Number.isFinite(longitude) ? longitude : 0,
    induk_id: induk_id !== null && Number.isFinite(induk_id) ? induk_id : null,
  };
}

function sortByNama(items: WilayahDoc[]): WilayahDoc[] {
  return [...items].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
}

async function loadProvinces(): Promise<WilayahDoc[]> {
  if (cachedProvinces && cachedProvinces.length > 0) return cachedProvinces;
  if (!db) return [];

  const q = query(collection(db, 'wilayah'), where('tipe', '==', 'Provinsi'));
  const snap = await getDocs(q);
  const items: WilayahDoc[] = [];
  snap.forEach((docSnap) => {
    const parsed = normalizeWilayahDoc(docSnap.data() as Record<string, unknown>);
    if (parsed) items.push(parsed);
  });
  const sorted = sortByNama(items);
  if (sorted.length > 0) cachedProvinces = sorted;
  return sorted;
}

async function loadChildrenByInduk(
  indukId: number,
  tipe: 'Kota' | 'Kecamatan'
): Promise<WilayahDoc[]> {
  const key = `${tipe}:${indukId}`;
  const hit = cachedChildren.get(key);
  if (hit) return hit;
  if (!db) return [];

  // Query by induk_id only to avoid requiring a composite Firestore index
  const q = query(collection(db, 'wilayah'), where('induk_id', '==', indukId));
  const snap = await getDocs(q);
  const items: WilayahDoc[] = [];
  snap.forEach((docSnap) => {
    const parsed = normalizeWilayahDoc(docSnap.data() as Record<string, unknown>);
    if (parsed && parsed.tipe === tipe) items.push(parsed);
  });
  const sorted = sortByNama(items);
  if (sorted.length > 0) cachedChildren.set(key, sorted);
  return sorted;
}

export function formatWilayahName(parts: {
  kecamatan_nama?: string;
  kota_nama?: string;
  provinsi_nama?: string;
}): string {
  return [parts.kecamatan_nama, parts.kota_nama, parts.provinsi_nama]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(', ');
}

export const WilayahCascadingSelect: React.FC<WilayahCascadingSelectProps> = ({
  value,
  onChange,
  labelPrefix = '',
  compact = false,
  idPrefix = 'wilayah',
}) => {
  const [provinces, setProvinces] = useState<WilayahDoc[]>(cachedProvinces ?? []);
  const [kotas, setKotas] = useState<WilayahDoc[]>([]);
  const [kecamatans, setKecamatans] = useState<WilayahDoc[]>([]);

  const [loadingProv, setLoadingProv] = useState(false);
  const [loadingKota, setLoadingKota] = useState(false);
  const [loadingKec, setLoadingKec] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedProvId = value?.provinsi_id ?? null;
  const selectedKotaId = value?.kota_id ?? null;
  const selectedKecId = value?.kecamatan_id ?? null;

  useEffect(() => {
    let cancelled = false;
    if (cachedProvinces && cachedProvinces.length > 0) {
      setProvinces(cachedProvinces);
      return;
    }
    setLoadingProv(true);
    setErrorMsg(null);
    loadProvinces()
      .then((items) => {
        if (!cancelled) {
          setProvinces(items);
          if (items.length === 0 && db) {
            setErrorMsg('Data wilayah belum tersedia di Firestore. Silakan import dari Admin > Pengaturan.');
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? `Gagal memuat provinsi: ${err.message}` : 'Gagal memuat provinsi.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProv(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!selectedProvId) {
      setKotas([]);
      return;
    }
    setLoadingKota(true);
    loadChildrenByInduk(selectedProvId, 'Kota')
      .then((items) => {
        if (!cancelled) setKotas(items);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? `Gagal memuat kota/kabupaten: ${err.message}` : 'Gagal memuat kota/kabupaten.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingKota(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProvId]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedKotaId) {
      setKecamatans([]);
      return;
    }
    setLoadingKec(true);
    loadChildrenByInduk(selectedKotaId, 'Kecamatan')
      .then((items) => {
        if (!cancelled) setKecamatans(items);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? `Gagal memuat kecamatan: ${err.message}` : 'Gagal memuat kecamatan.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingKec(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedKotaId]);

  const selectClass = useMemo(
    () =>
      `w-full ${
        compact ? 'min-h-[40px] px-3 text-xs' : 'min-h-[44px] px-3.5 text-sm'
      } rounded-xl bg-white/[0.05] border border-white/10 text-white focus:outline-none focus:border-violet-400 disabled:opacity-50`,
    [compact]
  );

  const labelClass = compact
    ? 'block text-[11px] font-medium text-slate-300'
    : 'block text-xs font-medium text-slate-300';

  const handleProvChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const raw = e.target.value;
    if (!raw) {
      onChange({
        provinsi_id: null,
        provinsi_nama: '',
        kota_id: null,
        kota_nama: '',
        kecamatan_id: null,
        kecamatan_nama: '',
        formatted: '',
        latitude: null,
        longitude: null,
      });
      return;
    }
    const prov = provinces.find((item) => item.id === Number(raw));
    if (!prov) return;
    onChange({
      provinsi_id: prov.id,
      provinsi_nama: prov.nama,
      kota_id: null,
      kota_nama: '',
      kecamatan_id: null,
      kecamatan_nama: '',
      formatted: formatWilayahName({ provinsi_nama: prov.nama }),
      latitude: prov.latitude,
      longitude: prov.longitude,
    });
  };

  const handleKotaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const raw = e.target.value;
    const provNama =
      value?.provinsi_nama ||
      provinces.find((p) => p.id === selectedProvId)?.nama ||
      '';
    if (!raw) {
      const prov = provinces.find((p) => p.id === selectedProvId);
      onChange({
        provinsi_id: selectedProvId,
        provinsi_nama: provNama,
        kota_id: null,
        kota_nama: '',
        kecamatan_id: null,
        kecamatan_nama: '',
        formatted: formatWilayahName({ provinsi_nama: provNama }),
        latitude: prov?.latitude ?? null,
        longitude: prov?.longitude ?? null,
      });
      return;
    }
    const kota = kotas.find((item) => item.id === Number(raw));
    if (!kota) return;
    onChange({
      provinsi_id: selectedProvId,
      provinsi_nama: provNama,
      kota_id: kota.id,
      kota_nama: kota.nama,
      kecamatan_id: null,
      kecamatan_nama: '',
      formatted: formatWilayahName({ kota_nama: kota.nama, provinsi_nama: provNama }),
      latitude: kota.latitude,
      longitude: kota.longitude,
    });
  };

  const handleKecChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const raw = e.target.value;
    const provNama =
      value?.provinsi_nama ||
      provinces.find((p) => p.id === selectedProvId)?.nama ||
      '';
    const kota = kotas.find((k) => k.id === selectedKotaId);
    const kotaNama = value?.kota_nama || kota?.nama || '';

    if (!raw) {
      onChange({
        provinsi_id: selectedProvId,
        provinsi_nama: provNama,
        kota_id: selectedKotaId,
        kota_nama: kotaNama,
        kecamatan_id: null,
        kecamatan_nama: '',
        formatted: formatWilayahName({ kota_nama: kotaNama, provinsi_nama: provNama }),
        latitude: kota?.latitude ?? null,
        longitude: kota?.longitude ?? null,
      });
      return;
    }
    const kec = kecamatans.find((item) => item.id === Number(raw));
    if (!kec) return;
    onChange({
      provinsi_id: selectedProvId,
      provinsi_nama: provNama,
      kota_id: selectedKotaId,
      kota_nama: kotaNama,
      kecamatan_id: kec.id,
      kecamatan_nama: kec.nama,
      formatted: formatWilayahName({
        kecamatan_nama: kec.nama,
        kota_nama: kotaNama,
        provinsi_nama: provNama,
      }),
      latitude: kec.latitude,
      longitude: kec.longitude,
    });
  };

  const provLabel = labelPrefix ? `${labelPrefix} · Provinsi` : 'Provinsi';
  const kotaLabel = labelPrefix ? `${labelPrefix} · Kota / Kabupaten` : 'Kota / Kabupaten';
  const kecLabel = labelPrefix ? `${labelPrefix} · Kecamatan` : 'Kecamatan';

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <div className="space-y-1">
        <label htmlFor={`${idPrefix}-prov`} className={`${labelClass} flex items-center gap-1.5`}>
          <MapPin className="w-3.5 h-3.5 text-violet-300 shrink-0" />
          <span>{provLabel}</span>
          {loadingProv && <Loader2 className="w-3 h-3 animate-spin text-violet-300" />}
        </label>
        <select
          id={`${idPrefix}-prov`}
          value={selectedProvId ?? ''}
          onChange={handleProvChange}
          disabled={loadingProv || provinces.length === 0}
          className={selectClass}
        >
          <option value="" className="bg-[#0f1430] text-slate-300">
            {loadingProv ? 'Memuat provinsi...' : '-- Pilih Provinsi --'}
          </option>
          {provinces.map((prov) => (
            <option key={prov.id} value={prov.id} className="bg-[#0f1430] text-white">
              {prov.nama}
            </option>
          ))}
        </select>
      </div>

      {selectedProvId !== null && (
        <div className="space-y-1">
          <label htmlFor={`${idPrefix}-kota`} className={`${labelClass} flex items-center gap-1.5`}>
            <span>{kotaLabel}</span>
            {loadingKota && <Loader2 className="w-3 h-3 animate-spin text-violet-300" />}
          </label>
          <select
            id={`${idPrefix}-kota`}
            value={selectedKotaId ?? ''}
            onChange={handleKotaChange}
            disabled={loadingKota || kotas.length === 0}
            className={selectClass}
          >
            <option value="" className="bg-[#0f1430] text-slate-300">
              {loadingKota
                ? 'Memuat kota/kabupaten...'
                : kotas.length === 0
                  ? 'Kota/kabupaten tidak ditemukan'
                  : '-- Pilih Kota / Kabupaten --'}
            </option>
            {kotas.map((kota) => (
              <option key={kota.id} value={kota.id} className="bg-[#0f1430] text-white">
                {kota.nama}
              </option>
            ))}
          </select>
        </div>
      )}

      {selectedKotaId !== null && (
        <div className="space-y-1">
          <label htmlFor={`${idPrefix}-kec`} className={`${labelClass} flex items-center gap-1.5`}>
            <span>{kecLabel}</span>
            {loadingKec && <Loader2 className="w-3 h-3 animate-spin text-violet-300" />}
          </label>
          <select
            id={`${idPrefix}-kec`}
            value={selectedKecId ?? ''}
            onChange={handleKecChange}
            disabled={loadingKec || kecamatans.length === 0}
            className={selectClass}
          >
            <option value="" className="bg-[#0f1430] text-slate-300">
              {loadingKec
                ? 'Memuat kecamatan...'
                : kecamatans.length === 0
                  ? 'Kecamatan tidak ditemukan'
                  : '-- Pilih Kecamatan --'}
            </option>
            {kecamatans.map((kec) => (
              <option key={kec.id} value={kec.id} className="bg-[#0f1430] text-white">
                {kec.nama}
              </option>
            ))}
          </select>
        </div>
      )}

      {errorMsg && (
        <p className="text-[11px] text-amber-300 leading-snug">{errorMsg}</p>
      )}
    </div>
  );
};
