import { useEffect, useState } from 'react';
import { ActiveUserMode, AppScreenId } from '../types/jivlay';

export type WallpaperScope = 'all' | 'dashboard';
export type WallpaperTone = 'light' | 'dark';

export type BuiltinWallpaperId =
  | 'light-pearl-aurora'
  | 'light-blue-sky-clouds'
  | 'light-turquoise-sea'
  | 'light-pastel-clouds'
  | 'light-golden-morning'
  | 'light-pink-purple-blue-flowers'
  | 'light-pearl-white-pink-flowers'
  | 'dark-rainbow-aurora'
  | 'dark-galaxy-nebula'
  | 'dark-deep-blue-sea'
  | 'dark-purple-gold-silk'
  | 'dark-milky-way'
  | 'dark-glowing-flowers'
  | 'dark-elegant-flowers';

export type WallpaperSelection =
  | { type: 'default' }
  | { type: 'builtin'; id: BuiltinWallpaperId }
  | {
      type: 'custom';
      dataUrl: string;
      posX: number; // 0..100
      posY: number; // 0..100
      scale: number; // 1..2.2
      tone: WallpaperTone;
    };

export interface WallpaperConfig {
  all: WallpaperSelection;
  dashboard: WallpaperSelection | null;
}

export interface WallpaperDef {
  id: BuiltinWallpaperId;
  tone: WallpaperTone;
  labelId: string;
  labelEn: string;
  labelAr: string;
  baseColor: string;
  /** Full-size CSS background shorthand layers (pure CSS/inline SVG data URIs, no external files). */
  cssImage: string;
}

const WALLPAPER_STORAGE_KEY = 'jivlay_wallpaper_config_v1';
const WALLPAPER_CHANGE_EVENT = 'jivlay-wallpaper-change';

function svgDataUri(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}")`;
}

// ---------- Inline SVG Procedural Artwork Helpers (clouds, stars, water, silk, flowers) ----------

const LIGHT_PEARL_AURORA_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <filter id="b" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="52"/>
    </filter>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FAF6F9"/>
      <stop offset="50%" stop-color="#FCF9FB"/>
      <stop offset="100%" stop-color="#F7F5FA"/>
    </linearGradient>
    <linearGradient id="rb1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#C4E7FF" stop-opacity="0.34"/>
      <stop offset="35%" stop-color="#D9CCFF" stop-opacity="0.28"/>
      <stop offset="68%" stop-color="#FBD5E5" stop-opacity="0.26"/>
      <stop offset="100%" stop-color="#FFE6D4" stop-opacity="0.24"/>
    </linearGradient>
    <linearGradient id="rb2" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#C9F5E8" stop-opacity="0.32"/>
      <stop offset="40%" stop-color="#CCE4FF" stop-opacity="0.28"/>
      <stop offset="75%" stop-color="#E2D5FF" stop-opacity="0.26"/>
      <stop offset="100%" stop-color="#FCDCE9" stop-opacity="0.22"/>
    </linearGradient>
  </defs>
  <rect width="800" height="1200" fill="url(#bg)"/>
  <g filter="url(#b)">
    <path d="M-80 260 C160 120, 420 340, 880 180 L880 420 C440 560, 140 360, -80 490 Z" fill="url(#rb1)"/>
    <path d="M-100 620 C220 480, 520 710, 900 540 L900 790 C500 940, 180 720, -100 840 Z" fill="url(#rb2)"/>
    <ellipse cx="640" cy="180" rx="280" ry="170" fill="#BFE8DC" fill-opacity="0.22"/>
    <ellipse cx="140" cy="940" rx="310" ry="190" fill="#FFE0CC" fill-opacity="0.22"/>
    <ellipse cx="440" cy="540" rx="320" ry="200" fill="#FFFFFF" fill-opacity="0.52"/>
  </g>
