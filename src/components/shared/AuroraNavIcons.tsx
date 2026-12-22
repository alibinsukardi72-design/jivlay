import React, { useId } from 'react';

export interface AuroraIconProps {
  active?: boolean;
  className?: string;
}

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
 * 2. CUSTOMER — 3D Futuristic Aurora Map Pin / Location Navigation with Center Dot
 */
export const AuroraCustomerPin3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-7 h-7',
}) => {
  const uid = useId().replace(/:/g, '');
  const pinGrad = `cust-pin-${uid}`;
  const innerRim = `cust-rim-${uid}`;
  const dotGrad = `cust-dot-${uid}`;
  const pulseGrad = `cust-pulse-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_11px_rgba(56,189,248,0.62)]'
          : 'drop-shadow-[0_2px_5px_rgba(15,23,42,0.45)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={pinGrad} x1="10" y1="5" x2="38" y2="39" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={innerRim} x1="14" y1="8" x2="34" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0.9" />
          <stop offset="55%" stopColor="#1E1B4B" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#311042" stopOpacity="0.92" />
        </linearGradient>
        <radialGradient id={dotGrad} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="40%" stopColor="#67E8F9" />
          <stop offset="78%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </radialGradient>
        <linearGradient id={pulseGrad} x1="10" y1="36" x2="38" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>

      {/* 3D Holographic Location Radar Ring below Pin Tip */}
      <ellipse
        cx="24"
        cy="40.5"
        rx="12.5"
        ry="3.4"
        fill="#050816"
        fillOpacity="0.45"
        stroke={`url(#${pulseGrad})`}
        strokeOpacity={active ? '0.85' : '0.42'}
        strokeWidth="1.1"
      />
      <ellipse
        cx="24"
        cy="40.5"
        rx="6.2"
        ry="1.7"
        fill={`url(#${pulseGrad})`}
        fillOpacity={active ? '0.45' : '0.22'}
      />

      {/* 3D Back Extrusion Depth Layer */}
      <path
        d="M25.6 5.6C17.2 5.6 10.6 12.1 10.6 20.3C10.6 29.7 21.8 38.6 24.7 40.7C25.2 41.1 25.9 41.1 26.4 40.7C29.3 38.6 40.6 29.7 40.6 20.3C40.6 12.1 34 5.6 25.6 5.6Z"
        fill="#5B21B6"
        fillOpacity={active ? '0.62' : '0.35'}
      />

      {/* Main 3D Glass Aurora Map Pin Body */}
      <path
        d="M24 4.5C15.5 4.5 8.8 11.1 8.8 19.5C8.8 29.2 20.2 38.2 23.1 40.4C23.6 40.8 24.4 40.8 24.9 40.4C27.8 38.2 39.2 29.2 39.2 19.5C39.2 11.1 32.5 4.5 24 4.5Z"
        fill={`url(#${pinGrad})`}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.9' : '0.55'}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />

      {/* Glass Specular Sheen on Left Curve */}
      <path
        d="M11.6 18.2C11.8 11.9 16.9 7.2 23.3 7C18.5 9.2 15.2 13.7 14.3 20.4C13.8 23.6 14.5 26.6 15.9 29.2C12.9 25.9 11.4 22.1 11.6 18.2Z"
        fill="#FFFFFF"
        fillOpacity="0.28"
      />

      {/* Recessed Dark Crystal Core Ring */}
      <circle
        cx="24"
        cy="19.2"
        r="8.4"
        fill={`url(#${innerRim})`}
        stroke="#7DD3FC"
        strokeOpacity={active ? '0.75' : '0.45'}
        strokeWidth="0.95"
      />

      {/* Glowing Center Navigation Dot */}
      <circle
        cx="24"
        cy="19.2"
        r="4.8"
        fill={`url(#${dotGrad})`}
        stroke="#FFFFFF"
        strokeOpacity="0.9"
        strokeWidth="0.9"
      />
      {/* Specular glint on center dot */}
      <circle cx="22.5" cy="17.7" r="1.4" fill="#FFFFFF" fillOpacity="0.88" />
    </svg>
  );
};

