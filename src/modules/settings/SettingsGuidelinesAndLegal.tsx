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
  const docLang: 'id' | 'en' = lang === 'id' ? 'id' : 'en';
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
        sec.title[docLang],
        sec.explanation[docLang],
        ...sec.allowedExamples[docLang],
        ...sec.prohibitedExamples[docLang],
        ...sec.enforcementActions[docLang],
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [docLang, searchQuery, selectedCat]);

  const categories = [
    { id: 'all' as const, label: pickText(lang, 'Semua (30)', 'All (30)') },
    { id: 'safety' as const, label: pickText(lang, 'Keselamatan', 'Safety') },
    { id: 'integrity' as const, label: pickText(lang, 'Integritas', 'Integrity') },
    { id: 'content' as const, label: pickText(lang, 'Konten & Media', 'Content') },
    { id: 'commerce' as const, label: pickText(lang, 'Integritas & Star', 'Integrity & Star', 'النزاهة والنجوم') },
    { id: 'governance' as const, label: pickText(lang, 'Moderasi & Banding', 'Governance') },
  ];

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Panduan Komunitas JIVLAY', 'JIVLAY Community Guidelines')}
        subtitle={pickText(
          lang,
          '30 Standar Resmi Keamanan & Etika Platform',
          '30 Official Platform Safety & Conduct Standards'
        )}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        {/* Intro Section */}
        <section className="px-4 py-4 border-b border-white/[0.12] space-y-3">
          <div className="flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-display text-sm sm:text-base font-bold text-white leading-snug">
                {pickText(
                  lang,
                  'Standar Global Keamanan Komunitas JIVLAY',
                  'JIVLAY Global Community Safety Standards'
                )}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {pickText(
                  lang,
                  'Setiap pasal dilengkapi penjelasan, contoh yang diperbolehkan, contoh yang dilarang, dan tindakan penegakan resmi yang terhubung langsung dengan Sistem Moderasi 3 Lapis.',
                  'Each section includes clear explanations, allowed examples, prohibited conduct, and enforcement actions directly integrated with JIVLAY’s 3-Layer Moderation System.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate({ screen: 'settings-report' })}
            className="w-full min-h-[42px] px-3.5 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{pickText(lang, 'Laporkan Pelanggaran', 'Report a Violation')}</span>
          </button>
        </section>

        {/* Search & Underline Filter Tabs */}
        <section className="border-b border-white/[0.12]">
          <div className="px-4 py-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={pickText(
                  lang,
                  'Cari pasal, topik keselamatan, penipuan, hak cipta...',
                  'Search sections, safety topics, fraud, copyright...'
                )}
                className="w-full min-h-[42px] pl-9 pr-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <div className="flex overflow-x-auto no-scrollbar border-t border-white/[0.08]">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                className={`min-h-[42px] px-4 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  selectedCat === cat.id
                    ? 'border-violet-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </section>

        {/* 30 Sections Accordion */}
        <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
          {filteredSections.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-300">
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
                <article key={sec.number}>
                  <button
                    type="button"
                    onClick={() => setExpandedNumber(isOpen ? null : sec.number)}
                    className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-semibold text-white leading-snug">
                        {sec.title[docLang]}
                      </h3>
                      {!isOpen && (
                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                          {sec.explanation[docLang]}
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
                    <div className="px-4 pb-4 pt-2 border-t border-white/[0.08] space-y-3.5 text-xs leading-relaxed">
                      <div className="space-y-1">
                        <p className="font-semibold text-violet-300 uppercase tracking-wide text-[11px]">
                          {pickText(lang, 'Penjelasan Resmi', 'Official Explanation')}
                        </p>
                        <p className="text-slate-200">{sec.explanation[docLang]}</p>
                      </div>

                      <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
                        <div className="py-3 space-y-1.5">
                          <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {pickText(lang, 'Contoh yang Diperbolehkan', 'Allowed Examples')}
                            </span>
                          </p>
                          <ul className="space-y-1 text-slate-200 list-disc ps-4">
                            {sec.allowedExamples[docLang].map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="py-3 space-y-1.5">
                          <p className="font-semibold text-rose-300 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {pickText(lang, 'Contoh yang Dilarang', 'Prohibited Examples')}
                            </span>
                          </p>
                          <ul className="space-y-1 text-slate-200 list-disc ps-4">
                            {sec.prohibitedExamples[docLang].map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="pt-3 space-y-1.5">
                          <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                            <Scale className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {pickText(lang, 'Tindakan Penegakan', 'Enforcement Actions')}
                            </span>
                          </p>
                          <ul className="space-y-1 text-slate-200 list-disc ps-4">
                            {sec.enforcementActions[docLang].map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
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

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        <div className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
          {docIds.map((docId) => {
            const doc = LEGAL_POLICY_DOCUMENTS[docId];
            return (
              <button
                key={docId}
                type="button"
                onClick={() => navigate({ screen: docId })}
                className="w-full min-h-[58px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <FileText className="w-4 h-4 text-blue-300 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white leading-snug">
                      {pickPolicyText(doc.title, lang)}
                    </p>
                    <p className="text-xs text-slate-400 leading-snug mt-0.5">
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
  const docLang: 'id' | 'en' = lang === 'id' ? 'id' : 'en';
  const doc = LEGAL_POLICY_DOCUMENTS[screen];

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickPolicyText(doc.title, lang)}
        subtitle={`${doc.version} · ${pickText(lang, 'Berlaku', 'Effective')} ${doc.effectiveDate}`}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        <section className="px-4 py-4 space-y-2 border-b border-white/[0.12]">
          <p className="text-xs font-semibold text-blue-300 uppercase tracking-wider">
            {pickPolicyText(doc.subtitle, lang)}
          </p>
          <p className="text-sm text-slate-200 leading-relaxed">
            {pickPolicyText(doc.summary, lang)}
          </p>
        </section>

        <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
          {doc.sections[docLang].map((sec, idx) => (
            <article key={idx} className="px-4 py-4 space-y-1.5">
              <h3 className="font-display text-sm font-bold text-white leading-snug">
                {sec.heading}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{sec.body}</p>
            </article>
          ))}
        </section>

        {screen === 'settings-developer-info' && (
          <section className="border-b border-white/[0.12]">
            <h3 className="px-4 pt-4 pb-2 font-display text-xs font-bold uppercase tracking-wider text-slate-400">
              {pickText(lang, 'Informasi Rilis Aplikasi', 'Application Build Details')}
            </h3>
            <div className="grid grid-cols-2 divide-x divide-white/[0.12] border-t border-white/[0.10] text-xs">
              <div className="px-4 py-3.5">
                <p className="text-slate-400">{pickText(lang, 'Versi Aplikasi', 'App Version')}</p>
                <p className="font-mono-num text-sm font-bold text-white mt-0.5">
                  v{APP_VERSION_INFO.version} ({APP_VERSION_INFO.buildNumber})
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="text-slate-400">{pickText(lang, 'Pengembang Resmi', 'Developer')}</p>
                <p className="text-sm font-semibold text-white mt-0.5">
                  {APP_VERSION_INFO.developerName}
                </p>
              </div>
            </div>
          </section>
        )}

        <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => navigate({ screen: 'settings-guidelines' })}
            className="min-h-[44px] px-4 rounded-md border border-white/[0.18] hover:bg-white/[0.04] text-xs font-semibold text-white"
          >
            {pickText(lang, 'Baca 30 Pasal Panduan Komunitas', 'Read 30 Community Guidelines')}
          </button>
          <button
            type="button"
            onClick={() => navigate({ screen: 'settings-help' })}
            className="min-h-[44px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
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
  const docLang: 'id' | 'en' = lang === 'id' ? 'id' : 'en';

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
      const hay = [g.title[docLang], g.summary[docLang], ...g.steps[docLang]].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [docLang, searchQuery]);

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
        title={pickText(lang, 'Pusat Bantuan JIVLAY', 'JIVLAY Help Center')}
        subtitle={pickText(
          lang,
          'Panduan Lengkap, Diagnostik & Hubungi Dukungan',
          'Full Guides, Diagnostics & Contact Support'
        )}
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        {/* Search */}
        <div className="px-4 py-3 border-b border-white/[0.12]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickText(
                lang,
                'Cari panduan Video, LIVE, Star, atau Akun...',
                'Search guides for Video, LIVE, Star, or Account...',
                'ابحث في أدلة الفيديو والبث المباشر والنجوم والحساب...'
              )}
              className="w-full min-h-[42px] pl-9 pr-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
            />
          </div>
        </div>

        {/* Interactive Troubleshooting & Shortcuts */}
        <section className="px-4 py-4 space-y-3 border-b border-white/[0.12]">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-cyan-300" />
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
              {pickText(lang, 'Diagnostik Cepat & Pintasan', 'Quick Diagnostics & Shortcuts')}
            </h2>
          </div>

          {diagResult && (
            <div className="border-l-2 border-emerald-400 pl-3 py-1 text-xs text-emerald-200 leading-relaxed">
              {diagResult}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleRunDiagnostics}
              disabled={diagBusy}
              className="min-h-[42px] px-3 rounded-md border border-cyan-400/40 text-xs font-semibold text-cyan-200 hover:bg-white/[0.04] flex items-center justify-center gap-1.5"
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
              className="min-h-[42px] px-3 rounded-md border border-white/[0.16] text-xs font-semibold text-white hover:bg-white/[0.04] flex items-center justify-center gap-1.5"
            >
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{pickText(lang, 'Laporkan Masalah', 'Report a Problem')}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-guidelines' })}
              className="min-h-[42px] px-3 rounded-md border border-white/[0.16] text-xs font-semibold text-white hover:bg-white/[0.04] flex items-center justify-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-violet-300 shrink-0" />
              <span>{pickText(lang, 'Panduan Komunitas', 'Guidelines')}</span>
            </button>
          </div>
        </section>

        {/* Expandable Help Guides */}
        <section className="border-b border-white/[0.12]">
          <h2 className="px-4 pt-4 pb-2 font-display text-xs font-bold uppercase tracking-wider text-slate-400">
            {pickText(lang, 'Topik & Panduan Penggunaan', 'Help Topics & How-To Guides')}
          </h2>
          <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
            {filteredGuides.map((guide) => {
              const isOpen = openGuideId === guide.id;
              return (
                <article key={guide.id}>
                  <button
                    type="button"
                    onClick={() => setOpenGuideId(isOpen ? null : guide.id)}
                    className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03]"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <HelpCircle className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white leading-snug">
                          {guide.title[docLang]}
                        </p>
                        <p className="text-xs text-slate-400 leading-snug mt-0.5">
                          {guide.summary[docLang]}
                        </p>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-violet-300 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-white/[0.08] space-y-2">
                      <ol className="space-y-2 list-decimal ps-4 text-xs sm:text-sm text-slate-200 leading-relaxed">
                        {guide.steps[docLang].map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        {/* Contact Support Form */}
        <section className="px-4 py-4 space-y-3.5">
          <div className="flex items-center gap-2">
            <LifeBuoy className="w-4 h-4 text-pink-300" />
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
              {pickText(lang, 'Hubungi Dukungan JIVLAY', 'Contact JIVLAY Support')}
            </h2>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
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
                  className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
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
                  <option value="Customer & Partner Mobility">
                    {pickText(lang, 'Customer & Partner Mobility', 'Customer & Partner Mobility', 'العميل والشريك')}
                  </option>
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
                  className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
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
                className="w-full p-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white resize-none"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{pickText(lang, 'Kirim Tiket Dukungan', 'Submit Support Ticket')}</span>
            </button>
          </form>

          {supportTickets.length > 0 && (
            <div className="pt-3 border-t border-white/[0.12] space-y-1">
              <p className="text-xs font-bold text-slate-300 flex items-center gap-1.5 pb-1">
                <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                <span>{pickText(lang, 'Riwayat Tiket Anda', 'Your Support Tickets')}</span>
              </p>
              <div className="divide-y divide-white/[0.10] border-t border-white/[0.08]">
                {supportTickets.map((t) => (
                  <div
                    key={t.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white leading-snug">{t.subject}</p>
                      <p className="text-[11px] text-slate-400 leading-snug">
                        {t.category} · {t.createdAt}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-300 shrink-0">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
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