</svg>`);

const LIGHT_BLUE_SKY_CLOUDS_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#60B8F5"/>
      <stop offset="45%" stop-color="#9CD4FA"/>
      <stop offset="100%" stop-color="#E7F5FE"/>
    </linearGradient>
    <filter id="cb" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="20"/>
    </filter>
    <filter id="cb2" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="10"/>
    </filter>
  </defs>
  <rect width="800" height="1200" fill="url(#sky)"/>
  <g filter="url(#cb)" fill="#FFFFFF" fill-opacity="0.72">
    <ellipse cx="180" cy="240" rx="180" ry="72"/>
    <ellipse cx="290" cy="210" rx="120" ry="64"/>
    <ellipse cx="640" cy="360" rx="200" ry="76"/>
    <ellipse cx="520" cy="330" rx="120" ry="56"/>
    <ellipse cx="220" cy="690" rx="220" ry="86"/>
    <ellipse cx="610" cy="840" rx="210" ry="82"/>
    <ellipse cx="380" cy="1010" rx="290" ry="110"/>
  </g>
  <g filter="url(#cb2)" fill="#FFFFFF" fill-opacity="0.88">
    <ellipse cx="160" cy="230" rx="115" ry="44"/>
    <ellipse cx="255" cy="195" rx="82" ry="42"/>
    <ellipse cx="610" cy="346" rx="125" ry="44"/>
    <ellipse cx="515" cy="322" rx="75" ry="34"/>
    <ellipse cx="240" cy="675" rx="140" ry="52"/>
    <ellipse cx="600" cy="825" rx="135" ry="48"/>
  </g>
</svg>`);

const LIGHT_TURQUOISE_SEA_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sea" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#DDFBF8"/>
      <stop offset="32%" stop-color="#87EFE4"/>
      <stop offset="70%" stop-color="#2FC7CC"/>
      <stop offset="100%" stop-color="#199FB2"/>
    </linearGradient>
    <filter id="wb" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="24"/>
    </filter>
  </defs>
  <rect width="800" height="1200" fill="url(#sea)"/>
  <g filter="url(#wb)">
    <path d="M-80 180 Q180 80 420 200 T900 160 L900 300 Q600 380 340 280 T-80 330 Z" fill="#FFFFFF" fill-opacity="0.34"/>
    <path d="M-80 470 Q200 370 460 490 T900 450 L900 590 Q620 670 360 570 T-80 610 Z" fill="#C2FFF8" fill-opacity="0.28"/>
    <path d="M-80 780 Q220 690 480 820 T900 760 L900 920 Q580 990 320 890 T-80 940 Z" fill="#FFFFFF" fill-opacity="0.22"/>
    <ellipse cx="260" cy="140" rx="220" ry="120" fill="#FFFFFF" fill-opacity="0.35"/>
    <ellipse cx="640" cy="640" rx="200" ry="110" fill="#9BF8EF" fill-opacity="0.26"/>
    <ellipse cx="180" cy="1020" rx="260" ry="130" fill="#13849B" fill-opacity="0.24"/>
  </g>
</svg>`);

const LIGHT_PASTEL_CLOUDS_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="pc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FCE7F3"/>
      <stop offset="48%" stop-color="#EFE7FF"/>
      <stop offset="100%" stop-color="#E1E8FF"/>
    </linearGradient>
    <filter id="pb" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="34"/>
    </filter>
  </defs>
  <rect width="800" height="1200" fill="url(#pc)"/>
  <g filter="url(#pb)">
    <ellipse cx="190" cy="210" rx="260" ry="130" fill="#F9B8D7" fill-opacity="0.46"/>
    <ellipse cx="620" cy="290" rx="250" ry="135" fill="#C8B6FF" fill-opacity="0.44"/>
    <ellipse cx="180" cy="600" rx="280" ry="145" fill="#FFFFFF" fill-opacity="0.72"/>
    <ellipse cx="560" cy="640" rx="260" ry="140" fill="#FBCFE8" fill-opacity="0.50"/>
    <ellipse cx="380" cy="960" rx="340" ry="170" fill="#DDD6FE" fill-opacity="0.52"/>
    <ellipse cx="640" cy="1020" rx="240" ry="130" fill="#FFFFFF" fill-opacity="0.65"/>
  </g>
</svg>`);

