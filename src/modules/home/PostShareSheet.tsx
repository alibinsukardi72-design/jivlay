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
import { ShortVideo, SocialPost, UserProfile } from '../../types/jivlay';
import {
  FacebookOfficialIcon,
  TelegramOfficialIcon,
  VIDEO_REPORT_REASONS,
  WhatsAppOfficialIcon,
  WhatsAppStatusOfficialIcon,
  XOfficialIcon,
  copyTextSafe,
} from '../video/VideoShareSheet';

type SheetView = 'menu' | 'edit' | 'delete' | 'report' | 'block' | 'qr';

interface PostShareSheetProps {
  open: boolean;
  post: SocialPost | null;
  author: UserProfile | null;
  linkedVideo?: ShortVideo;
  isOwner: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onRecordShare: (postId: string, channel: string, silentToast?: boolean) => void;
  onToggleSave: (postId: string) => void;
  onNotInterested: (postId: string) => void;
  onBlockUser: (userId: string) => void;
  onDeletePost: (postId: string) => Promise<{ ok: boolean; message?: string }>;
  onEditPost: (postId: string, content: string) => Promise<{ ok: boolean; message?: string }>;
  onReportPost: (postId: string, reason: string, details?: string) => Promise<{ ok: boolean; message?: string }>;
  showToast: (msg: string) => void;
}

