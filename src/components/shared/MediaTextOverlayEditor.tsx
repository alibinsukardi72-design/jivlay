import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Pause, Play, Trash2, Type } from 'lucide-react';
import {
  KabarkuTextBg,
  KabarkuTextColor,
  KabarkuTextOverlay,
} from '../../types/jivlay';

export const OVERLAY_COLORS: ReadonlyArray<{
  id: KabarkuTextColor;
  label: string;
  hex: string;
  shadow: string;
}> = [
  {
    id: 'white',
    label: 'Putih',
    hex: '#FFFFFF',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
  {
    id: 'black',
    label: 'Hitam',
    hex: '#000000',
    shadow: '0 1px 6px rgba(255,255,255,0.92), 0 0 2px rgba(255,255,255,0.98)',
  },
  {
    id: 'yellow',
    label: 'Kuning',
    hex: '#FACC15',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
  {
    id: 'red',
    label: 'Merah',
    hex: '#EF4444',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
  {
    id: 'green',
    label: 'Hijau',
    hex: '#22C55E',
    shadow: '0 2px 8px rgba(0,0,0,0.95), 0 1px 3px rgba(0,0,0,0.98)',
  },
];

export const OVERLAY_BGS: ReadonlyArray<{
  id: KabarkuTextBg;
  label: string;
  bgHex: string;
  autoTextColor: KabarkuTextColor;
}> = [
  { id: 'none', label: 'Tanpa Latar', bgHex: 'transparent', autoTextColor: 'white' },
  { id: 'black', label: 'Pil Hitam', bgHex: '#000000', autoTextColor: 'white' },
  { id: 'white', label: 'Pil Putih', bgHex: '#FFFFFF', autoTextColor: 'black' },
  { id: 'blue', label: 'Pil Biru', bgHex: '#2563EB', autoTextColor: 'white' },
  { id: 'red', label: 'Pil Merah', bgHex: '#EF4444', autoTextColor: 'white' },
  { id: 'green', label: 'Pil Hijau', bgHex: '#22C55E', autoTextColor: 'white' },
  { id: 'purple', label: 'Pil Ungu', bgHex: '#7C3AED', autoTextColor: 'white' },
  { id: 'pink', label: 'Pil Pink', bgHex: '#EC4899', autoTextColor: 'white' },
  { id: 'yellow', label: 'Pil Kuning', bgHex: '#FACC15', autoTextColor: 'black' },
];

export function getOverlayColorMeta(color: KabarkuTextColor) {
  return OVERLAY_COLORS.find((c) => c.id === color) ?? OVERLAY_COLORS[0];
}

export function getOverlayBgMeta(bg?: KabarkuTextBg) {
  return OVERLAY_BGS.find((b) => b.id === bg) ?? OVERLAY_BGS[0];
}

export function getOverlayPillSpanStyle(
  color: KabarkuTextColor,
  bg?: KabarkuTextBg
): React.CSSProperties {
  const colorMeta = getOverlayColorMeta(color);
  const bgMeta = getOverlayBgMeta(bg);
  if (bgMeta.id === 'none') {
    return {
      color: colorMeta.hex,
      textShadow: colorMeta.shadow,
    };
  }
  return {
    display: 'inline',
    color: colorMeta.hex,
    backgroundColor: bgMeta.bgHex,
    textShadow: 'none',
    padding: '4px 12px',
    borderRadius: '10px',
    boxDecorationBreak: 'clone',
    WebkitBoxDecorationBreak: 'clone',
  };
}

function clampPct(val: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(max, val)) * 10) / 10;
}

function clampScale(val: number): number {
  return Math.round(Math.max(0.5, Math.min(3, val)) * 100) / 100;
}

/**
 * Center vertical & horizontal snap guides:
 * - Always visible softly while dragging a text overlay.
 * - Lights up with bright white + luminous glow when snapped to center.
 * - Immediately hides when the finger is lifted.
 */
export const TextOverlaySnapGuides: React.FC<{
  active: boolean;
  snapV: boolean;
  snapH: boolean;
}> = ({ active, snapV, snapH }) => {
  if (!active) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[18]">
      {/* Vertical center guide line */}
      <div
        className={
          snapV
            ? 'absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2.5px] bg-white transition-opacity duration-75'
            : 'absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0 border-l-[1.5px] border-dashed border-white/50 transition-opacity duration-75'
        }
        style={
          snapV
            ? {
                boxShadow:
                  '0 0 8px #FFFFFF, 0 0 18px rgba(167,139,250,0.95), 0 0 28px rgba(139,92,246,0.75)',
              }
            : { filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.75))' }
        }
      />

      {/* Horizontal center guide line */}
      <div
        className={
          snapH
            ? 'absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[2.5px] bg-white transition-opacity duration-75'
            : 'absolute left-0 right-0 top-1/2 -translate-y-1/2 h-0 border-t-[1.5px] border-dashed border-white/50 transition-opacity duration-75'
        }
        style={
          snapH
            ? {
                boxShadow:
                  '0 0 8px #FFFFFF, 0 0 18px rgba(167,139,250,0.95), 0 0 28px rgba(139,92,246,0.75)',
              }
            : { filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.75))' }
        }
      />

      {/* Dead-center crosshair glow dot when both axes snap */}
      {snapV && snapH && (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white"
          style={{
            boxShadow:
              '0 0 10px #FFFFFF, 0 0 22px rgba(167,139,250,1), 0 0 34px rgba(139,92,246,0.9)',
          }}
        />
      )}
    </div>
  );
};