/**
 * 2B. CUSTOMER (VIP Royal) — 3D Aurora Person Wearing a Golden Crown
 */
export const AuroraCustomerCrown3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-7 h-7',
}) => {
  const uid = useId().replace(/:/g, '');
  const headGrad = `cust-crown-head-${uid}`;
  const torsoGrad = `cust-crown-torso-${uid}`;
  const crownGrad = `cust-crown-gold-${uid}`;
  const bandGrad = `cust-crown-band-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_12px_rgba(251,191,36,0.68)]'
          : 'drop-shadow-[0_2px_6px_rgba(15,23,42,0.5)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={headGrad} cx="36%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="32%" stopColor="#7DD3FC" />
          <stop offset="72%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </radialGradient>
        <linearGradient id={torsoGrad} x1="9" y1="29" x2="39" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={crownGrad} x1="12" y1="4" x2="36" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="42%" stopColor="#FBBF24" />
          <stop offset="78%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id={bandGrad} x1="14" y1="13" x2="34" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>

      {/* Soft ambient floor shadow */}
      <ellipse cx="24" cy="44" rx="13.5" ry="2.1" fill="#050816" fillOpacity="0.45" />

      {/* 3D Sculpted Royal Shoulders & Torso */}
      <path
        d="M9 41.2C10 34.4 16 30.2 24 30.2C32 30.2 38 34.4 39 41.2C39.2 42.5 38.1 43.6 36.7 43.6H11.3C9.9 43.6 8.8 42.5 9 41.2Z"
        fill={`url(#${torsoGrad})`}
        fillOpacity={active ? '0.96' : '0.78'}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.9' : '0.52'}
        strokeWidth="1.05"
      />
      {/* Glass sheen on left shoulder */}
      <path
        d="M11.6 39.6C12.5 35.1 16.6 32.1 22 31.6C18.3 34.1 16.1 37.6 15.4 41.8H12.5C11.9 41.8 11.4 40.7 11.6 39.6Z"
        fill="#FFFFFF"
        fillOpacity="0.28"
      />
      {/* Subtle golden royal collar V-trim */}
      <path
        d="M19.2 31.2L24 35.8L28.8 31.2"
        stroke="#FDE047"
        strokeOpacity={active ? '0.95' : '0.7'}
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 3D Glossy Aurora Head */}
      <circle
        cx="24"
        cy="21.6"
        r="7.4"
        fill={`url(#${headGrad})`}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.92' : '0.58'}
        strokeWidth="1.05"
      />
      {/* Specular head glint */}
      <ellipse
        cx="21.5"
        cy="19.6"
        rx="2.3"
        ry="1.3"
        transform="rotate(-24 21.5 19.6)"
        fill="#FFFFFF"
        fillOpacity="0.62"
      />

      {/* 3D Golden Royal Crown perched on head */}
      <path
        d="M13.8 14.8L11.6 7.4L18.4 11.4L24 4.8L29.6 11.4L36.4 7.4L34.2 14.8C34 15.5 33.4 16 32.6 16H15.4C14.6 16 14 15.5 13.8 14.8Z"
        fill={`url(#${crownGrad})`}
        stroke="#FEF9C3"
        strokeOpacity={active ? '0.98' : '0.78'}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      {/* Crown base band */}
      <rect
        x="14.2"
        y="13.4"
        width="19.6"
        height="2.8"
        rx="1.2"
        fill={`url(#${bandGrad})`}
        stroke="#FEF08A"
        strokeOpacity="0.7"
        strokeWidth="0.65"
      />
      {/* Crown peak pearls/tips */}
      <circle cx="11.6" cy="7" r="1.45" fill="#FEF08A" stroke="#F59E0B" strokeWidth="0.6" />
      <circle cx="24" cy="4.4" r="1.7" fill="#FEF9C3" stroke="#F59E0B" strokeWidth="0.65" />
      <circle cx="36.4" cy="7" r="1.45" fill="#FEF08A" stroke="#F59E0B" strokeWidth="0.6" />
      {/* Center royal ruby jewel on crown band */}
      <circle cx="24" cy="14.8" r="1.2" fill="#EC4899" stroke="#FFFFFF" strokeWidth="0.5" />
      <circle cx="18.6" cy="14.8" r="0.85" fill="#38BDF8" />
      <circle cx="29.4" cy="14.8" r="0.85" fill="#38BDF8" />
    </svg>
  );
};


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
 * 4. MOBILITY — 3D Motorcycle Rider Helmet with Aurora Rainbow Visor & Letter "J"
 * Inspired directly by the uploaded futuristic neon-visor helmet reference.
 */
