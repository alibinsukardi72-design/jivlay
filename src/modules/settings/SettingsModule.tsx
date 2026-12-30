import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  Database,
  Download,
  EyeOff,
  FileText,
  Globe,
  HardDrive,
  Heart,
  HelpCircle,
  History,
  Image as ImageIcon,
  Info,
  KeyRound,
  Laptop,
  Lock,
  LogOut,
  Moon,
  Navigation,
  PlaySquare,
  Power,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  SunMoon,
  Trash2,
  Truck,
  UserCheck,
  UserCog,
  UserMinus,
  UserX,
  Vibrate,
  Volume2,
  Wifi,
} from 'lucide-react';
import {
  DemoNoticeBanner,
  JivlayLogo,
  ModalSheet,
  TopBar,
} from '../../components/shared/AppUI';
import { APP_VERSION_INFO } from '../../data/legalAndHelpData';
import {
  COUNTRY_OPTIONS,
  REGION_TIMEZONES,
  TOPIC_PREFERENCE_OPTIONS,
  formatAppDateTime,
  formatAudienceLabel,
  pickText,
} from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import {
  AccessRole,
  LOGISTICS_SERVICES,
  ProductionReadinessChecks,
  isProductionReadinessComplete,
} from '../../state/operationalMode';
import { getCurrentUserAdminRole } from '../../services/firebaseService';
import { AppLanguage, AppScreenId, PrivacyAudience } from '../../types/jivlay';
import {
  OrderIncomingSoundStyle,
  playJivlayVoiceAlert,
  previewIncomingOrderAlert,
  stopIncomingOrderAlertLoop,
} from '../../utils/jivlaySound';
import { ThemeMode, useThemeMode } from '../../utils/theme';
import { getBuiltinWallpaper, useWallpaperConfig } from '../../utils/wallpaper';
import { WallpaperPickerModal } from './WallpaperPickerModal';

