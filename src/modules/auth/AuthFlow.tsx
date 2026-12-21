import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Camera,
  Car,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Phone,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import { JivlayLogo } from '../../components/shared/AppUI';
import {
  PermissionResults,
  PermissionSequence,
} from '../../components/shared/PermissionSequence';
import { useApp } from '../../state/AppContext';
import { compressImageFileToDataUrl } from '../../utils/imageCompress';
import { hashPinCode } from '../../utils/jivlaySound';

type AuthRole = 'customer' | 'driver';

const DRIVER_TERMS_SECTIONS = [
  {
    title: '1. Kemitraan Resmi & Kejujuran',
    body: 'Mitra Driver JIVLAY adalah mitra independen yang wajib memberikan data identitas asli (KTP, SIM, STNK, kendaraan, dan swafoto memegang KTP) serta menjaga kejujuran selama menerima dan menyelesaikan pesanan.',
  },
  {
    title: '2. Keselamatan & Etika Berkendara',
    body: 'Mitra wajib mematuhi peraturan lalu lintas, mengenakan perlengkapan keselamatan (helm standar untuk motor atau sabuk pengaman untuk mobil), bersikap sopan kepada pelanggan, serta tidak berada di bawah pengaruh alkohol atau zat terlarang.',
  },
  {
    title: '3. Privasi Pelanggan & Perlindungan Data',
    body: 'Nomor telepon, alamat penjemputan, dan tujuan pelanggan bersifat rahasia. Mitra dilarang menghubungi pelanggan di luar keperluan pesanan atau menyebarkan data pribadi pelanggan kepada pihak lain.',
  },
  {
    title: '4. Transparansi Tarif & Pendapatan',
    body: 'Seluruh tarif ditampilkan secara transparan sebelum perjalanan dimulai. Komisi platform mengikuti ketentuan resmi JIVLAY dan selisih tarif jam sibuk sepenuhnya menjadi hak Mitra Driver.',
  },
  {
    title: '5. Verifikasi & Status Akun',
    body: 'Akun Driver hanya dapat menerima pesanan setelah seluruh dokumen diverifikasi dan disetujui. JIVLAY berhak membekukan sementara atau memutus kemitraan apabila ditemukan pelanggaran berat, pemalsuan dokumen, atau keluhan keselamatan.',
  },
  {
    title: '6. Persetujuan Kerja Sama',
    body: 'Dengan mencentang persetujuan ini, Anda menyatakan seluruh data yang dikirimkan benar, kendaraan dalam kondisi laik jalan, dan Anda siap mematuhi seluruh standar layanan JIVLAY.',
  },
];

/* ============================================================================
 * 1. SPLASH SCREEN
 * ============================================================================ */
