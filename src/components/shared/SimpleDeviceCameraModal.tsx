import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  Image as ImageIcon,
  RotateCcw,
  SwitchCamera,
  Video,
  X,
} from 'lucide-react';

export interface DeviceCameraResult {
  kind: 'photo' | 'video';
  url: string;
  durationSec?: number;
  thumbnailUrl?: string;
  filterId?: CameraFilterId;
}

export type CameraFilterId = 'normal' | 'bright' | 'warm' | 'cool' | 'bw' | 'vintage';

interface CameraFilterPreset {
  id: CameraFilterId;
  label: string;
  cssFilter: string;
  swatchStyle: React.CSSProperties;
}

const CAMERA_FILTERS: CameraFilterPreset[] = [
  {
    id: 'normal',
    label: 'Normal',
    cssFilter: 'none',
    swatchStyle: {
      background: 'linear-gradient(135deg, #cbd5e1 0%, #64748b 100%)',
    },
  },
  {
    id: 'bright',
    label: 'Cerah',
    cssFilter: 'brightness(1.14) contrast(1.03) saturate(1.12) sepia(0.05)',
    swatchStyle: {
      background: 'linear-gradient(135deg, #fff1f2 0%, #fbcfe8 55%, #fde68a 100%)',
    },
  },
  {
    id: 'warm',
    label: 'Hangat',
    cssFilter: 'brightness(1.04) contrast(1.05) saturate(1.2) sepia(0.22) hue-rotate(-8deg)',
    swatchStyle: {
      background: 'linear-gradient(135deg, #fed7aa 0%, #fb923c 55%, #f43f5e 100%)',
    },
  },
  {
    id: 'cool',
    label: 'Dingin',
    cssFilter: 'brightness(1.04) contrast(1.06) saturate(0.95) hue-rotate(16deg)',
    swatchStyle: {
      background: 'linear-gradient(135deg, #e0f2fe 0%, #38bdf8 55%, #6366f1 100%)',
    },
  },
  {
    id: 'bw',
    label: 'Hitam Putih',
    cssFilter: 'grayscale(1) contrast(1.14) brightness(1.04)',
    swatchStyle: {
      background: 'linear-gradient(135deg, #f8fafc 0%, #64748b 50%, #0f172a 100%)',
    },
  },
  {
    id: 'vintage',
    label: 'Vintage',
    cssFilter: 'sepia(0.45) contrast(1.08) brightness(0.96) saturate(0.84)',
    swatchStyle: {
      background: 'linear-gradient(135deg, #fde68a 0%, #b45309 60%, #451a03 100%)',
    },
  },
];

function getFilterPreset(id: CameraFilterId): CameraFilterPreset {
  return CAMERA_FILTERS.find((f) => f.id === id) ?? CAMERA_FILTERS[0];
}

