import React, { useCallback, useEffect, useRef, useState } from 'react';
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
}

interface SimpleDeviceCameraModalProps {
  open: boolean;
  onClose: () => void;
  onUseCapture: (result: DeviceCameraResult) => void;
}

export const SimpleDeviceCameraModal: React.FC<SimpleDeviceCameraModalProps> = ({
  open,
  onClose,
  onUseCapture,
}) => {
  const [captureMode, setCaptureMode] = useState<'photo' | 'video'>('photo');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState<boolean>(true);
  const [permissionState, setPermissionState] = useState<
    'idle' | 'requesting' | 'ready' | 'denied' | 'unavailable'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [preview, setPreview] = useState<DeviceCameraResult | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef<number>(0);

  const osPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const osVideoInputRef = useRef<HTMLInputElement | null>(null);

  const stopStream = useCallback(() => {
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
  }, []);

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
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: targetFacing } },
          audio: targetMode === 'video',
        });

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

  useEffect(() => {
    if (!open) {
      stopStream();
      setPreview(null);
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

  if (!open) return null;

  const handleToggleFacing = () => {
    if (isRecording) return;
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleSwitchCaptureMode = (nextMode: 'photo' | 'video') => {
    if (isRecording || nextMode === captureMode) return;
    setCaptureMode(nextMode);
  };

  const handleTakePhoto = () => {
    const videoEl = videoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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
        setPreview({ kind: 'photo', url });
      },
      'image/jpeg',
      0.92
    );
  };

  const handleStopRecording = () => {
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
    if (!stream || typeof MediaRecorder === 'undefined') {
      osVideoInputRef.current?.click();
      return;
    }

    recordedChunksRef.current = [];
    recordSecondsRef.current = 0;
    setRecordSeconds(0);

    const mimeCandidates = [
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));

    try {
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'video/webm',
        });
        const duration = Math.max(1, recordSecondsRef.current);
        const url = URL.createObjectURL(blob);
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setPreview({ kind: 'video', url, durationSec: Math.min(60, duration) });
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
      setPreview({ kind: 'photo', url });
      return;
    }

    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      const dur = Math.max(1, Math.min(60, Math.round(probe.duration || 10)));
      setPreview({ kind: 'video', url, durationSec: dur });
    };
    probe.onerror = () => {
      setPreview({ kind: 'video', url, durationSec: 15 });
    };
  };

  const handleRetake = () => {
    if (preview?.url && preview.url.startsWith('blob:')) {
      URL.revokeObjectURL(preview.url);
    }
    setPreview(null);
  };

  const handleConfirmUse = () => {
    if (!preview) return;
    const chosen = preview;
    setPreview(null);
    stopStream();
    onUseCapture(chosen);
  };

  const handleClose = () => {
    if (preview?.url && preview.url.startsWith('blob:')) {
      URL.revokeObjectURL(preview.url);
    }
    setPreview(null);
    stopStream();
    onClose();
  };

  const formatDuration = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  return (
    <div
      className="fixed inset-0 z-[70] w-full h-full bg-black jivlay-keep-light-text flex flex-col justify-between pt-safe pb-safe pl-safe pr-safe"
      role="dialog"
      aria-modal="true"
      aria-label="Kamera Perangkat"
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

      {/* Top Simple Controls */}
      <div className="relative z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 to-transparent">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Tutup kamera"
          className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 text-white flex items-center justify-center active:scale-95"
        >
          <X className="w-5 h-5" />
        </button>

        {!preview && (
          <div className="flex items-center gap-1.5 rounded-full bg-black/60 border border-white/15 p-1">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => handleSwitchCaptureMode('photo')}
              className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition-colors ${
                captureMode === 'photo'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Foto
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => handleSwitchCaptureMode('video')}
              className={`min-h-[34px] px-3.5 rounded-full text-xs font-semibold transition-colors ${
                captureMode === 'video'
                  ? 'bg-pink-500 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Video
            </button>
          </div>
        )}

        {!preview && hasMultipleCameras ? (
          <button
            type="button"
            disabled={isRecording}
            onClick={handleToggleFacing}
            aria-label="Ganti kamera depan atau belakang"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 text-white flex items-center justify-center active:scale-95 disabled:opacity-40"
          >
            <SwitchCamera className="w-5 h-5" />
          </button>
        ) : (
          <div className="w-11" />
        )}
      </div>

      {/* Main Viewfinder or Captured Preview */}
      <div className="relative flex-1 w-full overflow-hidden flex items-center justify-center bg-black">
        {preview ? (
          preview.kind === 'photo' ? (
            <img
              src={preview.url}
              alt="Hasil foto kamera"
              className="w-full h-full object-contain"
            />
          ) : (
            <video
              src={preview.url}
              controls
              playsInline
              autoPlay
              className="w-full h-full object-contain"
            />
          )
        ) : permissionState === 'ready' || permissionState === 'requesting' ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover ${
                facingMode === 'user' ? '-scale-x-100' : ''
              }`}
            />
            {isRecording && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-rose-600/90 text-white font-mono-num text-xs font-semibold flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span>{formatDuration(recordSeconds)} / 01:00</span>
              </div>
            )}
          </>
        ) : (
          <div className="max-w-sm mx-auto p-6 bg-[#080a1c] border border-white/[0.14] rounded-md text-center space-y-4">
            <div className="w-14 h-14 rounded-md border border-white/[0.16] flex items-center justify-center mx-auto">
              <Camera className="w-7 h-7 text-violet-200" />
            </div>
            <div className="space-y-1.5">
              <p className="font-display text-base font-bold text-white">
                {permissionState === 'denied' ? 'Izin Kamera Diperlukan' : 'Kamera Perangkat'}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {errorMessage || 'Izinkan akses kamera atau buka kamera bawaan perangkat secara langsung.'}
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void startCamera(facingMode, captureMode)}
                className="w-full min-h-[44px] rounded-md bg-violet-700 hover:bg-violet-600 text-xs font-semibold text-white"
              >
                Izinkan &amp; Coba Kamera Lagi
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => osPhotoInputRef.current?.click()}
                  className="min-h-[44px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <ImageIcon className="w-4 h-4 text-violet-300" />
                  <span>Ambil Foto HP</span>
                </button>
                <button
                  type="button"
                  onClick={() => osVideoInputRef.current?.click()}
                  className="min-h-[44px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                >
                  <Video className="w-4 h-4 text-pink-300" />
                  <span>Rekam Video HP</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="relative z-20 px-4 py-5 bg-black/90 border-t border-white/[0.12]">
        {preview ? (
          <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleRetake}
              className="min-h-[48px] rounded-md border border-white/[0.18] bg-[#080a1c] hover:bg-white/[0.06] text-sm font-semibold text-white flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Ulangi</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmUse}
              className="min-h-[48px] rounded-md bg-violet-700 hover:bg-violet-600 text-sm font-semibold text-white flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>Gunakan</span>
            </button>
          </div>
        ) : (
          <div className="max-w-md mx-auto flex flex-col items-center gap-3">
            <div className="w-full flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() =>
                  captureMode === 'video'
                    ? osVideoInputRef.current?.click()
                    : osPhotoInputRef.current?.click()
                }
                className="min-h-[42px] px-3 rounded-md border border-white/[0.18] bg-[#080a1c] text-[11px] font-medium text-slate-200 hover:bg-white/[0.06] whitespace-nowrap"
              >
                Kamera Sistem HP
              </button>

              {captureMode === 'photo' ? (
                <button
                  type="button"
                  disabled={permissionState !== 'ready'}
                  onClick={handleTakePhoto}
                  aria-label="Ambil foto"
                  className="w-16 h-16 rounded-full border-4 border-white bg-white/25 hover:bg-white/35 flex items-center justify-center active:scale-90 transition-transform disabled:opacity-40"
                >
                  <span className="w-12 h-12 rounded-full bg-white" />
                </button>
              ) : isRecording ? (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  aria-label="Hentikan rekaman video"
                  className="w-16 h-16 rounded-full border-4 border-white bg-rose-600/30 flex items-center justify-center active:scale-90 transition-transform"
                >
                  <span className="w-7 h-7 rounded-md bg-rose-500" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={permissionState !== 'ready'}
                  onClick={handleStartRecording}
                  aria-label="Mulai rekam video"
                  className="w-16 h-16 rounded-full border-4 border-white bg-rose-500/20 flex items-center justify-center active:scale-90 transition-transform disabled:opacity-40"
                >
                  <span className="w-12 h-12 rounded-full bg-rose-500" />
                </button>
              )}

              <div className="min-w-[88px] text-right text-[11px] text-slate-300">
                {facingMode === 'user' ? 'Depan' : 'Belakang'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