const LIGHT_GOLDEN_MORNING_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="gm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#DCEBFF"/>
      <stop offset="38%" stop-color="#FAF1E2"/>
      <stop offset="72%" stop-color="#FDE3B8"/>
      <stop offset="100%" stop-color="#F9CFA0"/>
    </linearGradient>
    <radialGradient id="sun" cx="50%" cy="62%" r="48%">
      <stop offset="0%" stop-color="#FFFDF5" stop-opacity="0.95"/>
      <stop offset="35%" stop-color="#FFEBB3" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#FFD4A3" stop-opacity="0"/>
    </radialGradient>
    <filter id="gb" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="36"/>
    </filter>
  </defs>
  <rect width="800" height="1200" fill="url(#gm)"/>
  <rect width="800" height="1200" fill="url(#sun)"/>
  <g filter="url(#gb)">
    <ellipse cx="220" cy="280" rx="260" ry="90" fill="#FFFFFF" fill-opacity="0.62"/>
    <ellipse cx="620" cy="400" rx="240" ry="85" fill="#FFF7E2" fill-opacity="0.58"/>
    <ellipse cx="400" cy="860" rx="350" ry="120" fill="#FFD6A5" fill-opacity="0.45"/>
  </g>
</svg>`);

function buildFlowerSvg(
  bgStart: string,
  bgMid: string,
  bgEnd: string,
  petals: { cx: number; cy: number; r: number; fill: string; center: string; rot: number; op: number }[],
  glow = false
): string {
  const glowFilter = glow
    ? `<filter id="fg" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="14" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
    : '';
  const softFilter = `<filter id="fs" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="28"/></filter>`;

  const flowerNodes = petals
    .map((f) => {
      const p = [0, 72, 144, 216, 288]
        .map((deg) => {
          const rad = ((deg + f.rot) * Math.PI) / 180;
          const px = (f.cx + Math.cos(rad) * f.r * 0.72).toFixed(1);
          const py = (f.cy + Math.sin(rad) * f.r * 0.72).toFixed(1);
          return `<ellipse cx="${px}" cy="${py}" rx="${(f.r * 0.52).toFixed(1)}" ry="${(f.r * 0.34).toFixed(1)}" transform="rotate(${deg + f.rot} ${px} ${py})" fill="${f.fill}" fill-opacity="${f.op}"/>`;
        })
        .join('');
      const core = `<circle cx="${f.cx}" cy="${f.cy}" r="${(f.r * 0.24).toFixed(1)}" fill="${f.center}" fill-opacity="${Math.min(0.95, f.op + 0.16).toFixed(2)}"/>`;
      return `<g ${glow ? 'filter="url(#fg)"' : ''}>${p}${core}</g>`;
    })
    .join('');

  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgStart}"/>
      <stop offset="50%" stop-color="${bgMid}"/>
      <stop offset="100%" stop-color="${bgEnd}"/>
    </linearGradient>
    ${softFilter}
    ${glowFilter}
  </defs>
  <rect width="800" height="1200" fill="url(#bg)"/>
  <g filter="url(#fs)" opacity="0.45">
    <ellipse cx="180" cy="240" rx="220" ry="180" fill="${petals[0]?.fill ?? '#fff'}"/>
    <ellipse cx="640" cy="860" rx="240" ry="190" fill="${petals[1]?.fill ?? '#fff'}"/>
  </g>
  ${flowerNodes}
