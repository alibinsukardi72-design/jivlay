import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  PARTNER_CODE_OF_CONDUCT_SECTIONS,
  PARTNER_CODE_OF_CONDUCT_SUBTITLE,
  PARTNER_CODE_OF_CONDUCT_TITLE,
  PARTNER_ETHICS_CHECKBOX_LABEL,
  PARTNER_ETHICS_EXAM_QUESTIONS,
  PARTNER_ETHICS_PASS_CORRECT,
  PARTNER_ETHICS_TOTAL_QUESTIONS,
} from '../../data/partnerCodeOfConduct';
import { useApp } from '../../state/AppContext';

export const PartnerCodeOfConductSection: React.FC = () => {
  const { driverProfile, savePartnerEthicsExamResult, showToast } = useApp();

  const alreadyPassed = Boolean(
    driverProfile.codeOfConductAccepted &&
      (driverProfile.ethicsExamPassed ||
        (typeof driverProfile.ethicsExamScore === 'number' &&
          driverProfile.ethicsExamScore >= PARTNER_ETHICS_PASS_CORRECT))
  );

  const [accepted, setAccepted] = useState(Boolean(driverProfile.codeOfConductAccepted));
  const [examStarted, setExamStarted] = useState(false);
  const [showTextWhenPassed, setShowTextWhenPassed] = useState(false);
  const [answers, setAnswers] = useState<number[]>(() =>
    PARTNER_ETHICS_EXAM_QUESTIONS.map(() => -1)
  );
  const [submitted, setSubmitted] = useState(false);
  const [lastCorrectCount, setLastCorrectCount] = useState<number | null>(
    typeof driverProfile.ethicsExamScore === 'number' ? driverProfile.ethicsExamScore : null
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const answeredCount = useMemo(
    () => answers.filter((a) => a >= 0).length,
    [answers]
  );

  const allAnswered = answeredCount === PARTNER_ETHICS_TOTAL_QUESTIONS;

  const handleStartExam = () => {
    if (!accepted) return;
    setSaveError('');
    setSubmitted(false);
    setExamStarted(true);
  };

  const handleRetryExam = () => {
    setAnswers(PARTNER_ETHICS_EXAM_QUESTIONS.map(() => -1));
    setSubmitted(false);
    setLastCorrectCount(null);
    setSaveError('');
    setExamStarted(true);
  };

  const handleSubmitExam = async () => {
    if (!allAnswered) {
      showToast(`Jawab semua ${PARTNER_ETHICS_TOTAL_QUESTIONS} soal terlebih dahulu.`);
      return;
    }
    const correctCount = PARTNER_ETHICS_EXAM_QUESTIONS.reduce(
      (sum, item, idx) => sum + (answers[idx] === item.answer ? 1 : 0),
      0
    );
    setLastCorrectCount(correctCount);
    setSubmitted(true);
    setSaveError('');

    if (correctCount < PARTNER_ETHICS_PASS_CORRECT) {
      showToast(
        `Nilai Anda ${correctCount}/${PARTNER_ETHICS_TOTAL_QUESTIONS}. Minimal ${PARTNER_ETHICS_PASS_CORRECT}/${PARTNER_ETHICS_TOTAL_QUESTIONS} untuk lulus. Silakan ulangi ujian.`
      );
      return;
    }

    setSaving(true);
    try {
      await savePartnerEthicsExamResult({
        accepted: true,
        correctCount,
        totalQuestions: PARTNER_ETHICS_TOTAL_QUESTIONS,
      });
      setExamStarted(false);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyimpan hasil ujian Kode Etik ke Firestore. Silakan coba kirim ulang.';
      setSaveError(msg);
      showToast(msg);
    } finally {
      setSaving(false);
    }
  };

  const renderCodeOfConductBody = () => (
    <div className="rounded-xl bg-[#070b1f]/80 border border-white/10 p-3.5 sm:p-4 max-h-[420px] overflow-y-auto space-y-4">
      <div className="text-center border-b border-white/10 pb-3 space-y-0.5">
        <h3 className="font-display text-sm sm:text-base font-bold text-white tracking-wide">
          {PARTNER_CODE_OF_CONDUCT_TITLE}
        </h3>
        <p className="text-xs text-cyan-200/90 italic">{PARTNER_CODE_OF_CONDUCT_SUBTITLE}</p>
      </div>

      {PARTNER_CODE_OF_CONDUCT_SECTIONS.map((section) => (
        <div key={section.title} className="space-y-2">
          <h4 className="text-xs font-bold text-violet-200">{section.title}</h4>
          <ol className="space-y-2 text-xs text-slate-200 leading-relaxed">
            {section.items.map((item) => (
              <li key={item.number} className="flex items-start gap-2">
                <span className="font-mono-num text-cyan-300 font-semibold shrink-0 w-5 text-right">
                  {item.number}.
                </span>
                <span>{item.text}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );

  if (alreadyPassed) {
    const score = driverProfile.ethicsExamScore ?? PARTNER_ETHICS_PASS_CORRECT;
    const total = driverProfile.ethicsExamTotal ?? PARTNER_ETHICS_TOTAL_QUESTIONS;
    return (
      <section className="rounded-2xl crystal-glass border border-emerald-400/40 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-white">
                {PARTNER_CODE_OF_CONDUCT_TITLE}
              </h2>
              <p className="text-[11px] text-emerald-300 font-semibold">
                Disetujui &amp; Lulus Ujian Online · Nilai {score}/{total}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowTextWhenPassed((prev) => !prev)}
            className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1 shrink-0"
          >
            <span>{showTextWhenPassed ? 'Tutup' : 'Baca Ulang'}</span>
            {showTextWhenPassed ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
        {showTextWhenPassed && renderCodeOfConductBody()}
      </section>
    );
  }

  const failedAttempt =
    submitted && lastCorrectCount !== null && lastCorrectCount < PARTNER_ETHICS_PASS_CORRECT;

  return (
    <section className="rounded-2xl crystal-glass border border-cyan-400/35 p-4 space-y-4">
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
          <BookOpen className="w-4 h-4" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <h2 className="font-display text-sm font-bold text-white">
            {PARTNER_CODE_OF_CONDUCT_TITLE}
          </h2>
          <p className="text-[11px] text-slate-300 leading-snug">
            Baca seluruh isi Kode Etik, centang persetujuan, lalu lulus Ujian Online (minimal{' '}
            {PARTNER_ETHICS_PASS_CORRECT} dari {PARTNER_ETHICS_TOTAL_QUESTIONS}) sebelum dapat
            mengaktifkan mode Siap Narik.
          </p>
        </div>
      </div>

      {!examStarted && (
        <>
          {renderCodeOfConductBody()}

          <label className="flex items-start gap-3 rounded-xl bg-white/[0.04] border border-white/15 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="w-4 h-4 mt-0.5 rounded accent-cyan-400 shrink-0"
            />
            <span className="text-xs font-medium text-white leading-snug">
              {PARTNER_ETHICS_CHECKBOX_LABEL}
            </span>
          </label>

          <button
            type="button"
            disabled={!accepted}
            onClick={handleStartExam}
            className="w-full min-h-[48px] rounded-xl aurora-cta text-sm font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
          >
            Mulai Ujian Online
          </button>
        </>
      )}

      {examStarted && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-white">
              Ujian Online Kode Etik Partner ({PARTNER_ETHICS_TOTAL_QUESTIONS} Soal)
            </span>
            <span className="font-mono-num text-cyan-300 font-semibold shrink-0">
              Terjawab {answeredCount}/{PARTNER_ETHICS_TOTAL_QUESTIONS}
            </span>
          </div>

          <div className="space-y-3.5">
            {PARTNER_ETHICS_EXAM_QUESTIONS.map((item, qIdx) => (
              <div
                key={item.id}
                className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2"
              >
                <p className="text-xs font-semibold text-white leading-relaxed">
                  {qIdx + 1}. {item.q}
                </p>
                <div className="space-y-1.5">
                  {item.options.map((opt, oIdx) => {
                    const selected = answers[qIdx] === oIdx;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setAnswers((prev) => prev.map((v, i) => (i === qIdx ? oIdx : v)));
                          if (submitted) setSubmitted(false);
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl border text-left text-xs leading-snug transition-colors ${
                          selected
                            ? 'border-cyan-300 bg-cyan-500/20 text-white font-semibold'
                            : 'border-white/10 bg-white/[0.03] text-slate-200 hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className="font-mono-num text-cyan-300 mr-1.5">
                          {String.fromCharCode(65 + oIdx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {failedAttempt && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2 text-rose-100">
                <XCircle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-sm">
                    Nilai Anda: {lastCorrectCount}/{PARTNER_ETHICS_TOTAL_QUESTIONS} — Belum Lulus
                  </p>
                  <p>
                    Minimal lulus adalah {PARTNER_ETHICS_PASS_CORRECT} dari{' '}
                    {PARTNER_ETHICS_TOTAL_QUESTIONS} soal. Silakan ulangi ujian.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetryExam}
                className="w-full min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ulangi Ujian</span>
              </button>
            </div>
          )}

          {saveError && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 p-3 flex items-start gap-2 text-xs text-rose-100">
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {submitted &&
            lastCorrectCount !== null &&
            lastCorrectCount >= PARTNER_ETHICS_PASS_CORRECT &&
            !saveError && (
              <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 p-3 flex items-center gap-2 text-xs text-emerald-100">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span className="font-semibold">
                  Lulus! Nilai Anda {lastCorrectCount}/{PARTNER_ETHICS_TOTAL_QUESTIONS}. Menyimpan ke
                  Firestore...
                </span>
              </div>
            )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => setExamStarted(false)}
              className="min-h-[46px] px-4 rounded-xl bg-white/[0.06] border border-white/15 text-xs font-semibold text-white"
            >
              Baca Kembali Kode Etik
            </button>
            <button
              type="button"
              disabled={saving || !allAnswered}
              onClick={() => void handleSubmitExam()}
              className="flex-1 min-h-[46px] rounded-xl aurora-cta text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan Hasil...</span>
                </>
              ) : (
                <span>Kirim Jawaban Ujian</span>
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
