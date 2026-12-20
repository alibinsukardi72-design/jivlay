import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  PlaySquare,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { DemoNoticeBanner, JivlayLogo } from '../../components/shared/AppUI';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';

export const SplashScreen: React.FC = () => {
  const { resetToRoute, enterDemoApp, showDemoUiToCurrentUser, settings } = useApp();
  const lang = settings.language;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setReady(true), 450);
    const t2 = window.setTimeout(() => {
      resetToRoute({ screen: 'onboarding' });
    }, 2200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [resetToRoute]);

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col items-center justify-between pt-[calc(var(--safe-top,0px)+1rem)] pb-[calc(var(--safe-bottom,0px)+1.75rem)] pl-[calc(var(--safe-left,0px)+1rem)] pr-[calc(var(--safe-right,0px)+1rem)] sm:pl-[calc(var(--safe-left,0px)+2rem)] sm:pr-[calc(var(--safe-right,0px)+2rem)] overflow-hidden bg-[#030516]">
      {/* Full-bleed Official JIVLAY Splash Screen Reference */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0.75, scale: 1.04 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-hidden"
      >
        <img
          src="/assets/aistudio/Screenshot_20261216-121321_afc9ed30.png"
          alt="JIVLAY Splash Screen"
          className="w-full h-full object-cover object-center scale-[1.03]"
          draggable={false}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#030516]/40 via-transparent to-[#030516]/85" />
      </motion.div>

      <div className="relative z-10 w-full flex justify-end">
        <button
          type="button"
          onClick={() => resetToRoute({ screen: 'onboarding' })}
          className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-white/90 crystal-glass hover:bg-white/[0.12] transition-colors"
        >
          {pickText(lang, 'Lewati', 'Skip', 'تخطي')}
        </button>
      </div>

      {/* Center spacer keeps the splash emblem & JIVLAY DELIVERY RIDE artwork unobstructed */}
      <div className="relative z-10 flex-1 min-h-0 w-full" aria-hidden="true" />

      <div
        className={`relative z-10 w-full sm:max-w-md space-y-2.5 transition-opacity duration-300 ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="text-center text-xs sm:text-sm text-slate-200/90 px-2 pb-1 [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]">
          {pickText(
            lang,
            'Ekosistem sosial, video pendek, dan mobilitas perjalanan dalam satu genggaman.',
            'Social ecosystem, short videos, and mobility rides in one place.',
            'منصة للتواصل الاجتماعي والفيديوهات القصيرة والتنقل في مكان واحد.'
          )}
        </p>
        <button
          type="button"
          onClick={() => resetToRoute({ screen: 'onboarding' })}
          className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
        >
          <span>{pickText(lang, 'Mulai Pengenalan', 'Get Started', 'ابدأ الآن')}</span>
          <ArrowRight className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
        </button>
        {showDemoUiToCurrentUser && (
          <button
            type="button"
            onClick={enterDemoApp}
            className="w-full min-h-[44px] rounded-xl crystal-glass text-slate-100 text-xs font-medium hover:bg-white/[0.12] transition-colors"
          >
            {pickText(lang, 'Langsung ke Mode Demo Lokal', 'Enter Local Demo Mode', 'الدخول إلى الوضع التجريبي')}
          </button>
        )}
      </div>
    </div>
  );
};

export const OnboardingScreen: React.FC = () => {
  const { navigate, enterDemoApp, showDemoUiToCurrentUser, settings } = useApp();
  const lang = settings.language;
  const [step, setStep] = useState(0);

  const slides = [
    {
      id: 'social-video',
      kicker: pickText(lang, 'Pilar Pertama', 'First Pillar', 'الركيزة الأولى'),
      title: pickText(
        lang,
        'Beranda Sosial & Video 60 Detik',
        'Social Feed & 60s Videos',
        'الخلاصة الاجتماعية وفيديوهات 60 ثانية'
      ),
      description: pickText(
        lang,
        'Terhubung dengan teman di Beranda sosial yang akrab, lalu nikmati video pendek vertikal hingga 60 detik dengan kontrol penuh.',
        'Connect with friends on a clean social feed and enjoy vertical short videos up to 60 seconds.',
        'تواصل مع الأصدقاء عبر خلاصة اجتماعية نظيفة واستمتع بمشاهدة الفيديوهات القصيرة حتى 60 ثانية.'
      ),
      icon: PlaySquare,
      accent: 'from-blue-600/40 via-violet-600/35 to-fuchsia-600/35',
    },
    {
      id: 'mobility',
      kicker: pickText(lang, 'Pilar Kedua', 'Second Pillar', 'الركيزة الثانية'),
      title: pickText(
        lang,
        'Ojek, Mobil, Makanan & Kurir',
        'Rides, Food & Delivery',
        'الدراجة والسيارة والطعام والتوصيل'
      ),
      description: pickText(
        lang,
        'Pesan perjalanan langsung seperti ojek, mobil, makanan, dan kurir cepat dengan transparansi tarif serta pelacakan rute.',
        'Book motorbike rides, cars, food delivery, and couriers with transparent fares and live route tracking.',
        'احجز رحلات الدراجة والسيارة وتوصيل الطعام والطرود بأسعار شفافة وتتبع مباشر للمسار.'
      ),
      icon: Compass,
      accent: 'from-violet-600/40 via-pink-600/35 to-cyan-500/35',
    },
    {
      id: 'community',
      kicker: pickText(lang, 'Pilar Ketiga', 'Third Pillar', 'الركيزة الثالثة'),
      title: pickText(
        lang,
        'Profil Bersih & Privasi Terkendali',
        'Clean Profiles & Full Privacy',
        'ملف شخصي نظيف وخصوصية كاملة'
      ),
      description: pickText(
        lang,
        'Kelola profil, pesan langsung, notifikasi, bahasa (Indonesia, Inggris, Arab), serta pengaturan keamanan akun Anda dengan mudah.',
        'Manage your profile, direct messages, notifications, language (Indonesian, English, Arabic), and account safety effortlessly.',
        'أدر ملفك الشخصي والرسائل والإشعارات واللغة (الإندونيسية والإنجليزية والعربية) وإعدادات الأمان بسهولة.'
      ),
      icon: Users,
      accent: 'from-pink-600/40 via-violet-600/35 to-blue-600/35',
    },
  ];

  const slide = slides[step];
  const Icon = slide.icon;

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col pt-safe pb-safe pl-safe pr-safe overflow-hidden">
      <header className="flex items-center justify-between px-4 sm:px-8 py-3 w-full shrink-0">
        <JivlayLogo size="sm" />
        <button
          type="button"
          onClick={() => navigate({ screen: 'auth' })}
          className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/[0.08] transition-colors"
        >
          {pickText(lang, 'Lewati', 'Skip', 'تخطي')}
        </button>
      </header>

      <main className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 gap-6 lg:gap-10 items-center justify-center px-4 sm:px-8 py-4 w-full overflow-y-auto scroll-area">
        <div
          className={`w-full lg:col-span-7 aspect-[4/3] lg:aspect-[16/10] rounded-3xl overflow-hidden crystal-glass aurora-border-glow relative shrink-0 bg-gradient-to-br ${slide.accent} flex items-center justify-center`}
        >
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl crystal-glass border border-white/20 flex items-center justify-center shadow-2xl">
            <Icon className="w-12 h-12 sm:w-14 sm:h-14 text-white" />
          </div>
        </div>

        <div className="w-full lg:col-span-5 flex flex-col items-start text-start space-y-4">
          <span className="text-xs font-medium text-violet-300 tracking-wide">
            {slide.kicker} · {step + 1} / {slides.length}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
            {slide.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {slide.description}
          </p>

          <div className="flex items-center gap-2 pt-2">
            {slides.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-label={`${idx + 1}`}
                onClick={() => setStep(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? 'w-8 bg-gradient-to-r from-blue-400 via-violet-400 to-pink-400' : 'w-2.5 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          <div className="w-full pt-3 flex items-center gap-3">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="min-h-[48px] px-4 rounded-xl crystal-glass text-sm font-medium text-slate-200 hover:bg-white/[0.08] flex items-center gap-1.5"
              >
                <ArrowLeft className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                <span>{pickText(lang, 'Sebelumnya', 'Back', 'السابق')}</span>
              </button>
            )}
            {step < slides.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="flex-1 min-h-[48px] px-5 rounded-xl aurora-cta text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <span>{pickText(lang, 'Lanjut', 'Next', 'التالي')}</span>
                <ArrowRight className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate({ screen: 'auth' })}
                className="flex-1 min-h-[48px] px-5 rounded-xl aurora-cta text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <span>{pickText(lang, 'Masuk atau Daftar', 'Sign In or Register', 'تسجيل الدخول أو إنشاء حساب')}</span>
                <ArrowRight className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          {showDemoUiToCurrentUser && (
            <button
              type="button"
              onClick={enterDemoApp}
              className="w-full min-h-[44px] text-xs font-medium text-violet-300 hover:text-white transition-colors text-center"
            >
              {pickText(lang, 'Coba langsung tanpa akun (Mode Demo Lokal)', 'Try without an account (Local Demo Mode)', 'جرّب بدون حساب (الوضع التجريبي)')}
            </button>
          )}
        </div>
      </main>
    </div>
  );
};

type AuthSubView = 'login' | 'register' | 'forgot' | 'verify';

export const AuthScreen: React.FC = () => {
  const {
    goBack,
    canGoBack,
    firebaseConfigured,
    loginUser,
    registerUser,
    loginWithEmailFirebase,
    registerWithEmailFirebase,
    loginWithGoogleFirebase,
    sendPasswordResetFirebase,
    enterDemoApp,
    showToast,
    showDemoUiToCurrentUser,
  } = useApp();
  const [view, setView] = useState<AuthSubView>('login');
  const [showPass, setShowPass] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Login state
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPass, setRegPass] = useState('');

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  // Fonnte WhatsApp OTP verification state (never Firebase SMS)
  const [otpCode, setOtpCode] = useState('');
  const [verifyPhone, setVerifyPhone] = useState('');
  const [sandboxOtpHint, setSandboxOtpHint] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [verifyChecked, setVerifyChecked] = useState(false);

  const sendFonnteWhatsAppOtp = async (phoneInput: string) => {
    const cleanPhone = phoneInput.trim();
    if (!cleanPhone) {
      showToast('Masukkan nomor WhatsApp terlebih dahulu');
      return false;
    }
    setOtpSending(true);
    setSandboxOtpHint(null);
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
        showToast(data.message || 'Gagal mengirim OTP WhatsApp via Fonnte');
        return false;
      }
      if (data.sandbox && data.sandboxCode) {
        setSandboxOtpHint(data.sandboxCode);
      }
      showToast(data.message || 'OTP WhatsApp dikirim via Fonnte');
      return true;
    } catch {
      showToast('Koneksi ke layanan OTP Fonnte gagal');
      return false;
    } finally {
      setOtpSending(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginId.trim() || !loginPass.trim()) {
      showToast('Mohon isi email dan kata sandi');
      return;
    }
    if (!firebaseConfigured) {
      showToast('Konfigurasi Firebase (.env) belum diisi — masuk ke mode demo lokal');
      loginUser(loginId);
      return;
    }
    setAuthBusy(true);
    try {
      await loginWithEmailFirebase(loginId, loginPass);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Email';
      showToast(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!firebaseConfigured) {
      showToast('Isi variabel VITE_FIREBASE_* di .env / Secrets terlebih dahulu untuk login Google');
      return;
    }
    setAuthBusy(true);
    try {
      await loginWithGoogleFirebase();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal';
      showToast(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || regPass.length < 6) {
      showToast('Lengkapi nama, email, dan kata sandi minimal 6 karakter');
      return;
    }
    const targetPhone = regPhone.trim();
    if (targetPhone) {
      setVerifyPhone(targetPhone);
      setVerifyChecked(false);
      setOtpCode('');
      await sendFonnteWhatsAppOtp(targetPhone);
      setView('verify');
      return;
    }

    if (!firebaseConfigured) {
      registerUser(regName, regUsername);
      return;
    }

    setAuthBusy(true);
    try {
      await registerWithEmailFirebase({
        name: regName,
        username: regUsername,
        email: regEmail,
        password: regPass,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mendaftarkan akun Firebase';
      showToast(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      showToast('Masukkan alamat email terlebih dahulu');
      return;
    }
    if (!firebaseConfigured) {
      setForgotSent(true);
      showToast('Isi konfigurasi Firebase di .env untuk mengirim email atur ulang sandi nyata');
      return;
    }
    setAuthBusy(true);
    try {
      await sendPasswordResetFirebase(forgotEmail);
      setForgotSent(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim email pemulihan';
      showToast(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyPhone.trim()) {
      showToast('Masukkan nomor WhatsApp terlebih dahulu');
      return;
    }
    if (otpCode.trim().length !== 6) {
      showToast('Masukkan 6 digit kode OTP WhatsApp Fonnte');
      return;
    }
    setOtpVerifying(true);
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: verifyPhone, code: otpCode }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        showToast(data.message || 'Kode OTP WhatsApp tidak cocok');
        return;
      }
      setVerifyChecked(true);
      showToast('Nomor WhatsApp berhasil diverifikasi via Fonnte');
    } catch {
      showToast('Gagal memverifikasi kode OTP WhatsApp');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleCompleteRegistrationAfterOtp = async () => {
    if (!firebaseConfigured) {
      registerUser(regName || 'Pengguna JIVLAY', regUsername || 'penggunajivlay');
      return;
    }
    setAuthBusy(true);
    try {
      await registerWithEmailFirebase({
        name: regName || 'Pengguna JIVLAY',
        username: regUsername || 'penggunajivlay',
        email: regEmail,
        password: regPass,
        phone: verifyPhone,
        whatsappVerified: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat akun Firebase';
      showToast(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="relative w-full h-full min-w-0 min-h-0 flex flex-col pt-safe pb-safe pl-safe pr-safe overflow-y-auto scroll-area">
      <header className="flex items-center justify-between px-4 sm:px-8 lg:px-12 h-14 w-full shrink-0">
        {canGoBack ? (
          <button
            type="button"
            onClick={goBack}
            aria-label="Kembali"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/[0.08]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        ) : (
          <div className="w-11" />
        )}
        <JivlayLogo size="sm" />
        <div className="w-11" />
      </header>

      <main className="flex-1 min-h-0 w-full px-4 sm:px-8 lg:px-12 py-4 sm:py-6 flex flex-col lg:grid lg:grid-cols-12 gap-6 lg:gap-10 items-center justify-center">
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-5 pr-4">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
            JIVLAY Super App
          </span>
          <h2 className="font-display text-4xl font-bold text-white leading-tight">
            Satu Ekosistem untuk Sosial, Video, dan Mobilitas.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Terhubung dengan Firebase Auth (Email &amp; Google), Firestore real-time untuk Beranda dan Chat, serta verifikasi OTP WhatsApp melalui gateway Fonnte.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl crystal-glass p-4 space-y-1.5">
              <PlaySquare className="w-5 h-5 text-blue-300" />
              <p className="text-xs font-semibold text-white">Social Video</p>
              <p className="text-[11px] text-slate-400">Beranda &amp; klip 60d</p>
            </div>
            <div className="rounded-2xl crystal-glass p-4 space-y-1.5">
              <Users className="w-5 h-5 text-violet-300" />
              <p className="text-xs font-semibold text-white">Komunitas</p>
              <p className="text-[11px] text-slate-400">Profil &amp; pesan</p>
            </div>
            <div className="rounded-2xl crystal-glass p-4 space-y-1.5">
              <Compass className="w-5 h-5 text-pink-300" />
              <p className="text-xs font-semibold text-white">Mobility</p>
              <p className="text-[11px] text-slate-400">Ojek, mobil &amp; kurir</p>
            </div>
          </div>
        </div>
        <div className="w-full lg:col-span-6 rounded-3xl crystal-surface aurora-border-glow p-5 sm:p-7 space-y-5">
          {!firebaseConfigured && showDemoUiToCurrentUser && (
            <DemoNoticeBanner
              compact
              text="Variabel VITE_FIREBASE_* di .env / Secrets belum diisi. Anda tetap dapat membuka Mode Demo Lokal tanpa error."
            />
          )}

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.05]">
            <button
              type="button"
              onClick={() => setView('login')}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                view === 'login' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => setView('register')}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                view === 'register' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {view === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Masuk ke JIVLAY</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Masuk menggunakan Email atau akun Google melalui Firebase Auth.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Alamat Email</label>
                <input
                  type="email"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-300">Kata Sandi</label>
                  <button
                    type="button"
                    onClick={() => setView('forgot')}
                    className="text-xs text-violet-300 hover:text-violet-200"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full min-h-[46px] pl-3.5 pr-11 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Tampilkan kata sandi"
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-white"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                {authBusy ? 'Memproses...' : 'Masuk dengan Email'}
              </button>

              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleLogin}
                className="w-full min-h-[46px] rounded-xl crystal-glass hover:bg-white/[0.09] text-sm font-medium text-white flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                <span>Masuk dengan Google</span>
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setView('verify')}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-violet-300" />
                  <span>Verifikasi WhatsApp (Fonnte)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setView('forgot')}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Pemulihan Akun
                </button>
              </div>
            </form>
          )}

          {view === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <h2 className="font-display text-xl font-bold text-white">Daftar Akun JIVLAY</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Data profil tersimpan di Firestore collection <code className="text-violet-300">pengguna</code>.
                </p>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Nama Lengkap</label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Contoh: Raka Pratama"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Username</label>
                <input
                  type="text"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                  placeholder="rakapratama"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Alamat Email</label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Nomor WhatsApp (OTP Fonnte, Opsional)</label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="081234567890"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Kata Sandi</label>
                <input
                  type="password"
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy || otpSending}
                className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold disabled:opacity-60"
              >
                {authBusy || otpSending
                  ? 'Memproses...'
                  : regPhone.trim()
                    ? 'Kirim OTP WhatsApp (Fonnte)'
                    : 'Daftar Sekarang'}
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogleLogin}
                className="w-full min-h-[44px] rounded-xl crystal-glass hover:bg-white/[0.09] text-xs font-medium text-white transition-colors disabled:opacity-60"
              >
                Atau Daftar Cepat dengan Google
              </button>
            </form>
          )}

          {view === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setForgotSent(false);
                  setView('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white min-h-[36px]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Masuk</span>
              </button>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl crystal-glass flex items-center justify-center">
                  <KeyRound className="w-5 h-5 text-violet-300" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Lupa Kata Sandi</h2>
                  <p className="text-xs text-slate-400">Kirim tautan reset sandi ke email terdaftar</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Email Terdaftar</label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
              </div>
              {forgotSent && (
                <div className="rounded-xl bg-blue-500/10 border border-blue-400/25 p-3 text-xs text-blue-200 leading-relaxed">
                  {firebaseConfigured
                    ? 'Tautan pengaturan ulang kata sandi telah dikirim ke email Anda melalui Firebase Auth.'
                    : 'Konfigurasi Firebase (.env) belum diisi sehingga email pemulihan belum dikirim.'}
                </div>
              )}
              <button
                type="submit"
                disabled={authBusy}
                className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Mail className="w-4 h-4" />
                <span>Kirim Email Reset Sandi</span>
              </button>
            </form>
          )}

          {view === 'verify' && (
            <form onSubmit={handleVerifySubmit} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setVerifyChecked(false);
                  setView('login');
                }}
                className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white min-h-[36px]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali</span>
              </button>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl crystal-glass flex items-center justify-center">
                  <UserCheck className="w-5 h-5 text-pink-300" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Verifikasi OTP WhatsApp (Fonnte)</h2>
                  <p className="text-xs text-slate-400 truncate">Dikirim melalui gateway Fonnte, bukan SMS Firebase</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Nomor WhatsApp</label>
                <div className="flex items-center gap-2">
                  <input
                    type="tel"
                    value={verifyPhone}
                    onChange={(e) => setVerifyPhone(e.target.value)}
                    placeholder="081234567890"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                  />
                  <button
                    type="button"
                    disabled={otpSending}
                    onClick={() => void sendFonnteWhatsAppOtp(verifyPhone)}
                    className="min-h-[44px] px-3.5 rounded-xl crystal-glass text-xs font-semibold text-violet-200 hover:bg-white/[0.09] whitespace-nowrap disabled:opacity-60"
                  >
                    {otpSending ? 'Mengirim...' : 'Kirim OTP'}
                  </button>
                </div>
              </div>

              {sandboxOtpHint && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3 text-xs text-amber-200">
                  Mode Sandbox Fonnte (FONNTE_TOKEN server belum diisi): Kode OTP uji Anda adalah{' '}
                  <strong className="font-mono-num">{sandboxOtpHint}</strong>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Kode OTP WhatsApp (6 Digit)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Masukkan 6 digit OTP"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-white/[0.05] border border-white/10 text-center font-mono-num tracking-[0.4em] text-lg text-white placeholder:text-slate-500 placeholder:tracking-normal placeholder:text-sm focus:outline-none focus:border-violet-400"
                />
              </div>

              {verifyChecked ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/25 p-3 text-xs text-emerald-200 leading-relaxed">
                    Nomor WhatsApp berhasil diverifikasi via Fonnte.
                  </div>
                  {regEmail.trim() && regPass.length >= 6 ? (
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => void handleCompleteRegistrationAfterOtp()}
                      className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold disabled:opacity-60"
                    >
                      {authBusy ? 'Menyimpan...' : 'Selesaikan Pendaftaran Akun'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setView('login')}
                      className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
                    >
                      Lanjut Masuk
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={otpVerifying}
                  className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold disabled:opacity-60"
                >
                  {otpVerifying ? 'Memverifikasi...' : 'Verifikasi OTP WhatsApp'}
                </button>
              )}
            </form>
          )}

          {showDemoUiToCurrentUser && (
            <div className="pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={enterDemoApp}
                className="w-full min-h-[46px] rounded-xl crystal-glass text-sm font-medium text-violet-200 hover:bg-white/[0.09] transition-colors"
              >
                Masuk dengan Mode Demo Lokal
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
