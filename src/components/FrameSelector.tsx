import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Clock,
  Compass,
  Film,
  ImagePlus,
  Loader2,
  PlaySquare,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { CandidateFrame } from '../types';

interface FrameSelectorProps {
  frames: CandidateFrame[];
  selectedFrameUrl: string;
  youtubeVideoId?: string;
  urlTimestampSeconds?: number;
  urlFormattedTimestamp?: string;
  isUploading: boolean;
  isSearchingOrigin: boolean;
  isGeneratingDesc: boolean;
  onSelectFrame: (url: string) => void;
  onUploadFile: (file: File) => void;
  onCaptureDataUrl: (filename: string, dataUrl: string) => void;
  onFindOrigin: () => void;
  onGenerateDescription: () => void;
}

export const FrameSelector: React.FC<FrameSelectorProps> = ({
  frames,
  selectedFrameUrl,
  youtubeVideoId,
  urlTimestampSeconds,
  urlFormattedTimestamp,
  isUploading,
  isSearchingOrigin,
  isGeneratingDesc,
  onSelectFrame,
  onUploadFile,
  onCaptureDataUrl,
  onFindOrigin,
  onGenerateDescription,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const videoElemRef = useRef<HTMLVideoElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pickerMode, setPickerMode] = useState<'none' | 'youtube' | 'local'>('none');
  const [localVideoObjectUrl, setLocalVideoObjectUrl] = useState<string>('');
  const [localVideoDuration, setLocalVideoDuration] = useState<number>(0);
  const [localVideoCurrentTime, setLocalVideoCurrentTime] = useState<number>(0);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      if (file.type.startsWith('video/')) {
        const objUrl = URL.createObjectURL(file);
        setLocalVideoObjectUrl(objUrl);
        setPickerMode('local');
        return;
      }
      onUploadFile(file);
    },
    [onUploadFile]
  );

  useEffect(() => {
    return () => {
      if (localVideoObjectUrl) {
        URL.revokeObjectURL(localVideoObjectUrl);
      }
    };
  }, [localVideoObjectUrl]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            onUploadFile(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onUploadFile]);

  const handleCaptureLocalVideoFrame = () => {
    const video = videoElemRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const secs = Math.floor(video.currentTime);
    onCaptureDataUrl(`frame-${secs}s.jpg`, dataUrl);
  };

  const youtubeEmbedUrl = youtubeVideoId
    ? `https://www.youtube-nocookie.com/embed/${youtubeVideoId}${
        urlTimestampSeconds ? `?start=${urlTimestampSeconds}&rel=0` : '?rel=0'
      }`
    : '';

  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Выбор кадра или скриншота">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-ink">
              1. Визуальный кадр (скриншот продукта)
            </h2>
            {urlFormattedTimestamp && (
              <span className="inline-flex items-center gap-1 rounded-md bg-brand-50 border border-brand-200 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                <Clock className="h-3 w-3" />
                Таймкод из ссылки: {urlFormattedTimestamp}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted">
            Выберите готовое превью, вставьте скриншот (Ctrl+V) или выберите любой кадр из видео
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {youtubeVideoId && (
            <button
              id="btn-toggle-yt-player"
              type="button"
              onClick={() =>
                setPickerMode((m) => (m === 'youtube' ? 'none' : 'youtube'))
              }
              className={`vt-btn-secondary py-1.5 px-2.5 text-xs ${
                pickerMode === 'youtube' ? 'border-brand-600 bg-brand-50 text-brand-800' : ''
              }`}
              title="Открыть плеер YouTube на таймкоде из ссылки"
            >
              <PlaySquare className="h-3.5 w-3.5 text-brand-600" />
              <span>Плеер на таймкоде</span>
            </button>
          )}

          <input
            ref={videoFileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                if (localVideoObjectUrl) URL.revokeObjectURL(localVideoObjectUrl);
                setLocalVideoObjectUrl(URL.createObjectURL(f));
                setPickerMode('local');
              }
              e.target.value = '';
            }}
          />
          <button
            id="btn-pick-any-video-frame"
            type="button"
            onClick={() => videoFileInputRef.current?.click()}
            className={`vt-btn-secondary py-1.5 px-2.5 text-xs ${
              pickerMode === 'local' ? 'border-brand-600 bg-brand-50 text-brand-800' : ''
            }`}
            title="Открыть видеофайл (MP4/WebM) и выбрать любой точный кадр"
          >
            <Film className="h-3.5 w-3.5 text-brand-600" />
            <span>Кадр из видеофайла</span>
          </button>

          <input
            ref={fileInputRef}
            id="custom-frame-file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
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
            className="vt-btn-secondary py-1.5 px-2.5 text-xs"
          >
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5 text-brand-600" />
            )}
            <span>Загрузить свой скриншот</span>
          </button>
        </div>
      </div>

      {/* Interactive Timecode / Any-Frame Picker Panels */}
      {pickerMode === 'youtube' && youtubeEmbedUrl && (
        <div className="mb-3.5 rounded-xl border border-canvas-border bg-canvas/50 p-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">
              YouTube-плеер {urlFormattedTimestamp ? `(старт с ${urlFormattedTimestamp})` : ''}
            </span>
            <span className="text-[11px] text-ink-muted">
              Поставьте на паузу на нужном кадре, сделайте скриншот (Win+Shift+S) и нажмите Ctrl+V здесь
            </span>
          </div>
          <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
            <iframe
              src={youtubeEmbedUrl}
              title="YouTube предпросмотр на таймкоде"
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {pickerMode === 'local' && localVideoObjectUrl && (
        <div className="mb-3.5 rounded-xl border border-canvas-border bg-canvas/50 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">
              Покадровый выбор из видео ({Math.floor(localVideoCurrentTime)}с / {Math.floor(localVideoDuration)}с)
            </span>
            <button
              type="button"
              onClick={handleCaptureLocalVideoFrame}
              className="vt-btn-primary py-1.5 px-3 text-xs"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Захватить текущий кадр</span>
            </button>
          </div>

          <video
            ref={videoElemRef}
            src={localVideoObjectUrl}
            controls
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setLocalVideoDuration(v.duration || 0);
              if (urlTimestampSeconds && urlTimestampSeconds < v.duration) {
                v.currentTime = urlTimestampSeconds;
              }
            }}
            onTimeUpdate={(e) => setLocalVideoCurrentTime(e.currentTarget.currentTime)}
            className="max-h-72 w-full rounded-lg bg-black"
          />

          {localVideoDuration > 0 && (
            <input
              type="range"
              min={0}
              max={localVideoDuration}
              step={0.1}
              value={localVideoCurrentTime}
              onChange={(e) => {
                const t = Number(e.target.value);
                setLocalVideoCurrentTime(t);
                if (videoElemRef.current) {
                  videoElemRef.current.currentTime = t;
                }
              }}
              className="w-full accent-brand-600"
              aria-label="Перемотка к нужному кадру"
            />
          )}
        </div>
      )}

      {/* Candidate Frame Grid + Drag & Drop Zone */}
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
        className={`rounded-xl border transition-colors ${
          isDragging
            ? 'border-brand-600 bg-brand-50/70 p-3'
            : frames.length === 0
              ? 'border-dashed border-canvas-borderStrong bg-canvas/60 p-6'
              : 'border-transparent p-0'
        }`}
      >
        {frames.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-4">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-canvas-subtle text-ink-secondary">
              <ImagePlus className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-ink">
              Вставьте ссылку выше и нажмите «Анализировать»
            </p>
            <p className="mt-1 max-w-md text-xs text-ink-muted">
              Либо перетащите сюда скриншот / видеофайл (MP4), либо нажмите «Загрузить свой скриншот»
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {frames.map((frame) => {
              const isSelected = frame.url === selectedFrameUrl;
              return (
                <button
                  key={frame.id}
                  id={`frame-card-${frame.id}`}
                  type="button"
                  onClick={() => onSelectFrame(frame.url)}
                  className={`group relative overflow-hidden rounded-lg border text-left transition-all focus:outline-none ${
                    isSelected
                      ? 'border-brand-600 ring-2 ring-brand-600/30 shadow-sm'
                      : 'border-canvas-border hover:border-canvas-borderStrong'
                  }`}
                >
                  <div className="aspect-video w-full overflow-hidden bg-canvas-subtle">
                    <img
                      src={frame.url}
                      alt={frame.label}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 bg-white px-2.5 py-1.5">
                    <span className="truncate text-xs font-medium text-ink">
                      {frame.label}
                    </span>
                    {isSelected && (
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selectedFrameUrl && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-canvas-border bg-canvas/70 px-3 py-2.5">
          <span className="text-xs text-ink-secondary">
            Выбран активный кадр — найдите официальный источник или сгенерируйте описание:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="btn-find-origin"
              type="button"
              onClick={onFindOrigin}
              disabled={isSearchingOrigin}
              className="vt-btn-primary py-1.5 px-3 text-xs"
            >
              {isSearchingOrigin ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Ищем источник...</span>
                </>
              ) : (
                <>
                  <Compass className="h-3.5 w-3.5" />
                  <span>Найти первоисточник</span>
                </>
              )}
            </button>

            <button
              id="btn-generate-ai-from-frame"
              type="button"
              onClick={onGenerateDescription}
              disabled={isGeneratingDesc}
              className="vt-btn-secondary py-1.5 px-3 text-xs"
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
        </div>
      )}
    </section>
  );
};
