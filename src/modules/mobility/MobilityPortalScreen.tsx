import React from 'react';
import { ArrowLeft, Navigation } from 'lucide-react';
import { AuroraHelmet3DIcon } from '../../components/shared/AuroraNavIcons';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { PartnerVerificationFormSection } from './MobilityDriverModule';

export const MobilityPortalScreen: React.FC = () => {
  const {
    navigate,
    goBack,
    canGoBack,
    resetToRoute,
    activeDriverOrder,
    settings,
  } = useApp();
  const lang = settings.language;

  const handleBack = () => {
    if (canGoBack) {
      goBack();
    } else {
      resetToRoute({ screen: 'home' });
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-transparent">
      {/* Floating Semi-Transparent Pill Header with unified 44px back arrow */}
      <header className="shrink-0 z-30 pt-[calc(var(--safe-top,0px)+10px)] pb-3 px-3 sm:px-6 bg-transparent border-0 flex flex-col items-start gap-2">
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <button
            type="button"
            onClick={handleBack}
            aria-label={pickText(lang, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
            className="jivlay-back-btn shrink-0"
          >
            <ArrowLeft className={`w-5 h-5 shrink-0 ${lang === 'ar' ? 'rotate-180' : ''}`} />
          </button>
          <AuroraHelmet3DIcon active className="w-8 h-8 shrink-0" />
          <h1 className="jivlay-pill jivlay-keep-light-text inline-flex items-center justify-center rounded-full px-5 py-1.5 font-display text-[20px] font-bold text-white leading-tight whitespace-nowrap shrink-0">
            Dasbor Partner
          </h1>
        </div>
        <p className="w-full text-[18px] font-semibold text-white/95 leading-snug jivlay-text-shadow-strong">
          {pickText(
            lang,
            'Kelola dokumen, pesanan, navigasi, dan pendapatan Partner.',
            'Manage Partner documents, orders, navigation, and earnings.',
            'أدر مستنداتك وطلباتك والملاحة والأرباح كشريك.'
          )}
        </p>
      </header>

      <div className="scroll-area flex-1 min-h-0 w-full pb-[calc(var(--safe-bottom,0px)+1rem)] lg:pb-10 bg-transparent">
        <div className="w-full max-w-3xl mx-auto">
          <PartnerVerificationFormSection />

          {activeDriverOrder && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-active' })}
              className="w-full px-4 sm:px-6 py-4 flex items-center justify-between gap-3 text-start bg-transparent hover:bg-white/[0.04] transition-colors"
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
