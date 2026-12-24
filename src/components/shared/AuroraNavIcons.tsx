import React, { useId } from 'react';

export interface AuroraIconProps {
  active?: boolean;
  className?: string;
}

export const CUSTOMER_ROLE_ICON_URL = '/assets/icons/customer-avatar.jpg';
export const DRIVER_ROLE_ICON_URL = '/assets/icons/driver-avatar.jpg';

const RolePortraitIcon: React.FC<{
  src: string;
  alt: string;
  active?: boolean;
  className?: string;
}> = ({ src, alt, active = false, className = 'w-8 h-8' }) => (
  <span
    className={`relative inline-flex rounded-full overflow-hidden shrink-0 select-none ${className} ${
      active
        ? 'ring-2 ring-fuchsia-300 shadow-[0_0_12px_rgba(217,70,239,0.75)]'
        : 'ring-[1.5px] ring-white/70 shadow-[0_2px_6px_rgba(15,23,42,0.5)]'
    }`}
  >
    <img
      src={src}
      alt={alt}
      draggable={false}
      className="w-full h-full object-cover object-center block pointer-events-none select-none"
    />
  </span>
);

/**
 * 1. BERANDA — 3D Futuristic Aurora Holographic Home
 */
export const AuroraHome3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-7 h-7',
}) => {
  const uid = useId().replace(/:/g, '');
  const roofGrad = `home-roof-${uid}`;
  const wallFront = `home-wall-f-${uid}`;
  const wallSide = `home-wall-s-${uid}`;
  const doorGlow = `home-door-${uid}`;
  const glassSpec = `home-spec-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_10px_rgba(168,85,247,0.55)]'
          : 'drop-shadow-[0_2px_5px_rgba(15,23,42,0.45)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={roofGrad} x1="6" y1="6" x2="42" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={wallFront} x1="11" y1="20" x2="31" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#7C3AED' : '#4C1D95'} stopOpacity="0.92" />
          <stop offset="60%" stopColor={active ? '#3B82F6' : '#1E3A8A'} stopOpacity="0.86" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={wallSide} x1="30" y1="20" x2="40" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#DB2777' : '#831843'} stopOpacity="0.88" />
          <stop offset="100%" stopColor="#1E1B4B" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id={doorGlow} x1="18" y1="27" x2="25" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="55%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#F472B6" />
        </linearGradient>
        <linearGradient id={glassSpec} x1="12" y1="10" x2="34" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft 3D ground shadow */}
      <ellipse cx="24" cy="42.5" rx="14" ry="2.5" fill="#050816" fillOpacity="0.45" />

      {/* 3D Side Wall (Right isometric depth face) */}
      <path
        d="M30 20.5L39 16.8V36.2C39 37.5 38.2 38.6 37 39.1L30 41.8V20.5Z"
        fill={`url(#${wallSide})`}
        stroke="#F472B6"
        strokeOpacity={active ? '0.65' : '0.35'}
        strokeWidth="0.9"
      />

      {/* 3D Front Glass Body */}
      <path
        d="M9.5 21L21.5 13L30 20.5V41.8L12 39.5C10.5 39.3 9.5 38 9.5 36.5V21Z"
        fill={`url(#${wallFront})`}
        stroke="#7DD3FC"
        strokeOpacity={active ? '0.75' : '0.42'}
        strokeWidth="1"
      />

      {/* Specular Holographic Sheen across front facade */}
      <path
        d="M10.5 21.5L21.5 14L29 20.6V29C22 25.5 15 27.5 10.5 31V21.5Z"
        fill={`url(#${glassSpec})`}
      />

      {/* Glowing Aurora Portal Door */}
      <rect
        x="17"
        y="27"
        width="6.8"
        height="13.8"
        rx="3.4"
        fill={`url(#${doorGlow})`}
        stroke="#FFFFFF"
        strokeOpacity="0.7"
        strokeWidth="0.8"
      />
      <rect x="18.6" y="28.6" width="2" height="10" rx="1" fill="#FFFFFF" fillOpacity="0.45" />

      {/* Side Holographic Window */}
      <path
        d="M32.4 25.2L36.6 23.6V29.8L32.4 31.3V25.2Z"
        fill="#38BDF8"
        fillOpacity={active ? '0.85' : '0.5'}
        stroke="#E0F2FE"
        strokeOpacity="0.65"
        strokeWidth="0.7"
      />

      {/* 3D Layered Futuristic Aurora Roof */}
      <path
        d="M5.5 22.8L21.2 8.2C22 7.5 23.2 7.5 24.1 8.1L42.2 19.6C43 20.1 42.9 21.3 42 21.7L39.6 22.8L22.5 11.8L8.4 24.4C7.3 25.3 5.5 24.3 5.5 22.8Z"
        fill={`url(#${roofGrad})`}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.88' : '0.55'}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Roof top specular highlight */}
      <path
        d="M11 18.6L21.8 9.2L37.5 19.2"
        stroke="#E0F2FE"
        strokeOpacity="0.75"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * 2. CUSTOMER — Foto wajah close-up perempuan asli bertiara dari halaman Selamat Datang
 */
export const AuroraCustomerPin3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-8 h-8',
}) => (
  <RolePortraitIcon
    src={CUSTOMER_ROLE_ICON_URL}
    alt="Customer"
    active={active}
    className={className}
  />
);