</svg>`);
}

const LIGHT_PPB_FLOWERS_SVG = buildFlowerSvg('#FBF7FC', '#F4F1FC', '#EFF5FD', [
  { cx: 140, cy: 170, r: 92, fill: '#F4A6CE', center: '#FCE7F3', rot: 12, op: 0.42 },
  { cx: 650, cy: 230, r: 108, fill: '#BFA7F7', center: '#EDE9FE', rot: 38, op: 0.4 },
  { cx: 290, cy: 480, r: 78, fill: '#93C5FD', center: '#EFF6FF', rot: 20, op: 0.36 },
  { cx: 690, cy: 640, r: 96, fill: '#F9A8D4', center: '#FFF1F2', rot: 54, op: 0.38 },
  { cx: 120, cy: 860, r: 112, fill: '#A5B4FC', center: '#EEF2FF', rot: 8, op: 0.36 },
  { cx: 530, cy: 1020, r: 104, fill: '#C4B5FD', center: '#F5F3FF', rot: 31, op: 0.42 },
  { cx: 360, cy: 940, r: 66, fill: '#99D5FF', center: '#F0F9FF', rot: 46, op: 0.34 },
]);

const LIGHT_PEARL_PINK_FLOWERS_SVG = buildFlowerSvg('#FCF9FB', '#FAF4F7', '#F6EFF4', [
  { cx: 150, cy: 180, r: 102, fill: '#FBCFE8', center: '#FDE68A', rot: 16, op: 0.44 },
  { cx: 660, cy: 260, r: 88, fill: '#FFFFFF', center: '#FCE7F3', rot: 42, op: 0.78 },
  { cx: 590, cy: 620, r: 110, fill: '#F9A8D4', center: '#FEF3C7', rot: 24, op: 0.36 },
  { cx: 160, cy: 690, r: 84, fill: '#FFFFFF', center: '#FBCFE8', rot: 58, op: 0.8 },
  { cx: 290, cy: 1040, r: 106, fill: '#FBCFE8', center: '#FFFBEB', rot: 10, op: 0.42 },
  { cx: 690, cy: 980, r: 78, fill: '#F5D0FE', center: '#FFFFFF', rot: 33, op: 0.36 },
]);

const DARK_RAINBOW_AURORA_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <filter id="da" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="54"/>
    </filter>
    <linearGradient id="dbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0B1026"/>
      <stop offset="52%" stop-color="#0D1433"/>
      <stop offset="100%" stop-color="#140D2D"/>
    </linearGradient>
    <linearGradient id="dr1" x1="0" y1="0" x2="1" y2="0.6">
      <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.34"/>
      <stop offset="32%" stop-color="#EC4899" stop-opacity="0.28"/>
      <stop offset="68%" stop-color="#38BDF8" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#34D399" stop-opacity="0.22"/>
    </linearGradient>
    <linearGradient id="dr2" x1="1" y1="0" x2="0" y2="0.8">
      <stop offset="0%" stop-color="#FB923C" stop-opacity="0.18"/>
      <stop offset="35%" stop-color="#EC4899" stop-opacity="0.26"/>
      <stop offset="70%" stop-color="#6366F1" stop-opacity="0.30"/>
      <stop offset="100%" stop-color="#10B981" stop-opacity="0.20"/>
    </linearGradient>
  </defs>
  <rect width="800" height="1200" fill="url(#dbg)"/>
  <g filter="url(#da)">
    <path d="M-100 220 C160 80, 440 330, 900 150 L900 400 C460 560, 140 330, -100 470 Z" fill="url(#dr1)"/>
    <path d="M-100 660 C220 500, 500 760, 900 560 L900 840 C500 1000, 180 760, -100 900 Z" fill="url(#dr2)"/>
    <ellipse cx="180" cy="960" rx="260" ry="160" fill="#22C55E" fill-opacity="0.12"/>
    <ellipse cx="680" cy="1000" rx="240" ry="150" fill="#F97316" fill-opacity="0.13"/>
  </g>
</svg>`);

function buildStars(count: number, seed: number): string {
  let out = '';
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const x = (rand() * 800).toFixed(1);
    const y = (rand() * 1200).toFixed(1);
    const r = (0.7 + rand() * 1.9).toFixed(1);
    const op = (0.35 + rand() * 0.6).toFixed(2);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFFFFF" fill-opacity="${op}"/>`;
  }
  return out;
}

const DARK_GALAXY_NEBULA_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <filter id="nb" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="52"/>
    </filter>
    <linearGradient id="ng" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#070618"/>
      <stop offset="50%" stop-color="#110B30"/>
      <stop offset="100%" stop-color="#08122E"/>
    </linearGradient>
  </defs>
  <rect width="800" height="1200" fill="url(#ng)"/>
  <g filter="url(#nb)">
    <ellipse cx="220" cy="280" rx="280" ry="190" fill="#7C3AED" fill-opacity="0.44"/>
    <ellipse cx="590" cy="460" rx="260" ry="180" fill="#2563EB" fill-opacity="0.38"/>
    <ellipse cx="320" cy="700" rx="280" ry="180" fill="#C026D3" fill-opacity="0.34"/>
    <ellipse cx="620" cy="960" rx="240" ry="170" fill="#06B6D4" fill-opacity="0.24"/>
  </g>
  ${buildStars(95, 42)}
