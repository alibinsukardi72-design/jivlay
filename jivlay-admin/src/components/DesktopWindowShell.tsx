import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Copy,
  Grid2x2,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Power,
  RotateCcw,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AdminModuleId } from '../types/admin';
import type { NavModuleItem } from './AdminLayout';
import { AdminLogoMark } from './AdminLogo';

export type WindowMode = 'normal' | 'maximized' | 'minimized' | 'closed';

interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

const MIN_WIN_W = 380;
const MIN_WIN_H = 300;
const MIN_CONTENT_W = 1200;
const TASKBAR_H = 52;
const TITLEBAR_H = 44;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function computeDefaultBounds(wsW: number, wsH: number): WindowBounds {
  const safeW = Math.max(MIN_WIN_W, wsW);
  const safeH = Math.max(MIN_WIN_H, wsH);
  const width = Math.max(MIN_WIN_W, Math.min(1260, safeW - (safeW > 700 ? 48 : 16)));
  const height = Math.max(MIN_WIN_H, Math.min(760, safeH - (safeH > 500 ? 36 : 16)));
  const x = Math.max(8, Math.round((safeW - width) / 2));
  const y = Math.max(8, Math.round((safeH - height) / 2));
  return { x, y, width, height };
}

function computeCompactBounds(wsW: number, wsH: number): WindowBounds {
  const width = clamp(680, MIN_WIN_W, Math.max(MIN_WIN_W, wsW - 24));
  const height = clamp(460, MIN_WIN_H, Math.max(MIN_WIN_H, wsH - 24));
  const x = Math.max(12, Math.round((wsW - width) / 2));
  const y = Math.max(12, Math.round((wsH - height) / 2));
  return { x, y, width, height };
}

