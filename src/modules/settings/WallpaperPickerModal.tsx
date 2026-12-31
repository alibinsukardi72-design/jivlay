import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Image as ImageIcon,
  Move,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ModalSheet } from '../../components/shared/AppUI';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { useThemeMode } from '../../utils/theme';
import {
  BUILTIN_WALLPAPERS,
  CustomWallpaperItem,
  WallpaperDef,
  WallpaperScope,
  WallpaperSelection,
  WallpaperTone,
  addCustomWallpaperToGallery,
  applyWallpaper,
  compressGalleryPhoto,
  deleteBuiltinWallpaper,
  deleteCustomWallpaperFromGallery,
  restoreDefaultWallpaper,
  updateCustomWallpaperInGallery,
  useWallpaperConfig,
  useWallpaperLibrary,
} from '../../utils/wallpaper';

const LIGHT_WALLPAPERS = BUILTIN_WALLPAPERS.filter((w) => w.tone === 'light');
const DARK_WALLPAPERS = BUILTIN_WALLPAPERS.filter((w) => w.tone === 'dark');

const PortraitThumbnail: React.FC<{
  def: WallpaperDef;
  active: boolean;
  deleteLabel: string;
  onSelect: () => void;
  onDelete: () => void;
}> = ({ def, active, deleteLabel, onSelect, onDelete }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="group flex flex-col gap-1 text-left w-full">
      <div
        className={`relative w-full aspect-[9/16] rounded-md overflow-hidden border transition-colors flex items-center justify-center ${
          active
            ? 'border-violet-400 ring-2 ring-violet-400/50'
            : 'border-white/[0.16] group-hover:border-violet-400/70'
        }`}
        style={{ backgroundColor: def.baseColor }}
      >
        <button
          type="button"
          onClick={onSelect}
          className="absolute inset-0 w-full h-full focus:outline-none"
          aria-label={def.label}
        >
          {!failed ? (
            <img
              src={def.thumbSrc}
              alt={def.label}
              loading="lazy"
              decoding="async"
              onError={() => setFailed(true)}
              className="w-full h-full object-cover object-center select-none pointer-events-none"
            />
          ) : (
            <span className="px-1.5 text-center text-[10px] leading-tight text-slate-400 break-all select-none">
              {def.id}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label={`${deleteLabel} ${def.label}`}
          title={deleteLabel}
          className="absolute top-1.5 start-1.5 z-10 w-6 h-6 rounded-full bg-black/65 text-white border border-white/25 flex items-center justify-center active:scale-90 transition-transform jivlay-keep-light-text"
        >
          <Trash2 className="w-3 h-3" />
        </button>
        {active && (
          <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center pointer-events-none jivlay-keep-light-text">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
      <span className="text-[10.5px] leading-tight text-slate-300 line-clamp-1">
        {def.label}
      </span>
    </div>
  );
};

const CustomPortraitThumbnail: React.FC<{
  item: CustomWallpaperItem;
  active: boolean;
  deleteLabel: string;
  onSelect: () => void;
  onDelete: () => void;
}> = ({ item, active, deleteLabel, onSelect, onDelete }) => (
  <div className="group flex flex-col gap-1 text-left w-full">
    <div
      className={`relative w-full aspect-[9/16] rounded-md overflow-hidden border transition-colors flex items-center justify-center ${
        active
          ? 'border-violet-400 ring-2 ring-violet-400/50'
          : 'border-white/[0.16] group-hover:border-violet-400/70'
      }`}
      style={{ backgroundColor: item.tone === 'light' ? '#FAF6F9' : '#0B1026' }}
    >
      <button
        type="button"
        onClick={onSelect}
        className="absolute inset-0 w-full h-full focus:outline-none"
        aria-label={item.label}
      >
        <img
          src={item.dataUrl}
          alt={item.label}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover select-none pointer-events-none"
          style={{
            objectPosition: `${item.posX}% ${item.posY}%`,
            transform: `scale(${item.scale})`,
            transformOrigin: `${item.posX}% ${item.posY}%`,
          }}
        />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        aria-label={`${deleteLabel} ${item.label}`}
        title={deleteLabel}
        className="absolute top-1.5 start-1.5 z-10 w-6 h-6 rounded-full bg-black/65 text-white border border-white/25 flex items-center justify-center active:scale-90 transition-transform jivlay-keep-light-text"
      >
        <Trash2 className="w-3 h-3" />
      </button>
      {active && (
        <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center pointer-events-none jivlay-keep-light-text">
          <CheckCircle2 className="w-3.5 h-3.5" />
        </span>
      )}
    </div>
    <span className="text-[10.5px] leading-tight text-slate-300 line-clamp-1">
      {item.label}
    </span>
  </div>
);

const FullScreenWallpaperPreview: React.FC<{
  selection: WallpaperSelection;
  resolvedTheme: 'light' | 'dark';
  lang: 'id' | 'en' | 'ar';
  onBack: () => void;
  onApply: (scope: WallpaperScope) => void;
}> = ({ selection, resolvedTheme, lang, onBack, onApply }) => {
  const [failed, setFailed] = useState(false);

  const builtinDef =
    selection.type === 'builtin'
      ? BUILTIN_WALLPAPERS.find((w) => w.id === selection.id)
      : undefined;

  const tone: WallpaperTone =
    selection.type === 'builtin'
      ? builtinDef?.tone ?? 'dark'
      : selection.type === 'custom'
        ? selection.tone
        : 'dark';

  const baseColor =
    selection.type === 'builtin'
      ? builtinDef?.baseColor ?? '#0B1026'
      : resolvedTheme === 'dark'
        ? '#0B1026'
        : '#FAF6F9';

  const overlayColor =
    resolvedTheme === 'dark'
      ? tone === 'light'
        ? 'rgba(11, 16, 38, 0.62)'
        : 'rgba(11, 16, 38, 0.40)'
      : tone === 'dark'
        ? 'rgba(250, 246, 249, 0.62)'
        : 'rgba(250, 246, 249, 0.45)';

  const node = (
    <div
      className="fixed inset-0 z-[90] w-full h-full overflow-hidden select-none"
      style={{ backgroundColor: baseColor }}
      role="dialog"
      aria-modal="true"
      aria-label={pickText(lang, 'Pratinjau Wallpaper', 'Wallpaper Preview', 'معاينة الخلفية')}
    >
      {selection.type === 'builtin' && builtinDef && !failed ? (
        <img
          src={builtinDef.src}
          alt={builtinDef.label}
          draggable={false}
          onError={() => setFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
      ) : selection.type === 'custom' ? (
        <img
          src={selection.dataUrl}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          style={{
            objectPosition: `${selection.posX}% ${selection.posY}%`,
            transform: `scale(${selection.scale})`,
            transformOrigin: `${selection.posX}% ${selection.posY}%`,
          }}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-slate-300">
          {builtinDef?.id ?? ''}
        </div>
      )}

      {/* Mandatory contrast overlay preview */}
      <div
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ backgroundColor: overlayColor }}
      />

      {/* Top back bar */}
      <div className="absolute top-0 left-0 right-0 pt-[calc(var(--safe-top,0px)+0.75rem)] px-3 flex items-center gap-2 z-10">
        <button
          type="button"
          onClick={onBack}
          aria-label={pickText(lang, 'Kembali', 'Back', 'رجوع')}
          className="w-10 h-10 rounded-full bg-black/55 text-white border border-white/25 flex items-center justify-center active:scale-95 transition-transform shrink-0 jivlay-keep-light-text"
        >
          <ArrowLeft className={`w-5 h-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
        </button>
        {builtinDef && (
          <span className="px-3 py-1 rounded-full bg-black/55 border border-white/20 text-xs font-semibold text-white jivlay-keep-light-text">
            {builtinDef.label}
          </span>
        )}
      </div>

      {/* Bottom solid gradient pills with bold white text */}
      <div className="absolute bottom-0 left-0 right-0 px-4 pt-6 pb-[calc(var(--safe-bottom,0px)+1.5rem)] flex flex-col gap-3 z-10 max-w-md mx-auto w-full">
        <button
          type="button"
          onClick={() => onApply('all')}
          className="w-full min-h-[50px] px-5 py-3 rounded-full jivlay-apply-pill font-bold text-sm text-white text-center active:scale-[0.98] transition-transform jivlay-keep-light-text"
        >
          {pickText(lang, 'Terapkan ke semua halaman', 'Apply to all pages', 'تطبيق على جميع الصفحات')}
        </button>
        <button
          type="button"
          onClick={() => onApply('dashboard')}
          className="w-full min-h-[50px] px-5 py-3 rounded-full jivlay-apply-pill jivlay-apply-pill-alt font-bold text-sm text-white text-center active:scale-[0.98] transition-transform jivlay-keep-light-text"
        >
          {pickText(
            lang,
            'Terapkan ke dashboard saja',
            'Apply to dashboard only',
            'تطبيق على لوحة التحكم فقط'
          )}
        </button>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(node, document.body) : node;
};

export const WallpaperPickerModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { settings, showToast, activeUserMode } = useApp();
  const { resolvedTheme } = useThemeMode();
  const lang = settings.language;
  const config = useWallpaperConfig();
  const { customGallery, deletedBuiltinIds } = useWallpaperLibrary();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingSelection, setPendingSelection] = useState<WallpaperSelection | null>(null);
  const [customDraft, setCustomDraft] = useState<{
    customId?: string;
    dataUrl: string;
    posX: number;
    posY: number;
    scale: number;
    tone: WallpaperTone;
  } | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPosX: number;
    origPosY: number;
    width: number;
    height: number;
  } | null>(null);

  const resetLocalState = () => {
    setPendingSelection(null);
    setCustomDraft(null);
    setProcessingPhoto(false);
  };

  const handleCloseModal = () => {
    resetLocalState();
    onClose();
  };

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(pickText(lang, 'Pilih file gambar yang valid', 'Please choose a valid image file'));
      return;
    }
    setProcessingPhoto(true);
    try {
      const { dataUrl, tone } = await compressGalleryPhoto(file);
      const { item, saved } = addCustomWallpaperToGallery({
        dataUrl,
        posX: 50,
        posY: 50,
        scale: 1,
        tone,
      });
      if (!saved) {
        showToast(
          pickText(
            lang,
            'Penyimpanan perangkat penuh. Hapus sebagian wallpaper galeri dulu.',
            'Device storage is full. Delete some saved gallery wallpapers first.'
          )
        );
      } else {
        showToast(
          pickText(
            lang,
            'Foto ditambahkan ke galeri wallpaper',
            'Photo added to wallpaper gallery'
          )
        );
      }
      setCustomDraft({
        customId: saved ? item.id : undefined,
        dataUrl,
        posX: 50,
        posY: 50,
        scale: 1,
        tone,
      });
    } catch {
      showToast(
        pickText(
          lang,
          'Gagal memproses foto dari galeri',
          'Could not process photo from gallery'
        )
      );
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!customDraft) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPosX: customDraft.posX,
      origPosY: customDraft.posY,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active || !customDraft) return;
    const dx = ((e.clientX - drag.startX) / drag.width) * 100;
    const dy = ((e.clientY - drag.startY) / drag.height) * 100;
    const nextX = Math.max(0, Math.min(100, drag.origPosX - dx));
    const nextY = Math.max(0, Math.min(100, drag.origPosY - dy));
    setCustomDraft((prev) => (prev ? { ...prev, posX: nextX, posY: nextY } : prev));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.active) {
      dragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }
    }
  };

  const handleConfirmScope = (scope: WallpaperScope) => {
    if (!pendingSelection) return;
    const saved = applyWallpaper(pendingSelection, scope);
    if (!saved) {
      showToast(
        pickText(
          lang,
          'Penyimpanan perangkat penuh. Coba foto yang lebih kecil.',
          'Device storage is full. Try a smaller photo.'
        )
      );
      return;
    }
    const scopeMsg =
      scope === 'all'
        ? pickText(lang, 'Wallpaper diterapkan ke semua halaman', 'Wallpaper applied to all pages')
        : activeUserMode === 'driver'
          ? pickText(
              lang,
              'Wallpaper diterapkan ke dashboard Partner saja',
              'Wallpaper applied to Partner dashboard only'
            )
          : pickText(
              lang,
              'Wallpaper diterapkan ke dashboard Customer saja',
              'Wallpaper applied to Customer dashboard only'
            );
    showToast(scopeMsg);
    handleCloseModal();
  };

  const handleRestoreDefault = () => {
    restoreDefaultWallpaper();
    showToast(
      pickText(
        lang,
        'Wallpaper dikembalikan ke aurora bawaan',
        'Restored default aurora background'
      )
    );
    handleCloseModal();
  };

  const isActiveId = (id: string): boolean => {
    if (config.all.type === 'builtin' && config.all.id === id) return true;
    if (config.dashboard?.type === 'builtin' && config.dashboard.id === id) return true;
    return false;
  };

  const isActiveCustomItem = (item: CustomWallpaperItem): boolean => {
    const matchSel = (sel: WallpaperSelection | null): boolean =>
      Boolean(
        sel &&
          sel.type === 'custom' &&
          (sel.customId === item.id || (!sel.customId && sel.dataUrl === item.dataUrl))
      );
    return matchSel(config.all) || matchSel(config.dashboard);
  };

  const deletedSet = new Set(deletedBuiltinIds);
  const visibleLightWallpapers = LIGHT_WALLPAPERS.filter((w) => !deletedSet.has(w.id));
  const visibleDarkWallpapers = DARK_WALLPAPERS.filter((w) => !deletedSet.has(w.id));
  const deleteLabel = pickText(lang, 'Hapus', 'Delete', 'حذف');

  const hasCustomActive = config.all.type !== 'default' || config.dashboard !== null;

  return (
    <ModalSheet
      open={open}
      title={
        pendingSelection
          ? pickText(lang, 'Terapkan Wallpaper', 'Apply Wallpaper', 'تطبيق الخلفية')
          : customDraft
            ? pickText(lang, 'Atur Posisi Foto', 'Reposition Photo', 'ضبط موضع الصورة')
            : pickText(lang, 'Wallpaper', 'Wallpaper', 'الخلفية')
      }
      onClose={handleCloseModal}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickFile}
        className="hidden"
      />

      {/* Full-screen portrait preview with solid gradient apply pills */}
      {pendingSelection && open ? (
        <FullScreenWallpaperPreview
          selection={pendingSelection}
          resolvedTheme={resolvedTheme}
          lang={lang}
          onBack={() => setPendingSelection(null)}
          onApply={handleConfirmScope}
        />
      ) : customDraft ? (
        /* Step 2: Portrait 9:16 gallery photo reposition & zoom */
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCustomDraft(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pickText(lang, 'Kembali', 'Back', 'رجوع')}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setCustomDraft((prev) => (prev ? { ...prev, posX: 50, posY: 50, scale: 1 } : prev))
              }
              className="text-xs font-medium text-violet-300 hover:text-white"
            >
              {pickText(lang, 'Reset posisi', 'Reset position', 'إعادة الضبط')}
            </button>
          </div>

          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative w-full max-w-[200px] mx-auto aspect-[9/16] rounded-lg overflow-hidden border border-white/[0.18] touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <img
              src={customDraft.dataUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-cover object-center pointer-events-none"
              style={{
                objectPosition: `${customDraft.posX}% ${customDraft.posY}%`,
                transform: `scale(${customDraft.scale})`,
                transformOrigin: `${customDraft.posX}% ${customDraft.posY}%`,
              }}
            />
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-black/70 text-[10px] text-white inline-flex items-center gap-1 pointer-events-none whitespace-nowrap jivlay-keep-light-text">
              <Move className="w-3 h-3 shrink-0" />
              <span>{pickText(lang, 'Geser posisi', 'Drag', 'اسحب')}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>{pickText(lang, 'Perbesar', 'Zoom', 'تكبير')}</span>
              <span className="font-mono-num">{Math.round(customDraft.scale * 100)}%</span>
            </div>
            <input
              type="range"
              min={1}
              max={2.2}
              step={0.05}
              value={customDraft.scale}
              onChange={(e) =>
                setCustomDraft((prev) =>
                  prev ? { ...prev, scale: Number(e.target.value) } : prev
                )
              }
              className="w-full accent-violet-500"
            />
          </div>

          <p className="text-[11px] text-slate-400">
            {pickText(
              lang,
              'Foto dikompres dan hanya disimpan di perangkat Anda.',
              'Photo is compressed and stored only on your device.',
              'يتم ضغط الصورة وحفظها على جهازك فقط.'
            )}
          </p>

          <button
            type="button"
            onClick={() => {
              if (customDraft.customId) {
                updateCustomWallpaperInGallery(customDraft.customId, {
                  posX: customDraft.posX,
                  posY: customDraft.posY,
                  scale: customDraft.scale,
                });
              }
              setPendingSelection({
                type: 'custom',
                customId: customDraft.customId,
                dataUrl: customDraft.dataUrl,
                posX: customDraft.posX,
                posY: customDraft.posY,
                scale: customDraft.scale,
                tone: customDraft.tone,
              });
            }}
            className="w-full min-h-[48px] rounded-full jivlay-apply-pill font-bold text-sm text-white transition-transform active:scale-[0.98]"
          >
            {pickText(lang, 'Terapkan', 'Apply', 'تطبيق')}
          </button>
        </div>
      ) : (
        /* Step 1: Portrait Picker Grid (Gallery + Light + Dark + Restore default) */
        <div className="space-y-5">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={processingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[46px] px-4 rounded-full jivlay-apply-pill font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span>
                {processingPhoto
                  ? pickText(lang, 'Memproses foto...', 'Processing...', 'جاري المعالجة...')
                  : pickText(lang, 'Pilih dari galeri', 'Choose from gallery', 'اختر من المعرض')}
              </span>
            </button>

            <button
              type="button"
              onClick={handleRestoreDefault}
              disabled={!hasCustomActive}
              className="w-full min-h-[42px] px-4 rounded-full border border-white/[0.18] text-xs font-semibold text-slate-200 hover:bg-white/[0.05] inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{pickText(lang, 'Kembalikan bawaan', 'Restore default', 'استعادة الافتراضي')}</span>
            </button>
          </div>

          {customGallery.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {pickText(
                  lang,
                  `Koleksi Saya (${customGallery.length})`,
                  `My Collection (${customGallery.length})`,
                  `مجموعتي (${customGallery.length})`
                )}
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                {customGallery.map((item) => (
                  <CustomPortraitThumbnail
                    key={item.id}
                    item={item}
                    active={isActiveCustomItem(item)}
                    deleteLabel={deleteLabel}
                    onSelect={() =>
                      setPendingSelection({
                        type: 'custom',
                        customId: item.id,
                        dataUrl: item.dataUrl,
                        posX: item.posX,
                        posY: item.posY,
                        scale: item.scale,
                        tone: item.tone,
                      })
                    }
                    onDelete={() => {
                      deleteCustomWallpaperFromGallery(item.id);
                      showToast(
                        pickText(
                          lang,
                          'Wallpaper dihapus dari galeri',
                          'Wallpaper deleted from gallery'
                        )
                      );
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {visibleLightWallpapers.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {pickText(
                  lang,
                  `Wallpaper Terang (${visibleLightWallpapers.length})`,
                  `Light Wallpapers (${visibleLightWallpapers.length})`,
                  `خلفيات فاتحة (${visibleLightWallpapers.length})`
                )}
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                {visibleLightWallpapers.map((def) => (
                  <PortraitThumbnail
                    key={def.id}
                    def={def}
                    active={isActiveId(def.id)}
                    deleteLabel={deleteLabel}
                    onSelect={() => setPendingSelection({ type: 'builtin', id: def.id })}
                    onDelete={() => {
                      deleteBuiltinWallpaper(def.id);
                      showToast(
                        pickText(
                          lang,
                          'Wallpaper dihapus dari galeri',
                          'Wallpaper deleted from gallery'
                        )
                      );
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {visibleDarkWallpapers.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {pickText(
                  lang,
                  `Wallpaper Gelap (${visibleDarkWallpapers.length})`,
                  `Dark Wallpapers (${visibleDarkWallpapers.length})`,
                  `خلفيات داكنة (${visibleDarkWallpapers.length})`
                )}
              </h3>
              <div className="grid grid-cols-3 gap-2.5">
                {visibleDarkWallpapers.map((def) => (
                  <PortraitThumbnail
                    key={def.id}
                    def={def}
                    active={isActiveId(def.id)}
                    deleteLabel={deleteLabel}
                    onSelect={() => setPendingSelection({ type: 'builtin', id: def.id })}
                    onDelete={() => {
                      deleteBuiltinWallpaper(def.id);
                      showToast(
                        pickText(
                          lang,
                          'Wallpaper dihapus dari galeri',
                          'Wallpaper deleted from gallery'
                        )
                      );
                    }}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </ModalSheet>
  );
};
