import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  X,
} from 'lucide-react';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { ActiveUserMode, AppLanguage, AppScreenId, MainTab, UserProfile } from '../../types/jivlay';
import {
  cacheWallpaperTone,
  detectImageLuminanceTone,
  getCachedWallpaperTone,
  getCustomWallpaperCacheKey,
  setThemeFromWallpaper,
} from '../../utils/theme';
import {
  getBuiltinWallpaper,
  resolveActiveWallpaper,
  useWallpaperConfig,
} from '../../utils/wallpaper';
import {
  AuroraCustomerCrown3DIcon,
  AuroraHelmet3DIcon,
  AuroraHome3DIcon,
  AuroraIconProps,
  AuroraProfile3DIcon,
  AuroraVideo3DIcon,
} from './AuroraNavIcons';

export const GlobalAuroraBackground: React.FC<{
  screen?: AppScreenId;
  userMode?: ActiveUserMode;
  hideWallpaper?: boolean;
}> = ({ screen = 'home', userMode = 'customer', hideWallpaper = false }) => {
  const config = useWallpaperConfig();

  const active = resolveActiveWallpaper(config, screen, userMode);
  const hasActiveWallpaper = !hideWallpaper && active.type !== 'default';

  const builtinDef = active.type === 'builtin' ? getBuiltinWallpaper(active.id) : undefined;
  const cacheKey =
    active.type === 'builtin' && builtinDef
      ? builtinDef.src
      : active.type === 'custom'
        ? getCustomWallpaperCacheKey(active.customId, active.dataUrl)
        : '';

  const fallbackTone: 'light' | 'dark' =
    active.type === 'builtin'
      ? builtinDef?.tone ?? 'dark'
      : active.type === 'custom'
        ? active.tone
        : 'dark';

  const cachedTone = cacheKey ? getCachedWallpaperTone(cacheKey) : null;
  const [detected, setDetected] = useState<{ key: string; tone: 'light' | 'dark' } | null>(null);

  const autoTheme: 'light' | 'dark' =
    detected && detected.key === cacheKey ? detected.tone : cachedTone ?? fallbackTone;

  useEffect(() => {
    setThemeFromWallpaper(autoTheme);
  }, [autoTheme]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (hasActiveWallpaper) {
      document.documentElement.dataset.hasWallpaper = 'true';
    } else {
      delete document.documentElement.dataset.hasWallpaper;
    }
    return () => {
      delete document.documentElement.dataset.hasWallpaper;
    };
  }, [hasActiveWallpaper]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (!cacheKey) return;
    const tone = detectImageLuminanceTone(e.currentTarget);
    if (tone) {
      cacheWallpaperTone(cacheKey, tone);
      setDetected({ key: cacheKey, tone });
      setThemeFromWallpaper(tone);
    }
  };

  if (hideWallpaper) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0 bg-black"
      />
    );
  }

  if (active.type === 'builtin' && builtinDef) {
    const overlayColor =
      autoTheme === 'light'
        ? 'rgba(250, 246, 249, 0.08)'
        : 'rgba(11, 16, 38, 0.10)';

    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0 overflow-hidden"
        style={{ backgroundColor: builtinDef.baseColor }}
      >
        <img
          src={builtinDef.src}
          alt=""
          draggable={false}
          decoding="async"
          onLoad={handleImageLoad}
          className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
        />
        <div
          className="absolute inset-0 w-full h-full"
          style={{ backgroundColor: overlayColor }}
        />
      </div>
    );
  }

  if (active.type === 'custom') {
    const overlayColor =
      autoTheme === 'light'
        ? 'rgba(250, 246, 249, 0.08)'
        : 'rgba(11, 16, 38, 0.10)';

    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0 overflow-hidden"
        style={{ backgroundColor: autoTheme === 'dark' ? '#0B1026' : '#FAF6F9' }}
      >
        <img
          src={active.dataUrl}
          alt=""
          draggable={false}
          onLoad={handleImageLoad}
          className="w-full h-full object-cover object-center select-none pointer-events-none"
          style={{
            objectPosition: `${active.posX}% ${active.posY}%`,
            transform: `scale(${active.scale})`,
            transformOrigin: `${active.posX}% ${active.posY}%`,
          }}
        />
        <div
          className="absolute inset-0 w-full h-full"
          style={{ backgroundColor: overlayColor }}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0 aurora-global-bg"
    />
  );
};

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
      <span className={`jivlay-neon-avatar-ring inline-flex shrink-0 ${className}`}>
        <img
          key={avatarSrc}
          src={avatarSrc}
          alt={user?.name ?? 'Avatar'}
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(avatarSrc)}
          className={`${sizeClass} rounded-full object-cover shrink-0`}
        />
      </span>
    );
  }

  return (
    <span className={`jivlay-neon-avatar-ring inline-flex shrink-0 ${className}`}>
      <div
        className={`${sizeClass} rounded-full bg-gradient-to-br ${grad} flex items-center justify-center font-display font-semibold text-white jivlay-keep-light-text shrink-0 select-none`}
        aria-label={user?.name ?? 'Avatar'}
      >
        {initials}
      </div>
    </span>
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
        className={`flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#1b0f3f] via-[#2d1358] to-[#3f1459] text-white jivlay-keep-light-text p-3 select-none ${className}`}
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
      <header className="absolute top-0 left-0 right-0 z-30 pt-[var(--safe-top,0px)] pl-safe pr-safe w-full border-0">
        <div className="flex items-center gap-2 min-h-[56px] px-2 py-1.5 w-full max-w-full min-w-0">
          <button
            type="button"
            onClick={onBack ?? goBack}
            aria-label={pickText(settings.language, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
            className="jivlay-back-btn shrink-0"
          >
            <ArrowLeft className={`w-5 h-5 shrink-0 ${settings.language === 'ar' ? 'rotate-180' : ''}`} />
          </button>
          <div className="flex-1 min-w-0 min-h-[40px] px-4 jivlay-privacy-pill flex items-center">
            <h1 className="font-display text-[20px] font-bold text-white leading-tight break-words">
              {title}
            </h1>
          </div>
          {rightSlot && (
            <div className="flex items-center gap-1 pr-1 shrink-0">
              {rightSlot}
            </div>
          )}
        </div>
      </header>
    );
  }

  return (
    <header className="absolute top-0 left-0 right-0 z-30 pt-[var(--safe-top,0px)] pl-safe pr-safe w-full jivlay-topbar border-0">
      <div className="flex items-center justify-between gap-2 min-h-[58px] px-2 sm:px-4 py-1.5 w-full max-w-full min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack ?? goBack}
            aria-label={pickText(settings.language, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
            className="jivlay-back-btn shrink-0"
          >
            <ArrowLeft className={`w-5 h-5 shrink-0 ${settings.language === 'ar' ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[20px] font-bold text-white leading-snug break-words">
              {title}
            </h1>
            {subtitle && (
              <p className="text-[18px] font-medium text-slate-400 leading-snug break-words">{subtitle}</p>
            )}
          </div>
        </div>
        {rightSlot && (
          <div className="flex items-center gap-1 shrink-0">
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
  variant?: 'default' | 'solid';
  titleClassName?: string;
}> = ({ open, title, onClose, children, footer, variant = 'default', titleClassName }) => {
  const { requestLeaveWithDirtyCheck, settings } = useApp();
  useHideBottomNav(open);
  if (!open) return null;

  const handleClose = () => {
    requestLeaveWithDirtyCheck(onClose);
  };

  const sheetSurfaceClass = variant === 'solid' ? 'jivlay-sheet-solid' : 'jivlay-sheet';

  const sheetNode = (
    <div
      className="fixed inset-0 w-full h-full z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-xl sm:rounded-lg ${sheetSurfaceClass} border-t sm:border border-white/[0.14] overflow-hidden pb-safe`}>
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-white/[0.12]">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleClose}
              aria-label={pickText(settings.language, 'Kembali ke halaman sebelumnya', 'Go back to previous screen', 'العودة إلى الصفحة السابقة')}
              className="jivlay-back-btn shrink-0"
            >
              <ArrowLeft className={`w-5 h-5 shrink-0 ${settings.language === 'ar' ? 'rotate-180' : ''}`} />
            </button>
            <h2 className={titleClassName || 'font-display text-[20px] font-bold text-white leading-snug break-words min-w-0'}>
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={pickText(settings.language, 'Tutup modal', 'Close dialog', 'إغلاق النافذة')}
            className="min-w-[44px] min-h-[44px] -me-1 flex items-center justify-center rounded-md text-white hover:bg-white/[0.08] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="scroll-area flex-1 px-4 py-4">{children}</div>
        {footer && (
          <div className={`px-4 py-3 border-t border-white/[0.12] ${sheetSurfaceClass}`}>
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
      className="fixed inset-0 w-full h-full z-[70] flex items-center justify-center bg-black/75 p-4"
      role="alertdialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-lg jivlay-sheet border border-white/[0.16] p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-white">
            {confirmDialog.title}
          </h3>
          <button
            type="button"
            onClick={closeConfirmDialog}
            aria-label={pickText(settings.language, 'Tutup konfirmasi', 'Close dialog', 'إغلاق التأكيد')}
            className="min-w-[36px] min-h-[36px] -mt-1 -me-1 flex items-center justify-center rounded-md text-slate-400 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed">{confirmDialog.message}</p>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={closeConfirmDialog}
            className="min-h-[42px] px-4 py-2 rounded-md border border-white/[0.14] text-sm font-medium text-slate-200 hover:bg-white/[0.08] transition-colors whitespace-nowrap"
          >
            {confirmDialog.cancelLabel ?? pickText(settings.language, 'Batal', 'Cancel', 'إلغاء')}
          </button>
          <button
            type="button"
            onClick={confirmDialog.onConfirm}
            className="min-h-[42px] px-4 py-2 rounded-md text-sm font-semibold text-white bg-violet-700 hover:bg-violet-600 transition-colors whitespace-nowrap"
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
      <div className="px-4 py-2.5 rounded-md jivlay-toast border border-white/[0.18] text-xs sm:text-sm font-medium text-center">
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
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 jivlay-bottom-nav border-t pb-[var(--safe-bottom,0px)] pl-[var(--safe-left,0px)] pr-[var(--safe-right,0px)]"
    >
      <div className="w-full px-1 pt-0.5 pb-0 grid grid-cols-5 items-stretch gap-0">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeMainTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`jivlay-bottom-nav-btn min-w-0 px-0.5 pt-1.5 pb-1.5 flex flex-col items-center justify-center gap-0.5 shadow-none select-none touch-manipulation transition-all duration-150 ease-out active:scale-95 focus-visible:outline-none ${
                active
                  ? 'jivlay-bottom-nav-active'
                  : 'jivlay-bottom-nav-inactive bg-transparent border-0 rounded-lg hover:bg-white/[0.06]'
              }`}
            >
              <Icon
                active={active}
                className={`${
                  item.id === 'customer' || item.id === 'rider' ? 'w-[19px] h-[19px]' : 'w-[17px] h-[17px]'
                } shrink-0 transition-transform duration-150 ease-out ${
                  active ? 'scale-105' : 'opacity-80'
                }`}
              />
              <span className="jivlay-bottom-nav-label leading-none text-center">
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
    <aside className="hidden lg:flex flex-col w-64 shrink-0 h-full border-e border-white/[0.12] jivlay-sidebar justify-between">
      <div className="flex flex-col">
        <div className="px-4 py-3.5 border-b border-white/[0.12]">
          <JivlayLogo size="sm" />
        </div>

        <nav className="divide-y divide-white/[0.08]" aria-label={pickText(lang, 'Menu Desktop', 'Desktop Menu', 'قائمة سطح المكتب')}>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeMainTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`w-full min-h-[46px] flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/[0.09] text-white border-s-2 border-violet-400'
                    : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Icon
                  active={active}
                  className={`${
                    item.id === 'customer' || item.id === 'rider' ? 'w-6 h-6' : 'w-5 h-5'
                  } shrink-0`}
                />
                <span>{navLabel(lang, item)}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.12] divide-y divide-white/[0.08]">
          <button
            type="button"
            onClick={() => navigate({ screen: 'messages' })}
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-2 text-sm text-slate-300 hover:bg-white/[0.05] transition-colors"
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
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-2 text-sm text-slate-300 hover:bg-white/[0.05] transition-colors"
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
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-2 text-sm text-slate-300 hover:bg-white/[0.05] transition-colors"
          >
            <span>{pickText(lang, 'Pengaturan', 'Settings', 'الإعدادات')}</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => switchTab('profile')}
        className="flex items-center gap-3 px-4 py-3 border-t border-white/[0.12] hover:bg-white/[0.05] transition-colors text-left"
      >
        <Avatar user={currentUser} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white leading-snug break-words">{currentUser.name}</p>
          <p className="text-xs text-slate-400 break-words">@{currentUser.username}</p>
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
    className={`border-y border-white/[0.12] bg-transparent text-slate-300 ${
      compact ? 'px-4 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
    }`}
  >
    {text}
  </div>
);
