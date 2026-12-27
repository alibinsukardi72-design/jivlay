import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  X,
} from 'lucide-react';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { AppLanguage, MainTab, UserProfile } from '../../types/jivlay';
import {
  AuroraCustomerCrown3DIcon,
  AuroraHelmet3DIcon,
  AuroraHome3DIcon,
  AuroraIconProps,
  AuroraProfile3DIcon,
  AuroraVideo3DIcon,
} from './AuroraNavIcons';

export const GlobalAuroraBackground: React.FC = () => (
  <div
    aria-hidden="true"
    className="fixed inset-0 w-[100vw] h-[100dvh] min-w-[100vw] min-h-[100dvh] pointer-events-none z-0 overflow-hidden aurora-global-bg"
  >
    {/* Harmonious Aurora Rainbow Silk Ribbons */}
    <div
      className="absolute -top-[22%] -left-[18%] w-[75vw] h-[75vw] max-w-[900px] max-h-[900px] rounded-full blur-[90px] opacity-45"
      style={{
        background:
          'radial-gradient(circle, rgba(56,189,248,0.48) 0%, rgba(59,130,246,0.28) 45%, transparent 72%)',
      }}
    />
    <div
      className="absolute top-[10%] right-[-16%] w-[70vw] h-[70vw] max-w-[820px] max-h-[820px] rounded-full blur-[95px] opacity-40"
      style={{
        background:
          'radial-gradient(circle, rgba(16,185,129,0.34) 0%, rgba(139,92,246,0.34) 48%, transparent 74%)',
      }}
    />
    <div
      className="absolute -bottom-[24%] left-[12%] w-[80vw] h-[75vw] max-w-[920px] max-h-[860px] rounded-full blur-[95px] opacity-45"
      style={{
        background:
          'radial-gradient(circle, rgba(236,72,153,0.42) 0%, rgba(168,85,247,0.28) 46%, rgba(245,158,11,0.16) 72%, transparent 82%)',
      }}
    />
  </div>
);

export const JivlayLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showWordmark?: boolean }> = ({
  size = 'md',
  showWordmark = true,
}) => {
  const iconDims =
    size === 'lg'
      ? 'w-20 h-20 sm:w-24 sm:h-24 rounded-3xl'
      : size === 'md'
        ? 'w-10 h-10 rounded-xl'
        : 'w-8 h-8 rounded-lg';
  const textClass =
    size === 'lg'
      ? 'text-3xl tracking-[0.18em]'
      : size === 'md'
        ? 'text-lg tracking-[0.14em]'
        : 'text-sm tracking-[0.12em]';
  const gradId = React.useId();

  return (
    <div className="inline-flex items-center gap-2.5 select-none shrink-0">
      <span
        className={`relative ${iconDims} inline-flex items-center justify-center shrink-0 overflow-hidden bg-gradient-to-br from-[#0e0826] via-[#1c0f42] to-[#2e1052] border border-fuchsia-400/45 shadow-[0_0_18px_rgba(168,85,247,0.38)]`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="w-[82%] h-[82%]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id={gradId} x1="6" y1="54" x2="58" y2="10" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7C3AED" />
              <stop offset="50%" stopColor="#C026D3" />
              <stop offset="100%" stopColor="#F472B6" />
            </linearGradient>
          </defs>
          <path
            d="M10 38C20 35 28 24 39 11C41 8.8 45 9.6 45 12.6C45 19.2 41 25.5 34.5 30.2C42.2 28.4 49 24.4 55 18C56.4 16.5 58.6 18 57.9 19.9C54 30.8 45.2 38.8 33.4 41.2C25.6 42.8 18 42.8 10 38Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M8 46.5C18.5 46.5 29.8 45 40.5 41.6C35 48.8 26.8 53.2 16.8 53.8C13.2 54 9.5 51.8 8 46.5Z"
            fill="#E879F9"
            fillOpacity="0.9"
          />
          <rect x="6" y="19" width="14" height="3.2" rx="1.6" fill="#A78BFA" fillOpacity="0.82" />
          <rect x="10" y="25.5" width="11" height="2.8" rx="1.4" fill="#F472B6" fillOpacity="0.78" />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={`font-display font-extrabold bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent ${textClass} whitespace-nowrap`}
        >
          JIVLAY
        </span>
      )}
    </div>
  );
};

