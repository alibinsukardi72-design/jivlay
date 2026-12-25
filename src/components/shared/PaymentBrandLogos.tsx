import React from 'react';
import { Landmark } from 'lucide-react';

export type PaymentBrandId =
  | 'qris'
  | 'bank_transfer'
  | 'bca'
  | 'bri'
  | 'bni'
  | 'mandiri'
  | 'ewallet'
  | 'ovo'
  | 'dana'
  | 'shopeepay'
  | 'jivpay';

export type BrandLogoSize = 'sm' | 'md' | 'lg';

interface LogoProps {
  size?: BrandLogoSize;
  showLabel?: boolean;
  className?: string;
}

/**
 * OVO: kotak ungu (#4C3494) dengan tulisan OVO putih.
 */
export const OvoLogo: React.FC<LogoProps> = ({ size = 'sm', showLabel = false, className = '' }) => {
  const boxCls =
    size === 'lg'
      ? 'w-32 h-32 rounded-3xl shadow-[0_14px_32px_rgba(76,52,148,0.35)]'
      : size === 'md'
        ? 'w-14 h-14 rounded-2xl shadow-sm'
        : 'w-11 h-11 rounded-xl';
  const textCls =
    size === 'lg'
      ? 'text-[38px] tracking-[0.06em]'
      : size === 'md'
        ? 'text-[16px] tracking-[0.04em]'
        : 'text-[13px] tracking-[0.04em]';

  return (
    <div className={`inline-flex flex-col items-center gap-1.5 ${className}`}>
      <div
        className={`${boxCls} bg-[#4C3494] flex items-center justify-center shrink-0`}
        aria-label="Logo OVO"
      >
        <span className={`font-display font-extrabold text-white leading-none ${textCls}`}>
          OVO
        </span>
      </div>
      {showLabel && (
        <span
          className={`font-display font-extrabold text-[#4C3494] leading-none ${
            size === 'lg' ? 'text-xl mt-1' : 'text-[11px]'
          }`}
        >
          OVO
        </span>
      )}
    </div>
  );
};

/**
 * DANA: lingkaran biru (#118EEA) dengan tulisan DANA biru.
 */
export const DanaLogo: React.FC<LogoProps> = ({ size = 'sm', showLabel = true, className = '' }) => {
  const circleCls =
    size === 'lg'
      ? 'w-32 h-32 shadow-[0_14px_32px_rgba(17,142,234,0.32)]'
      : size === 'md'
        ? 'w-14 h-14 shadow-sm'
        : 'w-10 h-10';
  const svgCls = size === 'lg' ? 'w-16 h-16' : size === 'md' ? 'w-7 h-7' : 'w-5 h-5';

  return (
    <div className={`inline-flex flex-col items-center gap-1.5 ${className}`}>
      <div
        className={`${circleCls} rounded-full bg-[#118EEA] flex items-center justify-center shrink-0`}
        aria-label="Logo DANA"
      >
        <svg viewBox="0 0 64 64" className={svgCls} fill="none" aria-hidden="true">
          <path
            d="M12 25.5C19 20.5 26 20.5 32 25.5C38 30.5 45 30.5 52 25.5V40.5C45 45.5 38 45.5 32 40.5C26 35.5 19 35.5 12 40.5V25.5Z"
            fill="#FFFFFF"
          />
          <path
            d="M12 31.5C19 26.5 26 26.5 32 31.5C38 36.5 45 36.5 52 31.5"
            stroke="#118EEA"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {showLabel && (
        <span
          className={`font-display font-extrabold text-[#118EEA] tracking-wide leading-none ${
            size === 'lg' ? 'text-3xl mt-1' : size === 'md' ? 'text-xs' : 'text-[11px]'
          }`}
        >
          DANA
        </span>
      )}
    </div>
  );
};

/**
 * ShopeePay: dompet oranye (#EE4D2D) dengan huruf S putih, tulisan ShopeePay oranye.
 */