interface UseTextOverlayStageGesturesArgs {
  stageRef: React.RefObject<HTMLDivElement | null>;
  overlays: KabarkuTextOverlay[];
  onChange: (next: KabarkuTextOverlay[]) => void;
  onTapOverlay: (overlay: KabarkuTextOverlay) => void;
  disabled?: boolean;
}

const SNAP_IN_THRESHOLD = 3.8;
const SNAP_OUT_THRESHOLD = 5.4;
const DRAG_ACTIVATION_PX = 4;

/**
 * Global gesture engine for draggable + pinch-zoomable text overlays with
 * grab-offset accuracy, center snap hysteresis, and window-level listeners
 * (prevents dropped drags and scroll hijacking on Android/iOS WebViews).
 */
export function useTextOverlayStageGestures({
  stageRef,
  overlays,
  onChange,
  onTapOverlay,
  disabled = false,
}: UseTextOverlayStageGesturesArgs) {
  const [isDragging, setIsDragging] = useState(false);
  const [snapV, setSnapV] = useState(false);
  const [snapH, setSnapH] = useState(false);

  const overlaysRef = useRef<KabarkuTextOverlay[]>(overlays);
  overlaysRef.current = overlays;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onTapOverlayRef = useRef(onTapOverlay);
  onTapOverlayRef.current = onTapOverlay;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragRef = useRef<{
    id: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startXPct: number;
    startYPct: number;
    moved: boolean;
  } | null>(null);
  const pinchRef = useRef<{
    id: string;
    startDist: number;
    startScale: number;
  } | null>(null);
  const snapStateRef = useRef<{ v: boolean; h: boolean }>({ v: false, h: false });
  const isDraggingRef = useRef(false);
  const lastTouchedIdRef = useRef<string | null>(null);
  const didPinchRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const windowBoundRef = useRef(false);

  const clearVisualGuides = useCallback(() => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setIsDragging(false);
    }
    if (snapStateRef.current.v) {
      snapStateRef.current.v = false;
      setSnapV(false);
    }
    if (snapStateRef.current.h) {
      snapStateRef.current.h = false;
      setSnapH(false);
    }
  }, []);

  const beginPinch = useCallback(
    (overlayId: string) => {
      const pts = Array.from(activePointersRef.current.values());
      if (pts.length < 2) return;
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const ov = overlaysRef.current.find((item) => item.id === overlayId);
      const startScale =
        ov && typeof ov.scale === 'number' && Number.isFinite(ov.scale) ? ov.scale : 1;
      pinchRef.current = { id: overlayId, startDist: dist, startScale };
      didPinchRef.current = true;
      if (dragRef.current) {
        dragRef.current.moved = true;
      }
      clearVisualGuides();
    },
    [clearVisualGuides]
  );

  const handleMoveGlobal = useCallback((e: PointerEvent) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pinch = pinchRef.current;
    if (activePointersRef.current.size >= 2 && pinch) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(12, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const nextScale = clampScale(pinch.startScale * (dist / pinch.startDist));
      const next = overlaysRef.current.map((item) =>
        item.id === pinch.id ? { ...item, scale: nextScale } : item
      );
      overlaysRef.current = next;
      onChangeRef.current(next);
      return;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;
    if (!drag.moved) {
      if (Math.hypot(dxPx, dyPx) <= DRAG_ACTIVATION_PX) return;
      drag.moved = true;
      if (!isDraggingRef.current) {
        isDraggingRef.current = true;
        setIsDragging(true);
      }
    }

    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Grab-offset relative movement: text stays locked under the exact finger spot
    const rawX = drag.startXPct + (dxPx / rect.width) * 100;
    const rawY = drag.startYPct + (dyPx / rect.height) * 100;

    const nextSnapV = snapStateRef.current.v
      ? Math.abs(rawX - 50) <= SNAP_OUT_THRESHOLD
      : Math.abs(rawX - 50) <= SNAP_IN_THRESHOLD;
    const nextSnapH = snapStateRef.current.h
      ? Math.abs(rawY - 50) <= SNAP_OUT_THRESHOLD
      : Math.abs(rawY - 50) <= SNAP_IN_THRESHOLD;

    if (snapStateRef.current.v !== nextSnapV) {
      snapStateRef.current.v = nextSnapV;
      setSnapV(nextSnapV);
    }
    if (snapStateRef.current.h !== nextSnapH) {
      snapStateRef.current.h = nextSnapH;
      setSnapH(nextSnapH);
    }

    const xPct = nextSnapV ? 50 : clampPct(rawX, 4, 96);
    const yPct = nextSnapH ? 50 : clampPct(rawY, 5, 95);

    const next = overlaysRef.current.map((item) =>
      item.id === drag.id ? { ...item, xPct, yPct } : item
    );
    overlaysRef.current = next;
    onChangeRef.current(next);
  }, [stageRef]);

  const handleTouchMoveGuard = useCallback((e: TouchEvent) => {
    if (activePointersRef.current.size > 0 && e.cancelable) {
      e.preventDefault();
    }
  }, []);

  const unbindWindowListenersRef = useRef<() => void>(() => {});

  const handleUpGlobal = useCallback(
    (e: PointerEvent) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.delete(e.pointerId);

      if (activePointersRef.current.size < 2) {
        pinchRef.current = null;
      }

      if (activePointersRef.current.size === 0) {
        unbindWindowListenersRef.current();
        clearVisualGuides();
        const drag = dragRef.current;
        const wasPinch = didPinchRef.current;
        dragRef.current = null;
        didPinchRef.current = false;

        if (drag && (drag.moved || wasPinch)) {
          suppressClickUntilRef.current = Date.now() + 280;
        }

        if (drag && !drag.moved && !wasPinch && !disabledRef.current) {
          const target = overlaysRef.current.find((item) => item.id === drag.id);
          if (target) {
            onTapOverlayRef.current(target);
          }
        }
      }
    },
    [clearVisualGuides]
  );

  const unbindWindowListeners = useCallback(() => {
    if (!windowBoundRef.current) return;
    windowBoundRef.current = false;
    window.removeEventListener('pointermove', handleMoveGlobal);
    window.removeEventListener('pointerup', handleUpGlobal);
    window.removeEventListener('pointercancel', handleUpGlobal);
    window.removeEventListener('touchmove', handleTouchMoveGuard);
  }, [handleMoveGlobal, handleTouchMoveGuard, handleUpGlobal]);

  unbindWindowListenersRef.current = unbindWindowListeners;

  const bindWindowListeners = useCallback(() => {
    if (windowBoundRef.current) return;
    windowBoundRef.current = true;
    window.addEventListener('pointermove', handleMoveGlobal);
    window.addEventListener('pointerup', handleUpGlobal);
    window.addEventListener('pointercancel', handleUpGlobal);
    window.addEventListener('touchmove', handleTouchMoveGuard, { passive: false });
  }, [handleMoveGlobal, handleTouchMoveGuard, handleUpGlobal]);

  const resetGestures = useCallback(() => {
    unbindWindowListeners();
    activePointersRef.current.clear();
    dragRef.current = null;
    pinchRef.current = null;
    lastTouchedIdRef.current = null;
    didPinchRef.current = false;
    clearVisualGuides();
  }, [clearVisualGuides, unbindWindowListeners]);

  useEffect(() => {
    return () => {
      unbindWindowListeners();
    };
  }, [unbindWindowListeners]);

  useEffect(() => {
    if (disabled) {
      resetGestures();
    }
  }, [disabled, resetGestures]);

  const handleOverlayPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, ov: KabarkuTextOverlay) => {
      if (disabledRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();

      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      lastTouchedIdRef.current = ov.id;
      bindWindowListeners();

      if (activePointersRef.current.size === 1) {
        didPinchRef.current = false;
        dragRef.current = {
          id: ov.id,
          pointerId: e.pointerId,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startXPct: Number.isFinite(ov.xPct) ? ov.xPct : 50,
          startYPct: Number.isFinite(ov.yPct) ? ov.yPct : 50,
          moved: false,
        };
      } else if (activePointersRef.current.size >= 2) {
        beginPinch(dragRef.current?.id || ov.id);
      }
    },
    [beginPinch, bindWindowListeners]
  );

  const handleStagePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabledRef.current) return;
      if (activePointersRef.current.size === 1 && lastTouchedIdRef.current) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        bindWindowListeners();
        beginPinch(dragRef.current?.id || lastTouchedIdRef.current);
      }
    },
    [beginPinch, bindWindowListeners]
  );

  const shouldSuppressStageClick = useCallback(() => {
    return Date.now() < suppressClickUntilRef.current;
  }, []);

  return {
    isDragging,
    snapV,
    snapH,
    handleOverlayPointerDown,
    handleStagePointerDown,
    shouldSuppressStageClick,
    resetGestures,
  };
}

