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

const GEONAMES_ID_ZIP_URL = 'https://download.geonames.org/export/dump/ID.zip';
const PROXY_ALLORIGINS_URL = `https://api.allorigins.win/raw?url=${encodeURIComponent(GEONAMES_ID_ZIP_URL)}`;
const PROXY_CORSPROXY_URL = `https://corsproxy.io/?url=${encodeURIComponent(GEONAMES_ID_ZIP_URL)}`;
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
  sourceLabel: string;
  cancelled: boolean;
  sample: WilayahRow[];
}

interface DecompressionStreamCtor {
  new (format: string): TransformStream<Uint8Array, Uint8Array>;
}

async function extractTextFileFromZipInBrowser(
  zipBuffer: ArrayBuffer,
  targetFileName: string
): Promise<string> {
  const view = new DataView(zipBuffer);
  const bytes = new Uint8Array(zipBuffer);
  const decoder = new TextDecoder('utf-8');

  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Format file ZIP GeoNames tidak valid (EOCD tidak ditemukan).');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  let ptr = cdOffset;

  for (let i = 0; i < totalEntries; i += 1) {
    if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) break;

    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));

    if (fileName === targetFileName) {
      if (
        localHeaderOffset + 30 > bytes.length ||
        view.getUint32(localHeaderOffset, true) !== 0x04034b50
      ) {
        throw new Error('Header lokal file ID.txt di dalam ZIP rusak.');
      }

      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.length) {
        throw new Error('Data ID.txt di dalam arsip ZIP terpotong.');
      }

      const slice = bytes.subarray(dataStart, dataEnd);
      if (method === 0) {
        return decoder.decode(slice);
      }
      if (method === 8) {
        const DecompCtor = (
          globalThis as unknown as { DecompressionStream?: DecompressionStreamCtor }
        ).DecompressionStream;
        if (!DecompCtor) {
          throw new Error(
            'Browser ini belum mendukung dekompresi ZIP otomatis (DecompressionStream). Gunakan Chrome/Safari/Edge versi terbaru.'
          );
        }
        const ds = new DecompCtor('deflate-raw');
        const copy = new Uint8Array(slice.byteLength);
        copy.set(slice);
        const decompressedStream = new Response(copy.buffer).body!.pipeThrough(ds);
        return await new Response(decompressedStream).text();
      }
      throw new Error(`Metode kompresi ZIP tidak didukung (${method}).`);
    }

    ptr += 46 + nameLen + extraLen + commentLen;
  }

  throw new Error(`File ${targetFileName} tidak ditemukan di dalam arsip ID.zip.`);
}

function parseGeoNamesAdm1To3(text: string): { rows: WilayahRow[]; counts: WilayahCounts } {
  interface RawEntry {
    id: number;
    nama: string;
    latitude: number;
    longitude: number;
    adm1: string;
    adm2: string;
  }

  const lines = text.split('\n');
  const rawAdm1: RawEntry[] = [];
  const rawAdm2: RawEntry[] = [];
  const rawAdm3: RawEntry[] = [];
  const adm1Map = new Map<string, number>();
  const adm2Map = new Map<string, number>();

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) continue;
    if (
      !line.includes('\tADM1\t') &&
      !line.includes('\tADM2\t') &&
      !line.includes('\tADM3\t')
    ) {
      continue;
    }

    const cols = line.split('\t');
    if (cols.length < 13) continue;
    const code = cols[7];
    if (code !== 'ADM1' && code !== 'ADM2' && code !== 'ADM3') continue;

    const id = Number(cols[0]);
    const nama = (cols[1] || '').trim().slice(0, 200);
    const latitude = Number(cols[4]);
    const longitude = Number(cols[5]);
    const adm1 = (cols[10] || '').trim();
    const adm2 = (cols[11] || '').trim();

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !nama ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      continue;
    }

    const entry: RawEntry = { id, nama, latitude, longitude, adm1, adm2 };
    if (code === 'ADM1') {
      rawAdm1.push(entry);
      if (adm1) adm1Map.set(adm1, id);
    } else if (code === 'ADM2') {
      rawAdm2.push(entry);
      if (adm1 && adm2) adm2Map.set(`${adm1}.${adm2}`, id);
    } else {
      rawAdm3.push(entry);
    }
  }

  const rows: WilayahRow[] = [];
  for (const r of rawAdm1) {
    rows.push({
      id: r.id,
      nama: r.nama,
      tipe: 'Provinsi',
      latitude: Number(r.latitude.toFixed(6)),
      longitude: Number(r.longitude.toFixed(6)),
      induk_id: null,
    });
  }
  for (const r of rawAdm2) {
    rows.push({
      id: r.id,
      nama: r.nama,
      tipe: 'Kota',
      latitude: Number(r.latitude.toFixed(6)),
      longitude: Number(r.longitude.toFixed(6)),
      induk_id: r.adm1 ? (adm1Map.get(r.adm1) ?? null) : null,
    });
  }
  for (const r of rawAdm3) {
    const parentId =
      (r.adm1 && r.adm2 ? adm2Map.get(`${r.adm1}.${r.adm2}`) : undefined) ??
      (r.adm1 ? adm1Map.get(r.adm1) : undefined) ??
      null;
    rows.push({
      id: r.id,
      nama: r.nama,
      tipe: 'Kecamatan',
      latitude: Number(r.latitude.toFixed(6)),
      longitude: Number(r.longitude.toFixed(6)),
      induk_id: parentId,
    });
  }

  return {
    rows,
    counts: {
      provinsi: rawAdm1.length,
      kota: rawAdm2.length,
      kecamatan: rawAdm3.length,
      total: rows.length,
    },
  };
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