</svg>`);

const DARK_DEEP_BLUE_SEA_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="ds" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#092147"/>
      <stop offset="45%" stop-color="#071936"/>
      <stop offset="100%" stop-color="#040C1F"/>
    </linearGradient>
    <filter id="dw" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="30"/>
    </filter>
  </defs>
  <rect width="800" height="1200" fill="url(#ds)"/>
  <g filter="url(#dw)">
    <path d="M-100 140 Q200 40 460 170 T900 110 L900 280 Q580 360 320 250 T-100 310 Z" fill="#1D6FA5" fill-opacity="0.28"/>
    <path d="M-100 470 Q220 380 480 510 T900 450 L900 620 Q600 700 340 590 T-100 630 Z" fill="#0EA5E9" fill-opacity="0.18"/>
    <path d="M-100 800 Q200 710 460 830 T900 780 L900 940 Q600 1010 340 900 T-100 960 Z" fill="#14B8A6" fill-opacity="0.14"/>
  </g>
</svg>`);

const DARK_PURPLE_GOLD_SILK_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sk" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090512"/>
      <stop offset="50%" stop-color="#22103D"/>
      <stop offset="100%" stop-color="#0B0614"/>
    </linearGradient>
    <linearGradient id="gs" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FDE68A" stop-opacity="0"/>
      <stop offset="50%" stop-color="#F59E0B" stop-opacity="0.46"/>
      <stop offset="100%" stop-color="#FDE68A" stop-opacity="0"/>
    </linearGradient>
    <filter id="sf" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="24"/>
    </filter>
  </defs>
  <rect width="800" height="1200" fill="url(#sk)"/>
  <g filter="url(#sf)">
    <path d="M-120 300 C180 120, 460 440, 920 200 L920 360 C460 600, 180 280, -120 460 Z" fill="#6D28D9" fill-opacity="0.34"/>
    <path d="M-120 680 C220 500, 520 820, 920 600 L920 760 C520 980, 220 660, -120 840 Z" fill="#581C87" fill-opacity="0.38"/>
  </g>
  <path d="M-80 280 C200 110, 470 430, 880 190" fill="none" stroke="url(#gs)" stroke-width="6"/>
  <path d="M-80 690 C220 510, 510 830, 880 610" fill="none" stroke="url(#gs)" stroke-width="5"/>
  <path d="M-80 940 C240 820, 540 1060, 880 900" fill="none" stroke="url(#gs)" stroke-width="3.5"/>
</svg>`);

const DARK_MILKY_WAY_SVG = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="mw" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#050817"/>
      <stop offset="50%" stop-color="#0A1026"/>
      <stop offset="100%" stop-color="#070B1E"/>
    </linearGradient>
    <filter id="mb" x="-35%" y="-35%" width="170%" height="170%">
      <feGaussianBlur stdDeviation="46"/>
    </filter>
  </defs>
  <rect width="800" height="1200" fill="url(#mw)"/>
  <g filter="url(#mb)">
    <path d="M-80 1120 L740 -80 L920 40 L100 1240 Z" fill="#818CF8" fill-opacity="0.22"/>
    <path d="M40 1160 L780 -40 L840 10 L120 1200 Z" fill="#E0E7FF" fill-opacity="0.22"/>
    <ellipse cx="420" cy="580" rx="220" ry="120" transform="rotate(-55 420 580)" fill="#C4B5FD" fill-opacity="0.28"/>
  </g>
  ${buildStars(130, 137)}
</svg>`);

const DARK_GLOWING_FLOWERS_SVG = buildFlowerSvg(
  '#090D24',
  '#111132',
  '#170C2E',
  [
    { cx: 145, cy: 190, r: 96, fill: '#A855F7', center: '#E9D5FF', rot: 14, op: 0.44 },
    { cx: 650, cy: 250, r: 108, fill: '#38BDF8', center: '#E0F2FE', rot: 40, op: 0.4 },
    { cx: 290, cy: 520, r: 82, fill: '#F472B6', center: '#FCE7F3', rot: 22, op: 0.42 },
    { cx: 690, cy: 670, r: 94, fill: '#818CF8', center: '#E0E7FF', rot: 56, op: 0.4 },
    { cx: 130, cy: 890, r: 108, fill: '#EC4899', center: '#FBCFE8', rot: 8, op: 0.36 },
    { cx: 540, cy: 1030, r: 98, fill: '#60A5FA', center: '#DBEAFE', rot: 30, op: 0.38 },
  ],
  true
);

