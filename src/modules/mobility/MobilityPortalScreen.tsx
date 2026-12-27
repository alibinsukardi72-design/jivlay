import React from 'react';
import {
  ArrowRight,
  Navigation,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AuroraHelmet3DIcon } from '../../components/shared/AuroraNavIcons';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';

export const MobilityPortalScreen: React.FC = () => {
  const {
    navigate,
    driverProfile,
    activeDriverOrder,
    settings,
  } = useApp();
  const lang = settings.language;

  const verificationLabel = {
    unregistered: pickText(lang, 'Belum Terdaftar', 'Not Registered', 'غير مسجل'),
    pending: pickText(lang, 'Menunggu Verifikasi', 'Pending Review', 'قيد المراجعة'),
    approved: driverProfile.isOnline
      ? pickText(lang, 'Disetujui · ONLINE', 'Approved · ONLINE', 'معتمد · متصل')
      : pickText(lang, 'Disetujui · OFFLINE', 'Approved · OFFLINE', 'معتمد · غير متصل'),
    rejected: pickText(lang, 'Perlu Perbaikan Dokumen', 'Needs Document Update', 'يتطلب تحديث المستندات'),
  }[driverProfile.verificationStatus];

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Unified Floating Pill Top Bar */}
      <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full min-h-[48px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 max-w-full pointer-events-auto jivlay-pill px-3.5 py-1.5">
            <AuroraHelmet3DIcon active className="w-7 h-7 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base font-bold text-white truncate leading-tight">
                JIVLAY Partner
              </h1>
              <p className="text-[11px] text-violet-100/75 truncate leading-tight">
                {pickText(lang, 'Portal Partner', 'Partner Portal', 'بوابة الشركاء')}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+4.75rem)] pb-[calc(var(--safe-bottom,0px)+2rem)] lg:pb-10 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-6">
          {/* Editorial Intro */}
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {pickText(lang, 'Pusat Layanan', 'Service Hub', 'مركز خدمات')}{' '}
              <span className="aurora-text">JIVLAY Partner</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Kelola operasional Partner secara penuh: verifikasi dokumen, terima pesanan, navigasi GPS, dan pantau pendapatan.',
                'Manage your Partner operations: document verification, incoming orders, GPS navigation, and earnings.',
                'أدر عملياتك كسائق شريك: توثيق المستندات، قبول الطلبات، الملاحة، ومتابعة الأرباح.'
              )}
            </p>
          </div>

          {/* Dedicated Driver Portal Card */}
          <div className="[perspective:1200px]">
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver' })}
              className="group relative w-full rounded-3xl crystal-glass aurora-border-glow p-5 sm:p-6 text-start flex flex-col justify-between min-h-[240px] sm:min-h-[260px] overflow-hidden transition-all duration-300 [transform-style:preserve-3d] hover:-translate-y-1 active:scale-[0.985]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br from-pink-500/30 via-violet-500/25 to-blue-500/25 blur-2xl group-hover:scale-110 transition-transform duration-500"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-12 w-40 h-40 rounded-full bg-gradient-to-tr from-blue-500/25 to-cyan-400/20 blur-2xl"
              />

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-500/35 via-violet-500/30 to-blue-500/35 border border-white/25 shadow-[0_12px_30px_rgba(236,72,153,0.35)] flex items-center justify-center overflow-hidden transition-transform duration-300 group-hover:[transform:translateZ(18px)_rotateY(8deg)]">
                  <AuroraHelmet3DIcon active className="w-full h-full" />
                </div>

                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    driverProfile.verificationStatus === 'approved'
                      ? driverProfile.isOnline
                        ? 'text-emerald-300'
                        : 'text-cyan-200'
                      : 'text-pink-200'
                  }`}
                >
                  {verificationLabel}
                </span>
              </div>

              <div className="relative z-10 space-y-2 my-5">
                <h3 className="font-display text-2xl font-bold text-white tracking-tight">
                  {pickText(lang, 'PARTNER', 'PARTNER', 'الشريك')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {pickText(
                    lang,
                    'Dashboard Partner, pendaftaran & verifikasi dokumen, terima pesanan langsung, navigasi GPS, chat, dan pendapatan.',
                    'Partner dashboard, registration & document review, live order dispatch, GPS navigation, chat, and earnings.',
                    'لوحة الشريك الشريك، التسجيل وتوثيق المستندات، قبول الطلبات الفوري، الملاحة، المحادثة، والأرباح.'
                  )}
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                <span className="text-xs text-slate-400">
                  {activeDriverOrder
                    ? `${pickText(lang, 'Aktif', 'Active', 'نشط')}: ${activeDriverOrder.customerName}`
                    : pickText(lang, 'Portal Partner', 'Partner Portal', 'بوابة الشركاء')}
                </span>
                <span className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-pink-500 via-violet-600 to-blue-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_8px_22px_rgba(236,72,153,0.4)]">
                  <span>{pickText(lang, 'Buka Partner', 'Open Partner', 'فتح لوحة الشريك')}</span>
                  <ArrowRight className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                </span>
              </div>
            </button>
          </div>

          {/* Driver Operational Status Notice */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-white">
                  {pickText(lang, 'Status Partner', 'Partner Status', 'حالة الشريك')}
                </p>
                <p className="text-slate-400 leading-relaxed">
                  {pickText(
                    lang,
                    'Peran Partner hanya menerima pesanan setelah verifikasi dokumen disetujui dan status ONLINE aktif.',
                    'Partner accounts only receive orders after documents are approved and ONLINE status is active.',
                    'يستقبل حساب الشريك الطلبات فقط بعد اعتماد المستندات وتفعيل حالة متصل.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-white">
                  {pickText(lang, 'Keamanan & Privasi', 'Security & Privacy', 'الأمان والخصوصية')}
                </p>
                <p className="text-slate-400 leading-relaxed">
                  {pickText(
                    lang,
                    'Data perjalanan, verifikasi, dan akun Anda terlindungi dengan baik.',
                    'Your trip details, verification, and account data are securely protected.',
                    'بيانات رحلاتك وتوثيقك وحسابك محمية بأمان.'
                  )}
                </p>
              </div>
            </div>
          </div>

          {activeDriverOrder && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-active' })}
              className="w-full rounded-2xl crystal-glass aurora-border-glow p-4 flex items-center justify-between gap-3 text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Navigation className="w-5 h-5 text-pink-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-pink-300">
                    {pickText(
                      lang,
                      'Perjalanan Partner Sedang Berjalan',
                      'Active Partner Trip',
                      'رحلة الشريك جارية الآن'
                    )}
                  </p>
                  <p className="text-sm font-bold text-white truncate">
                    {activeDriverOrder.customerName} · {activeDriverOrder.pickupLabel}
                  </p>
                </div>
              </div>
              <span className="min-h-[38px] px-3.5 rounded-xl aurora-cta text-xs font-semibold text-white flex items-center shrink-0">
                {pickText(lang, 'Lanjutkan', 'Continue', 'متابعة')}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
