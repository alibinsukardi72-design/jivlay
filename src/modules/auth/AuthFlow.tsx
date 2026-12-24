import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Camera,
  Car,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Phone,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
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
import { formatIndonesianPhoneInput } from '../../utils/whatsapp';

type AuthRole = 'customer' | 'driver';

type DriverServiceClass =
  | 'motor'
  | 'mobil_l'
  | 'mobil_xl'
  | 'pickup_bak'
  | 'pickup_box'
  | 'mobil_van'
  | 'engkel'
  | 'van_besar';

const DRIVER_SERVICE_OPTIONS: Array<{
  id: DriverServiceClass;
  label: string;
  sublabel: string;
  baseType: 'motor' | 'mobil';
  defaultSim: 'C' | 'A';
}> = [
  { id: 'motor', label: 'Motor', sublabel: '1 Orang', baseType: 'motor', defaultSim: 'C' },
  { id: 'mobil_l', label: 'Mobil L', sublabel: '4 Orang', baseType: 'mobil', defaultSim: 'A' },
  { id: 'mobil_xl', label: 'Mobil XL', sublabel: '6 Orang', baseType: 'mobil', defaultSim: 'A' },
  { id: 'pickup_bak', label: 'Pickup Bak', sublabel: 'Bak Terbuka', baseType: 'mobil', defaultSim: 'A' },
  { id: 'pickup_box', label: 'Pickup Box', sublabel: 'Box Tertutup', baseType: 'mobil', defaultSim: 'A' },
  { id: 'mobil_van', label: 'Mobil Van', sublabel: 'Kargo / Penumpang', baseType: 'mobil', defaultSim: 'A' },
  { id: 'engkel', label: 'Engkel', sublabel: 'Bak Besar', baseType: 'mobil', defaultSim: 'A' },
  { id: 'van_besar', label: 'Van Besar', sublabel: '12 Orang', baseType: 'mobil', defaultSim: 'A' },
];

interface AiCheckFlags {
  ktpNumberValid: boolean;
  ktpPhotoValid: boolean;
  selfieFaceMatch: boolean;
  simValid: boolean;
  stnkPlateMatch: boolean;
  vehicleSidePhotoValid: boolean;
}