const DARK_ELEGANT_FLOWERS_SVG = buildFlowerSvg('#120B1F', '#1E1130', '#160E24', [
  { cx: 160, cy: 200, r: 104, fill: '#BE185D', center: '#FBCFE8', rot: 18, op: 0.36 },
  { cx: 650, cy: 270, r: 92, fill: '#7E22CE', center: '#DDD6FE', rot: 44, op: 0.38 },
  { cx: 600, cy: 640, r: 112, fill: '#9D174D', center: '#F9A8D4', rot: 26, op: 0.34 },
  { cx: 150, cy: 730, r: 88, fill: '#9333EA', center: '#E9D5FF', rot: 52, op: 0.34 },
  { cx: 340, cy: 1030, r: 106, fill: '#A21CAF', center: '#F5D0FE', rot: 12, op: 0.34 },
  { cx: 700, cy: 990, r: 78, fill: '#DB2777', center: '#FCE7F3', rot: 35, op: 0.3 },
]);

export const BUILTIN_WALLPAPERS: WallpaperDef[] = [
  // 7 Light Wallpapers
  {
    id: 'light-pearl-aurora',
    tone: 'light',
    labelId: 'Aurora Mutiara Pelangi',
    labelEn: 'Pearl Aurora Rainbow',
    labelAr: 'أورورا لؤلؤية قزحية',
    baseColor: '#FAF6F9',
    cssImage: LIGHT_PEARL_AURORA_SVG,
  },
  {
    id: 'light-blue-sky-clouds',
    tone: 'light',
    labelId: 'Langit Biru Awan Putih',
    labelEn: 'Blue Sky & White Clouds',
    labelAr: 'سماء زرقاء وسحب بيضاء',
    baseColor: '#9CD4FA',
    cssImage: LIGHT_BLUE_SKY_CLOUDS_SVG,
  },
  {
    id: 'light-turquoise-sea',
    tone: 'light',
    labelId: 'Laut Toska Jernih',
    labelEn: 'Clear Turquoise Sea',
    labelAr: 'بحر فيروزي صافٍ',
    baseColor: '#87EFE4',
    cssImage: LIGHT_TURQUOISE_SEA_SVG,
  },
  {
    id: 'light-pastel-clouds',
    tone: 'light',
    labelId: 'Awan Pink Ungu Pastel',
    labelEn: 'Pastel Pink Purple Clouds',
    labelAr: 'سحب باستيل وردية وبنفسجية',
    baseColor: '#EFE7FF',
    cssImage: LIGHT_PASTEL_CLOUDS_SVG,
  },
  {
    id: 'light-golden-morning',
    tone: 'light',
    labelId: 'Langit Pagi Emas Lembut',
    labelEn: 'Soft Golden Morning Sky',
    labelAr: 'سماء صباح ذهبية ناعمة',
    baseColor: '#FAF1E2',
    cssImage: LIGHT_GOLDEN_MORNING_SVG,
  },
  {
    id: 'light-pink-purple-blue-flowers',
    tone: 'light',
    labelId: 'Bunga Pink Ungu Biru',
    labelEn: 'Pink, Purple & Blue Flowers',
    labelAr: 'زهور وردية وبنفسجية وزرقاء',
    baseColor: '#F4F1FC',
    cssImage: LIGHT_PPB_FLOWERS_SVG,
  },
  {
    id: 'light-pearl-white-pink-flowers',
    tone: 'light',
    labelId: 'Bunga Putih Mutiara Pink',
    labelEn: 'Pearl White & Pink Flowers',
    labelAr: 'زهور بيضاء لؤلؤية ووردية',
    baseColor: '#FAF4F7',
    cssImage: LIGHT_PEARL_PINK_FLOWERS_SVG,
  },
  // 7 Dark Wallpapers
  {
    id: 'dark-rainbow-aurora',
    tone: 'dark',
    labelId: 'Aurora Pelangi Gelap',
    labelEn: 'Rainbow Aurora',
    labelAr: 'أورورا قزحية داكنة',
    baseColor: '#0B1026',
    cssImage: DARK_RAINBOW_AURORA_SVG,
  },
  {
    id: 'dark-galaxy-nebula',
    tone: 'dark',
    labelId: 'Nebula Galaksi Berbintang',
    labelEn: 'Purple Blue Galaxy Nebula',
    labelAr: 'سديم مجرة بنفسجي وأزرق',
    baseColor: '#0B0822',
    cssImage: DARK_GALAXY_NEBULA_SVG,
  },
  {
    id: 'dark-deep-blue-sea',
    tone: 'dark',
    labelId: 'Laut Biru Tua Dalam',
    labelEn: 'Deep Dark Blue Sea',
    labelAr: 'بحر أزرق داكن عميق',
    baseColor: '#071936',
    cssImage: DARK_DEEP_BLUE_SEA_SVG,
  },
  {
    id: 'dark-purple-gold-silk',
    tone: 'dark',
    labelId: 'Sutra Hitam Ungu Emas',
    labelEn: 'Black Purple Gold Silk',
    labelAr: 'حرير أسود وبنفسجي وذهبي',
    baseColor: '#120822',
    cssImage: DARK_PURPLE_GOLD_SILK_SVG,
  },
  {
    id: 'dark-milky-way',
    tone: 'dark',
    labelId: 'Langit Malam Bima Sakti',
    labelEn: 'Milky Way Night Sky',
    labelAr: 'سماء ليل درب التبانة',
    baseColor: '#070B1E',
    cssImage: DARK_MILKY_WAY_SVG,
  },
  {
    id: 'dark-glowing-flowers',
    tone: 'dark',
    labelId: 'Bunga Menyala Gelap',
    labelEn: 'Glowing Flowers on Dark',
    labelAr: 'زهور متوهجة على خلفية داكنة',
    baseColor: '#0E0F28',
    cssImage: DARK_GLOWING_FLOWERS_SVG,
  },
  {
    id: 'dark-elegant-flowers',
    tone: 'dark',
    labelId: 'Bunga Pink Ungu Elegan',
    labelEn: 'Elegant Pink Purple Flowers',
    labelAr: 'زهور وردية وبنفسجية أنيقة',
    baseColor: '#160E24',
    cssImage: DARK_ELEGANT_FLOWERS_SVG,
  },
];

