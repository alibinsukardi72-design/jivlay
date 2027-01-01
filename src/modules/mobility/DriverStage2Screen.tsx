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
import {
  PARTNER_ETHICS_EXAM_QUESTIONS,
  PARTNER_ETHICS_PASS_CORRECT,
  PARTNER_ETHICS_PASS_SCORE,
  PARTNER_ETHICS_TOTAL_QUESTIONS,
} from '../../data/partnerCodeOfConduct';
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
    title: '3. Prosedur Penjemputan',
    duration: '2 menit',
    body: 'Cocokkan identitas pesanan dengan penumpang sebelum memulai perjalanan. Jangan pernah meminta pembayaran di luar aplikasi/tarif resmi.',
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
        className={`w-full rounded-md border border-dashed p-3 flex items-center gap-3 text-left transition-colors min-h-[64px] ${
          previewUrl
            ? 'border-emerald-400/50 bg-[#080a1c]'
            : 'border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.03]'
        }`}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={label}
            className="w-16 h-12 rounded-md object-cover shrink-0 border border-white/[0.12]"
          />
        ) : (
          <div className="w-10 h-10 rounded-md border border-white/[0.12] flex items-center justify-center shrink-0">
            {required ? (
              <Camera className="w-5 h-5 text-cyan-300" />
            ) : (
              <Upload className="w-5 h-5 text-amber-300" />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white leading-snug break-words">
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

  // Online Training & Adab dan Akhlak Partner (minimal 8/10 = nilai >= 80)
  const [modulesRead, setModulesRead] = useState<boolean[]>(() =>
    driverProfile.trainingScore && driverProfile.trainingScore >= PARTNER_ETHICS_PASS_SCORE
      ? TRAINING_MODULES.map(() => true)
      : TRAINING_MODULES.map(() => false)
  );
  const [quizAnswers, setQuizAnswers] = useState<number[]>(() =>
    PARTNER_ETHICS_EXAM_QUESTIONS.map(() => -1)
  );
  const [trainingScore, setTrainingScore] = useState<number>(
    () => driverProfile.trainingScore ?? 0
  );
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(
    () =>
      Boolean(
        driverProfile.trainingScore && driverProfile.trainingScore >= PARTNER_ETHICS_PASS_SCORE
      )
  );

  const [submitting, setSubmitting] = useState(false);
  const [warning, setWarning] = useState('');
  const [serverError, setServerError] = useState('');
  const [aiResult, setAiResult] = useState<Stage2AiResponse | null>(null);

  const allModulesRead = modulesRead.every(Boolean);
  const trainingPassed = trainingScore >= PARTNER_ETHICS_PASS_SCORE;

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
      showToast(`Jawab semua ${PARTNER_ETHICS_TOTAL_QUESTIONS} pertanyaan kuis terlebih dahulu`);
      return;
    }
    const correct = PARTNER_ETHICS_EXAM_QUESTIONS.reduce(
      (sum, item, idx) => sum + (quizAnswers[idx] === item.answer ? 1 : 0),
      0
    );
    const score = Math.round((correct / PARTNER_ETHICS_TOTAL_QUESTIONS) * 100);
    setTrainingScore(score);
    setQuizSubmitted(true);
    if (correct >= PARTNER_ETHICS_PASS_CORRECT) {
      showToast(
        `Lulus Ujian Adab dan Akhlak Partner! Nilai Anda: ${correct}/${PARTNER_ETHICS_TOTAL_QUESTIONS} (${score})`
      );
    } else {
      showToast(
        `Nilai Anda ${correct}/${PARTNER_ETHICS_TOTAL_QUESTIONS} (${score}). Minimal ${PARTNER_ETHICS_PASS_CORRECT}/${PARTNER_ETHICS_TOTAL_QUESTIONS} untuk lulus, silakan ulangi ujian.`
      );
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
      <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
        <TopBar
          title="Dokumen & Kepatuhan Partner"
          subtitle="Tahap 1 & Tahap 2 Lengkap"
        />
        <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+56px)] pl-safe pr-safe bg-[#080a1c]">
          <div className="w-full max-w-2xl mx-auto">
            <div className="px-4 py-4 border-b border-white/[0.12] flex items-center gap-3">
              <div className="w-10 h-10 rounded-full border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-white leading-snug">Akun Partner Aktif Penuh</p>
                <p className="text-xs text-emerald-300 leading-snug">
                  Tahap 1, Tahap 2 (PM 118), dan Training Online telah lengkap terverifikasi.
                </p>
              </div>
            </div>

            <section className="border-b border-white/[0.12]">
              <h2 className="px-4 pt-4 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Ringkasan Dokumen Resmi
              </h2>
              <div className="divide-y divide-white/[0.10] text-xs">
                <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                  <span>Nama Lengkap</span>
                  <span className="font-semibold text-white text-right">{driverProfile.fullName}</span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                  <span>NIK KTP</span>
                  <span className="font-mono-num text-white text-right">{maskIdentityNumber(driverProfile.ktpNumber)}</span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                  <span>Kendaraan / Plat</span>
                  <span className="font-semibold text-white text-right">
                    {driverProfile.vehicleModel} · {driverProfile.plateNumber}
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                  <span>SKCK &amp; KK</span>
                  <span className="font-semibold text-emerald-300">Terverifikasi</span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                  <span>Kontak Darurat</span>
                  <span className="text-white text-right">{driverProfile.emergencyContactName || '-'}</span>
                </div>
                <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                  <span>Nilai Training Online</span>
                  <span className="font-mono-num font-bold text-emerald-300">
                    {driverProfile.trainingScore ?? 80}/100 (Lulus)
                  </span>
                </div>
                {driverProfile.bankName && (
                  <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                    <span>Rekening Bank</span>
                    <span className="font-mono-num text-white text-right">
                      {driverProfile.bankName} · {maskIdentityNumber(driverProfile.bankAccountNumber || '')}
                    </span>
                  </div>
                )}
                {compliance.kespRequired && (
                  <div className="px-4 py-3 flex justify-between gap-3 text-slate-300">
                    <span>Izin KESP (Mobil Penumpang)</span>
                    <span
                      className={`font-semibold text-right ${
                        compliance.kespComplete ? 'text-emerald-300' : 'text-amber-200'
                      }`}
                    >
                      {compliance.kespComplete
                        ? 'Terunggah'
                        : `Menyusul · Sisa ${compliance.kespDaysRemaining} Hari`}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {compliance.kespRequired && !compliance.kespComplete && (
              <section className="px-4 py-4 border-b border-white/[0.12] border-l-2 border-l-amber-400 space-y-3">
                <p className="text-xs font-bold text-amber-200 leading-snug">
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

            <div className="px-4 py-4">
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-driver' })}
                className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white"
              >
                Buka Dashboard Partner
              </button>
            </div>
          </div>
        </div>
        {footerSlot}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080a1c]">
      <TopBar
        title="Lengkapi Dokumen Tahap 2"
        subtitle={
          compliance.stage2Locked
            ? 'Terkunci Otomatis · Batas 14 Hari Habis'
            : `Sisa ${compliance.stage2DaysRemaining} Hari · Kepatuhan PM 118`
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+56px)] pl-safe pr-safe bg-[#080a1c]">
        <form onSubmit={(e) => void handleSubmitStage2(e)} className="w-full max-w-2xl mx-auto">
          {/* Deadline Warning Banner */}
          <div
            className={`px-4 py-3.5 border-b border-white/[0.12] border-l-2 flex items-start gap-3 ${
              compliance.stage2Locked
                ? 'border-l-rose-400 text-rose-100'
                : 'border-l-amber-400 text-amber-100'
            }`}
          >
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed space-y-0.5">
              <p className="font-bold text-sm">
                {compliance.stage2Locked
                  ? 'Akun Partner Terkunci Otomatis'
                  : `Lengkapi Dokumen · Sisa ${compliance.stage2DaysRemaining} Hari`}
              </p>
              <p className="text-slate-300">
                {compliance.stage2Locked
                  ? 'Batas waktu 14 hari sudah berakhir. Lengkapi seluruh poin Tahap 2 di bawah agar akun langsung aktif kembali.'
                  : `Anda tetap bisa Online sambil melengkapi Tahap 2 sebelum ${compliance.stage2DeadlineLabel || 'batas 14 hari'}.`}
              </p>
            </div>
          </div>

          {/* 1. SKCK */}
          <section className="px-4 py-4 border-b border-white/[0.12] space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">1. Foto SKCK Asli *</h2>
            <Stage2PhotoBox
              label="Foto SKCK Asli"
              hint="Surat Keterangan Catatan Kepolisian yang masih berlaku & terbaca"
              previewUrl={skckPhotoUrl}
              onSelect={setSkckPhotoUrl}
            />
          </section>

          {/* 2. KK */}
          <section className="px-4 py-4 border-b border-white/[0.12] space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">2. Foto Kartu Keluarga (KK) *</h2>
            <Stage2PhotoBox
              label="Foto KK Asli"
              hint="Pastikan seluruh tabel anggota keluarga pada KK terlihat jelas"
              previewUrl={kkPhotoUrl}
              onSelect={setKkPhotoUrl}
            />
          </section>

          {/* 3. Kontak Darurat + KTP */}
          <section className="px-4 py-4 border-b border-white/[0.12] space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-300" />
              <span>3. Kontak Darurat &amp; KTP Kontak Darurat *</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Nama lengkap kontak"
                className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-500"
              />
              <select
                value={emergencyContactRelation}
                onChange={(e) => setEmergencyContactRelation(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
              >
                {RELATION_OPTIONS.map((rel) => (
                  <option key={rel} value={rel} className="bg-[#080a1c] text-white">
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
                className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm font-mono-num text-white placeholder:text-slate-500"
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
          <section className="px-4 py-4 border-b border-white/[0.12] space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-cyan-300" />
              <span>4. Rekening Bank Pencairan *</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
              >
                {BANK_OPTIONS.map((b) => (
                  <option key={b} value={b} className="bg-[#080a1c] text-white">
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
                className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm font-mono-num text-white placeholder:text-slate-500"
              />
              <input
                type="text"
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                placeholder="Nama pemilik rekening"
                className="w-full min-h-[44px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-500"
              />
            </div>
          </section>

          {/* 5. Training Online 10 Menit (Nilai minimal 80) */}
          <section className="px-4 py-4 border-b border-white/[0.12] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-cyan-300" />
                <span>5. Training Online 10 Menit (Nilai ≥ 80) *</span>
              </h2>
              {quizSubmitted && (
                <span
                  className={`text-xs font-bold ${
                    trainingPassed ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  Nilai: {trainingScore} {trainingPassed ? '(Lulus)' : '(Ulangi)'}
                </span>
              )}
            </div>

            <div className="divide-y divide-white/[0.10] border-y border-white/[0.10]">
              {TRAINING_MODULES.map((mod, idx) => (
                <button
                  key={mod.title}
                  type="button"
                  onClick={() =>
                    setModulesRead((prev) => prev.map((v, i) => (i === idx ? true : v)))
                  }
                  className={`w-full py-3 text-left transition-colors ${
                    modulesRead[idx] ? 'text-emerald-200' : 'text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white leading-snug">{mod.title}</p>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0">
                      {modulesRead[idx] ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      ) : (
                        mod.duration
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed mt-1">{mod.body}</p>
                </button>
              ))}
            </div>

            {!allModulesRead && (
              <p className="text-xs text-amber-200 leading-snug">
                Ketuk setiap materi di atas untuk menandai sudah dibaca sebelum mengerjakan kuis.
              </p>
            )}

            <div className="space-y-4 pt-2">
              <p className="text-xs font-bold text-white">
                Kuis Evaluasi Adab dan Akhlak Partner ({PARTNER_ETHICS_TOTAL_QUESTIONS} Soal · Minimal{' '}
                {PARTNER_ETHICS_PASS_CORRECT}/{PARTNER_ETHICS_TOTAL_QUESTIONS})
              </p>
              <div className="divide-y divide-white/[0.10]">
                {PARTNER_ETHICS_EXAM_QUESTIONS.map((item, qIdx) => (
                  <div key={item.id} className="py-3 first:pt-0 space-y-2">
                    <p className="text-xs text-slate-100 font-medium leading-relaxed">
                      {qIdx + 1}. {item.q}
                    </p>
                    <div className="divide-y divide-white/[0.08] border border-white/[0.12] rounded-md overflow-hidden">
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
                            className={`w-full px-3 py-2.5 text-left text-xs leading-snug transition-colors ${
                              selected
                                ? 'bg-violet-700/35 text-white font-semibold border-l-2 border-l-cyan-300'
                                : 'bg-[#080a1c] text-slate-300 hover:bg-white/[0.04]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleGradeQuiz}
                className="w-full min-h-[44px] rounded-md border border-white/[0.20] hover:bg-white/[0.05] text-xs font-bold text-white"
              >
                {quizSubmitted ? 'Nilai Ulang Kuis Training' : 'Periksa Nilai Kuis'}
              </button>
            </div>
          </section>

          {/* 6. KESP Mobil Penumpang (Opsional — Maks 3 Bulan) */}
          {compliance.kespRequired && (
            <section className="px-4 py-4 border-b border-white/[0.12] border-l-2 border-l-amber-400 space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                6. KESP Mobil Penumpang (Menyusul Maks. 3 Bulan)
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Khusus mobil penumpang, dokumen KESP dapat menyusul maksimal 3 bulan (Sisa{' '}
                <strong className="text-amber-200">{compliance.kespDaysRemaining} Hari</strong>). Boleh dikosongkan hari ini.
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
            <div className="px-4 py-3 border-b border-white/[0.12] border-l-2 border-l-amber-400 text-xs text-amber-100">
              {warning}
            </div>
          )}

          {serverError && (
            <div className="px-4 py-3 border-b border-white/[0.12] border-l-2 border-l-rose-400 text-xs text-rose-100">
              {serverError}
            </div>
          )}

          {aiResult && !aiResult.approved && (
            <div className="px-4 py-3.5 border-b border-white/[0.12] border-l-2 border-l-rose-400 space-y-2 text-xs text-rose-100">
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

          <div className="px-4 py-4">
            <button
              type="submit"
              disabled={submitting}
              className={`w-full min-h-[48px] rounded-md text-sm font-bold flex items-center justify-center gap-2 ${
                missingStage2.length === 0
                  ? 'bg-violet-700 hover:bg-violet-600 text-white'
                  : 'border border-white/[0.18] text-slate-300'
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
          </div>
        </form>
      </div>

      {footerSlot}
    </div>
  );
};
