import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Ban,
  Bookmark,
  Check,
  Copy,
  Download,
  EyeOff,
  Flag,
  Link2,
  Loader2,
  Pencil,
  QrCode,
  Trash2,
  X,
} from 'lucide-react';
import { ShortVideo, UserProfile } from '../../types/jivlay';

export const VIDEO_REPORT_REASONS = [
  'Spam',
  'Kekerasan',
  'Konten seksual',
  'Ujaran kebencian',
  'Penipuan',
  'Pelanggaran hak cipta',
  'Lainnya',
] as const;

type SheetView = 'menu' | 'edit' | 'delete' | 'report' | 'block' | 'qr';

interface VideoShareSheetProps {
  open: boolean;
  video: ShortVideo | null;
  creator: UserProfile | null;
  isOwner: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onRecordShare: (videoId: string, channel: string, silentToast?: boolean) => void;
  onToggleSave: (videoId: string) => void;
  onNotInterested: (videoId: string) => void;
  onBlockUser: (userId: string) => void;
  onDeleteVideo: (videoId: string) => Promise<{ ok: boolean; message?: string }>;
  onEditCaption: (videoId: string, caption: string) => Promise<{ ok: boolean; message?: string }>;
  onReportVideo: (videoId: string, reason: string, details?: string) => Promise<{ ok: boolean; message?: string }>;
  showToast: (msg: string) => void;
}

/* ---------- Official Brand Icons (Exact Official Marks & Colors) ---------- */

export const WhatsAppOfficialIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="w-[52px] h-[52px] shrink-0" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#25D366" />
    <path
      fill="#FFFFFF"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M34.02 13.94A14.08 14.08 0 0 0 24 9.8c-7.79 0-14.13 6.34-14.13 14.13 0 2.49.65 4.92 1.89 7.06L9.75 38.2l7.42-1.95a14.1 14.1 0 0 0 6.82 1.74h.01c7.79 0 14.13-6.34 14.13-14.13 0-3.77-1.47-7.32-4.11-9.92ZM24 35.6h-.01a11.7 11.7 0 0 1-5.97-1.63l-.43-.25-4.4 1.15 1.17-4.29-.28-.44a11.69 11.69 0 0 1-1.8-6.21c0-6.46 5.26-11.72 11.73-11.72 3.13 0 6.08 1.22 8.29 3.44a11.64 11.64 0 0 1 3.43 8.29c0 6.46-5.26 11.72-11.73 11.66Zm6.43-8.78c-.35-.18-2.08-1.03-2.4-1.15-.32-.12-.56-.18-.8.18-.23.35-.91 1.15-1.12 1.38-.2.24-.41.27-.76.09-.35-.18-1.49-.55-2.84-1.75-1.05-.94-1.76-2.09-1.97-2.44-.2-.35-.02-.54.15-.72.16-.16.35-.41.53-.62.18-.2.24-.35.35-.59.12-.23.06-.44-.03-.62-.09-.18-.8-1.92-1.09-2.63-.29-.69-.58-.6-.8-.61h-.68c-.23 0-.62.09-.94.44-.32.35-1.23 1.2-1.23 2.94s1.26 3.41 1.44 3.64c.18.24 2.48 3.79 6.01 5.31.84.36 1.5.58 2.01.74.84.27 1.61.23 2.22.14.68-.1 2.08-.85 2.38-1.67.29-.82.29-1.53.2-1.68-.09-.14-.32-.23-.67-.41Z"
    />
  </svg>
);

export const WhatsAppStatusOfficialIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="w-[52px] h-[52px] shrink-0" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#25D366" />
    {/* Official WhatsApp Status segmented ring */}
    <circle
      cx="24"
      cy="24"
      r="13.5"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeDasharray="24 6.5"
      transform="rotate(-70 24 24)"
    />
    <path
      fill="#FFFFFF"
      d="M28.65 26.8c-.25-.12-1.48-.73-1.71-.81-.23-.08-.4-.12-.57.12-.17.25-.65.81-.8.98-.14.17-.29.19-.54.06-.25-.12-1.06-.39-2.02-1.24-.75-.66-1.25-1.48-1.4-1.73-.14-.25-.01-.38.11-.51.11-.11.25-.29.38-.44.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.57-1.36-.78-1.87-.2-.49-.41-.42-.57-.43h-.48c-.17 0-.44.06-.66.31-.23.25-.87.85-.87 2.09s.9 2.42 1.02 2.59c.12.17 1.76 2.69 4.27 3.77.6.26 1.06.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.48-.6 1.69-1.19.21-.58.21-1.08.15-1.19-.06-.1-.23-.17-.48-.29Z"
    />
  </svg>
);