export const SettingsScreen: React.FC = () => {
  const {
    goBack,
    navigate,
    openConfirmDialog,
    closeConfirmDialog,
    logoutUser,
    platformMode,
    settings,
    updateSettings,
    showToast,
    currentUser,
  } = useApp();
  const lang = settings.language;
  const [searchQuery, setSearchQuery] = useState('');
  const [langPickerOpen, setLangPickerOpen] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [wallpaperPickerOpen, setWallpaperPickerOpen] = useState(false);
  const { mode: themeMode, setMode: setThemeMode } = useThemeMode();
  const wallpaperConfig = useWallpaperConfig();

  const currentThemeLabel =
    themeMode === 'light'
      ? pickText(lang, 'Mode Terang', 'Light Mode', 'الوضع الفاتح')
      : themeMode === 'dark'
        ? pickText(lang, 'Mode Gelap', 'Dark Mode', 'الوضع الداكن')
        : pickText(lang, 'Ikuti HP', 'Follow Device', 'اتبع الجهاز');

  const currentWallpaperLabel = (() => {
    const target = wallpaperConfig.dashboard ?? wallpaperConfig.all;
    if (target.type === 'custom') {
      return pickText(lang, 'Foto Galeri', 'Gallery Photo', 'صورة من المعرض');
    }
    if (target.type === 'builtin') {
      const def = getBuiltinWallpaper(target.id);
      if (def) return def.label;
    }
    return pickText(lang, 'Aurora Bawaan', 'Default Aurora', 'أورورا افتراضية');
  })();

  const groups: {
    title: string;
    items: {
      screen: AppScreenId;
      label: string;
      subtitle?: string;
      icon: React.ComponentType<{ className?: string }>;
    }[];
  }[] = useMemo(
    () => [
      {
        title: pickText(lang, 'Akun, Privasi & Keamanan', 'Account, Privacy & Security'),
        items: [
          {
            screen: 'settings-account',
            label: pickText(lang, 'Pengaturan Akun', 'Account Settings'),
            subtitle: `${currentUser.name} · @${currentUser.username}`,
            icon: UserCog,
          },
          {
            screen: 'settings-privacy',
            label: pickText(lang, 'Privasi', 'Privacy'),
            subtitle: settings.privateAccount
              ? pickText(lang, 'Akun Privat · Kontrol penuh aktif', 'Private Account · Restricted')
              : pickText(lang, 'Akun Publik · Pemblokiran & Visibilitas', 'Public Account · Visibility Controls'),
            icon: Lock,
          },
          {
            screen: 'settings-security',
            label: pickText(lang, 'Keamanan', 'Security'),
            subtitle: settings.twoFactorUiEnabled
              ? pickText(lang, '2FA Aktif · Pemeriksaan Keamanan', '2FA Active · Security Checkup')
              : pickText(lang, '2FA Nonaktif · Kelola Sesi & Perangkat', '2FA Off · Manage Devices & Alerts'),
            icon: Shield,
          },
          {
            screen: 'settings-password',
            label: pickText(lang, 'Ubah Kata Sandi', 'Change Password'),
            subtitle: pickText(lang, 'Perbarui kredensial masuk Anda', 'Update account login credentials'),
            icon: KeyRound,
          },
        ],
      },
      {
        title: pickText(lang, 'Preferensi & Pengalaman', 'Preferences & Experience'),
        items: [
          {
            screen: 'settings-notifications',
            label: pickText(lang, 'Notifikasi', 'Notifications'),
            subtitle: pickText(lang, '11 kategori pemberitahuan terpisah', '11 granular notification toggles'),
            icon: Bell,
          },
          {
            screen: 'settings-language',
            label: pickText(lang, 'Bahasa dan Wilayah', 'Language & Region', 'اللغة والمنطقة'),
            subtitle: `${lang === 'en' ? 'Inggris' : lang === 'ar' ? 'Arab' : 'Indonesia'} · ${settings.country} · ${settings.dateFormat}`,
            icon: Globe,
          },
          {
            screen: 'settings-content',
            label: pickText(lang, 'Preferensi Konten & Video', 'Content & Video Preferences'),
            subtitle: pickText(
              lang,
              'Pemutaran, Minat, Kata Tersembunyi, Riwayat',
              'Playback, Topics, Hidden Keywords, History'
            ),
            icon: PlaySquare,
          },
          {
            screen: 'settings-storage',
            label: pickText(lang, 'Penyimpanan dan Penggunaan Data', 'Storage & Data Usage'),
            subtitle: settings.dataSaverEnabled
              ? pickText(lang, 'Penghemat Data Aktif · Bersihkan Cache', 'Data Saver On · Clear Cache')
              : pickText(lang, 'Cache, Kuota Seluler & Unduhan Data', 'Cache, Cellular Usage & Data Export'),
            icon: HardDrive,
          },
        ],
      },
      {
        title: pickText(lang, 'Bantuan, Komunitas & Hukum', 'Support, Community & Legal'),
        items: [
          {
            screen: 'settings-help',
            label: pickText(lang, 'Pusat Bantuan', 'Help Center', 'مركز المساعدة'),
            subtitle: pickText(lang, 'FAQ, Panduan Video/LIVE/Star, Bantuan', 'FAQ, Feature Guides, Diagnostics & Support', 'الأسئلة الشائعة والأدلة والدعم'),
            icon: HelpCircle,
          },
          {
            screen: 'settings-guidelines',
            label: pickText(lang, 'Panduan Komunitas JIVLAY', 'JIVLAY Community Guidelines'),
            subtitle: pickText(lang, '30 Pasal Standar Etika & Keamanan', '30 Sections · Safety, Integrity & Rules'),
            icon: BookOpen,
          },
          {
            screen: 'settings-report',
            label: pickText(lang, 'Laporkan Masalah atau Pelanggaran', 'Report a Problem or Violation'),
            subtitle: pickText(lang, 'Terhubung ke AI & Moderator Manusia', 'Connected to AI & Human Moderation'),
            icon: AlertCircle,
          },
          {
            screen: 'settings-legal',
            label: pickText(lang, 'Hukum dan Kebijakan', 'Legal & Policies'),
            subtitle: pickText(
              lang,
              'Ketentuan, Privasi, Cookie, Hak Cipta, LIVE, Star',
              'Terms, Privacy, Cookies, Copyright, LIVE, Star',
              'الشروط والخصوصية وملفات الارتباط وحقوق النشر والبث'
            ),
            icon: FileText,
          },
          {
            screen: 'settings-about',
            label: pickText(lang, 'Tentang JIVLAY', 'About JIVLAY'),
            subtitle: `JIVLAY v${APP_VERSION_INFO.version}`,
            icon: Info,
          },
        ],
      },
    ],
    [
      currentUser.name,
      currentUser.username,
      lang,
      settings.country,
      settings.dataSaverEnabled,
      settings.dateFormat,
      settings.privateAccount,
      settings.twoFactorUiEnabled,
    ]
  );

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((grp) => ({
        ...grp,
        items: grp.items.filter(
          (i) =>
            i.label.toLowerCase().includes(q) ||
            (i.subtitle ?? '').toLowerCase().includes(q) ||
            grp.title.toLowerCase().includes(q)
        ),
      }))
      .filter((grp) => grp.items.length > 0);
  }, [groups, searchQuery]);

  const handleLogoutConfirm = () => {
    openConfirmDialog({
      title: pickText(lang, 'Keluar Akun', 'Log Out'),
      message:
        platformMode === 'LIVE'
          ? pickText(
              lang,
              'Anda akan keluar dari sesi JIVLAY dan kembali ke halaman masuk. Lanjutkan?',
              'You will sign out of your JIVLAY session and return to login. Continue?'
            )
          : pickText(
              lang,
              'Anda akan kembali ke halaman masuk JIVLAY. Pengaturan yang sudah disimpan tetap dipertahankan. Lanjutkan?',
              'Return to the JIVLAY sign-in screen? Your saved preferences will remain preserved.'
            ),
      confirmLabel: pickText(lang, 'Keluar', 'Log Out'),
      onConfirm: () => {
        closeConfirmDialog();
        logoutUser();
      },
    });
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden">
      <header className="shrink-0 z-30 pt-[calc(var(--safe-top,0px)+6px)] pb-2 px-3 bg-transparent border-0">
        <div className="relative flex items-center justify-center min-h-[36px] w-full">
          <button
            type="button"
            onClick={goBack}
            aria-label={pickText(lang, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
            className="jivlay-settings-back absolute start-0 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/[0.10] active:scale-95 transition-colors shrink-0"
          >
            <ArrowLeft className={`w-5 h-5 shrink-0 ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>

          <div className="jivlay-pill jivlay-settings-title-pill inline-flex items-center justify-center px-5 w-fit max-w-[calc(100%-84px)]">
            <span className="jivlay-settings-title-text">
              {pickText(lang, 'Pengaturan', 'Settings', 'الإعدادات')}
            </span>
          </div>
        </div>
      </header>

      <div className="scroll-area flex-1 min-h-0 w-full pt-2 pb-[calc(var(--safe-bottom,0px)+54px)] lg:pb-10 bg-[#080a1c]">
        <div className="px-4 py-3 border-b border-white/[0.12]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={pickText(
                lang,
                'Cari pengaturan (privasi, kata sandi, 2FA, bahasa, panduan...)',
                'Search settings (privacy, password, 2FA, language, guidelines...)',
                'ابحث في الإعدادات (الخصوصية، كلمة المرور، اللغة...)'
              )}
              className="w-full min-h-[42px] ps-9 pe-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
            />
          </div>
        </div>

        {/* Single Menu Row for Language Picker */}
        <section className="border-b border-white/[0.12] divide-y divide-white/[0.10]">
          <button
            type="button"
            onClick={() => setLangPickerOpen(true)}
            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Globe className="w-4 h-4 text-violet-300 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white leading-snug">
                  {pickText(lang, 'Bahasa Aplikasi', 'App Language', 'لغة التطبيق')}
                </p>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  {lang === 'en' ? 'Inggris' : lang === 'ar' ? 'Arab' : 'Indonesia'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setThemePickerOpen(true)}
            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <SunMoon className="w-4 h-4 text-violet-300 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white leading-snug">
                  {pickText(lang, 'Tampilan', 'Appearance', 'المظهر')}
                </p>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  {currentThemeLabel}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setWallpaperPickerOpen(true)}
            className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <ImageIcon className="w-4 h-4 text-violet-300 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white leading-snug">
                  {pickText(lang, 'Wallpaper', 'Wallpaper', 'الخلفية')}
                </p>
                <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                  {currentWallpaperLabel}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
          </button>
        </section>

        {filteredGroups.map((grp) => (
          <section key={grp.title} className="border-b border-white/[0.12]">
            <h2 className="px-4 pt-4 pb-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {grp.title}
            </h2>
            <div className="divide-y divide-white/[0.10] border-t border-white/[0.08]">
              {grp.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={`${grp.title}-${item.screen}-${item.label}`}
                    type="button"
                    onClick={() => navigate({ screen: item.screen })}
                    className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <Icon className="w-4 h-4 text-violet-300 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white leading-snug">{item.label}</p>
                        {item.subtitle && (
                          <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        <div className="border-b border-white/[0.12]">
          <button
            type="button"
            onClick={handleLogoutConfirm}
            className="w-full min-h-[54px] px-4 py-3 text-sm font-semibold text-rose-300 flex items-center gap-3 hover:bg-white/[0.03] text-left"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{pickText(lang, 'Keluar Akun', 'Log Out')}</span>
          </button>
        </div>
      </div>

      <ModalSheet
        open={langPickerOpen}
        title="Pilih Bahasa"
        onClose={() => setLangPickerOpen(false)}
      >
        <div className="space-y-2">
          {(
            [
              { id: 'id' as const, label: 'Indonesia', sub: 'Bahasa Indonesia (ID)', toast: 'Bahasa aplikasi diubah ke Indonesia' },
              { id: 'en' as const, label: 'Inggris', sub: 'Bahasa Inggris (EN)', toast: 'Bahasa aplikasi diubah ke Inggris' },
              { id: 'ar' as const, label: 'Arab', sub: 'Bahasa Arab (AR)', toast: 'Bahasa aplikasi diubah ke Arab' },
            ]
          ).map((item) => {
            const active = settings.language === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  updateSettings({ language: item.id, autoDetectLanguage: false });
                  showToast(item.toast);
                  setLangPickerOpen(false);
                }}
                className={`w-full min-h-[56px] px-5 py-3 rounded-full flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.98] ${
                  active
                    ? 'jivlay-apply-pill jivlay-keep-light-text'
                    : 'jivlay-pill'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-bold leading-snug ${active ? 'text-white' : 'text-white'}`}>
                    {item.label}
                  </p>
                  <p className={`text-[11px] leading-snug mt-0.5 ${active ? 'text-white/90' : 'text-slate-300'}`}>
                    {item.sub}
                  </p>
                </div>
                {active && <CheckCircle2 className="w-5 h-5 text-white shrink-0" />}
              </button>
            );
          })}
        </div>
      </ModalSheet>

      <ModalSheet
        open={themePickerOpen}
        title={pickText(lang, 'Pilih Tampilan', 'Choose Appearance', 'اختر المظهر')}
        onClose={() => setThemePickerOpen(false)}
      >
        <div className="space-y-2">
          {(
            [
              {
                id: 'light' as ThemeMode,
                label: pickText(lang, 'Mode Terang', 'Light Mode', 'الوضع الفاتح'),
                sub: pickText(
                  lang,
                  'Aurora putih mutiara dengan sentuhan pink lembut',
                  'Pearl-white aurora with soft pink tint',
                  'أورورا بيضاء لؤلؤية بلمسة وردية ناعمة'
                ),
                toast: pickText(lang, 'Tampilan diubah ke Mode Terang', 'Switched to Light Mode'),
                icon: Sun,
              },
              {
                id: 'dark' as ThemeMode,
                label: pickText(lang, 'Mode Gelap', 'Dark Mode', 'الوضع الداكن'),
                sub: pickText(
                  lang,
                  'Aurora ungu tua ke biru tua yang tenang',
                  'Deep purple to blue aurora wash',
                  'أورورا بنفسجية داكنة وزرقاء هادئة'
                ),
                toast: pickText(lang, 'Tampilan diubah ke Mode Gelap', 'Switched to Dark Mode'),
                icon: Moon,
              },
              {
                id: 'system' as ThemeMode,
                label: pickText(lang, 'Ikuti HP', 'Follow Device', 'اتبع الجهاز'),
                sub: pickText(
                  lang,
                  'Otomatis menyesuaikan mode terang atau gelap HP',
                  'Automatically follows your device appearance',
                  'يتبع وضع جهازك تلقائيًا'
                ),
                toast: pickText(lang, 'Tampilan mengikuti mode HP', 'Appearance set to follow device'),
                icon: Smartphone,
              },
            ]
          ).map((item) => {
            const active = themeMode === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setThemeMode(item.id);
                  showToast(item.toast);
                  setThemePickerOpen(false);
                }}
                className={`w-full min-h-[60px] px-5 py-3 rounded-full flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.98] ${
                  active
                    ? 'jivlay-apply-pill jivlay-keep-light-text'
                    : 'jivlay-pill'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-white' : 'text-violet-300'}`} />
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-bold leading-snug ${active ? 'text-white' : 'text-white'}`}>
                      {item.label}
                    </p>
                    <p className={`text-[11px] leading-snug mt-0.5 ${active ? 'text-white/90' : 'text-slate-300'}`}>
                      {item.sub}
                    </p>
                  </div>
                </div>
                {active && <CheckCircle2 className="w-5 h-5 text-white shrink-0" />}
              </button>
            );
          })}
        </div>
      </ModalSheet>

      <WallpaperPickerModal
        open={wallpaperPickerOpen}
        onClose={() => setWallpaperPickerOpen(false)}
      />
    </div>
  );
};

export const SettingsOperationalModeScreen: React.FC = () => {
  const {
    platformMode,
    userRole,
    canAccessSimulation,
    readinessChecks,
    latestDeviceGps,
    setUserRole,
    updateReadinessCheck,
    probeDeviceGps,
    activateLiveMode,
    enableSimulationMode,
    liveRideHistory,
    demoRideHistory,
    liveFoodCourierHistory,
    demoFoodCourierHistory,
    navigate,
    goBack,
    openConfirmDialog,
    closeConfirmDialog,
  } = useApp();

  const [gpsPending, setGpsPending] = useState(false);

  if (!canAccessSimulation) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title="Akses Terbatas" subtitle="Halaman tidak tersedia" />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+53px)] flex items-center justify-center px-6 bg-[#080a1c]">
          <div className="max-w-sm text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-rose-300 mx-auto" />
            <h2 className="font-display text-base font-bold text-white">
              Halaman Tidak Tersedia
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pengaturan ini tidak tersedia untuk akun Anda.
            </p>
            <button
              type="button"
              onClick={goBack}
              className="w-full min-h-[42px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
            >
              Kembali ke Pengaturan
            </button>
          </div>
        </div>
      </div>
    );
  }

  const readinessDone = isProductionReadinessComplete(readinessChecks);
  const isLive = platformMode === 'LIVE';

  const handleProbeGps = async () => {
    setGpsPending(true);
    await probeDeviceGps();
    setGpsPending(false);
  };

  const handleActivateLive = () => {
    if (!readinessDone) {
      activateLiveMode();
      return;
    }
    openConfirmDialog({
      title: 'Aktifkan LIVE / Production Mode?',
      message:
        'Layanan Food, Courier Motor, Pickup, Box, Truck, dan perjalanan akan beralih ke mode LIVE menggunakan GPS perangkat nyata. Akses simulasi & tombol DEMO akan disembunyikan dari pelanggan biasa.',
      confirmLabel: 'Aktifkan LIVE Mode',
      onConfirm: () => {
        closeConfirmDialog();
        activateLiveMode();
      },
    });
  };

  const handleReenableDemo = () => {
    openConfirmDialog({
      title: 'Aktifkan Kembali Mode Simulasi (DEMO)?',
      message:
        'Mode akan kembali ke DEMO / Simulation untuk pengujian atau pengembangan. Pesanan simulasi tidak memotong saldo dan tetap terisolasi dari antrean LIVE.',
      confirmLabel: 'Aktifkan Mode DEMO',
      onConfirm: () => {
        closeConfirmDialog();
        enableSimulationMode();
      },
    });
  };

  const roleOptions: { id: AccessRole; label: string; desc: string }[] = [
    { id: 'admin', label: 'Administrator', desc: 'Akses penuh kontrol LIVE/DEMO & simulator' },
    { id: 'tester', label: 'Penguji (QA)', desc: 'Akses simulator & skenario uji terisolasi' },
    { id: 'customer', label: 'Pelanggan Biasa', desc: 'Simulator & tombol DEMO disembunyikan' },
  ];

  const readinessItems: {
    key: keyof ProductionReadinessChecks;
    title: string;
    desc: string;
  }[] = [
    {
      key: 'gpsVerified',
      title: '1. GPS Perangkat Nyata Terverifikasi',
      desc: 'Pastikan koordinat perangkat pengemudi/pengguna dapat terbaca dan tidak memakai lokasi virtual di mode LIVE.',
    },
    {
      key: 'bookingFlowVerified',
      title: '2. Alur Pemesanan 5 Layanan Teruji',
      desc: 'JIVLAY Food, Courier Motor, Pickup, Box, dan Truck lolos alur pesan & penandaan mode.',
    },
    {
      key: 'securityVerified',
      title: '3. Keamanan & Isolasi Data',
      desc: 'Antrean DEMO terpisah dari LIVE, tidak mengirim demo ke operasional, dan tidak memotong saldo saat simulasi.',
    },
    {
      key: 'operationalTestVerified',
      title: '4. Uji Operasional Lapangan Selesai',
      desc: 'Validasi pengemudi/kurir siap menerima order nyata di lingkungan operasional.',
    },
  ];

  const liveTotalCount = liveRideHistory.length + liveFoodCourierHistory.length;
  const demoTotalCount = demoRideHistory.length + demoFoodCourierHistory.length;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Mode Operasional & Simulasi"
        subtitle="Kontrol Transisi DEMO ↔ LIVE Production"
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        {/* Current Operational Banner */}
        <section className="border-b border-white/[0.12]">
          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              Status Aktif: {isLive ? 'LIVE / PRODUCTION MODE' : 'DEMO / SIMULATION MODE'}
            </span>
            <span
              className={`text-[11px] font-bold shrink-0 ${
                isLive ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {isLive ? 'OPERASIONAL' : 'TERISOLASI'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.12] border-t border-white/[0.10] text-xs">
            <div className="px-4 py-3">
              <p className="text-slate-400 text-[11px]">Sumber Lokasi GPS</p>
              <p className="font-semibold text-white mt-0.5">
                {isLive ? 'GPS Perangkat Nyata' : 'Rute Simulasi Virtual'}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-slate-400 text-[11px]">Status Saldo &amp; Pembayaran</p>
              <p className="font-semibold text-white mt-0.5">
                {isLive ? 'Siap Operasional (LIVE_READY)' : 'Tanpa Potong Saldo (NO_CHARGE)'}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-slate-400 text-[11px]">Kirim ke Antrean Nyata</p>
              <p className="font-semibold text-white mt-0.5">
                {isLive ? 'Aktif (Operasional)' : 'Diblokir (Tidak Terkirim)'}
              </p>
            </div>
          </div>
        </section>

        {/* Role Access Control */}
        <section className="border-b border-white/[0.12]">
          <div className="px-4 pt-4 pb-2 space-y-1">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-300" />
              <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                Hak Akses Peran Pengujian
              </h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Pilih peran untuk menguji pembatasan akses. Jika memilih <strong>Pelanggan Biasa</strong>, seluruh akses simulator dan tombol DEMO akan dinonaktifkan dari antarmuka pelanggan.
            </p>
          </div>
          <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
            {roleOptions.map((r) => {
              const active = userRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setUserRole(r.id)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03]"
                >
                  <div>
                    <p className={`text-xs font-bold ${active ? 'text-violet-300' : 'text-white'}`}>
                      {r.label}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{r.desc}</p>
                  </div>
                  {active && <CheckCircle2 className="w-4 h-4 text-violet-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* Production Readiness Checklist & Real GPS Probe */}
        <section className="border-b border-white/[0.12]">
          <div className="px-4 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                Syarat Aktivasi LIVE Production
              </h2>
            </div>
            <span className="text-[11px] font-mono-num text-violet-300 font-semibold">
              {Object.values(readinessChecks).filter(Boolean).length}/4 Terverifikasi
            </span>
          </div>

          <div className="px-4 py-3 border-t border-white/[0.10] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 flex-1">
              <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5 text-emerald-300" />
                <span>Pengujian GPS Perangkat Nyata</span>
              </p>
              <p className="text-[11px] text-slate-300 font-mono-num">
                {latestDeviceGps
                  ? `${latestDeviceGps.lat}, ${latestDeviceGps.lng} (±${latestDeviceGps.accuracyMeters}m · ${latestDeviceGps.capturedAt})`
                  : 'Belum ada koordinat GPS perangkat yang diambil'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleProbeGps}
              disabled={gpsPending}
              className="min-h-[38px] px-3.5 rounded-md border border-emerald-400/50 text-xs font-semibold text-emerald-200 hover:bg-white/[0.04]"
            >
              {gpsPending ? 'Mengambil GPS...' : 'Ambil & Verifikasi GPS'}
            </button>
          </div>

          <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
            {readinessItems.map((item) => {
              const checked = readinessChecks[item.key];
              return (
                <div key={item.key} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-semibold text-white flex items-center gap-1.5 leading-snug">
                      {checked && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                      <span>{item.title}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => updateReadinessCheck(item.key, !checked)}
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      checked ? 'bg-emerald-500' : 'bg-white/15'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        checked ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Mode Transition Buttons */}
        <section className="px-4 py-4 space-y-2.5 border-b border-white/[0.12]">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400">
            Transisi Mode Layanan
          </h2>

          {!isLive ? (
            <button
              type="button"
              onClick={handleActivateLive}
              className={`w-full min-h-[44px] rounded-md text-sm font-bold flex items-center justify-center gap-2 ${
                readinessDone
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'border border-white/[0.18] text-slate-300'
              }`}
            >
              <Power className="w-4 h-4" />
              <span>
                {readinessDone
                  ? 'Aktifkan LIVE / Production Mode'
                  : 'Lengkapi 4 Verifikasi di Atas untuk Aktifkan LIVE'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReenableDemo}
              className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <Power className="w-4 h-4" />
              <span>Aktifkan Kembali Mode Simulasi (DEMO)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-pickup-sim' })}
            className="w-full min-h-[44px] rounded-md border border-white/[0.16] text-xs sm:text-sm font-semibold text-violet-200 hover:bg-white/[0.04] flex items-center justify-center gap-2"
          >
            <Navigation className="w-4 h-4 text-pink-300" />
            <span>Buka Simulator 3D Penjemputan (Lingkungan Admin)</span>
          </button>
          <a
            href="/admin/videos"
            className="w-full min-h-[44px] rounded-md border border-white/[0.16] text-xs sm:text-sm font-semibold text-pink-200 hover:bg-white/[0.04] flex items-center justify-center gap-2"
          >
            <ShieldAlert className="w-4 h-4 text-pink-300" />
            <span>Kelola Moderasi di Dashboard Admin (/admin)</span>
          </a>
        </section>

        {/* Partition & 5 Logistics Services Summary */}
        <section className="border-b border-white/[0.12]">
          <div className="px-4 pt-4 pb-2 flex items-center gap-2">
            <Database className="w-4 h-4 text-pink-300" />
            <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
              Isolasi Transaksi &amp; Kesiapan 5 Layanan Logistik
            </h2>
          </div>

          <div className="grid grid-cols-2 divide-x divide-white/[0.12] border-y border-white/[0.10] text-xs">
            <div className="px-4 py-3.5">
              <p className="text-slate-400">Partisi Operasional LIVE</p>
              <p className="font-mono-num text-xl font-bold text-emerald-300 mt-0.5">
                {liveTotalCount}
              </p>
              <p className="text-[11px] text-slate-400">transaksi</p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-slate-400">Partisi Simulasi DEMO</p>
              <p className="font-mono-num text-xl font-bold text-violet-300 mt-0.5">
                {demoTotalCount}
              </p>
              <p className="text-[11px] text-slate-400">transaksi</p>
            </div>
          </div>

          <div className="divide-y divide-white/[0.10]">
            {Object.values(LOGISTICS_SERVICES).map((srv) => (
              <div
                key={srv.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Truck className="w-4 h-4 text-blue-300 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white leading-snug">{srv.brandTitle}</p>
                    <p className="text-[11px] text-slate-400 leading-snug">{srv.capacityLabel}</p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-slate-300 shrink-0">
                  {isLive ? 'LIVE + Admin Sim' : 'DEMO + LIVE Ready'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

const ToggleRow: React.FC<{
  label: string;
  description: string;
  value: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, description, value, onChange }) => (
  <div className="px-4 py-3.5 flex items-center justify-between gap-4">
    <div className="min-w-0 flex-1">
      <p className="text-sm font-medium text-white leading-snug">{label}</p>
      <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
        value ? 'bg-violet-600' : 'bg-white/15'
      }`}
    >
      <div
        className={`w-5 h-5 rounded-full bg-white transition-transform ${
          value ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

const AudienceSelectorRow: React.FC<{
  lang: AppLanguage;
  label: string;
  description: string;
  value: PrivacyAudience;
  onChange: (next: PrivacyAudience) => void;
}> = ({ lang, label, description, value, onChange }) => {
  const [open, setOpen] = useState(false);
  const options: PrivacyAudience[] = ['everyone', 'followers', 'friends', 'none'];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03]"
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-white leading-snug">{label}</p>
          <p className="text-xs text-slate-400 mt-0.5 leading-snug">{description}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs font-semibold text-violet-300">
            {formatAudienceLabel(lang, value)}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </div>
      </button>
      <ModalSheet open={open} title={label} onClose={() => setOpen(false)}>
        <div className="divide-y divide-white/[0.10] -mx-4 border-y border-white/[0.12]">
          {options.map((opt) => {
            const active = value === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04]"
              >
                <span className={`text-sm font-medium ${active ? 'text-violet-300' : 'text-white'}`}>
                  {formatAudienceLabel(lang, opt)}
                </span>
                {active && <CheckCircle2 className="w-4 h-4 text-violet-300 shrink-0" />}
              </button>
            );
          })}
        </div>
      </ModalSheet>
    </>
  );
};

export const SettingsSubScreen: React.FC<{ screen: AppScreenId }> = ({ screen }) => {
  const {
    currentUser,
    users,
    allPosts,
    allVideos,
    videoHistoryIds,
    settings,
    updateSettings,
    goBack,
    setDirtyGuard,
    showToast,
    navigate,
    platformMode,
    userRole,
    setUserRole,
    canAccessSimulation,
    openConfirmDialog,
    closeConfirmDialog,
    deviceSessions,
    loginHistory,
    verificationRequest,
    updateAccountPersonalInfo,
    changeAccountPassword,
    submitAccountVerification,
    downloadPersonalDataJson,
    deactivateAccount,
    deleteAccountPermanently,
    revokeDeviceSession,
    logoutOtherDevices,
    setupTwoFactorAuth,
    blockUser,
    unblockUser,
    restrictUser,
    unrestrictUser,
    toggleHiddenVideoUser,
    addHiddenKeyword,
    removeHiddenKeyword,
    restoreNotInterested,
    clearWatchHistory,
    toggleSaveVideo,
    unlikePost,
    unlikeVideo,
    clearAppCache,
    getStorageUsageBreakdown,
  } = useApp();

  const lang = settings.language;

  // Account info edit state
  const [acctName, setAcctName] = useState(currentUser.name);
  const [acctUsername, setAcctUsername] = useState(currentUser.username);
  const [acctEmail, setAcctEmail] = useState(currentUser.email ?? '');
  const [acctPhone, setAcctPhone] = useState(currentUser.phone ?? '');
  const [acctDob, setAcctDob] = useState(currentUser.dateOfBirth ?? '1997-08-14');

  // Verification modal state
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyFullName, setVerifyFullName] = useState(currentUser.name);
  const [verifyCat, setVerifyCat] = useState('Kreator & Figur Publik');
  const [verifyDocHint, setVerifyDocHint] = useState('');

  // Permanent deletion modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // Password form state
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passPending, setPassPending] = useState(false);

  // Security 2FA & Checkup state
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [checkupOpen, setCheckupOpen] = useState(false);
  const [recoveryEmailInput, setRecoveryEmailInput] = useState(settings.recoveryEmail);
  const [recoveryPhoneInput, setRecoveryPhoneInput] = useState(settings.recoveryPhone);

  // Content preferences state
  const [keywordInput, setKeywordInput] = useState('');
  const [contentLibraryTab, setContentLibraryTab] = useState<
    'history' | 'saved' | 'liked' | 'not_interested'
  >('history');

  // Live clock for Language & Region preview
  const [nowClock, setNowClock] = useState(() => new Date());
  const [subLangPickerOpen, setSubLangPickerOpen] = useState(false);

  // Storage usage breakdown
  const [storageInfo, setStorageInfo] = useState({
    cacheKb: 520,
    settingsKb: 16,
    mediaKb: 440,
    totalKb: 976,
  });

  // Admin/Moderator role detection for extra notification toggles
  const [adminRole, setAdminRole] = useState<'super_admin' | 'moderator' | 'other' | null>(null);
  const [isTestingOrderAlert, setIsTestingOrderAlert] = useState(false);

  useEffect(() => {
    if (screen !== 'settings-notifications') {
      stopIncomingOrderAlertLoop();
      setIsTestingOrderAlert(false);
      return;
    }
    let mounted = true;
    void getCurrentUserAdminRole().then((role) => {
      if (mounted) setAdminRole(role);
    });
    return () => {
      mounted = false;
      stopIncomingOrderAlertLoop();
    };
  }, [screen, currentUser.id]);

  useEffect(() => {
    setAcctName(currentUser.name);
    setAcctUsername(currentUser.username);
    setAcctEmail(currentUser.email ?? '');
    setAcctPhone(currentUser.phone ?? '');
    setAcctDob(currentUser.dateOfBirth ?? '1997-08-14');
  }, [currentUser]);

  useEffect(() => {
    if (screen === 'settings-password') {
      setDirtyGuard(Boolean(oldPass || newPass || confirmPass));
    } else {
      setDirtyGuard(false);
    }
    return () => setDirtyGuard(false);
  }, [confirmPass, newPass, oldPass, screen, setDirtyGuard]);

  useEffect(() => {
    if (screen === 'settings-language') {
      const id = window.setInterval(() => setNowClock(new Date()), 15000);
      return () => window.clearInterval(id);
    }
  }, [screen]);

  useEffect(() => {
    if (screen === 'settings-storage' || screen === 'settings-downloads') {
      void getStorageUsageBreakdown().then(setStorageInfo);
    }
  }, [getStorageUsageBreakdown, screen]);

  const titleMap: Partial<Record<AppScreenId, string>> = {
    'settings-account': pickText(lang, 'Pengaturan Akun', 'Account Settings'),
    'settings-security': pickText(lang, 'Keamanan Akun', 'Account Security'),
    'settings-privacy': pickText(lang, 'Pengaturan Privasi', 'Privacy Settings'),
    'settings-password': pickText(lang, 'Ubah Kata Sandi', 'Change Password'),
    'settings-notifications': pickText(lang, 'Pengaturan Notifikasi', 'Notification Settings'),
    'settings-video': pickText(lang, 'Preferensi Konten & Video', 'Content & Video Preferences'),
    'settings-content': pickText(lang, 'Preferensi Konten & Video', 'Content & Video Preferences'),
    'settings-downloads': pickText(lang, 'Penyimpanan & Penggunaan Data', 'Storage & Data Usage'),
    'settings-storage': pickText(lang, 'Penyimpanan & Penggunaan Data', 'Storage & Data Usage'),
    'settings-language': pickText(lang, 'Bahasa dan Wilayah', 'Language & Region'),
    'settings-about': pickText(lang, 'Tentang JIVLAY', 'About JIVLAY'),
  };

  const peerUsers = useMemo(
    () => Object.values(users).filter((u) => u.id !== currentUser.id && u.id !== 'user-me'),
    [currentUser.id, users]
  );

  const securityScore = useMemo(() => {
    let score = 35;
    if (settings.twoFactorUiEnabled) score += 25;
    if (settings.newLoginAlerts) score += 15;
    if (settings.recoveryEmail.trim()) score += 15;
    if (settings.recoveryPhone.trim()) score += 10;
    return Math.min(100, score);
  }, [
    settings.newLoginAlerts,
    settings.recoveryEmail,
    settings.recoveryPhone,
    settings.twoFactorUiEnabled,
  ]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={titleMap[screen] ?? pickText(lang, 'Pengaturan', 'Settings')}
        subtitle={pickText(lang, 'JIVLAY · Pengaturan Akun', 'JIVLAY · Account Settings')}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+53px)] pb-[calc(var(--safe-bottom,0px)+49px)] lg:pb-10 bg-[#080a1c]">
        {/* 1. ACCOUNT SETTINGS */}
        {screen === 'settings-account' && (
          <div>
            <section className="px-4 py-4 space-y-3.5 border-b border-white/[0.12]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                  {pickText(lang, 'Informasi Pribadi & Kontak', 'Personal Information & Contact')}
                </h2>
                <span className="text-[11px] font-semibold text-violet-300">
                  {userRole.toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, 'Nama Tampilan', 'Display Name')}
                  </label>
                  <input
                    type="text"
                    value={acctName}
                    onChange={(e) => setAcctName(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">Username</label>
                  <input
                    type="text"
                    value={acctUsername}
                    onChange={(e) => setAcctUsername(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">Email</label>
                  <input
                    type="email"
                    value={acctEmail}
                    onChange={(e) => setAcctEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, 'Nomor Telepon / WhatsApp', 'Phone / WhatsApp Number')}
                  </label>
                  <input
                    type="tel"
                    value={acctPhone}
                    onChange={(e) => setAcctPhone(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, 'Tanggal Lahir', 'Date of Birth')}
                  </label>
                  <input
                    type="date"
                    value={acctDob}
                    onChange={(e) => setAcctDob(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  updateAccountPersonalInfo({
                    name: acctName.trim() || currentUser.name,
                    username: acctUsername.trim().replace(/^@/, '') || currentUser.username,
                    email: acctEmail.trim(),
                    phone: acctPhone.trim(),
                    dateOfBirth: acctDob,
                  })
                }
                className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold"
              >
                {pickText(lang, 'Simpan Informasi Pribadi', 'Save Personal Information')}
              </button>
            </section>

            {/* Account Shortcuts */}
            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <button
                type="button"
                onClick={() => navigate({ screen: 'settings-password' })}
                className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <KeyRound className="w-4 h-4 text-violet-300 shrink-0" />
                  <span className="text-sm font-medium text-white leading-snug">
                    {pickText(lang, 'Ubah Kata Sandi', 'Change Password')}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'settings-security' })}
                className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Shield className="w-4 h-4 text-blue-300 shrink-0" />
                  <span className="text-sm font-medium text-white leading-snug">
                    {pickText(
                      lang,
                      'Keamanan Akun, Perangkat & Riwayat Login',
                      'Account Security, Devices & Login History'
                    )}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => setVerifyOpen(true)}
                className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <BadgeCheck className="w-4 h-4 text-cyan-300 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white leading-snug">
                      {pickText(lang, 'Verifikasi Akun', 'Account Verification')}
                    </p>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {verificationRequest.status === 'pending'
                        ? pickText(lang, 'Status: Sedang Ditinjau', 'Status: Pending Review')
                        : verificationRequest.status === 'verified'
                          ? pickText(lang, 'Status: Terverifikasi', 'Status: Verified')
                          : pickText(lang, 'Ajukan lencana akun terverifikasi', 'Request verified account badge')}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
              <button
                type="button"
                onClick={downloadPersonalDataJson}
                className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.03] text-left"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Download className="w-4 h-4 text-emerald-300 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white leading-snug">
                      {pickText(lang, 'Unduh Data Pribadi (.JSON)', 'Download Personal Data (.JSON)')}
                    </p>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {pickText(
                        lang,
                        'Ekspor profil, pengaturan, postingan & riwayat',
                        'Export profile, preferences, posts & history'
                      )}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </section>

            {/* Devices & Login History Preview inside Account */}
            <section className="border-b border-white/[0.12]">
              <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-blue-300" />
                  <span>{pickText(lang, 'Kelola Perangkat & Riwayat Login', 'Devices & Login History')}</span>
                </h3>
                <button
                  type="button"
                  onClick={logoutOtherDevices}
                  className="text-xs font-semibold text-pink-300 hover:text-white shrink-0"
                >
                  {pickText(lang, 'Keluar Perangkat Lain', 'Log Out Others')}
                </button>
              </div>
              <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
                {deviceSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white leading-snug">
                        {sess.deviceName} {sess.isCurrent ? `(${pickText(lang, 'Perangkat Ini', 'This Device')})` : ''}
                      </p>
                      <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        {sess.platform} · {sess.location} · {sess.lastActive}
                      </p>
                    </div>
                    {!sess.isCurrent && (
                      <button
                        type="button"
                        onClick={() => revokeDeviceSession(sess.id)}
                        className="min-h-[34px] px-2.5 rounded-md border border-rose-400/40 text-[11px] font-semibold text-rose-200 shrink-0"
                      >
                        {pickText(lang, 'Keluar', 'Revoke')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t border-white/[0.10] space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-400">
                  {pickText(lang, 'Riwayat Login Terbaru', 'Recent Login History')}
                </p>
                {loginHistory.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 text-[11px] text-slate-300">
                    <span className="min-w-0 flex-1 leading-snug">
                      {item.deviceName} · {item.location} ({item.ipLabel})
                    </span>
                    <span className="text-emerald-300 shrink-0">{item.timestamp}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Deactivate / Permanent Delete */}
            <section className="px-4 py-4 space-y-3 border-b border-white/[0.12]">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-rose-300">
                {pickText(lang, 'Penonaktifan & Penghapusan Akun', 'Account Deactivation & Deletion')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    openConfirmDialog({
                      title: pickText(lang, 'Nonaktifkan Akun Sementara?', 'Temporarily Deactivate Account?'),
                      message: pickText(
                        lang,
                        'Profil Anda akan disembunyikan sementara hingga Anda masuk kembali. Lanjutkan?',
                        'Your profile will be temporarily hidden until you sign back in. Continue?'
                      ),
                      confirmLabel: pickText(lang, 'Nonaktifkan Akun', 'Deactivate Account'),
                      onConfirm: () => {
                        closeConfirmDialog();
                        deactivateAccount();
                      },
                    })
                  }
                  className="min-h-[42px] px-3 rounded-md border border-white/[0.18] hover:bg-white/[0.04] text-xs font-semibold text-amber-200"
                >
                  {pickText(lang, 'Nonaktifkan Akun Sementara', 'Deactivate Account')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmText('');
                    setDeleteModalOpen(true);
                  }}
                  className="min-h-[42px] px-3 rounded-md border border-rose-400/50 hover:bg-rose-500/10 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{pickText(lang, 'Hapus Akun Permanen', 'Delete Account Permanently')}</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* 2. PRIVACY */}
        {screen === 'settings-privacy' && (
          <div>
            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <ToggleRow
                label={pickText(lang, 'Akun Privat / Publik', 'Private Account')}
                description={pickText(
                  lang,
                  'Jika aktif, hanya pengikut yang disetujui yang dapat melihat postingan dan konten privat Anda.',
                  'When enabled, only approved followers can view your private posts and activity.'
                )}
                value={settings.privateAccount}
                onChange={(v) => updateSettings({ privateAccount: v })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Siapa yang dapat melihat video', 'Who can view my videos')}
                description={pickText(
                  lang,
                  'Atur siapa yang diizinkan menonton video pendek dan siaran Anda.',
                  'Control who can watch your short videos and broadcasts.'
                )}
                value={settings.whoCanViewVideos}
                onChange={(val) => updateSettings({ whoCanViewVideos: val })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Siapa yang dapat melihat profil', 'Who can view my profile')}
                description={pickText(
                  lang,
                  'Tentukan jangkauan audiens yang bisa membuka halaman profil Anda.',
                  'Choose who can open your full profile page.'
                )}
                value={settings.whoCanViewProfile}
                onChange={(val) => updateSettings({ whoCanViewProfile: val })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Siapa yang dapat mengirim pesan', 'Who can send direct messages')}
                description={pickText(
                  lang,
                  'Diterapkan langsung saat pengguna mencoba membuka obrolan ke akun Anda.',
                  'Enforced immediately when someone opens a direct chat with your account.'
                )}
                value={settings.whoCanMessage}
                onChange={(val) => updateSettings({ whoCanMessage: val })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Siapa yang dapat berkomentar', 'Who can comment')}
                description={pickText(
                  lang,
                  'Kontrol siapa yang diperbolehkan menulis komentar di postingan dan video Anda.',
                  'Control who is allowed to comment on your posts and videos.'
                )}
                value={settings.whoCanComment}
                onChange={(val) => updateSettings({ whoCanComment: val })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Siapa yang dapat melakukan duet / remix', 'Who can duet or remix')}
                description={pickText(
                  lang,
                  'Atur izin penggunaan ulang audio/video Anda untuk kolaborasi.',
                  'Control permissions for video duet and remix collaborations.'
                )}
                value={settings.whoCanDuetRemix}
                onChange={(val) => updateSettings({ whoCanDuetRemix: val })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Siapa yang dapat menyebut / tag akun', 'Who can mention or tag me')}
                description={pickText(
                  lang,
                  'Batasi siapa yang bisa menandai @username Anda di komentar atau unggahan.',
                  'Limit who can tag @username in comments or posts.'
                )}
                value={settings.whoCanMentionTag}
                onChange={(val) => updateSettings({ whoCanMentionTag: val, allowTagging: val !== 'none' })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Pengaturan unduhan video', 'Who can download my videos')}
                description={pickText(
                  lang,
                  'Izinkan atau nonaktifkan tombol penyimpanan video oleh orang lain.',
                  'Allow or prevent others from saving copies of your videos.'
                )}
                value={settings.allowVideoDownloads}
                onChange={(val) => updateSettings({ allowVideoDownloads: val })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Visibilitas daftar pengikut', 'Followers list visibility')}
                description={pickText(
                  lang,
                  'Atur siapa yang dapat melihat daftar akun yang mengikuti Anda.',
                  'Control who can view your followers directory.'
                )}
                value={settings.followersListVisibility}
                onChange={(val) => updateSettings({ followersListVisibility: val })}
              />
              <AudienceSelectorRow
                lang={lang}
                label={pickText(lang, 'Visibilitas daftar yang diikuti', 'Following list visibility')}
                description={pickText(
                  lang,
                  'Atur siapa yang dapat melihat akun yang Anda ikuti.',
                  'Control who can view accounts you follow.'
                )}
                value={settings.followingListVisibility}
                onChange={(val) => updateSettings({ followingListVisibility: val })}
              />
            </section>

            {/* Activity & Watch History */}
            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <ToggleRow
                label={pickText(lang, 'Sembunyikan Status Aktif', 'Hide Active Status')}
                description={pickText(
                  lang,
                  'Jika aktif, status online/terakhir aktif Anda tidak ditampilkan ke pengguna lain.',
                  'When turned on, your online/last-active indicator is hidden from others.'
                )}
                value={settings.hideActiveStatus}
                onChange={(v) => updateSettings({ hideActiveStatus: v, showActivityStatus: !v })}
              />
              <ToggleRow
                label={pickText(lang, 'Catat Riwayat Tontonan Video', 'Save Watch History')}
                description={pickText(
                  lang,
                  'Nonaktifkan agar video yang Anda tonton tidak dicatat ke daftar riwayat.',
                  'Disable to stop recording newly watched videos into your history list.'
                )}
                value={settings.saveWatchHistory}
                onChange={(v) => updateSettings({ saveWatchHistory: v })}
              />
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white">
                    {pickText(lang, 'Bersihkan Riwayat Tontonan', 'Clear Watch History')}
                  </p>
                  <p className="text-xs text-slate-400">
                    {videoHistoryIds.length} {pickText(lang, 'video tercatat', 'videos recorded')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearWatchHistory}
                  className="min-h-[36px] px-3.5 rounded-md border border-white/[0.18] hover:bg-white/[0.04] text-xs font-semibold text-white shrink-0"
                >
                  {pickText(lang, 'Hapus Riwayat', 'Clear')}
                </button>
              </div>
            </section>

            {/* Hide Videos / Block / Restrict Accounts */}
            <section className="border-b border-white/[0.12]">
              <div className="px-4 pt-4 pb-2 space-y-1">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                  {pickText(
                    lang,
                    'Sembunyikan Video, Blokir & Batasi Akun',
                    'Hide Videos, Block & Restrict Accounts'
                  )}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {pickText(
                    lang,
                    'Perubahan di bawah langsung menyaring feed Beranda, daftar Video, komentar, serta pesan masuk Anda.',
                    'Changes below immediately filter your Home feed, Video stream, comments, and direct messages.'
                  )}
                </p>
              </div>
              <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
                {peerUsers.map((peer) => {
                  const isBlocked = settings.blockedUserIds.includes(peer.id);
                  const isRestricted = settings.restrictedUserIds.includes(peer.id);
                  const isVideoHidden = settings.hiddenVideoUserIds.includes(peer.id);
                  return (
                    <div
                      key={peer.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white leading-snug">
                          {peer.name} (@{peer.username})
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {isBlocked
                            ? pickText(lang, 'Status: Diblokir', 'Status: Blocked')
                            : isRestricted
                              ? pickText(lang, 'Status: Dibatasi', 'Status: Restricted')
                              : isVideoHidden
                                ? pickText(lang, 'Video disembunyikan', 'Videos hidden')
                                : pickText(lang, 'Akses normal', 'Standard access')}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleHiddenVideoUser(peer.id)}
                          className={`min-h-[34px] px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1 border ${
                            isVideoHidden
                              ? 'border-violet-400 text-violet-200'
                              : 'border-white/[0.16] text-slate-300'
                          }`}
                        >
                          <EyeOff className="w-3 h-3" />
                          <span>
                            {isVideoHidden
                              ? pickText(lang, 'Tampilkan Video', 'Show Videos')
                              : pickText(lang, 'Sembunyikan Video', 'Hide Videos')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isRestricted ? unrestrictUser(peer.id) : restrictUser(peer.id)
                          }
                          className={`min-h-[34px] px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1 border ${
                            isRestricted
                              ? 'border-amber-400 text-amber-200'
                              : 'border-white/[0.16] text-slate-300'
                          }`}
                        >
                          <UserMinus className="w-3 h-3" />
                          <span>
                            {isRestricted
                              ? pickText(lang, 'Buka Batasan', 'Unrestrict')
                              : pickText(lang, 'Batasi', 'Restrict')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => (isBlocked ? unblockUser(peer.id) : blockUser(peer.id))}
                          className={`min-h-[34px] px-2.5 rounded-md text-[11px] font-semibold flex items-center gap-1 border ${
                            isBlocked
                              ? 'border-rose-400 text-rose-200'
                              : 'border-white/[0.16] text-rose-200'
                          }`}
                        >
                          <UserX className="w-3 h-3" />
                          <span>
                            {isBlocked
                              ? pickText(lang, 'Buka Blokir', 'Unblock')
                              : pickText(lang, 'Blokir', 'Block')}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* 3. SECURITY */}
        {screen === 'settings-security' && (
          <div>
            {/* Security Checkup Section */}
            <section className="px-4 py-4 space-y-3 border-b border-white/[0.12]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-300" />
                  <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-200">
                    {pickText(lang, 'Pemeriksaan Keamanan Akun', 'Security Checkup')}
                  </h2>
                </div>
                <span className="font-mono-num text-sm font-bold text-emerald-300">
                  {securityScore}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${securityScore}%` }}
                />
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {securityScore >= 90
                  ? pickText(
                      lang,
                      'Perlindungan akun Anda optimal: 2FA, peringatan login, dan pemulihan aktif.',
                      'Your account protection is optimal: 2FA, login alerts, and recovery active.'
                    )
                  : pickText(
                      lang,
                      'Aktifkan Autentikasi Dua Faktor (2FA) dan lengkapi kontak pemulihan untuk mencapai skor 100%.',
                      'Enable Two-Factor Authentication (2FA) and verify recovery contacts to reach 100%.'
                    )}
              </p>
              <button
                type="button"
                onClick={() => setCheckupOpen(true)}
                className="w-full min-h-[42px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
              >
                {pickText(lang, 'Jalankan Pemeriksaan Keamanan Interaktif', 'Run Interactive Security Checkup')}
              </button>
            </section>

            {/* 2FA & Alerts */}
            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <ToggleRow
                label={pickText(lang, 'Autentikasi Dua Faktor (2FA)', 'Two-Factor Authentication (2FA)')}
                description={pickText(
                  lang,
                  'Wajibkan kode verifikasi tambahan setiap kali masuk dari perangkat baru.',
                  'Require an extra verification code whenever signing in on an unrecognized device.'
                )}
                value={settings.twoFactorUiEnabled}
                onChange={(v) => {
                  const res = setupTwoFactorAuth(v, settings.twoFactorMethod);
                  setBackupCodes(res.backupCodes);
                }}
              />
              {settings.twoFactorUiEnabled && (
                <div className="px-4 py-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-300">
                    {pickText(lang, 'Metode Verifikasi 2FA', '2FA Verification Method')}
                  </p>
                  <div className="divide-y divide-white/[0.08] border-y border-white/[0.10]">
                    {[
                      { id: 'whatsapp_fonnte' as const, label: 'WhatsApp OTP' },
                      { id: 'authenticator' as const, label: 'Authenticator App' },
                      { id: 'email' as const, label: 'Email Security Code' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setupTwoFactorAuth(true, m.id)}
                        className="w-full min-h-[42px] px-1 flex items-center justify-between text-xs font-semibold"
                      >
                        <span className={settings.twoFactorMethod === m.id ? 'text-violet-300' : 'text-slate-300'}>
                          {m.label}
                        </span>
                        {settings.twoFactorMethod === m.id && (
                          <CheckCircle2 className="w-4 h-4 text-violet-300 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                  {backupCodes.length > 0 && (
                    <div className="border-l-2 border-emerald-400 pl-3 py-1 space-y-1">
                      <p className="text-[11px] font-semibold text-emerald-300">
                        {pickText(lang, 'Kode Cadangan Darurat (Simpan Aman):', 'Emergency Backup Codes:')}
                      </p>
                      <p className="font-mono-num text-xs text-white break-words">
                        {backupCodes.join(' · ')}
                      </p>
                    </div>
                  )}
                </div>
              )}
              <ToggleRow
                label={pickText(lang, 'Peringatan Login Baru', 'New Login Alerts')}
                description={pickText(
                  lang,
                  'Kirim notifikasi segera saat ada login baru dari lokasi atau perangkat berbeda.',
                  'Send instant alerts when a new device or location signs into your account.'
                )}
                value={settings.newLoginAlerts}
                onChange={(v) => updateSettings({ newLoginAlerts: v })}
              />
            </section>

            {/* Recovery Contacts */}
            <section className="px-4 py-4 space-y-3 border-b border-white/[0.12]">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                {pickText(lang, 'Email & Nomor Pemulihan Keamanan', 'Recovery Email & Phone')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={recoveryEmailInput}
                  onChange={(e) => setRecoveryEmailInput(e.target.value)}
                  placeholder="recovery@email.com"
                  className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                />
                <input
                  type="tel"
                  value={recoveryPhoneInput}
                  onChange={(e) => setRecoveryPhoneInput(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  updateSettings({
                    recoveryEmail: recoveryEmailInput.trim(),
                    recoveryPhone: recoveryPhoneInput.trim(),
                  });
                  showToast(
                    pickText(lang, 'Kontak pemulihan diperbarui', 'Recovery contacts saved')
                  );
                }}
                className="min-h-[40px] px-4 rounded-md border border-white/[0.18] hover:bg-white/[0.04] text-xs font-semibold text-white"
              >
                {pickText(lang, 'Simpan Kontak Pemulihan', 'Save Recovery Contacts')}
              </button>
            </section>

            {/* Active Sessions & Logout All */}
            <section className="border-b border-white/[0.12]">
              <div className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-pink-300" />
                  <span>{pickText(lang, 'Sesi Aktif & Riwayat Perangkat', 'Active Sessions & Device History')}</span>
                </h3>
                <button
                  type="button"
                  onClick={logoutOtherDevices}
                  className="text-xs font-semibold text-rose-300 hover:text-white shrink-0"
                >
                  {pickText(lang, 'Keluar Semua Perangkat Lain', 'Log Out Other Devices')}
                </button>
              </div>
              <div className="divide-y divide-white/[0.10] border-t border-white/[0.10]">
                {deviceSessions.map((sess) => (
                  <div
                    key={sess.id}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white leading-snug">
                        {sess.deviceName}
                      </p>
                      <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        {sess.platform} · {sess.location} · {sess.lastActive}
                      </p>
                    </div>
                    {sess.isCurrent ? (
                      <span className="text-[11px] font-bold text-emerald-300 shrink-0">
                        {pickText(lang, 'Aktif', 'Current')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => revokeDeviceSession(sess.id)}
                        className="min-h-[34px] px-3 rounded-md border border-rose-400/40 text-[11px] font-semibold text-rose-200 shrink-0"
                      >
                        {pickText(lang, 'Hentikan', 'Terminate')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 border-t border-white/[0.10] space-y-1.5">
                {loginHistory.map((h) => (
                  <div key={h.id} className="flex items-start justify-between gap-2 text-[11px] text-slate-300">
                    <span className="min-w-0 flex-1 leading-snug">
                      {h.deviceName} · {h.method} ({h.ipLabel})
                    </span>
                    <span className="text-slate-400 shrink-0">{h.timestamp}</span>
                  </div>
                ))}
              </div>
            </section>

            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-password' })}
              className="w-full min-h-[52px] px-4 flex items-center justify-between border-b border-white/[0.12] hover:bg-white/[0.03] text-sm font-medium text-white text-left"
            >
              <span>{pickText(lang, 'Ganti Kata Sandi Akun', 'Change Account Password')}</span>
              <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
            </button>
          </div>
        )}

        {/* PASSWORD SCREEN */}
        {screen === 'settings-password' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!oldPass || newPass.length < 8 || newPass !== confirmPass) {
                showToast(
                  pickText(
                    lang,
                    'Pastikan kata sandi saat ini diisi, kata sandi baru minimal 8 karakter, dan konfirmasi cocok',
                    'Enter current password, new password (min 8 chars), and matching confirmation'
                  )
                );
                return;
              }
              setPassPending(true);
              const ok = await changeAccountPassword(oldPass, newPass);
              setPassPending(false);
              if (ok) {
                setDirtyGuard(false);
                setOldPass('');
                setNewPass('');
                setConfirmPass('');
                goBack();
              }
            }}
            className="px-4 py-4 space-y-4"
          >
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  {pickText(lang, 'Kata Sandi Saat Ini', 'Current Password')}
                </label>
                <input
                  type="password"
                  value={oldPass}
                  onChange={(e) => setOldPass(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  {pickText(lang, 'Kata Sandi Baru (min. 8 karakter)', 'New Password (min 8 characters)')}
                </label>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">
                  {pickText(lang, 'Konfirmasi Kata Sandi Baru', 'Confirm New Password')}
                </label>
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={passPending}
              className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {passPending
                ? pickText(lang, 'Memproses...', 'Updating...')
                : pickText(lang, 'Simpan Kata Sandi Baru', 'Update Password')}
            </button>
          </form>
        )}

        {/* 4. NOTIFICATIONS (PARTNER MOBILITY TOP + ADMIN/MOD + EXISTING SOCIAL) */}
        {screen === 'settings-notifications' && (
          <div>
            {/* === BAGIAN 1: NOTIFIKASI PARTNER (MOBILITY) === */}
            <section className="border-b-4 border-white/[0.08]">
              <div className="px-4 pt-4 pb-2.5 border-b border-white/[0.10] flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-300 shrink-0" />
                <h2 className="text-sm font-bold text-white tracking-tight">
                  {pickText(lang, 'Notifikasi Partner (Mobility)', 'Partner Notifications (Mobility)', 'إشعارات الشريك (التنقل)')}
                </h2>
              </div>

              <div className="divide-y divide-white/[0.10]">
                {/* Order Masuk + Separate Sound & Vibration controls */}
                <div>
                  <ToggleRow
                    label={pickText(lang, 'Order Masuk', 'Incoming Orders', 'طلبات واردة')}
                    description={pickText(
                      lang,
                      'Bunyi keras berulang + getar sampai diterima/ditolak, seperti Gojek/Grab.',
                      'Loud repeating sound and vibration until accepted or declined.',
                      'صوت متكرر عالٍ واهتزاز حتى القبول أو الرفض.'
                    )}
                    value={settings.notifPartnerOrderIncoming}
                    onChange={(v) => {
                      updateSettings({ notifPartnerOrderIncoming: v });
                      if (!v) {
                        stopIncomingOrderAlertLoop();
                        setIsTestingOrderAlert(false);
                      }
                    }}
                  />

                  {settings.notifPartnerOrderIncoming && (
                    <div className="px-4 pb-4 space-y-3 border-t border-white/[0.06] pt-3 bg-white/[0.02]">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <Volume2 className="w-4 h-4 text-emerald-300 shrink-0" />
                          <span className="text-xs font-semibold text-white">
                            {pickText(lang, 'Bunyi Order Masuk', 'Incoming Order Sound', 'صوت الطلب الوارد')}
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.notifPartnerOrderIncomingSound}
                          onClick={() =>
                            updateSettings({
                              notifPartnerOrderIncomingSound: !settings.notifPartnerOrderIncomingSound,
                            })
                          }
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                            settings.notifPartnerOrderIncomingSound ? 'bg-emerald-500' : 'bg-white/15'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-white transition-transform ${
                              settings.notifPartnerOrderIncomingSound ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <Vibrate className="w-4 h-4 text-amber-300 shrink-0" />
                          <span className="text-xs font-semibold text-white">
                            {pickText(lang, 'Getar Order Masuk', 'Incoming Order Vibration', 'اهتزاز الطلب الوارد')}
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.notifPartnerOrderIncomingVibrate}
                          onClick={() =>
                            updateSettings({
                              notifPartnerOrderIncomingVibrate: !settings.notifPartnerOrderIncomingVibrate,
                            })
                          }
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                            settings.notifPartnerOrderIncomingVibrate ? 'bg-emerald-500' : 'bg-white/15'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-white transition-transform ${
                              settings.notifPartnerOrderIncomingVibrate ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-start justify-between gap-3 pt-1 border-t border-white/[0.06]">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-white leading-snug">
                            {pickText(
                              lang,
                              'Tetap bunyi walau HP mode senyap',
                              'Keep ringing in silent mode',
                              'الاستمرار بالرنين في الوضع الصامت'
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                            {pickText(
                              lang,
                              'Menggunakan kanal pemutaran prioritas agar tetap berbunyi saat diizinkan perangkat & browser.',
                              'Uses priority playback audio channel when permitted by device and browser.',
                              'يستخدم قناة تشغيل ذات أولوية عند سماح الجهاز والمتصفح.'
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={settings.notifPartnerOrderIncomingSilentOverride}
                          onClick={() =>
                            updateSettings({
                              notifPartnerOrderIncomingSilentOverride:
                                !settings.notifPartnerOrderIncomingSilentOverride,
                            })
                          }
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 mt-0.5 ${
                            settings.notifPartnerOrderIncomingSilentOverride
                              ? 'bg-emerald-500'
                              : 'bg-white/15'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-white transition-transform ${
                              settings.notifPartnerOrderIncomingSilentOverride
                                ? 'translate-x-5'
                                : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {settings.notifPartnerOrderIncomingSound && (
                        <div className="space-y-1 pt-1 border-t border-white/[0.06]">
                          <p className="text-[11px] font-semibold text-slate-300">
                            {pickText(lang, 'Pilihan Bunyi Order Masuk', 'Incoming Order Ringtone', 'نغمة الطلب الوارد')}
                          </p>
                          <div className="divide-y divide-white/[0.06]">
                            {(
                              [
                                {
                                  id: 'dering_tegas',
                                  label: pickText(
                                    lang,
                                    'Dering Keras Berulang (Standar Order)',
                                    'Loud Repeating Ring (Standard)',
                                    'رنين عالٍ متكرر (قياسي)'
                                  ),
                                },
                                {
                                  id: 'sirine_cepat',
                                  label: pickText(
                                    lang,
                                    'Dering Cepat (Order Ramai)',
                                    'Fast Urgent Ring (Busy Hours)',
                                    'رنين سريع (أوقات الذروة)'
                                  ),
                                },
                                {
                                  id: 'suara_jivlay',
                                  label: pickText(
                                    lang,
                                    'Suara "JIVLAY" Berulang',
                                    'Repeating "JIVLAY" Voice',
                                    'صوت "JIVLAY" متكرر'
                                  ),
                                },
                              ] as { id: OrderIncomingSoundStyle; label: string }[]
                            ).map((opt) => {
                              const selected = settings.notifPartnerOrderIncomingSoundStyle === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    updateSettings({ notifPartnerOrderIncomingSoundStyle: opt.id })
                                  }
                                  className="w-full min-h-[38px] px-1 flex items-center justify-between text-xs font-semibold"
                                >
                                  <span className={selected ? 'text-emerald-300' : 'text-slate-300'}>
                                    {opt.label}
                                  </span>
                                  {selected && (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (isTestingOrderAlert) {
                            stopIncomingOrderAlertLoop();
                            setIsTestingOrderAlert(false);
                            return;
                          }
                          setIsTestingOrderAlert(true);
                          previewIncomingOrderAlert(
                            {
                              soundEnabled: settings.notifPartnerOrderIncomingSound,
                              vibrateEnabled: settings.notifPartnerOrderIncomingVibrate,
                              allowInSilentMode: settings.notifPartnerOrderIncomingSilentOverride,
                              soundStyle: settings.notifPartnerOrderIncomingSoundStyle,
                            },
                            () => setIsTestingOrderAlert(false)
                          );
                        }}
                        disabled={
                          !settings.notifPartnerOrderIncomingSound &&
                          !settings.notifPartnerOrderIncomingVibrate
                        }
                        className="w-full min-h-[42px] px-4 rounded-full jivlay-apply-pill font-bold text-xs text-white flex items-center justify-center gap-2 disabled:opacity-45"
                      >
                        <Volume2 className="w-4 h-4 shrink-0" />
                        <span>
                          {isTestingOrderAlert
                            ? pickText(lang, 'Hentikan Tes Order Masuk', 'Stop Order Alert Test', 'إيقاف الاختبار')
                            : pickText(lang, 'Tes Bunyi & Getar Order Masuk', 'Test Order Sound & Vibrate', 'اختبار الصوت والاهتزاز')}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <ToggleRow
                  label={pickText(lang, 'Order Dibatalkan Penumpang', 'Order Cancelled by Passenger', 'إلغاء الطلب من الراكب')}
                  description={pickText(
                    lang,
                    'Pemberitahuan segera jika penumpang membatalkan pesanan aktif',
                    'Immediate alert when a passenger cancels an order'
                  )}
                  value={settings.notifPartnerOrderCancelled}
                  onChange={(v) => updateSettings({ notifPartnerOrderCancelled: v })}
                />
                <ToggleRow
                  label={pickText(lang, 'Chat dari Penumpang', 'Passenger Chat', 'دردشة من الراكب')}
                  description={pickText(
                    lang,
                    'Beri tahu saat ada pesan baru dari penumpang selama order berlangsung',
                    'Notify when a passenger sends a chat message'
                  )}
                  value={settings.notifPartnerPassengerChat}
                  onChange={(v) => updateSettings({ notifPartnerPassengerChat: v })}
                />
                <ToggleRow
                  label={pickText(lang, 'Panggilan dari Penumpang', 'Passenger Call', 'مكالمة من الراكب')}
                  description={pickText(
                    lang,
                    'Peringatan panggilan masuk dari penumpang terkait penjemputan',
                    'Incoming call alert from your passenger'
                  )}
                  value={settings.notifPartnerPassengerCall}
                  onChange={(v) => updateSettings({ notifPartnerPassengerCall: v })}
                />
                <ToggleRow
                  label={pickText(lang, 'Pembayaran Masuk ke Saldo', 'Payment Credited to Balance', 'إيداع الدفع في الرصيد')}
                  description={pickText(
                    lang,
                    'Beri tahu saat hasil perjalanan selesai masuk ke saldo utama partner',
                    'Notify when completed trip earnings enter your main balance'
                  )}
                  value={settings.notifPartnerPaymentToBalance}
                  onChange={(v) => updateSettings({ notifPartnerPaymentToBalance: v })}
                />
                <ToggleRow
                  label={pickText(lang, 'Bonus Jivlay Masuk', 'Jivlay Bonus Received', 'استلام مكافأة Jivlay')}
                  description={pickText(
                    lang,
                    'Beri tahu setiap Bonus Jivlay 2% bertambah dari perjalanan selesai',
                    'Notify when 2% Jivlay Bonus is added after a trip'
                  )}
                  value={settings.notifPartnerBonusReceived}
                  onChange={(v) => updateSettings({ notifPartnerBonusReceived: v })}
                />
                <ToggleRow
                  label={pickText(lang, 'Saldo Kurang / Pengingat Top Up', 'Low Balance / Top Up Reminder', 'انخفاض الرصيد / تذكير بالشحن')}
                  description={pickText(
                    lang,
                    'Pengingat saat saldo kurang untuk mengambil order tertentu',
                    'Remind when balance is too low to accept certain orders'
                  )}
                  value={settings.notifPartnerLowBalance}
                  onChange={(v) => updateSettings({ notifPartnerLowBalance: v })}
                />
                <ToggleRow
                  label={pickText(lang, 'Top Up Berhasil', 'Top Up Successful', 'نجاح شحن الرصيد')}
                  description={pickText(
                    lang,
                    'Konfirmasi saat pengisian saldo partner berhasil masuk',
                    'Confirm when your balance top up succeeds'
                  )}
                  value={settings.notifPartnerTopUpSuccess}
                  onChange={(v) => updateSettings({ notifPartnerTopUpSuccess: v })}
                />
                <ToggleRow
                  label={pickText(lang, 'Penarikan Saldo/Bonus Berhasil', 'Balance/Bonus Withdrawal Successful', 'نجاح سحب الرصيد/المكافأة')}
                  description={pickText(
                    lang,
                    'Konfirmasi saat pencairan saldo atau Bonus Jivlay ke rekening selesai',
                    'Confirm when a balance or Jivlay Bonus withdrawal completes'
                  )}
                  value={settings.notifPartnerWithdrawalSuccess}
                  onChange={(v) => updateSettings({ notifPartnerWithdrawalSuccess: v })}
                />
                <ToggleRow
                  label={pickText(
                    lang,
                    'Akun & Dokumen (verifikasi, peringatan, suspend)',
                    'Account & Documents (verification, warnings, suspension)',
                    'الحساب والمستندات (التحقق، التنبيهات، الإيقاف)'
                  )}
                  description={pickText(
                    lang,
                    'Status verifikasi KTP/SIM/STNK, peringatan, atau perubahan status akun partner',
                    'Updates on document verification, warnings, or account suspension'
                  )}
                  value={settings.notifPartnerAccountDocs}
                  onChange={(v) => updateSettings({ notifPartnerAccountDocs: v })}
                />
                <ToggleRow
                  label={pickText(
                    lang,
                    'Info Promo & Order Ramai di Sekitar',
                    'Promo Info & Busy Zones Nearby',
                    'العروض ومناطق الطلب المرتفع القريبة'
                  )}
                  description={pickText(
                    lang,
                    'Informasi area ramai pesanan dan program promo partner di sekitar Anda',
                    'Updates on high-demand zones and partner promos near you'
                  )}
                  value={settings.notifPartnerPromoHotZone}
                  onChange={(v) => updateSettings({ notifPartnerPromoHotZone: v })}
                />
              </div>
            </section>

            {/* === BAGIAN KHUSUS SUPER ADMIN & MODERATOR === */}
            {(adminRole === 'super_admin' || adminRole === 'moderator') && (
              <section className="border-b-4 border-white/[0.08]">
                <div className="px-4 pt-4 pb-2.5 border-b border-white/[0.10] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-pink-300 shrink-0" />
                  <h2 className="text-sm font-bold text-white tracking-tight">
                    {pickText(
                      lang,
                      adminRole === 'super_admin'
                        ? 'Notifikasi Super Admin'
                        : 'Notifikasi Moderator',
                      adminRole === 'super_admin'
                        ? 'Super Admin Notifications'
                        : 'Moderator Notifications',
                      adminRole === 'super_admin' ? 'إشعارات المشرف العام' : 'إشعارات المشرف'
                    )}
                  </h2>
                </div>
                <div className="divide-y divide-white/[0.10]">
                  <ToggleRow
                    label={pickText(lang, 'Partner Baru Mendaftar', 'New Partner Registration', 'تسجيل شريك جديد')}
                    description={pickText(
                      lang,
                      'Pemberitahuan saat ada calon partner baru mendaftar untuk diverifikasi',
                      'Notify when a new partner registers for verification'
                    )}
                    value={settings.notifAdminNewPartner}
                    onChange={(v) => updateSettings({ notifAdminNewPartner: v })}
                  />
                  <ToggleRow
                    label={pickText(lang, 'Laporan Masuk', 'Incoming Reports', 'البلاغات الواردة')}
                    description={pickText(
                      lang,
                      'Pemberitahuan laporan pengguna, konten, atau kendala perjalanan yang masuk',
                      'Notify when new user, content, or trip reports arrive'
                    )}
                    value={settings.notifAdminIncomingReport}
                    onChange={(v) => updateSettings({ notifAdminIncomingReport: v })}
                  />
                  <ToggleRow
                    label={pickText(lang, 'Penarikan Besar', 'Large Withdrawals', 'طلبات سحب كبيرة')}
                    description={pickText(
                      lang,
                      'Peringatan untuk peninjauan permintaan penarikan dalam jumlah besar',
                      'Alert to review large withdrawal requests'
                    )}
                    value={settings.notifAdminLargeWithdrawal}
                    onChange={(v) => updateSettings({ notifAdminLargeWithdrawal: v })}
                  />
                </div>
              </section>
            )}

            {/* === BAGIAN LAMA: NOTIFIKASI SOSIAL & UMUM (TIDAK DIHAPUS) === */}
            <div className="px-4 pt-4 pb-2.5 border-b border-white/[0.10] flex items-center gap-2">
              <Bell className="w-4 h-4 text-cyan-300 shrink-0" />
              <h2 className="text-sm font-bold text-white tracking-tight">
                {pickText(lang, 'Notifikasi Sosial & Umum', 'Social & General Notifications', 'الإشعارات الاجتماعية والعامة')}
              </h2>
            </div>

            <section className="px-4 py-4 space-y-3 border-b border-white/[0.12]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white leading-snug">
                    {pickText(lang, 'Suara Notifikasi JIVLAY', 'JIVLAY Voice Alert', 'صوت إشعار JIVLAY')}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                    {pickText(
                      lang,
                      'Panggilan singkat satu kata "JIVLAY" tanpa musik saat ada pesanan atau pembaruan penting.',
                      'Short single-word "JIVLAY" voice alert with no music for orders and important updates.',
                      'تنبيه صوتي قصير بكلمة "JIVLAY" بدون موسيقى للطلبات والتحديثات المهمة.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.notifVoiceEnabled}
                  onClick={() => updateSettings({ notifVoiceEnabled: !settings.notifVoiceEnabled })}
                  className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                    settings.notifVoiceEnabled ? 'bg-cyan-600' : 'bg-white/15'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.notifVoiceEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {settings.notifVoiceEnabled && (
                <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                  <div className="divide-y divide-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => updateSettings({ notifVoiceGender: 'male' })}
                      className="w-full min-h-[42px] px-1 flex items-center justify-between text-xs font-semibold"
                    >
                      <span className={settings.notifVoiceGender === 'male' ? 'text-cyan-300' : 'text-slate-300'}>
                        {pickText(lang, 'Suara Laki-laki Sopan', 'Polite Male Voice', 'صوت رجالي مهذب')}
                      </span>
                      {settings.notifVoiceGender === 'male' && (
                        <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ notifVoiceGender: 'female' })}
                      className="w-full min-h-[42px] px-1 flex items-center justify-between text-xs font-semibold"
                    >
                      <span className={settings.notifVoiceGender === 'female' ? 'text-pink-300' : 'text-slate-300'}>
                        {pickText(lang, 'Suara Perempuan Ramah', 'Friendly Female Voice', 'صوت نسائي لطيف')}
                      </span>
                      {settings.notifVoiceGender === 'female' && (
                        <CheckCircle2 className="w-4 h-4 text-pink-300 shrink-0" />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      playJivlayVoiceAlert({
                        enabled: true,
                        gender: settings.notifVoiceGender,
                      })
                    }
                    className="w-full min-h-[40px] rounded-md border border-white/[0.18] hover:bg-white/[0.04] text-xs font-semibold text-cyan-200"
                  >
                    {pickText(lang, 'Dengarkan Contoh Suara "JIVLAY"', 'Test "JIVLAY" Voice Alert', 'اختبار صوت "JIVLAY"')}
                  </button>
                </div>
              )}
            </section>

            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <ToggleRow
                label={pickText(lang, 'Pengikut Baru', 'New Followers')}
                description={pickText(lang, 'Beri tahu saat seseorang mulai mengikuti akun Anda', 'Notify when someone follows your account')}
                value={settings.notifNewFollower}
                onChange={(v) => updateSettings({ notifNewFollower: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Suka (Likes)', 'Likes')}
                description={pickText(lang, 'Beri tahu saat postingan atau video Anda disukai', 'Notify when users like your posts or videos')}
                value={settings.notifLikes}
                onChange={(v) => updateSettings({ notifLikes: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Komentar', 'Comments')}
                description={pickText(lang, 'Beri tahu saat ada komentar baru pada konten Anda', 'Notify on new comments on your posts or videos')}
                value={settings.notifComments}
                onChange={(v) => updateSettings({ notifComments: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Balasan Komentar', 'Comment Replies')}
                description={pickText(lang, 'Beri tahu saat seseorang membalas komentar Anda', 'Notify when someone replies to your comments')}
                value={settings.notifCommentReplies}
                onChange={(v) => updateSettings({ notifCommentReplies: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Pesan Langsung', 'Direct Messages', 'الرسائل المباشرة')}
                description={pickText(lang, 'Pemberitahuan pesan obrolan baru dari teman', 'Notify for incoming direct messages', 'إشعار بالرسائل الجديدة من الأصدقاء')}
                value={settings.notifMessages}
                onChange={(v) => updateSettings({ notifMessages: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Hadiah Star', 'Star Gifts')}
                description={pickText(lang, 'Beri tahu saat menerima hadiah Star atau apresiasi kreator', 'Notify when receiving Star gifts or creator support')}
                value={settings.notifStarGifts}
                onChange={(v) => updateSettings({ notifStarGifts: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Siaran Langsung (LIVE)', 'LIVE Broadcasts')}
                description={pickText(lang, 'Beri tahu saat kreator yang diikuti memulai siaran LIVE', 'Notify when creators you follow go LIVE')}
                value={settings.notifLive}
                onChange={(v) => updateSettings({ notifLive: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Penyebutan (Mentions)', 'Mentions')}
                description={pickText(lang, 'Beri tahu saat @username Anda disebut dalam postingan atau komentar', 'Notify when someone mentions @username')}
                value={settings.notifMentions}
                onChange={(v) => updateSettings({ notifMentions: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Aktivitas Teman', 'Friend Activity')}
                description={pickText(lang, 'Pembaruan unggahan baru dan momen perjalanan teman Anda', 'Updates when friends post new moments or trips')}
                value={settings.notifFriendActivity}
                onChange={(v) => updateSettings({ notifFriendActivity: v, notifSocial: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Pengumuman Resmi JIVLAY', 'JIVLAY Announcements', 'إعلانات JIVLAY')}
                description={pickText(lang, 'Pembaruan fitur ekosistem dan layanan Mobility', 'Platform feature updates across social and Mobility', 'تحديثات الميزات والخدمات في المنصة')}
                value={settings.notifJivlayAnnouncements}
                onChange={(v) =>
                  updateSettings({
                    notifJivlayAnnouncements: v,
                    notifMobility: v,
                  })
                }
              />
              <ToggleRow
                label={pickText(lang, 'Peringatan Keamanan', 'Security Alerts')}
                description={pickText(lang, 'Pemberitahuan login baru, perubahan sandi, dan hasil moderasi', 'Alerts for new logins, password updates, and moderation results')}
                value={settings.notifSecurityAlerts}
                onChange={(v) => updateSettings({ notifSecurityAlerts: v })}
              />
            </section>
          </div>
        )}

        {/* 5. LANGUAGE & REGION */}
        {screen === 'settings-language' && (
          <div>
            <section className="px-4 py-3.5 space-y-1.5 border-b border-white/[0.12]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  <span>{pickText(lang, 'Pratinjau Waktu & Tanggal Aktif', 'Live Date & Time Format Preview')}</span>
                </p>
                <span className="font-mono-num text-xs font-bold text-white">
                  {formatAppDateTime(nowClock, settings)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {pickText(
                  lang,
                  'Perubahan bahasa langsung berlaku untuk seluruh antarmuka aplikasi JIVLAY dan tersimpan permanen.',
                  'Language changes immediately apply across the entire JIVLAY application interface and persist permanently.'
                )}
              </p>
            </section>

            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <ToggleRow
                label={pickText(lang, 'Deteksi Bahasa Perangkat Otomatis', 'Automatic Language Detection')}
                description={pickText(
                  lang,
                  'Sesuaikan bahasa aplikasi secara otomatis dengan pengaturan sistem perangkat Anda.',
                  'Automatically align app language with your device system locale.'
                )}
                value={settings.autoDetectLanguage}
                onChange={(v) => updateSettings({ autoDetectLanguage: v })}
              />

              {/* Single Menu Row for Language Picker */}
              <button
                type="button"
                onClick={() => setSubLangPickerOpen(true)}
                className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white leading-snug">
                    {pickText(lang, 'Bahasa Aplikasi', 'Application Language', 'لغة التطبيق')}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {lang === 'en' ? 'Inggris · EN' : lang === 'ar' ? 'Arab · AR' : 'Indonesia · ID'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>

              <div className="px-4 py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, 'Negara', 'Country')}
                  </label>
                  <select
                    value={settings.country}
                    onChange={(e) => {
                      const nextCountry = e.target.value;
                      const match = COUNTRY_OPTIONS.find((c) => c.code === nextCountry);
                      updateSettings({
                        country: nextCountry,
                        ...(match ? { region: match.defaultRegion } : {}),
                      });
                    }}
                    className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {lang === 'en' ? c.en : lang === 'ar' ? c.ar : c.id}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-300">
                    {pickText(lang, 'Wilayah & Zona Waktu', 'Region & Timezone', 'المنطقة والتوقيت')}
                  </label>
                  <select
                    value={settings.region}
                    onChange={(e) => updateSettings({ region: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
                  >
                    {REGION_TIMEZONES.map((tz) => (
                      <option key={tz.id} value={tz.id}>
                        {lang === 'en' ? tz.labelEn : lang === 'ar' ? tz.labelAr : tz.labelId}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="px-4 py-3.5 space-y-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {pickText(lang, 'Format Tanggal', 'Date Format')}
                  </label>
                  <select
                    value={settings.dateFormat}
                    onChange={(e) =>
                      updateSettings({
                        dateFormat: e.target.value as 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD',
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white font-mono-num"
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    {pickText(lang, 'Format Waktu', 'Time Format')}
                  </label>
                  <select
                    value={settings.timeFormat}
                    onChange={(e) =>
                      updateSettings({ timeFormat: e.target.value as '24h' | '12h' })
                    }
                    className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
                  >
                    <option value="24h">{pickText(lang, '24 Jam (14:30)', '24-Hour (14:30)')}</option>
                    <option value="12h">{pickText(lang, '12 Jam (02:30 PM)', '12-Hour (02:30 PM)')}</option>
                  </select>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* 6. CONTENT & VIDEO PREFERENCES */}
        {(screen === 'settings-content' || screen === 'settings-video') && (
          <div>
            {/* Video Playback */}
            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <ToggleRow
                label={pickText(lang, 'Putar Video Otomatis', 'Autoplay Videos')}
                description={pickText(
                  lang,
                  'Langsung memutar video saat membuka tab Social Video.',
                  'Automatically play videos when browsing the Video feed.'
                )}
                value={settings.autoplayVideo}
                onChange={(v) => updateSettings({ autoplayVideo: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Tampilkan Teks/Takarir Video', 'Show Video Captions')}
                description={pickText(
                  lang,
                  'Tampilkan subtitle dan deskripsi otomatis pada video pendek.',
                  'Display automatic subtitles and captions on short videos.'
                )}
                value={settings.showVideoCaptions}
                onChange={(v) => updateSettings({ showVideoCaptions: v })}
              />
              <div className="px-4 py-3.5 space-y-1.5">
                <label className="block text-sm font-medium text-white">
                  {pickText(lang, 'Kualitas Pemutaran Video', 'Video Playback Quality')}
                </label>
                <select
                  value={settings.videoQuality}
                  onChange={(e) =>
                    updateSettings({
                      videoQuality: e.target.value as 'Otomatis' | 'Hemat Data' | 'Tinggi (HD)',
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
                >
                  <option value="Otomatis">Otomatis</option>
                  <option value="Hemat Data">Hemat Data</option>
                  <option value="Tinggi (HD)">Tinggi (HD)</option>
                </select>
              </div>
            </section>

            {/* Recommendation Topics & Sensitivity Filter */}
            <section className="px-4 py-4 space-y-3.5 border-b border-white/[0.12]">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                {pickText(lang, 'Preferensi Rekomendasi & Filter Konten', 'Recommendations & Content Filter')}
              </h3>
              <select
                value={settings.contentFilterMode}
                onChange={(e) =>
                  updateSettings({
                    contentFilterMode: e.target.value as 'standard' | 'strict' | 'off',
                  })
                }
                className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
              >
                <option value="standard">{pickText(lang, 'Standar', 'Standard')}</option>
                <option value="strict">{pickText(lang, 'Ketat', 'Strict')}</option>
                <option value="off">{pickText(lang, 'Minimal', 'Minimal')}</option>
              </select>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-300">
                  {pickText(lang, 'Topik Minat Rekomendasi', 'Preferred Content Topics')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {TOPIC_PREFERENCE_OPTIONS.map((topic) => {
                    const active = settings.preferredTopics.includes(topic.key);
                    return (
                      <button
                        key={topic.key}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? settings.preferredTopics.filter((t) => t !== topic.key)
                            : [...settings.preferredTopics, topic.key];
                          updateSettings({ preferredTopics: next });
                        }}
                        className={`min-h-[34px] px-3 rounded-md text-xs font-medium border transition-colors ${
                          active
                            ? 'border-violet-400 text-violet-200'
                            : 'border-white/[0.14] text-slate-300'
                        }`}
                      >
                        {lang === 'en' ? topic.en : lang === 'ar' ? topic.ar : topic.id}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Hidden Keywords */}
            <section className="px-4 py-4 space-y-3 border-b border-white/[0.12]">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
                {pickText(lang, 'Kata Kunci yang Disembunyikan', 'Hidden Keywords')}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {pickText(
                  lang,
                  'Postingan, video, dan komentar yang mengandung kata ini otomatis disembunyikan.',
                  'Posts, videos, and comments containing these keywords are automatically filtered out.'
                )}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addHiddenKeyword(keywordInput);
                  setKeywordInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  placeholder={pickText(lang, 'Masukkan kata kunci...', 'Enter keyword to hide...')}
                  className="flex-1 min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white shrink-0"
                >
                  {pickText(lang, 'Tambah', 'Add')}
                </button>
              </form>
              {settings.hiddenKeywords.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {settings.hiddenKeywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => removeHiddenKeyword(kw)}
                      className="min-h-[32px] px-2.5 rounded-md border border-rose-400/40 text-xs text-rose-200 hover:bg-rose-500/10"
                    >
                      {kw} ×
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* History, Saved, Liked, Not Interested Manager */}
            <section className="border-b border-white/[0.12]">
              <div className="flex overflow-x-auto no-scrollbar border-b border-white/[0.10]">
                {(
                  [
                    { id: 'history' as const, label: pickText(lang, 'Riwayat Tontonan', 'Watch History') },
                    { id: 'saved' as const, label: pickText(lang, 'Video Tersimpan', 'Saved Videos') },
                    { id: 'liked' as const, label: pickText(lang, 'Konten Disukai', 'Liked Content') },
                    { id: 'not_interested' as const, label: pickText(lang, 'Tidak Berminat', 'Not Interested') },
                  ]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setContentLibraryTab(tab.id)}
                    className={`min-h-[42px] px-4 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                      contentLibraryTab === tab.id
                        ? 'border-violet-400 text-white'
                        : 'border-transparent text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {contentLibraryTab === 'history' && (
                <div className="divide-y divide-white/[0.10]">
                  <div className="px-4 py-2.5 flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {videoHistoryIds.length} {pickText(lang, 'riwayat video', 'watched videos')}
                    </span>
                    {videoHistoryIds.length > 0 && (
                      <button
                        type="button"
                        onClick={clearWatchHistory}
                        className="text-rose-300 font-semibold"
                      >
                        {pickText(lang, 'Bersihkan Semua', 'Clear All')}
                      </button>
                    )}
                  </div>
                  {videoHistoryIds.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      {pickText(lang, 'Riwayat tontonan kosong', 'Watch history is empty')}
                    </p>
                  ) : (
                    videoHistoryIds.map((vidId) => {
                      const v = allVideos.find((x) => x.id === vidId);
                      if (!v) return null;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => navigate({ screen: 'video', params: { videoId: v.id } })}
                          className="w-full px-4 py-3 hover:bg-white/[0.03] flex items-center justify-between gap-3 text-left"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <History className="w-4 h-4 text-violet-300 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-white leading-snug">{v.title}</p>
                              <p className="text-[11px] text-slate-400">{v.durationSec}s</p>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {contentLibraryTab === 'saved' && (
                <div className="divide-y divide-white/[0.10]">
                  {allVideos.filter((v) => v.isSaved).length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      {pickText(lang, 'Belum ada video disimpan', 'No saved videos yet')}
                    </p>
                  ) : (
                    allVideos
                      .filter((v) => v.isSaved)
                      .map((v) => (
                        <div
                          key={v.id}
                          className="px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-white leading-snug">{v.title}</p>
                            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{v.caption}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleSaveVideo(v.id)}
                            className="min-h-[34px] px-2.5 rounded-md border border-white/[0.16] text-[11px] text-rose-200 shrink-0"
                          >
                            {pickText(lang, 'Hapus', 'Remove')}
                          </button>
                        </div>
                      ))
                  )}
                </div>
              )}

              {contentLibraryTab === 'liked' && (
                <div className="divide-y divide-white/[0.10]">
                  {allPosts.filter((p) => p.isLiked).length === 0 &&
                  allVideos.filter((v) => v.isLiked).length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      {pickText(lang, 'Belum ada konten yang disukai', 'No liked content yet')}
                    </p>
                  ) : (
                    <>
                      {allPosts
                        .filter((p) => p.isLiked)
                        .map((p) => (
                          <div
                            key={p.id}
                            className="px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <Heart className="w-3.5 h-3.5 text-pink-400 shrink-0 mt-0.5" />
                              <p className="text-xs text-white leading-snug">{p.content}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => unlikePost(p.id)}
                              className="min-h-[32px] px-2.5 rounded-md border border-white/[0.16] text-[11px] text-slate-200 shrink-0"
                            >
                              {pickText(lang, 'Batal Suka', 'Unlike')}
                            </button>
                          </div>
                        ))}
                      {allVideos
                        .filter((v) => v.isLiked)
                        .map((v) => (
                          <div
                            key={v.id}
                            className="px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <Heart className="w-3.5 h-3.5 text-pink-400 shrink-0 mt-0.5" />
                              <p className="text-xs text-white leading-snug">{v.title}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => unlikeVideo(v.id)}
                              className="min-h-[32px] px-2.5 rounded-md border border-white/[0.16] text-[11px] text-slate-200 shrink-0"
                            >
                              {pickText(lang, 'Batal Suka', 'Unlike')}
                            </button>
                          </div>
                        ))}
                    </>
                  )}
                </div>
              )}

              {contentLibraryTab === 'not_interested' && (
                <div className="divide-y divide-white/[0.10]">
                  {settings.notInterestedIds.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">
                      {pickText(
                        lang,
                        'Tidak ada konten yang ditandai Tidak Berminat.',
                        'No content marked as Not Interested.'
                      )}
                    </p>
                  ) : (
                    settings.notInterestedIds.map((id) => {
                      const postMatch = allPosts.find((p) => p.id === id);
                      const vidMatch = allVideos.find((v) => v.id === id);
                      const label =
                        postMatch?.content.slice(0, 65) ?? vidMatch?.title ?? `Konten (${id})`;
                      return (
                        <div
                          key={id}
                          className="px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <p className="text-xs text-slate-200 leading-snug min-w-0 flex-1">{label}</p>
                          <button
                            type="button"
                            onClick={() => restoreNotInterested(id)}
                            className="min-h-[32px] px-2.5 rounded-md border border-violet-400/50 text-[11px] font-semibold text-violet-200 shrink-0"
                          >
                            {pickText(lang, 'Pulihkan', 'Restore')}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 7. STORAGE & DATA USAGE */}
        {(screen === 'settings-storage' || screen === 'settings-downloads') && (
          <div>
            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <ToggleRow
                label={pickText(lang, 'Penghemat Data (Data Saver)', 'Data Saver')}
                description={pickText(
                  lang,
                  'Kurangi ukuran pemuatan gambar & video saat menggunakan jaringan seluler.',
                  'Reduce image and video data consumption on mobile networks.'
                )}
                value={settings.dataSaverEnabled}
                onChange={(v) =>
                  updateSettings({
                    dataSaverEnabled: v,
                    videoQuality: v ? 'Hemat Data' : 'Otomatis',
                  })
                }
              />
              <div className="px-4 py-3.5 space-y-1.5">
                <label className="text-sm font-medium text-white flex items-center gap-2">
                  <Wifi className="w-4 h-4 text-cyan-300" />
                  <span>{pickText(lang, 'Penggunaan Data Seluler', 'Cellular Data Usage')}</span>
                </label>
                <select
                  value={settings.cellularDataUsage}
                  onChange={(e) =>
                    updateSettings({
                      cellularDataUsage: e.target.value as 'optimal' | 'data_saver' | 'wifi_only',
                    })
                  }
                  className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
                >
                  <option value="optimal">{pickText(lang, 'Optimal', 'Optimal')}</option>
                  <option value="data_saver">{pickText(lang, 'Hemat Kuota', 'Low Data')}</option>
                  <option value="wifi_only">{pickText(lang, 'Wi-Fi Saja', 'Wi-Fi Only')}</option>
                </select>
              </div>
              <ToggleRow
                label={pickText(lang, 'Unduh Hanya via Wi-Fi', 'Download Only via Wi-Fi')}
                description={pickText(
                  lang,
                  'Tunda unduhan media besar hingga perangkat terhubung ke Wi-Fi.',
                  'Wait for Wi-Fi before downloading large offline media files.'
                )}
                value={settings.wifiOnlyDownload}
                onChange={(v) => updateSettings({ wifiOnlyDownload: v })}
              />
              <ToggleRow
                label={pickText(lang, 'Simpan Thumbnail Ringan', 'Save Lightweight Thumbnails')}
                description={pickText(
                  lang,
                  'Optimalkan konsumsi memori untuk perangkat RAM 2 GB – 4 GB.',
                  'Optimize RAM & disk usage for 2 GB – 4 GB mobile devices.'
                )}
                value={settings.saveOfflineThumbnails}
                onChange={(v) => updateSettings({ saveOfflineThumbnails: v })}
              />
            </section>

            {/* Cache & Storage Usage */}
            <section className="border-b border-white/[0.12]">
              <div className="px-4 pt-4 pb-2 flex items-center justify-between">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-violet-300" />
                  <span>{pickText(lang, 'Rincian Penyimpanan & Cache', 'Storage & Cache Breakdown')}</span>
                </h3>
                <span className="font-mono-num text-xs font-bold text-violet-300">
                  {(storageInfo.totalKb / 1024).toFixed(2)} MB
                </span>
              </div>

              <div className="grid grid-cols-3 divide-x divide-white/[0.12] border-y border-white/[0.10] text-xs">
                <div className="px-4 py-3.5 text-center">
                  <p className="font-mono-num text-base font-bold text-white">
                    {storageInfo.cacheKb}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Cache (KB)</p>
                </div>
                <div className="px-4 py-3.5 text-center">
                  <p className="font-mono-num text-base font-bold text-white">
                    {storageInfo.mediaKb}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{pickText(lang, 'Media (KB)', 'Media (KB)')}</p>
                </div>
                <div className="px-4 py-3.5 text-center">
                  <p className="font-mono-num text-base font-bold text-white">
                    {storageInfo.settingsKb}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{pickText(lang, 'Pengaturan (KB)', 'Settings (KB)')}</p>
                </div>
              </div>

              <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={async () => {
                    await clearAppCache();
                    const updated = await getStorageUsageBreakdown();
                    setStorageInfo(updated);
                  }}
                  className="min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{pickText(lang, 'Hapus Cache Aplikasi', 'Clear App Cache')}</span>
                </button>
                <button
                  type="button"
                  onClick={downloadPersonalDataJson}
                  className="min-h-[44px] rounded-md border border-white/[0.18] hover:bg-white/[0.04] text-xs font-semibold text-white flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 text-emerald-300" />
                  <span>{pickText(lang, 'Ekspor Data Pribadi', 'Export Personal Data')}</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* 8. ABOUT JIVLAY */}
        {screen === 'settings-about' && (
          <div>
            <section className="px-4 py-6 text-center space-y-3 border-b border-white/[0.12]">
              <JivlayLogo size="md" />
              <h2 className="font-display text-lg font-bold text-white">
                JIVLAY · v{APP_VERSION_INFO.version}
              </h2>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-xl mx-auto">
                {pickText(
                  lang,
                  'JIVLAY adalah platform aplikasi modern yang menggabungkan Beranda Sosial, Video Pendek 60 detik, Siaran LIVE, serta layanan JIVLAY Customer & Partner Mobility dalam satu pengalaman yang cepat, aman, dan transparan.',
                  'JIVLAY is a modern ecosystem uniting Social Home, 60-second Short Video, LIVE broadcasts, and Customer & Partner Mobility in one fast, safety-first experience.',
                  'JIVLAY هي منصة حديثة تجمع بين الخلاصة الاجتماعية والفيديوهات القصيرة والبث المباشر وخدمات التنقل للعميل والسائق في تجربة واحدة سريعة وآمنة.'
                )}
              </p>
              <p className="text-[11px] font-mono-num text-slate-400">
                Build {APP_VERSION_INFO.buildNumber} · {APP_VERSION_INFO.developerName}
              </p>
            </section>

            <section className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
              <button
                type="button"
                onClick={() => navigate({ screen: 'settings-guidelines' })}
                className="w-full min-h-[52px] px-4 flex items-center justify-between hover:bg-white/[0.03] text-left"
              >
                <span className="text-sm font-medium text-white">
                  {pickText(lang, 'Panduan Komunitas (30 Pasal)', 'Community Guidelines (30 Sections)')}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'settings-legal' })}
                className="w-full min-h-[52px] px-4 flex items-center justify-between hover:bg-white/[0.03] text-left"
              >
                <span className="text-sm font-medium text-white">
                  {pickText(lang, 'Hukum, Lisensi & Kebijakan Resmi', 'Legal, Licenses & Official Policies')}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ screen: 'settings-developer-info' })}
                className="w-full min-h-[52px] px-4 flex items-center justify-between hover:bg-white/[0.03] text-left"
              >
                <span className="text-sm font-medium text-white">
                  {pickText(lang, 'Informasi Pengembang & Kontak Resmi', 'Developer Info & Official Contacts')}
                </span>
                <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            </section>
          </div>
        )}
      </div>

      {/* Sub-screen Language Picker Modal */}
      <ModalSheet
        open={subLangPickerOpen}
        title="Pilih Bahasa"
        onClose={() => setSubLangPickerOpen(false)}
      >
        <div className="space-y-2">
          {(
            [
              { id: 'id' as const, label: 'Indonesia', sub: 'Bahasa Indonesia (ID)', toast: 'Bahasa aplikasi diubah ke Indonesia' },
              { id: 'en' as const, label: 'Inggris', sub: 'Bahasa Inggris (EN)', toast: 'Bahasa aplikasi diubah ke Inggris' },
              { id: 'ar' as const, label: 'Arab', sub: 'Bahasa Arab (AR)', toast: 'Bahasa aplikasi diubah ke Arab' },
            ]
          ).map((item) => {
            const active = settings.language === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  updateSettings({ language: item.id, autoDetectLanguage: false });
                  showToast(item.toast);
                  setSubLangPickerOpen(false);
                }}
                className={`w-full min-h-[56px] px-5 py-3 rounded-full flex items-center justify-between gap-3 text-left transition-transform active:scale-[0.98] ${
                  active
                    ? 'jivlay-apply-pill jivlay-keep-light-text'
                    : 'jivlay-pill'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-bold leading-snug ${active ? 'text-white' : 'text-white'}`}>
                    {item.label}
                  </p>
                  <p className={`text-[11px] leading-snug mt-0.5 ${active ? 'text-white/90' : 'text-slate-300'}`}>
                    {item.sub}
                  </p>
                </div>
                {active && <CheckCircle2 className="w-5 h-5 text-white shrink-0" />}
              </button>
            );
          })}
        </div>
      </ModalSheet>

      {/* Account Verification Modal */}
      <ModalSheet
        open={verifyOpen}
        title={pickText(lang, 'Verifikasi Akun Resmi JIVLAY', 'JIVLAY Account Verification')}
        onClose={() => setVerifyOpen(false)}
        footer={
          <button
            type="button"
            onClick={() => {
              if (!verifyFullName.trim() || !verifyDocHint.trim()) {
                showToast(
                  pickText(
                    lang,
                    'Lengkapi nama resmi dan referensi dokumen verifikasi',
                    'Please provide your legal name and verification document reference'
                  )
                );
                return;
              }
              submitAccountVerification({
                fullName: verifyFullName,
                category: verifyCat,
                documentHint: verifyDocHint,
              });
              setVerifyOpen(false);
            }}
            className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white"
          >
            {pickText(lang, 'Kirim Pengajuan Verifikasi', 'Submit Verification Request')}
          </button>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">
            {pickText(
              lang,
              'Verifikasi identitas membantu melindungi kreator dan tokoh publik dari peniruan akun.',
              'Identity verification helps protect creators and public figures from impersonation.',
              'يساعد توثيق الهوية في حماية صنّاع المحتوى والشخصيات العامة من الانتحال.'
            )}
          </p>
          <input
            type="text"
            value={verifyFullName}
            onChange={(e) => setVerifyFullName(e.target.value)}
            placeholder={pickText(lang, 'Nama lengkap sesuai identitas resmi', 'Full legal name', 'الاسم الكامل حسب الهوية الرسمية')}
            className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
          />
          <select
            value={verifyCat}
            onChange={(e) => setVerifyCat(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white"
          >
            <option value="Kreator & Figur Publik">
              {pickText(lang, 'Kreator & Figur Publik', 'Creator & Public Figure', 'صانع محتوى وشخصية عامة')}
            </option>
            <option value="Organisasi / Media">
              {pickText(lang, 'Organisasi / Media', 'Organization / Media', 'منظمة / إعلام')}
            </option>
          </select>
          <input
            type="text"
            value={verifyDocHint}
            onChange={(e) => setVerifyDocHint(e.target.value)}
            placeholder={pickText(
              lang,
              'Nomor referensi KTP / Paspor / NIB (disensor aman)',
              'ID / Passport / Business reference number'
            )}
            className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-white/[0.18] text-sm text-white"
          />
        </div>
      </ModalSheet>

      {/* Interactive Security Checkup Modal */}
      <ModalSheet
        open={checkupOpen}
        title={pickText(lang, 'Pemeriksaan Keamanan Interaktif', 'Interactive Security Checkup')}
        onClose={() => setCheckupOpen(false)}
      >
        <div className="divide-y divide-white/[0.10] -mx-4 border-y border-white/[0.12]">
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">
                {pickText(lang, '1. Autentikasi Dua Faktor (2FA)', '1. Two-Factor Authentication')}
              </p>
              <p className="text-[11px] text-slate-400">
                {settings.twoFactorUiEnabled
                  ? pickText(lang, 'Sudah aktif', 'Active')
                  : pickText(lang, 'Belum aktif (Disarankan)', 'Not enabled (Recommended)')}
              </p>
            </div>
            {!settings.twoFactorUiEnabled && (
              <button
                type="button"
                onClick={() => setupTwoFactorAuth(true, settings.twoFactorMethod)}
                className="min-h-[34px] px-3 rounded-md bg-violet-700 text-[11px] font-semibold text-white"
              >
                {pickText(lang, 'Aktifkan', 'Enable')}
              </button>
            )}
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">
                {pickText(lang, '2. Peringatan Login Baru', '2. New Login Alerts')}
              </p>
              <p className="text-[11px] text-slate-400">
                {settings.newLoginAlerts
                  ? pickText(lang, 'Aktif', 'Active')
                  : pickText(lang, 'Nonaktif', 'Inactive')}
              </p>
            </div>
            {!settings.newLoginAlerts && (
              <button
                type="button"
                onClick={() => updateSettings({ newLoginAlerts: true })}
                className="min-h-[34px] px-3 rounded-md bg-violet-700 text-[11px] font-semibold text-white"
              >
                {pickText(lang, 'Aktifkan', 'Enable')}
              </button>
            )}
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">
                {pickText(lang, '3. Tinjau Perangkat Aktif', '3. Review Active Devices')}
              </p>
              <p className="text-[11px] text-slate-400">
                {deviceSessions.length} {pickText(lang, 'perangkat terhubung', 'connected devices')}
              </p>
            </div>
            {deviceSessions.length > 1 && (
              <button
                type="button"
                onClick={logoutOtherDevices}
                className="min-h-[34px] px-3 rounded-md border border-rose-400/50 text-[11px] font-semibold text-rose-200"
              >
                {pickText(lang, 'Bersihkan', 'Log Out Others')}
              </button>
            )}
          </div>
        </div>
      </ModalSheet>

      {/* Double-Confirmed Permanent Deletion Modal */}
      <ModalSheet
        open={deleteModalOpen}
        title={pickText(lang, 'Hapus Akun Secara Permanen', 'Delete Account Permanently')}
        onClose={() => setDeleteModalOpen(false)}
        footer={
          <button
            type="button"
            disabled={
              deleteConfirmText.trim().toUpperCase() !== 'HAPUS' &&
              deleteConfirmText.trim().toUpperCase() !== 'DELETE'
            }
            onClick={async () => {
              setDeleteModalOpen(false);
              await deleteAccountPermanently();
            }}
            className="w-full min-h-[44px] rounded-md bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-sm font-bold text-white"
          >
            {pickText(lang, 'Konfirmasi Hapus Permanen', 'Confirm Permanent Deletion')}
          </button>
        }
      >
        <div className="space-y-3">
          <div className="border-l-2 border-rose-400 pl-3 py-1 flex items-start gap-2.5 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              {pickText(
                lang,
                'Tindakan ini tidak dapat dibatalkan. Profil, preferensi tersimpan, dan sesi akun Anda akan dihapus permanen. Ketik HAPUS atau DELETE untuk melanjutkan.',
                'This action is irreversible. Your profile, preferences, and account session will be permanently erased. Type DELETE or HAPUS to confirm.'
              )}
            </p>
          </div>
          <input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="HAPUS / DELETE"
            className="w-full min-h-[42px] px-3 rounded-md bg-transparent border border-rose-400/50 text-sm text-white uppercase"
          />
        </div>
      </ModalSheet>
    </div>
  );
};

