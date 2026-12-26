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
 * OVO: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const OvoLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[200px] h-auto max-h-40 object-contain'
      : size === 'md'
        ? 'h-12 w-auto max-w-full object-contain'
        : 'h-9 sm:h-10 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(76,52,148,0.14)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/payment-logos/ovo.png" alt="Logo OVO" className={imgCls} />
    </div>
  );
};

/**
 * DANA: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const DanaLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[260px] h-auto max-h-24 object-contain'
      : size === 'md'
        ? 'h-9 w-auto max-w-full object-contain'
        : 'h-6 sm:h-7 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(17,142,234,0.14)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/payment-logos/dana.png" alt="Logo DANA" className={imgCls} />
    </div>
  );
};

/**
 * ShopeePay: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const ShopeePayLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[260px] h-auto max-h-28 object-contain'
      : size === 'md'
        ? 'h-10 w-auto max-w-full object-contain'
        : 'h-7 sm:h-8 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(238,77,45,0.14)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/payment-logos/shopeepay.png" alt="Logo ShopeePay" className={imgCls} />
    </div>
  );
};

/**
 * QRIS: file logo asli dari referensi user, bentuk & warna tidak diubah.
 */
export const QrisLogo: React.FC<LogoProps> = ({ size = 'sm', className = '' }) => {
  const imgCls =
    size === 'lg'
      ? 'w-full max-w-[260px] h-auto max-h-28 object-contain'
      : size === 'md'
        ? 'h-10 w-auto max-w-full object-contain'
        : 'h-7 sm:h-8 w-auto max-w-full object-contain';
  const wrapCls =
    size === 'lg'
      ? 'px-8 py-7 rounded-3xl bg-white border border-slate-200 shadow-[0_14px_32px_rgba(15,23,42,0.12)]'
      : '';

  return (
    <div className={`inline-flex items-center justify-center ${wrapCls} ${className}`}>
      <img src="/assets/payment-logos/qris.png" alt="Logo QRIS" className={imgCls} />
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