/**
 * Non-interactive overlay layer for displaying saved text overlays identically
 * in Kabar viewer and Video feed player.
 */
export const TextOverlayStaticLayer: React.FC<{
  overlays?: KabarkuTextOverlay[];
  zIndexClass?: string;
}> = ({ overlays, zIndexClass = 'z-[15]' }) => {
  if (!overlays || overlays.length === 0) return null;
  return (
    <div className={`pointer-events-none absolute inset-0 ${zIndexClass}`}>
      {overlays.map((ov) => {
        const hasPill = getOverlayBgMeta(ov.bg).id !== 'none';
        const scale =
          typeof ov.scale === 'number' && Number.isFinite(ov.scale) ? ov.scale : 1;
        return (
          <div
            key={ov.id}
            style={{
              left: `${ov.xPct}%`,
              top: `${ov.yPct}%`,
              transform: `translate(-50%, -50%) scale(${scale})`,
              transformOrigin: 'center center',
            }}
            className={`absolute max-w-[84%] px-1 py-1 text-[24px] sm:text-[28px] font-extrabold text-center whitespace-pre-wrap break-words ${
              hasPill ? 'leading-[1.48]' : 'leading-tight'
            }`}
          >
            <span style={getOverlayPillSpanStyle(ov.color, ov.bg)}>{ov.text}</span>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Interactive draggable + pinch-zoomable text overlays + center snap guides
 * rendered inside a preview stage.
 */
export const TextOverlayInteractiveLayer: React.FC<{
  overlays: KabarkuTextOverlay[];
  isDragging: boolean;
  snapV: boolean;
  snapH: boolean;
  hidden?: boolean;
  onOverlayPointerDown: (e: React.PointerEvent<HTMLDivElement>, ov: KabarkuTextOverlay) => void;
}> = ({ overlays, isDragging, snapV, snapH, hidden = false, onOverlayPointerDown }) => {
  return (
    <>
      {!hidden && <TextOverlaySnapGuides active={isDragging} snapV={snapV} snapH={snapH} />}
      {overlays.map((ov) => {
        const hasPill = getOverlayBgMeta(ov.bg).id !== 'none';
        const scale =
          typeof ov.scale === 'number' && Number.isFinite(ov.scale) ? ov.scale : 1;
        return (
          <div
            key={ov.id}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => onOverlayPointerDown(e, ov)}
            style={{
              left: `${ov.xPct}%`,
              top: `${ov.yPct}%`,
              transform: `translate(-50%, -50%) scale(${scale})`,
              transformOrigin: 'center center',
              touchAction: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
            className={`absolute z-20 max-w-[84%] px-1 py-1 text-[24px] sm:text-[28px] font-extrabold text-center whitespace-pre-wrap break-words cursor-grab active:cursor-grabbing ${
              hasPill ? 'leading-[1.48]' : 'leading-tight'
            }`}
          >
            <span
              style={{
                ...getOverlayPillSpanStyle(ov.color, ov.bg),
                userSelect: 'none',
                WebkitUserSelect: 'none',
              }}
            >
              {ov.text}
            </span>
          </div>
        );
      })}
    </>
  );
};

interface TextOverlayInputModalProps {
  open: boolean;
  editingId: string | null;
  draftText: string;
  draftColor: KabarkuTextColor;
  draftBg: KabarkuTextBg;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  onChangeText: (text: string) => void;
  onChangeColor: (color: KabarkuTextColor) => void;
  onCycleBg: () => void;
  onCancel: () => void;
  onDelete: () => void;
  onDone: () => void;
}

/**
 * Shared WhatsApp-style text typing overlay:
 * Keeps existing 9 pill backgrounds, auto-contrast, 5 manual color swatches, and "Selesai" button intact.
 */
export const TextOverlayInputModal: React.FC<TextOverlayInputModalProps> = ({
  open,
  editingId,
  draftText,
  draftColor,
  draftBg,
  inputRef,
  onChangeText,
  onChangeColor,
  onCycleBg,
  onCancel,
  onDelete,
  onDone,
}) => {
  if (!open) return null;

  const activeBgMeta = getOverlayBgMeta(draftBg);
  const activeColorMeta = getOverlayColorMeta(draftColor);
  const hasPill = activeBgMeta.id !== 'none';
  const caretHex =
    hasPill && (activeBgMeta.id === 'white' || activeBgMeta.id === 'yellow')
      ? '#000000'
      : '#FFFFFF';
  const mirrorText = draftText.endsWith('\n') ? `${draftText} ` : draftText;

  return (
    <div
      className="absolute inset-0 z-40 bg-black/75 flex flex-col justify-between p-4"
      style={{
        paddingTop: 'calc(var(--safe-top, 0px) + 14px)',
        paddingBottom: 'calc(var(--safe-bottom, 0px) + 20px)',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        {editingId ? (
          <button
            type="button"
            onClick={onDelete}
            className="h-10 px-3.5 rounded-full bg-red-600/85 border border-red-200/60 text-white text-[14px] font-bold flex items-center gap-1.5 shrink-0"
          >
            <Trash2 className="w-4 h-4 text-white" />
            <span>Hapus</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onCancel}
            className="h-10 px-4 rounded-full bg-white/15 border border-white/40 text-white text-[14px] font-bold shrink-0"
          >
            Batal
          </button>
        )}

        {/* Pill / Bar Background Toggle Button */}
        <button
          type="button"
          onClick={onCycleBg}
          aria-label={`Latar teks: ${activeBgMeta.label}. Ketuk untuk mengganti latar`}
          className="h-10 px-3 rounded-full bg-white/15 border border-white/45 text-white text-[13px] font-bold flex items-center gap-1.5 active:scale-95 transition-transform min-w-0"
        >
          <span
            aria-hidden="true"
            style={{
              backgroundColor: hasPill ? activeBgMeta.bgHex : 'transparent',
              color: hasPill ? getOverlayColorMeta(activeBgMeta.autoTextColor).hex : '#FFFFFF',
              border: hasPill
                ? '1.5px solid rgba(255,255,255,0.8)'
                : '1.5px dashed rgba(255,255,255,0.85)',
            }}
            className="w-6 h-6 rounded-md flex items-center justify-center text-[13px] font-black leading-none shrink-0"
          >
            A
          </span>
          <span className="truncate whitespace-nowrap">{activeBgMeta.label}</span>
        </button>

        <button
          type="button"
          onClick={onDone}
          className="h-10 px-4 rounded-full bg-violet-600 border border-violet-300/70 text-white text-[14px] font-bold shrink-0"
        >
          Selesai
        </button>
      </div>

      {/* Live WhatsApp-style tightly hugging pill preview synced with transparent textarea */}
      <div className="flex-1 flex items-center justify-center px-3">
        <div className="relative w-full max-w-md min-h-[60px]">
          <div
            aria-hidden="true"
            className={`w-full text-center text-[26px] sm:text-[28px] font-extrabold whitespace-pre-wrap break-words py-1 pointer-events-none ${
              hasPill ? 'px-3 leading-[1.48]' : 'px-3 leading-tight'
            }`}
          >
            {draftText.length > 0 ? (
              <span
                style={{
                  ...getOverlayPillSpanStyle(draftColor, draftBg),
                  ...(hasPill ? { padding: '4px 10px' } : {}),
                }}
              >
                {mirrorText}
              </span>
            ) : (
              <span className="opacity-0">.</span>
            )}
          </div>
          <textarea
            ref={inputRef}
            rows={2}
            value={draftText}
            onChange={(e) => onChangeText(e.target.value)}
            maxLength={140}
            placeholder="Ketik teks..."
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onDone();
              }
            }}
            style={{
              color: draftText.length > 0 ? 'transparent' : activeColorMeta.hex,
              textShadow: draftText.length > 0 ? 'none' : activeColorMeta.shadow,
              caretColor: caretHex,
              backgroundColor: 'transparent',
              paddingLeft: hasPill ? '22px' : '12px',
              paddingRight: hasPill ? '22px' : '12px',
            }}
            className={`jivlay-raw-textarea absolute inset-0 w-full h-full text-center text-[26px] sm:text-[28px] font-extrabold whitespace-pre-wrap break-words py-1 bg-transparent border-0 outline-none focus:ring-0 resize-none overflow-hidden placeholder:text-white/60 ${
              hasPill ? 'leading-[1.48]' : 'leading-tight'
            }`}
          />
        </div>
      </div>

      {/* 5 Manual Color Swatches: Putih, Hitam, Kuning, Merah, Hijau */}
      <div className="space-y-2.5">
        <p className="text-center text-white text-[13px] font-semibold">
          Pilih warna teks
        </p>
        <div className="flex items-center justify-center gap-3.5">
          {OVERLAY_COLORS.map((swatch) => {
            const selected = draftColor === swatch.id;
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => onChangeColor(swatch.id)}
                aria-label={`Warna ${swatch.label}`}
                style={{ backgroundColor: swatch.hex }}
                className={`jivlay-text-swatch w-10 h-10 rounded-full border-2 transition-transform active:scale-95 ${
                  selected
                    ? 'border-violet-400 ring-2 ring-white scale-110'
                    : 'border-white/70'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface MediaTextOverlayModalProps {
  open: boolean;
  mediaType: 'photo' | 'video';
  mediaUrl: string;
  initialOverlays?: KabarkuTextOverlay[];
  onClose: () => void;
  onSave: (overlays: KabarkuTextOverlay[]) => void;
}

/**
 * Fullscreen reusable text overlay editor modal for BOTH photos and videos
 * across Beranda, Grup, and Video upload screens.
 */
export const MediaTextOverlayModal: React.FC<MediaTextOverlayModalProps> = ({
  open,
  mediaType,
  mediaUrl,
  initialOverlays,
  onClose,
  onSave,
}) => {
  const [overlays, setOverlays] = useState<KabarkuTextOverlay[]>([]);
  const [textEditorOpen, setTextEditorOpen] = useState(false);
  const [editingOverlayId, setEditingOverlayId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftColor, setDraftColor] = useState<KabarkuTextColor>('white');
  const [draftBg, setDraftBg] = useState<KabarkuTextBg>('none');
  const [videoPlaying, setVideoPlaying] = useState(true);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (open) {
      setOverlays(initialOverlays ? initialOverlays.map((ov) => ({ ...ov })) : []);
      setTextEditorOpen(false);
      setEditingOverlayId(null);
      setDraftText('');
      setDraftColor('white');
      setDraftBg('none');
      setVideoPlaying(true);
    }
  }, [open, initialOverlays, mediaUrl]);

  const handleOpenEdit = useCallback((ov: KabarkuTextOverlay) => {
    setEditingOverlayId(ov.id);
    setDraftText(ov.text);
    setDraftColor(ov.color);
    setDraftBg(ov.bg ?? 'none');
    setTextEditorOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  const handleOpenNew = useCallback(() => {
    setEditingOverlayId(null);
    setDraftText('');
    setDraftColor('white');
    setDraftBg('none');
    setTextEditorOpen(true);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  const handleCycleBg = useCallback(() => {
    const idx = OVERLAY_BGS.findIndex((b) => b.id === draftBg);
    const next = OVERLAY_BGS[(idx + 1) % OVERLAY_BGS.length];
    setDraftBg(next.id);
    if (next.id !== 'none') {
      setDraftColor(next.autoTextColor);
    }
    inputRef.current?.focus();
  }, [draftBg]);

  const handleDoneTyping = useCallback(() => {
    const clean = draftText.trim().slice(0, 140);
    if (!clean) {
      if (editingOverlayId) {
        setOverlays((prev) => prev.filter((item) => item.id !== editingOverlayId));
      }
      setTextEditorOpen(false);
      setEditingOverlayId(null);
      setDraftText('');
      return;
    }
    if (editingOverlayId) {
      // Preserve last dragged xPct, yPct, and scale — never reset to center
      setOverlays((prev) =>
        prev.map((item) =>
          item.id === editingOverlayId
            ? { ...item, text: clean, color: draftColor, bg: draftBg }
            : item
        )
      );
    } else {
      setOverlays((prev) => {
        const nextId = `ov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
        const offsetY = Math.min(72, 42 + (prev.length % 4) * 7);
        return [
          ...prev.slice(0, 7),
          {
            id: nextId,
            text: clean,
            color: draftColor,
            bg: draftBg,
            scale: 1,
            xPct: 50,
            yPct: offsetY,
          },
        ];
      });
    }
    setTextEditorOpen(false);
    setEditingOverlayId(null);
    setDraftText('');
  }, [draftBg, draftColor, draftText, editingOverlayId]);

  const handleDeleteOverlay = useCallback(() => {
    if (editingOverlayId) {
      setOverlays((prev) => prev.filter((item) => item.id !== editingOverlayId));
    }
    setTextEditorOpen(false);
    setEditingOverlayId(null);
    setDraftText('');
  }, [editingOverlayId]);

  const gestures = useTextOverlayStageGestures({
    stageRef,
    overlays,
    onChange: setOverlays,
    onTapOverlay: handleOpenEdit,
    disabled: !open || textEditorOpen,
  });

  const handleToggleVideo = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.muted = true;
      void el
        .play()
        .then(() => setVideoPlaying(true))
        .catch(() => setVideoPlaying(false));
    } else {
      el.pause();
      setVideoPlaying(false);
    }
  }, []);

  if (!open || !mediaUrl) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[140] w-full h-full bg-black overflow-hidden jivlay-keep-light-text flex flex-col select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Editor Teks Media"
    >
      <div
        ref={stageRef}
        className="relative flex-1 w-full h-full overflow-hidden bg-black flex items-center justify-center touch-none"
        style={{ touchAction: 'none' }}
        onPointerDown={gestures.handleStagePointerDown}
        onClick={() => {
          if (gestures.shouldSuppressStageClick()) return;
          if (mediaType === 'video' && !textEditorOpen) {
            handleToggleVideo();
          }
        }}
      >
        {mediaType === 'photo' ? (
          <img
            src={mediaUrl}
            alt="Pratinjau foto"
            className="w-full h-full object-contain pointer-events-none"
            draggable={false}
          />
        ) : (
          <>
            <video
              ref={videoRef}
              src={mediaUrl}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              className="w-full h-full object-contain pointer-events-none"
              onPlay={() => setVideoPlaying(true)}
              onPause={() => setVideoPlaying(false)}
            />
            {!textEditorOpen && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleVideo();
                }}
                aria-label={videoPlaying ? 'Jeda video' : 'Putar video'}
                className={`absolute z-10 w-16 h-16 rounded-full flex items-center justify-center bg-black/55 border border-white/60 text-white transition-opacity active:scale-95 ${
                  videoPlaying ? 'opacity-40 hover:opacity-90' : 'opacity-100'
                }`}
              >
                {videoPlaying ? (
                  <Pause className="w-7 h-7 text-white fill-white" />
                ) : (
                  <Play className="w-7 h-7 text-white fill-white ml-1" />
                )}
              </button>
            )}
          </>
        )}

        <TextOverlayInteractiveLayer
          overlays={overlays}
          isDragging={gestures.isDragging}
          snapV={gestures.snapV}
          snapH={gestures.snapH}
          hidden={textEditorOpen}
          onOverlayPointerDown={gestures.handleOverlayPointerDown}
        />

        {/* Top bar: Back, Add Text, Save */}
        {!textEditorOpen && (
          <div
            className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-2 px-3.5 pb-6 bg-gradient-to-b from-black/75 via-black/35 to-transparent pointer-events-none"
            style={{ paddingTop: 'calc(var(--safe-top, 0px) + 10px)' }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Kembali"
              className="pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center bg-black/50 border border-white/60 text-white active:scale-95 transition-transform shrink-0"
            >
              <ArrowLeft className="w-6 h-6 text-white" strokeWidth={2.5} />
            </button>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenNew();
                }}
                aria-label="Tambah teks"
                className="h-11 px-3.5 rounded-full flex items-center gap-1.5 bg-black/55 border border-white/75 text-white text-[14px] font-bold active:scale-95 transition-transform"
              >
                <Type className="w-5 h-5 text-white" strokeWidth={2.5} />
                <span>Teks</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSave(overlays);
                }}
                className="h-11 px-4 rounded-full bg-violet-600 border border-violet-300/75 text-white text-[14px] font-bold active:scale-95 transition-transform"
              >
                Selesai
              </button>
            </div>
          </div>
        )}

        {/* Hint pill when overlays exist */}
        {overlays.length > 0 && !textEditorOpen && (
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-black/55 border border-white/25 text-white text-[12px] font-medium whitespace-nowrap"
            style={{ bottom: 'calc(var(--safe-bottom, 0px) + 24px)' }}
          >
            Geser 1 jari • Cubit 2 jari ubah ukuran • Ketuk edit
          </div>
        )}

        <TextOverlayInputModal
          open={textEditorOpen}
          editingId={editingOverlayId}
          draftText={draftText}
          draftColor={draftColor}
          draftBg={draftBg}
          inputRef={inputRef}
          onChangeText={setDraftText}
          onChangeColor={setDraftColor}
          onCycleBg={handleCycleBg}
          onCancel={() => {
            setTextEditorOpen(false);
            setEditingOverlayId(null);
            setDraftText('');
          }}
          onDelete={handleDeleteOverlay}
          onDone={handleDoneTyping}
        />
      </div>
    </div>,
    document.body
  );
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length > 0 ? lines : [text];
}

