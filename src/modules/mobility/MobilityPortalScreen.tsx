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
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#080a1c]">
      {/* Clean Single-Row Capsule Header (no overlapping duplicate titles) */}
      <header className="shrink-0 z-30 pt-[calc(var(--safe-top,0px)+12px)] pb-3 px-4 sm:px-6 jivlay-topbar border-b border-white/[0.12] flex flex-col items-start gap-2">
        <div className="flex items-center gap-2.5 min-w-0 max-w-full">
          <AuroraHelmet3DIcon active className="w-8 h-8 shrink-0" />
          <h1 className="jivlay-apply-pill jivlay-keep-light-text inline-flex items-center justify-center rounded-full px-5 py-1.5 font-display text-[17px] sm:text-[18px] font-bold text-white leading-tight whitespace-nowrap shrink-0">
            Dasbor Partner
          </h1>
        </div>
        <p className="w-full text-[15px] font-medium text-slate-300 leading-snug truncate">
          {pickText(
            lang,
            'Kelola dokumen, pesanan, navigasi, dan pendapatan Partner.',
            'Manage Partner documents, orders, navigation, and earnings.',
            'أدر مستنداتك وطلباتك والملاحة والأرباح كشريك.'
          )}
        </p>
      </header>

      <div className="scroll-area flex-1 min-h-0 w-full pb-[calc(var(--safe-bottom,0px)+1.5rem)] lg:pb-10 bg-[#080a1c]">
        <div className="w-full divide-y divide-white/[0.10]">
          {/* Dedicated Driver Portal Row */}
          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-driver' })}
            className="w-full px-4 sm:px-6 py-5 text-start flex flex-col gap-4 bg-[#080a1c] hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-14 h-14 rounded-full border border-white/[0.14] bg-[#080a1c] flex items-center justify-center overflow-hidden shrink-0">
                <AuroraHelmet3DIcon active className="w-full h-full" />
              </div>

              <span
                className={`text-xs font-medium text-end break-words ${
                  driverProfile.verificationStatus === 'approved'
                    ? driverProfile.isOnline
                      ? 'text-emerald-300'
                      : 'text-cyan-300'
                    : 'text-pink-300'
                }`}
              >
                {verificationLabel}
              </span>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display text-lg font-bold text-white tracking-tight">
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

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
              <span className="text-xs text-slate-400 break-words">
                {activeDriverOrder
                  ? `${pickText(lang, 'Aktif', 'Active', 'نشط')}: ${activeDriverOrder.customerName}`
                  : pickText(lang, 'Siap menerima pesanan', 'Ready to take orders', 'جاهز لاستقبال الطلبات')}
              </span>
              <span className="min-h-[44px] px-6 rounded-full jivlay-apply-pill jivlay-keep-light-text text-sm font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-transform active:scale-[0.98]">
                <span>{pickText(lang, 'Buka Partner', 'Open Partner', 'فتح لوحة الشريك')}</span>
                <ArrowRight className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </span>
            </div>
          </button>

          {/* Driver Operational Status Notice */}
          <div className="divide-y divide-white/[0.10] sm:divide-y-0 sm:grid sm:grid-cols-2 sm:divide-x text-xs">
            <div className="px-4 sm:px-6 py-4 flex items-start gap-3">
              <UserCheck className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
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
            <div className="px-4 sm:px-6 py-4 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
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
              className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-3 text-start bg-[#080a1c] hover:bg-white/[0.03] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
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
                  <p className="text-sm font-bold text-white break-words">
                    {activeDriverOrder.customerName} · {activeDriverOrder.pickupLabel}
                  </p>
                </div>
              </div>
              <span className="min-h-[40px] px-5 rounded-full jivlay-apply-pill jivlay-keep-light-text text-sm font-bold text-white flex items-center shrink-0">
                {pickText(lang, 'Lanjutkan', 'Continue', 'متابعة')}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
