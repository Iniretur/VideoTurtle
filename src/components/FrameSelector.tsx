import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Compass,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { CandidateFrame } from '../types';

interface FrameSelectorProps {
  frames: CandidateFrame[];
  selectedFrameUrl: string;
  isUploading: boolean;
  isSearchingOrigin: boolean;
  isGeneratingDesc: boolean;
  onSelectFrame: (url: string) => void;
  onUploadFile: (file: File) => void;
  onFindOrigin: () => void;
  onGenerateDescription: () => void;
}

export const FrameSelector: React.FC<FrameSelectorProps> = ({
  frames,
  selectedFrameUrl,
  isUploading,
  isSearchingOrigin,
  isGeneratingDesc,
  onSelectFrame,
  onUploadFile,
  onFindOrigin,
  onGenerateDescription,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      onUploadFile(file);
    },
    [onUploadFile]
  );

  // Allow Ctrl+V / Cmd+V screenshot paste anywhere on the workspace when not typing text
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

  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Выбор кадра или скриншота">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-ink">
            1. Визуальный кадр (скриншот продукта)
          </h2>
          <p className="text-xs text-ink-muted">
            Выберите лучший кадр из сетки, перетащите файл или вставьте скриншот из буфера (Ctrl+V)
          </p>
        </div>

        <div>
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
            className="vt-btn-secondary py-1.5 text-xs"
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
              Либо перетащите сюда готовый скриншот с компьютера / нажмите «Загрузить свой скриншот»
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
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

      {/* Action Strip for the Active Selected Frame */}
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
