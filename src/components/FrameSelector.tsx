import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Maximize2,
  Monitor,
  Pause,
  Play,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { CandidateFrame } from '../types';
import {
  captureElementToCanvasDataUrl,
  captureHtmlVideoToCanvasDataUrl,
} from '../utils/canvasCapture';

interface FrameSelectorProps {
  frames: CandidateFrame[];
  selectedFrameUrls: string[];
  youtubeVideoId?: string;
  vimeoVideoId?: string;
  videoUrl?: string;
  urlTimestampSeconds?: number;
  urlFormattedTimestamp?: string;
  isUploading: boolean;
  isCapturing: boolean;
  isGeneratingDesc: boolean;
  onToggleSelectFrame: (url: string) => void;
  onRemoveFrame: (id: string) => void;
  onUploadFiles: (files: FileList) => void;
  onCaptureCleanFrame: (pausedTimestampSeconds?: number) => void;
  onCaptureCanvasFrame?: (dataUrl: string, pausedTimestampSeconds?: number) => Promise<void> | void;
  onCaptureError?: (message: string) => void;
  onGenerateDescription: () => void;
}

const SLOT_LABELS = [
  'Кадр 1 (таймкод)',
  'Кадр 2 (ракурс 2)',
  'Кадр 3 (деталь)',
  'Кадр 4 (ракурс 4)',
];