/**
 * 2B. CUSTOMER — Foto wajah close-up perempuan asli bertiara dari halaman Selamat Datang
 */
export const AuroraCustomerCrown3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-8 h-8',
}) => (
  <RolePortraitIcon
    src={CUSTOMER_ROLE_ICON_URL}
    alt="Customer"
    active={active}
    className={className}
  />
);


/**
 * 3. VIDEO — 3D Aurora Holographic Play Jewel / Cinema Prism
 */
export const AuroraVideo3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-7 h-7',
}) => {
  const uid = useId().replace(/:/g, '');
  const frameGrad = `vid-frame-${uid}`;
  const innerGrad = `vid-inner-${uid}`;
  const playGrad = `vid-play-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_11px_rgba(56,189,248,0.6)]'
          : 'drop-shadow-[0_2px_5px_rgba(15,23,42,0.45)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={frameGrad} x1="7" y1="8" x2="41" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={innerGrad} x1="10" y1="11" x2="35" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#1E1B4B" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#311042" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={playGrad} x1="19" y1="16" x2="32" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="55%" stopColor="#C4B5FD" />
          <stop offset="100%" stopColor="#F472B6" />
        </linearGradient>
      </defs>

      <ellipse cx="24" cy="42.5" rx="13" ry="2.2" fill="#050816" fillOpacity="0.45" />

      {/* 3D Depth Bevel Layer (back extrusion) */}
      <rect
        x="11"
        y="11"
        width="30"
        height="27"
        rx="8"
        fill="#6D28D9"
        fillOpacity={active ? '0.65' : '0.35'}
      />

      {/* Main 3D Glass Prism Frame */}
      <rect
        x="7.5"
        y="9.5"
        width="30"
        height="27.5"
        rx="8"
        fill={`url(#${frameGrad})`}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.88' : '0.5'}
        strokeWidth="1.15"
      />

      {/* Recessed Holographic Screen Well */}
      <rect
        x="10.5"
        y="12.5"
        width="24"
        height="21.5"
        rx="5.5"
        fill={`url(#${innerGrad})`}
        stroke="#7DD3FC"
        strokeOpacity="0.45"
        strokeWidth="0.8"
      />

      {/* Diagonal Glass Specular Reflection */}
      <path
        d="M11.5 17C11.5 14.8 13.3 13 15.5 13H26.5L13 28.5V17H11.5Z"
        fill="#FFFFFF"
        fillOpacity="0.16"
      />

      {/* 3D Faceted Play Jewel */}
      <path
        d="M19.5 17.6C19.5 16.4 20.8 15.7 21.8 16.3L30 21.5C31 22.1 31 23.6 30 24.2L21.8 29.4C20.8 30 19.5 29.3 19.5 28.1V17.6Z"
        fill={`url(#${playGrad})`}
        stroke="#FFFFFF"
        strokeOpacity="0.85"
        strokeWidth="1"
      />
    </svg>
  );
};

/**
 * 4. DRIVER / RIDER — Foto wajah close-up laki-laki asli dari halaman Selamat Datang
 */
export const AuroraHelmet3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-8 h-8',
}) => (
  <RolePortraitIcon
    src={DRIVER_ROLE_ICON_URL}
    alt="Partner"
    active={active}
    className={className}
  />
);