function captureVideoFrameThumbnail(
  videoEl: HTMLVideoElement,
  filterCss: string,
  mirror: boolean
): string | undefined {
  if (!videoEl.videoWidth || !videoEl.videoHeight) return undefined;
  try {
    const maxW = 540;
    const scale = Math.min(1, maxW / videoEl.videoWidth);
    const w = Math.max(1, Math.round(videoEl.videoWidth * scale));
    const h = Math.max(1, Math.round(videoEl.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    if ('filter' in ctx && filterCss !== 'none') {
      ctx.filter = filterCss;
    }
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return undefined;
  }
}

interface SimpleDeviceCameraModalProps {
  open: boolean;
  onClose: () => void;
  onUseCapture: (result: DeviceCameraResult) => void;
  initialMode?: 'photo' | 'video';
}

export const SimpleDeviceCameraModal: React.FC<SimpleDeviceCameraModalProps> = ({
  open,
  onClose,
  onUseCapture,
  initialMode = 'photo',
}) => {
  const [captureMode, setCaptureMode] = useState<'photo' | 'video'>(initialMode);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [activeFilterId, setActiveFilterId] = useState<CameraFilterId>('normal');
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(true);
  const [permissionState, setPermissionState] = useState<
    'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [preview, setPreview] = useState<DeviceCameraResult | null>(null);
  const [previewNeedsFilterBake, setPreviewNeedsFilterBake] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef<number>(0);
  const filterCanvasRafRef = useRef<number | null>(null);
  const recordedThumbRef = useRef<string | undefined>(undefined);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const activeFilterRef = useRef<CameraFilterId>('normal');

  const osPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const osVideoInputRef = useRef<HTMLInputElement | null>(null);

  const activeFilter = getFilterPreset(activeFilterId);

  useEffect(() => {
    activeFilterRef.current = activeFilterId;
  }, [activeFilterId]);

  const stopFilterLoop = useCallback(() => {
    if (filterCanvasRafRef.current !== null) {
      window.cancelAnimationFrame(filterCanvasRafRef.current);
      filterCanvasRafRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    stopFilterLoop();
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore stop race
      }
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);
    recordSecondsRef.current = 0;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stopFilterLoop]);

  const startCamera = useCallback(
    async (targetFacing: 'environment' | 'user', targetMode: 'photo' | 'video') => {
      stopStream();

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setPermissionState('unavailable');
        setErrorMessage(
          'Browser ini belum mendukung pratinjau kamera langsung. Gunakan tombol kamera sistem perangkat di bawah.'
        );
        return;
      }

      setPermissionState('requesting');
      setErrorMessage(null);

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: targetFacing } },
            audio: targetMode === 'video',
          });
        } catch (audioFallbackErr) {
          // If microphone permission is unavailable in video mode, still allow silent video capture
          if (targetMode === 'video') {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: { ideal: targetFacing } },
              audio: false,
            });
          } else {
            throw audioFallbackErr;
          }
        }

        streamRef.current = stream;

        if (navigator.mediaDevices.enumerateDevices) {
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoInputs = devices.filter((d) => d.kind === 'videoinput');
            setHasMultipleCameras(videoInputs.length > 1);
          } catch {
            setHasMultipleCameras(true);
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        setPermissionState('ready');
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setPermissionState('denied');
          setErrorMessage(
            'Izin kamera belum diberikan. Izinkan akses kamera pada browser atau gunakan kamera sistem perangkat di bawah.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setPermissionState('unavailable');
          setErrorMessage(
            'Kamera perangkat tidak terdeteksi. Anda tetap dapat memakai kamera sistem perangkat di bawah.'
          );
        } else {
          setPermissionState('unavailable');
          setErrorMessage(
            'Kamera langsung sedang tidak tersedia. Gunakan tombol kamera sistem perangkat di bawah.'
          );
        }
      }
    },
    [stopStream]
  );

  // Reset mode and filter cleanly each time modal opens
  useEffect(() => {
    if (open) {
      setCaptureMode(initialMode);
      setActiveFilterId('normal');
      setPreview(null);
      setPreviewNeedsFilterBake(false);
    }
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) {
      stopStream();
      setPreview(null);
      setPreviewNeedsFilterBake(false);
      setPermissionState('idle');
      setErrorMessage(null);
      return;
    }
    if (!preview) {
      void startCamera(facingMode, captureMode);
    }
    return () => {
      stopStream();
    };
  }, [captureMode, facingMode, open, preview, startCamera, stopStream]);

  // Prevent background page scroll while fullscreen camera is mounted
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const handleToggleFacing = () => {
    if (isRecording) return;
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleSwitchCaptureMode = (nextMode: 'photo' | 'video') => {
    if (isRecording || nextMode === captureMode) return;
    setCaptureMode(nextMode);
  };

  const handleViewfinderTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isRecording || preview) return;
    const touch = e.touches[0];
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
  };

  const handleViewfinderTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isRecording || preview || touchStartXRef.current === null || touchStartYRef.current === null) {
      touchStartXRef.current = null;
      touchStartYRef.current = null;
      return;
    }
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;

    // Horizontal swipe only (ignore vertical gestures)
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && captureMode === 'photo') {
        handleSwitchCaptureMode('video');
      } else if (dx > 0 && captureMode === 'video') {
        handleSwitchCaptureMode('photo');
      }
    }
  };

  const handleTakePhoto = () => {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if ('filter' in ctx && activeFilter.cssFilter !== 'none') {
      ctx.filter = activeFilter.cssFilter;
    }

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        stopStream();
        setPreviewNeedsFilterBake(false);
        setPreview({
          kind: 'photo',
          url,
          filterId: activeFilterId,
        });
      },
      'image/jpeg',
      0.92
    );
  };

  const handleStopRecording = () => {
    stopFilterLoop();
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleStartRecording = () => {
    const stream = streamRef.current;
    const videoEl = videoRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      osVideoInputRef.current?.click();
      return;
    }

    recordedChunksRef.current = [];
    recordSecondsRef.current = 0;
    setRecordSeconds(0);

    // Grab thumbnail snapshot of the first frame with the active filter
    recordedThumbRef.current = videoEl
      ? captureVideoFrameThumbnail(videoEl, activeFilter.cssFilter, facingMode === 'user')
      : undefined;

    let streamToRecord: MediaStream = stream;
    const shouldCompositeWithFilter =
      activeFilter.cssFilter !== 'none' &&
      Boolean(videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0);

    if (shouldCompositeWithFilter && videoEl) {
      try {
        const canvas = document.createElement('canvas');
        const maxDim = 960;
        const longest = Math.max(videoEl.videoWidth, videoEl.videoHeight);
        const scale = Math.min(1, maxDim / longest);
        canvas.width = Math.max(2, Math.round(videoEl.videoWidth * scale));
        canvas.height = Math.max(2, Math.round(videoEl.videoHeight * scale));
        const ctx = canvas.getContext('2d');

        if (ctx && typeof canvas.captureStream === 'function') {
          const mirror = facingMode === 'user';
          const drawFrame = () => {
            if (!videoRef.current || !streamRef.current) return;
            const currentPreset = getFilterPreset(activeFilterRef.current);
            ctx.save();
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            if ('filter' in ctx) {
              ctx.filter = currentPreset.cssFilter;
            }
            if (mirror) {
              ctx.translate(canvas.width, 0);
              ctx.scale(-1, 1);
            }
            ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
            ctx.restore();
            filterCanvasRafRef.current = window.requestAnimationFrame(drawFrame);
          };
          drawFrame();

          const canvasStream = canvas.captureStream(30);
          stream.getAudioTracks().forEach((track) => canvasStream.addTrack(track));
          streamToRecord = canvasStream;
        }
      } catch {
        stopFilterLoop();
        streamToRecord = stream;
      }
    }

    const mimeCandidates = [
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));

    try {
      const recorder = supportedMime
        ? new MediaRecorder(streamToRecord, { mimeType: supportedMime })
        : new MediaRecorder(streamToRecord);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stopFilterLoop();
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'video/webm',
        });
        const duration = Math.max(1, recordSecondsRef.current);
        const url = URL.createObjectURL(blob);
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setPreviewNeedsFilterBake(false);
        setPreview({
          kind: 'video',
          url,
          durationSec: Math.min(60, duration),
          thumbnailUrl: recordedThumbRef.current,
          filterId: activeFilterId,
        });
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);

      recordTimerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= 60) {
          handleStopRecording();
        }
      }, 1000);
    } catch {
      stopFilterLoop();
      osVideoInputRef.current?.click();
    }
  };

  const handleNativeOsFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'photo' | 'video'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const url = URL.createObjectURL(file);
    stopStream();

    if (kind === 'photo') {
      setPreviewNeedsFilterBake(true);
      setPreview({ kind: 'photo', url, filterId: activeFilterId });
      return;
    }

    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      const dur = Math.max(1, Math.min(60, Math.round(probe.duration || 10)));
      setPreviewNeedsFilterBake(false);
      setPreview({ kind: 'video', url, durationSec: dur, filterId: activeFilterId });
    };
    probe.onerror = () => {
      setPreviewNeedsFilterBake(false);
      setPreview({ kind: 'video', url, durationSec: 15, filterId: activeFilterId });
    };
  };

  const handleRetake = () => {
    if (preview?.url && preview.url.startsWith('blob:')) {
      URL.revokeObjectURL(preview.url);
    }
    setPreviewNeedsFilterBake(false);
    setPreview(null);
  };

  const handleConfirmUse = () => {
    if (!preview) return;
    const chosen = preview;

    // If user imported photo from native OS camera and selected a filter on preview, bake it into a JPEG
    if (chosen.kind === 'photo' && previewNeedsFilterBake && activeFilter.cssFilter !== 'none') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if ('filter' in ctx) ctx.filter = activeFilter.cssFilter;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              const bakedUrl = blob ? URL.createObjectURL(blob) : chosen.url;
              setPreview(null);
              setPreviewNeedsFilterBake(false);
              stopStream();
              onUseCapture({ ...chosen, url: bakedUrl, filterId: activeFilterId });
            },
            'image/jpeg',
            0.92
          );
          return;
        }
        setPreview(null);
        setPreviewNeedsFilterBake(false);
        stopStream();
        onUseCapture(chosen);
      };
      img.onerror = () => {
        setPreview(null);
        setPreviewNeedsFilterBake(false);
        stopStream();
        onUseCapture(chosen);
      };
      img.src = chosen.url;
      return;
    }

    setPreview(null);
    setPreviewNeedsFilterBake(false);
    stopStream();
    onUseCapture(chosen);
  };

  const handleClose = () => {
    if (preview?.url && preview.url.startsWith('blob:')) {
      URL.revokeObjectURL(preview.url);
    }
    setPreview(null);
    setPreviewNeedsFilterBake(false);
    stopStream();
    onClose();
  };

  const formatDuration = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const cameraNode = (
    <div
      className="fixed inset-0 z-[95] w-full h-[100dvh] bg-black jivlay-keep-light-text overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Kamera Perangkat"
      style={{ color: '#ffffff' }}
    >
      {/* Hidden native Android/iOS OS camera capture triggers */}
      <input
        ref={osPhotoInputRef}
        type="file"
        accept="image/*"
        capture={facingMode}
        onChange={(e) => handleNativeOsFile(e, 'photo')}
        className="hidden"
      />
      <input
        ref={osVideoInputRef}
        type="file"
        accept="video/*"
        capture={facingMode}
        onChange={(e) => handleNativeOsFile(e, 'video')}
        className="hidden"
      />

      {/* Fullscreen Live Viewfinder or Captured Preview */}
      <div
        className="absolute inset-0 w-full h-full bg-black flex items-center justify-center"
        onTouchStart={handleViewfinderTouchStart}
        onTouchEnd={handleViewfinderTouchEnd}
      >
        {preview ? (
          preview.kind === 'photo' ? (
            <img
              src={preview.url}
              alt="Hasil foto kamera"
              className="w-full h-full object-cover"
              style={{
                filter:
                  previewNeedsFilterBake && activeFilter.cssFilter !== 'none'
                    ? activeFilter.cssFilter
                    : undefined,
              }}
            />
          ) : (
            <video
              src={preview.url}
              controls
              playsInline
              autoPlay
              loop
              className="w-full h-full object-cover"
            />
          )
        ) : permissionState === 'ready' || permissionState === 'requesting' ? (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`w-full h-full object-cover transition-[filter] duration-150 ${
              facingMode === 'user' ? '-scale-x-100' : ''
            }`}
            style={{ filter: activeFilter.cssFilter }}
          />
        ) : (
          <div className="max-w-sm mx-auto px-6 py-7 mx-4 bg-[#080a1c]/95 border border-white/20 rounded-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-full border border-white/25 flex items-center justify-center mx-auto bg-white/10">
              <Camera className="w-7 h-7 text-violet-200" />
            </div>
            <div className="space-y-1.5">
              <p className="font-display text-base font-bold" style={{ color: '#ffffff' }}>
                {permissionState === 'denied' ? 'Izin Kamera Diperlukan' : 'Kamera Perangkat'}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: '#e2e8f0' }}>
                {errorMessage || 'Izinkan akses kamera atau buka kamera bawaan perangkat secara langsung.'}
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void startCamera(facingMode, captureMode)}
                className="w-full min-h-[44px] px-4 rounded-full jivlay-apply-pill jivlay-keep-light-text text-xs font-bold"
                style={{ color: '#ffffff' }}
              >
                Izinkan &amp; Coba Kamera Lagi
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => osPhotoInputRef.current?.click()}
                  className="min-h-[42px] px-3 rounded-full border border-white/25 bg-white/10 text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{ color: '#ffffff' }}
                >
                  <ImageIcon className="w-4 h-4 text-violet-300 shrink-0" />
                  <span>Foto HP</span>
                </button>
                <button
                  type="button"
                  onClick={() => osVideoInputRef.current?.click()}
                  className="min-h-[42px] px-3 rounded-full border border-white/25 bg-white/10 text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{ color: '#ffffff' }}
                >
                  <Video className="w-4 h-4 text-pink-300 shrink-0" />
                  <span>Video HP</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Top Floating Bar */}
      <div className="absolute top-0 left-0 right-0 z-20 pt-[calc(var(--safe-top,0px)+12px)] px-4 pb-8 bg-gradient-to-b from-black/65 via-black/25 to-transparent pointer-events-none flex items-center justify-between">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Tutup kamera"
          className="pointer-events-auto w-11 h-11 rounded-full bg-black/50 backdrop-blur-sm border border-white/25 flex items-center justify-center active:scale-95 transition-transform"
          style={{ width: 44, height: 44, minWidth: 44, minHeight: 44, padding: 0, color: '#ffffff' }}
        >
          <X className="w-5 h-5" style={{ color: '#ffffff' }} />
        </button>

        {isRecording ? (
          <div
            className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-rose-600/95 font-mono-num text-xs font-bold flex items-center gap-2 shadow-lg"
            style={{ color: '#ffffff' }}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
            <span>{formatDuration(recordSeconds)} / 01:00</span>
          </div>
        ) : (
          <div
            className="px-3 py-1 rounded-full bg-black/45 backdrop-blur-sm border border-white/15 text-xs font-semibold"
            style={{ color: '#ffffff' }}
          >
            {preview
              ? preview.kind === 'photo'
                ? 'Pratinjau Foto'
                : 'Pratinjau Video'
              : activeFilter.label}
          </div>
        )}

        {!preview && hasMultipleCameras ? (
          <button
            type="button"
            disabled={isRecording}
            onClick={handleToggleFacing}
            aria-label="Ganti kamera depan atau belakang"
            className="pointer-events-auto w-11 h-11 rounded-full bg-black/50 backdrop-blur-sm border border-white/25 flex items-center justify-center active:scale-95 transition-transform disabled:opacity-40"
            style={{ width: 44, height: 44, minWidth: 44, minHeight: 44, padding: 0, color: '#ffffff' }}
          >
            <SwitchCamera className="w-5 h-5" style={{ color: '#ffffff' }} />
          </button>
        ) : (
          <div className="w-11" />
        )}
      </div>

      {/* Bottom Floating Controls (Filters + Shutter + Mode Slider) */}
      <div className="absolute bottom-0 left-0 right-0 z-20 pt-10 pb-[calc(var(--safe-bottom,0px)+20px)] px-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent space-y-4">
        {/* Lightweight 6-filter strip — visible live AND on OS-imported photo preview */}
        {(!preview || previewNeedsFilterBake) && (
          <div
            aria-label="Pilihan filter kamera"
            className="flex items-center justify-start sm:justify-center gap-3 overflow-x-auto no-scrollbar py-1 px-1"
          >
            {CAMERA_FILTERS.map((f) => {
              const selected = activeFilterId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilterId(f.id)}
                  aria-pressed={selected}
                  className="shrink-0 flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
                  style={{ padding: 0, background: 'transparent', border: 'none' }}
                >
                  <span
                    className={`block rounded-full transition-all ${
                      selected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-black/80 scale-105'
                        : 'opacity-85 border border-white/40'
                    }`}
                    style={{
                      width: 40,
                      height: 40,
                      ...f.swatchStyle,
                    }}
                  />
                  <span
                    className="whitespace-nowrap font-semibold"
                    style={{
                      fontSize: 11,
                      lineHeight: 1.1,
                      color: selected ? '#ffffff' : 'rgba(255,255,255,0.78)',
                      textShadow: '0 1px 4px rgba(0,0,0,0.85)',
                    }}
                  >
                    {f.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {preview ? (
          <div className="max-w-md mx-auto grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleRetake}
              className="min-h-[48px] px-4 rounded-full border border-white/30 bg-black/60 backdrop-blur-sm text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98]"
              style={{ color: '#ffffff' }}
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Ulangi</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmUse}
              className="min-h-[48px] px-4 rounded-full jivlay-apply-pill jivlay-keep-light-text text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98]"
              style={{ color: '#ffffff' }}
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>Gunakan</span>
            </button>
          </div>
        ) : (
          <div className="max-w-md mx-auto flex flex-col items-center gap-3.5">
            {/* Shutter Row */}
            <div className="w-full flex items-center justify-between px-2">
              <button
                type="button"
                onClick={() =>
                  captureMode === 'video'
                    ? osVideoInputRef.current?.click()
                    : osPhotoInputRef.current?.click()
                }
                aria-label="Buka kamera sistem HP"
                className="w-12 h-12 rounded-full bg-black/50 backdrop-blur-sm border border-white/25 flex items-center justify-center active:scale-95 transition-transform"
                style={{ width: 48, height: 48, minWidth: 48, minHeight: 48, padding: 0, color: '#ffffff' }}
              >
                {captureMode === 'video' ? (
                  <Video className="w-5 h-5" style={{ color: '#f9a8d4' }} />
                ) : (
                  <ImageIcon className="w-5 h-5" style={{ color: '#ddd6fe' }} />
                )}
              </button>

              {captureMode === 'photo' ? (
                <button
                  type="button"
                  disabled={permissionState !== 'ready'}
                  onClick={handleTakePhoto}
                  aria-label="Ambil foto"
                  className="rounded-full border-4 border-white bg-white/25 flex items-center justify-center active:scale-90 transition-transform disabled:opacity-40"
                  style={{ width: 74, height: 74, minWidth: 74, minHeight: 74, padding: 0 }}
                >
                  <span
                    className="block rounded-full bg-white"
                    style={{ width: 58, height: 58 }}
                  />
                </button>
              ) : isRecording ? (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  aria-label="Hentikan rekaman video"
                  className="rounded-full border-4 border-white bg-rose-600/35 flex items-center justify-center active:scale-90 transition-transform"
                  style={{ width: 74, height: 74, minWidth: 74, minHeight: 74, padding: 0 }}
                >
                  <span
                    className="block rounded-md bg-rose-500"
                    style={{ width: 28, height: 28 }}
                  />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={permissionState !== 'ready'}
                  onClick={handleStartRecording}
                  aria-label="Mulai rekam video"
                  className="rounded-full border-4 border-white bg-rose-500/20 flex items-center justify-center active:scale-90 transition-transform disabled:opacity-40"
                  style={{ width: 74, height: 74, minWidth: 74, minHeight: 74, padding: 0 }}
                >
                  <span
                    className="block rounded-full bg-rose-500"
                    style={{ width: 58, height: 58 }}
                  />
                </button>
              )}

              <div
                className="w-12 h-12 rounded-full bg-black/45 backdrop-blur-sm border border-white/15 flex items-center justify-center text-[10px] font-bold"
                style={{ color: '#e2e8f0' }}
              >
                {facingMode === 'user' ? 'Depan' : 'Blkg'}
              </div>
            </div>

            {/* Instagram / TikTok-style Swipeable Mode Bar: FOTO | VIDEO */}
            <div
              className="flex items-center justify-center gap-6"
              role="tablist"
              aria-label="Mode kamera"
            >
              <button
                type="button"
                role="tab"
                aria-selected={captureMode === 'photo'}
                disabled={isRecording}
                onClick={() => handleSwitchCaptureMode('photo')}
                className="flex flex-col items-center gap-1 active:scale-95 transition-all disabled:opacity-50"
                style={{ padding: '4px 10px', background: 'transparent', border: 'none' }}
              >
                <span
                  className="tracking-widest font-bold"
                  style={{
                    fontSize: 13,
                    color: captureMode === 'photo' ? '#ffffff' : 'rgba(255,255,255,0.52)',
                    textShadow: '0 1px 4px rgba(0,0,0,0.85)',
                  }}
                >
                  FOTO
                </span>
                <span
                  className="block rounded-full transition-all"
                  style={{
                    width: 22,
                    height: 3,
                    background:
                      captureMode === 'photo'
                        ? 'linear-gradient(90deg, #EC4899 0%, #7C3AED 100%)'
                        : 'transparent',
                  }}
                />
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={captureMode === 'video'}
                disabled={isRecording}
                onClick={() => handleSwitchCaptureMode('video')}
                className="flex flex-col items-center gap-1 active:scale-95 transition-all disabled:opacity-50"
                style={{ padding: '4px 10px', background: 'transparent', border: 'none' }}
              >
                <span
                  className="tracking-widest font-bold"
                  style={{
                    fontSize: 13,
                    color: captureMode === 'video' ? '#ffffff' : 'rgba(255,255,255,0.52)',
                    textShadow: '0 1px 4px rgba(0,0,0,0.85)',
                  }}
                >
                  VIDEO
                </span>
                <span
                  className="block rounded-full transition-all"
                  style={{
                    width: 22,
                    height: 3,
                    background:
                      captureMode === 'video'
                        ? 'linear-gradient(90deg, #EC4899 0%, #7C3AED 100%)'
                        : 'transparent',
                  }}
                />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(cameraNode, document.body) : cameraNode;
};