interface AiVerifyResponse {
  ok: boolean;
  stage?: number;
  approved?: boolean;
  checks?: AiCheckFlags;
  faceMatchConfidence?: number;
  reasons?: string[];
  summary?: string;
  stage2DeadlineAt?: string;
  kespRequired?: boolean;
  kespDeadlineAt?: string;
  aiReceipt?: string;
  checkedAt?: string;
  message?: string;
}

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
function normalizeWaDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export const OnboardingScreen: React.FC = () => {
  const { navigate, resetToRoute, isAuthenticated } = useApp();

  const chooseRole = (role: AuthRole) => {
    try {
      window.sessionStorage.setItem('jivlay_selected_role', role);
      window.sessionStorage.setItem('jivlay_auth_flow_active', '1');
    } catch {
      // ignore
    }
    navigate({ screen: 'auth', params: { role } });
  };

  const openLogin = () => {
    if (isAuthenticated) {
      resetToRoute({ screen: 'home' });
      return;
    }
    try {
      window.sessionStorage.setItem('jivlay_auth_flow_active', '1');
    } catch {
      // ignore
    }
    navigate({ screen: 'auth', params: { mode: 'login' } });
  };

  return (
    <div className="relative w-full h-[100dvh] min-h-full bg-[#f9f8ff] flex flex-col items-center justify-center overflow-hidden px-3 py-2 gap-2">
      <div className="relative w-full max-w-[calc((100dvh-76px)*9/16)] aspect-[9/16] shrink-0 overflow-hidden select-none [container-type:inline-size]">
        <img
          src="/assets/aistudio/IMG-20261223-WA0088_287f9dab.webp"
          alt="Selamat Datang di JIVLAY"
          draggable={false}
          className="w-full h-full object-contain block pointer-events-none select-none"
        />

        {/* Replace only the baked-in "PARTNER" word with "PARTNER" */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[54%] top-[65.9%] w-[40%] h-[3.9%] flex items-center justify-center bg-[linear-gradient(180deg,rgba(250,247,255,0.88)_0%,#faf9fe_22%,#fcfbff_84%,rgba(252,251,255,0.92)_100%)]"
        >
          <span className="font-display font-extrabold text-[#080c44] tracking-[0.02em] leading-none text-[6.3cqw] whitespace-nowrap">
            PARTNER
          </span>
        </div>

        {/* Transparent overlay: CUSTOMER card -> Pendaftaran Customer */}
        <button
          type="button"
          onClick={() => chooseRole('customer')}
          aria-label="CUSTOMER — Masuk ke Pendaftaran Customer"
          className="absolute left-[3.5%] top-[40%] w-[45.1%] h-[43.4%] rounded-[24px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/80"
        />

        {/* Transparent overlay: PARTNER card -> Pendaftaran Partner */}
        <button
          type="button"
          onClick={() => chooseRole('driver')}
          aria-label="PARTNER — Masuk ke Pendaftaran Partner"
          className="absolute left-[51.4%] top-[40%] w-[45.1%] h-[43.4%] rounded-[24px] bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/80"
        />
      </div>

      <button
        type="button"
        onClick={openLogin}
        className="w-full max-w-[min(420px,calc(100vw-24px))] shrink-0 min-h-[50px] px-4 rounded-2xl bg-gradient-to-r from-[#5b21ff] via-[#7c3aed] to-[#f97316] shadow-[0_8px_24px_rgba(91,33,255,0.28)] text-white flex flex-col items-center justify-center leading-tight cursor-pointer active:scale-[0.985] transition-transform"
      >
        <span className="text-sm font-extrabold tracking-wide flex items-center gap-1.5">
          <LogIn className="w-4 h-4" />
          <span>MASUK / LOGIN</span>
        </span>
        <span className="text-[11px] font-medium text-white/90">
          Sudah punya akun? Masuk di sini
        </span>
      </button>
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
  hint?: string;
  previewUrl?: string;
  onSelect: (dataUrl: string) => void;
  capture?: 'user' | 'environment';
  requiredBadge?: boolean;
}> = ({ label, hint, previewUrl, onSelect, capture, requiredBadge = true }) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 960, 0.72);
      onSelect(dataUrl);
    } catch {
      onSelect(URL.createObjectURL(file));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1.5">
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
        className={`w-full rounded-2xl border border-dashed p-3 flex items-center gap-3 text-left transition-colors min-h-[72px] ${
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
            {capture === 'user' ? (
              <Camera className="w-5 h-5 text-cyan-300" />
            ) : (
              <Upload className="w-5 h-5 text-violet-300" />
            )}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white truncate">
            {loading ? 'Memproses foto...' : label}{' '}
            {requiredBadge && !previewUrl && (
              <span className="text-rose-300 font-bold">*</span>
            )}
          </p>
          <p className="text-xs text-slate-400 leading-snug">
            {previewUrl
              ? 'Foto siap diperiksa · ketuk untuk ganti'
              : hint || 'Ketuk untuk buka kamera / galeri'}
          </p>
        </div>
        {previewUrl && <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />}
      </button>
    </div>
  );
};

/* ============================================================================
 * 3. AUTH & SEPARATED REGISTRATION FLOW (CUSTOMER vs DRIVER)
 *    - Customer: 1. Nomor HP -> 2. OTP -> 3. Buat PIN -> 4. 4 Izin -> Selesai
 *    - Driver:   1. Nomor HP -> 2. OTP -> 3. Buat PIN -> 4. 4 Izin (Lokasi, Notifikasi, Mikrofon, Kamera)
 *                -> 5. Formulir Pendaftaran Driver Lengkap (semua kolom terpisah & wajib)
 *                -> 6. Verifikasi Otomatis AI (jika cocok -> Dashboard Driver otomatis terbuka;
 *                      jika salah -> ditolak otomatis dengan alasan jelas & Dashboard tetap terkunci)
 * ============================================================================ */
type FlowStep =
  | 'login'
  | 'phone'
  | 'otp'
  | 'pin-create'
  | 'pin-confirm'
  | 'permissions'
  | 'driver-docs'
  | 'driver-ai-result';

export const AuthScreen: React.FC = () => {
  const {
    currentRoute,
    navigate,
    resetToRoute,
    firebaseConfigured,
    loginWithGoogleFirebase,
    loginWithRegisteredPhone,
    completeRoleRegistration,
    applyDriverAiVerificationResult,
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
  const [step, setStep] = useState<FlowStep>(() => {
    if (currentRoute.params?.mode === 'login') {
      return 'login';
    }
    if (
      initialRole === 'driver' &&
      currentRoute.params?.startStep === 'docs' &&
      driverProfile.verificationStatus === 'rejected'
    ) {
      return 'driver-docs';
    }
    return 'phone';
  });
  const [busy, setBusy] = useState(false);

  // Login state (NO OTP required for registered users)
  const [loginPhone, setLoginPhone] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        return formatIndonesianPhoneInput(
          window.localStorage.getItem('jivlay_registered_phone') || ''
        );
      } catch {
        return '';
      }
    }
    return '';
  });
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Saved permission info after Step 4 for Driver
  const [permSnapshot, setPermSnapshot] = useState<PermissionResults | null>(null);

  // Step 1: Phone / Google
  const [googleName, setGoogleName] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleSignedIn, setGoogleSignedIn] = useState(false);
  const [phone, setPhone] = useState(() => formatIndonesianPhoneInput(driverProfile.phone || ''));

  // Step 2: OTP
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState('');
  const [otpSendError, setOtpSendError] = useState('');
  const [otpTargetPhone, setOtpTargetPhone] = useState('');
  const [otpChallengeToken, setOtpChallengeToken] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpResendTimer, setOtpResendTimer] = useState(0);
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);

  // Step 3: PIN
  const [pinCreate, setPinCreate] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinHash, setPinHash] = useState('');

  // Step 5: Stage 1 Fast 5-Min Driver Docs (PM 118)
  // SKCK, KK, Emergency Contact, Bank Account, Training & KESP are deferred to Stage 2!
  const [ktpFullName, setKtpFullName] = useState(() => driverProfile.fullName || '');
  const [ktpPhotoUrl, setKtpPhotoUrl] = useState(() => driverProfile.ktpPhotoUrl || '');
  const [ktpNumber, setKtpNumber] = useState(() => driverProfile.ktpNumber || '');

  const [selfiePhotoUrl, setSelfiePhotoUrl] = useState(() => driverProfile.selfieKtpPhotoUrl || '');

  const [simPhotoUrl, setSimPhotoUrl] = useState(() => driverProfile.simPhotoUrl || '');
  const [simType, setSimType] = useState<'C' | 'A'>(() => driverProfile.simType || 'C');
  const [simNumber, setSimNumber] = useState(() => driverProfile.simNumber || '');

  const [stnkPhotoUrl, setStnkPhotoUrl] = useState(() => driverProfile.stnkPhotoUrl || '');

  // Separated Vehicle Type vs Plate Number + Side Vehicle Photo!
  const [vehicleModel, setVehicleModel] = useState(() => driverProfile.vehicleModel || '');
  const [plateNumber, setPlateNumber] = useState(() => driverProfile.plateNumber || '');
  const [vehicleSidePhotoUrl, setVehicleSidePhotoUrl] = useState(
    () => driverProfile.vehicleSidePhotoUrl || driverProfile.vehiclePhotoUrl || ''
  );

  // Service Class (8 choices)
  const [serviceClass, setServiceClass] = useState<DriverServiceClass>(
    () => driverProfile.serviceClass || 'motor'
  );

  const [docsWarning, setDocsWarning] = useState('');

  // Step 6: AI Verification State
  const [aiChecking, setAiChecking] = useState(false);
  const [aiResult, setAiResult] = useState<AiVerifyResponse | null>(null);
  const [aiNetworkError, setAiNetworkError] = useState('');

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
  }, [googleName, ktpFullName]);

  // Auto-open Driver Dashboard once AI approves
  useEffect(() => {
    if (step !== 'driver-ai-result' || aiChecking || !aiResult?.approved) return;
    const timer = window.setTimeout(() => {
      resetToRoute({ screen: 'mobility-driver' });
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [aiChecking, aiResult?.approved, resetToRoute, step]);

  const sendOtp = async () => {
    const cleanPhone = phone.replace(/[^0-9+]/g, '').trim();
    if (cleanPhone.replace(/\D/g, '').length < 9) {
      const msg = 'Masukkan nomor telepon WhatsApp yang valid (contoh: +62 81234567890).';
      setOtpSendError(msg);
      showToast(msg);
      return false;
    }
    setOtpSending(true);
    setOtpError('');
    setOtpSendError('');
    setDevOtpPreview(null);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const rawText = await res.text();
      let data: {
        ok?: boolean;
        message?: string;
        reason?: string;
        phone?: string;
        cooldownSec?: number;
        retryAfterSec?: number;
        challengeToken?: string;
        sandbox?: boolean;
        sandboxCode?: string;
      } = {};
      try {
        const parsed = JSON.parse(rawText);
        if (parsed && typeof parsed === 'object') {
          data = parsed as typeof data;
        }
      } catch {
        // Leave data empty and surface rawText below.
      }
      if (!res.ok || !data.ok) {
        const errMsg =
          data.message ||
          data.reason ||
          rawText.replace(/\s+/g, ' ').trim().slice(0, 300) ||
          `Gagal mengirim OTP WhatsApp (HTTP ${res.status})`;
        if (typeof data.retryAfterSec === 'number' && data.retryAfterSec > 0) {
          setOtpResendTimer(data.retryAfterSec);
        }
        setOtpSendError(errMsg);
        showToast(errMsg);
        return false;
      }
      if (data.phone) {
        setOtpTargetPhone(data.phone);
      }
      if (typeof data.challengeToken === 'string' && data.challengeToken) {
        setOtpChallengeToken(data.challengeToken);
      }
      if (data.sandbox && data.sandboxCode) {
        setDevOtpPreview(data.sandboxCode);
      }
      setOtpResendTimer(typeof data.cooldownSec === 'number' ? data.cooldownSec : 60);
      showToast(data.message || 'Kode verifikasi 6 angka telah dikirim ke WhatsApp Anda');
      return true;
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : 'Koneksi ke server OTP terputus.';
      const errMsg = `Gagal mengirim OTP: ${detail}`;
      setOtpSendError(errMsg);
      showToast(errMsg);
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
        body: JSON.stringify({
          phone: otpTargetPhone || phone.trim(),
          code: otpCode,
          challengeToken: otpChallengeToken,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setOtpError(data.message || 'Kode salah, coba lagi');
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
    // BOTH Customer and Driver go directly to Step 4: 4 Permissions!
    setStep('permissions');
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
      setPermSnapshot(permResults);
      setDocsWarning('');
      setStep('driver-docs');
    }
  };

  const missingDriverItems = useMemo(() => {
    const missing: string[] = [];
    if (!ktpFullName.trim()) missing.push('Nama Lengkap sesuai KTP');
    if (!ktpPhotoUrl) missing.push('Foto KTP');
    if (ktpNumber.replace(/\D/g, '').length !== 16) missing.push('Nomor KTP (16 digit angka)');
    if (!selfiePhotoUrl) missing.push('Foto Selfie Wajah');
    if (!simPhotoUrl) missing.push('Foto SIM');
    if (simNumber.replace(/\D/g, '').length > 0 && simNumber.replace(/\D/g, '').length < 10) {
      missing.push('Nomor SIM (10–18 digit atau kosongkan)');
    }
    if (!stnkPhotoUrl) missing.push('Foto STNK');
    if (!vehicleModel.trim()) missing.push('Jenis Kendaraan (contoh: Honda PCX)');
    if (!plateNumber.trim()) missing.push('Nomor Plat (contoh: B 1234 JVL)');
    if (!vehicleSidePhotoUrl) missing.push('Foto Kendaraan tampak samping');
    if (!serviceClass) missing.push('Jenis Layanan');
    return missing;
  }, [
    ktpFullName,
    ktpNumber,
    ktpPhotoUrl,
    plateNumber,
    selfiePhotoUrl,
    serviceClass,
    simNumber,
    simPhotoUrl,
    stnkPhotoUrl,
    vehicleModel,
    vehicleSidePhotoUrl,
  ]);

  const runAiVerification = async () => {
    setStep('driver-ai-result');
    setAiChecking(true);
    setAiResult(null);
    setAiNetworkError('');

    const selectedSvc =
      DRIVER_SERVICE_OPTIONS.find((opt) => opt.id === serviceClass) ?? DRIVER_SERVICE_OPTIONS[0];
    const cleanPhone = phone.trim() || driverProfile.phone || '';
    const cleanKtp = ktpNumber.replace(/\D/g, '');
    const cleanSim = simNumber.replace(/\D/g, '');
    const cleanPolicePlate = plateNumber.trim().toUpperCase();

    try {
      const res = await fetch('/api/driver/verify-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanPhone,
          ktpNumber: cleanKtp,
          simNumber: cleanSim,
          simType,
          plateNumber: cleanPolicePlate,
          vehicleModel: vehicleModel.trim(),
          serviceClass,
          ktpPhoto: ktpPhotoUrl,
          selfiePhoto: selfiePhotoUrl,
          simPhoto: simPhotoUrl,
          stnkPhoto: stnkPhotoUrl,
          vehicleSidePhoto: vehicleSidePhotoUrl,
        }),
      });

      const data = (await res.json()) as AiVerifyResponse;
      if (!res.ok || !data.ok || !data.checks) {
        setAiNetworkError(
          data.message || 'Gagal menjalankan pemeriksaan otomatis. Silakan coba kirim ulang.'
        );
        return;
      }

      setAiResult(data);

      applyDriverAiVerificationResult({
        phone: cleanPhone,
        pinHash: pinHash || undefined,
        locationLabel: permSnapshot?.locationLabel,
        coords: permSnapshot?.coords,
        docs: {
          fullName: ktpFullName.trim(),
          city: permSnapshot?.locationLabel || 'Indonesia',
          ktpNumber: cleanKtp,
          ktpPhotoUrl,
          selfieKtpPhotoUrl: selfiePhotoUrl,
          simType,
          simNumber: cleanSim || undefined,
          simPhotoUrl,
          stnkPlateNumber: cleanPolicePlate,
          stnkPhotoUrl,
          vehicleSidePhotoUrl,
          vehicleType: selectedSvc.baseType,
          serviceClass,
          vehicleModel: vehicleModel.trim(),
          plateNumber: cleanPolicePlate,
          email: googleEmail || undefined,
        },
        aiResult: {
          approved: Boolean(data.approved),
          checks: {
            ...data.checks,
            faceMatchConfidence: data.faceMatchConfidence,
          },
          reasons: data.reasons ?? [],
          summary:
            data.summary ||
            (data.approved
              ? 'Verifikasi Tahap 1 berhasil! Anda langsung bisa Online. Lengkapi Tahap 2 dalam 14 hari.'
              : 'Ada dokumen Tahap 1 yang belum cocok. Periksa alasan di bawah.'),
          stage2DeadlineAt: data.stage2DeadlineAt,
          kespRequired: data.kespRequired,
          kespDeadlineAt: data.kespDeadlineAt,
          aiReceipt: data.aiReceipt,
          checkedAt: data.checkedAt || new Date().toISOString(),
        },
      });
    } catch {
      setAiNetworkError('Tidak dapat terhubung ke layanan pemeriksaan otomatis. Coba lagi.');
    } finally {
      setAiChecking(false);
    }
  };

  const handleSubmitDriverDocs = (e: React.FormEvent) => {
    e.preventDefault();
    if (missingDriverItems.length > 0) {
      setDocsWarning(
        `Semua kolom wajib diisi & tidak boleh kosong. Yang belum lengkap: ${missingDriverItems.join(', ')}.`
      );
      return;
    }
    setDocsWarning('');
    void runAiVerification();
  };

  if (step === 'permissions') {
    return <PermissionSequence onComplete={handlePermissionsComplete} />;
  }

  const handleLoginWithPhonePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const canonInput = normalizeWaDigits(loginPhone);
    if (canonInput.length < 9) {
      setLoginError('Masukkan Nomor WhatsApp yang valid.');
      return;
    }
    if (!loginPassword.trim()) {
      setLoginError('Masukkan Password / PIN yang dibuat saat daftar.');
      return;
    }
    setBusy(true);
    try {
      const candidateHash = await hashPinCode(loginPassword);
      let matchedRecord: { phone: string; pinHash: string; role?: 'customer' | 'driver' } | null =
        null;

      if (typeof window !== 'undefined') {
        try {
          const rawMap = window.localStorage.getItem('jivlay_registered_accounts');
          if (rawMap) {
            const map = JSON.parse(rawMap) as Record<
              string,
              { phone?: string; pinHash?: string; role?: 'customer' | 'driver' }
            >;
            const entry = map[canonInput];
            if (entry?.pinHash) {
              matchedRecord = {
                phone: entry.phone || loginPhone.trim(),
                pinHash: entry.pinHash,
                role: entry.role,
              };
            }
          }
          if (!matchedRecord) {
            const savedPhone = window.localStorage.getItem('jivlay_registered_phone') || '';
            const savedHash = window.localStorage.getItem('jivlay_user_pin_hash') || '';
            const savedRole = window.localStorage.getItem('jivlay_registered_role');
            if (savedHash && normalizeWaDigits(savedPhone) === canonInput) {
              matchedRecord = {
                phone: savedPhone,
                pinHash: savedHash,
                role: savedRole === 'driver' ? 'driver' : 'customer',
              };
            }
          }
        } catch {
          // ignore storage parse failure
        }
      }

      if (!matchedRecord) {
        setLoginError(
          'Nomor WhatsApp ini belum terdaftar di perangkat ini. Silakan daftar terlebih dahulu.'
        );
        return;
      }

      if (matchedRecord.pinHash !== candidateHash) {
        setLoginError('Password / PIN salah. Periksa kembali lalu coba lagi.');
        return;
      }

      // Already registered & verified: go straight to Beranda without OTP!
      loginWithRegisteredPhone(matchedRecord.phone, matchedRecord.role);
    } catch {
      setLoginError('Gagal memverifikasi login. Silakan coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const handleBackStep = () => {
    if (step === 'login' || step === 'phone') {
      resetToRoute({ screen: 'onboarding' });
    } else if (step === 'otp') {
      setStep('phone');
    } else if (step === 'pin-create') {
      setStep('otp');
    } else if (step === 'pin-confirm') {
      setStep('pin-create');
    } else if (step === 'driver-docs') {
      if (driverProfile.verificationStatus === 'rejected') {
        resetToRoute({ screen: 'mobility-driver' });
      } else {
        setStep('permissions');
      }
    } else if (step === 'driver-ai-result') {
      if (aiResult?.approved) {
        resetToRoute({ screen: 'mobility-driver' });
      } else {
        setStep('driver-docs');
      }
    }
  };

  const roleBadgeLabel =
    step === 'login'
      ? 'Masuk Akun'
      : role === 'driver'
        ? 'Pendaftaran Partner'
        : 'Pendaftaran Customer';

  const aiChecklistRows: Array<{ label: string; ok: boolean }> = aiResult?.checks
    ? [
        { label: 'Jumlah digit Nomor KTP (16 digit)', ok: aiResult.checks.ktpNumberValid },
        { label: 'Keaslian & kejelasan Foto KTP', ok: aiResult.checks.ktpPhotoValid },
        {
          label: `Kecocokan wajah Selfie & KTP${
            typeof aiResult.faceMatchConfidence === 'number' && aiResult.faceMatchConfidence > 0
              ? ` (${aiResult.faceMatchConfidence}%)`
              : ''
          }`,
          ok: aiResult.checks.selfieFaceMatch,
        },
        { label: 'Keaslian & kejelasan Foto SIM', ok: aiResult.checks.simValid },
        { label: 'Kecocokan STNK & Nomor Plat', ok: aiResult.checks.stnkPlateMatch },
        { label: 'Foto Kendaraan tampak samping', ok: aiResult.checks.vehicleSidePhotoValid },
      ]
    : [];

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
          {/* LOGIN: NOMOR WA + PASSWORD / PIN (TANPA OTP) */}
          {step === 'login' && (
            <form onSubmit={handleLoginWithPhonePassword} className="space-y-5">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
                  Sudah Punya Akun
                </p>
                <h1 className="font-display text-2xl font-bold text-white">
                  Masuk ke JIVLAY
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Masukkan Nomor WhatsApp dan Password / PIN yang sudah dibuat saat daftar. Tanpa OTP ulang.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Nomor WhatsApp
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-cyan-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={loginPhone}
                    onChange={(e) => {
                      setLoginPhone(formatIndonesianPhoneInput(e.target.value));
                      if (loginError) setLoginError('');
                    }}
                    placeholder="Contoh: +62 81234567890"
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl bg-white/[0.06] border border-white/15 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Password / PIN (6 angka)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-violet-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    inputMode="numeric"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    placeholder="Masukkan Password / PIN Anda"
                    className="w-full min-h-[50px] pl-10 pr-12 rounded-2xl bg-white/[0.06] border border-white/15 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 leading-relaxed break-words"
                >
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{busy ? 'Memeriksa...' : 'Masuk ke Beranda'}</span>
              </button>

              <p className="text-center text-xs text-slate-300">
                Belum punya akun?{' '}
                <button
                  type="button"
                  onClick={() => resetToRoute({ screen: 'onboarding' })}
                  className="font-semibold text-cyan-300 underline underline-offset-4 hover:text-cyan-200 cursor-pointer"
                >
                  Daftar di sini
                </button>
              </p>
            </form>
          )}

          {/* STEP 1: NOMOR HP (+ Google option, NO Facebook) */}
          {step === 'phone' && (
            <form onSubmit={handleSendPhoneOtp} className="space-y-5">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
                  {role === 'driver' ? 'Langkah 1 dari 5' : 'Langkah 1 dari 4'}
                </p>
                <h1 className="font-display text-2xl font-bold text-white">
                  Masukkan Nomor HP
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {googleSignedIn
                    ? 'Akun Google berhasil terhubung. Sekarang masukkan nomor WhatsApp aktif Anda.'
                    : role === 'driver'
                      ? 'Gunakan nomor WhatsApp aktif untuk pendaftaran Partner JIVLAY.'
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
                  Nomor HP / WhatsApp
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-cyan-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(formatIndonesianPhoneInput(e.target.value));
                      if (otpSendError) setOtpSendError('');
                    }}
                    placeholder="Contoh: +62 81234567890"
                    className="w-full min-h-[50px] pl-10 pr-4 rounded-2xl bg-white/[0.06] border border-white/15 text-base text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                  />
                </div>
              </div>

              {otpSendError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 leading-relaxed break-words"
                >
                  {otpSendError}
                </div>
              )}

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
                <p className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
                  {role === 'driver' ? 'Langkah 2 dari 5' : 'Langkah 2 dari 4'}
                </p>
                <h1 className="font-display text-2xl font-bold text-white">
                  Masukkan Kode OTP
                </h1>
                <p className="text-xs sm:text-sm text-slate-300">
                  Kode 6 angka telah dikirim ke WhatsApp{' '}
                  <strong className="text-white">{formatIndonesianPhoneInput(otpTargetPhone || phone)}</strong>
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

              {otpSendError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200 leading-relaxed break-words text-center"
                >
                  {otpSendError}
                </div>
              )}

              <button
                type="button"
                disabled={otpSending || otpResendTimer > 0}
                onClick={() => void sendOtp()}
                className="w-full min-h-[44px] rounded-xl crystal-glass text-xs font-semibold text-cyan-200 disabled:text-slate-400"
              >
                {otpSending
                  ? 'Mengirim Ulang...'
                  : otpResendTimer > 0
                    ? `Kirim Ulang (${otpResendTimer}d)`
                    : 'Kirim Ulang'}
              </button>
            </form>
          )}

          {/* STEP 3a: BUAT PIN 6 ANGKA */}
          {step === 'pin-create' && (
            <form onSubmit={handlePinCreateNext} className="space-y-5">
              <div className="space-y-1.5 text-center">
                <p className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
                  {role === 'driver' ? 'Langkah 3 dari 5' : 'Langkah 3 dari 4'}
                </p>
                <div className="w-14 h-14 rounded-2xl bg-violet-500/15 border border-violet-400/30 mx-auto flex items-center justify-center my-2">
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
                <p className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
                  {role === 'driver' ? 'Langkah 3 dari 5' : 'Langkah 3 dari 4'}
                </p>
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 mx-auto flex items-center justify-center my-2">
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
                Simpan PIN &amp; Lanjut Izin
              </button>
            </form>
          )}

          {/* DRIVER STEP 5: TAHAP 1 DAFTAR CEPAT 5 MENIT (PM 118) */}
          {step === 'driver-docs' && (
            <form onSubmit={handleSubmitDriverDocs} className="space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-cyan-300 uppercase tracking-wider">
                  Tahap 1 · Daftar Cepat 5 Menit
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Data Dasar &amp; Kendaraan
                </h1>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Langsung bisa <strong className="text-emerald-300">Online</strong> setelah lolos verifikasi otomatis AI. SKCK, KK, Kontak Darurat, Rekening Bank &amp; Training Online menyusul maksimal <strong className="text-white">14 hari</strong> sambil narik.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-[11px] text-emerald-100 leading-relaxed">
                <strong>Tidak perlu SKCK / KK hari ini.</strong> Cukup dokumen dasar di bawah untuk langsung aktif (khusus Mobil Penumpang, KESP menyusul maks. 3 bulan).
              </div>

              {/* 1. KTP */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">1. Foto KTP &amp; Nomor KTP</h2>
                <DocPhotoBox
                  label="Foto KTP Asli"
                  hint="Pastikan seluruh kartu & teks NIK terbaca jelas"
                  previewUrl={ktpPhotoUrl}
                  onSelect={setKtpPhotoUrl}
                  capture="environment"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-300">
                      Nomor KTP (16 digit) <span className="text-rose-300">*</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={ktpNumber}
                      onChange={(e) => setKtpNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                      placeholder="Contoh: 3174012345678901"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                    />
                    <p className="text-[10px] text-slate-400">
                      {ktpNumber.replace(/\D/g, '').length}/16 digit
                    </p>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-300">
                      Nama Lengkap sesuai KTP <span className="text-rose-300">*</span>
                    </label>
                    <input
                      type="text"
                      value={ktpFullName}
                      onChange={(e) => setKtpFullName(e.target.value)}
                      placeholder="Nama sesuai KTP"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                    />
                  </div>
                </div>
              </section>

              {/* 2. SELFIE WAJAH (AI FACE MATCH DENGAN KTP) */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">
                  2. Foto Selfie Wajah (Deteksi Wajah AI)
                </h2>
                <DocPhotoBox
                  label="Ambil Foto Selfie Wajah"
                  hint="Tanpa masker/kacamata gelap, harus cocok dengan foto di KTP"
                  previewUrl={selfiePhotoUrl}
                  onSelect={setSelfiePhotoUrl}
                  capture="user"
                />
              </section>

              {/* 3. SIM */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">3. Foto SIM</h2>
                <DocPhotoBox
                  label="Foto SIM Asli"
                  hint="Pastikan foto, nama, dan masa berlaku SIM terlihat jelas"
                  previewUrl={simPhotoUrl}
                  onSelect={setSimPhotoUrl}
                  capture="environment"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-300">Jenis SIM</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['C', 'A'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setSimType(t)}
                          className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                            simType === t
                              ? 'border-cyan-300 bg-cyan-500/20 text-white'
                              : 'border-white/15 bg-white/[0.04] text-slate-300'
                          }`}
                        >
                          SIM {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[11px] text-slate-300">
                      Nomor SIM <span className="text-slate-400">(opsional — otomatis terbaca dari foto)</span>
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={simNumber}
                      onChange={(e) => setSimNumber(e.target.value.replace(/\D/g, '').slice(0, 18))}
                      placeholder="Boleh dikosongkan untuk daftar cepat"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                    />
                  </div>
                </div>
              </section>

              {/* 4. STNK */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">4. Foto STNK</h2>
                <DocPhotoBox
                  label="Foto STNK Asli"
                  hint="Pastikan nomor plat & detail kendaraan pada STNK terbaca jelas"
                  previewUrl={stnkPhotoUrl}
                  onSelect={setStnkPhotoUrl}
                  capture="environment"
                />
              </section>

              {/* 5. JENIS KENDARAAN & NOMOR PLAT (KOLOM DIPISAH) + FOTO SAMPING */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">
                  5. Kendaraan &amp; Foto Samping
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-300">
                      Jenis Kendaraan <span className="text-rose-300">*</span>
                    </label>
                    <input
                      type="text"
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="Contoh: Honda PCX"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] text-slate-300">
                      Nomor Plat <span className="text-rose-300">*</span>
                    </label>
                    <input
                      type="text"
                      value={plateNumber}
                      onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                      placeholder="Contoh: B 1234 JVL"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/15 text-sm font-mono-num text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-300"
                    />
                  </div>
                </div>
                <DocPhotoBox
                  label="Foto Kendaraan Tampak Samping"
                  hint="Foto seluruh bodi kendaraan dari sisi samping dengan jelas"
                  previewUrl={vehicleSidePhotoUrl}
                  onSelect={setVehicleSidePhotoUrl}
                  capture="environment"
                />
              </section>

              {/* 6. JENIS LAYANAN (8 PILIHAN) */}
              <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
                <h2 className="text-sm font-bold text-cyan-200">
                  6. Pilih Jenis Layanan <span className="text-rose-300">*</span>
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DRIVER_SERVICE_OPTIONS.map((opt) => {
                    const active = serviceClass === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setServiceClass(opt.id);
                          setSimType(opt.defaultSim);
                        }}
                        className={`min-h-[56px] p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                            : 'border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                        }`}
                      >
                        <p className="text-xs font-bold leading-tight">{opt.label}</p>
                        <p className="text-[10px] text-slate-300/80 mt-0.5 leading-tight">
                          {opt.sublabel}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {(serviceClass === 'mobil_l' || serviceClass === 'mobil_xl' || serviceClass === 'van_besar') && (
                  <p className="text-[11px] text-amber-200 leading-relaxed">
                    Untuk mobil penumpang, izin <strong>KESP</strong> dapat menyusul maksimal <strong>3 bulan</strong> setelah akun aktif.
                  </p>
                )}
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
                <Sparkles className="w-4 h-4" />
                <span>Daftar Cepat &amp; Verifikasi AI</span>
              </button>
            </form>
          )}

          {/* DRIVER STEP 6: HASIL VERIFIKASI OTOMATIS AI TAHAP 1 */}
          {step === 'driver-ai-result' && (
            <div className="space-y-5 py-2 text-center">
              {aiChecking ? (
                <>
                  <div className="w-20 h-20 rounded-3xl bg-violet-500/20 border border-violet-400/40 mx-auto flex items-center justify-center">
                    <Loader2 className="w-10 h-10 text-cyan-300 animate-spin" />
                  </div>
                  <div className="space-y-2">
                    <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                      Memeriksa Dokumen Tahap 1
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      AI sedang memverifikasi Nomor KTP, kecocokan wajah Selfie &amp; KTP, Foto SIM, STNK &amp; Plat, serta foto kendaraan samping.
                    </p>
                  </div>
                </>
              ) : aiNetworkError ? (
                <>
                  <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/40 mx-auto flex items-center justify-center">
                    <XCircle className="w-9 h-9 text-amber-300" />
                  </div>
                  <div className="space-y-2">
                    <h1 className="font-display text-xl font-bold text-white">
                      Pemeriksaan Belum Berhasil
                    </h1>
                    <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                      {aiNetworkError}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => void runAiVerification()}
                      className="w-full min-h-[48px] rounded-2xl aurora-cta text-white text-sm font-bold"
                    >
                      Coba Verifikasi Ulang
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep('driver-docs')}
                      className="w-full min-h-[44px] rounded-2xl crystal-glass text-xs font-semibold text-slate-200"
                    >
                      Kembali ke Formulir
                    </button>
                  </div>
                </>
              ) : aiResult?.approved ? (
                <>
                  <div className="w-20 h-20 rounded-3xl bg-emerald-500/20 border border-emerald-400/45 mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-11 h-11 text-emerald-300" />
                  </div>
                  <div className="space-y-1.5">
                    <h1 className="font-display text-2xl font-bold text-white">
                      Tahap 1 Aktif! Langsung Narik
                    </h1>
                    <p className="text-xs sm:text-sm text-emerald-200 leading-relaxed">
                      {aiResult.summary ||
                        'Seluruh dokumen dasar cocok. Anda bisa langsung Online sekarang.'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-left text-xs text-amber-100 leading-relaxed">
                    <strong>Tahap 2 (Maks. 14 Hari):</strong> Lengkapi Foto SKCK, KK, Kontak Darurat + KTP, Rekening Bank, dan Training Online 10 menit (nilai ≥ 80) sambil sudah narik.
                    {aiResult.kespRequired && (
                      <span className="block mt-1">
                        <strong>KESP Mobil Penumpang:</strong> Menyusul maksimal 3 bulan.
                      </span>
                    )}
                  </div>
                  <ul className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-left space-y-2">
                    {aiChecklistRows.map((row) => (
                      <li key={row.label} className="flex items-center gap-2 text-xs text-emerald-100">
                        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                        <span>{row.label}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => resetToRoute({ screen: 'mobility-driver' })}
                    className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold"
                  >
                    Buka Dashboard Partner Sekarang
                  </button>
                </>
              ) : (
                <>
                  <div className="w-18 h-18 rounded-3xl bg-rose-500/20 border border-rose-400/45 mx-auto flex items-center justify-center p-4">
                    <XCircle className="w-10 h-10 text-rose-300" />
                  </div>
                  <div className="space-y-1.5">
                    <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                      Ditolak Otomatis
                    </h1>
                    <p className="text-xs sm:text-sm text-rose-100 leading-relaxed">
                      {aiResult?.summary ||
                        'Dashboard Partner tetap terkunci sampai seluruh dokumen benar dan cocok.'}
                    </p>
                  </div>

                  {aiChecklistRows.length > 0 && (
                    <ul className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-left space-y-2">
                      {aiChecklistRows.map((row) => (
                        <li
                          key={row.label}
                          className={`flex items-center gap-2 text-xs ${
                            row.ok ? 'text-emerald-200' : 'text-rose-200 font-semibold'
                          }`}
                        >
                          {row.ok ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                          )}
                          <span>{row.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {aiResult?.reasons && aiResult.reasons.length > 0 && (
                    <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-4 text-left space-y-1.5">
                      <p className="text-xs font-bold text-rose-200">Alasan Penolakan:</p>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-rose-100">
                        {aiResult.reasons.map((r, i) => (
                          <li key={`${r}-${i}`}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setStep('driver-docs')}
                    className="w-full min-h-[50px] rounded-2xl aurora-cta text-white text-sm font-bold"
                  >
                    Perbaiki Data &amp; Verifikasi Ulang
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