export function getBuiltinWallpaper(id: BuiltinWallpaperId): WallpaperDef | undefined {
  return BUILTIN_WALLPAPERS.find((w) => w.id === id);
}

const DEFAULT_CONFIG: WallpaperConfig = {
  all: { type: 'default' },
  dashboard: null,
};

function sanitizeSelection(raw: unknown): WallpaperSelection {
  if (!raw || typeof raw !== 'object') return { type: 'default' };
  const rec = raw as Record<string, unknown>;
  if (rec.type === 'builtin' && typeof rec.id === 'string') {
    if (BUILTIN_WALLPAPERS.some((w) => w.id === rec.id)) {
      return { type: 'builtin', id: rec.id as BuiltinWallpaperId };
    }
  }
  if (rec.type === 'custom' && typeof rec.dataUrl === 'string' && rec.dataUrl.startsWith('data:image/')) {
    return {
      type: 'custom',
      dataUrl: rec.dataUrl,
      posX: typeof rec.posX === 'number' ? Math.max(0, Math.min(100, rec.posX)) : 50,
      posY: typeof rec.posY === 'number' ? Math.max(0, Math.min(100, rec.posY)) : 50,
      scale: typeof rec.scale === 'number' ? Math.max(1, Math.min(2.2, rec.scale)) : 1,
      tone: rec.tone === 'light' ? 'light' : 'dark',
    };
  }
  return { type: 'default' };
}

export function getWallpaperConfig(): WallpaperConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(WALLPAPER_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      all: sanitizeSelection(parsed.all),
      dashboard: parsed.dashboard ? sanitizeSelection(parsed.dashboard) : null,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveWallpaperConfig(next: WallpaperConfig): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(WALLPAPER_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(WALLPAPER_CHANGE_EVENT, { detail: next }));
    return true;
  } catch {
    return false;
  }
}