export const AuroraHelmet3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-8 h-8',
}) => {
  const uid = useId().replace(/:/g, '');
  const shellGrad = `helm-shell-${uid}`;
  const visorGrad = `helm-visor-${uid}`;
  const collarGrad = `helm-collar-${uid}`;
  const jGrad = `helm-j-${uid}`;
  const jawNeon = `helm-jaw-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_12px_rgba(236,72,153,0.65)]'
          : 'drop-shadow-[0_2px_6px_rgba(15,23,42,0.5)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        {/* Glossy Dark Obsidian Armor Shell with Aurora Rim */}
        <radialGradient id={shellGrad} cx="50%" cy="28%" r="65%">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="42%" stopColor="#1E1B4B" />
          <stop offset="82%" stopColor="#090D1F" />
          <stop offset="100%" stopColor="#030712" />
        </radialGradient>

        {/* Holographic Rainbow Aurora Visor (Cyan -> Violet -> Pink -> Warm Amber highlight) */}
        <linearGradient id={visorGrad} x1="12" y1="18" x2="36" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="28%" stopColor="#818CF8" />
          <stop offset="56%" stopColor="#EC4899" />
          <stop offset="82%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>

        {/* Armored Rider Shoulders & Collar */}
        <linearGradient id={collarGrad} x1="8" y1="35" x2="40" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="50%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#311042" />
        </linearGradient>

        {/* Luminous Neon Jaw Contour */}
        <linearGradient id={jawNeon} x1="12" y1="28" x2="36" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>

        {/* Glowing Letter J on Forehead Crown */}
        <linearGradient id={jGrad} x1="21" y1="7" x2="27" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#F472B6" />
        </linearGradient>
      </defs>

      {/* Subtle Rider Shoulders Silhouette (matching reference image framing) */}
      <path
        d="M8.5 43.5C9.5 37.8 14.5 35.2 24 35.2C33.5 35.2 38.5 37.8 39.5 43.5C39.7 44.3 39 45 38.2 45H9.8C9 45 8.3 44.3 8.5 43.5Z"
        fill={`url(#${collarGrad})`}
        stroke="#EC4899"
        strokeOpacity={active ? '0.8' : '0.45'}
        strokeWidth="0.9"
      />
      {/* Shoulder neon trim lines */}
      <path
        d="M11.2 42.2C12.8 39 16.5 37.8 19.5 37.5M36.8 42.2C35.2 39 31.5 37.8 28.5 37.5"
        stroke="#F472B6"
        strokeOpacity="0.7"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Side Ear Pods */}
      <rect
        x="8.2"
        y="17.5"
        width="3.6"
        height="9.2"
        rx="1.8"
        fill="#1E1B4B"
        stroke="#EC4899"
        strokeWidth="0.9"
      />
      <rect
        x="36.2"
        y="17.5"
        width="3.6"
        height="9.2"
        rx="1.8"
        fill="#1E1B4B"
        stroke="#38BDF8"
        strokeWidth="0.9"
      />

      {/* Main 3D Glossy Full-Face Helmet Dome & Chin Guard */}
      <path
        d="M24 4.5C15.4 4.5 10 10.6 10 19.4C10 24.4 11.4 29.8 14.6 33.4C17.2 36.2 20.6 37.8 24 37.8C27.4 37.8 30.8 36.2 33.4 33.4C36.6 29.8 38 24.4 38 19.4C38 10.6 32.6 4.5 24 4.5Z"
        fill={`url(#${shellGrad})`}
        stroke={active ? '#C084FC' : '#64748B'}
        strokeOpacity={active ? '0.85' : '0.45'}
        strokeWidth="1.05"
      />

      {/* Left & Right Aerodynamic Brow Accent Vents (from reference image) */}
      <path
        d="M14.2 14.8L17.4 10.4M33.8 14.8L30.6 10.4"
        stroke="#F59E0B"
        strokeOpacity="0.88"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M13 17.5C12.2 21 12.6 25 14 27.6"
        stroke="#38BDF8"
        strokeOpacity="0.6"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M35 17.5C35.8 21 35.4 25 34 27.6"
        stroke="#EC4899"
        strokeOpacity="0.7"
        strokeWidth="1.1"
        strokeLinecap="round"
      />

      {/* Prominent Glowing "J" Emblem on Forehead Crown */}
      <path
        d="M26 7.4V12.5C26 14 24.9 15 23.4 15C22.2 15 21.3 14.3 21.1 13.2"
        stroke={`url(#${jGrad})`}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="26" cy="7.4" r="0.9" fill="#FFFFFF" />

      {/* Wrap-Around Holographic Aurora Visor */}
      <path
        d="M13.2 19C16.2 17.4 31.8 17.4 34.8 19C35.7 19.5 36.1 20.5 35.9 21.6L35 25.8C34.7 27 33.6 27.7 32.4 27.5L27.4 26.8C26.4 26.6 25.6 26.1 25 25.5C24.4 25 23.6 25 23 25.5C22.4 26.1 21.6 26.6 20.6 26.8L15.6 27.5C14.4 27.7 13.3 27 13 25.8L12.1 21.6C11.9 20.5 12.3 19.5 13.2 19Z"
        fill={`url(#${visorGrad})`}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.92' : '0.62'}
        strokeWidth="0.95"
      />
      {/* Visor vertical glossy glass reflections */}
      <path
        d="M16.5 18.6L15.4 26.8M20.2 18.2L19.6 26.2M29.8 18.4L30.6 26.4"
        stroke="#FFFFFF"
        strokeOpacity="0.45"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      {/* Hot Neon Brow Line over Visor */}
      <path
        d="M13.4 18.6C17.2 17.1 30.8 17.1 34.6 18.6"
        stroke="#FB7185"
        strokeWidth="1.25"
        strokeLinecap="round"
      />

      {/* Glowing Aurora Chin-Guard Contour & Breath Grille (from reference image) */}
      <path
        d="M13.6 27.8L17.4 29.8C18.4 30.3 19.5 30.1 20.3 29.4L22.6 27.4C23.4 26.7 24.6 26.7 25.4 27.4L27.7 29.4C28.5 30.1 29.6 30.3 30.6 29.8L34.4 27.8"
        stroke={`url(#${jawNeon})`}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <ellipse cx="24" cy="32.6" rx="2.8" ry="2.2" fill="#030712" stroke="#A855F7" strokeOpacity="0.7" strokeWidth="0.8" />
    </svg>
  );
};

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
 * 6. RIDER — 3D Futuristic Aurora Two-Wheeler & Helmeted Rider
 */