export const DesktopWindowShell: React.FC<{
  windowTitle: string;
  windowSubtitle?: string;
  isDemoMode?: boolean;
  activeModule: AdminModuleId;
  visibleItems: NavModuleItem[];
  onSelectModule: (id: AdminModuleId) => void;
  officerName?: string;
  officerRoleLabel?: string;
  onLogout?: () => void;
  children: React.ReactNode;
}> = ({
  windowTitle,
  windowSubtitle,
  isDemoMode,
  activeModule,
  visibleItems,
  onSelectModule,
  officerName,
  officerRoleLabel,
  onLogout,
  children,
}) => {
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const bodyViewportRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);

  const [workspaceSize, setWorkspaceSize] = useState<{ width: number; height: number }>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1366;
    const h = typeof window !== 'undefined' ? Math.max(360, window.innerHeight - TASKBAR_H) : 760;
    return { width: w, height: h };
  });

  const [bodySize, setBodySize] = useState<{ width: number; height: number }>({
    width: 1180,
    height: 680,
  });

  const [windowMode, setWindowMode] = useState<WindowMode>('normal');
  const [restoreModeAfterMinimize, setRestoreModeAfterMinimize] = useState<'normal' | 'maximized'>('normal');
  const [bounds, setBounds] = useState<WindowBounds>(() =>
    computeDefaultBounds(
      typeof window !== 'undefined' ? window.innerWidth : 1366,
      typeof window !== 'undefined' ? Math.max(360, window.innerHeight - TASKBAR_H) : 760
    )
  );
  const [savedFloatingBounds, setSavedFloatingBounds] = useState<WindowBounds>(() => bounds);
  const [zoom, setZoom] = useState<number>(1);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // Live clock for Desktop Taskbar
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Track Desktop workspace dimensions
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;

    const updateWorkspace = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) return;
      setWorkspaceSize({ width: w, height: h });

      if (!initializedRef.current) {
        initializedRef.current = true;
        const initB = computeDefaultBounds(w, h);
        setBounds(initB);
        setSavedFloatingBounds(initB);
      } else {
        setBounds((prev) => ({
          x: clamp(prev.x, -(prev.width - 140), Math.max(0, w - 140)),
          y: clamp(prev.y, 0, Math.max(0, h - TITLEBAR_H)),
          width: clamp(prev.width, MIN_WIN_W, Math.max(MIN_WIN_W, w)),
          height: clamp(prev.height, MIN_WIN_H, Math.max(MIN_WIN_H, h)),
        }));
      }
    };

    updateWorkspace();
    const ro = new ResizeObserver(updateWorkspace);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track inner window body dimensions for zoom scaling
  useEffect(() => {
    const el = bodyViewportRef.current;
    if (!el) return;

    const updateBody = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setBodySize({ width: w, height: h });
      }
    };

    updateBody();
    const ro = new ResizeObserver(updateBody);
    ro.observe(el);
    return () => ro.disconnect();
  }, [windowMode]);

  // Notify nested Leaflet maps / charts when window layout dimensions change
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => window.cancelAnimationFrame(id);
  }, [bounds.width, bounds.height, windowMode, zoom]);

  // Keyboard shortcuts for Zoom (Ctrl/Cmd + +/-/0)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setZoom((z) => clamp(Number((z + 0.1).toFixed(2)), 0.5, 1.5));
      } else if (e.key === '-') {
        e.preventDefault();
        setZoom((z) => clamp(Number((z - 0.1).toFixed(2)), 0.5, 1.5));
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Window Actions
  const handleMinimize = useCallback(() => {
    setStartMenuOpen(false);
    if (windowMode === 'normal' || windowMode === 'maximized') {
      setRestoreModeAfterMinimize(windowMode);
      if (windowMode === 'normal') {
        setSavedFloatingBounds(bounds);
      }
    }
    setWindowMode('minimized');
  }, [bounds, windowMode]);

  const handleMaximize = useCallback(() => {
    setStartMenuOpen(false);
    if (windowMode === 'normal') {
      setSavedFloatingBounds(bounds);
    }
    setRestoreModeAfterMinimize('maximized');
    setWindowMode('maximized');
  }, [bounds, windowMode]);

  const handleRestore = useCallback(() => {
    setStartMenuOpen(false);
    if (windowMode === 'maximized') {
      const target =
        savedFloatingBounds.width >= MIN_WIN_W && savedFloatingBounds.height >= MIN_WIN_H
          ? {
              x: clamp(savedFloatingBounds.x, 8, Math.max(8, workspaceSize.width - savedFloatingBounds.width - 8)),
              y: clamp(savedFloatingBounds.y, 8, Math.max(8, workspaceSize.height - savedFloatingBounds.height - 8)),
              width: clamp(savedFloatingBounds.width, MIN_WIN_W, workspaceSize.width),
              height: clamp(savedFloatingBounds.height, MIN_WIN_H, workspaceSize.height),
            }
          : computeDefaultBounds(workspaceSize.width, workspaceSize.height);
      setBounds(target);
      setWindowMode('normal');
      return;
    }

    if (windowMode === 'minimized') {
      setWindowMode(restoreModeAfterMinimize);
      return;
    }

    if (windowMode === 'closed') {
      setBounds(computeDefaultBounds(workspaceSize.width, workspaceSize.height));
      setWindowMode('normal');
      return;
    }

    // In normal mode: restore default desktop size + 100% zoom cleanly
    const def = computeDefaultBounds(workspaceSize.width, workspaceSize.height);
    setBounds(def);
    setSavedFloatingBounds(def);
    setZoom(1);
  }, [restoreModeAfterMinimize, savedFloatingBounds, windowMode, workspaceSize.height, workspaceSize.width]);

  const handleCloseWindow = useCallback(() => {
    setStartMenuOpen(false);
    if (windowMode === 'normal') {
      setSavedFloatingBounds(bounds);
    }
    setWindowMode('closed');
  }, [bounds, windowMode]);

  const handleOpenOrToggleFromTaskbar = useCallback(() => {
    setStartMenuOpen(false);
    if (windowMode === 'minimized') {
      setWindowMode(restoreModeAfterMinimize);
    } else if (windowMode === 'closed') {
      const def =
        savedFloatingBounds.width >= MIN_WIN_W
          ? savedFloatingBounds
          : computeDefaultBounds(workspaceSize.width, workspaceSize.height);
      setBounds(def);
      setWindowMode('normal');
    } else {
      handleMinimize();
    }
  }, [handleMinimize, restoreModeAfterMinimize, savedFloatingBounds, windowMode, workspaceSize.height, workspaceSize.width]);

  const handleCompactPreset = useCallback(() => {
    setStartMenuOpen(false);
    const compact = computeCompactBounds(workspaceSize.width, workspaceSize.height);
    setBounds(compact);
    setSavedFloatingBounds(compact);
    setWindowMode('normal');
  }, [workspaceSize.height, workspaceSize.width]);

  const handleZoomOut = () => setZoom((z) => clamp(Number((z - 0.1).toFixed(2)), 0.5, 1.5));
  const handleZoomIn = () => setZoom((z) => clamp(Number((z + 0.1).toFixed(2)), 0.5, 1.5));
  const handleZoomReset = () => setZoom(1);

  // Drag Window Handler (Supports moving right, left, up, down + un-maximizing on drag)
  const startWindowDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setStartMenuOpen(false);

    const startPointerX = e.clientX;
    const startPointerY = e.clientY;
    let activeMode = windowMode;
    let startWinX = bounds.x;
    let startWinY = bounds.y;
    let activeW = bounds.width;
    let activeH = bounds.height;
    let detachedFromMax = false;

    setInteracting(true);

    const onPointerMove = (moveEvt: PointerEvent) => {
      const dx = moveEvt.clientX - startPointerX;
      const dy = moveEvt.clientY - startPointerY;

      if (activeMode === 'maximized' && !detachedFromMax) {
        if (Math.hypot(dx, dy) < 6) return;
        detachedFromMax = true;
        activeMode = 'normal';
        const restored =
          savedFloatingBounds.width >= MIN_WIN_W
            ? savedFloatingBounds
            : computeDefaultBounds(workspaceSize.width, workspaceSize.height);
        activeW = restored.width;
        activeH = restored.height;
        const ratioX = workspaceSize.width > 0 ? startPointerX / workspaceSize.width : 0.5;
        startWinX = Math.round(startPointerX - activeW * ratioX);
        startWinY = Math.max(0, startPointerY - 20);
        setWindowMode('normal');
      }

      const nextX = clamp(
        startWinX + dx,
        -(activeW - 140),
        Math.max(0, workspaceSize.width - 140)
      );
      const nextY = clamp(
        startWinY + dy,
        0,
        Math.max(0, workspaceSize.height - TITLEBAR_H)
      );

      const updated: WindowBounds = {
        x: nextX,
        y: nextY,
        width: activeW,
        height: activeH,
      };
      setBounds(updated);
      setSavedFloatingBounds(updated);
    };

    const onPointerUp = () => {
      setInteracting(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  // 8-Way Resize Window Handler (Edges & Corners)
  const startWindowResize = (dir: ResizeDirection) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || windowMode !== 'normal') return;
    e.preventDefault();
    e.stopPropagation();
    setStartMenuOpen(false);
    setInteracting(true);

    const startPX = e.clientX;
    const startPY = e.clientY;
    const startB = { ...bounds };
    const maxRight = workspaceSize.width;
    const maxBottom = workspaceSize.height;

    const onPointerMove = (moveEvt: PointerEvent) => {
      const dx = moveEvt.clientX - startPX;
      const dy = moveEvt.clientY - startPY;

      let nextX = startB.x;
      let nextY = startB.y;
      let nextW = startB.width;
      let nextH = startB.height;

      if (dir.includes('e')) {
        nextW = clamp(startB.width + dx, MIN_WIN_W, Math.max(MIN_WIN_W, maxRight - startB.x));
      }
      if (dir.includes('s')) {
        nextH = clamp(startB.height + dy, MIN_WIN_H, Math.max(MIN_WIN_H, maxBottom - startB.y));
      }
      if (dir.includes('w')) {
        const rightEdge = startB.x + startB.width;
        const proposedX = clamp(startB.x + dx, 0, rightEdge - MIN_WIN_W);
        nextX = proposedX;
        nextW = rightEdge - proposedX;
      }
      if (dir.includes('n')) {
        const bottomEdge = startB.y + startB.height;
        const proposedY = clamp(startB.y + dy, 0, bottomEdge - MIN_WIN_H);
        nextY = proposedY;
        nextH = bottomEdge - proposedY;
      }

      const nextBounds: WindowBounds = {
        x: Math.round(nextX),
        y: Math.round(nextY),
        width: Math.round(nextW),
        height: Math.round(nextH),
      };
      setBounds(nextBounds);
      setSavedFloatingBounds(nextBounds);
    };

    const onPointerUp = () => {
      setInteracting(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  const launchDesktopShortcut = (moduleId: AdminModuleId) => {
    onSelectModule(moduleId);
    setStartMenuOpen(false);
    if (windowMode === 'minimized') {
      setWindowMode(restoreModeAfterMinimize);
    } else if (windowMode === 'closed') {
      const def =
        savedFloatingBounds.width >= MIN_WIN_W
          ? savedFloatingBounds
          : computeDefaultBounds(workspaceSize.width, workspaceSize.height);
      setBounds(def);
      setWindowMode('normal');
    }
  };

  // Zoom math: keeps inner 1040px+ desktop dashboard layout intact at any zoom (50% - 150%) and any window size
  const logicalW = Math.max(MIN_CONTENT_W, Math.round(bodySize.width / zoom));
  const logicalH = Math.max(240, Math.round(bodySize.height / zoom));
  const scaledVisualW = Math.round(logicalW * zoom);
  const scaledVisualH = Math.round(logicalH * zoom);

  const isWindowVisible = windowMode === 'normal' || windowMode === 'maximized';
  const isWindowMounted = windowMode !== 'closed';
  const windowStyle: React.CSSProperties =
    windowMode === 'maximized'
      ? {
          left: 0,
          top: 0,
          width: workspaceSize.width,
          height: workspaceSize.height,
        }
      : {
          left: bounds.x,
          top: bounds.y,
          width: bounds.width,
          height: bounds.height,
        };

  const desktopShortcuts = visibleItems.slice(0, 6);
  const timeText = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const dateText = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const zoomPercent = Math.round(zoom * 100);

  return (
    <div
      className="w-screen h-[100dvh] overflow-hidden flex flex-col desktop-os-wallpaper select-none relative"
      onPointerDown={() => {
        if (startMenuOpen) setStartMenuOpen(false);
      }}
    >
      {/* Desktop Workspace Surface */}
      <div ref={workspaceRef} className="flex-1 min-h-0 relative overflow-hidden">
        {/* Desktop Shortcut Icons (Visible behind floating window and when minimized/closed) */}
        <div className="p-5 grid grid-cols-1 gap-3 w-[124px] z-0">
          {desktopShortcuts.map((item) => {
            const Icon = item.icon;
            const isCurrent = item.id === activeModule && isWindowVisible;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => launchDesktopShortcut(item.id)}
                className={`group rounded-xl p-2.5 flex flex-col items-center gap-1.5 text-center transition-colors border ${
                  isCurrent
                    ? 'bg-violet-500/20 border-violet-400/40 text-white'
                    : 'border-transparent hover:bg-white/[0.06] hover:border-white/10 text-slate-200'
                }`}
              >
                <div className="w-11 h-11 rounded-xl crystal-panel flex items-center justify-center text-violet-300 group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[11px] font-medium leading-tight line-clamp-2 drop-shadow">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Empty / Minimized Desktop Center Hint */}
        {!isWindowVisible && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
            <div className="pointer-events-auto rounded-2xl crystal-panel px-7 py-6 max-w-md text-center space-y-3 shadow-2xl">
              <div className="w-12 h-12 rounded-2xl aurora-btn mx-auto flex items-center justify-center text-white">
                <Monitor className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                {windowMode === 'minimized' ? 'JIVLAY ADMIN Diminimalkan' : 'Jendela JIVLAY ADMIN Ditutup'}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {windowMode === 'minimized'
                  ? 'Klik ikon JIVLAY ADMIN pada taskbar di bawah atau tombol di bawah ini untuk membuka kembali.'
                  : 'Aplikasi Control Center siap dijalankan kembali melalui taskbar, Start Menu, atau shortcut desktop.'}
              </p>
              <button
                type="button"
                onClick={handleRestore}
                className="min-h-[40px] px-5 rounded-xl aurora-btn text-xs font-semibold text-white inline-flex items-center gap-2"
              >
                <Maximize2 className="w-4 h-4" />
                <span>{windowMode === 'minimized' ? 'Pulihkan Jendela' : 'Buka JIVLAY ADMIN'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Real Interactive Desktop Application Window (kept mounted when minimized so active state is preserved) */}
        {isWindowMounted && (
          <section
            aria-label={windowTitle}
            aria-hidden={!isWindowVisible}
            style={windowStyle}
            className={`absolute z-20 flex flex-col overflow-hidden bg-[#070b1d]/95 desktop-window-frame ${
              windowMode === 'maximized' ? 'rounded-none' : 'rounded-xl'
            } ${
              !isWindowVisible
                ? 'opacity-0 scale-95 pointer-events-none invisible'
                : 'opacity-100 scale-100'
            } ${interacting ? 'transition-none' : 'transition-[opacity,transform] duration-150'}`}
          >
            {/* 8-Way Resize Handles (Active in floating/normal mode) */}
            {windowMode === 'normal' && (
              <>
                <div
                  onPointerDown={startWindowResize('n')}
                  title="Resize atas"
                  className="absolute top-0 left-3 right-3 h-1.5 cursor-ns-resize z-40 touch-none"
                />
                <div
                  onPointerDown={startWindowResize('s')}
                  title="Resize bawah"
                  className="absolute bottom-0 left-3 right-3 h-1.5 cursor-ns-resize z-40 touch-none"
                />
                <div
                  onPointerDown={startWindowResize('w')}
                  title="Resize kiri"
                  className="absolute left-0 top-3 bottom-3 w-1.5 cursor-ew-resize z-40 touch-none"
                />
                <div
                  onPointerDown={startWindowResize('e')}
                  title="Resize kanan"
                  className="absolute right-0 top-3 bottom-3 w-1.5 cursor-ew-resize z-40 touch-none"
                />
                <div
                  onPointerDown={startWindowResize('nw')}
                  title="Resize sudut kiri atas"
                  className="absolute top-0 left-0 w-3.5 h-3.5 cursor-nwse-resize z-50 touch-none"
                />
                <div
                  onPointerDown={startWindowResize('ne')}
                  title="Resize sudut kanan atas"
                  className="absolute top-0 right-0 w-3.5 h-3.5 cursor-nesw-resize z-50 touch-none"
                />
                <div
                  onPointerDown={startWindowResize('sw')}
                  title="Resize sudut kiri bawah"
                  className="absolute bottom-0 left-0 w-3.5 h-3.5 cursor-nesw-resize z-50 touch-none"
                />
                <div
                  onPointerDown={startWindowResize('se')}
                  title="Resize sudut kanan bawah"
                  className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize z-50 touch-none flex items-end justify-end p-0.5"
                >
                  <span className="w-2 h-2 border-r-2 border-b-2 border-violet-300/60 rounded-br-[1px]" />
                </div>
              </>
            )}

            {/* Window Title Bar (Draggable + Double-Click Maximize/Restore) */}
            <div
              onPointerDown={startWindowDrag}
              onDoubleClick={() => {
                if (windowMode === 'maximized') {
                  handleRestore();
                } else {
                  handleMaximize();
                }
              }}
              className="h-11 shrink-0 px-3 border-b border-white/10 bg-gradient-to-r from-[#0b1026] via-[#111636] to-[#0b1026] flex items-center justify-between gap-2 cursor-move touch-none"
            >
              {/* Left Window Identity */}
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <AdminLogoMark size="sm" className="pointer-events-none" />
                <span className="font-display text-xs font-extrabold tracking-[0.1em] bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent whitespace-nowrap shrink-0">
                  JIVLAY
                </span>
                <span className="font-display text-xs font-semibold tracking-wide text-slate-200 truncate">
                  {windowTitle.replace(/^JIVLAY\s*/i, '')}
                </span>
                {windowSubtitle && bounds.width >= 600 && (
                  <span className="text-xs text-slate-400 truncate">
                    · {windowSubtitle}
                  </span>
                )}
                {isDemoMode && bounds.width >= 520 && (
                  <span className="text-[10px] font-mono-num font-bold text-violet-300 shrink-0">
                    DEMO
                  </span>
                )}
              </div>

              {/* Right Zoom Controls + Window Control Buttons (-, Restore, Maximize, X) */}
              <div
                className="flex items-center gap-1.5 shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
              >
                {/* Zoom Controls */}
                <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.04] p-0.5">
                  <button
                    type="button"
                    onClick={handleZoomOut}
                    disabled={zoom <= 0.5}
                    aria-label="Zoom Out"
                    title="Zoom Out (Ctrl + -)"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomReset}
                    aria-label="Reset Zoom 100%"
                    title="Reset Zoom ke 100% (Ctrl + 0)"
                    className="px-1.5 h-7 rounded-md font-mono-num text-[11px] font-semibold text-violet-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
                  >
                    {zoomPercent}%
                  </button>
                  <button
                    type="button"
                    onClick={handleZoomIn}
                    disabled={zoom >= 1.5}
                    aria-label="Zoom In"
                    title="Zoom In (Ctrl + +)"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Window Action Buttons: Minimize (-), Restore, Maximize (□), Close (X) */}
                <div className="flex items-center gap-1 pl-1 border-l border-white/10">
                  <button
                    type="button"
                    onClick={handleMinimize}
                    aria-label="Minimize"
                    title="Minimize ke Taskbar (-)"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-200 hover:bg-white/12 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRestore}
                    aria-label="Restore"
                    title={windowMode === 'maximized' ? 'Restore ke Jendela Mengambang' : 'Restore Ukuran & Zoom Default'}
                    className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer ${
                      windowMode === 'maximized'
                        ? 'text-violet-300 bg-violet-500/15 hover:bg-violet-500/25'
                        : 'text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleMaximize}
                    aria-label="Maximize"
                    title="Maximize Memenuhi Layar (□)"
                    className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer ${
                      windowMode === 'maximized'
                        ? 'text-white bg-white/12'
                        : 'text-slate-200 hover:bg-white/12'
                    }`}
                  >
                    <Square className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseWindow}
                    aria-label="Close"
                    title="Tutup Jendela (×)"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-slate-200 hover:bg-rose-600 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Inner Window Viewport (Zoom-Scaled + Selectable/Scrollable without Layout Breakage) */}
            <div
              ref={bodyViewportRef}
              className="flex-1 min-h-0 overflow-auto admin-scroll relative select-text bg-[#060919]"
            >
              <div
                style={{
                  width: scaledVisualW,
                  height: scaledVisualH,
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    width: logicalW,
                    height: logicalH,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                  }}
                >
                  {children}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Start Menu Popover */}
        {startMenuOpen && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-3 bottom-3 z-50 w-[340px] max-h-[calc(100%-24px)] rounded-2xl crystal-panel border border-white/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3 bg-white/[0.02]">
              <div className="flex items-center gap-2.5 min-w-0">
                <AdminLogoMark size="md" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold tracking-[0.1em] bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent truncate">
                    JIVLAY <span className="text-white font-bold tracking-normal">ADMIN</span>
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {officerName || 'Administrator'} · {officerRoleLabel || 'Petugas'}
                  </p>
                </div>
              </div>
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setStartMenuOpen(false);
                    onLogout();
                  }}
                  title="Keluar Sesi"
                  className="w-8 h-8 rounded-lg crystal-subtle text-rose-300 hover:bg-rose-500/20 flex items-center justify-center shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="p-3 overflow-y-auto admin-scroll space-y-3">
              <div>
                <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Kontrol Jendela Desktop
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleCompactPreset}
                    className="px-2.5 py-2 rounded-lg crystal-subtle hover:bg-white/10 text-xs text-slate-200 flex items-center gap-2"
                  >
                    <Minimize2 className="w-3.5 h-3.5 text-violet-300" />
                    <span>Jendela Kecil</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleMaximize}
                    className="px-2.5 py-2 rounded-lg crystal-subtle hover:bg-white/10 text-xs text-slate-200 flex items-center gap-2"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-blue-300" />
                    <span>Layar Penuh</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestore}
                    className="px-2.5 py-2 rounded-lg crystal-subtle hover:bg-white/10 text-xs text-slate-200 flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Restore Default</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleMinimize}
                    className="px-2.5 py-2 rounded-lg crystal-subtle hover:bg-white/10 text-xs text-slate-200 flex items-center gap-2"
                  >
                    <Minus className="w-3.5 h-3.5 text-amber-300" />
                    <span>Minimize</span>
                  </button>
                </div>
              </div>

              <div>
                <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Modul JIVLAY ADMIN
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = item.id === activeModule;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => launchDesktopShortcut(item.id)}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-xs transition-colors ${
                          active ? 'aurora-btn text-white font-semibold' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Premium Desktop Taskbar */}
      <footer
        className="h-[52px] shrink-0 desktop-taskbar px-3 flex items-center justify-between gap-3 z-40"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Left: Start Button + Running / Minimized Window Tab */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setStartMenuOpen((prev) => !prev)}
            aria-label="Start Menu JIVLAY"
            className={`h-9 px-3 rounded-xl flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              startMenuOpen
                ? 'aurora-btn text-white'
                : 'bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white'
            }`}
          >
            <Grid2x2 className="w-4 h-4 text-violet-300" />
            <span>Start</span>
          </button>

          <div className="h-5 w-px bg-white/10 mx-0.5 shrink-0" />

          {/* Running / Minimized / Closed Window Taskbar Item */}
          <button
            type="button"
            onClick={handleOpenOrToggleFromTaskbar}
            title={
              windowMode === 'minimized'
                ? 'Klik untuk membuka kembali jendela JIVLAY ADMIN'
                : windowMode === 'closed'
                  ? 'Klik untuk menjalankan JIVLAY ADMIN'
                  : 'Klik untuk minimize jendela ke taskbar'
            }
            className={`relative h-9 px-3 rounded-xl flex items-center gap-2.5 text-xs transition-all max-w-[180px] sm:max-w-[280px] cursor-pointer border ${
              isWindowVisible
                ? 'bg-violet-500/20 border-violet-400/40 text-white font-semibold'
                : windowMode === 'minimized'
                  ? 'bg-white/[0.06] border-amber-400/35 text-slate-200 hover:bg-white/[0.12]'
                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:bg-white/[0.08] hover:text-white'
            }`}
          >
            <AdminLogoMark size="xs" />
            <span className="truncate">
              {windowMode === 'minimized'
                ? 'JIVLAY ADMIN (Diminimalkan)'
                : windowMode === 'closed'
                  ? 'Buka JIVLAY ADMIN'
                  : `JIVLAY ADMIN · ${windowSubtitle || 'Control Center'}`}
            </span>
            {/* Active / Minimized indicator line at bottom of taskbar tab */}
            {windowMode !== 'closed' && (
              <span
                className={`absolute bottom-0.5 left-3 right-3 h-0.5 rounded-full ${
                  isWindowVisible
                    ? 'bg-gradient-to-r from-blue-400 via-violet-400 to-pink-400'
                    : 'bg-amber-400/80'
                }`}
              />
            )}
          </button>
        </div>

        {/* Right: Quick Window & Zoom Tray + System Clock */}
        <div className="flex items-center gap-2 shrink-0">
          {windowMode !== 'closed' && (
            <div className="hidden md:flex items-center gap-1 rounded-xl bg-white/[0.04] border border-white/10 p-0.5">
              <button
                type="button"
                onClick={handleCompactPreset}
                className="h-7 px-2.5 rounded-lg text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap"
              >
                Jendela Kecil
              </button>
              <button
                type="button"
                onClick={windowMode === 'maximized' ? handleRestore : handleMaximize}
                className="h-7 px-2.5 rounded-lg text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {windowMode === 'maximized' ? 'Restore' : 'Maximize'}
              </button>
            </div>
          )}

          {windowMode === 'closed' && (
            <button
              type="button"
              onClick={handleRestore}
              className="h-8 px-3 rounded-lg aurora-btn text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Jalankan</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleZoomReset}
            title="Reset Zoom ke 100%"
            className="h-8 px-2.5 rounded-lg bg-white/[0.04] border border-white/10 font-mono-num text-[11px] text-violet-200 hover:bg-white/10 cursor-pointer"
          >
            {zoomPercent}%
          </button>

          <div className="h-9 px-3 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col justify-center items-end leading-tight font-mono-num">
            <span className="text-[11px] font-semibold text-white">{timeText}</span>
            <span className="text-[10px] text-slate-400">{dateText}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