async function fetchWithTimeout(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function fetchFromGeoNamesZipProxy(
  proxyUrl: string,
  label: string
): Promise<{ rows: WilayahRow[]; counts: WilayahCounts; sourceLabel: string }> {
  const res = await fetchWithTimeout(proxyUrl);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText || ''}`.trim());
  }
  const zipBuffer = await res.arrayBuffer();
  if (zipBuffer.byteLength < 100) {
    throw new Error(`Respons terlalu kecil (${zipBuffer.byteLength} byte), bukan file ZIP valid.`);
  }
  const txt = await extractTextFileFromZipInBrowser(zipBuffer, 'ID.txt');
  const parsed = parseGeoNamesAdm1To3(txt);
  if (parsed.rows.length === 0) {
    throw new Error('Tidak ditemukan baris ADM1, ADM2, atau ADM3 di dalam ID.txt.');
  }
  return {
    rows: parsed.rows,
    counts: parsed.counts,
    sourceLabel: label,
  };
}

async function fetchFromGithubJson(): Promise<{
  rows: WilayahRow[];
  counts: WilayahCounts;
  sourceLabel: string;
}> {
  const [provRes, regRes, distRes] = await Promise.all([
    fetchWithTimeout(`${GITHUB_WILAYAH_BASE_URL}/provinces.json`),
    fetchWithTimeout(`${GITHUB_WILAYAH_BASE_URL}/regencies.json`),
    fetchWithTimeout(`${GITHUB_WILAYAH_BASE_URL}/districts.json`),
  ]);

  if (!provRes.ok) {
    throw new Error(`provinces.json HTTP ${provRes.status} ${provRes.statusText || ''}`.trim());
  }
  if (!regRes.ok) {
    throw new Error(`regencies.json HTTP ${regRes.status} ${regRes.statusText || ''}`.trim());
  }
  if (!distRes.ok) {
    throw new Error(`districts.json HTTP ${distRes.status} ${distRes.statusText || ''}`.trim());
  }

  const [provinces, regencies, districts] = (await Promise.all([
    provRes.json(),
    regRes.json(),
    distRes.json(),
  ])) as [GithubProvinceItem[], GithubRegencyItem[], GithubDistrictItem[]];

  const rows: WilayahRow[] = [];
  let provCount = 0;
  let kotaCount = 0;
  let kecCount = 0;

  for (const p of provinces) {
    const id = Number(p.id);
    const nama = String(p.name || '').trim().slice(0, 200);
    const latitude = Number(p.latitude);
    const longitude = Number(p.longitude);
    if (!Number.isInteger(id) || id <= 0 || !nama || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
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
    if (!Number.isInteger(id) || id <= 0 || !nama || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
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
    if (!Number.isInteger(id) || id <= 0 || !nama || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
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
    throw new Error('Dataset JSON GitHub kosong atau format tidak sesuai.');
  }

  return {
    rows,
    counts: {
      provinsi: provCount,
      kota: kotaCount,
      kecamatan: kecCount,
      total: rows.length,
    },
    sourceLabel: 'Dataset cadangan GitHub JSON (yusufsyaifudin/wilayah-indonesia)',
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
  const [fallbackNotes, setFallbackNotes] = useState<string[]>([]);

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

  const fetchWilayahRows = useCallback(async (): Promise<{
    rows: WilayahRow[];
    counts: WilayahCounts;
    sourceLabel: string;
    notes: string[];
  }> => {
    const errors: string[] = [];

    // 1. Proxy AllOrigins -> GeoNames ID.zip
    setProgressPct(4);
    setStageLabel('1/3 Mencoba unduh ID.zip lewat proxy AllOrigins...');
    try {
      const res = await fetchFromGeoNamesZipProxy(
        PROXY_ALLORIGINS_URL,
        'GeoNames ID.zip via proxy AllOrigins'
      );
      return { ...res, notes: errors };
    } catch (err) {
      errors.push(`1. AllOrigins gagal -> ${formatRealError(err)}`);
    }

    // 2. Proxy CorsProxy.io -> GeoNames ID.zip
    setProgressPct(9);
    setStageLabel('2/3 AllOrigins gagal. Mencoba unduh ID.zip lewat proxy CorsProxy.io...');
    try {
      const res = await fetchFromGeoNamesZipProxy(
        PROXY_CORSPROXY_URL,
        'GeoNames ID.zip via proxy CorsProxy.io'
      );
      return { ...res, notes: errors };
    } catch (err) {
      errors.push(`2. CorsProxy.io gagal -> ${formatRealError(err)}`);
    }

    // 3. Backup GitHub JSON dataset (tanpa ID.zip)
    setProgressPct(14);
    setStageLabel('3/3 Proxy gagal. Mengambil dataset cadangan JSON dari GitHub...');
    try {
      const res = await fetchFromGithubJson();
      return { ...res, notes: errors };
    } catch (err) {
      errors.push(`3. GitHub JSON gagal -> ${formatRealError(err)}`);
    }

    throw new Error(`Semua sumber gagal:\n${errors.join('\n')}`);
  }, []);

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
    setFallbackNotes([]);
    setSummary(null);
    setProgressPct(2);
    setWrittenCount(0);
    setTotalCount(0);
    setStageLabel('Menyiapkan koneksi ke Firebase Firestore...');

    try {
      const { rows, counts, sourceLabel, notes } = await fetchWilayahRows();
      setFallbackNotes(notes);

      if (cancelRef.current) {
        setStageLabel('Import dibatalkan.');
        return;
      }

      setTotalCount(rows.length);
      setProgressPct(20);
      setStageLabel(
        `Menyimpan ${rows.length.toLocaleString('id-ID')} dokumen ke Firebase koleksi "${FIRESTORE_COLLECTION}"...`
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
          `Menyimpan batch ke Firestore: ${saved.toLocaleString('id-ID')} / ${rows.length.toLocaleString('id-ID')} dokumen...`
        );
      }

      const wasCancelled = cancelRef.current;
      if (!wasCancelled) {
        setProgressPct(100);
        setStageLabel('Selesai! Seluruh data ADM1–ADM3 tersimpan di Firebase.');
      } else {
        setStageLabel(`Import dihentikan pada ${saved.toLocaleString('id-ID')} dokumen.`);
      }

      setSummary({
        counts,
        savedCount: saved,
        sourceLabel,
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
              Import Wilayah Indonesia (Firebase Firestore · ADM1–ADM3)
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
            Urutan unduh otomatis: <b className="text-white">1) AllOrigins</b> →{' '}
            <b className="text-white">2) CorsProxy.io</b> (<code className="text-violet-300">ID.zip</code> GeoNames) →{' '}
            <b className="text-white">3) Cadangan GitHub JSON</b>. Hanya mengambil{' '}
            <b className="text-white">Provinsi (ADM1)</b>, <b className="text-white">Kota/Kabupaten (ADM2)</b>, dan{' '}
            <b className="text-white">Kecamatan (ADM3)</b>. Disimpan ke Firebase Firestore collection{' '}
            <code className="text-emerald-300">wilayah</code> dengan field:{' '}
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

      {fallbackNotes.length > 0 && !errorMsg && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-[11px] text-amber-100 whitespace-pre-wrap break-words font-mono-num">
          {`Catatan fallback otomatis:\n${fallbackNotes.join('\n')}`}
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
                ? `Import dihentikan oleh admin. ${summary.savedCount.toLocaleString('id-ID')} dokumen sempat tersimpan di Firestore "${FIRESTORE_COLLECTION}".`
                : `Berhasil menyimpan ${summary.savedCount.toLocaleString('id-ID')} dokumen wilayah Indonesia ke Firebase Firestore "${FIRESTORE_COLLECTION}" (${summary.sourceLabel}).`}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl crystal-subtle p-3">
              <p className="text-slate-400">Provinsi (ADM1)</p>
              <p className="font-mono-num text-base font-bold text-white mt-0.5">
                {summary.counts.provinsi.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-xl crystal-subtle p-3">
              <p className="text-slate-400">Kota/Kab (ADM2)</p>
              <p className="font-mono-num text-base font-bold text-white mt-0.5">
                {summary.counts.kota.toLocaleString('id-ID')}
              </p>
            </div>
            <div className="rounded-xl crystal-subtle p-3">
              <p className="text-slate-400">Kecamatan (ADM3)</p>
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