export const SplashScreen: React.FC = () => {
  const { resetToRoute } = useApp();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setReady(true), 350);
    const t2 = window.setTimeout(() => {
      resetToRoute({ screen: 'onboarding' });
    }, 1800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [resetToRoute]);

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col items-center justify-between pt-[calc(var(--safe-top,0px)+1rem)] pb-[calc(var(--safe-bottom,0px)+1.75rem)] pl-safe pr-safe overflow-hidden bg-[#030516]">
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.78, scale: 1.03 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-hidden"
      >
        <img
          src="/assets/aistudio/Screenshot_20261216-121321_afc9ed30.png"
          alt="JIVLAY"
          className="w-full h-full object-cover object-center scale-[1.03]"
          draggable={false}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#030516]/40 via-transparent to-[#030516]/90" />
      </motion.div>

      <div className="relative z-10 w-full flex justify-end px-4">
        <button
          type="button"
          onClick={() => resetToRoute({ screen: 'onboarding' })}
          className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-white/90 crystal-glass hover:bg-white/[0.12]"
        >
          Lewati
        </button>
      </div>

      <div className="relative z-10 flex-1 min-h-0 w-full" aria-hidden="true" />

      <div
        className={`relative z-10 w-full max-w-md px-4 space-y-2.5 transition-opacity duration-300 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={() => resetToRoute({ screen: 'onboarding' })}
          className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
        >
          <span>Mulai</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. HALAMAN AWAL — HANYA 2 TOMBOL BESAR: [CUSTOMER] | [DRIVER]
 *    Tanpa izin di halaman awal, tanpa Facebook login, link legal aktif
 * ============================================================================ */
export const OnboardingScreen: React.FC = () => {
  const { navigate } = useApp();

  const chooseRole = (role: AuthRole) => {
    try {
      window.sessionStorage.setItem('jivlay_selected_role', role);
      window.sessionStorage.setItem('jivlay_auth_flow_active', '1');
    } catch {
      // ignore
    }
    navigate({ screen: 'auth', params: { role } });
  };

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col pt-safe pb-safe pl-safe pr-safe overflow-y-auto scroll-area">
      <header className="flex items-center justify-center px-4 sm:px-8 h-16 shrink-0">
        <JivlayLogo size="md" />
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-6">
        <div className="w-full max-w-2xl space-y-7 text-center">
          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Selamat Datang di JIVLAY
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-md mx-auto">
              Pilih peran Anda untuk melanjutkan.
            </p>
          </div>

          {/* ONLY 2 LARGE SIDE-BY-SIDE BUTTONS: [CUSTOMER] | [DRIVER] */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
            <button
              type="button"
              onClick={() => chooseRole('customer')}
              className="group min-h-[190px] sm:min-h-[220px] rounded-3xl crystal-surface border border-cyan-400/35 hover:border-cyan-300/80 p-5 sm:p-7 flex flex-col items-center justify-center gap-4 text-center transition-all hover:bg-cyan-500/[0.08] active:scale-[0.98]"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-300/40 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Bike className="w-8 h-8 sm:w-10 sm:h-10 text-cyan-200" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-lg sm:text-2xl font-extrabold text-white tracking-wide">
                  CUSTOMER
                </p>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                  Pesan perjalanan &amp; antar cepat
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => chooseRole('driver')}
              className="group min-h-[190px] sm:min-h-[220px] rounded-3xl crystal-surface border border-violet-400/35 hover:border-violet-300/80 p-5 sm:p-7 flex flex-col items-center justify-center gap-4 text-center transition-all hover:bg-violet-500/[0.08] active:scale-[0.98]"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-violet-500/30 to-pink-600/30 border border-violet-300/40 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Car className="w-8 h-8 sm:w-10 sm:h-10 text-violet-200" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-lg sm:text-2xl font-extrabold text-white tracking-wide">
                  DRIVER
                </p>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-snug">
                  Daftar mitra &amp; mulai narik
                </p>
              </div>
            </button>
          </div>

          <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed max-w-lg mx-auto pt-2">
            Dengan melanjutkan, Anda menyetujui{' '}
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-terms' })}
              className="font-semibold text-cyan-300 underline underline-offset-4 hover:text-cyan-200"
            >
              Syarat &amp; Ketentuan
            </button>{' '}
            dan{' '}
            <button
              type="button"
              onClick={() => navigate({ screen: 'settings-privacy-policy' })}
              className="font-semibold text-cyan-300 underline underline-offset-4 hover:text-cyan-200"
            >
              Kebijakan Privasi
            </button>{' '}
            JIVLAY
          </p>
        </div>
      </main>
    </div>
  );
};

/* ============================================================================
 * REUSABLE: 6-Box OTP Input & 6-Digit PIN Input
 * ============================================================================ */
const SixDigitBoxes: React.FC<{
  value: string;
  onChange: (next: string) => void;
  masked?: boolean;
  ariaPrefix: string;
}> = ({ value, onChange, masked = false, ariaPrefix }) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  const setDigitAt = (index: number, char: string) => {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const nextArr = [...digits];
      nextArr[index] = '';
      onChange(nextArr.join(''));
      return;
    }
    if (clean.length > 1) {
      const merged = (value.slice(0, index) + clean).slice(0, 6);
      onChange(merged);
      const nextIdx = Math.min(5, merged.length - 1);
      inputRefs.current[nextIdx]?.focus();
      return;
    }
    const nextArr = [...digits];
    nextArr[index] = clean[0];
    onChange(nextArr.join(''));
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5" dir="ltr">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type={masked ? 'password' : 'text'}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          aria-label={`${ariaPrefix} ${idx + 1}`}
          value={digit}
          onChange={(e) => setDigitAt(idx, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
              inputRefs.current[idx - 1]?.focus();
            }
          }}
          className="w-full h-14 sm:h-16 rounded-2xl bg-white/[0.06] border border-white/15 focus:border-cyan-300 focus:bg-white/[0.1] text-center font-mono-num text-2xl font-bold text-white focus:outline-none transition-colors"
        />
      ))}
    </div>
  );
};

/* ============================================================================
 * REUSABLE: Document Photo Uploader (Camera / Gallery)
 * ============================================================================ */
const DocPhotoBox: React.FC<{
  label: string;
  previewUrl?: string;
  onSelect: (dataUrl: string) => void;
  capture?: 'user' | 'environment';
}> = ({ label, previewUrl, onSelect, capture }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onSelect(dataUrl);
    } catch {
      onSelect(URL.createObjectURL(file));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture={capture}
        onChange={(e) => void handleFile(e)}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className={`w-full rounded-2xl border border-dashed p-3 flex items-center gap-3 text-left transition-colors min-h-[68px] ${
          previewUrl
            ? 'border-emerald-400/55 bg-emerald-500/[0.08]'
            : 'border-white/25 bg-white/[0.03] hover:bg-white/[0.07]'
        }`}
      >
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={label}
            className="w-16 h-12 rounded-xl object-cover shrink-0 border border-white/15"
          />
        ) : (
          <div className="w-12 h-12 rounded-xl bg-white/[0.07] flex items-center justify-center shrink-0">
            {capture ? (
              <Camera className="w-5 h-5 text-cyan-300" />
            ) : (
              <Upload className="w-5 h-5 text-violet-300" />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white truncate">
            {loading ? 'Memproses foto...' : label}
          </p>
          <p className="text-xs text-slate-400">
            {previewUrl ? 'Foto tersimpan · ketuk untuk ganti' : 'Ketuk untuk buka kamera / galeri'}
          </p>
        </div>
        {previewUrl && <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />}
      </button>
    </div>
  );
};

/* ============================================================================
 * 3. AUTH & SEPARATED REGISTRATION FLOW (CUSTOMER vs DRIVER)
 *    - Customer: Phone -> 6-box OTP -> PIN (Create & Confirm) -> 4 Permissions -> Done
 *    - Driver:   Phone -> 6-box OTP -> PIN -> Driver Terms -> Docs (ALL required) -> Verification -> 4 Permissions -> Done
 *    - Login ONLY via WhatsApp or Google (NO Facebook)
 * ============================================================================ */
type FlowStep =
  | 'phone'
  | 'otp'
  | 'pin-create'
  | 'pin-confirm'
  | 'driver-terms'
  | 'driver-docs'
  | 'driver-verifying'
  | 'permissions';

export const AuthScreen: React.FC = () => {
  const {
    currentRoute,
    navigate,
    resetToRoute,
    firebaseConfigured,
    loginWithGoogleFirebase,
    completeRoleRegistration,
    submitDriverVerification,
    driverProfile,
    showToast,
  } = useApp();

  const initialRole: AuthRole = (() => {
    const paramRole = currentRoute.params?.role;
    if (paramRole === 'driver' || paramRole === 'customer') return paramRole;
    if (typeof window !== 'undefined') {
      const saved = window.sessionStorage.getItem('jivlay_selected_role');
      if (saved === 'driver') return 'driver';
    }
    return 'customer';
  })();

  const [role] = useState<AuthRole>(initialRole);
  const [step, setStep] = useState<FlowStep>('phone');
  const [busy, setBusy] = useState(false);

  // Step 1: Phone / Google
  const [googleName, setGoogleName] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleSignedIn, setGoogleSignedIn] = useState(false);
  const [phone, setPhone] = useState('');

  // Step 2: OTP
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpResendTimer, setOtpResendTimer] = useState(0);
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);

  // Step 3: PIN
  const [pinCreate, setPinCreate] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinHash, setPinHash] = useState('');

  // Driver Step 4: Terms
  const [driverTermsAccepted, setDriverTermsAccepted] = useState(false);
  const [termsWarning, setTermsWarning] = useState('');

  // Driver Step 5: Documents
  const [ktpPhotoUrl, setKtpPhotoUrl] = useState('');
  const [ktpNumber, setKtpNumber] = useState('');
  const [ktpFullName, setKtpFullName] = useState('');
  const [dob, setDob] = useState('');
  const [ktpAddress, setKtpAddress] = useState('');

  const [simPhotoUrl, setSimPhotoUrl] = useState('');
  const [simType, setSimType] = useState<'C' | 'A'>('C');
  const [simNumber, setSimNumber] = useState('');
  const [simName, setSimName] = useState('');
  const [simExpiry, setSimExpiry] = useState('');

  const [stnkPhotoUrl, setStnkPhotoUrl] = useState('');
  const [stnkNumber, setStnkNumber] = useState('');
  const [stnkOwnerName, setStnkOwnerName] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [stnkExpiry, setStnkExpiry] = useState('');

  const [vehicleFrontPhotoUrl, setVehicleFrontPhotoUrl] = useState('');
  const [vehicleBackPhotoUrl, setVehicleBackPhotoUrl] = useState('');
  const [vehicleType, setVehicleType] = useState<'motor' | 'mobil'>('motor');
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [vehicleTypeName, setVehicleTypeName] = useState('');
  const [vehicleColor, setVehicleColor] = useState('');
  const [vehicleYear, setVehicleYear] = useState('');

  const [selfieKtpPhotoUrl, setSelfieKtpPhotoUrl] = useState('');

  const [driverEmail, setDriverEmail] = useState('');
  const [currentAddress, setCurrentAddress] = useState('');
  const [docsWarning, setDocsWarning] = useState('');

  useEffect(() => {
    try {
      window.sessionStorage.setItem('jivlay_auth_flow_active', '1');
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (otpResendTimer <= 0) return;
    const t = window.setTimeout(() => setOtpResendTimer((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [otpResendTimer]);

  useEffect(() => {
    if (googleName && !ktpFullName) setKtpFullName(googleName);
    if (googleEmail && !driverEmail) setDriverEmail(googleEmail);
  }, [driverEmail, googleEmail, googleName, ktpFullName]);

  const sendOtp = async () => {
    const cleanPhone = phone.replace(/[^0-9+]/g, '').trim();
    if (cleanPhone.length < 9) {
      showToast('Masukkan nomor telepon WhatsApp yang valid');
      return false;
    }
    setOtpSending(true);
    setOtpError('');
    setDevOtpPreview(null);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        sandbox?: boolean;
        sandboxCode?: string;
      };
      if (!res.ok || !data.ok) {
        showToast(data.message || 'Gagal mengirim kode verifikasi WhatsApp');
        return false;
      }
      if (data.sandbox && data.sandboxCode) {
        setDevOtpPreview(data.sandboxCode);
      }
      setOtpResendTimer(45);
      showToast('Kode verifikasi 6 angka telah dikirim ke WhatsApp Anda');
      return true;
    } catch {
      showToast('Tidak dapat mengirim kode saat ini. Coba lagi.');
      return false;
    } finally {
      setOtpSending(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!firebaseConfigured) {
      showToast('Masuk dengan Google sedang tidak tersedia saat ini');
      return;
    }
    setBusy(true);
    try {
      const info = await loginWithGoogleFirebase({ skipRedirect: true });
      setGoogleSignedIn(true);
      if (info.displayName) setGoogleName(info.displayName);
      if (info.email) setGoogleEmail(info.email);
      showToast('Akun Google terhubung. Silakan masukkan nomor telepon Anda.');
    } catch {
      showToast('Login Google dibatalkan atau gagal');
    } finally {
      setBusy(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await sendOtp();
    if (ok) {
      setOtpCode('');
      setOtpError('');
      setStep('otp');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      setOtpError('Kode salah, coba lagi');
      return;
    }
    setBusy(true);
    setOtpError('');
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), code: otpCode }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setOtpError('Kode salah, coba lagi');
        return;
      }
      setPinCreate('');
      setPinConfirm('');
      setPinError('');
      setStep('pin-create');
      showToast('Nomor WhatsApp terverifikasi');
    } catch {
      setOtpError('Kode salah, coba lagi');
    } finally {
      setBusy(false);
    }
  };

  const handlePinCreateNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinCreate.length !== 6) {
      setPinError('Masukkan tepat 6 angka PIN');
      return;
    }
    setPinError('');
    setPinConfirm('');
    setStep('pin-confirm');
  };

  const handlePinConfirmNext = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinConfirm.length !== 6 || pinConfirm !== pinCreate) {
      setPinError('PIN konfirmasi tidak cocok, silakan ulangi');
      return;
    }
    setPinError('');
    const hashed = await hashPinCode(pinConfirm);
    setPinHash(hashed);

    if (role === 'customer') {
      setStep('permissions');
    } else {
      setTermsWarning('');
      setStep('driver-terms');
    }
  };

  const missingDriverItems = useMemo(() => {
    const missing: string[] = [];
    if (!ktpPhotoUrl) missing.push('Foto KTP');
    if (!ktpNumber.trim() || !ktpFullName.trim() || !dob.trim() || !ktpAddress.trim()) {
      missing.push('Data KTP lengkap');
    }
    if (!simPhotoUrl) missing.push('Foto SIM');
    if (!simNumber.trim() || !simName.trim() || !simExpiry.trim()) {
      missing.push('Data SIM lengkap');
    }
    if (!stnkPhotoUrl) missing.push('Foto STNK');
    if (!stnkNumber.trim() || !stnkOwnerName.trim() || !plateNumber.trim() || !stnkExpiry.trim()) {
      missing.push('Data STNK lengkap');
    }
    if (!vehicleFrontPhotoUrl) missing.push('Foto Kendaraan Depan');
    if (!vehicleBackPhotoUrl) missing.push('Foto Kendaraan Belakang');
    if (
      !vehicleBrand.trim() ||
      !vehicleTypeName.trim() ||
      !vehicleColor.trim() ||
      !vehicleYear.trim()
    ) {
      missing.push('Data Kendaraan lengkap');
    }
    if (!selfieKtpPhotoUrl) missing.push('Foto Selfie Pegang KTP');
    if (!currentAddress.trim()) missing.push('Alamat Tinggal Sekarang');
    return missing;
  }, [
    currentAddress,
    dob,
    ktpAddress,
    ktpFullName,
    ktpNumber,
    ktpPhotoUrl,
    plateNumber,
    selfieKtpPhotoUrl,
    simExpiry,
    simName,
    simNumber,
    simPhotoUrl,
    stnkExpiry,
    stnkNumber,
    stnkOwnerName,
    stnkPhotoUrl,
    vehicleBackPhotoUrl,
    vehicleBrand,
    vehicleColor,
    vehicleFrontPhotoUrl,
    vehicleTypeName,
    vehicleYear,
  ]);

  const handleSubmitDriverDocs = (e: React.FormEvent) => {
    e.preventDefault();
    if (missingDriverItems.length > 0) {
      setDocsWarning(
        `Lengkapi dulu dokumen yang belum di-upload: ${missingDriverItems.join(', ')}`
      );
      return;
    }
    setDocsWarning('');
    const modelLabel = `${vehicleBrand.trim()} ${vehicleTypeName.trim()}`.trim();
    submitDriverVerification({
      fullName: ktpFullName.trim(),
      phone: phone.trim(),
      city: currentAddress.trim().split(',').pop()?.trim() || 'Indonesia',
      dob: dob.trim(),
      ktpNumber: ktpNumber.trim(),
      ktpAddress: ktpAddress.trim(),
      ktpPhotoUrl,
      simType,
      simNumber: simNumber.trim(),
      simName: simName.trim(),
      simExpiry: simExpiry.trim(),
      simPhotoUrl,
      stnkNumber: stnkNumber.trim(),
      stnkOwnerName: stnkOwnerName.trim(),
      stnkExpiry: stnkExpiry.trim(),
      stnkPhotoUrl,
      vehicleType,
      vehicleBrand: vehicleBrand.trim(),
      vehicleTypeName: vehicleTypeName.trim(),
      vehicleColor: vehicleColor.trim(),
      vehicleYear: vehicleYear.trim(),
      vehicleModel: modelLabel,
      plateNumber: plateNumber.trim().toUpperCase(),
      vehiclePhotoUrl: vehicleFrontPhotoUrl,
      vehicleFrontPhotoUrl,
      vehicleBackPhotoUrl,
      selfieKtpPhotoUrl,
      email: driverEmail.trim() || undefined,
      currentAddress: currentAddress.trim(),
      driverTermsAcceptedAt: new Date().toISOString(),
    });
    setStep('driver-verifying');
  };

  const handlePermissionsComplete = (permResults: PermissionResults) => {
    if (role === 'customer') {
      completeRoleRegistration({
        role: 'customer',
        phone: phone.trim(),
        name: googleName || undefined,
        pinHash,
        locationLabel: permResults.locationLabel,
        coords: permResults.coords,
      });
    } else {
      completeRoleRegistration({
        role: 'driver',
        phone: phone.trim(),
        name: ktpFullName.trim() || googleName || undefined,
        pinHash,
        locationLabel: permResults.locationLabel,
        coords: permResults.coords,
        driverDocs: {
          fullName: ktpFullName.trim(),
          phone: phone.trim(),
          city: currentAddress.trim().split(',').pop()?.trim() || 'Indonesia',
          dob: dob.trim(),
          ktpNumber: ktpNumber.trim(),
          ktpAddress: ktpAddress.trim(),
          ktpPhotoUrl,
          simType,
          simNumber: simNumber.trim(),
          simName: simName.trim(),
          simExpiry: simExpiry.trim(),
          simPhotoUrl,
          stnkNumber: stnkNumber.trim(),
          stnkOwnerName: stnkOwnerName.trim(),
          stnkExpiry: stnkExpiry.trim(),
          stnkPhotoUrl,
          vehicleType,
          vehicleBrand: vehicleBrand.trim(),
          vehicleTypeName: vehicleTypeName.trim(),
          vehicleColor: vehicleColor.trim(),
          vehicleYear: vehicleYear.trim(),
          vehicleModel: `${vehicleBrand.trim()} ${vehicleTypeName.trim()}`.trim(),
          plateNumber: plateNumber.trim().toUpperCase(),
          vehicleFrontPhotoUrl,
          vehicleBackPhotoUrl,
          selfieKtpPhotoUrl,
          email: driverEmail.trim() || undefined,
          currentAddress: currentAddress.trim(),
          driverTermsAcceptedAt: new Date().toISOString(),
        },
      });
    }
  };

  if (step === 'permissions') {
    return <PermissionSequence onComplete={handlePermissionsComplete} />;
  }

  const handleBackStep = () => {
    if (step === 'phone') {
      resetToRoute({ screen: 'onboarding' });
    } else if (step === 'otp') {
      setStep('phone');
    } else if (step === 'pin-create') {
      setStep('otp');
    } else if (step === 'pin-confirm') {
      setStep('pin-create');
    } else if (step === 'driver-terms') {
      setStep('pin-confirm');
    } else if (step === 'driver-docs') {
      setStep('driver-terms');
    } else if (step === 'driver-verifying') {
      resetToRoute({ screen: 'onboarding' });
    }
  };

  const roleBadgeLabel = role === 'driver' ? 'Pendaftaran Driver' : 'Pendaftaran Customer';

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col pt-safe pb-safe pl-safe pr-safe overflow-y-auto scroll-area">
      <header className="flex items-center justify-between px-4 sm:px-8 h-14 w-full shrink-0">
        <button
          type="button"
          onClick={handleBackStep}
          aria-label="Kembali"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/[0.08]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <JivlayLogo size="sm" />
        <span className="text-[11px] font-semibold text-cyan-200">{roleBadgeLabel}</span>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-8 py-4 pb-10">
        <div
          className={`w-full rounded-3xl crystal-surface aurora-border-glow p-5 sm:p-7 space-y-5 ${
            step === 'driver-docs' ? 'max-w-2xl' : 'max-w-md'
          }`}
        >
          {/* STEP 1: NOMOR TELEPON (+ Google Sign-In option, NO Facebook) */}
          {step === 'phone' && (
            <form onSubmit={handleSendPhoneOtp} className="space-y-5">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-bold text-white">
                  Masukkan Nomor Telepon
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {googleSignedIn
                    ? 'Akun Google berhasil terhubung. Sekarang masukkan nomor WhatsApp aktif Anda.'
                    : role === 'driver'
                      ? 'Gunakan nomor WhatsApp aktif untuk pendaftaran Mitra Driver JIVLAY.'
                      : 'Gunakan nomor WhatsApp aktif untuk masuk atau daftar cepat sebagai Customer.'}
                </p>
              </div>

              {googleSignedIn && (
                <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span className="truncate">Terhubung: {googleEmail || googleName}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Masukkan Nomor Telepon
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-cyan-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl bg-white/[0.06] border border-white/15 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={otpSending}
                className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold disabled:opacity-60"
              >
                {otpSending ? 'Mengirim...' : 'Kirim Kode Verifikasi WA'}
              </button>

              {!googleSignedIn && (
                <>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex-1 h-px bg-white/10" />
                    <span>atau</span>
                    <span className="flex-1 h-px bg-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleGoogleLogin()}
                    className="w-full min-h-[48px] rounded-2xl crystal-glass hover:bg-white/[0.09] text-sm font-semibold text-white flex items-center justify-center gap-2.5 disabled:opacity-60"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                      />
                    </svg>
                    <span>Lanjut dengan Google</span>
                  </button>
                </>
              )}

              <p className="text-[11px] text-center text-slate-400 leading-relaxed">
                Dengan melanjutkan, Anda menyetujui{' '}
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'settings-terms' })}
                  className="text-cyan-300 underline"
                >
                  Syarat &amp; Ketentuan
                </button>{' '}
                dan{' '}
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'settings-privacy-policy' })}
                  className="text-cyan-300 underline"
                >
                  Kebijakan Privasi
                </button>{' '}
                JIVLAY.
              </p>
            </form>
          )}

          {/* STEP 2: 6-BOX OTP WHATSAPP */}
          {step === 'otp' && (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-5">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-bold text-white">
                  Masukkan Kode Verifikasi
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  Kode 6 angka telah dikirim ke WhatsApp <strong className="text-white">{phone}</strong>
                </p>
              </div>

              {devOtpPreview && (
                <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-100">
                  Kode sementara: <strong className="font-mono-num text-sm">{devOtpPreview}</strong>
                </div>
              )}

              <SixDigitBoxes
                value={otpCode}
                onChange={(val) => {
                  setOtpCode(val);
                  if (otpError) setOtpError('');
                }}
                ariaPrefix="Digit kode OTP"
              />

              {otpError && (
                <p className="text-xs font-semibold text-rose-300 text-center">
                  {otpError}
                </p>
              )}

              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold disabled:opacity-50"
              >
                {busy ? 'Memeriksa...' : 'Verifikasi Kode'}
              </button>

              <button
                type="button"
                disabled={otpSending || otpResendTimer > 0}
                onClick={() => void sendOtp()}
                className="w-full min-h-[44px] rounded-xl crystal-glass text-xs font-semibold text-cyan-200 disabled:text-slate-400"
              >
                {otpResendTimer > 0
                  ? `Kirim Ulang Kode (${otpResendTimer}d)`
                  : 'Kirim Ulang Kode'}
              </button>
            </form>
          )}

          {/* STEP 3a: BUAT PIN 6 ANGKA */}
          {step === 'pin-create' && (
            <form onSubmit={handlePinCreateNext} className="space-y-5">
              <div className="space-y-1.5 text-center">
                <div className="w-14 h-14 rounded-2xl bg-violet-500/15 border border-violet-400/30 mx-auto flex items-center justify-center mb-3">
                  <ShieldCheck className="w-7 h-7 text-violet-300" />
                </div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Buat PIN 6 Angka
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  PIN ini melindungi keamanan akun JIVLAY Anda.
                </p>
              </div>

              <SixDigitBoxes
                value={pinCreate}
                onChange={(val) => {
                  setPinCreate(val);
                  if (pinError) setPinError('');
                }}
                masked
                ariaPrefix="Digit PIN baru"
              />

              {pinError && (
                <p className="text-xs font-semibold text-rose-300 text-center">{pinError}</p>
              )}

              <button
                type="submit"
                disabled={pinCreate.length !== 6}
                className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold disabled:opacity-50"
              >
                Lanjut
              </button>
            </form>
          )}

          {/* STEP 3b: KONFIRMASI PIN 6 ANGKA */}
          {step === 'pin-confirm' && (
            <form onSubmit={(e) => void handlePinConfirmNext(e)} className="space-y-5">
              <div className="space-y-1.5 text-center">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 mx-auto flex items-center justify-center mb-3">
                  <ShieldCheck className="w-7 h-7 text-emerald-300" />
                </div>
                <h1 className="font-display text-2xl font-bold text-white">
                  Konfirmasi PIN 6 Angka
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  Masukkan ulang PIN 6 angka yang baru Anda buat.
                </p>
              </div>

              <SixDigitBoxes
                value={pinConfirm}
                onChange={(val) => {
                  setPinConfirm(val);
                  if (pinError) setPinError('');
                }}
                masked
                ariaPrefix="Digit konfirmasi PIN"
              />

              {pinError && (
                <p className="text-xs font-semibold text-rose-300 text-center">{pinError}</p>
              )}

              <button
                type="submit"
                disabled={pinConfirm.length !== 6}
                className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold disabled:opacity-50"
              >
                Simpan PIN &amp; Lanjut
              </button>
            </form>
          )}

          {/* DRIVER STEP 4: SYARAT & KETENTUAN DRIVER JIVLAY */}
          {step === 'driver-terms' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Syarat &amp; Ketentuan Driver JIVLAY
                </h1>
                <p className="text-xs text-slate-300">
                  Bacalah ketentuan kemitraan berikut hingga selesai sebelum mengunggah dokumen.
                </p>
              </div>

              <div className="max-h-[42vh] overflow-y-auto scroll-area rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-4">
                {DRIVER_TERMS_SECTIONS.map((sec) => (
                  <div key={sec.title} className="space-y-1">
                    <h2 className="text-sm font-bold text-white">{sec.title}</h2>
                    <p className="text-xs text-slate-300 leading-relaxed">{sec.body}</p>
                  </div>
                ))}
              </div>

              <label className="flex items-start gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={driverTermsAccepted}
                  onChange={(e) => {
                    setDriverTermsAccepted(e.target.checked);
                    if (e.target.checked) setTermsWarning('');
                  }}
                  className="sr-only"
                />
                <span
                  className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                    driverTermsAccepted
                      ? 'bg-emerald-500 border-emerald-400 text-white'
                      : 'border-white/30 bg-white/[0.04]'
                  }`}
                >
                  {driverTermsAccepted && <Check className="w-4 h-4" />}
                </span>
                <span className="text-xs sm:text-sm text-white font-medium leading-snug">
                  Saya menyetujui Syarat &amp; Ketentuan Driver JIVLAY
                </span>
              </label>

              {termsWarning && (
                <p className="text-xs font-semibold text-amber-200 text-center">
                  {termsWarning}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!driverTermsAccepted) {
                    setTermsWarning('Centang dulu untuk lanjut');
                    return;
                  }
                  setStep('driver-docs');
                }}
                className={`w-full min-h-[50px] rounded-2xl text-sm font-bold transition-all ${
                  driverTermsAccepted
                    ? 'aurora-cta text-white'
                    : 'bg-white/10 text-slate-400 border border-white/10'
                }`}
              >
                Lanjut
              </button>
            </div>
          )}

          {/* DRIVER STEP 5: LENGKAPI DOKUMEN DRIVER (WAJIB SEBELUM IZIN) */}
          {step === 'driver-docs' && (
            <form onSubmit={handleSubmitDriverDocs} className="space-y-5">
              <div className="space-y-1">
                <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Lengkapi Dokumen Driver
                </h1>
                <p className="text-xs text-slate-300">
                  Seluruh dokumen wajib di-upload dengan jelas agar proses verifikasi berjalan cepat.
                </p>
              </div>

              {/* a. FOTO KTP */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">a. Foto KTP</h2>
                <DocPhotoBox
                  label="Upload Foto KTP"
                  previewUrl={ktpPhotoUrl}
                  onSelect={setKtpPhotoUrl}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={ktpNumber}
                    onChange={(e) => setKtpNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                    placeholder="Nomor NIK KTP"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={ktpFullName}
                    onChange={(e) => setKtpFullName(e.target.value)}
                    placeholder="Nama Lengkap sesuai KTP"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    aria-label="Tanggal Lahir"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                  />
                  <input
                    type="text"
                    value={ktpAddress}
                    onChange={(e) => setKtpAddress(e.target.value)}
                    placeholder="Alamat sesuai KTP"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </section>

              {/* b. FOTO SIM */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">b. Foto SIM</h2>
                <DocPhotoBox
                  label="Upload Foto SIM"
                  previewUrl={simPhotoUrl}
                  onSelect={setSimPhotoUrl}
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSimType('C');
                      setVehicleType('motor');
                    }}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                      simType === 'C'
                        ? 'border-cyan-300 bg-cyan-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300'
                    }`}
                  >
                    SIM C (Motor)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSimType('A');
                      setVehicleType('mobil');
                    }}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                      simType === 'A'
                        ? 'border-cyan-300 bg-cyan-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300'
                    }`}
                  >
                    SIM A (Mobil)
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={simNumber}
                    onChange={(e) => setSimNumber(e.target.value)}
                    placeholder="Nomor SIM"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={simName}
                    onChange={(e) => setSimName(e.target.value)}
                    placeholder="Nama di SIM"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="date"
                    value={simExpiry}
                    onChange={(e) => setSimExpiry(e.target.value)}
                    aria-label="Masa Berlaku SIM"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                  />
                  <input
                    type="text"
                    readOnly
                    value={`Jenis SIM: SIM ${simType}`}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.03] border border-white/10 text-sm text-slate-300"
                  />
                </div>
              </section>

              {/* c. FOTO STNK */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">c. Foto STNK</h2>
                <DocPhotoBox
                  label="Upload Foto STNK"
                  previewUrl={stnkPhotoUrl}
                  onSelect={setStnkPhotoUrl}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={stnkNumber}
                    onChange={(e) => setStnkNumber(e.target.value)}
                    placeholder="Nomor STNK"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={stnkOwnerName}
                    onChange={(e) => setStnkOwnerName(e.target.value)}
                    placeholder="Nama Pemilik STNK"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="Plat Nomor (Contoh: B 1234 XYZ)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="date"
                    value={stnkExpiry}
                    onChange={(e) => setStnkExpiry(e.target.value)}
                    aria-label="Masa Berlaku STNK"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
                  />
                </div>
              </section>

              {/* d. FOTO KENDARAAN (2 WAJIB: DEPAN + BELAKANG) */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">
                  d. Foto Kendaraan (Depan &amp; Belakang)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DocPhotoBox
                    label="Upload Foto Kendaraan (DEPAN)"
                    previewUrl={vehicleFrontPhotoUrl}
                    onSelect={setVehicleFrontPhotoUrl}
                    capture="environment"
                  />
                  <DocPhotoBox
                    label="Upload Foto Kendaraan (BELAKANG)"
                    previewUrl={vehicleBackPhotoUrl}
                    onSelect={setVehicleBackPhotoUrl}
                    capture="environment"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVehicleType('motor')}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                      vehicleType === 'motor'
                        ? 'border-violet-400 bg-violet-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300'
                    }`}
                  >
                    Motor
                  </button>
                  <button
                    type="button"
                    onClick={() => setVehicleType('mobil')}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                      vehicleType === 'mobil'
                        ? 'border-violet-400 bg-violet-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300'
                    }`}
                  >
                    Mobil
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={vehicleBrand}
                    onChange={(e) => setVehicleBrand(e.target.value)}
                    placeholder="Merek Kendaraan (Contoh: Honda)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={vehicleTypeName}
                    onChange={(e) => setVehicleTypeName(e.target.value)}
                    placeholder="Tipe Kendaraan (Contoh: Vario 160)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={vehicleColor}
                    onChange={(e) => setVehicleColor(e.target.value)}
                    placeholder="Warna Kendaraan"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={vehicleYear}
                    onChange={(e) => setVehicleYear(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Tahun Kendaraan (Contoh: 2023)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </section>

              {/* e. FOTO SELFIE PEGANG KTP */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">
                  e. Foto Selfie Pegang KTP
                </h2>
                <DocPhotoBox
                  label="Upload Foto Selfie Pegang KTP"
                  previewUrl={selfieKtpPhotoUrl}
                  onSelect={setSelfieKtpPhotoUrl}
                  capture="user"
                />
              </section>

              {/* f. DATA TAMBAHAN DRIVER */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">f. Data Tambahan Driver</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={ktpFullName}
                    onChange={(e) => setKtpFullName(e.target.value)}
                    placeholder="Nama Lengkap"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    readOnly
                    value={phone}
                    aria-label="Nomor HP otomatis"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.03] border border-white/10 text-sm text-emerald-200"
                  />
                  <input
                    type="email"
                    value={driverEmail}
                    onChange={(e) => setDriverEmail(e.target.value)}
                    placeholder="Email (opsional)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="Plat Nomor"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <input
                    type="text"
                    value={currentAddress}
                    onChange={(e) => setCurrentAddress(e.target.value)}
                    placeholder="Alamat Tinggal Sekarang"
                    className="sm:col-span-2 w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </section>

              {docsWarning && (
                <div className="rounded-2xl border border-amber-400/40 bg-amber-500/15 p-3.5 text-xs text-amber-100 leading-relaxed">
                  {docsWarning}
                </div>
              )}

              <button
                type="submit"
                className={`w-full min-h-[52px] rounded-2xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                  missingDriverItems.length === 0
                    ? 'aurora-cta text-white'
                    : 'bg-white/10 border border-white/15 text-slate-300'
                }`}
              >
                <FileCheck2 className="w-4 h-4" />
                <span>Kirim Dokumen untuk Verifikasi</span>
              </button>
            </form>
          )}

          {/* DRIVER STEP 6: STATUS VERIFIKASI DOKUMEN (Izin hanya setelah disetujui) */}
          {step === 'driver-verifying' && (
            <div className="text-center space-y-5 py-3">
              {driverProfile.verificationStatus === 'approved' ? (
                <>
                  <div className="w-18 h-18 rounded-3xl bg-emerald-500/20 border border-emerald-400/40 mx-auto flex items-center justify-center p-4">
                    <CheckCircle2 className="w-10 h-10 text-emerald-300" />
                  </div>
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl font-bold text-white">
                      Dokumen Terverifikasi
                    </h1>
                    <p className="text-sm text-emerald-200 leading-relaxed">
                      Selamat! Dokumen Anda terverifikasi, Anda bisa mulai narik.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('permissions')}
                    className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold"
                  >
                    Aktifkan Izin &amp; Mulai Narik
                  </button>
                </>
              ) : (
                <>
                  <div className="w-18 h-18 rounded-3xl bg-amber-500/15 border border-amber-400/35 mx-auto flex items-center justify-center p-4">
                    <Clock className="w-10 h-10 text-amber-300" />
                  </div>
                  <div className="space-y-2">
                    <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                      Menunggu Verifikasi
                    </h1>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Dokumen Anda sedang diverifikasi, mohon tunggu.
                    </p>
                    <p className="text-xs text-slate-400">
                      Tombol Terima Order tetap terkunci sampai seluruh dokumen Anda disetujui.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => resetToRoute({ screen: 'onboarding' })}
                    className="w-full min-h-[48px] rounded-2xl crystal-glass text-sm font-semibold text-white"
                  >
                    Kembali ke Halaman Awal
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
