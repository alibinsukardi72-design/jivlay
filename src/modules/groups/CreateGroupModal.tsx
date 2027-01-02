import React, { useRef, useState } from 'react';
import { Globe, Image as ImageIcon, Loader2, Lock, X } from 'lucide-react';
import { createGroup } from '../../services/groupService';
import { GroupCategory, GroupDoc, GroupPrivacy } from '../../types/jivlay';
import {
  GROUP_CATEGORIES,
  GROUP_FORBIDDEN_ERROR,
  GROUP_MAX_DESCRIPTION_LENGTH,
  GROUP_MAX_NAME_LENGTH,
  checkGroupForbiddenWords,
} from '../../utils/groupModeration';
import { MAX_AVATAR_DATA_URL_LENGTH, compressImageFileToDataUrl } from '../../utils/imageCompress';
import { useThemeMode } from '../../utils/theme';
import { formatGroupError, getGroupThemeClasses } from './groupUiHelpers';

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (group: GroupDoc) => void;
  showToast: (msg: string) => void;
}

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  open,
  onClose,
  onCreated,
  showToast,
}) => {
  const { resolvedTheme } = useThemeMode();
  const ui = getGroupThemeClasses(resolvedTheme);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [category, setCategory] = useState<GroupCategory | ''>('');
  const [privacy, setPrivacy] = useState<GroupPrivacy>('public');
  const [compressingCover, setCompressingCover] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handlePickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorText('Pilih file gambar JPG, PNG, atau WebP.');
      return;
    }
    setCompressingCover(true);
    setErrorText('');
    try {
      let dataUrl = await compressImageFileToDataUrl(file, 900, 0.72);
      if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
        dataUrl = await compressImageFileToDataUrl(file, 640, 0.56);
      }
      if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
        setErrorText('Ukuran foto sampul terlalu besar. Pilih foto lain.');
        return;
      }
      setCoverUrl(dataUrl);
    } catch {
      setErrorText('Gagal memproses foto sampul.');
    } finally {
      setCompressingCover(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setCoverUrl('');
    setCategory('');
    setPrivacy('public');
    setErrorText('');
  };

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    const cleanName = name.trim();
    const cleanDesc = description.trim();

    if (cleanName.length < 2) {
      setErrorText('Nama grup minimal 2 karakter.');
      return;
    }
    if (!category) {
      setErrorText('Kategori grup wajib dipilih.');
      return;
    }
    if (
      checkGroupForbiddenWords(cleanName).blocked ||
      checkGroupForbiddenWords(cleanDesc).blocked
    ) {
      setErrorText(GROUP_FORBIDDEN_ERROR);
      return;
    }

    setSubmitting(true);
    try {
      const created = await createGroup({
        name: cleanName,
        description: cleanDesc,
        coverUrl,
        category,
        privacy,
      });
      showToast('Grup berhasil dibuat.');
      resetForm();
      onCreated(created);
    } catch (err) {
      setErrorText(formatGroupError(err, 'Gagal membuat grup.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buat Grup Baru"
      onClick={handleClose}
    >
      <div
        className={`w-full sm:max-w-lg max-h-[92vh] rounded-t-2xl sm:rounded-2xl flex flex-col overflow-hidden ${ui.surfaceSheet}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-transparent backdrop-blur-none shadow-none border-b border-purple-200">
          <h2 className="text-[20px] font-bold text-purple-950 [text-shadow:none]">
            Buat Grup Baru
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center active:scale-95 bg-transparent border-0 shadow-none text-purple-950"
          >
            <X className="w-6 h-6 text-purple-950" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-4 py-4 space-y-4">
          {/* Foto Sampul */}
          <div className="space-y-2">
            <label className={`block text-[18px] font-bold ${ui.textPrimary}`}>
              Foto Sampul
            </label>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePickCover}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={compressingCover}
              className={`w-full h-36 rounded-xl overflow-hidden flex items-center justify-center relative ${ui.secondaryBtn}`}
            >
              {coverUrl ? (
                <>
                  <img
                    src={coverUrl}
                    alt="Pratinjau foto sampul"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 right-2 px-3 py-1 rounded-full bg-black/75 text-[#FFFFFF] text-[14px] font-semibold">
                    Ganti Foto
                  </span>
                </>
              ) : (
                <div className="flex flex-col items-center gap-1.5 px-4 text-center">
                  {compressingCover ? (
                    <Loader2 className={`w-7 h-7 animate-spin ${ui.iconColor}`} />
                  ) : (
                    <ImageIcon className={`w-7 h-7 ${ui.iconColor}`} />
                  )}
                  <span className={`text-[16px] font-semibold ${ui.textPrimary}`}>
                    {compressingCover ? 'Memproses foto...' : 'Pilih Foto Sampul Grup'}
                  </span>
                </div>
              )}
            </button>
            {coverUrl && (
              <button
                type="button"
                onClick={() => setCoverUrl('')}
                className={`text-[16px] font-semibold underline ${ui.textPrimary}`}
              >
                Hapus foto sampul
              </button>
            )}
          </div>

          {/* Nama Grup */}
          <div className="space-y-1.5">
            <label
              htmlFor="group-name-input"
              className={`block text-[18px] font-bold ${ui.textPrimary}`}
            >
              Nama Grup *
            </label>
            <input
              id="group-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={GROUP_MAX_NAME_LENGTH}
              placeholder="Contoh: UMKM Kuliner Bandung"
              className={`w-full min-h-[48px] px-3.5 rounded-xl text-[18px] focus:outline-none ${ui.inputClass}`}
            />
          </div>

          {/* Keterangan */}
          <div className="space-y-1.5">
            <label
              htmlFor="group-desc-input"
              className={`block text-[18px] font-bold ${ui.textPrimary}`}
            >
              Keterangan Grup
            </label>
            <textarea
              id="group-desc-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={GROUP_MAX_DESCRIPTION_LENGTH}
              placeholder="Jelaskan tujuan dan aturan grup Anda"
              className={`w-full p-3.5 rounded-xl text-[18px] focus:outline-none resize-none ${ui.inputClass}`}
            />
          </div>

          {/* Kategori (Wajib) */}
          <div className="space-y-1.5">
            <label
              htmlFor="group-category-select"
              className={`block text-[18px] font-bold ${ui.textPrimary}`}
            >
              Kategori Grup *
            </label>
            <select
              id="group-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as GroupCategory | '')}
              className={`w-full min-h-[48px] px-3.5 rounded-xl text-[18px] focus:outline-none ${ui.inputClass}`}
            >
              <option value="" className="text-black bg-white">
                -- Pilih Kategori --
              </option>
              {GROUP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="text-black bg-white">
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Privasi */}
          <div className="space-y-2">
            <p className={`text-[18px] font-bold ${ui.textPrimary}`}>Privasi Grup *</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPrivacy('public')}
                className={`min-h-[60px] px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-left transition-all ${
                  privacy === 'public' ? ui.joinBtn : ui.secondaryBtn
                }`}
              >
                <Globe className="w-6 h-6 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[17px] font-bold leading-tight">Publik</p>
                  <p className="text-[13px] leading-tight">Langsung masuk</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setPrivacy('private')}
                className={`min-h-[60px] px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-left transition-all ${
                  privacy === 'private' ? ui.joinBtn : ui.secondaryBtn
                }`}
              >
                <Lock className="w-6 h-6 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[17px] font-bold leading-tight">Privat</p>
                  <p className="text-[13px] leading-tight">Perlu izin admin</p>
                </div>
              </button>
            </div>
          </div>

          {errorText && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-700 text-[#FFFFFF] text-[16px] font-semibold"
            >
              {errorText}
            </div>
          )}

          <div className="pt-2 pb-3 flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className={`flex-1 min-h-[48px] rounded-xl text-[18px] font-bold ${ui.secondaryBtn}`}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || compressingCover}
              className={`flex-1 min-h-[48px] rounded-xl text-[18px] font-bold flex items-center justify-center gap-2 ${ui.joinBtn}`}
            >
              {submitting && <Loader2 className="w-5 h-5 animate-spin" />}
              <span>{submitting ? 'Menyimpan...' : 'Buat Grup'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
