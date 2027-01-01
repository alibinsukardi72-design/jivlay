import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Flag,
  Heart,
  Loader2,
  MoreHorizontal,
  Pencil,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { PostComment, UserProfile } from '../../types/jivlay';
import { VIDEO_REPORT_REASONS, copyTextSafe } from '../../modules/video/VideoShareSheet';
import { ModalSheet } from './AppUI';
import { formatFacebookTime, useNowTick } from '../../utils/timeFormat';

interface CommentsSheetProps {
  open: boolean;
  title: string;
  placeholder?: string;
  emptyText?: string;
  targetId: string;
  targetType: 'post' | 'video';
  postOwnerId: string;
  comments: PostComment[];
  users: Record<string, UserProfile>;
  currentUserId: string;
  isAdmin?: boolean;
  onClose: () => void;
  onAddComment: (text: string, reply?: { parentId: string; replyToName: string }) => void;
  onToggleLike: (commentId: string) => void;
  onEditComment: (commentId: string, text: string) => Promise<{ ok: boolean; message?: string }>;
  onDeleteComment: (commentId: string) => Promise<{ ok: boolean; message?: string }>;
  onReportComment: (
    commentId: string,
    reason: string,
    details?: string,
    targetTitle?: string,
    targetAuthorId?: string
  ) => Promise<{ ok: boolean; message?: string }>;
  showToast: (msg: string) => void;
}

interface ReplyTarget {
  rootParentId: string;
  replyToName: string;
}

