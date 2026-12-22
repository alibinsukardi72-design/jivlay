import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  CreditCard,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { TopBar } from '../../components/shared/AppUI';
import { useApp } from '../../state/AppContext';
import { getDriverComplianceStatus } from '../../utils/driverCompliance';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';
import { maskIdentityNumber } from '../../utils/maskIdentity';
import { formatIndonesianPhoneInput } from '../../utils/whatsapp';

const BANK_OPTIONS = [
  'BCA',
  'BRI',
  'Mandiri',
  'BNI',
  'BSI',
  'CIMB Niaga',
  'Permata',
  'BTN',
  'Danamon',
  'SeaBank',
  'Bank Jago',
];

const RELATION_OPTIONS = [
  'Istri / Suami',
  'Orang Tua',
  'Saudara Kandung',
  'Anak',
  'Kerabat',
];

const TRAINING_MODULES = [
  {
    title: '1. Keselamatan Berkendara & PM 118',
    duration: '2 menit',
    body: 'Patuhi rambu lalu lintas, gunakan helm SNI/sabuk pengaman, jaga batas kecepatan, dan pastikan kendaraan dalam kondisi laik jalan sebelum mulai narik.',
  },
  {
    title: '2. Etika Pelayanan & Penampilan',
    duration: '2 menit',
    body: 'Sapa penumpang dengan ramah, konfirmasi titik jemput dan tujuan dengan sopan, jaga kebersihan kendaraan, dan hindari komunikasi tidak pantas.',
  },
  {
    title: '3. Prosedur Penjemputan & Verifikasi PIN',
    duration: '2 menit',
    body: 'Cocokkan identitas pesanan dan PIN perjalanan dengan penumpang sebelum memulai trip. Jangan pernah meminta pembayaran di luar aplikasi/tarif resmi.',
  },
  {
    title: '4. Penanganan Situasi Darurat',
    duration: '2 menit',
    body: 'Saat terjadi kecelakaan atau ancaman keamanan, hentikan kendaraan di tempat aman, hubungi layanan darurat/polisi terdekat, dan aktifkan kontak darurat.',
  },
  {
    title: '5. Pembayaran & Transparansi Tarif',
    duration: '2 menit',
    body: 'Terima pembayaran sesuai nominal pada aplikasi (Tunai, QRIS, Transfer, E-Wallet, atau JIVPay). Simpan bukti jika terdapat kendala transaksi.',
  },
];

const QUIZ_QUESTIONS = [
  {
    q: 'Apa langkah pertama yang wajib dilakukan sebelum memulai perjalanan dengan penumpang?',
    options: [
      'Meminta tambahan uang bensin',
      'Memastikan titik jemput, nama penumpang, dan PIN perjalanan cocok',
      'Langsung jalan tanpa konfirmasi',
    ],
    answer: 1,
  },
  {
    q: 'Berapa batas waktu melengkapi dokumen Tahap 2 (SKCK, KK, Kontak Darurat, Bank & Training)?',
    options: [
      'Tidak perlu dilengkapi selamanya',
      'Maksimal 14 hari sambil sudah narik',
      'Harus menunggu 2 tahun',
    ],
    answer: 1,
  },
  {
    q: 'Apa yang harus dilakukan jika terjadi situasi darurat di jalan?',
    options: [
      'Berhenti di tempat aman, hubungi darurat & beri tahu kontak darurat',
      'Tetap melaju kencang tanpa berhenti',
      'Mematikan HP dan meninggalkan penumpang',
    ],
    answer: 0,
  },
  {
    q: 'Bagaimana sikap Driver yang sesuai standar pelayanan saat menerima pembayaran?',
    options: [
      'Menaikkan tarif sesuka hati saat macet',
      'Menerima pembayaran sesuai tarif resmi di aplikasi',
      'Menolak semua pesanan non-tunai',
    ],
    answer: 1,
  },
  {
    q: 'Berapa nilai minimal kelulusan Training Online 10 menit Mitra Driver JIVLAY?',
    options: ['40', '60', '80'],
    answer: 2,
  },
];

