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
 * BCA: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const BcaLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[260px] h-auto max-h-24 object-contain'
      : size === 'md'
        ? 'h-9 w-auto max-w-full object-contain'
        : 'h-6 sm:h-7 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(0,48,135,0.12)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/bank-logos/bca.png" alt="Logo BCA" className={imgCls} />
    </div>
  );
};

/**
 * BRI: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const BriLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[250px] h-auto max-h-24 object-contain'
      : size === 'md'
        ? 'h-9 w-auto max-w-full object-contain'
        : 'h-6 sm:h-7 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(0,82,156,0.12)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/bank-logos/bri.png" alt="Logo BRI" className={imgCls} />
    </div>
  );
};

/**
 * BNI: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const BniLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[250px] h-auto max-h-24 object-contain'
      : size === 'md'
        ? 'h-9 w-auto max-w-full object-contain'
        : 'h-6 sm:h-7 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(0,102,119,0.12)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/bank-logos/bni.png" alt="Logo BNI" className={imgCls} />
    </div>
  );
};

/**
 * Mandiri: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const MandiriLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[260px] h-auto max-h-24 object-contain'
      : size === 'md'
        ? 'h-9 w-auto max-w-full object-contain'
        : 'h-6 sm:h-7 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(0,61,121,0.12)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/bank-logos/mandiri.png" alt="Logo Mandiri" className={imgCls} />
    </div>
  );
};
