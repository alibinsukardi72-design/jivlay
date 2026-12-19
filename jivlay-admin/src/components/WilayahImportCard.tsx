import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Loader2,
  MapPin,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getCountFromServer,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAdminAuth } from '../state/AdminAuthContext';

const GITHUB_WILAYAH_BASE_URL =
  'https://raw.githubusercontent.com/yusufsyaifudin/wilayah-indonesia/master/data/list_of_area';
const FETCH_TIMEOUT_MS = 25000;
const FIRESTORE_COLLECTION = 'wilayah';
const FIRESTORE_BATCH_SIZE = 450;

interface WilayahRow {
  id: number;
  nama: string;
  tipe: 'Provinsi' | 'Kota' | 'Kecamatan';
  latitude: number;
  longitude: number;
  induk_id: number | null;
}

interface WilayahCounts {
  provinsi: number;
  kota: number;
  kecamatan: number;
  total: number;
}

interface WilayahImportSummary {
  counts: WilayahCounts;
  savedCount: number;
  cancelled: boolean;
  sample: WilayahRow[];
}

interface GithubProvinceItem {
  id: string | number;
  name: string;
  latitude: number | string;
  longitude: number | string;
}

interface GithubRegencyItem {
  id: string | number;
  province_id: string | number;
  name: string;
  latitude: number | string;
  longitude: number | string;
}

interface GithubDistrictItem {
  id: string | number;
  regency_id: string | number;
  name: string;
  latitude: number | string;
  longitude: number | string;
}

function formatRealError(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === 'AbortError') {
      return `Timeout setelah ${Math.round(FETCH_TIMEOUT_MS / 1000)} detik`;
    }
    return `${err.name}: ${err.message}`;
  }
  return String(err);
}

async function fetchJsonWithTimeout<T>(url: string, label: string): Promise<T> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`${label} gagal (HTTP ${res.status} ${res.statusText || ''})`.trim());
    }
    return (await res.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function fetchWilayahFromGithub(): Promise<{
  rows: WilayahRow[];
  counts: WilayahCounts;
}> {
  const [provinces, regencies, districts] = await Promise.all([
    fetchJsonWithTimeout<GithubProvinceItem[]>(
      `${GITHUB_WILAYAH_BASE_URL}/provinces.json`,
      'provinces.json'
    ),
    fetchJsonWithTimeout<GithubRegencyItem[]>(
      `${GITHUB_WILAYAH_BASE_URL}/regencies.json`,
      'regencies.json'
    ),
    fetchJsonWithTimeout<GithubDistrictItem[]>(
      `${GITHUB_WILAYAH_BASE_URL}/districts.json`,
      'districts.json'
    ),
  ]);

  const rows: WilayahRow[] = [];
  let provCount = 0;
  let kotaCount = 0;
  let kecCount = 0;

  for (const p of provinces) {
    const id = Number(p.id);
    const nama = String(p.name || '').trim().slice(0, 200);
    const latitude = Number(p.latitude);
    const longitude = Number(p.longitude);
    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !nama ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      continue;
    }
    rows.push({
      id,
      nama,
      tipe: 'Provinsi',
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      induk_id: null,
    });
    provCount += 1;
  }

  for (const r of regencies) {
    const id = Number(r.id);
    const induk = Number(r.province_id);
    const nama = String(r.name || '').trim().slice(0, 200);
    const latitude = Number(r.latitude);
    const longitude = Number(r.longitude);
    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !nama ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      continue;
    }
    rows.push({
      id,
      nama,
      tipe: 'Kota',
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      induk_id: Number.isInteger(induk) && induk > 0 ? induk : null,
    });
    kotaCount += 1;
  }

  for (const d of districts) {
    const id = Number(d.id);
    const induk = Number(d.regency_id);
    const nama = String(d.name || '').trim().slice(0, 200);
    const latitude = Number(d.latitude);
    const longitude = Number(d.longitude);
    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !nama ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      continue;
    }
    rows.push({
      id,
      nama,
      tipe: 'Kecamatan',
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      induk_id: Number.isInteger(induk) && induk > 0 ? induk : null,
    });
    kecCount += 1;
  }

  if (rows.length === 0) {
    throw new Error('Data JSON dari GitHub kosong atau tidak memiliki format wilayah yang valid.');
  }

  return {
    rows,
    counts: {
      provinsi: provCount,
      kota: kotaCount,
      kecamatan: kecCount,
      total: rows.length,
    },
  };
}