/**
 * Composites text overlays directly onto a photo and returns a compressed JPEG data URL.
 * Used when publishing Beranda & Grup photos so exact positions, pills, colors, and sizes
 * are permanently visible everywhere without requiring extra backend fields.
 */
export async function bakeTextOverlaysOntoImage(
  imageUrl: string,
  overlays: KabarkuTextOverlay[],
  maxDim = 900,
  quality = 0.72
): Promise<string> {
  if (!overlays || overlays.length === 0) return imageUrl;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Gagal memuat foto untuk menyimpan teks.'));
    el.src = imageUrl;
  });

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (srcW <= 0 || srcH <= 0) return imageUrl;

  const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * ratio));
  const height = Math.max(1, Math.round(srcH * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageUrl;

  ctx.drawImage(img, 0, 0, width, height);

  const baseFontSize = Math.max(18, Math.round(width * 0.068));

  for (const ov of overlays) {
    const text = (ov.text || '').trim();
    if (!text) continue;

    const colorMeta = getOverlayColorMeta(ov.color);
    const bgMeta = getOverlayBgMeta(ov.bg);
    const hasPill = bgMeta.id !== 'none';
    const scale =
      typeof ov.scale === 'number' && Number.isFinite(ov.scale) ? ov.scale : 1;
    const x = (Math.max(4, Math.min(96, ov.xPct)) / 100) * width;
    const y = (Math.max(5, Math.min(95, ov.yPct)) / 100) * height;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.font = `800 ${baseFontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxLineW = Math.max(100, (width * 0.82) / Math.max(0.5, scale));
    const lines = wrapCanvasTextLines(ctx, text, maxLineW);
    const lineHeight = hasPill ? baseFontSize * 1.48 : baseFontSize * 1.22;
    const totalHeight = lines.length * lineHeight;
    const startY = -totalHeight / 2 + lineHeight / 2;

    if (hasPill) {
      const padX = Math.round(baseFontSize * 0.44);
      const pillH = Math.round(baseFontSize * 1.28);
      const radius = Math.round(baseFontSize * 0.36);

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.fillStyle = bgMeta.bgHex;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const tw = ctx.measureText(line).width;
        const pillW = tw + padX * 2;
        const ly = startY + i * lineHeight;
        drawRoundedRectPath(ctx, -pillW / 2, ly - pillH / 2, pillW, pillH, radius);
        ctx.fill();
      }
      ctx.fillStyle = colorMeta.hex;
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], 0, startY + i * lineHeight);
      }
    } else {
      ctx.fillStyle = colorMeta.hex;
      ctx.shadowColor = colorMeta.id === 'black' ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.95)';
      ctx.shadowBlur = Math.max(6, Math.round(baseFontSize * 0.28));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(1, Math.round(baseFontSize * 0.06));
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], 0, startY + i * lineHeight);
      }
    }

    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', quality);
}