export const Avatar: React.FC<{
  user?: Pick<UserProfile, 'name' | 'initials' | 'avatarUrl' | 'accentGradient'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ user, size = 'md', className = '' }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const sizeClass = {
    xs: 'w-7 h-7 text-[10px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-20 h-20 text-xl',
  }[size];

  const grad = user?.accentGradient ?? 'from-blue-500 via-violet-500 to-pink-500';
  const initials = user?.initials ?? 'JV';
  const avatarSrc = (user?.avatarUrl ?? '').trim();

  if (avatarSrc && failedUrl !== avatarSrc) {
    return (
      <img
        key={avatarSrc}
        src={avatarSrc}
        alt={user?.name ?? 'Avatar'}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(avatarSrc)}
        className={`${sizeClass} rounded-full object-cover ring-1 ring-white/20 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br ${grad} flex items-center justify-center font-display font-semibold text-white ring-1 ring-white/25 shrink-0 select-none ${className}`}
      aria-label={user?.name ?? 'Avatar'}
    >
      {initials}
    </div>
  );
};

export const SmartImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  eager?: boolean;
}> = ({ src, alt, className = '', fallbackLabel, eager = false }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={fallbackLabel ?? alt}
        className={`flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#1b0f3f] via-[#2d1358] to-[#3f1459] text-white p-3 select-none ${className}`}
      >
        <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-pink-600 flex items-center justify-center font-display font-extrabold text-xl text-white shadow-lg border border-fuchsia-300/40">
          J
        </span>
        {(fallbackLabel ?? alt) && (
          <span className="text-[11px] text-center text-violet-100/80 line-clamp-1 max-w-full">
            {fallbackLabel ?? alt}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const TopBar: React.FC<{
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  transparent?: boolean;
  variant?: 'default' | 'floating-pill';
}> = ({ title, subtitle, onBack, rightSlot, variant = 'default' }) => {
  const { goBack, settings } = useApp();

  if (variant === 'floating-pill') {
    return (
      <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 px-3 sm:px-5 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] w-full pointer-events-none">
        <div className="pointer-events-auto flex items-center justify-between gap-2.5 min-h-[48px] px-2 sm:px-3 py-1 w-full jivlay-pill">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack ?? goBack}
              aria-label={pickText(settings.language, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
              className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.16] active:scale-95 flex items-center justify-center text-white transition-all shrink-0"
            >
              <ArrowLeft className={`w-5 h-5 shrink-0 ${settings.language === 'ar' ? 'rotate-180' : ''}`} />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-sm sm:text-base font-bold text-white truncate leading-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[11px] text-violet-100/80 truncate leading-tight">{subtitle}</p>
              )}
            </div>
          </div>
          {rightSlot && (
            <div className="flex items-center gap-1.5 shrink-0">
              {rightSlot}
            </div>
          )}
        </div>
      </header>
    );
  }

  return (
    <header className="absolute top-0 left-0 right-0 z-30 pt-[calc(var(--safe-top,0px)+0.5rem)] pb-2 pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] sm:px-5 w-full bg-transparent border-0 shadow-none pointer-events-none">
      <div className="flex items-center justify-between gap-2 min-h-[48px] w-full max-w-full min-w-0">
        <div className="flex items-center gap-1.5 min-w-0 max-w-full pointer-events-auto jivlay-pill pl-1 pr-3.5 py-1">
          <button
            type="button"
            onClick={onBack ?? goBack}
            aria-label={pickText(settings.language, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
            className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] active:scale-95 flex items-center justify-center text-white transition-all shrink-0"
          >
            <ArrowLeft className={`w-4.5 h-4.5 shrink-0 ${settings.language === 'ar' ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold text-white truncate leading-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[11px] text-violet-100/75 truncate leading-tight">{subtitle}</p>
            )}
          </div>
        </div>
        {rightSlot && (
          <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto jivlay-pill px-2 py-1 min-h-[44px]">
            {rightSlot}
          </div>
        )}
      </div>
    </header>
  );
};

let openOverlayCount = 0;
const overlayListeners = new Set<(hidden: boolean) => void>();

function pushBottomNavOverlay(): () => void {
  openOverlayCount += 1;
  overlayListeners.forEach((fn) => fn(true));
  return () => {
    openOverlayCount = Math.max(0, openOverlayCount - 1);
    if (openOverlayCount === 0) {
      overlayListeners.forEach((fn) => fn(false));
    }
  };
}

export function useHideBottomNav(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    return pushBottomNavOverlay();
  }, [active]);
}

export const ModalSheet: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, title, onClose, children, footer }) => {
  const { requestLeaveWithDirtyCheck, settings } = useApp();
  useHideBottomNav(open);
  if (!open) return null;

  const handleClose = () => {
    requestLeaveWithDirtyCheck(onClose);
  };

  const sheetNode = (
    <div
      className="fixed inset-0 w-full h-full z-50 flex items-end sm:items-center justify-center bg-[#07091b]/65 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl crystal-surface border border-white/15 shadow-2xl overflow-hidden pb-safe">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.10]">
          <h2 className="font-display text-base font-semibold text-white truncate pe-2">
            {title}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label={pickText(settings.language, 'Tutup modal', 'Close dialog', 'إغلاق النافذة')}
            className="min-w-[44px] min-h-[44px] -me-2 flex items-center justify-center rounded-xl text-slate-300 hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="scroll-area flex-1 px-5 py-4">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-white/[0.10] bg-white/[0.03]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(sheetNode, document.body) : sheetNode;
};

export const ConfirmDialogOverlay: React.FC = () => {
  const { confirmDialog, closeConfirmDialog, settings } = useApp();
  if (!confirmDialog) return null;

  return (
    <div
      className="fixed inset-0 w-full h-full z-[70] flex items-center justify-center bg-[#07091b]/70 backdrop-blur-md p-4"
      role="alertdialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl crystal-surface border border-white/15 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-white">
            {confirmDialog.title}
          </h3>
          <button
            type="button"
            onClick={closeConfirmDialog}
            aria-label={pickText(settings.language, 'Tutup konfirmasi', 'Close dialog', 'إغلاق التأكيد')}
            className="min-w-[36px] min-h-[36px] -mt-1 -me-1 flex items-center justify-center rounded-lg text-slate-400 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed">{confirmDialog.message}</p>
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={closeConfirmDialog}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/[0.08] transition-colors whitespace-nowrap"
          >
            {confirmDialog.cancelLabel ?? pickText(settings.language, 'Batal', 'Cancel', 'إلغاء')}
          </button>
          <button
            type="button"
            onClick={confirmDialog.onConfirm}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white aurora-cta transition-all whitespace-nowrap"
          >
            {confirmDialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ToastOverlay: React.FC = () => {
  const { toastMessage } = useApp();
  if (!toastMessage) return null;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] pt-safe pointer-events-none px-4 w-full max-w-md flex justify-center">
      <div className="px-4 py-2.5 rounded-xl crystal-surface aurora-border-glow text-xs sm:text-sm font-medium text-white shadow-xl text-center">
        {toastMessage}
      </div>
    </div>
  );
};

const NAV_ITEMS: {
  id: MainTab;
  labelId: string;
  labelEn: string;
  labelAr: string;
  icon: React.ComponentType<AuroraIconProps>;
}[] = [
  { id: 'home', labelId: 'Beranda', labelEn: 'Home', labelAr: 'الرئيسية', icon: AuroraHome3DIcon },
  { id: 'customer', labelId: 'Customer', labelEn: 'Customer', labelAr: 'العميل', icon: AuroraCustomerCrown3DIcon },
  { id: 'video', labelId: 'Video', labelEn: 'Video', labelAr: 'فيديو', icon: AuroraVideo3DIcon },
  { id: 'rider', labelId: 'Partner', labelEn: 'Partner', labelAr: 'الشريك', icon: AuroraHelmet3DIcon },
  { id: 'profile', labelId: 'Profil', labelEn: 'Profile', labelAr: 'الملف الشخصي', icon: AuroraProfile3DIcon },
];

const navLabel = (lang: AppLanguage, item: (typeof NAV_ITEMS)[number]) =>
  lang === 'en' ? item.labelEn : lang === 'ar' ? item.labelAr : item.labelId;

export const BottomNav: React.FC<{ translucent?: boolean }> = () => {
  const { activeMainTab, switchTab, settings } = useApp();
  const [hiddenByOverlay, setHiddenByOverlay] = useState<boolean>(() => openOverlayCount > 0);

  useEffect(() => {
    overlayListeners.add(setHiddenByOverlay);
    setHiddenByOverlay(openOverlayCount > 0);
    return () => {
      overlayListeners.delete(setHiddenByOverlay);
    };
  }, []);

  if (hiddenByOverlay) return null;

  return (
    <nav
      aria-label={pickText(settings.language, 'Navigasi Utama', 'Main Navigation', 'التنقل الرئيسي')}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-[calc(var(--safe-bottom,0px)+0.75rem)] pl-[calc(var(--safe-left,0px)+0.75rem)] pr-[calc(var(--safe-right,0px)+0.75rem)] pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto w-full max-w-[520px] jivlay-pill px-1.5 py-1.5 grid grid-cols-5 items-center gap-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeMainTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-w-0 min-h-[50px] px-0.5 rounded-full flex flex-col items-center justify-center gap-0.5 border-0 shadow-none select-none touch-manipulation transition-all duration-150 ease-out active:scale-95 focus-visible:outline-none ${
                active
                  ? 'bg-violet-500/25 ring-1 ring-violet-300/35'
                  : 'bg-transparent hover:bg-white/[0.06]'
              }`}
            >
              <Icon
                active={active}
                className={`${
                  item.id === 'customer' || item.id === 'rider' ? 'w-7 h-7' : 'w-6 h-6'
                } shrink-0 transition-transform duration-150 ease-out ${
                  active ? 'scale-105' : 'opacity-90'
                }`}
              />
              <span
                className={`text-[10px] leading-tight whitespace-nowrap truncate max-w-full ${
                  active ? 'font-bold text-white' : 'font-medium text-violet-100/80'
                }`}
              >
                {navLabel(settings.language, item)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const DesktopSidebar: React.FC = () => {
  const {
    activeMainTab,
    switchTab,
    currentUser,
    navigate,
    unreadMessagesCount,
    unreadNotificationsCount,
    settings,
  } = useApp();
  const lang = settings.language;

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 h-full border-e border-white/[0.12] bg-[#0b0e24]/45 backdrop-blur-2xl p-4 justify-between">
      <div className="space-y-6">
        <div className="px-2 pt-1">
          <JivlayLogo size="sm" />
        </div>

        <nav className="space-y-1" aria-label={pickText(lang, 'Menu Desktop', 'Desktop Menu', 'قائمة سطح المكتب')}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeMainTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all active:scale-[0.98] whitespace-nowrap ${
                  active
                    ? 'crystal-glass aurora-border-glow text-white'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Icon
                  active={active}
                  className={`${
                    item.id === 'customer' || item.id === 'rider' ? 'w-7 h-7' : 'w-6 h-6'
                  } shrink-0`}
                />
                <span>{navLabel(lang, item)}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-white/[0.08] space-y-1">
          <button
            type="button"
            onClick={() => navigate({ screen: 'messages' })}
            className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-sm text-slate-300 hover:bg-white/[0.05] transition-colors"
          >
            <span>{pickText(lang, 'Pesan', 'Messages', 'الرسائل')}</span>
            {unreadMessagesCount > 0 && (
              <span className="font-mono-num text-xs font-semibold text-pink-300">
                {unreadMessagesCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate({ screen: 'notifications' })}
            className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-sm text-slate-300 hover:bg-white/[0.05] transition-colors"
          >
            <span>{pickText(lang, 'Notifikasi', 'Notifications', 'الإشعارات')}</span>
            {unreadNotificationsCount > 0 && (
              <span className="font-mono-num text-xs font-semibold text-violet-300">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate({ screen: 'settings' })}
            className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-xl text-sm text-slate-300 hover:bg-white/[0.05] transition-colors"
          >
            <span>{pickText(lang, 'Pengaturan', 'Settings', 'الإعدادات')}</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => switchTab('profile')}
        className="flex items-center gap-3 p-2.5 rounded-xl crystal-glass hover:bg-white/[0.08] transition-colors text-left"
      >
        <Avatar user={currentUser} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{currentUser.name}</p>
          <p className="text-xs text-slate-400 truncate">@{currentUser.username}</p>
        </div>
      </button>
    </aside>
  );
};

export const GlobalPageLayout: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`jivlay-fullscreen-screen ${className}`}>{children}</div>
);

export const DemoNoticeBanner: React.FC<{ text: string; compact?: boolean }> = ({
  text,
  compact = false,
}) => (
  <div
    className={`rounded-xl border border-violet-400/20 bg-violet-500/[0.07] text-slate-200 ${
      compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
    }`}
  >
    {text}
  </div>
);
