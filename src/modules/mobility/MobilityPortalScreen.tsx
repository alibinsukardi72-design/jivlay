import React from 'react';
import {
  ArrowRight,
  Bus,
  Car,
  Navigation,
  Plane,
  ShieldCheck,
  Ticket,
  TrainFront,
  UserCheck,
} from 'lucide-react';
import { AuroraHelmet3DIcon, AuroraRider3DIcon } from '../../components/shared/AuroraNavIcons';
import { UserModeSwitcherCard } from '../../components/shared/UserModeSwitcherCard';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { TicketTransportType } from '../../types/jivlay';

export const MobilityPortalScreen: React.FC = () => {
  const {
    navigate,
    driverProfile,
    activeDriverOrder,
    ticketHistory,
    setTicketSearchQuery,
    platformMode,
    supabaseBackendStatus,
    settings,
  } = useApp();
  const lang = settings.language;

  const verificationLabel = {
    unregistered: pickText(lang, 'Belum Terdaftar', 'Not Registered'),
    pending: pickText(lang, 'Menunggu Verifikasi', 'Pending Review'),
    approved: driverProfile.isOnline
      ? pickText(lang, 'Disetujui · ONLINE', 'Approved · ONLINE')
      : pickText(lang, 'Disetujui · OFFLINE', 'Approved · OFFLINE'),
    rejected: pickText(lang, 'Perlu Perbaikan Dokumen', 'Needs Document Update'),
  }[driverProfile.verificationStatus];

  const ticketCategories: {
    type: TicketTransportType;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    presetOrigin: string;
    presetDest: string;
  }[] = [
    {
      type: 'bus',
      label: 'Tiket Bus',
      desc: 'Antarkota & Eksekutif',
      icon: Bus,
      presetOrigin: 'Jakarta',
      presetDest: 'Bandung',
    },
    {
      type: 'travel',
      label: 'Tiket Travel',
      desc: 'Shuttle Poin ke Poin',
      icon: Car,
      presetOrigin: 'Jakarta',
      presetDest: 'Bandung',
    },
    {
      type: 'kereta',
      label: 'Kereta Api',
      desc: 'Eksekutif & Bisnis',
      icon: TrainFront,
      presetOrigin: 'Jakarta',
      presetDest: 'Surabaya',
    },
    {
      type: 'pesawat-domestik',
      label: 'Pesawat Domestik',
      desc: 'Jakarta → Surabaya',
      icon: Plane,
      presetOrigin: 'Jakarta',
      presetDest: 'Surabaya',
    },
    {
      type: 'pesawat-internasional',
      label: 'Pesawat Internasional',
      desc: 'Amerika Serikat → Swiss',
      icon: Plane,
      presetOrigin: 'Amerika Serikat',
      presetDest: 'Swiss',
    },
  ];

  const openTicketPreset = (
    type: TicketTransportType,
    origin: string,
    destination: string
  ) => {
    setTicketSearchQuery((prev) => ({
      ...prev,
      transportType: type,
      origin,
      destination,
    }));
    navigate({ screen: 'mobility-tickets' });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Transparent Floating Top Bar */}
      <header className="absolute top-0 left-0 right-0 z-30 pt-safe pl-safe pr-safe bg-transparent border-0 shadow-none pointer-events-none">
        <div className="w-full h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 pointer-events-auto [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]">
            <AuroraRider3DIcon active className="w-7 h-7 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
                JIVLAY Rider
              </h1>
              <p className="text-[11px] text-slate-200/85 truncate">
                {pickText(lang, 'Layanan Driver & Tiket', 'Driver & Tickets')} ·{' '}
                {platformMode === 'LIVE' ? pickText(lang, 'Mode LIVE', 'LIVE Mode') : pickText(lang, 'Mode Simulasi', 'Simulation Mode')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate({ screen: 'mobility-ticket-history' })}
            className="pointer-events-auto min-h-[40px] px-2.5 bg-transparent text-xs font-medium text-white hover:opacity-80 active:scale-95 transition-all flex items-center gap-1.5 [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.75))]"
          >
            <Ticket className="w-4 h-4 text-pink-300" />
            <span>{pickText(lang, 'Tiket Saya', 'My Tickets')}</span>
          </button>
        </div>
      </header>

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 lg:pb-10 pl-safe pr-safe">
        <div className="w-full px-3.5 sm:px-6 py-4 space-y-6">
          {/* Editorial Intro */}
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {pickText(lang, 'Pusat Layanan', 'Service Hub')} <span className="aurora-text">JIVLAY Rider</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {pickText(
                lang,
                'Kelola operasional Mitra Driver secara penuh atau akses pemesanan serta riwayat Tiket Perjalanan.',
                'Manage Driver Partner operations or browse and book travel tickets.'
              )}
            </p>
          </div>

          <UserModeSwitcherCard />

          {/* Two Dedicated 3D Perspective Aurora Glass Portal Cards: DRIVER & TIKET */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 [perspective:1200px]">
            {/* PORTAL 1: DRIVER */}
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver' })}
              className="group relative rounded-3xl crystal-glass aurora-border-glow p-5 sm:p-6 text-left flex flex-col justify-between min-h-[250px] sm:min-h-[280px] overflow-hidden transition-all duration-300 [transform-style:preserve-3d] hover:-translate-y-1 active:scale-[0.985]"
            >
              {/* Layered 3D Aurora Ambient Mesh */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br from-pink-500/30 via-violet-500/25 to-blue-500/25 blur-2xl group-hover:scale-110 transition-transform duration-500"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-12 w-40 h-40 rounded-full bg-gradient-to-tr from-blue-500/25 to-cyan-400/20 blur-2xl"
              />

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500/30 via-violet-500/25 to-blue-500/30 border border-white/20 shadow-[0_12px_30px_rgba(236,72,153,0.3)] flex items-center justify-center transition-transform duration-300 group-hover:[transform:translateZ(18px)_rotateY(8deg)]">
                  <AuroraHelmet3DIcon active className="w-11 h-11" />
                </div>

                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    driverProfile.verificationStatus === 'approved'
                      ? driverProfile.isOnline
                        ? 'text-emerald-300'
                        : 'text-cyan-200'
                      : 'text-pink-200'
                  }`}
                >
                  {verificationLabel}
                </span>
              </div>

              <div className="relative z-10 space-y-2 my-5">
                <h3 className="font-display text-2xl font-bold text-white tracking-tight">
                  DRIVER
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Dashboard Mitra Driver, pendaftaran &amp; verifikasi dokumen, terima pesanan real-time, navigasi GPS, chat, dan pendapatan.
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                <span className="text-xs text-slate-400">
                  {activeDriverOrder
                    ? `Aktif: ${activeDriverOrder.customerName}`
                    : 'Portal Mitra Pengemudi'}
                </span>
                <span className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-pink-500 via-violet-600 to-blue-600 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_8px_22px_rgba(236,72,153,0.4)]">
                  <span>Buka Driver</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>

            {/* PORTAL 2: TIKET */}
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-tickets' })}
              className="group relative rounded-3xl crystal-glass aurora-border-glow p-5 sm:p-6 text-left flex flex-col justify-between min-h-[250px] sm:min-h-[280px] overflow-hidden transition-all duration-300 [transform-style:preserve-3d] hover:-translate-y-1 active:scale-[0.985]"
            >
              {/* Layered 3D Aurora Ambient Mesh */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br from-blue-500/30 via-cyan-400/20 to-violet-500/25 blur-2xl group-hover:scale-110 transition-transform duration-500"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-12 w-40 h-40 rounded-full bg-gradient-to-tr from-violet-500/25 to-pink-500/25 blur-2xl"
              />

              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/30 via-cyan-400/20 to-pink-500/30 border border-white/20 shadow-[0_12px_30px_rgba(56,189,248,0.3)] flex items-center justify-center transition-transform duration-300 group-hover:[transform:translateZ(18px)_rotateY(-8deg)]">
                  <Ticket className="w-9 h-9 text-pink-300" />
                </div>

                <span className="text-xs font-medium text-cyan-200/90 whitespace-nowrap">
                  {ticketHistory.length} E-Tiket Tersimpan
                </span>
              </div>

              <div className="relative z-10 space-y-2 my-5">
                <h3 className="font-display text-2xl font-bold text-white tracking-tight">
                  TIKET
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Cari jadwal, pilih kursi, dan kelola pemesanan tiket Bus, Travel, Kereta Api, serta Pesawat Domestik &amp; Internasional.
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                <span className="text-xs text-slate-400">
                  Domestik &amp; Internasional
                </span>
                <span className="min-h-[40px] px-4 rounded-xl aurora-cta text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <span>Buka Tiket</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          </div>

          {/* Direct Ticket Presets inside Rider */}
          <section aria-label="Layanan Tiket Perjalanan" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                Pemesanan Tiket Cepat
              </h3>
              <button
                type="button"
                onClick={() => navigate({ screen: 'mobility-ticket-history' })}
                className="text-xs text-pink-300 hover:text-white font-medium"
              >
                Riwayat Tiket
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ticketCategories.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => openTicketPreset(item.type, item.presetOrigin, item.presetDest)}
                    className="p-4 rounded-2xl crystal-glass hover:border-pink-400/40 transition-all text-left flex items-center gap-3.5"
                  >
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500/25 to-pink-500/25 border border-white/15 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-pink-200" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold text-white">{item.label}</p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">{item.desc}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Driver Operational Status Notice */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-white">Status Mitra Driver</p>
                <p className="text-slate-400 leading-relaxed">
                  Peran Driver hanya menerima pesanan setelah verifikasi dokumen disetujui dan status ONLINE aktif.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-white">{supabaseBackendStatus.statusLabel}</p>
                <p className="text-slate-400 leading-relaxed">
                  {supabaseBackendStatus.detailMessage}
                </p>
              </div>
            </div>
          </div>

          {activeDriverOrder && (
            <button
              type="button"
              onClick={() => navigate({ screen: 'mobility-driver-active' })}
              className="w-full rounded-2xl crystal-glass aurora-border-glow p-4 flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Navigation className="w-5 h-5 text-pink-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-pink-300">Perjalanan Driver Sedang Berjalan</p>
                  <p className="text-sm font-bold text-white truncate">
                    {activeDriverOrder.customerName} · {activeDriverOrder.pickupLabel}
                  </p>
                </div>
              </div>
              <span className="min-h-[38px] px-3.5 rounded-xl aurora-cta text-xs font-semibold text-white flex items-center shrink-0">
                Lanjutkan
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