export function applyWallpaper(selection: WallpaperSelection, scope: WallpaperScope): boolean {
  const current = getWallpaperConfig();
  const next: WallpaperConfig =
    scope === 'all'
      ? { all: selection, dashboard: null }
      : { all: current.all, dashboard: selection };
  return saveWallpaperConfig(next);
}

export function restoreDefaultWallpaper(): void {
  saveWallpaperConfig({ all: { type: 'default' }, dashboard: null });
}

export function isDashboardScreenForRole(screen: AppScreenId, userMode: ActiveUserMode): boolean {
  if (userMode === 'driver') {
    return (
      screen === 'mobility' ||
      screen === 'mobility-driver' ||
      screen === 'mobility-driver-register' ||
      screen === 'mobility-driver-orders' ||
      screen === 'mobility-driver-active' ||
      screen === 'mobility-driver-complete' ||
      screen === 'mobility-driver-earnings' ||
      screen === 'mobility-driver-profile'
    );
  }
  return (
    screen === 'mobility-customer' ||
    screen === 'mobility-ride' ||
    screen === 'mobility-ride-active' ||
    screen === 'mobility-pickup-sim' ||
    screen === 'mobility-food' ||
    screen === 'mobility-courier' ||
    screen === 'mobility-history'
  );
}

export function resolveActiveWallpaper(
  config: WallpaperConfig,
  screen: AppScreenId,
  userMode: ActiveUserMode
): WallpaperSelection {
  if (isDashboardScreenForRole(screen, userMode) && config.dashboard) {
    return config.dashboard;
  }
  return config.all;
}

export function useWallpaperConfig(): WallpaperConfig {
  const [config, setConfig] = useState<WallpaperConfig>(() => getWallpaperConfig());

  useEffect(() => {
    const sync = () => setConfig(getWallpaperConfig());
    const handleCustom = (e: Event) => {
      const detail = (e as CustomEvent<WallpaperConfig>).detail;
      if (detail) setConfig(detail);
      else sync();
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === WALLPAPER_STORAGE_KEY) sync();
    };
    window.addEventListener(WALLPAPER_CHANGE_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(WALLPAPER_CHANGE_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return config;
}

/**
 * Compress a user-selected gallery photo purely on-device via canvas.
 * Never uploads to any server. Also computes luminance tone for text contrast scrim.
 */
export async function compressGalleryPhoto(
  file: File
): Promise<{ dataUrl: string; tone: WallpaperTone }> {
  const imageDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak didukung'));
    el.src = imageDataUrl;
  });

  const maxSide = 1080;
  const ratio = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const targetW = Math.max(1, Math.round((img.naturalWidth || 800) * ratio));
  const targetH = Math.max(1, Math.round((img.naturalHeight || 800) * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia di perangkat ini');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Sample average perceived luminance on a tiny grid
  let sumLum = 0;
  let count = 0;
  try {
    const sampleW = Math.min(32, targetW);
    const sampleH = Math.min(32, targetH);
    const tmp = document.createElement('canvas');
    tmp.width = sampleW;
    tmp.height = sampleH;
    const tctx = tmp.getContext('2d');
    if (tctx) {
      tctx.drawImage(canvas, 0, 0, sampleW, sampleH);
      const data = tctx.getImageData(0, 0, sampleW, sampleH).data;
      for (let i = 0; i < data.length; i += 4) {
        sumLum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        count++;
      }
    }
  } catch {
    // Default dark tone if pixel read fails
  }
  const avgLum = count > 0 ? sumLum / count : 80;
  const tone: WallpaperTone = avgLum > 140 ? 'light' : 'dark';

  let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  if (dataUrl.length > 900_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.55);
  }
  if (dataUrl.length > 1_400_000) {
    const smallerCanvas = document.createElement('canvas');
    const s = 0.7;
    smallerCanvas.width = Math.max(1, Math.round(targetW * s));
    smallerCanvas.height = Math.max(1, Math.round(targetH * s));
    const sctx = smallerCanvas.getContext('2d');
    if (sctx) {
      sctx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.58);
    }
  }

  return { dataUrl, tone };
}