function buildSample(rows: WilayahRow[]): WilayahRow[] {
  return [
    ...rows.filter((r) => r.tipe === 'Provinsi').slice(0, 3),
    ...rows.filter((r) => r.tipe === 'Kota').slice(0, 3),
    ...rows.filter((r) => r.tipe === 'Kecamatan').slice(0, 3),
  ];
}

export const WilayahImportCard: React.FC = () => {
  const { isDemoMode } = useAdminAuth();

  const [firestoreCount, setFirestoreCount] = useState<number | null>(null);
  const [checkingCount, setCheckingCount] = useState(false);

  const [importing, setImporting] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [writtenCount, setWrittenCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const [summary, setSummary] = useState<WilayahImportSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cancelRef = useRef(false);

  const loadFirestoreCount = useCallback(async () => {
    if (!db || isDemoMode) {
      setFirestoreCount(null);
      return;
    }
    setCheckingCount(true);
    try {
      const snap = await getCountFromServer(collection(db, FIRESTORE_COLLECTION));
      setFirestoreCount(snap.data().count);
    } catch {
      setFirestoreCount(null);
    } finally {
      setCheckingCount(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    void loadFirestoreCount();
  }, [loadFirestoreCount]);

  const handleImport = async () => {
    if (!db) {
      setErrorMsg('Firebase Firestore belum terhubung. Periksa konfigurasi Firebase Anda.');
      return;
    }
    if (isDemoMode) {
      setErrorMsg('Login sebagai Admin Firebase terlebih dahulu untuk menyimpan ke koleksi wilayah.');
      return;
    }

    cancelRef.current = false;
    setImporting(true);
    setErrorMsg(null);
    setSummary(null);
    setProgressPct(5);
    setWrittenCount(0);
    setTotalCount(0);
    setStageLabel('Mengambil data JSON Provinsi, Kota/Kabupaten, dan Kecamatan dari GitHub...');

    try {
      const { rows, counts } = await fetchWilayahFromGithub();

      if (cancelRef.current) {
        setStageLabel('Import dibatalkan.');
        return;
      }

      setTotalCount(rows.length);
      setProgressPct(20);
      setStageLabel(
        `Menyimpan ${rows.length.toLocaleString('id-ID')} wilayah ke Firebase collection "${FIRESTORE_COLLECTION}"...`
      );

      let saved = 0;
      const wilayahCol = collection(db, FIRESTORE_COLLECTION);

      for (let i = 0; i < rows.length; i += FIRESTORE_BATCH_SIZE) {
        if (cancelRef.current) {
          break;
        }
        const chunk = rows.slice(i, i + FIRESTORE_BATCH_SIZE);
        const batch = writeBatch(db);
        for (const row of chunk) {
          batch.set(doc(wilayahCol, String(row.id)), row);
        }
        await batch.commit();

        saved += chunk.length;
        setWrittenCount(saved);
        const pct = 20 + Math.round((saved / rows.length) * 80);
        setProgressPct(Math.min(100, pct));
        setStageLabel(
          `Menyimpan ke Firestore: ${saved.toLocaleString('id-ID')} / ${rows.length.toLocaleString('id-ID')} wilayah...`
        );
      }

      const wasCancelled = cancelRef.current;
      if (!wasCancelled) {
        setProgressPct(100);
        setStageLabel(`Berhasil import ${saved.toLocaleString('id-ID')} wilayah`);
      } else {
        setStageLabel(`Import dihentikan pada ${saved.toLocaleString('id-ID')} wilayah.`);
      }

      setSummary({
        counts,
        savedCount: saved,
        cancelled: wasCancelled,
        sample: buildSample(rows),
      });

      void loadFirestoreCount();
    } catch (err) {
      setErrorMsg(formatRealError(err));
      setStageLabel('');
    } finally {
      setImporting(false);
    }
  };

  const handleCancel = () => {
    cancelRef.current = true;
    setStageLabel('Menghentikan setelah batch berjalan selesai...');
  };

  return (
    <div className="rounded-2xl crystal-panel p-5 space-y-4 border border-violet-400/25">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-fuchsia-300" />
            <h2 className="font-display text-sm font-semibold text-white">
              Import Wilayah Indonesia (GitHub JSON → Firebase Firestore)
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Mengambil langsung file JSON dari GitHub (<code className="text-violet-300">provinces.json</code>,{' '}
            <code className="text-violet-300">regencies.json</code>,{' '}
            <code className="text-violet-300">districts.json</code>) untuk{' '}
            <b className="text-white">Provinsi</b>, <b className="text-white">Kota/Kabupaten</b>, dan{' '}
            <b className="text-white">Kecamatan</b>. Disimpan ke Firebase Firestore collection{' '}
            <code className="text-emerald-300">wilayah</code> dengan 6 field:{' '}
            <code className="text-emerald-300">id, nama, tipe, latitude, longitude, induk_id</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!importing ? (
            <button
              type="button"
              onClick={() => void handleImport()}
              className="min-h-[42px] px-4 rounded-xl aurora-btn text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>Import Wilayah Indonesia</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancel}
              className="min-h-[42px] px-4 rounded-xl border border-rose-400/40 bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold text-rose-100 flex items-center gap-2 cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
              <span>Batalkan</span>
            </button>
          )}

          <button
            type="button"
            disabled={checkingCount}
            onClick={() => void loadFirestoreCount()}
            className="min-h-[42px] px-3 rounded-xl crystal-subtle hover:bg-white/10 text-xs text-slate-300 cursor-pointer disabled:opacity-50"
            title="Cek jumlah dokumen koleksi wilayah di Firestore"
          >
            <RefreshCw className={`w-4 h-4 ${checkingCount ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
        <span>
          Target Penyimpanan:{' '}
          <strong className="text-emerald-300">
            Firebase Firestore / {FIRESTORE_COLLECTION}
          </strong>
        </span>
        <span>
          Dokumen Tersimpan:{' '}
          <strong className="font-mono-num text-white">
            {checkingCount
              ? 'Memeriksa...'
              : firestoreCount !== null
                ? firestoreCount.toLocaleString('id-ID')
                : 'Belum tersedia'}
          </strong>
        </span>
      </div>

      {(importing || (progressPct > 0 && !errorMsg)) && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3.5">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-200 min-w-0">
              {importing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-fuchsia-300 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              )}
              <span className="truncate">{stageLabel}</span>
            </div>
            <span className="font-mono-num font-bold text-white shrink-0">
              {progressPct}%
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
            />
          </div>

          {totalCount > 0 && (
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-num">
              <span>
                Terkirim: {writtenCount.toLocaleString('id-ID')} / {totalCount.toLocaleString('id-ID')}
              </span>
              <span>Batch: {FIRESTORE_BATCH_SIZE} dokumen</span>
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 whitespace-pre-wrap break-words font-mono-num">
          {errorMsg}
        </div>
      )}

      {summary && (
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div
            className={`rounded-xl px-4 py-3 text-xs flex items-start gap-2 border ${
              summary.cancelled
                ? 'border-amber-400/35 bg-amber-500/10 text-amber-100'
                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {summary.cancelled
                ? `Import dihentikan. ${summary.savedCount.toLocaleString('id-ID')} wilayah sempat tersimpan di Firestore "${FIRESTORE_COLLECTION}".`
                : `Berhasil import ${summary.savedCount.toLocaleString('id-ID')} wilayah ke Firebase Firestore "${FIRESTORE_COLLECTION}".`}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl crystal-subtle p-3">
              <p className="text-slate-400">Provinsi</p>
              <p className="font-mono-num text-base font-bold text-white mt-0.5">
                {summary.counts.provinsi.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-xl crystal-subtle p-3">
              <p className="text-slate-400">Kota/Kabupaten</p>
              <p className="font-mono-num text-base font-bold text-white mt-0.5">
                {summary.counts.kota.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-xl crystal-subtle p-3">
              <p className="text-slate-400">Kecamatan</p>
              <p className="font-mono-num text-base font-bold text-white mt-0.5">
                {summary.counts.kecamatan.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-xl crystal-subtle p-3">
              <p className="text-slate-400">Total Tersimpan</p>
              <p className="font-mono-num text-base font-bold text-emerald-300 mt-0.5">
                {summary.savedCount.toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          {summary.sample.length > 0 && (
            <div className="rounded-xl border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="p-2.5">id</th>
                    <th className="p-2.5">nama</th>
                    <th className="p-2.5">tipe</th>
                    <th className="p-2.5">latitude</th>
                    <th className="p-2.5">longitude</th>
                    <th className="p-2.5">induk_id</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 font-mono-num">
                  {summary.sample.map((row) => (
                    <tr key={row.id}>
                      <td className="p-2.5 text-slate-300">{row.id}</td>
                      <td className="p-2.5 font-sans text-white">{row.nama}</td>
                      <td className="p-2.5 font-sans text-violet-300">{row.tipe}</td>
                      <td className="p-2.5 text-slate-300">{row.latitude}</td>
                      <td className="p-2.5 text-slate-300">{row.longitude}</td>
                      <td className="p-2.5 text-slate-400">{row.induk_id ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
