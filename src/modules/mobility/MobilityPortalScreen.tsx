import React from 'react';
import {
  ArrowRight,
  Navigation,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AuroraHelmet3DIcon, AuroraRider3DIcon } from '../../components/shared/AuroraNavIcons';
import { UserModeSwitcherCard } from '../../components/shared/UserModeSwitcherCard';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';

export const MobilityPortalScreen: React.FC = () => {
  const {
    navigate,
    driverProfile,
    activeDriverOrder,
    firebaseConfigured,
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
      {/* Transparent Floating Top Bar */}
      <header className="absolute top-0 left-0 right-0 z-30 pt-safe pl-safe pr-safe bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]">
            <AuroraRider3DIcon active className="w-7 h-7 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
                JIVLAY Rider
              </h1>
              <p className="text-[11px] text-slate-200/85 truncate">
                {pickText(lang, 'Portal Mitra Driver', 'Driver Partner Portal', 'بوابة السائقين')} ·{' '}
                {pickText(lang, 'Mode LIVE', 'LIVE Mode', 'وضع مباشر')}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 lg:pb-10 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-6">
          {/* Editorial Intro */}
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {pickText(lang, 'Pusat Layanan', 'Service Hub', 'مركز خدمات')}{' '}
              <span className="aurora-text">JIVLAY Rider</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Kelola operasional Mitra Driver secara penuh: verifikasi dokumen, terima pesanan, navigasi GPS, dan pantau pendapatan.',
                'Manage your Driver Partner operations: document verification, incoming orders, GPS navigation, and earnings.',
                'أدر عملياتك كسائق شريك: توثيق المستندات، قبول الطلبات، الملاحة، ومتابعة الأرباح.'
              )}
            </p>
          </div>

          <UserModeSwitcherCard />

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
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500/30 via-violet-500/25 to-blue-500/30 border border-white/20 shadow-[0_12px_30px_rgba(236,72,153,0.3)] flex items-center justify-center transition-transform duration-300 group-hover:[transform:translateZ(18px)_rotateY(8deg)]">
                  <AuroraHelmet3DIcon active className="w-11 h-11" />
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
                  {pickText(lang, 'DRIVER', 'DRIVER', 'السائق')}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {pickText(
                    lang,
                    'Dashboard Mitra Driver, pendaftaran & verifikasi dokumen, terima pesanan real-time, navigasi GPS, chat, dan pendapatan.',
                    'Driver Partner dashboard, registration & document review, real-time order dispatch, GPS navigation, chat, and earnings.',
                    'لوحة السائق الشريك، التسجيل وتوثيق المستندات، قبول الطلبات الفوري، الملاحة، المحادثة، والأرباح.'
                  )}
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                <span className="text-xs text-slate-400">
                  {activeDriverOrder
                    ? `${pickText(lang, 'Aktif', 'Active', 'نشط')}: ${activeDriverOrder.customerName}`
                    : pickText(lang, 'Portal Mitra Pengemudi', 'Driver Partner Portal', 'بوابة السائقين')}
                </span>
                <span className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-pink-500 via-violet-600 to-blue-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_8px_22px_rgba(236,72,153,0.4)]">
                  <span>{pickText(lang, 'Buka Driver', 'Open Driver', 'فتح لوحة السائق')}</span>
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
                  {pickText(lang, 'Status Mitra Driver', 'Driver Partner Status', 'حالة السائق الشريك')}
                </p>
                <p className="text-slate-400 leading-relaxed">
                  {pickText(
                    lang,
                    'Peran Driver hanya menerima pesanan setelah verifikasi dokumen disetujui dan status ONLINE aktif.',
                    'Driver accounts only receive orders after documents are approved and ONLINE status is active.',
                    'يستقبل حساب السائق الطلبات فقط بعد اعتماد المستندات وتفعيل حالة متصل.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-white">
                  {firebaseConfigured
                    ? pickText(lang, 'Terhubung Firebase Firestore', 'Connected to Firebase Firestore', 'متصل بقاعدة بيانات Firebase Firestore')
                    : pickText(lang, 'Firebase Belum Siap', 'Firebase Not Ready', 'Firebase غير جاهز')}
                </p>
                <p className="text-slate-400 leading-relaxed">
                  {firebaseConfigured
                    ? pickText(
                        lang,
                        'Data Driver, Customer, Order, Verifikasi, dan Chat disinkronkan langsung ke koleksi Firestore.',
                        'Driver, Customer, Order, Verification, and Chat data sync directly to Firestore collections.',
                        'تتم مزامنة بيانات السائق والعميل والطلبات والتوثيق والمحادثة مباشرة مع Firestore.'
                      )
                    : pickText(
                        lang,
                        'Konfigurasi Firebase belum ditemukan.',
                        'Firebase configuration not found.',
                        'لم يتم العثور على إعدادات Firebase.'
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
                      'Perjalanan Driver Sedang Berjalan',
                      'Active Driver Trip',
                      'رحلة السائق جارية الآن'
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