export const FacebookOfficialIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="w-[52px] h-[52px] shrink-0" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#1877F2" />
    <path
      fill="#FFFFFF"
      d="M32.3 30.88l1.06-6.92h-6.64v-4.49c0-1.89.93-3.74 3.9-3.74h3.02V9.84s-2.74-.47-5.36-.47c-5.47 0-9.04 3.31-9.04 9.31v5.28H13.1v6.92h6.14V47.5A24.16 24.16 0 0 0 24 48c1.58 0 3.13-.15 4.62-.45V30.88h3.68Z"
    />
  </svg>
);

export const TelegramOfficialIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="w-[52px] h-[52px] shrink-0" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#26A5E4" />
    <path
      fill="#FFFFFF"
      d="M11.6 23.62c6.85-2.98 11.42-4.95 13.71-5.9 6.53-2.72 7.89-3.19 8.77-3.2.19 0 .63.04.91.27.24.19.3.46.33.64.03.18.07.61.04.94-.35 3.71-1.88 12.71-2.66 16.86-.33 1.76-.98 2.35-1.61 2.4-1.36.13-2.4-.9-3.72-1.76-2.06-1.35-3.23-2.19-5.23-3.51-2.32-1.53-.82-2.37.5-3.74.35-.36 6.35-5.82 6.47-6.31.01-.06.03-.29-.11-.41-.14-.12-.34-.08-.49-.05-.21.05-3.52 2.24-9.95 6.57-.94.65-1.79.96-2.56.95-.84-.02-2.46-.48-3.66-.87-1.48-.48-2.65-.73-2.55-1.55.05-.42.63-.86 1.75-1.3Z"
    />
  </svg>
);

