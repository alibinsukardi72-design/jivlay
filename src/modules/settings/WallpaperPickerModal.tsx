import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Image as ImageIcon,
  Move,
  RotateCcw,
} from 'lucide-react';
import { ModalSheet } from '../../components/shared/AppUI';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import {
  BUILTIN_WALLPAPERS,
  WallpaperDef,
  WallpaperScope,
  WallpaperSelection,
  WallpaperTone,
  applyWallpaper,
  compressGalleryPhoto,
  restoreDefaultWallpaper,
  useWallpaperConfig,
} from '../../utils/wallpaper';

const LIGHT_WALLPAPERS = BUILTIN_WALLPAPERS.filter((w) => w.tone === 'light');
const DARK_WALLPAPERS = BUILTIN_WALLPAPERS.filter((w) => w.tone === 'dark');

function wallpaperTitle(def: WallpaperDef, lang: 'id' | 'en' | 'ar'): string {
  return lang === 'en' ? def.labelEn : lang === 'ar' ? def.labelAr : def.labelId;
}

export const WallpaperPickerModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { settings, showToast, activeUserMode } = useApp();
  const lang = settings.language;
  const config = useWallpaperConfig();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingSelection, setPendingSelection] = useState<WallpaperSelection | null>(null);
  const [customDraft, setCustomDraft] = useState<{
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
      setCustomDraft({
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

      {/* Step 3: Exactly two scope choices */}
      {pendingSelection ? (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-lg border border-white/[0.14] h-40 w-full relative">
            {pendingSelection.type === 'builtin' ? (
              (() => {
                const def = BUILTIN_WALLPAPERS.find((w) => w.id === pendingSelection.id);
                return def ? (
                  <div
                    className="w-full h-full"
                    style={{
                      backgroundColor: def.baseColor,
                      backgroundImage: def.cssImage,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      backgroundRepeat: 'no-repeat',
                    }}
                  />
                ) : null;
              })()
            ) : pendingSelection.type === 'custom' ? (
              <img
                src={pendingSelection.dataUrl}
                alt=""
                className="w-full h-full object-cover"
                style={{
                  objectPosition: `${pendingSelection.posX}% ${pendingSelection.posY}%`,
                  transform: `scale(${pendingSelection.scale})`,
                  transformOrigin: `${pendingSelection.posX}% ${pendingSelection.posY}%`,
                }}
              />
            ) : null}
          </div>

          <div className="divide-y divide-white/[0.12] -mx-4 border-y border-white/[0.12]">
            <button
              type="button"
              onClick={() => handleConfirmScope('all')}
              className="w-full min-h-[54px] px-4 py-3 text-left text-sm font-semibold text-white hover:bg-white/[0.04] transition-colors"
            >
              {pickText(lang, 'Terapkan ke semua halaman', 'Apply to all pages', 'تطبيق على جميع الصفحات')}
            </button>
            <button
              type="button"
              onClick={() => handleConfirmScope('dashboard')}
              className="w-full min-h-[54px] px-4 py-3 text-left text-sm font-semibold text-white hover:bg-white/[0.04] transition-colors"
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
      ) : customDraft ? (
        /* Step 2: Gallery photo reposition & zoom */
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
            className="relative w-full h-72 rounded-lg overflow-hidden border border-white/[0.16] touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <img
              src={customDraft.dataUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-cover pointer-events-none"
              style={{
                objectPosition: `${customDraft.posX}% ${customDraft.posY}%`,
                transform: `scale(${customDraft.scale})`,
                transformOrigin: `${customDraft.posX}% ${customDraft.posY}%`,
              }}
            />
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-black/65 text-[11px] text-white inline-flex items-center gap-1 pointer-events-none jivlay-keep-light-text">
              <Move className="w-3 h-3" />
              <span>{pickText(lang, 'Geser untuk mengatur posisi', 'Drag to reposition', 'اسحب لضبط الموضع')}</span>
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
            onClick={() =>
              setPendingSelection({
                type: 'custom',
                dataUrl: customDraft.dataUrl,
                posX: customDraft.posX,
                posY: customDraft.posY,
                scale: customDraft.scale,
                tone: customDraft.tone,
              })
            }
            className="w-full min-h-[46px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white transition-colors"
          >
            {pickText(lang, 'Terapkan', 'Apply', 'تطبيق')}
          </button>
        </div>
      ) : (
        /* Step 1: Picker Grid (Gallery + 7 Light + 7 Dark + Restore default) */
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={processingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 min-h-[44px] px-3 rounded-md bg-violet-700 hover:bg-violet-600 text-xs sm:text-sm font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60"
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
              className="min-h-[44px] px-3 rounded-md border border-white/[0.18] text-xs font-semibold text-slate-200 hover:bg-white/[0.05] inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{pickText(lang, 'Kembalikan bawaan', 'Restore default', 'استعادة الافتراضي')}</span>
            </button>
          </div>

          <section className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {pickText(lang, 'Wallpaper Terang (7)', 'Light Wallpapers (7)', 'خلفيات فاتحة (7)')}
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {LIGHT_WALLPAPERS.map((def) => {
                const active = isActiveId(def.id);
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => setPendingSelection({ type: 'builtin', id: def.id })}
                    className={`group flex flex-col gap-1 text-left focus:outline-none`}
                  >
                    <div
                      className={`relative w-full aspect-[3/4] rounded-md overflow-hidden border transition-colors ${
                        active
                          ? 'border-violet-400 ring-2 ring-violet-400/50'
                          : 'border-white/[0.16] group-hover:border-violet-400/70'
                      }`}
                      style={{
                        backgroundColor: def.baseColor,
                        backgroundImage: def.cssImage,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundRepeat: 'no-repeat',
                      }}
                    >
                      {active && (
                        <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center jivlay-keep-light-text">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] leading-tight text-slate-300 line-clamp-2">
                      {wallpaperTitle(def, lang)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {pickText(lang, 'Wallpaper Gelap (7)', 'Dark Wallpapers (7)', 'خلفيات داكنة (7)')}
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {DARK_WALLPAPERS.map((def) => {
                const active = isActiveId(def.id);
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => setPendingSelection({ type: 'builtin', id: def.id })}
                    className="group flex flex-col gap-1 text-left focus:outline-none"
                  >
                    <div
                      className={`relative w-full aspect-[3/4] rounded-md overflow-hidden border transition-colors ${
                        active
                          ? 'border-violet-400 ring-2 ring-violet-400/50'
                          : 'border-white/[0.16] group-hover:border-violet-400/70'
                      }`}
                      style={{
                        backgroundColor: def.baseColor,
                        backgroundImage: def.cssImage,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundRepeat: 'no-repeat',
                      }}
                    >
                      {active && (
                        <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center jivlay-keep-light-text">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <span className="text-[10.5px] leading-tight text-slate-300 line-clamp-2">
                      {wallpaperTitle(def, lang)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </ModalSheet>
  );
};
