import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cpu,
  FileText,
  HelpCircle,
  LifeBuoy,
  Mail,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { TopBar } from '../../components/shared/AppUI';
import { COMMUNITY_GUIDELINES_SECTIONS } from '../../data/communityGuidelinesData';
import {
  APP_VERSION_INFO,
  HELP_CENTER_GUIDES,
  LEGAL_POLICY_DOCUMENTS,
  LegalPolicyId,
  pickPolicyText,
} from '../../data/legalAndHelpData';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';

export const SettingsGuidelinesScreen: React.FC = () => {
  const { settings, navigate } = useApp();
  const lang = settings.language;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<
    'all' | 'safety' | 'integrity' | 'content' | 'commerce' | 'governance'
  >('all');
  const [expandedNumber, setExpandedNumber] = useState<number | null>(1);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COMMUNITY_GUIDELINES_SECTIONS.filter((sec) => {
      if (selectedCat !== 'all' && sec.category !== selectedCat) return false;
      if (!q) return true;
      const hay = [
        sec.title[lang],
        sec.explanation[lang],
        ...sec.allowedExamples[lang],
        ...sec.prohibitedExamples[lang],
        ...sec.enforcementActions[lang],
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [lang, searchQuery, selectedCat]);

  const categories = [
    { id: 'all' as const, label: pickText(lang, 'Semua (30)', 'All (30)') },
    { id: 'safety' as const, label: pickText(lang, 'Keselamatan', 'Safety') },
    { id: 'integrity' as const, label: pickText(lang, 'Integritas', 'Integrity') },
    { id: 'content' as const, label: pickText(lang, 'Konten & Media', 'Content') },
    { id: 'commerce' as const, label: pickText(lang, 'Market & Star', 'Commerce') },
    { id: 'governance' as const, label: pickText(lang, 'Moderasi & Banding', 'Governance') },
  ];

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Panduan Komunitas Jivlo', 'Jivlo Community Guidelines')}
        subtitle={pickText(
          lang,
          '30 Standar Resmi Keamanan & Etika Platform',
          '30 Official Platform Safety & Conduct Standards'
        )}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        {/* Intro Banner */}
        <section className="rounded-2xl crystal-glass p-4 space-y-3 border border-violet-400/25">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/25 via-violet-500/25 to-pink-500/25 border border-white/15 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-violet-200" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-display text-sm sm:text-base font-bold text-white">
                {pickText(
                  lang,
                  'Standar Global Keamanan Komunitas Jivlo',
                  'Jivlo Global Community Safety Standards'
                )}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {pickText(
                  lang,
                  'Setiap pasal dilengkapi penjelasan, contoh yang diperbolehkan, contoh yang dilarang, dan tindakan penegakan resmi yang terhubung langsung dengan Sistem Moderasi 3 Lapis.',
                  'Each section includes clear explanations, allowed examples, prohibited conduct, and enforcement actions directly integrated with Jivlo’s 3-Layer Moderation System.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-report' })}
              className="min-h-[44px] px-3.5 rounded-xl aurora-cta text-xs font-semibold text-white flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{pickText(lang, 'Laporkan Pelanggaran', 'Report a Violation')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-moderation' })}
              className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.11] border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>{pickText(lang, 'Pusat Moderasi & Banding', 'Moderation & Appeals')}</span>
            </button>
          </div>
        </section>

        {/* Search & Filter */}
        <section className="space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickText(
                lang,
                'Cari pasal, topik keselamatan, penipuan, hak cipta...',
                'Search sections, safety topics, fraud, copyright...'
              )}
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedCat === cat.id
                    ? 'aurora-cta text-white'
                    : 'bg-white/[0.06] border border-white/10 text-slate-300 hover:bg-white/[0.1]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </section>

        {/* 30 Sections Accordion */}
        <section className="space-y-3">
          {filteredSections.length === 0 ? (
            <div className="rounded-2xl crystal-glass p-6 text-center text-xs text-slate-300">
              {pickText(
                lang,
                'Tidak ada pasal Panduan Komunitas yang cocok dengan pencarian Anda.',
                'No Community Guidelines sections match your search.'
              )}
            </div>
          ) : (
            filteredSections.map((sec) => {
              const isOpen = expandedNumber === sec.number;
              return (
                <article
                  key={sec.number}
                  className="rounded-2xl crystal-glass border border-white/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedNumber(isOpen ? null : sec.number)}
                    className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-bold text-white leading-snug">
                        {sec.title[lang]}
                      </h3>
                      {!isOpen && (
                        <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                          {sec.explanation[lang]}
                        </p>
                      )}
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-violet-300 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 border-t border-white/[0.07] space-y-3.5 text-xs leading-relaxed">
                      <div className="space-y-1">
                        <p className="font-semibold text-violet-200 uppercase tracking-wide text-[11px]">
                          {pickText(lang, 'Penjelasan Resmi', 'Official Explanation')}
                        </p>
                        <p className="text-slate-200">{sec.explanation[lang]}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-400/25 p-3 space-y-1.5">
                          <p className="font-semibold text-emerald-200 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {pickText(lang, 'Contoh yang Diperbolehkan', 'Allowed Examples')}
                            </span>
                          </p>
                          <ul className="space-y-1 text-slate-200 list-disc pl-4">
                            {sec.allowedExamples[lang].map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-xl bg-rose-500/[0.08] border border-rose-400/25 p-3 space-y-1.5">
                          <p className="font-semibold text-rose-200 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {pickText(lang, 'Contoh yang Dilarang', 'Prohibited Examples')}
                            </span>
                          </p>
                          <ul className="space-y-1 text-slate-200 list-disc pl-4">
                            {sec.prohibitedExamples[lang].map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="rounded-xl bg-amber-500/[0.08] border border-amber-400/25 p-3 space-y-1.5">
                        <p className="font-semibold text-amber-200 flex items-center gap-1.5">
                          <Scale className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {pickText(lang, 'Tindakan Penegakan', 'Enforcement Actions')}
                          </span>
                        </p>
                        <ul className="space-y-1 text-slate-200 list-disc pl-4">
                          {sec.enforcementActions[lang].map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
};

export const SettingsLegalHubScreen: React.FC = () => {
  const { settings, navigate } = useApp();
  const lang = settings.language;

  const docIds: LegalPolicyId[] = [
    'settings-terms',
    'settings-privacy-policy',
    'settings-cookies',
    'settings-copyright',
    'settings-content-policy',
    'settings-live-policy',
    'settings-market-policy',
    'settings-star-policy',
    'settings-developer-info',
  ];

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Hukum dan Kebijakan', 'Legal & Policies')}
        subtitle={pickText(
          lang,
          'Dokumen Resmi, Tata Kelola & Informasi Pengembang',
          'Official Legal Documents, Policies & Developer Info'
        )}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        <div className="rounded-2xl crystal-glass divide-y divide-white/[0.08] overflow-hidden">
          {docIds.map((docId) => {
            const doc = LEGAL_POLICY_DOCUMENTS[docId];
            return (
              <button
                key={docId}
                type="button"
                onClick={() => navigate({ screen: docId })}
                className="w-full min-h-[58px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.05] text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-blue-300 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {pickPolicyText(doc.title, lang)}
                    </p>
                    <p className="text-xs text-slate-400 truncate">
                      {pickPolicyText(doc.subtitle, lang)}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const SettingsLegalDocScreen: React.FC<{ screen: LegalPolicyId }> = ({ screen }) => {
  const { settings, navigate } = useApp();
  const lang = settings.language;
  const doc = LEGAL_POLICY_DOCUMENTS[screen];

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickPolicyText(doc.title, lang)}
        subtitle={`${doc.version} · ${pickText(lang, 'Berlaku', 'Effective')} ${doc.effectiveDate}`}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-4 pb-24">
        <section className="rounded-2xl crystal-glass p-4 sm:p-5 space-y-2 border border-blue-400/20">
          <p className="text-xs font-semibold text-blue-200 uppercase tracking-wider">
            {pickPolicyText(doc.subtitle, lang)}
          </p>
          <p className="text-sm text-slate-200 leading-relaxed">
            {pickPolicyText(doc.summary, lang)}
          </p>
        </section>

        <section className="space-y-3">
          {doc.sections[lang].map((sec, idx) => (
            <article
              key={idx}
              className="rounded-2xl crystal-glass p-4 sm:p-5 space-y-2 border border-white/10"
            >
              <h3 className="font-display text-sm font-bold text-white">{sec.heading}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{sec.body}</p>
            </article>
          ))}
        </section>

        {screen === 'settings-developer-info' && (
          <section className="rounded-2xl crystal-glass p-4 sm:p-5 space-y-2 text-xs text-slate-300">
            <h3 className="font-display text-sm font-bold text-white">
              {pickText(lang, 'Informasi Rilis Aplikasi', 'Application Build Details')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div className="rounded-xl bg-white/[0.04] p-3">
                <p className="text-slate-400">{pickText(lang, 'Versi Aplikasi', 'App Version')}</p>
                <p className="font-mono-num text-sm font-bold text-white mt-0.5">
                  v{APP_VERSION_INFO.version} ({APP_VERSION_INFO.buildNumber})
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.04] p-3">
                <p className="text-slate-400">{pickText(lang, 'Pengembang Resmi', 'Developer')}</p>
                <p className="text-sm font-semibold text-white mt-0.5">
                  {APP_VERSION_INFO.developerName}
                </p>
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate({ screen: 'settings-guidelines' })}
            className="min-h-[46px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/15 text-xs font-semibold text-white"
          >
            {pickText(lang, 'Baca 30 Pasal Panduan Komunitas', 'Read 30 Community Guidelines')}
          </button>
          <button
            type="button"
            onClick={() => navigate({ screen: 'settings-help' })}
            className="min-h-[46px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white"
          >
            {pickText(lang, 'Hubungi Dukungan / Pusat Bantuan', 'Contact Support / Help Center')}
          </button>
        </div>
      </div>
    </div>
  );
};

export const SettingsHelpScreen: React.FC = () => {
  const {
    settings,
    navigate,
    submitSupportTicket,
    supportTickets,
    isNetworkOffline,
    getStorageUsageBreakdown,
    showToast,
  } = useApp();
  const lang = settings.language;

  const [searchQuery, setSearchQuery] = useState('');
  const [openGuideId, setOpenGuideId] = useState<string | null>('faq');
  const [diagResult, setDiagResult] = useState<string | null>(null);
  const [diagBusy, setDiagBusy] = useState(false);

  // Support ticket form
  const [subject, setSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Akun & Keamanan');
  const [message, setMessage] = useState('');

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return HELP_CENTER_GUIDES;
    return HELP_CENTER_GUIDES.filter((g) => {
      const hay = [g.title[lang], g.summary[lang], ...g.steps[lang]].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [lang, searchQuery]);

  const handleRunDiagnostics = async () => {
    setDiagBusy(true);
    const storage = await getStorageUsageBreakdown();
    let apiHealthy = !isNetworkOffline;
    try {
      const res = await fetch('/api/health');
      apiHealthy = res.ok;
    } catch {
      apiHealthy = false;
    }
    const gpsSupported = typeof navigator !== 'undefined' && 'geolocation' in navigator;
    const camSupported =
      typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

    setDiagResult(
      pickText(
        lang,
        `Koneksi Server: ${apiHealthy ? 'Normal' : 'Gangguan/Offline'} · Penyimpanan Terpakai: ${storage.totalKb.toLocaleString('id-ID')} KB · GPS: ${gpsSupported ? 'Didukung' : 'Terbatas'} · Kamera: ${camSupported ? 'Didukung' : 'Terbatas'}`,
        `Server Connection: ${apiHealthy ? 'Healthy' : 'Offline/Unreachable'} · Storage Used: ${storage.totalKb.toLocaleString('en-US')} KB · GPS: ${gpsSupported ? 'Supported' : 'Limited'} · Camera: ${camSupported ? 'Supported' : 'Limited'}`
      )
    );
    setDiagBusy(false);
    showToast(
      pickText(lang, 'Pemeriksaan diagnostik perangkat selesai', 'Device diagnostic check finished')
    );
  };

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      showToast(
        pickText(
          lang,
          'Isi subjek dan pesan kendala terlebih dahulu',
          'Please fill in subject and message first'
        )
      );
      return;
    }
    submitSupportTicket({ subject, category: ticketCategory, message });
    setSubject('');
    setMessage('');
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Pusat Bantuan Jivlo', 'Jivlo Help Center')}
        subtitle={pickText(
          lang,
          'Panduan Lengkap, Diagnostik & Hubungi Dukungan',
          'Full Guides, Diagnostics & Contact Support'
        )}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pl-safe pr-safe space-y-5 pb-24">
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={pickText(
              lang,
              'Cari panduan Video, LIVE, Star, Market, atau Akun...',
              'Search guides for Video, LIVE, Star, Market, or Account...'
            )}
            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
          />
        </div>

        {/* Interactive Troubleshooting & Shortcuts */}
        <section className="rounded-2xl crystal-glass p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-cyan-300" />
              <h2 className="font-display text-sm font-bold text-white">
                {pickText(lang, 'Diagnostik Cepat & Pintasan', 'Quick Diagnostics & Shortcuts')}
              </h2>
            </div>
          </div>

          {diagResult && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-3 text-xs text-emerald-100 leading-relaxed">
              {diagResult}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleRunDiagnostics}
              disabled={diagBusy}
              className="min-h-[44px] px-3 rounded-xl bg-cyan-500/20 border border-cyan-400/35 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 flex items-center justify-center gap-1.5"
            >
              <Cpu className="w-4 h-4 shrink-0" />
              <span>
                {diagBusy
                  ? pickText(lang, 'Memeriksa...', 'Checking...')
                  : pickText(lang, 'Uji Sistem Perangkat', 'Run System Check')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-report' })}
              className="min-h-[44px] px-3 rounded-xl bg-white/[0.07] border border-white/15 text-xs font-semibold text-white hover:bg-white/[0.11] flex items-center justify-center gap-1.5"
            >
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{pickText(lang, 'Laporkan Masalah', 'Report a Problem')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-guidelines' })}
              className="min-h-[44px] px-3 rounded-xl bg-white/[0.07] border border-white/15 text-xs font-semibold text-white hover:bg-white/[0.11] flex items-center justify-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-violet-300 shrink-0" />
              <span>{pickText(lang, 'Panduan Komunitas', 'Guidelines')}</span>
            </button>
          </div>
        </section>

        {/* Expandable Help Guides */}
        <section className="space-y-2.5">
          <h2 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
            {pickText(lang, 'Topik & Panduan Penggunaan', 'Help Topics & How-To Guides')}
          </h2>
          {filteredGuides.map((guide) => {
            const isOpen = openGuideId === guide.id;
            return (
              <article
                key={guide.id}
                className="rounded-2xl crystal-glass border border-white/10 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenGuideId(isOpen ? null : guide.id)}
                  className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <HelpCircle className="w-4 h-4 text-violet-300 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {guide.title[lang]}
                      </p>
                      <p className="text-xs text-slate-400 truncate">{guide.summary[lang]}</p>
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-violet-300 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/[0.07] space-y-2">
                    <ol className="space-y-2 list-decimal pl-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {guide.steps[lang].map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        {/* Contact Support Form */}
        <section className="rounded-2xl crystal-glass p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <LifeBuoy className="w-4 h-4 text-pink-300" />
            <h2 className="font-display text-sm font-bold text-white">
              {pickText(lang, 'Hubungi Dukungan Jivlo', 'Contact Jivlo Support')}
            </h2>
          </div>
          <p className="text-xs text-slate-300">
            {pickText(
              lang,
              `Kirim tiket bantuan resmi atau hubungi langsung melalui ${APP_VERSION_INFO.supportEmail}.`,
              `Submit an official support ticket or reach us at ${APP_VERSION_INFO.supportEmail}.`
            )}
          </p>

          <form onSubmit={handleTicketSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">
                  {pickText(lang, 'Kategori', 'Category')}
                </label>
                <select
                  value={ticketCategory}
                  onChange={(e) => setTicketCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#13172C] border border-white/15 text-sm text-white"
                >
                  <option value="Akun & Keamanan">
                    {pickText(lang, 'Akun & Keamanan', 'Account & Security')}
                  </option>
                  <option value="Video & LIVE">
                    {pickText(lang, 'Video & LIVE', 'Video & LIVE')}
                  </option>
                  <option value="Star & Hadiah Virtual">
                    {pickText(lang, 'Star & Hadiah Virtual', 'Star & Virtual Gifts')}
                  </option>
                  <option value="Jivlo Market">Jivlo Market</option>
                  <option value="Customer & Rider Mobility">Customer &amp; Rider Mobility</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">
                  {pickText(lang, 'Subjek Bantuan', 'Subject')}
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={pickText(
                    lang,
                    'Contoh: Verifikasi nomor WhatsApp',
                    'e.g., WhatsApp verification issue'
                  )}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                {pickText(lang, 'Detail Pertanyaan / Kendala', 'Issue Details')}
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={pickText(
                  lang,
                  'Jelaskan kendala atau bantuan yang Anda butuhkan...',
                  'Describe what you need help with...'
                )}
                className="w-full p-3.5 rounded-xl bg-white/[0.06] border border-white/15 text-sm text-white resize-none"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl aurora-cta text-sm font-semibold text-white flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{pickText(lang, 'Kirim Tiket Dukungan', 'Submit Support Ticket')}</span>
            </button>
          </form>

          {supportTickets.length > 0 && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <p className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                <span>{pickText(lang, 'Riwayat Tiket Anda', 'Your Support Tickets')}</span>
              </p>
              {supportTickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl bg-white/[0.04] border border-white/10 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{t.subject}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {t.category} · {t.createdAt}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-[11px] font-semibold text-emerald-200 shrink-0">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex flex-wrap gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <Mail className="w-3.5 h-3.5" />
              {APP_VERSION_INFO.supportEmail}
            </span>
            <span>·</span>
            <span>{APP_VERSION_INFO.safetyEmail}</span>
          </div>
        </section>
      </div>
    </div>
  );
};