/**
 * 5. PROFIL — 3D Holographic Head & Shoulders User Emblem
 */
export const AuroraProfile3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-7 h-7',
}) => {
  const uid = useId().replace(/:/g, '');
  const headGrad = `prof-head-${uid}`;
  const torsoGrad = `prof-torso-${uid}`;
  const haloGrad = `prof-halo-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_10px_rgba(139,92,246,0.58)]'
          : 'drop-shadow-[0_2px_5px_rgba(15,23,42,0.45)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={headGrad} cx="36%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="40%" stopColor="#7DD3FC" />
          <stop offset="75%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#DB2777" />
        </radialGradient>
        <linearGradient id={torsoGrad} x1="10" y1="26" x2="38" y2="43" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={haloGrad} x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#F472B6" stopOpacity="0.75" />
        </linearGradient>
      </defs>

      <ellipse cx="24" cy="43" rx="13.5" ry="2.3" fill="#050816" fillOpacity="0.45" />

      {/* Subtle Holographic Orbital Ring behind shoulders */}
      <ellipse
        cx="24"
        cy="34.5"
        rx="16.5"
        ry="5.5"
        stroke={`url(#${haloGrad})`}
        strokeOpacity={active ? '0.75' : '0.32'}
        strokeWidth="1"
        strokeDasharray="3 2.5"
      />

      {/* 3D Sculpted Shoulders & Torso */}
      <path
        d="M9.5 39.2C10.3 31.8 16.4 27 24 27C31.6 27 37.7 31.8 38.5 39.2C38.7 40.6 37.6 41.8 36.2 41.8H11.8C10.4 41.8 9.3 40.6 9.5 39.2Z"
        fill={`url(#${torsoGrad})`}
        fillOpacity={active ? '0.95' : '0.72'}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.88' : '0.48'}
        strokeWidth="1.05"
      />
      {/* Glass sheen on left shoulder */}
      <path
        d="M12 37.5C12.9 32.5 17 29.2 22.5 28.6C18.5 31.5 16.2 35.4 15.5 39.8H12.8C12.2 39.8 11.9 38.6 12 37.5Z"
        fill="#FFFFFF"
        fillOpacity="0.28"
      />

      {/* 3D Glossy Holographic Head Sphere */}
      <circle
        cx="24"
        cy="15.8"
        r="7.8"
        fill={`url(#${headGrad})`}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.92' : '0.55'}
        strokeWidth="1.1"
      />
      {/* Specular sphere glint */}
      <ellipse
        cx="21.4"
        cy="13.2"
        rx="2.6"
        ry="1.6"
        transform="rotate(-24 21.4 13.2)"
        fill="#FFFFFF"
        fillOpacity="0.65"
      />
    </svg>
  );
};

/**
 * Bonus: 3D Crystal Heart with Pink, Purple & Blue Aurora Glow (matching design system)
 */
export const AuroraHeart3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-7 h-7',
}) => {
  const uid = useId().replace(/:/g, '');
  const heartGrad = `heart-grad-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_10px_rgba(236,72,153,0.6)]'
          : 'drop-shadow-[0_2px_5px_rgba(15,23,42,0.45)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={heartGrad} x1="8" y1="10" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="45%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <path
        d="M24 40.5C24 40.5 8.5 30.8 8.5 18.8C8.5 13.5 12.6 9.5 17.6 9.5C20.5 9.5 22.9 10.9 24 13C25.1 10.9 27.5 9.5 30.4 9.5C35.4 9.5 39.5 13.5 39.5 18.8C39.5 30.8 24 40.5 24 40.5Z"
        fill={`url(#${heartGrad})`}
        stroke="#FFFFFF"
        strokeOpacity="0.85"
        strokeWidth="1.15"
      />
      <path
        d="M14.5 14.5C15.8 12.5 18.2 12 19.8 12.8"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
};

/**
 * 6. RIDER — Foto wajah close-up laki-laki asli dari halaman Selamat Datang
 */
export const AuroraRider3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-8 h-8',
}) => (
  <RolePortraitIcon
    src={DRIVER_ROLE_ICON_URL}
    alt="Partner"
    active={active}
    className={className}
  />
);