function formatSecondsLabel(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function parseTimecodeInput(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
    return Math.max(0, Number(cleaned));
  }
  const parts = cleaned.split(':').map((p) => Number(p.trim()));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

interface YtPlayerLike {
  getCurrentTime?: () => number;
  pauseVideo?: () => void;
  playVideo?: () => void;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
  getPlayerState?: () => number;
  destroy?: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player?: new (
        element: HTMLElement | string,
        opts?: {
          events?: {
            onReady?: (e: { target: YtPlayerLike }) => void;
            onStateChange?: (e: { target: YtPlayerLike; data?: number }) => void;
          };
        }
      ) => YtPlayerLike;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const FrameSelector: React.FC<FrameSelectorProps> = ({
  frames,
  selectedFrameUrls,
  youtubeVideoId,
  vimeoVideoId,
  videoUrl,
  urlTimestampSeconds,
  isUploading,
  isCapturing,
  isGeneratingDesc,
  onToggleSelectFrame,
  onRemoveFrame,
  onUploadFiles,
  onCaptureCleanFrame,
  onCaptureCanvasFrame,
  onCaptureError,
  onGenerateDescription,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const playerBoxRef = useRef<HTMLDivElement | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ytPlayerRef = useRef<YtPlayerLike | null>(null);
  const ytCurrentTimeRef = useRef<number | null>(null);
  const [trackedTimeSec, setTrackedTimeSec] = useState<number | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState<number>(0);
  const [manualTimeInput, setManualTimeInput] = useState<string>('');
  const [isYtPlaying, setIsYtPlaying] = useState(false);
  const [isCanvasCapturing, setIsCanvasCapturing] = useState(false);
  const [useIframeFallback, setUseIframeFallback] = useState(() =>
    Boolean(youtubeVideoId || vimeoVideoId)
  );
  const [isYtIframeLoaded, setIsYtIframeLoaded] = useState(false);
  const [html5RetryKey, setHtml5RetryKey] = useState(0);
  const [html5ErrorMsg, setHtml5ErrorMsg] = useState<string | null>(null);
  const [isHtml5Loading, setIsHtml5Loading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const visibleFrames = frames.slice(0, 4);
  const useHtml5Video = Boolean(videoUrl && !useIframeFallback);
  const html5StreamSrc = videoUrl
    ? `/api/video-stream?url=${encodeURIComponent(videoUrl)}${
        html5RetryKey > 0 ? `&r=${html5RetryKey}` : ''
      }`
    : '';

  useEffect(() => {
    const initSec = typeof urlTimestampSeconds === 'number' ? urlTimestampSeconds : null;
    ytCurrentTimeRef.current = initSec;
    setTrackedTimeSec(initSec);
    setManualTimeInput(initSec !== null ? formatSecondsLabel(initSec) : '');
    setIsYtPlaying(false);
    const shouldDefaultToEmbed = Boolean(youtubeVideoId || vimeoVideoId);
    setUseIframeFallback(shouldDefaultToEmbed);
    setIsYtIframeLoaded(false);
    setHtml5RetryKey(0);
    setHtml5ErrorMsg(null);
    setIsHtml5Loading(Boolean(videoUrl && !shouldDefaultToEmbed));
    setVideoDurationSec(0);
  }, [youtubeVideoId, vimeoVideoId, videoUrl, urlTimestampSeconds]);

  // Prevent infinite loading spinner: fast-fallback to YouTube/Vimeo iframe if HTML5 stream stalls > 3.5s
  useEffect(() => {
    if (!useHtml5Video || !isHtml5Loading) return;
    if (htmlVideoRef.current && htmlVideoRef.current.readyState >= 2) {
      setIsHtml5Loading(false);
      return;
    }
    const timer = setTimeout(() => {
      if (htmlVideoRef.current && htmlVideoRef.current.readyState >= 2) {
        setIsHtml5Loading(false);
        return;
      }
      setIsHtml5Loading(false);
      if (youtubeVideoId || vimeoVideoId) {
        setHtml5ErrorMsg('HTML5-поток не ответил за 3.5 сек — мгновенно возвращён встроенный плеер.');
        setUseIframeFallback(true);
      } else {
        setHtml5ErrorMsg('Не удалось загрузить видеопоток за 3.5 сек. Используйте скриншот с сервера или Ctrl+V.');
      }
    }, 3500);
    return () => clearTimeout(timer);
  }, [useHtml5Video, isHtml5Loading, youtubeVideoId, vimeoVideoId]);

  // Attach official YouTube IFrame API to track exact paused/scrubbed currentTime
  useEffect(() => {
    if (!youtubeVideoId || useHtml5Video || !isYtIframeLoaded || typeof window === 'undefined') return;

    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let disposed = false;

    const syncFromPlayer = (player?: YtPlayerLike | null) => {
      try {
        const t = player?.getCurrentTime?.();
        if (typeof t === 'number' && Number.isFinite(t) && t >= 0) {
          ytCurrentTimeRef.current = t;
          setTrackedTimeSec(t);
          setManualTimeInput(formatSecondsLabel(t));
        }
        const st = player?.getPlayerState?.();
        if (typeof st === 'number') {
          setIsYtPlaying(st === 1);
        }
      } catch {
        // player not ready
      }
    };

    const mountPlayer = () => {
      if (disposed || !iframeRef.current || !window.YT?.Player) return;
      try {
        ytPlayerRef.current = new window.YT.Player(iframeRef.current, {
          events: {
            onReady: (e) => {
              syncFromPlayer(e.target);
            },
            onStateChange: (e) => {
              if (typeof e.data === 'number') {
                setIsYtPlaying(e.data === 1);
              }
              syncFromPlayer(e.target);
            },
          },
        });
        pollTimer = setInterval(() => syncFromPlayer(ytPlayerRef.current), 350);
      } catch {
        // Ignore if YT API cannot bind in test environment
      }
    };

    if (window.YT?.Player) {
      mountPlayer();
    } else {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        mountPlayer();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      }
    }

    return () => {
      disposed = true;
      if (pollTimer) clearInterval(pollTimer);
      ytPlayerRef.current = null;
    };
  }, [youtubeVideoId, useHtml5Video, isYtIframeLoaded]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        typeof event.origin === 'string' &&
        !event.origin.includes('youtube.com') &&
        !event.origin.includes('youtube-nocookie.com')
      ) {
        return;
      }
      if (typeof event.data !== 'string') return;
      try {
        const payload = JSON.parse(event.data) as {
          event?: string;
          info?: { currentTime?: number };
        };
        if (payload.info && typeof payload.info.currentTime === 'number') {
          ytCurrentTimeRef.current = payload.info.currentTime;
          setTrackedTimeSec(payload.info.currentTime);
          setManualTimeInput(formatSecondsLabel(payload.info.currentTime));
        }
      } catch {
        // Ignore non-JSON postMessages
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      onUploadFiles(files);
    },
    [onUploadFiles]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) imageFiles.push(blob);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        const dt = new DataTransfer();
        imageFiles.forEach((f) => dt.items.add(f));
        onUploadFiles(dt.files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onUploadFiles]);

  const sendYtCommand = (func: string, args: unknown[] = []) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {
      // ignore cross-origin postMessage errors
    }
  };

  const getExactSeconds = (): number => {
    if (useHtml5Video && htmlVideoRef.current) {
      const t = htmlVideoRef.current.currentTime;
      if (typeof t === 'number' && Number.isFinite(t) && t >= 0) {
        return t;
      }
    }
    let liveSec: number | null = null;
    try {
      const t = ytPlayerRef.current?.getCurrentTime?.();
      if (typeof t === 'number' && Number.isFinite(t) && t >= 0) {
        liveSec = t;
      }
    } catch {
      // ignore
    }
    const parsedManual = parseTimecodeInput(manualTimeInput);
    return liveSec !== null
      ? liveSec
      : parsedManual !== null
        ? parsedManual
        : ytCurrentTimeRef.current !== null
          ? ytCurrentTimeRef.current
          : typeof urlTimestampSeconds === 'number'
            ? urlTimestampSeconds
            : 0;
  };

  const handleTogglePlay = () => {
    if (useHtml5Video && htmlVideoRef.current) {
      const v = htmlVideoRef.current;
      if (v.paused) {
        void v.play().catch(() => undefined);
        setIsYtPlaying(true);
      } else {
        v.pause();
        setIsYtPlaying(false);
      }
      return;
    }
    const player = ytPlayerRef.current;
    try {
      if (isYtPlaying) {
        player?.pauseVideo?.();
        sendYtCommand('pauseVideo');
        setIsYtPlaying(false);
      } else {
        player?.playVideo?.();
        sendYtCommand('playVideo');
        setIsYtPlaying(true);
      }
    } catch {
      // ignore
    }
  };

  const handleSeekToSeconds = (targetSec: number) => {
    const nextSec = Math.max(0, targetSec);
    ytCurrentTimeRef.current = nextSec;
    setTrackedTimeSec(nextSec);
    setManualTimeInput(formatSecondsLabel(nextSec));
    if (useHtml5Video && htmlVideoRef.current) {
      htmlVideoRef.current.currentTime = nextSec;
      return;
    }
    try {
      ytPlayerRef.current?.seekTo?.(nextSec, true);
      sendYtCommand('seekTo', [nextSec, true]);
    } catch {
      // ignore
    }
  };

  const handleSeekRelative = (deltaSec: number) => {
    handleSeekToSeconds(getExactSeconds() + deltaSec);
  };

  const handleToggleFullscreen = () => {
    const target = htmlVideoRef.current || playerBoxRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else {
        void target.requestFullscreen?.();
      }
    } catch {
      // ignore fullscreen errors
    }
  };

  const withTemporaryFullscreen = async <T,>(fn: () => Promise<T>): Promise<T> => {
    const fsTarget = playerBoxRef.current || htmlVideoRef.current;
    let enteredFullscreen = false;
    if (
      fsTarget &&
      typeof fsTarget.requestFullscreen === 'function' &&
      !document.fullscreenElement
    ) {
      try {
        await fsTarget.requestFullscreen();
        enteredFullscreen = true;
        await new Promise((r) => setTimeout(r, 150));
      } catch {
        enteredFullscreen = false;
      }
    }

    try {
      return await fn();
    } finally {
      if (
        enteredFullscreen &&
        typeof document.exitFullscreen === 'function' &&
        (document.fullscreenElement || enteredFullscreen)
      ) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore exitFullscreen errors
        }
      }
    }
  };

  const handleCaptureClick = async () => {
    // Fast, 100% clean zero-CORS Canvas capture when native HTML5 <video> is ready
    if (
      useHtml5Video &&
      htmlVideoRef.current &&
      htmlVideoRef.current.readyState >= 2 &&
      htmlVideoRef.current.videoWidth > 0 &&
      captureCanvasRef.current &&
      onCaptureCanvasFrame
    ) {
      setIsCanvasCapturing(true);
      try {
        await withTemporaryFullscreen(async () => {
          if (!htmlVideoRef.current || !captureCanvasRef.current) return;
          htmlVideoRef.current.pause();
          setIsYtPlaying(false);
          const exactSeconds = htmlVideoRef.current.currentTime || getExactSeconds();
          const { dataUrl } = captureHtmlVideoToCanvasDataUrl(
            htmlVideoRef.current,
            captureCanvasRef.current
          );
          await onCaptureCanvasFrame(dataUrl, exactSeconds);
        });
      } catch (err) {
        onCaptureError?.(
          err instanceof Error ? err.message : 'Не удалось захватить кадр из видео.'
        );
      } finally {
        setIsCanvasCapturing(false);
      }
      return;
    }

    try {
      ytPlayerRef.current?.pauseVideo?.();
      setIsYtPlaying(false);
    } catch {
      // ignore
    }
    onCaptureCleanFrame(getExactSeconds());
  };

  const handleCaptureCanvasClick = async () => {
    if (!captureCanvasRef.current || !onCaptureCanvasFrame) return;

    // Direct zero-prompt <canvas> drawImage when HTML5 <video> is loaded
    if (
      useHtml5Video &&
      htmlVideoRef.current &&
      htmlVideoRef.current.readyState >= 2 &&
      htmlVideoRef.current.videoWidth > 0
    ) {
      setIsCanvasCapturing(true);
      try {
        await withTemporaryFullscreen(async () => {
          if (!htmlVideoRef.current || !captureCanvasRef.current) return;
          htmlVideoRef.current.pause();
          setIsYtPlaying(false);
          const exactSeconds = htmlVideoRef.current.currentTime || getExactSeconds();
          const { dataUrl } = captureHtmlVideoToCanvasDataUrl(
            htmlVideoRef.current,
            captureCanvasRef.current
          );
          await onCaptureCanvasFrame(dataUrl, exactSeconds);
        });
      } catch (err) {
        onCaptureError?.(
          err instanceof Error ? err.message : 'Не удалось перенести кадр на Canvas.'
        );
      } finally {
        setIsCanvasCapturing(false);
      }
      return;
    }

    if (!playerBoxRef.current) return;
    setIsCanvasCapturing(true);
    try {
      await withTemporaryFullscreen(async () => {
        if (!playerBoxRef.current || !captureCanvasRef.current) return;
        try {
          ytPlayerRef.current?.pauseVideo?.();
          setIsYtPlaying(false);
        } catch {
          // ignore if player not ready
        }
        await new Promise((r) => setTimeout(r, 120));
        const exactSeconds = getExactSeconds();
        const { dataUrl } = await captureElementToCanvasDataUrl(
          playerBoxRef.current,
          captureCanvasRef.current
        );
        await onCaptureCanvasFrame(dataUrl, exactSeconds);
      });
    } catch (err) {
      onCaptureError?.(
        err instanceof Error ? err.message : 'Не удалось перенести кадр на Canvas.'
      );
    } finally {
      setIsCanvasCapturing(false);
    }
  };

  const originParam =
    typeof window !== 'undefined' && window.location?.origin
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';
  const youtubeEmbedUrl = youtubeVideoId
    ? `https://www.youtube.com/embed/${youtubeVideoId}?enablejsapi=1&rel=0${originParam}${
        urlTimestampSeconds ? `&start=${urlTimestampSeconds}` : ''
      }`
    : '';
  const vimeoEmbedUrl = vimeoVideoId
    ? `https://player.vimeo.com/video/${vimeoVideoId}${
        urlTimestampSeconds ? `#t=${urlTimestampSeconds}s` : ''
      }`
    : '';
  const canCapture = Boolean(youtubeVideoId || vimeoVideoId || videoUrl);

  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Визуальный кадр и мульти-ракурс">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">
          1. Визуальный кадр и мульти-ракурс (1–4 скриншота)
        </h2>
        {trackedTimeSec !== null && (useHtml5Video || youtubeEmbedUrl || vimeoEmbedUrl) && (
          <span className="rounded-md bg-canvas-subtle px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary">
            Пауза: {formatSecondsLabel(trackedTimeSec)}
            {videoDurationSec > 0 ? ` / ${formatSecondsLabel(videoDurationSec)}` : ''}
          </span>
        )}
      </div>

      {/* Hidden HTML Canvas used to capture and export the paused video frame */}
      <canvas ref={captureCanvasRef} className="hidden" aria-hidden="true" />

      {/* Native HTML5 <video> Player (same-origin stream via /api/video-stream — zero overlays, instant Canvas capture) */}
      {useHtml5Video && (
        <div key={`html5-wrap-${videoUrl}`} className="mb-3 rounded-xl border border-canvas-border bg-canvas/45 p-2.5 space-y-2">
          <div
            ref={playerBoxRef}
            className="group relative aspect-video max-h-60 w-full overflow-hidden rounded-lg bg-black"
          >
            {isHtml5Loading && (
              <div
                id="html5-loading-overlay"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/70 px-4 text-center text-xs font-medium text-white"
              >
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Загрузка HTML5-видео...</span>
                </div>
                {(youtubeEmbedUrl || vimeoEmbedUrl) && (
                  <button
                    id="btn-skip-html5-loading"
                    type="button"
                    onClick={() => {
                      setIsHtml5Loading(false);
                      setUseIframeFallback(true);
                    }}
                    className="rounded-md border border-white/30 bg-white/15 px-2.5 py-1 text-[11px] text-white hover:bg-white/25"
                  >
                    Открыть встроенный плеер сейчас
                  </button>
                )}
              </div>
            )}
            <video
              id="vt-html5-video"
              ref={htmlVideoRef}
              src={html5StreamSrc}
              playsInline
              preload="auto"
              onClick={handleTogglePlay}
              onLoadStart={() => {
                if (htmlVideoRef.current && htmlVideoRef.current.readyState >= 2) {
                  setIsHtml5Loading(false);
                } else {
                  setIsHtml5Loading(true);
                }
              }}
              onLoadedMetadata={() => {
                const v = htmlVideoRef.current;
                if (!v) return;
                if (v.readyState >= 2) {
                  setIsHtml5Loading(false);
                }
                if (Number.isFinite(v.duration) && v.duration > 0) {
                  setVideoDurationSec(v.duration);
                }
                if (typeof urlTimestampSeconds === 'number' && urlTimestampSeconds > 0) {
                  v.currentTime = urlTimestampSeconds;
                  setTrackedTimeSec(urlTimestampSeconds);
                  setManualTimeInput(formatSecondsLabel(urlTimestampSeconds));
                }
              }}
              onLoadedData={() => setIsHtml5Loading(false)}
              onCanPlay={() => setIsHtml5Loading(false)}
              onCanPlayThrough={() => setIsHtml5Loading(false)}
              onPlaying={() => setIsHtml5Loading(false)}
              onSeeked={() => setIsHtml5Loading(false)}
              onTimeUpdate={() => {
                const v = htmlVideoRef.current;
                if (!v) return;
                if (v.readyState >= 2) setIsHtml5Loading(false);
                ytCurrentTimeRef.current = v.currentTime;
                setTrackedTimeSec(v.currentTime);
                setManualTimeInput(formatSecondsLabel(v.currentTime));
              }}
              onPlay={() => {
                setIsHtml5Loading(false);
                setIsYtPlaying(true);
              }}
              onPause={() => setIsYtPlaying(false)}
              onError={() => {
                setIsHtml5Loading(false);
                if (youtubeEmbedUrl || vimeoEmbedUrl) {
                  setHtml5ErrorMsg('HTML5-поток недоступен для этого ролика — открыт YouTube-плеер.');
                  setUseIframeFallback(true);
                }
              }}
              className="h-full w-full cursor-pointer object-contain"
            />
          </div>

          {/* Timeline scrubber + playback & fullscreen controls */}
          {videoDurationSec > 0 && (
            <input
              id="vt-html5-scrubber"
              type="range"
              min={0}
              max={videoDurationSec}
              step={0.1}
              value={Math.min(videoDurationSec, trackedTimeSec ?? 0)}
              onChange={(e) => handleSeekToSeconds(Number(e.target.value))}
              className="w-full accent-brand-600"
              aria-label="Перемотка видео"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="btn-yt-toggle-play"
                type="button"
                onClick={handleTogglePlay}
                className="vt-btn-secondary py-1 px-2 text-[11px]"
                title="Поставить на паузу или воспроизвести"
              >
                {isYtPlaying ? (
                  <>
                    <Pause className="h-3 w-3 text-brand-600" />
                    <span>Пауза</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 text-brand-600" />
                    <span>Плей / Пауза</span>
                  </>
                )}
              </button>
              {[-5, -1, 1, 5].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => handleSeekRelative(delta)}
                  className="rounded-md border border-canvas-border bg-white px-2 py-1 font-mono text-[11px] font-medium text-ink-secondary hover:border-brand-600 hover:text-ink"
                  title={`Перемотать на ${delta > 0 ? `+${delta}` : delta} сек`}
                >
                  {delta > 0 ? `+${delta}с` : `${delta}с`}
                </button>
              ))}
              <button
                id="btn-video-fullscreen"
                type="button"
                onClick={handleToggleFullscreen}
                className="rounded-md border border-canvas-border bg-white px-2 py-1 text-[11px] font-medium text-ink-secondary hover:border-brand-600 hover:text-ink"
                title="Открыть плеер на весь экран"
              >
                <Maximize2 className="h-3 w-3" />
              </button>
            </div>
            {(youtubeEmbedUrl || vimeoEmbedUrl) && (
              <button
                type="button"
                onClick={() => setUseIframeFallback(true)}
                className="text-[11px] text-ink-muted underline hover:text-ink"
              >
                Встроенный плеер
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optional Embedded YouTube IFrame Fallback Player */}
      {!useHtml5Video && youtubeEmbedUrl && (
        <div key={`yt-wrap-${youtubeVideoId}`} className="mb-3 rounded-xl border border-canvas-border bg-canvas/45 p-2.5 space-y-2">
          <div
            ref={playerBoxRef}
            className="aspect-video max-h-52 w-full overflow-hidden rounded-lg bg-black"
          >
            <iframe
              id="vt-yt-iframe"
              ref={iframeRef}
              src={youtubeEmbedUrl}
              title="Предпросмотр видео"
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              onLoad={() => {
                setIsYtIframeLoaded(true);
                try {
                  iframeRef.current?.contentWindow?.postMessage(
                    JSON.stringify({ event: 'listening', id: 'vt-yt-player', channel: 'widget' }),
                    '*'
                  );
                } catch {
                  // Ignore cross-origin load errors
                }
              }}
            />
          </div>

          {/* YouTube IFrame API playback & frame-step controls */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="btn-yt-toggle-play"
                type="button"
                onClick={handleTogglePlay}
                className="vt-btn-secondary py-1 px-2 text-[11px]"
                title="Поставить на паузу или продолжить воспроизведение через YouTube IFrame API"
              >
                {isYtPlaying ? (
                  <>
                    <Pause className="h-3 w-3 text-brand-600" />
                    <span>Пауза (YT API)</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 text-brand-600" />
                    <span>Плей / Пауза</span>
                  </>
                )}
              </button>
              {[-5, -1, 1, 5].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => handleSeekRelative(delta)}
                  className="rounded-md border border-canvas-border bg-white px-2 py-1 font-mono text-[11px] font-medium text-ink-secondary hover:border-brand-600 hover:text-ink"
                  title={`Перемотать на ${delta > 0 ? `+${delta}` : delta} сек`}
                >
                  {delta > 0 ? `+${delta}с` : `${delta}с`}
                </button>
              ))}
            </div>
            {videoUrl && (
              <button
                id="btn-switch-html5-player"
                type="button"
                onClick={() => {
                  setHtml5ErrorMsg(null);
                  setIsYtIframeLoaded(false);
                  setHtml5RetryKey((k) => k + 1);
                  setIsHtml5Loading(true);
                  setUseIframeFallback(false);
                }}
                className="text-[11px] text-ink-muted underline hover:text-ink"
              >
                HTML5-плеер
              </button>
            )}
          </div>
          {html5ErrorMsg && (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">
              {html5ErrorMsg}
            </p>
          )}
        </div>
      )}

      {!useHtml5Video && !youtubeEmbedUrl && vimeoEmbedUrl && (
        <div key={`vimeo-wrap-${vimeoVideoId}`} className="mb-3 rounded-xl border border-canvas-border bg-canvas/45 p-2.5">
          <div
            ref={playerBoxRef}
            className="aspect-video max-h-52 w-full overflow-hidden rounded-lg bg-black"
          >
            <iframe
              id="vt-vimeo-iframe"
              src={vimeoEmbedUrl}
              title="Предпросмотр видео Vimeo"
              className="h-full w-full border-0"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Action Buttons: Clean Frame Capture + Canvas Capture + Timecode + Multi-Screenshot Upload */}
      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        <button
          id="btn-capture-clean-frame"
          type="button"
          onClick={handleCaptureClick}
          disabled={isCapturing || isCanvasCapturing || !canCapture}
          className="vt-btn-secondary py-1.5 px-3 text-xs"
          title="Захватить чистый кадр с текущей паузы через Canvas или сервер без элементов интерфейса плеера"
        >
          {isCapturing || isCanvasCapturing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Camera className="h-3.5 w-3.5 text-ink-secondary" />
          )}
          <span>Сделать скриншот кадра</span>
        </button>

        {(useHtml5Video || youtubeEmbedUrl || vimeoEmbedUrl) && onCaptureCanvasFrame && (
          <button
            id="btn-capture-canvas-frame"
            type="button"
            onClick={handleCaptureCanvasClick}
            disabled={isCanvasCapturing || isUploading}
            className="vt-btn-secondary py-1.5 px-3 text-xs"
            title={
              useHtml5Video
                ? 'Мгновенный захват чистого кадра с HTML5-видео на Canvas без всплывающих окон'
                : 'Поставить на паузу через YouTube IFrame API и перенести кадр на HTML Canvas в браузере'
            }
          >
            {isCanvasCapturing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Monitor className="h-3.5 w-3.5 text-brand-600" />
            )}
            <span>
              {useHtml5Video ? 'Скриншот на Canvas' : 'Скриншот на Canvas (YT API)'}
            </span>
          </button>
        )}

        {canCapture && (
          <input
            id="input-capture-timecode"
            type="text"
            value={manualTimeInput}
            onChange={(e) => {
              setManualTimeInput(e.target.value);
              const parsed = parseTimecodeInput(e.target.value);
              if (parsed !== null) {
                ytCurrentTimeRef.current = parsed;
                setTrackedTimeSec(parsed);
              }
            }}
            placeholder="0:00"
            className="vt-input w-20 py-1.5 px-2 text-center font-mono text-xs"
            title="Текущий таймкод кадра (можно поправить вручную, например 12:45)"
            aria-label="Таймкод для скриншота кадра"
          />
        )}

        <input
          ref={fileInputRef}
          id="custom-frame-file-input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          id="btn-upload-screenshot"
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="vt-btn-secondary py-1.5 px-3 text-xs"
        >
          {isUploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5 text-brand-600" />
          )}
          <span>Загрузить свои скриншоты</span>
        </button>
      </div>

      {/* 4-Slot Multi-Angle Thumbnail Grid (1-4 images, select 1-2 for Google Docs export) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl transition-colors ${
          isDragging ? 'ring-2 ring-brand-600 bg-brand-50/40 p-1' : ''
        }`}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[0, 1, 2, 3].map((slotIdx) => {
            const frame = visibleFrames[slotIdx];
            if (!frame) {
              return (
                <button
                  key={`empty-slot-${slotIdx}`}
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-video flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-canvas-borderStrong bg-canvas/50 p-2 text-center text-ink-muted transition-colors hover:border-brand-600 hover:bg-brand-50/30 hover:text-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  <span className="text-[11px] font-medium leading-tight">
                    Добавить скриншот
                  </span>
                </button>
              );
            }

            const isSelected = selectedFrameUrls.includes(frame.url);
            const displayLabel = frame.label || SLOT_LABELS[slotIdx];

            return (
              <div
                key={frame.id}
                className={`group relative overflow-hidden rounded-lg border bg-white transition-all ${
                  isSelected
                    ? 'border-brand-600 ring-2 ring-brand-600/30 shadow-sm'
                    : 'border-canvas-border hover:border-canvas-borderStrong'
                }`}
              >
                <button
                  id={`frame-card-${frame.id}`}
                  type="button"
                  onClick={() => onToggleSelectFrame(frame.url)}
                  className="block w-full text-left focus:outline-none"
                >
                  <div className="aspect-video w-full overflow-hidden bg-canvas-subtle">
                    <img
                      src={frame.url}
                      alt={displayLabel}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                    <span className="truncate text-[11px] font-medium text-ink">
                      {displayLabel}
                    </span>
                    {isSelected && (
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveFrame(frame.id);
                  }}
                  className="absolute right-1.5 top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-ink/75 text-white hover:bg-red-600 group-hover:flex"
                  title="Удалить скриншот"
                  aria-label="Удалить скриншот"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-2.5 text-[11px] text-ink-muted">
        Загрузите 1–4 скриншота с разных ракурсов для точного распознавания (выберите 1–2 для экспорта, Ctrl+V работает)
      </p>

      {/* Primary Action Button below the grid */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          id="btn-generate-ai-from-frame"
          type="button"
          onClick={onGenerateDescription}
          disabled={isGeneratingDesc}
          className="vt-btn-secondary py-2 px-3 text-xs"
        >
          {isGeneratingDesc ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Генерация...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5 text-brand-600" />
              <span>Сгенерировать описание ИИ</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
};