const Stage2PhotoBox: React.FC<{
  label: string;
  hint: string;
  previewUrl?: string;
  required?: boolean;
  onSelect: (dataUrl: string) => void;
}> = ({ label, hint, previewUrl, required = true, onSelect }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 960, 0.72);
      onSelect(dataUrl);
    } catch {
      onSelect(URL.createObjectURL(file));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFile(e)}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className={`w-full rounded-2xl border border-dashed p-3 flex items-center gap-3 text-left transition-colors min-h-[70px] ${
          previewUrl
            ? 'border-emerald-400/55 bg-emerald-500/[0.08]'
            : 'border-white/25 bg-white/[0.03] hover:bg-white/[0.07]'
        }`}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={label}
            className="w-16 h-12 rounded-xl object-cover shrink-0 border border-white/15"
          />
        ) : (
          <div className="w-11 h-11 rounded-xl bg-white/[0.07] flex items-center justify-center shrink-0">
            {required ? (
              <Camera className="w-5 h-5 text-cyan-300" />
            ) : (
              <Upload className="w-5 h-5 text-amber-300" />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white truncate">
            {loading ? 'Memproses foto...' : label}{' '}
            {required && !previewUrl && <span className="text-rose-300">*</span>}
          </p>
          <p className="text-xs text-slate-400 leading-snug">
            {previewUrl ? 'Foto siap diperiksa · ketuk untuk ganti' : hint}
          </p>
        </div>
        {previewUrl && <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />}
      </button>
    </div>
  );
};

interface Stage2AiResponse {
  ok: boolean;
  approved?: boolean;
  checks?: {
    skckValid: boolean;
    kkValid: boolean;
    emergencyContactValid: boolean;
    emergencyKtpValid: boolean;
    bankValid: boolean;
    trainingPassed: boolean;
    kespValid: boolean;
  };
  reasons?: string[];
  summary?: string;
  checkedAt?: string;
  message?: string;
}

export const DriverStage2Screen: React.FC<{
  footerSlot?: React.ReactNode;
}> = ({ footerSlot }) => {
  const { driverProfile, applyDriverStage2Result, navigate, showToast } = useApp();
  const compliance = useMemo(() => getDriverComplianceStatus(driverProfile), [driverProfile]);

  const [skckPhotoUrl, setSkckPhotoUrl] = useState(() => driverProfile.skckPhotoUrl || '');
  const [kkPhotoUrl, setKkPhotoUrl] = useState(() => driverProfile.kkPhotoUrl || '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    () => driverProfile.emergencyContactName || ''
  );
  const [emergencyContactRelation, setEmergencyContactRelation] = useState(
    () => driverProfile.emergencyContactRelation || RELATION_OPTIONS[0]
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    () => driverProfile.emergencyContactPhone || ''
  );
  const [emergencyContactKtpPhotoUrl, setEmergencyContactKtpPhotoUrl] = useState(
    () => driverProfile.emergencyContactKtpPhotoUrl || ''
  );
  const [bankName, setBankName] = useState(() => driverProfile.bankName || 'BCA');
  const [bankAccountNumber, setBankAccountNumber] = useState(
    () => driverProfile.bankAccountNumber || ''
  );
  const [bankAccountHolder, setBankAccountHolder] = useState(
    () => driverProfile.bankAccountHolder || ''
  );
  const [kespPhotoUrl, setKespPhotoUrl] = useState(() => driverProfile.kespPhotoUrl || '');

  // Online Training 10 Menit (nilai >= 80)
  const [modulesRead, setModulesRead] = useState<boolean[]>(() =>
    driverProfile.trainingScore && driverProfile.trainingScore >= 80
      ? TRAINING_MODULES.map(() => true)
      : TRAINING_MODULES.map(() => false)
  );
  const [quizAnswers, setQuizAnswers] = useState<number[]>(() =>
    QUIZ_QUESTIONS.map(() => -1)
  );
  const [trainingScore, setTrainingScore] = useState<number>(
    () => driverProfile.trainingScore ?? 0
  );
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(
    () => Boolean(driverProfile.trainingScore && driverProfile.trainingScore >= 80)
  );

  const [submitting, setSubmitting] = useState(false);
  const [warning, setWarning] = useState('');
  const [serverError, setServerError] = useState('');
  const [aiResult, setAiResult] = useState<Stage2AiResponse | null>(null);

  const allModulesRead = modulesRead.every(Boolean);
  const trainingPassed = trainingScore >= 80;

  const missingStage2 = useMemo(() => {
    const m: string[] = [];
    if (!skckPhotoUrl) m.push('Foto SKCK');
    if (!kkPhotoUrl) m.push('Foto KK');
    if (!emergencyContactName.trim()) m.push('Nama Kontak Darurat');
    if (emergencyContactPhone.replace(/\D/g, '').length < 9) m.push('Nomor HP Kontak Darurat');
    if (!emergencyContactKtpPhotoUrl) m.push('Foto KTP Kontak Darurat');
    if (!bankName.trim()) m.push('Nama Bank');
    if (bankAccountNumber.replace(/\D/g, '').length < 6) m.push('Nomor Rekening');
    if (!bankAccountHolder.trim()) m.push('Nama Pemilik Rekening');
    if (!trainingPassed) m.push('Training Online (Nilai minimal 80)');
    return m;
  }, [
    bankAccountHolder,
    bankAccountNumber,
    bankName,
    emergencyContactKtpPhotoUrl,
    emergencyContactName,
    emergencyContactPhone,
    kkPhotoUrl,
    skckPhotoUrl,
    trainingPassed,
  ]);

  const handleGradeQuiz = () => {
    if (quizAnswers.some((a) => a < 0)) {
      showToast('Jawab semua 5 pertanyaan kuis terlebih dahulu');
      return;
    }
    const correct = QUIZ_QUESTIONS.reduce(
      (sum, item, idx) => sum + (quizAnswers[idx] === item.answer ? 1 : 0),
      0
    );
    const score = Math.round((correct / QUIZ_QUESTIONS.length) * 100);
    setTrainingScore(score);
    setQuizSubmitted(true);
    if (score >= 80) {
      showToast(`Lulus Training Online! Nilai Anda: ${score}`);
    } else {
      showToast(`Nilai Anda ${score}. Minimal 80 untuk lulus, silakan ulangi kuis.`);
    }
  };

  const handleSubmitStage2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (missingStage2.length > 0) {
      setWarning(`Lengkapi terlebih dahulu: ${missingStage2.join(', ')}.`);
      return;
    }
    setWarning('');
    setServerError('');
    setAiResult(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/driver/verify-stage2-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: driverProfile.phone || '',
          skckPhoto: skckPhotoUrl,
          kkPhoto: kkPhotoUrl,
          emergencyContactName: emergencyContactName.trim(),
          emergencyContactRelation: emergencyContactRelation.trim(),
          emergencyContactPhone: emergencyContactPhone.trim(),
          emergencyKtpPhoto: emergencyContactKtpPhotoUrl,
          bankName: bankName.trim(),
          bankAccountNumber: bankAccountNumber.replace(/\D/g, ''),
          bankAccountHolder: bankAccountHolder.trim(),
          trainingScore,
          kespPhoto: kespPhotoUrl || undefined,
        }),
      });

      const data = (await res.json()) as Stage2AiResponse;
      if (!res.ok || !data.ok || !data.checks) {
        setServerError(data.message || 'Gagal memproses verifikasi Tahap 2. Coba lagi.');
        return;
      }

      setAiResult(data);
      applyDriverStage2Result({
        docs: {
          skckPhotoUrl,
          kkPhotoUrl,
          emergencyContactName: emergencyContactName.trim(),
          emergencyContactRelation: emergencyContactRelation.trim(),
          emergencyContactPhone: emergencyContactPhone.trim(),
          emergencyContactKtpPhotoUrl,
          bankName: bankName.trim(),
          bankAccountNumber: bankAccountNumber.replace(/\D/g, ''),
          bankAccountHolder: bankAccountHolder.trim(),
          trainingScore,
          kespPhotoUrl: kespPhotoUrl || undefined,
        },
        aiResult: {
          approved: Boolean(data.approved),
          kespValid: data.checks.kespValid,
          reasons: data.reasons ?? [],
          summary:
            data.summary ||
            (data.approved
              ? 'Dokumen Tahap 2 & Training Online lengkap!'
              : 'Ada dokumen Tahap 2 yang perlu diperbaiki.'),
          checkedAt: data.checkedAt || new Date().toISOString(),
        },
      });
    } catch {
      setServerError('Tidak dapat terhubung ke layanan pemeriksaan otomatis. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  if (compliance.stage2Complete) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title="Dokumen & Kepatuhan Driver" subtitle="Tahap 1 & Tahap 2 Lengkap" />
        <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 pl-safe pr-safe">
          <div className="w-full max-w-xl mx-auto px-3.5 sm:px-6 py-4 space-y-4">
            <div className="rounded-3xl crystal-glass aurora-border-glow p-5 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-base font-bold text-white">Akun Mitra Driver Aktif Penuh</p>
                  <p className="text-xs text-emerald-300">
                    Tahap 1, Tahap 2 (PM 118), dan Training Online telah lengkap terverifikasi.
                  </p>
                </div>
              </div>
            </div>

            <section className="rounded-2xl crystal-glass p-4 space-y-2.5 text-xs">
              <h2 className="font-display text-sm font-semibold text-white">Ringkasan Dokumen Resmi</h2>
              <div className="flex justify-between gap-2 text-slate-300">
                <span>Nama Lengkap</span>
                <span className="font-semibold text-white">{driverProfile.fullName}</span>
              </div>
              <div className="flex justify-between gap-2 text-slate-300">
                <span>NIK KTP</span>
                <span className="font-mono-num text-white">{maskIdentityNumber(driverProfile.ktpNumber)}</span>
              </div>
              <div className="flex justify-between gap-2 text-slate-300">
                <span>Kendaraan / Plat</span>
                <span className="font-semibold text-white text-right">
                  {driverProfile.vehicleModel} · {driverProfile.plateNumber}
                </span>
              </div>
              <div className="flex justify-between gap-2 text-slate-300">
                <span>SKCK &amp; KK</span>
                <span className="font-semibold text-emerald-300">Terverifikasi</span>
              </div>
              <div className="flex justify-between gap-2 text-slate-300">
                <span>Kontak Darurat</span>
                <span className="text-white">{driverProfile.emergencyContactName || '-'}</span>
              </div>
              <div className="flex justify-between gap-2 text-slate-300">
                <span>Nilai Training Online</span>
                <span className="font-mono-num font-bold text-emerald-300">
                  {driverProfile.trainingScore ?? 80}/100 (Lulus)
                </span>
              </div>
              {driverProfile.bankName && (
                <div className="flex justify-between gap-2 text-slate-300">
                  <span>Rekening Bank</span>
                  <span className="font-mono-num text-white">
                    {driverProfile.bankName} · {maskIdentityNumber(driverProfile.bankAccountNumber || '')}
                  </span>
                </div>
              )}
              {compliance.kespRequired && (
                <div className="flex justify-between gap-2 text-slate-300 pt-2 border-t border-white/[0.08]">
                  <span>Izin KESP (Mobil Penumpang)</span>
                  <span
                    className={`font-semibold ${
                      compliance.kespComplete ? 'text-emerald-300' : 'text-amber-200'
                    }`}
                  >
                    {compliance.kespComplete
                      ? 'Terunggah'
                      : `Menyusul · Sisa ${compliance.kespDaysRemaining} Hari`}
                  </span>
                </div>
              )}
            </section>

            {compliance.kespRequired && !compliance.kespComplete && (
              <section className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 space-y-3">
                <p className="text-xs font-bold text-amber-200">
                  Unggah KESP Mobil Penumpang (Maks. 3 Bulan · Sisa {compliance.kespDaysRemaining} Hari)
                </p>
                <Stage2PhotoBox
                  label="Foto Dokumen KESP"
                  hint="Kartu / izin KESP resmi mobil penumpang"
                  previewUrl={kespPhotoUrl}
                  required={false}
                  onSelect={(url) => {
                    setKespPhotoUrl(url);
                    applyDriverStage2Result({
                      docs: {
                        skckPhotoUrl: driverProfile.skckPhotoUrl || skckPhotoUrl,
                        kkPhotoUrl: driverProfile.kkPhotoUrl || kkPhotoUrl,
                        emergencyContactName: driverProfile.emergencyContactName || emergencyContactName,
                        emergencyContactRelation:
                          driverProfile.emergencyContactRelation || emergencyContactRelation,
                        emergencyContactPhone:
                          driverProfile.emergencyContactPhone || emergencyContactPhone,
                        emergencyContactKtpPhotoUrl:
                          driverProfile.emergencyContactKtpPhotoUrl || emergencyContactKtpPhotoUrl,
                        bankName: driverProfile.bankName || bankName,
                        bankAccountNumber: driverProfile.bankAccountNumber || bankAccountNumber,
                        bankAccountHolder: driverProfile.bankAccountHolder || bankAccountHolder,
                        trainingScore: driverProfile.trainingScore || 80,
                        kespPhotoUrl: url,
                      },
                      aiResult: {
                        approved: true,
                        kespValid: true,
                        reasons: [],
                        summary: 'Dokumen KESP tersimpan.',
                        checkedAt: new Date().toISOString(),
                      },
                    });
                  }}
                />
              </section>
            )}

            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver' })}
              className="w-full min-h-[48px] rounded-xl aurora-cta text-sm font-semibold text-white"
            >
              Buka Dashboard Driver
            </button>
          </div>
        </div>
        {footerSlot}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Lengkapi Dokumen Tahap 2"
        subtitle={
          compliance.stage2Locked
            ? 'Terkunci Otomatis · Batas 14 Hari Habis'
            : `Sisa ${compliance.stage2DaysRemaining} Hari · Kepatuhan PM 118`
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 pl-safe pr-safe">
        <form onSubmit={(e) => void handleSubmitStage2(e)} className="w-full max-w-2xl mx-auto px-3.5 sm:px-6 py-4 space-y-4">
          {/* Deadline Warning Banner */}
          <div
            className={`rounded-2xl border p-4 flex items-start gap-3 ${
              compliance.stage2Locked
                ? 'border-rose-400/50 bg-rose-500/15 text-rose-100'
                : 'border-amber-400/45 bg-amber-500/15 text-amber-100'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed space-y-0.5">
              <p className="font-bold text-sm">
                {compliance.stage2Locked
                  ? 'Akun Driver Terkunci Otomatis'
                  : `Lengkapi Dokumen · Sisa ${compliance.stage2DaysRemaining} Hari`}
              </p>
              <p>
                {compliance.stage2Locked
                  ? 'Batas waktu 14 hari sudah berakhir. Lengkapi seluruh poin Tahap 2 di bawah agar akun langsung aktif kembali.'
                  : `Anda tetap bisa Online sambil melengkapi Tahap 2 sebelum ${compliance.stage2DeadlineLabel || 'batas 14 hari'}.`}
              </p>
            </div>
          </div>

          {/* 1. SKCK */}
          <section className="rounded-2xl crystal-glass p-4 space-y-3">
            <h2 className="text-sm font-bold text-cyan-200">1. Foto SKCK Asli *</h2>
            <Stage2PhotoBox
              label="Foto SKCK Asli"
              hint="Surat Keterangan Catatan Kepolisian yang masih berlaku & terbaca"
              previewUrl={skckPhotoUrl}
              onSelect={setSkckPhotoUrl}
            />
          </section>

          {/* 2. KK */}
          <section className="rounded-2xl crystal-glass p-4 space-y-3">
            <h2 className="text-sm font-bold text-cyan-200">2. Foto Kartu Keluarga (KK) *</h2>
            <Stage2PhotoBox
              label="Foto KK Asli"
              hint="Pastikan seluruh tabel anggota keluarga pada KK terlihat jelas"
              previewUrl={kkPhotoUrl}
              onSelect={setKkPhotoUrl}
            />
          </section>

          {/* 3. Kontak Darurat + KTP */}
          <section className="rounded-2xl crystal-glass p-4 space-y-3">
            <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span>3. Kontak Darurat &amp; KTP Kontak Darurat *</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Nama lengkap kontak"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-slate-500"
              />
              <select
                value={emergencyContactRelation}
                onChange={(e) => setEmergencyContactRelation(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0e142d] border border-white/15 text-sm text-white"
              >
                {RELATION_OPTIONS.map((rel) => (
                  <option key={rel} value={rel} className="bg-[#0e142d] text-white">
                    {rel}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                inputMode="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(formatIndonesianPhoneInput(e.target.value))}
                placeholder="No. HP aktif (+62 8...)"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm font-mono-num text-white placeholder:text-slate-500"
              />
            </div>
            <Stage2PhotoBox
              label="Foto KTP Kontak Darurat"
              hint="Pastikan KTP kontak darurat terbaca jelas"
              previewUrl={emergencyContactKtpPhotoUrl}
              onSelect={setEmergencyContactKtpPhotoUrl}
            />
          </section>

          {/* 4. Rekening Bank */}
          <section className="rounded-2xl crystal-glass p-4 space-y-3">
            <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
              <CreditCard className="w-4 h-4" />
              <span>4. Rekening Bank Pencairan *</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0e142d] border border-white/15 text-sm text-white"
              >
                {BANK_OPTIONS.map((b) => (
                  <option key={b} value={b} className="bg-[#0e142d] text-white">
                    {b}
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="numeric"
                value={bankAccountNumber}
                onChange={(e) =>
                  setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 24))
                }
                placeholder="Nomor rekening"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm font-mono-num text-white placeholder:text-slate-500"
              />
              <input
                type="text"
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                placeholder="Nama pemilik rekening"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </section>

          {/* 5. Training Online 10 Menit (Nilai minimal 80) */}
          <section className="rounded-2xl crystal-glass p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>5. Training Online 10 Menit (Nilai ≥ 80) *</span>
              </h2>
              {quizSubmitted && (
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                    trainingPassed
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                      : 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                  }`}
                >
                  Nilai: {trainingScore} {trainingPassed ? '(Lulus)' : '(Ulangi)'}
                </span>
              )}
            </div>

            <div className="space-y-2">
              {TRAINING_MODULES.map((mod, idx) => (
                <button
                  key={mod.title}
                  type="button"
                  onClick={() =>
                    setModulesRead((prev) => prev.map((v, i) => (i === idx ? true : v)))
                  }
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    modulesRead[idx]
                      ? 'border-emerald-400/35 bg-emerald-500/[0.08]'
                      : 'border-white/10 bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white">{mod.title}</p>
                    <span className="text-[10px] text-slate-300 flex items-center gap-1 shrink-0">
                      {modulesRead[idx] ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        mod.duration
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed mt-1">{mod.body}</p>
                </button>
              ))}
            </div>

            {!allModulesRead && (
              <p className="text-[11px] text-amber-200">
                Ketuk setiap kartu materi di atas untuk menandai sudah dibaca sebelum mengerjakan kuis.
              </p>
            )}

            <div className="space-y-3 pt-2 border-t border-white/10">
              <p className="text-xs font-bold text-white">Kuis Evaluasi (5 Soal · Minimal Nilai 80)</p>
              {QUIZ_QUESTIONS.map((item, qIdx) => (
                <div key={item.q} className="space-y-1.5">
                  <p className="text-xs text-slate-200 font-medium">
                    {qIdx + 1}. {item.q}
                  </p>
                  <div className="space-y-1.5">
                    {item.options.map((opt, oIdx) => {
                      const selected = quizAnswers[qIdx] === oIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setQuizAnswers((prev) => prev.map((v, i) => (i === qIdx ? oIdx : v)));
                            setModulesRead((prev) =>
                              prev.every(Boolean) ? prev : prev.map(() => true)
                            );
                          }}
                          className={`w-full px-3 py-2 rounded-xl border text-left text-xs transition-colors ${
                            selected
                              ? 'border-cyan-300 bg-cyan-500/20 text-white font-semibold'
                              : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={handleGradeQuiz}
                className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-white"
              >
                {quizSubmitted ? 'Nilai Ulang Kuis Training' : 'Periksa Nilai Kuis'}
              </button>
            </div>
          </section>

          {/* 6. KESP Mobil Penumpang (Opsional — Maks 3 Bulan) */}
          {compliance.kespRequired && (
            <section className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.07] p-4 space-y-2.5">
              <h2 className="text-sm font-bold text-amber-200">
                6. KESP Mobil Penumpang (Menyusul Maks. 3 Bulan)
              </h2>
              <p className="text-[11px] text-amber-100/90 leading-relaxed">
                Khusus mobil penumpang, dokumen KESP dapat menyusul maksimal 3 bulan (Sisa{' '}
                <strong>{compliance.kespDaysRemaining} Hari</strong>). Boleh dikosongkan hari ini.
              </p>
              <Stage2PhotoBox
                label="Foto Dokumen KESP (Opsional Sekarang)"
                hint="Boleh diunggah nanti dalam waktu 3 bulan"
                previewUrl={kespPhotoUrl}
                required={false}
                onSelect={setKespPhotoUrl}
              />
            </section>
          )}

          {warning && (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/15 p-3.5 text-xs text-amber-100">
              {warning}
            </div>
          )}

          {serverError && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 p-3.5 text-xs text-rose-100">
              {serverError}
            </div>
          )}

          {aiResult && !aiResult.approved && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 space-y-2 text-xs text-rose-100">
              <p className="font-bold text-rose-200 flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                <span>Perbaiki Poin Berikut:</span>
              </p>
              <ul className="list-disc pl-4 space-y-1">
                {(aiResult.reasons ?? []).map((r, i) => (
                  <li key={`${r}-${i}`}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`w-full min-h-[52px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 ${
              missingStage2.length === 0
                ? 'aurora-cta text-white'
                : 'bg-white/10 border border-white/15 text-slate-300'
            } disabled:opacity-60`}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memeriksa Dokumen Tahap 2...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Kirim &amp; Verifikasi Tahap 2 AI</span>
              </>
            )}
          </button>
        </form>
      </div>

      {footerSlot}
    </div>
  );
};