export const AuroraRider3DIcon: React.FC<AuroraIconProps> = ({
  active = false,
  className = 'w-8 h-8',
}) => {
  const uid = useId().replace(/:/g, '');
  const bikeGrad = `rider-bike-${uid}`;
  const wheelGrad = `rider-wheel-${uid}`;
  const suitGrad = `rider-suit-${uid}`;
  const visorGrad = `rider-visor-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} ${
        active
          ? 'drop-shadow-[0_4px_12px_rgba(236,72,153,0.62)]'
          : 'drop-shadow-[0_2px_6px_rgba(15,23,42,0.48)]'
      }`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bikeGrad} x1="8" y1="22" x2="40" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id={wheelGrad} x1="6" y1="28" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#F472B6" />
        </linearGradient>
        <linearGradient id={suitGrad} x1="16" y1="10" x2="32" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#312E81" />
          <stop offset="55%" stopColor="#1E1B4B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id={visorGrad} x1="23" y1="10" x2="32" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>

      {/* Road Ground Shadow */}
      <ellipse cx="24" cy="42.2" rx="16.5" ry="2.2" fill="#050816" fillOpacity="0.48" />

      {/* Rear Wheel */}
      <circle
        cx="12.5"
        cy="34.5"
        r="6.2"
        fill="#0B1024"
        stroke={`url(#${wheelGrad})`}
        strokeOpacity={active ? '0.95' : '0.68'}
        strokeWidth="2.1"
      />
      <circle cx="12.5" cy="34.5" r="2.3" fill="#7DD3FC" fillOpacity={active ? '0.95' : '0.6'} />

      {/* Front Wheel */}
      <circle
        cx="35.8"
        cy="34.5"
        r="6.2"
        fill="#0B1024"
        stroke={`url(#${wheelGrad})`}
        strokeOpacity={active ? '0.95' : '0.68'}
        strokeWidth="2.1"
      />
      <circle cx="35.8" cy="34.5" r="2.3" fill="#F472B6" fillOpacity={active ? '0.95' : '0.6'} />

      {/* Futuristic Two-Wheeler Chassis & Fork */}
      <path
        d="M11.5 31.8L17.2 26.2H26.4L31.4 22.8L35.8 34.5M26.4 26.2L29.6 32.5H16.2"
        stroke="#FFFFFF"
        strokeOpacity="0.72"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 29.2C14.8 25.4 21.8 24.4 27.2 25.8L34.4 22.4C35.8 21.8 37.2 22.8 36.6 24.2L33.4 29.8C32.4 31.6 30.5 32.8 28.4 32.8H16.5C13.6 32.8 11 31.3 10.5 29.2Z"
        fill={`url(#${bikeGrad})`}
        fillOpacity={active ? '0.95' : '0.78'}
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.88' : '0.52'}
        strokeWidth="1.05"
      />
      {/* Headlight Beam Accent */}
      <path
        d="M35.5 23.4L40.5 22.2"
        stroke="#67E8F9"
        strokeOpacity={active ? '0.95' : '0.65'}
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Rider Torso & Arms Reaching Handlebar */}
      <path
        d="M18.2 25.5L21.5 17.8C22.2 16.2 24.1 15.6 25.6 16.4L29.4 18.6L32.8 21.8"
        stroke={`url(#${bikeGrad})`}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18.2 25.5L21.5 17.8C22.2 16.2 24.1 15.6 25.6 16.4L28.5 18.1"
        stroke={`url(#${suitGrad})`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Rider Full-Face Aurora Helmet */}
      <circle
        cx="25.2"
        cy="11.6"
        r="5.4"
        fill="#1E1B4B"
        stroke="#FFFFFF"
        strokeOpacity={active ? '0.92' : '0.62'}
        strokeWidth="1.05"
      />
      {/* Holographic Visor */}
      <path
        d="M24.6 9.6C27.2 9.4 29.8 10.3 30.3 11.9C30.6 12.9 29.5 13.9 27.8 14L24.4 13.7C23.5 13.6 23.3 9.8 24.6 9.6Z"
        fill={`url(#${visorGrad})`}
        stroke="#FFFFFF"
        strokeOpacity="0.85"
        strokeWidth="0.7"
      />
    </svg>
  );
};