export const CommentsSheet: React.FC<CommentsSheetProps> = ({
  open,
  title,
  placeholder = 'Tulis komentar...',
  emptyText = 'Belum ada komentar. Jadilah yang pertama berkomentar.',
  targetId,
  postOwnerId,
  comments,
  users,
  currentUserId,
  isAdmin = false,
  onClose,
  onAddComment,
  onToggleLike,
  onEditComment,
  onDeleteComment,
  onReportComment,
  showToast,
}) => {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const nowMs = useNowTick(30_000);

  // Action menu state (triggered by long-press on mobile or 3-dot icon on desktop/tap)
  const [menuComment, setMenuComment] = useState<PostComment | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  // Inline editing state
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation state
  const [confirmDeleteComment, setConfirmDeleteComment] = useState<PostComment | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Report modal state
  const [reportCommentTarget, setReportCommentTarget] = useState<PostComment | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    if (!open) {
      setReplyTo(null);
      setMenuComment(null);
      setEditingCommentId(null);
      setConfirmDeleteComment(null);
      setReportCommentTarget(null);
      setDraft('');
    }
  }, [open, targetId]);

  // Group comments into parent threads + indented replies
  const { rootComments, repliesByParent } = useMemo(() => {
    const idSet = new Set(comments.map((c) => c.id));
    const roots: PostComment[] = [];
    const grouped: Record<string, PostComment[]> = {};
    for (const c of comments) {
      if (c.parentId && idSet.has(c.parentId)) {
        if (!grouped[c.parentId]) grouped[c.parentId] = [];
        grouped[c.parentId].push(c);
      } else {
        roots.push(c);
      }
    }
    return { rootComments: roots, repliesByParent: grouped };
  }, [comments]);

  const isCommentOwner = (c: PostComment) =>
    c.authorId === currentUserId || (currentUserId === 'user-me' && c.authorId === 'user-me');
  const isPostOwner =
    postOwnerId === currentUserId || (currentUserId === 'user-me' && postOwnerId === 'user-me');
  const canDeleteComment = (c: PostComment) => isCommentOwner(c) || isPostOwner || isAdmin;

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchStart = (comment: PostComment) => {
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      setMenuComment(comment);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(15);
        } catch {
          // ignore
        }
      }
    }, 450);
  };

  const handleStartReply = (comment: PostComment, rootParentId: string) => {
    setReplyTo({
      rootParentId,
      replyToName: comment.authorName,
    });
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    if (replyTo) {
      onAddComment(clean, {
        parentId: replyTo.rootParentId,
        replyToName: replyTo.replyToName,
      });
    } else {
      onAddComment(clean);
    }
    setDraft('');
    setReplyTo(null);
  };

  const handleSaveEdit = async (commentId: string) => {
    const clean = editText.trim();
    if (!clean) {
      showToast('Isi komentar tidak boleh kosong');
      return;
    }
    setSavingEdit(true);
    const res = await onEditComment(commentId, clean);
    setSavingEdit(false);
    if (res.ok) {
      setEditingCommentId(null);
      setEditText('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteComment) return;
    setDeleting(true);
    const res = await onDeleteComment(confirmDeleteComment.id);
    setDeleting(false);
    if (res.ok) {
      setConfirmDeleteComment(null);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportCommentTarget || !reportReason) {
      showToast('Pilih alasan laporan terlebih dahulu');
      return;
    }
    setSubmittingReport(true);
    const res = await onReportComment(
      reportCommentTarget.id,
      reportReason,
      reportDetails.trim(),
      reportCommentTarget.text.slice(0, 120),
      reportCommentTarget.authorId
    );
    setSubmittingReport(false);
    if (res.ok) {
      setReportCommentTarget(null);
      setReportReason('');
      setReportDetails('');
    }
  };

  const handleCopyComment = async (text: string) => {
    const ok = await copyTextSafe(text);
    setMenuComment(null);
    showToast(ok ? 'Teks komentar disalin' : 'Gagal menyalin teks');
  };

  const renderAvatar = (comment: PostComment, isReply: boolean) => {
    const resolvedAvatar = users[comment.authorId]?.avatarUrl || comment.authorAvatarUrl;
    const sizeClass = isReply ? 'w-7 h-7 text-[10px]' : 'w-9 h-9 text-xs';
    if (resolvedAvatar) {
      return (
        <img
          src={resolvedAvatar}
          alt={comment.authorName}
          referrerPolicy="no-referrer"
          className={`${sizeClass} rounded-full object-cover shrink-0 border border-white/10`}
        />
      );
    }
    return (
      <div
        className={`${sizeClass} rounded-full bg-violet-700 flex items-center justify-center font-semibold text-white shrink-0 border border-white/10`}
      >
        {comment.authorInitials || 'JV'}
      </div>
    );
  };

  const renderCommentItem = (comment: PostComment, rootParentId: string, isReply: boolean) => {
    const isEditing = editingCommentId === comment.id;
    const likesCount = Math.max(0, comment.likesCount ?? 0);
    const liked = Boolean(comment.isLiked);

    return (
      <div
        key={comment.id}
        className={`flex items-start gap-2.5 group ${isReply ? 'mt-2.5' : ''}`}
        onTouchStart={() => handleTouchStart(comment)}
        onTouchEnd={clearLongPress}
        onTouchMove={clearLongPress}
        onTouchCancel={clearLongPress}
        onContextMenu={(e) => {
          if (window.matchMedia('(pointer: coarse)').matches) {
            e.preventDefault();
          }
        }}
      >
        {renderAvatar(comment, isReply)}

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-1.5">
            {/* Rounded Comment Bubble */}
            <div className="relative min-w-0 max-w-full flex-1 sm:flex-initial">
              {isEditing ? (
                <div className="rounded-md bg-[#080a1c] border border-violet-400/60 p-2.5 space-y-2 min-w-[210px]">
                  <p className="text-[11px] font-semibold text-white">{comment.authorName}</p>
                  <textarea
                    rows={3}
                    maxLength={800}
                    autoFocus
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full rounded-md bg-[#080a1c] border border-white/[0.18] px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400 resize-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => {
                        setEditingCommentId(null);
                        setEditText('');
                      }}
                      className="px-3 py-1.5 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-medium text-white"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => void handleSaveEdit(comment.id)}
                      className="px-3 py-1.5 rounded-md bg-violet-700 hover:bg-violet-600 disabled:opacity-60 text-xs font-bold text-white flex items-center gap-1.5"
                    >
                      {savingEdit && <Loader2 className="w-3 h-3 animate-spin" />}
                      <span>Simpan</span>
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="inline-block max-w-full rounded-lg bg-white/[0.06] border border-white/[0.08] px-3 py-2 select-none">
                    <p className="text-xs font-bold text-white leading-snug">
                      {comment.authorName}
                    </p>
                    <p className="text-[13.5px] leading-snug text-slate-100 whitespace-pre-line break-words mt-0.5">
                      {isReply && comment.replyToName && (
                        <span className="font-semibold text-violet-300 mr-1">
                          @{comment.replyToName}
                        </span>
                      )}
                      {comment.text}
                    </p>
                  </div>

                  {/* Love Count Badge */}
                  {likesCount > 0 && (
                    <span
                      className="absolute -bottom-2 right-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#080a1c] border border-white/[0.16] text-[10px] font-bold text-white font-mono-num"
                      aria-label={`${likesCount} suka`}
                    >
                      <Heart className="w-2.5 h-2.5 fill-rose-500 text-rose-500" />
                      <span>{likesCount}</span>
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Three-dot Menu Button (desktop/tap) */}
            {!isEditing && (
              <button
                type="button"
                aria-label="Opsi komentar"
                onClick={() => setMenuComment(comment)}
                className="mt-1 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 shrink-0 transition-colors opacity-80 sm:opacity-60 sm:group-hover:opacity-100"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Action Row below bubble: Suka · Balas · Waktu (· Diedit) */}
          {!isEditing && (
            <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 px-2 pt-1.5 text-[11px] text-slate-400">
              <button
                type="button"
                onClick={() => onToggleLike(comment.id)}
                className={`font-semibold transition-colors ${
                  liked ? 'text-rose-400' : 'text-slate-300 hover:text-rose-300'
                }`}
              >
                Suka
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => handleStartReply(comment, rootParentId)}
                className="font-semibold text-slate-300 hover:text-white transition-colors"
              >
                Balas
              </button>
              <span aria-hidden="true">·</span>
              <span className="jivlay-post-timestamp">
                {formatFacebookTime(comment.createdAtMs, comment.timestamp, nowMs)}
              </span>
              {comment.isEdited && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="italic text-slate-400">Diedit</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <ModalSheet
        open={open}
        title={title}
        onClose={onClose}
        footer={
          <form onSubmit={handleSubmit} className="space-y-2">
            {replyTo && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 border border-violet-400/35 rounded-md text-xs text-violet-100">
                <span className="break-words">
                  Membalas <strong className="text-white">{replyTo.replyToName}</strong>
                </span>
                <button
                  type="button"
                  aria-label="Batal membalas"
                  onClick={() => setReplyTo(null)}
                  className="w-6 h-6 hover:bg-white/[0.08] flex items-center justify-center shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                maxLength={800}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={replyTo ? `Balas ${replyTo.replyToName}...` : placeholder}
                className="flex-1 min-h-[44px] px-3.5 rounded-md bg-[#080a1c] border border-white/[0.18] text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-400"
              />
              <button
                type="submit"
                aria-label="Kirim komentar"
                className="min-w-[44px] min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-white flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        }
      >
        <div className="space-y-4 pb-2">
          {rootComments.length ? (
            rootComments.map((root) => {
              const replies = repliesByParent[root.id] ?? [];
              return (
                <div key={root.id} className="space-y-1">
                  {renderCommentItem(root, root.id, false)}
                  {replies.length > 0 && (
                    <div className="pl-8 sm:pl-10 ml-3 border-l border-white/10 space-y-1">
                      {replies.map((reply) => renderCommentItem(reply, root.id, true))}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-sm text-slate-400 text-center py-8">{emptyText}</p>
          )}
        </div>
      </ModalSheet>

      {/* Comment Context Menu Bottom Sheet (Long-press or Three-dot button) */}
      {menuComment &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[10000] flex items-end justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Menu komentar"
          >
            <button
              type="button"
              aria-label="Tutup menu komentar"
              onClick={() => setMenuComment(null)}
              className="absolute inset-0 bg-black/60"
            />
            <div className="relative w-full sm:max-w-md bg-[#080a1c] border-t border-white/[0.12] text-white pb-[calc(1rem+var(--safe-bottom,0px))] overflow-hidden">
              <div className="flex justify-center pt-2.5 pb-1">
                <div className="w-10 h-1 bg-white/25" />
              </div>
              <div className="px-4 py-2.5 border-b border-white/[0.12]">
                <p className="text-xs font-semibold text-white break-words">{menuComment.authorName}</p>
                <p className="text-[11px] text-slate-400 break-words mt-0.5">{menuComment.text}</p>
              </div>
              <div className="divide-y divide-white/[0.10]">
                {isCommentOwner(menuComment) && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCommentId(menuComment.id);
                      setEditText(menuComment.text);
                      setMenuComment(null);
                    }}
                    className="w-full min-h-[46px] px-4 hover:bg-white/[0.05] flex items-center gap-3 text-sm font-medium text-white"
                  >
                    <Pencil className="w-4 h-4 text-violet-300" />
                    <span>Edit</span>
                  </button>
                )}

                {canDeleteComment(menuComment) && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteComment(menuComment);
                      setMenuComment(null);
                    }}
                    className="w-full min-h-[46px] px-4 hover:bg-rose-500/10 flex items-center gap-3 text-sm font-medium text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                  </button>
                )}

                {!isCommentOwner(menuComment) && (
                  <button
                    type="button"
                    onClick={() => {
                      setReportCommentTarget(menuComment);
                      setReportReason('');
                      setReportDetails('');
                      setMenuComment(null);
                    }}
                    className="w-full min-h-[46px] px-4 hover:bg-amber-500/10 flex items-center gap-3 text-sm font-medium text-amber-300"
                  >
                    <Flag className="w-4 h-4" />
                    <span>Laporkan</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleCopyComment(menuComment.text)}
                  className="w-full min-h-[46px] px-4 hover:bg-white/[0.05] flex items-center gap-3 text-sm font-medium text-white"
                >
                  <Copy className="w-4 h-4 text-slate-300" />
                  <span>Salin Teks</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Comment Confirmation */}
      {confirmDeleteComment &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[10001] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi hapus komentar"
          >
            <button
              type="button"
              aria-label="Tutup"
              onClick={() => !deleting && setConfirmDeleteComment(null)}
              className="absolute inset-0 bg-black/65"
            />
            <div className="relative w-full max-w-sm rounded-lg bg-[#080a1c] border border-white/[0.16] p-5 text-center space-y-4">
              <div className="w-11 h-11 mx-auto rounded-full bg-rose-500/15 flex items-center justify-center text-rose-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">Hapus komentar ini?</p>
                <p className="text-xs text-slate-400">
                  Komentar (dan balasannya jika ada) akan terhapus permanen.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDeleteComment(null)}
                  className="min-h-[42px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleConfirmDelete()}
                  className="min-h-[42px] rounded-md bg-rose-700 hover:bg-rose-600 disabled:opacity-60 text-sm font-bold text-white flex items-center justify-center gap-2"
                >
                  {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Report Comment Reason Picker */}
      {reportCommentTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[10001] flex items-end justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Laporkan komentar"
          >
            <button
              type="button"
              aria-label="Tutup"
              onClick={() => !submittingReport && setReportCommentTarget(null)}
              className="absolute inset-0 bg-black/65"
            />
            <form
              onSubmit={handleSubmitReport}
              className="relative w-full sm:max-w-lg bg-[#080a1c] border-t border-white/[0.12] pb-[calc(1.25rem+var(--safe-bottom,0px))] space-y-3 max-h-[82vh] overflow-y-auto no-scrollbar"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.12]">
                <h3 className="text-sm font-bold text-white">Laporkan Komentar</h3>
                <button
                  type="button"
                  aria-label="Tutup"
                  onClick={() => setReportCommentTarget(null)}
                  className="w-9 h-9 hover:bg-white/[0.08] flex items-center justify-center text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="divide-y divide-white/[0.10] border-b border-white/[0.12]">
                {VIDEO_REPORT_REASONS.map((reason) => {
                  const active = reportReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setReportReason(reason)}
                      className={`w-full px-4 py-3 flex items-center justify-between text-left text-sm ${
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
                  disabled={!reportReason || submittingReport}
                  className="w-full min-h-[46px] rounded-md bg-rose-700 hover:bg-rose-600 disabled:opacity-45 text-sm font-bold text-white flex items-center justify-center gap-2"
                >
                  {submittingReport && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Kirim Laporan</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </>
  );
};