export const XOfficialIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="w-[52px] h-[52px] shrink-0" aria-hidden="true">
    <circle cx="24" cy="24" r="23.25" fill="#000000" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
    <path
      fill="#FFFFFF"
      d="M27.18 22.14 35.62 12.5h-2l-7.33 8.37-5.86-8.37H13.68l8.85 12.66-8.85 10.12h2l7.74-8.85 6.18 8.85h6.75l-9.17-13.14Zm-2.74 3.13-.9-1.26-7.14-10.02h3.07l5.76 8.08.9 1.26 7.49 10.51h-3.07l-6.11-8.57Z"
    />
  </svg>
);

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    el.style.left = '-9999px';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export const VideoShareSheet: React.FC<VideoShareSheetProps> = ({
  open,
  video,
  creator,
  isOwner,
  isAdmin = false,
  onClose,
  onRecordShare,
  onToggleSave,
  onNotInterested,
  onBlockUser,
  onDeleteVideo,
  onEditCaption,
  onReportVideo,
  showToast,
}) => {
  const [view, setView] = useState<SheetView>('menu');
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  const [editCaption, setEditCaption] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [selectedReason, setSelectedReason] = useState<string>('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const shareUrl = useMemo(() => {
    if (!video || typeof window === 'undefined') return '';
    return `${window.location.origin}/?screen=video&videoId=${encodeURIComponent(video.id)}`;
  }, [video]);

  const shareText = useMemo(() => {
    if (!video) return '';
    return `${video.title} — ${shareUrl}`;
  }, [shareUrl, video]);

  useEffect(() => {
    if (open && video) {
      setView('menu');
      setDragY(0);
      setDragging(false);
      setEditCaption(video.caption || '');
      setSelectedReason('');
      setReportDetails('');
      setQrDataUrl('');
    }
  }, [open, video?.id]);

  // Generate real scannable QR code when entering QR view
  useEffect(() => {
    if (!open || view !== 'qr' || !shareUrl) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) showToast('Gagal membuat kode QR');
      });
    return () => {
      active = false;
    };
  }, [open, shareUrl, showToast, view]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open || !video || typeof document === 'undefined') return null;

  const canDeleteOrEdit = isOwner || isAdmin;

  const handleCopyLink = async () => {
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      onRecordShare(video.id, 'copy_link', true);
      showToast('Tautan disalin');
    } else {
      showToast('Gagal menyalin tautan');
    }
  };

  const handleWhatsAppStatus = async () => {
    onRecordShare(video.id, 'whatsapp_status', true);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: video.title,
          text: `${video.title} di JIVLAY`,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      }
    }
    const ok = await copyTextSafe(shareText);
    showToast(
      ok
        ? 'Perangkat ini belum mendukung share langsung. Tautan disalin untuk Status WhatsApp.'
        : 'Buka di HP untuk membagikan langsung ke Status WhatsApp.'
    );
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    dragStartYRef.current = e.touches[0].clientY;
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (dragStartYRef.current === null) return;
    const delta = e.touches[0].clientY - dragStartYRef.current;
    setDragY(delta > 0 ? delta : 0);
  };

  const handleTouchEnd = () => {
    const shouldClose = dragY > 85;
    dragStartYRef.current = null;
    setDragging(false);
    setDragY(0);
    if (shouldClose) onClose();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCaption.trim()) {
      showToast('Caption tidak boleh kosong');
      return;
    }
    setSavingEdit(true);
    const res = await onEditCaption(video.id, editCaption.trim());
    setSavingEdit(false);
    if (res.ok) {
      onClose();
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    const res = await onDeleteVideo(video.id);
    setDeleting(false);
    if (res.ok) {
      onClose();
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReason) {
      showToast('Pilih alasan laporan terlebih dahulu');
      return;
    }
    setSubmittingReport(true);
    const res = await onReportVideo(video.id, selectedReason, reportDetails.trim());
    setSubmittingReport(false);
    if (res.ok) {
      onClose();
    }
  };

  const handleConfirmBlock = () => {
    onBlockUser(video.creatorId);
    onClose();
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `jivlay-video-${video.id}.png`;
    link.click();
    showToast('Kode QR diunduh');
  };

  const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(video.title)}`;
  const xUrl = `https://x.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(video.title)}`;

  const headerTitle =
    view === 'edit'
      ? 'Edit Caption'
      : view === 'delete'
        ? 'Hapus Video'
        : view === 'report'
          ? 'Laporkan Video'
          : view === 'block'
            ? 'Blokir Pengguna'
            : view === 'qr'
              ? 'Kode QR Video'
              : 'Bagikan ke';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      {/* Darkened feed backdrop */}
      <button
        type="button"
        aria-label="Tutup menu bagikan"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 transition-opacity"
      />

      {/* Bottom Sheet */}
      <div
        className="relative w-full sm:max-w-lg bg-[#080a1c] border-t border-white/[0.12] text-white pb-[calc(1.25rem+var(--safe-bottom,0px))] overflow-hidden"
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : 'translateY(0)',
          transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Top Grab Handle & Header (Swipe down to close) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="pt-2.5 pb-2.5 px-4 flex flex-col items-center touch-pan-y select-none border-b border-white/[0.12]"
        >
          <div className="w-10 h-1 bg-white/25 mb-3" aria-hidden="true" />
          <div className="w-full relative flex items-center justify-center min-h-[32px]">
            {view !== 'menu' && (
              <button
                type="button"
                onClick={() => setView('menu')}
                aria-label="Kembali"
                className="absolute left-0 w-9 h-9 hover:bg-white/[0.08] flex items-center justify-center text-white transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <h2 className="text-[15px] font-bold tracking-tight text-white">
              {headerTitle}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="absolute right-0 w-9 h-9 hover:bg-white/[0.08] flex items-center justify-center text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Share Sheet Menu */}
        {view === 'menu' && (
          <div className="pt-2 pb-1">
            {/* Row 1: Official App Icons (WhatsApp, Status WhatsApp, Facebook, Telegram, X, Salin Tautan) */}
            <div className="flex items-start gap-4 overflow-x-auto no-scrollbar px-5 pb-4">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onRecordShare(video.id, 'whatsapp', true)}
                className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
              >
                <WhatsAppOfficialIcon />
                <span className="text-[11px] leading-tight text-white/90 text-center">
                  WhatsApp
                </span>
              </a>

              <button
                type="button"
                onClick={handleWhatsAppStatus}
                className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
              >
                <WhatsAppStatusOfficialIcon />
                <span className="text-[11px] leading-tight text-white/90 text-center">
                  Status WhatsApp
                </span>
              </button>

              <a
                href={fbUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onRecordShare(video.id, 'facebook', true)}
                className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
              >
                <FacebookOfficialIcon />
                <span className="text-[11px] leading-tight text-white/90 text-center">
                  Facebook
                </span>
              </a>

              <a
                href={tgUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onRecordShare(video.id, 'telegram', true)}
                className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
              >
                <TelegramOfficialIcon />
                <span className="text-[11px] leading-tight text-white/90 text-center">
                  Telegram
                </span>
              </a>

              <a
                href={xUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onRecordShare(video.id, 'x', true)}
                className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
              >
                <XOfficialIcon />
                <span className="text-[11px] leading-tight text-white/90 text-center">
                  X
                </span>
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
              >
                <span className="w-[52px] h-[52px] rounded-full bg-[#2f3b52] border border-white/10 flex items-center justify-center text-white">
                  <Link2 className="w-6 h-6" strokeWidth={2.2} />
                </span>
                <span className="text-[11px] leading-tight text-white/90 text-center">
                  Salin Tautan
                </span>
              </button>
            </div>

            {/* Thin Divider Line */}
            <div className="h-px bg-white/10 mx-4" />

            {/* Row 2: Action Buttons (Gray Circles + Outline Icons) */}
            <div className="flex items-start gap-4 overflow-x-auto no-scrollbar px-5 pt-4 pb-1">
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditCaption(video.caption || '');
                      setView('edit');
                    }}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <Pencil className="w-[22px] h-[22px]" strokeWidth={1.9} />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      Edit
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSave(video.id)}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <Bookmark
                        className={`w-[22px] h-[22px] ${video.isSaved ? 'fill-amber-400 text-amber-400' : ''}`}
                        strokeWidth={1.9}
                      />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      {video.isSaved ? 'Tersimpan' : 'Simpan'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('qr')}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <QrCode className="w-[22px] h-[22px]" strokeWidth={1.9} />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      Kode QR
                    </span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setView('report')}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <Flag className="w-[22px] h-[22px]" strokeWidth={1.9} />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      Laporkan
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('block')}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <Ban className="w-[22px] h-[22px]" strokeWidth={1.9} />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      Blokir
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNotInterested(video.id);
                      onClose();
                    }}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <EyeOff className="w-[22px] h-[22px]" strokeWidth={1.9} />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      Tidak Tertarik
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSave(video.id)}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <Bookmark
                        className={`w-[22px] h-[22px] ${video.isSaved ? 'fill-amber-400 text-amber-400' : ''}`}
                        strokeWidth={1.9}
                      />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      {video.isSaved ? 'Tersimpan' : 'Simpan'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setView('qr')}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <QrCode className="w-[22px] h-[22px]" strokeWidth={1.9} />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      Kode QR
                    </span>
                  </button>
                </>
              )}

              {/* Hapus button strictly AFTER Kode QR — visible only to video owner or admin */}
              {canDeleteOrEdit && (
                <button
                  type="button"
                  onClick={() => setView('delete')}
                  className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                >
                  <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-red-500/20 flex items-center justify-center text-red-500 transition-colors">
                    <Trash2 className="w-[22px] h-[22px]" strokeWidth={1.9} />
                  </span>
                  <span className="text-[11px] leading-tight text-red-400 text-center">
                    Hapus
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Edit Caption View */}
        {view === 'edit' && (
          <form onSubmit={handleSaveEdit} className="px-4 pt-4 pb-2 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-video-caption" className="block text-xs font-medium text-white/75">
                Caption video
              </label>
              <textarea
                id="edit-video-caption"
                rows={4}
                maxLength={500}
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder="Tulis caption baru untuk video ini..."
                className="w-full rounded-md bg-[#080a1c] border border-white/[0.18] px-3.5 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400 resize-none"
              />
              <p className="text-[11px] text-white/45 text-right">{editCaption.length}/500</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setView('menu')}
                className="min-h-[44px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 disabled:opacity-60 text-sm font-bold text-white flex items-center justify-center gap-2"
              >
                {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Simpan</span>
              </button>
            </div>
          </form>
        )}

        {/* Delete Confirmation View */}
        {view === 'delete' && (
          <div className="px-4 pt-5 pb-2 space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/15 flex items-center justify-center text-rose-400">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-white">
                Hapus video ini? Video akan terhapus permanen.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setView('menu')}
                disabled={deleting}
                className="min-h-[44px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="min-h-[44px] rounded-md bg-rose-700 hover:bg-rose-600 disabled:opacity-60 text-sm font-bold text-white flex items-center justify-center gap-2"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Hapus</span>
              </button>
            </div>
          </div>
        )}

        {/* Report Reason Picker View */}
        {view === 'report' && (
          <form onSubmit={handleSubmitReport} className="pt-3 pb-2 space-y-3 max-h-[68vh] overflow-y-auto no-scrollbar">
            <p className="px-4 text-xs text-white/65">
              Pilih alasan mengapa video ini melanggar panduan komunitas:
            </p>
            <div className="divide-y divide-white/[0.10] border-y border-white/[0.12]">
              {VIDEO_REPORT_REASONS.map((reason) => {
                const active = selectedReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setSelectedReason(reason)}
                    className={`w-full px-4 py-3 flex items-center justify-between text-left text-sm transition-colors ${
                      active ? 'bg-rose-500/15 text-white font-semibold' : 'text-white/85 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span>{reason}</span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        active ? 'bg-rose-600 border-rose-600 text-white' : 'border-white/30'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="px-4 space-y-3">
              <textarea
                rows={2}
                maxLength={1000}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Catatan tambahan (opsional)..."
                className="w-full rounded-md bg-[#080a1c] border border-white/[0.18] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-400 resize-none"
              />
              <button
                type="submit"
                disabled={!selectedReason || submittingReport}
                className="w-full min-h-[46px] rounded-md bg-rose-700 hover:bg-rose-600 disabled:opacity-45 text-sm font-bold text-white flex items-center justify-center gap-2"
              >
                {submittingReport && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Kirim Laporan</span>
              </button>
            </div>
          </form>
        )}

        {/* Block Confirmation View */}
        {view === 'block' && (
          <div className="px-4 pt-5 pb-2 space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/15 flex items-center justify-center text-amber-400">
              <Ban className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-white">
                Blokir @{creator?.username ?? 'pengguna'}?
              </p>
              <p className="text-xs text-white/65 leading-relaxed">
                Video ini dan semua video dari @{creator?.username ?? 'pengguna ini'} tidak akan muncul lagi di feed Anda.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setView('menu')}
                className="min-h-[44px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmBlock}
                className="min-h-[44px] rounded-md bg-rose-700 hover:bg-rose-600 text-sm font-bold text-white"
              >
                Blokir
              </button>
            </div>
          </div>
        )}

        {/* Real Scannable QR Code View */}
        {view === 'qr' && (
          <div className="px-4 pt-4 pb-2 flex flex-col items-center gap-4 text-center">
            <div className="p-4 rounded-md bg-white flex flex-col items-center gap-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Kode QR ${video.title}`}
                  className="w-52 h-52 object-contain"
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-slate-400">
                  <Loader2 className="w-7 h-7 animate-spin" />
                </div>
              )}
              <p className="text-xs font-bold text-slate-900 max-w-[210px] break-words">
                {video.title}
              </p>
              <p className="text-[11px] text-slate-500">
                @{creator?.username ?? 'jivlay'} · JIVLAY Video
              </p>
            </div>
            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCopyLink}
                className="min-h-[44px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" />
                <span>Salin Tautan</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className="min-h-[44px] rounded-md bg-violet-700 text-white hover:bg-violet-600 disabled:opacity-50 text-sm font-bold flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Unduh QR</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