export const PostShareSheet: React.FC<PostShareSheetProps> = ({
  open,
  post,
  author,
  linkedVideo,
  isOwner,
  isAdmin = false,
  onClose,
  onRecordShare,
  onToggleSave,
  onNotInterested,
  onBlockUser,
  onDeletePost,
  onEditPost,
  onReportPost,
  showToast,
}) => {
  const [view, setView] = useState<SheetView>('menu');
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);

  const [editContent, setEditContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [selectedReason, setSelectedReason] = useState<string>('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const shareUrl = useMemo(() => {
    if (!post || typeof window === 'undefined') return '';
    return `${window.location.origin}/?screen=home&postId=${encodeURIComponent(post.id)}`;
  }, [post]);

  const shareExcerpt = useMemo(() => {
    if (!post) return '';
    const base = (post.content || linkedVideo?.title || 'Postingan di JIVLAY').trim();
    return base.length > 180 ? `${base.slice(0, 177)}...` : base;
  }, [linkedVideo?.title, post]);

  const shareText = useMemo(() => {
    if (!post) return '';
    return `${shareExcerpt} — ${shareUrl}`;
  }, [post, shareExcerpt, shareUrl]);

  useEffect(() => {
    if (open && post) {
      setView('menu');
      setDragY(0);
      setDragging(false);
      setEditContent(post.content || '');
      setSelectedReason('');
      setReportDetails('');
      setQrDataUrl('');
    }
  }, [open, post?.id]);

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

  if (!open || !post || typeof document === 'undefined') return null;

  const canDelete = isOwner || isAdmin;

  const handleCopyLink = async () => {
    const ok = await copyTextSafe(shareUrl);
    if (ok) {
      onRecordShare(post.id, 'copy_link', true);
      showToast('Tautan disalin');
    } else {
      showToast('Gagal menyalin tautan');
    }
  };

  const handleWhatsAppStatus = async () => {
    onRecordShare(post.id, 'whatsapp_status', true);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: author?.name ? `Postingan ${author.name} di JIVLAY` : 'Postingan JIVLAY',
          text: shareExcerpt,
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
    if (!editContent.trim()) {
      showToast('Isi postingan tidak boleh kosong');
      return;
    }
    setSavingEdit(true);
    const res = await onEditPost(post.id, editContent.trim());
    setSavingEdit(false);
    if (res.ok) {
      onClose();
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    const res = await onDeletePost(post.id);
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
    const res = await onReportPost(post.id, selectedReason, reportDetails.trim());
    setSubmittingReport(false);
    if (res.ok) {
      onClose();
    }
  };

  const handleConfirmBlock = () => {
    onBlockUser(post.authorId);
    onClose();
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `jivlay-post-${post.id}.png`;
    link.click();
    showToast('Kode QR diunduh');
  };

  const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
  const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareExcerpt)}`;
  const xUrl = `https://x.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareExcerpt)}`;

  const headerTitle =
    view === 'edit'
      ? 'Edit Postingan'
      : view === 'delete'
        ? 'Hapus Postingan'
        : view === 'report'
          ? 'Laporkan Postingan'
          : view === 'block'
            ? 'Blokir Pengguna'
            : view === 'qr'
              ? 'Kode QR Postingan'
              : 'Bagikan ke';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      {/* Darkened home feed backdrop */}
      <button
        type="button"
        aria-label="Tutup menu bagikan"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 transition-opacity"
      />

      {/* TikTok-style Bottom Sheet */}
      <div
        className="relative w-full sm:max-w-lg rounded-t-[22px] bg-[#16161d] border-t border-white/10 text-white shadow-[0_-16px_48px_rgba(0,0,0,0.65)] pb-[calc(1.25rem+var(--safe-bottom,0px))] overflow-hidden"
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
          className="pt-2.5 pb-2 px-4 flex flex-col items-center touch-pan-y select-none"
        >
          <div className="w-10 h-1 rounded-full bg-white/30 mb-3" aria-hidden="true" />
          <div className="w-full relative flex items-center justify-center min-h-[32px]">
            {view !== 'menu' && (
              <button
                type="button"
                onClick={() => setView('menu')}
                aria-label="Kembali"
                className="absolute left-0 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="text-[15px] font-bold tracking-tight text-white">
              {headerTitle}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="absolute right-0 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              <X className="w-4 h-4" />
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
                onClick={() => onRecordShare(post.id, 'whatsapp', true)}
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
                onClick={() => onRecordShare(post.id, 'facebook', true)}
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
                onClick={() => onRecordShare(post.id, 'telegram', true)}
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
                onClick={() => onRecordShare(post.id, 'x', true)}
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
                  {/* Postingan sendiri: Edit, Hapus, Simpan, Kode QR */}
                  <button
                    type="button"
                    onClick={() => {
                      setEditContent(post.content || '');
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

                  <button
                    type="button"
                    onClick={() => onToggleSave(post.id)}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <Bookmark
                        className={`w-[22px] h-[22px] ${post.isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`}
                        strokeWidth={1.9}
                      />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      {post.isBookmarked ? 'Tersimpan' : 'Simpan'}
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
                  {/* Postingan orang lain: Laporkan, Blokir, Tidak Tertarik, Simpan, Kode QR */}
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
                      onNotInterested(post.id);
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
                    onClick={() => onToggleSave(post.id)}
                    className="flex flex-col items-center gap-1.5 w-[64px] shrink-0 active:scale-95 transition-transform"
                  >
                    <span className="w-[52px] h-[52px] rounded-full bg-[#2a2a33] hover:bg-[#343440] flex items-center justify-center text-white transition-colors">
                      <Bookmark
                        className={`w-[22px] h-[22px] ${post.isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`}
                        strokeWidth={1.9}
                      />
                    </span>
                    <span className="text-[11px] leading-tight text-white/85 text-center">
                      {post.isBookmarked ? 'Tersimpan' : 'Simpan'}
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

                  {/* Admin delete option for moderation */}
                  {canDelete && (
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
                </>
              )}
            </div>
          </div>
        )}

        {/* Edit Post Content View */}
        {view === 'edit' && (
          <form onSubmit={handleSaveEdit} className="px-5 pt-3 pb-2 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-post-content" className="block text-xs font-medium text-white/75">
                Isi / caption postingan
              </label>
              <textarea
                id="edit-post-content"
                rows={5}
                maxLength={2000}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Tulis isi postingan baru..."
                className="w-full rounded-xl bg-white/[0.07] border border-white/15 px-3.5 py-3 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-violet-400 resize-none"
              />
              <p className="text-[11px] text-white/45 text-right">{editContent.length}/2000</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setView('menu')}
                className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[44px] rounded-xl bg-[#fe2c55] hover:bg-[#e5234b] disabled:opacity-60 text-sm font-bold text-white flex items-center justify-center gap-2"
              >
                {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Simpan</span>
              </button>
            </div>
          </form>
        )}

        {/* Delete Confirmation View */}
        {view === 'delete' && (
          <div className="px-5 pt-3 pb-2 space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/20 flex items-center justify-center text-rose-400">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-white">
                Hapus postingan ini? Postingan akan terhapus permanen.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setView('menu')}
                disabled={deleting}
                className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-sm font-bold text-white flex items-center justify-center gap-2"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Hapus</span>
              </button>
            </div>
          </div>
        )}

        {/* Report Reason Picker View */}
        {view === 'report' && (
          <form onSubmit={handleSubmitReport} className="px-5 pt-2 pb-2 space-y-3 max-h-[68vh] overflow-y-auto no-scrollbar">
            <p className="text-xs text-white/65">
              Pilih alasan mengapa postingan ini melanggar panduan komunitas:
            </p>
            <div className="divide-y divide-white/10 rounded-xl bg-white/[0.04] overflow-hidden">
              {VIDEO_REPORT_REASONS.map((reason) => {
                const active = selectedReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setSelectedReason(reason)}
                    className={`w-full px-4 py-3 flex items-center justify-between text-left text-sm transition-colors ${
                      active ? 'bg-rose-500/20 text-white font-semibold' : 'text-white/85 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>{reason}</span>
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#fe2c55] border-[#fe2c55] text-white' : 'border-white/30'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <textarea
              rows={2}
              maxLength={1000}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Catatan tambahan (opsional)..."
              className="w-full rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-rose-400 resize-none"
            />
            <button
              type="submit"
              disabled={!selectedReason || submittingReport}
              className="w-full min-h-[46px] rounded-xl bg-[#fe2c55] hover:bg-[#e5234b] disabled:opacity-45 text-sm font-bold text-white flex items-center justify-center gap-2"
            >
              {submittingReport && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Kirim Laporan</span>
            </button>
          </form>
        )}

        {/* Block Confirmation View */}
        {view === 'block' && (
          <div className="px-5 pt-3 pb-2 space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400">
              <Ban className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-white">
                Blokir @{author?.username ?? 'pengguna'}?
              </p>
              <p className="text-xs text-white/65 leading-relaxed">
                Postingan ini dan semua postingan dari @{author?.username ?? 'pengguna ini'} tidak akan muncul lagi di beranda Anda.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setView('menu')}
                className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmBlock}
                className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-sm font-bold text-white"
              >
                Blokir
              </button>
            </div>
          </div>
        )}

        {/* Real Scannable QR Code View */}
        {view === 'qr' && (
          <div className="px-5 pt-3 pb-2 flex flex-col items-center gap-4 text-center">
            <div className="p-4 rounded-2xl bg-white shadow-xl flex flex-col items-center gap-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Kode QR postingan ${author?.name ?? 'JIVLAY'}`}
                  className="w-52 h-52 object-contain"
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-slate-400">
                  <Loader2 className="w-7 h-7 animate-spin" />
                </div>
              )}
              <p className="text-xs font-bold text-slate-900 max-w-[210px] truncate">
                {shareExcerpt}
              </p>
              <p className="text-[11px] text-slate-500">
                @{author?.username ?? 'jivlay'} · JIVLAY
              </p>
            </div>
            <div className="w-full grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCopyLink}
                className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-semibold text-white flex items-center justify-center gap-2"
              >
                <Copy className="w-4 h-4" />
                <span>Salin Tautan</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={!qrDataUrl}
                className="min-h-[44px] rounded-xl bg-white text-slate-900 hover:bg-white/90 disabled:opacity-50 text-sm font-bold flex items-center justify-center gap-2"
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