export const ShopeePayLogo: React.FC<LogoProps> = ({
  size = 'sm',
  showLabel = true,
  className = '',
}) => {
  const svgCls = size === 'lg' ? 'w-32 h-32 drop-shadow-[0_14px_28px_rgba(238,77,45,0.32)]' : size === 'md' ? 'w-14 h-14' : 'w-10 h-10';

  return (
    <div className={`inline-flex flex-col items-center gap-1.5 ${className}`}>
      <svg viewBox="0 0 64 64" className={svgCls} fill="none" aria-label="Logo ShopeePay">
        {/* Wallet flap */}
        <path
          d="M14 21L44 13C47.3 12.1 50.5 14.6 50.5 18V22H14V21Z"
          fill="#FF6B4A"
        />
        {/* Wallet body */}
        <rect x="8" y="20" width="48" height="33" rx="8" fill="#EE4D2D" />
        {/* Wallet clasp */}
        <rect x="44" y="32" width="12" height="9" rx="4.5" fill="#FF8C73" />
        <circle cx="48.5" cy="36.5" r="2.2" fill="#FFFFFF" />
        {/* Bold white S */}
        <text
          x="29"
          y="44.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="24"
          fontWeight="800"
          fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
        >
          S
        </text>
      </svg>
      {showLabel && (
        <span
          className={`font-display font-extrabold text-[#EE4D2D] leading-none whitespace-nowrap ${
            size === 'lg' ? 'text-3xl mt-1' : size === 'md' ? 'text-[11px]' : 'text-[10px]'
          }`}
        >
          ShopeePay
        </span>
      )}
    </div>
  );
};

/**
 * QRIS: tulisan QRIS hitam, huruf Q seperti kode QR.
 */
export const QrisLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const qSize = size === 'lg' ? 'w-16 h-16' : size === 'md' ? 'w-9 h-9' : 'w-6 h-6';
  const textCls =
    size === 'lg'
      ? 'text-[56px] tracking-[0.04em]'
      : size === 'md'
        ? 'text-[30px] tracking-[0.03em]'
        : 'text-[20px] tracking-[0.02em]';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-6 rounded-3xl bg-white border-2 border-slate-200 shadow-[0_14px_32px_rgba(15,23,42,0.12)] gap-2'
      : size === 'md'
        ? 'px-4 py-2.5 rounded-2xl bg-white border border-slate-200 gap-1.5'
        : 'px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 gap-1';

  return (
    <div
      className={`inline-flex items-center justify-center ${wrapCls} ${className}`}
      aria-label="Logo QRIS"
    >
      {/* Stylized Q rendered as crisp black QR-code blocks */}
      <svg viewBox="0 0 40 40" className={`${qSize} shrink-0`} fill="none" aria-hidden="true">
        {/* Top-left QR finder square */}
        <rect x="2" y="2" width="16" height="16" rx="1.5" stroke="#111827" strokeWidth="4" />
        <rect x="7" y="7" width="6" height="6" fill="#111827" />
        {/* Top-right QR blocks */}
        <rect x="23" y="2" width="6" height="6" fill="#111827" />
        <rect x="31" y="2" width="7" height="7" fill="#111827" />
        <rect x="23" y="10" width="7" height="8" fill="#111827" />
        {/* Bottom-left QR blocks */}
        <rect x="2" y="23" width="6" height="6" fill="#111827" />
        <rect x="10" y="23" width="8" height="7" fill="#111827" />
        <rect x="2" y="31" width="7" height="7" fill="#111827" />
        {/* Bottom-right QR tail forming the Q stroke */}
        <rect x="23" y="23" width="8" height="8" fill="#111827" />
        <rect x="31" y="31" width="7" height="7" fill="#111827" />
        <rect x="32" y="14" width="6" height="6" fill="#111827" />
      </svg>
      <span className={`font-display font-black text-[#111827] leading-none ${textCls}`}>
        RIS
      </span>
    </div>
  );
};

