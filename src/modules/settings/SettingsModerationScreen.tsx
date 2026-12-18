import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileWarning,
  Gavel,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { ModalSheet, TopBar } from '../../components/shared/AppUI';
import {
  formatReportCategoryLabel,
  formatReportStatusLabel,
  pickText,
} from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { ModerationReport, ModerationReportCategory } from '../../types/jivlay';

const REPORT_CATEGORIES: ModerationReportCategory[] = [
  'dangerous_content',
  'harassment',
  'fraud',
  'privacy_violation',
  'prohibited_sexual_content',
  'violence',
  'copyright_infringement',
  'other_violation',
];

export const SettingsReportScreen: React.FC<{
  initialTargetType?: ModerationReport['targetType'];
  initialTargetId?: string;
  initialTargetTitle?: string;
}> = ({ initialTargetType, initialTargetId, initialTargetTitle }) => {
  const {
    settings,
    submitModerationReport,
    navigate,
    setDirtyGuard,
    showToast,
  } = useApp();
  const lang = settings.language;

  const [targetType, setTargetType] = useState<ModerationReport['targetType']>(
    initialTargetType ?? 'general'
  );
  const [targetTitle, setTargetTitle] = useState(initialTargetTitle ?? '');
  const [category, setCategory] = useState<ModerationReportCategory>('fraud');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setDirtyGuard(Boolean(description.trim() || targetTitle.trim()));
    return () => setDirtyGuard(false);
  }, [description, setDirtyGuard, targetTitle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 6) {
      showToast(
        pickText(
          lang,
          'Tuliskan deskripsi pelanggaran minimal 6 karakter',
          'Please write at least 6 characters describing the violation'
        )
      );
      return;
    }
    setSubmitting(true);
    await submitModerationReport({
      targetType,
      targetId: initialTargetId,
      targetTitle:
        targetTitle.trim() ||
        pickText(lang, 'Laporan Pelanggaran Komunitas', 'Community Violation Report'),
      category,
      description,
    });
    setSubmitting(false);
    setDirtyGuard(false);
    setDescription('');
    setTargetTitle('');
    navigate({ screen: 'settings-moderation' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Laporkan Masalah & Pelanggaran', 'Report a Problem or Violation')}
        subtitle={pickText(
          lang,
          'Terhubung ke Sistem Moderasi 3 Lapis & Panduan Komunitas',
          'Connected to 3-Layer Moderation & Community Guidelines'
        )}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        <section className="rounded-2xl crystal-glass p-4 space-y-2 border border-amber-400/25">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-slate-200 leading-relaxed">
              <p className="font-semibold text-white">
                {pickText(
                  lang,
                  'Alur Pemeriksaan Otomatis AI → Moderator Manusia',
                  'Automated AI Screening → Human Moderator Review'
                )}
              </p>
              <p className="text-slate-300">
                {pickText(
                  lang,
                  'Setiap laporan dipindai oleh Jivlo Shield AI untuk dicocokkan dengan 30 Pasal Panduan Komunitas lalu diperiksa oleh Moderator Manusia beserta hak pengajuan banding.',
                  'Every report is screened by Jivlo Shield AI against all 30 Community Guidelines sections and reviewed by Human Moderators with formal appeal rights.'
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-guidelines' })}
              className="min-h-[38px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-violet-200"
            >
              {pickText(lang, 'Lihat 30 Pasal Panduan Komunitas', 'View 30 Community Guidelines')}
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-moderation' })}
              className="min-h-[38px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-blue-200"
            >
              {pickText(lang, 'Status Laporan & Banding', 'Report Status & Appeals')}
            </button>
          </div>
        </section>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  {pickText(lang, 'Target Laporan', 'Target Type')}
                </label>
                <select
                  value={targetType}
                  onChange={(e) =>
                    setTargetType(e.target.value as ModerationReport['targetType'])
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#13172C] border border-white/15 text-sm text-white"
                >
                  <option value="post">{pickText(lang, 'Postingan Beranda', 'Feed Post')}</option>
                  <option value="video">{pickText(lang, 'Video Pendek / LIVE', 'Short Video / LIVE')}</option>
                  <option value="user">{pickText(lang, 'Akun Pengguna', 'User Account')}</option>
                  <option value="product">{pickText(lang, 'Produk Market', 'Market Product')}</option>
                  <option value="comment">{pickText(lang, 'Komentar / Pesan', 'Comment / Chat')}</option>
                  <option value="general">{pickText(lang, 'Bug / Kendala Sistem', 'System Bug / General')}</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  {pickText(lang, 'Kategori Pelanggaran', 'Violation Category')}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ModerationReportCategory)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#13172C] border border-white/15 text-sm text-white"
                >
                  {REPORT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatReportCategoryLabel(lang, cat)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">
                {pickText(lang, 'Judul / Subjek Target', 'Target Title / Subject')}
              </label>
              <input
                type="text"
                value={targetTitle}
                onChange={(e) => setTargetTitle(e.target.value)}
                placeholder={pickText(
                  lang,
                  'Contoh: Akun @contoh melakukan penipuan tautan OTP',
                  'e.g., Account @example sending OTP phishing links'
                )}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-300">
                {pickText(lang, 'Deskripsi Kronologi & Bukti', 'Detailed Description')}
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={pickText(
                  lang,
                  'Jelaskan pelanggaran atau kendala teknis secara rinci agar AI & Moderator dapat bertindak cepat...',
                  'Describe the policy breach or issue in detail so AI & Human Moderators can respond accurately...'
                )}
                className="w-full p-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white resize-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting
                ? pickText(lang, 'Menganalisis via Jivlo Shield AI...', 'Analyzing with Jivlo Shield AI...')
                : pickText(lang, 'Kirim ke Sistem Moderasi', 'Submit to Moderation System')}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};

export const SettingsModerationScreen: React.FC = () => {
  const {
    settings,
    moderationReports,
    moderatorReviewReport,
    submitReportAppeal,
    navigate,
    canAccessSimulation,
  } = useApp();
  const lang = settings.language;

  const [activeTab, setActiveTab] = useState<'my_reports' | 'moderator_queue'>('my_reports');
  const [appealTargetId, setAppealTargetId] = useState<string | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [modNoteDrafts, setModNoteDrafts] = useState<Record<string, string>>({});

  const riskBadgeClass = (level: ModerationReport['aiAssessment']['riskLevel']) => {
    if (level === 'critical') return 'bg-rose-500/20 text-rose-200 border border-rose-400/35';
    if (level === 'high') return 'bg-amber-500/20 text-amber-200 border border-amber-400/35';
    if (level === 'medium') return 'bg-blue-500/20 text-blue-200 border border-blue-400/35';
    return 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35';
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Sistem Moderasi & Pelaporan', 'Moderation & Reporting System')}
        subtitle={pickText(
          lang,
          'Moderasi 3 Lapis: AI Otomatis · Moderator Manusia · Pelaporan & Banding',
          '3-Layer Moderation: AI Screening · Human Moderators · Reports & Appeals'
        )}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        {/* 3-Layer Overview */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl crystal-glass p-3.5 border border-blue-400/25 space-y-1">
            <div className="flex items-center gap-2 text-blue-200 text-xs font-bold">
              <Bot className="w-4 h-4 shrink-0" />
              <span>{pickText(lang, 'Lapis 1 · Moderasi AI Otomatis', 'Layer 1 · Automated AI')}</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Memindai laporan dan konten secara instan terhadap 30 pasal Panduan Komunitas.',
                'Instantly scores reports and content against all 30 Community Guidelines sections.'
              )}
            </p>
          </div>
          <div className="rounded-2xl crystal-glass p-3.5 border border-violet-400/25 space-y-1">
            <div className="flex items-center gap-2 text-violet-200 text-xs font-bold">
              <UserCheck className="w-4 h-4 shrink-0" />
              <span>{pickText(lang, 'Lapis 2 · Moderator Manusia', 'Layer 2 · Human Review')}</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Tim moderator meninjau konteks kasus untuk keputusan penegakan yang proporsional.',
                'Human moderators review context to apply fair, proportional enforcement.'
              )}
            </p>
          </div>
          <div className="rounded-2xl crystal-glass p-3.5 border border-pink-400/25 space-y-1">
            <div className="flex items-center gap-2 text-pink-200 text-xs font-bold">
              <Scale className="w-4 h-4 shrink-0" />
              <span>{pickText(lang, 'Lapis 3 · Pelaporan & Banding', 'Layer 3 · Reports & Appeals')}</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Pelacakan status transparan disertai hak pengajuan banding resmi kapan saja.',
                'Transparent status tracking with formal appeal submission at any stage.'
              )}
            </p>
          </div>
        </section>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('my_reports')}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap ${
                activeTab === 'my_reports'
                  ? 'aurora-cta text-white'
                  : 'bg-white/[0.06] border border-white/10 text-slate-300'
              }`}
            >
              {pickText(
                lang,
                `Laporan & Banding (${moderationReports.length})`,
                `Reports & Appeals (${moderationReports.length})`
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('moderator_queue')}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap ${
                activeTab === 'moderator_queue'
                  ? 'aurora-cta text-white'
                  : 'bg-white/[0.06] border border-white/10 text-slate-300'
              }`}
            >
              {pickText(lang, 'Antrean Moderator Manusia', 'Human Moderator Queue')}
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate({ screen: 'settings-report' })}
            className="min-h-[42px] px-4 rounded-xl bg-amber-500/20 border border-amber-400/35 text-xs font-semibold text-amber-100 hover:bg-amber-500/30 flex items-center gap-1.5 whitespace-nowrap"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{pickText(lang, 'Buat Laporan Baru', 'Submit New Report')}</span>
          </button>
        </div>

        {/* Reports List */}
        {moderationReports.length === 0 ? (
          <div className="rounded-2xl crystal-glass p-6 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-emerald-300 mx-auto" />
            <p className="text-sm font-semibold text-white">
              {pickText(lang, 'Belum ada laporan tercatat', 'No reports recorded yet')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {moderationReports.map((rep) => (
              <article
                key={rep.id}
                className="rounded-2xl crystal-glass p-4 space-y-3 border border-white/10"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-semibold text-violet-300">
                      {formatReportCategoryLabel(lang, rep.category)} · {rep.createdAt}
                    </p>
                    <h3 className="font-display text-sm font-bold text-white">
                      {rep.targetTitle}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-semibold text-white shrink-0">
                    {formatReportStatusLabel(lang, rep.status)}
                  </span>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{rep.description}</p>

                {/* Layer 1 AI Screening Card */}
                <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-blue-200 flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5" />
                      {rep.aiAssessment.engine}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${riskBadgeClass(rep.aiAssessment.riskLevel)}`}>
                      {rep.aiAssessment.riskLevel} · {rep.aiAssessment.confidencePct}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{rep.aiAssessment.summary}</p>
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'settings-guidelines' })}
                    className="text-[11px] font-semibold text-violet-300 hover:text-white inline-flex items-center gap-1"
                  >
                    <FileWarning className="w-3 h-3" />
                    <span>
                      {pickText(
                        lang,
                        `Rujukan Panduan Komunitas: Pasal ${rep.aiAssessment.matchedGuidelineNumbers.join(', ')}`,
                        `Referenced Guidelines: Sections ${rep.aiAssessment.matchedGuidelineNumbers.join(', ')}`
                      )}
                    </span>
                  </button>
                </div>

                {/* Layer 2 Moderator Outcome */}
                {rep.moderatorReview && (
                  <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-400/25 p-3 space-y-1">
                    <p className="text-[11px] font-bold text-emerald-200 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {rep.moderatorReview.moderatorName} · {rep.moderatorReview.reviewedAt}
                    </p>
                    <p className="text-xs text-slate-200">{rep.moderatorReview.actionApplied}</p>
                  </div>
                )}

                {/* Appeal Info */}
                {rep.appeal && (
                  <div className="rounded-xl bg-pink-500/[0.08] border border-pink-400/25 p-3 space-y-1">
                    <p className="text-[11px] font-bold text-pink-200 flex items-center gap-1.5">
                      <Gavel className="w-3.5 h-3.5" />
                      {pickText(lang, 'Pengajuan Banding', 'Submitted Appeal')} · {rep.appeal.submittedAt}
                    </p>
                    <p className="text-xs text-slate-200">{rep.appeal.reason}</p>
                    {rep.appeal.resolutionNote && (
                      <p className="text-xs text-emerald-200 pt-1">
                        {pickText(lang, 'Hasil Tinjauan Banding:', 'Appeal Resolution:')}{' '}
                        {rep.appeal.resolutionNote}
                      </p>
                    )}
                  </div>
                )}

                {/* User Appeal Trigger */}
                {activeTab === 'my_reports' &&
                  (rep.status === 'action_taken' || rep.status === 'dismissed') &&
                  !rep.appeal && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppealTargetId(rep.id);
                        setAppealReason('');
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] border border-white/15 text-xs font-semibold text-white"
                    >
                      {pickText(lang, 'Ajukan Banding Keputusan', 'Submit Formal Appeal')}
                    </button>
                  )}

                {/* Layer 2 Human Moderator Controls */}
                {activeTab === 'moderator_queue' && (
                  <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
                    {!canAccessSimulation && (
                      <p className="text-[11px] text-amber-200">
                        {pickText(
                          lang,
                          'Mode Moderator aktif untuk peninjauan langsung.',
                          'Moderator inspection active for live review.'
                        )}
                      </p>
                    )}
                    <input
                      type="text"
                      value={modNoteDrafts[rep.id] ?? ''}
                      onChange={(e) =>
                        setModNoteDrafts((prev) => ({ ...prev, [rep.id]: e.target.value }))
                      }
                      placeholder={pickText(
                        lang,
                        'Catatan keputusan moderator (opsional)...',
                        'Moderator decision note (optional)...'
                      )}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          moderatorReviewReport(
                            rep.id,
                            'action_taken',
                            modNoteDrafts[rep.id] ?? ''
                          )
                        }
                        className="min-h-[38px] px-3 rounded-xl bg-rose-500/25 border border-rose-400/35 text-xs font-semibold text-rose-100 hover:bg-rose-500/35"
                      >
                        {pickText(lang, 'Terapkan Tindakan', 'Apply Enforcement')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          moderatorReviewReport(
                            rep.id,
                            'dismissed',
                            modNoteDrafts[rep.id] ?? ''
                          )
                        }
                        className="min-h-[38px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30"
                      >
                        {pickText(lang, 'Nyatakan Aman', 'Mark No Violation')}
                      </button>
                      {rep.status === 'appeal_submitted' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              moderatorReviewReport(
                                rep.id,
                                'appeal_approved',
                                modNoteDrafts[rep.id] ?? ''
                              )
                            }
                            className="min-h-[38px] px-3 rounded-xl bg-blue-500/25 border border-blue-400/35 text-xs font-semibold text-blue-100"
                          >
                            {pickText(lang, 'Setujui Banding', 'Approve Appeal')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              moderatorReviewReport(
                                rep.id,
                                'appeal_rejected',
                                modNoteDrafts[rep.id] ?? ''
                              )
                            }
                            className="min-h-[38px] px-3 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-slate-200"
                          >
                            {pickText(lang, 'Tolak Banding', 'Reject Appeal')}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Appeal Submission Sheet */}
      <ModalSheet
        open={Boolean(appealTargetId)}
        title={pickText(lang, 'Ajukan Banding Resmi', 'Submit Formal Appeal')}
        onClose={() => setAppealTargetId(null)}
        footer={
          <button
            type="button"
            onClick={() => {
              if (!appealTargetId || !appealReason.trim()) return;
              submitReportAppeal(appealTargetId, appealReason);
              setAppealTargetId(null);
            }}
            className="w-full min-h-[46px] rounded-xl aurora-cta text-sm font-semibold text-white"
          >
            {pickText(lang, 'Kirim Banding ke Moderator Senior', 'Submit Appeal to Senior Moderator')}
          </button>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">
            {pickText(
              lang,
              'Jelaskan alasan mengapa hasil moderasi perlu ditinjau ulang oleh Moderator Manusia Senior.',
              'Explain why this moderation outcome should be reconsidered by a Senior Human Moderator.'
            )}
          </p>
          <textarea
            rows={4}
            value={appealReason}
            onChange={(e) => setAppealReason(e.target.value)}
            placeholder={pickText(
              lang,
              'Tuliskan kronologi atau klarifikasi pendukung...',
              'Write supporting clarification or context...'
            )}
            className="w-full p-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white resize-none"
          />
        </div>
      </ModalSheet>
    </div>
  );
};
