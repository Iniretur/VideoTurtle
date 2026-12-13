import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Loader2,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { CandidateFrame } from '../types';

interface FrameSelectorProps {
  frames: CandidateFrame[];
  selectedFrameUrls: string[];
  youtubeVideoId?: string;
  urlTimestampSeconds?: number;
  urlFormattedTimestamp?: string;
  isUploading: boolean;
  isCapturing: boolean;
  isGeneratingDesc: boolean;
  onToggleSelectFrame: (url: string) => void;
  onRemoveFrame: (id: string) => void;
  onUploadFiles: (files: FileList) => void;
  onCaptureCleanFrame: (pausedTimestampSeconds?: number) => void;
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

export const FrameSelector: React.FC<FrameSelectorProps> = ({
  frames,
  selectedFrameUrls,
  youtubeVideoId,
  urlTimestampSeconds,
  isUploading,
  isCapturing,
  isGeneratingDesc,
  onToggleSelectFrame,
  onRemoveFrame,
  onUploadFiles,
  onCaptureCleanFrame,
  onGenerateDescription,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const ytCurrentTimeRef = useRef<number | null>(null);
  const [trackedTimeSec, setTrackedTimeSec] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const visibleFrames = frames.slice(0, 4);

  useEffect(() => {
    ytCurrentTimeRef.current =
      typeof urlTimestampSeconds === 'number' ? urlTimestampSeconds : null;
    setTrackedTimeSec(ytCurrentTimeRef.current);
  }, [youtubeVideoId, urlTimestampSeconds]);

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

  const handleCaptureClick = () => {
    const exactSeconds =
      ytCurrentTimeRef.current !== null
        ? ytCurrentTimeRef.current
        : typeof urlTimestampSeconds === 'number'
          ? urlTimestampSeconds
          : 0;
    onCaptureCleanFrame(exactSeconds);
  };

  const originParam =
    typeof window !== 'undefined' && window.location?.origin
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';
  const youtubeEmbedUrl = youtubeVideoId
    ? `https://www.youtube-nocookie.com/embed/${youtubeVideoId}?enablejsapi=1&rel=0${originParam}${
        urlTimestampSeconds ? `&start=${urlTimestampSeconds}` : ''
      }`
    : '';

  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Визуальный кадр и мульти-ракурс">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">
          1. Визуальный кадр и мульти-ракурс (1–4 скриншота)
        </h2>
        {trackedTimeSec !== null && youtubeEmbedUrl && (
          <span className="rounded-md bg-canvas-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
            Позиция: {formatSecondsLabel(trackedTimeSec)}
          </span>
        )}
      </div>

      {/* Optional Embedded Video Preview Player */}
      {youtubeEmbedUrl && (
        <div className="mb-3 rounded-xl border border-canvas-border bg-canvas/45 p-2.5">
          <div className="aspect-video max-h-52 w-full overflow-hidden rounded-lg bg-black">
            <iframe
              ref={iframeRef}
              src={youtubeEmbedUrl}
              title="Предпросмотр видео"
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              onLoad={() => {
                try {
                  iframeRef.current?.contentWindow?.postMessage(
                    JSON.stringify({ event: 'listening', id: 'vt-yt-player' }),
                    '*'
                  );
                } catch {
                  // Ignore cross-origin load errors
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Action Buttons: Clean Frame Capture + Multi-Screenshot Upload */}
      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        <button
          id="btn-capture-clean-frame"
          type="button"
          onClick={handleCaptureClick}
          disabled={isCapturing || !youtubeVideoId}
          className="vt-btn-secondary py-1.5 px-3 text-xs"
          title="Захватить чистый кадр видео с текущей паузы без элементов интерфейса плеера"
        >
          {isCapturing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Camera className="h-3.5 w-3.5 text-ink-secondary" />
          )}
          <span>Сделать скриншот кадра</span>
        </button>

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