/**
 * Icon gedung bank untuk Transfer Bank.
 */
export const BankBuildingIcon: React.FC<{ size?: BrandLogoSize; className?: string }> = ({
  size = 'sm',
  className = '',
}) => {
  const boxCls =
    size === 'lg'
      ? 'w-24 h-24 rounded-3xl bg-gradient-to-br from-[#003D79] to-[#0060AF] text-white shadow-[0_14px_30px_rgba(0,61,121,0.3)]'
      : size === 'md'
        ? 'w-14 h-14 rounded-2xl bg-gradient-to-br from-[#003D79] to-[#0060AF] text-white'
        : 'w-10 h-10 rounded-xl bg-gradient-to-br from-[#003D79] to-[#0060AF] text-white';
  const iconCls = size === 'lg' ? 'w-12 h-12' : size === 'md' ? 'w-7 h-7' : 'w-5 h-5';

  return (
    <div className={`${boxCls} flex items-center justify-center shrink-0 ${className}`}>
      <Landmark className={iconCls} strokeWidth={2.2} />
    </div>
  );
};

/**
 * BCA: emblem biru khas BCA (#0060AF) + tulisan BCA biru.
 */
export const BcaLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const markCls = size === 'lg' ? 'w-16 h-16' : size === 'md' ? 'w-9 h-9' : 'w-5 h-5';
  const textCls = size === 'lg' ? 'text-[50px]' : size === 'md' ? 'text-[26px]' : 'text-[13px]';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-6 rounded-3xl bg-white border-2 border-[#0060AF]/20 shadow-[0_14px_32px_rgba(0,96,175,0.16)] gap-3'
      : size === 'md'
        ? 'px-4 py-2.5 rounded-2xl bg-white border border-slate-200 gap-2'
        : 'px-2 py-1 rounded-lg bg-white border border-slate-200 gap-1';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`} aria-label="Logo BCA">
      <svg viewBox="0 0 48 48" className={`${markCls} shrink-0`} fill="none" aria-hidden="true">
        <path d="M24 4C19.5 11.5 19.5 18.5 24 24C28.5 18.5 28.5 11.5 24 4Z" fill="#0060AF" />
        <path d="M24 44C19.5 36.5 19.5 29.5 24 24C28.5 29.5 28.5 36.5 24 44Z" fill="#0060AF" />
        <path d="M5 17C11 22 17.5 24.5 24 24C19.5 18 12.5 15.5 5 17Z" fill="#0060AF" />
        <path d="M43 17C37 22 30.5 24.5 24 24C28.5 18 35.5 15.5 43 17Z" fill="#0060AF" />
        <path d="M7 35C14 34 20 30 24 24C17.5 24 11 28 7 35Z" fill="#0060AF" />
        <path d="M41 35C34 34 28 30 24 24C30.5 24 37 28 41 35Z" fill="#0060AF" />
        <circle cx="24" cy="24" r="3.2" fill="#FFFFFF" />
      </svg>
      <span className={`font-display font-black italic text-[#0060AF] tracking-tight leading-none ${textCls}`}>
        BCA
      </span>
    </div>
  );
};

/**
 * BRI: kotak biru (#00529C) berlogo BRI putih + tulisan BRI biru.
 */
