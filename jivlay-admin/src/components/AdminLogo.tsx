import React, { useState } from 'react';

/**
 * Pure SVG/CSS GFly Wing / Bird emblem inside a rounded purple-pink cosmic badge.
 * Never depends on external PNG files that can fail to load on Netlify or subpaths.
 */
export const AdminLogoMark: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'sm', className = '' }) => {
  const dims =
    size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : size === 'md'
        ? 'w-9 h-9 rounded-xl'
        : size === 'xs'
          ? 'w-4 h-4 rounded'
          : 'w-5 h-5 rounded-md';

  const gradId = React.useId();

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden bg-gradient-to-br from-[#0e0826] via-[#1c0f42] to-[#2e1052] border border-fuchsia-400/45 shadow-[0_0_16px_rgba(168,85,247,0.35)] select-none ${dims} ${className}`}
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
        {/* Dynamic GFly Bird / Wing Mark */}
        <path
          d="M10 38C20 35 28 24 39 11C41 8.8 45 9.6 45 12.6C45 19.2 41 25.5 34.5 30.2C42.2 28.4 49 24.4 55 18C56.4 16.5 58.6 18 57.9 19.9C54 30.8 45.2 38.8 33.4 41.2C25.6 42.8 18 42.8 10 38Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M8 46.5C18.5 46.5 29.8 45 40.5 41.6C35 48.8 26.8 53.2 16.8 53.8C13.2 54 9.5 51.8 8 46.5Z"
          fill="#E879F9"
          fillOpacity="0.88"
        />
        {/* Speed streaks */}
        <rect x="6" y="19" width="14" height="3.2" rx="1.6" fill="#A78BFA" fillOpacity="0.8" />
        <rect x="10" y="25.5" width="11" height="2.8" rx="1.4" fill="#F472B6" fillOpacity="0.75" />
      </svg>
    </span>
  );
};

export const AdminLogo: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
  showSubtitle?: boolean;
  suffix?: string;
  className?: string;
}> = ({ size = 'md', subtitle = 'GFly · Control Center', showSubtitle = true, suffix = 'ADMIN', className = '' }) => {
  const titleSize =
    size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-xs' : 'text-sm';

  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 select-none ${className}`}>
      <AdminLogoMark size={size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : 'md'} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 leading-tight">
          <span
            className={`font-display ${titleSize} font-extrabold tracking-[0.12em] bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent whitespace-nowrap`}
          >
            JIVLAY
          </span>
          {suffix && (
            <span className="font-display text-[11px] font-bold tracking-wider text-slate-200 whitespace-nowrap">
              {suffix}
            </span>
          )}
        </div>
        {showSubtitle && (
          <p className="text-[11px] text-slate-400 truncate leading-tight mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

/**
 * Image wrapper that guarantees NO broken-image icon ever appears.
 * If src is missing or fails to load, renders a purple square with letter "J".
 */
export const SafeAdminImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 via-fuchsia-600 to-pink-600 text-white font-display font-extrabold text-xl select-none ${className}`}
      >
        J
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