export const BriLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const badgeCls =
    size === 'lg'
      ? 'w-16 h-16 rounded-2xl text-[24px]'
      : size === 'md'
        ? 'w-9 h-9 rounded-xl text-[13px]'
        : 'w-5 h-5 rounded text-[8px]';
  const textCls = size === 'lg' ? 'text-[50px]' : size === 'md' ? 'text-[26px]' : 'text-[13px]';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-6 rounded-3xl bg-white border-2 border-[#00529C]/20 shadow-[0_14px_32px_rgba(0,82,156,0.16)] gap-3'
      : size === 'md'
        ? 'px-4 py-2.5 rounded-2xl bg-white border border-slate-200 gap-2'
        : 'px-2 py-1 rounded-lg bg-white border border-slate-200 gap-1';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`} aria-label="Logo BRI">
      <div
        className={`${badgeCls} bg-[#00529C] flex items-center justify-center shrink-0 font-display font-black text-white tracking-tighter leading-none`}
      >
        <svg viewBox="0 0 36 36" className="w-[78%] h-[78%]" fill="none" aria-hidden="true">
          <path d="M6 6H20C25 6 28 9 28 13C28 15.8 26.5 17.5 24 18.2C27.2 19 29.2 21.3 29.2 24.5C29.2 28.8 25.8 31 20.5 31H6V6Z" stroke="#FFFFFF" strokeWidth="3.2" strokeLinejoin="round" />
          <line x1="14" y1="6" x2="14" y2="31" stroke="#FFFFFF" strokeWidth="2.8" />
          <line x1="6" y1="18.2" x2="24" y2="18.2" stroke="#FFFFFF" strokeWidth="2.8" />
        </svg>
      </div>
      <span className={`font-display font-black text-[#00529C] tracking-tight leading-none ${textCls}`}>
        BRI
      </span>
    </div>
  );
};

/**
 * BNI: lambang 46 oranye/teal + tulisan BNI teal (#006677).
 */
export const BniLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const numCls = size === 'lg' ? 'text-[34px] px-2.5 py-1.5 rounded-2xl' : size === 'md' ? 'text-[17px] px-1.5 py-0.5 rounded-lg' : 'text-[9px] px-1 py-0.5 rounded';
  const textCls = size === 'lg' ? 'text-[50px]' : size === 'md' ? 'text-[26px]' : 'text-[13px]';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-6 rounded-3xl bg-white border-2 border-[#006677]/20 shadow-[0_14px_32px_rgba(0,102,119,0.16)] gap-3'
      : size === 'md'
        ? 'px-4 py-2.5 rounded-2xl bg-white border border-slate-200 gap-2'
        : 'px-2 py-1 rounded-lg bg-white border border-slate-200 gap-1';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`} aria-label="Logo BNI">
      <span
        className={`${numCls} bg-[#F15A23] text-white font-display font-black leading-none tracking-tight shrink-0`}
      >
        46
      </span>
      <span className={`font-display font-black text-[#006677] tracking-tight leading-none ${textCls}`}>
        BNI
      </span>
    </div>
  );
};

/**
 * Mandiri: tulisan mandiri biru tua (#003D79) dengan pita emas (#FFB700) di atasnya.
 */
export const MandiriLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const textCls = size === 'lg' ? 'text-[44px]' : size === 'md' ? 'text-[22px]' : 'text-[11px]';
  const waveCls = size === 'lg' ? 'w-32 h-6 -mb-1' : size === 'md' ? 'w-16 h-3 -mb-0.5' : 'w-9 h-2 -mb-0.5';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-6 rounded-3xl bg-white border-2 border-[#003D79]/20 shadow-[0_14px_32px_rgba(0,61,121,0.16)]'
      : size === 'md'
        ? 'px-4 py-2.5 rounded-2xl bg-white border border-slate-200'
        : 'px-2 py-1 rounded-lg bg-white border border-slate-200';

  return (
    <div
      className={`inline-flex flex-col items-end justify-center ${wrapCls} ${className}`}
      aria-label="Logo Mandiri"
    >
      <svg viewBox="0 0 120 22" className={waveCls} fill="none" aria-hidden="true">
        <path
          d="M4 18C28 2 62 2 116 12C76 9 42 12 4 18Z"
          fill="#FFB700"
        />
        <path
          d="M44 10C70 4 92 4 116 10C94 8 72 9 44 14Z"
          fill="#0072CE"
        />
      </svg>
      <span className={`font-display font-black text-[#003D79] tracking-tight leading-none ${textCls}`}>
        mandiri
      </span>
    </div>
  );
};
