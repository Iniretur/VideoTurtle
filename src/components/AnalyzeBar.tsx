import React, { useRef, useState } from 'react';
import {
  Clock,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { CandidateFrame, SearchMode } from '../types';
import { UI_STRINGS, type UiStrings } from '../i18n/translations';

interface AnalyzeBarProps {
  mode: SearchMode;
  url: string;
  topicOrTimestamp: string;
  productNameQuery: string;
  isAnalyzing: boolean;
  hasScreenshots: boolean;
  frames?: CandidateFrame[];
  isUploading?: boolean;
  t?: UiStrings;
  onModeChange: (mode: SearchMode) => void;
  onUrlChange: (val: string) => void;
  onTopicChange: (val: string) => void;
  onProductNameChange: (val: string) => void;
  onUploadFiles?: (files: FileList) => void;
  onRemoveFrame?: (id: string) => void;
  onAnalyze: (e: React.FormEvent) => void;
  onSearchByScreenshots: (e: React.FormEvent) => void;
  onSearchByName: (e: React.FormEvent) => void;
  onApplyCustomSource?: (customUrl: string, customCredit?: string) => void;
}

/**
 * Extracts embedded timestamp (?t=765, &t=12m45s, &start=90) from a video URL
 * and formats it as MM:SS or H:MM:SS.
 */
export function extractFormattedTimestampFromUrl(rawUrl: string): string | null {
  try {
    const withProto = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : `https://${rawUrl.trim()}`;
    const u = new URL(withProto);
    const raw = u.searchParams.get('t') || u.searchParams.get('start');
    if (!raw) return null;

    let totalSeconds = 0;
    if (/^\d+$/.test(raw.trim())) {
      totalSeconds = Number(raw.trim());
    } else {
      const m = raw.trim().match(/^(?:(\d+)h)?(?:(\d+)m)?(\d+)s$/i);
      if (m) {
        totalSeconds =
          Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
      }
    }
    if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return null;

    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${mins}:${String(secs).padStart(2, '0')}`;
  } catch {
    return null;
  }
}

export const AnalyzeBar: React.FC<AnalyzeBarProps> = ({
  mode,
  url,
  topicOrTimestamp,
  productNameQuery,
  isAnalyzing,
  hasScreenshots,
  frames = [],
  isUploading = false,
  t = UI_STRINGS.ru,
  onModeChange,
  onUrlChange,
  onTopicChange,
  onProductNameChange,
  onUploadFiles,
  onRemoveFrame,
  onAnalyze,
  onSearchByScreenshots,
  onSearchByName,
  onApplyCustomSource,
}) => {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingPhotos, setIsDraggingPhotos] = useState(false);
  const [showCustomSource, setShowCustomSource] = useState(false);
  const [customSourceUrl, setCustomSourceUrl] = useState('');
  const [customSourceCredit, setCustomSourceCredit] = useState('');

  const handleUrlInput = (nextUrl: string) => {
    onUrlChange(nextUrl);
    const extracted = extractFormattedTimestampFromUrl(nextUrl);
    if (extracted) {
      onTopicChange(extracted);
    }
  };

  const handleSubmitCustomSource = () => {
    const cleanUrl = customSourceUrl.trim() || (mode === 'url' ? url.trim() : '');
    if (!cleanUrl) return;
    onApplyCustomSource?.(cleanUrl, customSourceCredit.trim() || undefined);
    setShowCustomSource(false);
    setCustomSourceUrl('');
    setCustomSourceCredit('');
  };

  return (
    <div className="space-y-3">
      {/* Enlarged Material 3 Search Mode Switcher */}
      <div
        className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3"
        role="tablist"
        aria-label="Режим поиска"
      >
        <button
          id="tab-mode-url"
          type="button"
          role="tab"
          aria-selected={mode === 'url'}
          onClick={() => onModeChange('url')}
          className={`flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3.5 text-sm font-semibold transition-all duration-200 ${
            mode === 'url'
              ? 'border-brand-600 bg-brand-600 text-white shadow-md ring-2 ring-brand-600/20'
              : 'border-canvas-border bg-white text-ink-secondary shadow-sm hover:border-brand-300 hover:bg-canvas-subtle/70 hover:text-ink hover:shadow'
          }`}
        >
          <LinkIcon className={`h-5 w-5 shrink-0 ${mode === 'url' ? 'text-white' : 'text-brand-600'}`} />
          <span>{t.tabUrl}</span>
        </button>

        <button
          id="tab-mode-screenshots"
          type="button"
          role="tab"
          aria-selected={mode === 'screenshots'}
          onClick={() => onModeChange('screenshots')}
          className={`flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3.5 text-sm font-semibold transition-all duration-200 ${
            mode === 'screenshots'
              ? 'border-brand-600 bg-brand-600 text-white shadow-md ring-2 ring-brand-600/20'
              : 'border-canvas-border bg-white text-ink-secondary shadow-sm hover:border-brand-300 hover:bg-canvas-subtle/70 hover:text-ink hover:shadow'
          }`}
        >
          <ImageIcon className={`h-5 w-5 shrink-0 ${mode === 'screenshots' ? 'text-white' : 'text-brand-600'}`} />
          <span>{t.tabScreenshots}</span>
        </button>

        <button
          id="tab-mode-name"
          type="button"
          role="tab"
          aria-selected={mode === 'name'}
          onClick={() => onModeChange('name')}
          className={`flex items-center justify-center gap-2.5 rounded-2xl border px-4 py-3.5 text-sm font-semibold transition-all duration-200 ${
            mode === 'name'
              ? 'border-brand-600 bg-brand-600 text-white shadow-md ring-2 ring-brand-600/20'
              : 'border-canvas-border bg-white text-ink-secondary shadow-sm hover:border-brand-300 hover:bg-canvas-subtle/70 hover:text-ink hover:shadow'
          }`}
        >
          <Search className={`h-5 w-5 shrink-0 ${mode === 'name' ? 'text-white' : 'text-brand-600'}`} />
          <span>{t.tabName}</span>
        </button>
      </div>

      {/* Main Input Card */}
      <section className="vt-panel p-4 sm:p-5" aria-label="Панель ввода для анализа">
        {mode === 'url' && (
          <form onSubmit={onAnalyze} className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-start">
            <div className="md:col-span-5">
              <label htmlFor="video-url-input" className="vt-label">
                {t.videoUrlLabel}
              </label>
              <div className="relative">
                <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  id="video-url-input"
                  type="text"
                  value={url}
                  onChange={(e) => handleUrlInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=...&t=12m45s"
                  className="vt-input pl-9 pr-8"
                  disabled={isAnalyzing}
                  required
                />
                {url && !isAnalyzing && (
                  <button
                    id="btn-clear-video-url"
                    type="button"
                    onClick={() => handleUrlInput('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                    title="Очистить ссылку и сбросить превью"
                    aria-label="Очистить ссылку"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="topic-timestamp-input" className="vt-label">
                {t.timecodeLabel}
              </label>
              <div className="relative">
                <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  id="topic-timestamp-input"
                  type="text"
                  value={topicOrTimestamp}
                  onChange={(e) => onTopicChange(e.target.value)}
                  placeholder="12:45"
                  className="vt-input pl-9"
                  disabled={isAnalyzing}
                />
              </div>
              <p className="mt-1 text-[11px] text-ink-muted">
                {t.timecodeHint}
              </p>
            </div>

            <div className="md:col-span-3 md:pt-[22px] flex flex-wrap gap-2">
              <button
                id="btn-analyze-video"
                type="submit"
                disabled={isAnalyzing || !url.trim()}
                className="vt-btn-primary flex-1 py-2.5"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t.analyzingBtn}</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>{t.analyzeBtn}</span>
                  </>
                )}
              </button>
              <button
                id="btn-custom-source-url"
                type="button"
                onClick={() => {
                  if (!customSourceUrl && url.trim()) setCustomSourceUrl(url.trim());
                  setShowCustomSource((v) => !v);
                }}
                className="vt-btn-secondary px-3 py-2.5 text-xs"
                title="Указать свой источник вручную"
              >
                <Plus className="h-3.5 w-3.5 text-brand-600" />
                <span>Свой источник</span>
              </button>
            </div>
          </form>
        )}

        {mode === 'screenshots' && (
          <form
            onSubmit={onSearchByScreenshots}
            className="space-y-3"
          >
            <input
              ref={photoInputRef}
              id="analyze-screenshots-file-input"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0 && onUploadFiles) {
                  onUploadFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPhotos(true);
              }}
              onDragLeave={() => setIsDraggingPhotos(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingPhotos(false);
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onUploadFiles) {
                  onUploadFiles(e.dataTransfer.files);
                }
              }}
              className={`rounded-xl border border-dashed p-3 transition-colors ${
                isDraggingPhotos
                  ? 'border-brand-600 bg-brand-50/40'
                  : 'border-canvas-borderStrong bg-canvas/45'
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-ink-secondary">
                  Фотографии товара для поиска (1–4 фото, можно перетащить или вставить Ctrl+V)
                </span>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => photoInputRef.current?.click()}
                  className="vt-btn-secondary py-1 px-2.5 text-[11px]"
                >
                  {isUploading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Upload className="h-3 w-3 text-brand-600" />
                  )}
                  <span>Загрузить фото</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[0, 1, 2, 3].map((idx) => {
                  const frame = frames[idx];
                  if (!frame) {
                    return (
                      <button
                        key={`search-photo-slot-${idx}`}
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="flex aspect-video flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-canvas-borderStrong bg-white/60 p-2 text-center text-ink-muted transition-colors hover:border-brand-600 hover:text-brand-700"
                      >
                        <Plus className="h-4 w-4" />
                        <span className="text-[11px] font-medium">Фото {idx + 1}</span>
                      </button>
                    );
                  }
                  return (
                    <div
                      key={frame.id}
                      className="group relative aspect-video overflow-hidden rounded-lg border border-canvas-border bg-white"
                    >
                      <img
                        src={frame.url}
                        alt={frame.label || `Фото ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      {onRemoveFrame && (
                        <button
                          type="button"
                          onClick={() => onRemoveFrame(frame.id)}
                          className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink/75 text-white hover:bg-red-600"
                          title="Удалить фото"
                          aria-label="Удалить фото"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-7">
                <label htmlFor="screenshot-hint-input" className="vt-label">
                  Уточнение или название гаджета <span className="font-normal lowercase text-ink-muted">(необязательно)</span>
                </label>
                <input
                  id="screenshot-hint-input"
                  type="text"
                  value={productNameQuery}
                  onChange={(e) => onProductNameChange(e.target.value)}
                  placeholder="Необязательно: добавьте бренд или ключевое слово..."
                  className="vt-input"
                  disabled={isAnalyzing}
                />
              </div>

              <div className="md:col-span-5 flex flex-wrap gap-2">
                <button
                  id="btn-search-by-screenshots"
                  type="submit"
                  disabled={isAnalyzing || !hasScreenshots}
                  className="vt-btn-primary flex-1 py-2.5"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Распознаём...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      <span>Применить фото</span>
                    </>
                  )}
                </button>
                <button
                  id="btn-custom-source-screenshots"
                  type="button"
                  onClick={() => setShowCustomSource((v) => !v)}
                  className="vt-btn-secondary px-3 py-2.5 text-xs"
                  title="Указать свой источник вручную"
                >
                  <Plus className="h-3.5 w-3.5 text-brand-600" />
                  <span>Свой источник</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {mode === 'name' && (
          <form
            onSubmit={onSearchByName}
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-7">
              <label htmlFor="product-name-input" className="vt-label">
                Название продукта / гаджета
              </label>
              <input
                id="product-name-input"
                type="text"
                value={productNameQuery}
                onChange={(e) => onProductNameChange(e.target.value)}
                placeholder="Напр.: Holtzman's Survival Pen Gift Set"
                className="vt-input"
                disabled={isAnalyzing}
                required
              />
            </div>

            <div className="md:col-span-5 flex flex-wrap gap-2">
              <button
                id="btn-search-by-name"
                type="submit"
                disabled={isAnalyzing || !productNameQuery.trim()}
                className="vt-btn-primary flex-1 py-2.5"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Применяем...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>Применить название</span>
                  </>
                )}
              </button>
              <button
                id="btn-custom-source-name"
                type="button"
                onClick={() => setShowCustomSource((v) => !v)}
                className="vt-btn-secondary px-3 py-2.5 text-xs"
                title="Указать свой источник вручную"
              >
                <Plus className="h-3.5 w-3.5 text-brand-600" />
                <span>Свой источник</span>
              </button>
            </div>
          </form>
        )}

        {showCustomSource && (
          <div
            id="custom-source-panel"
            className="mt-3 rounded-xl border border-brand-200 bg-brand-50/40 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">
                Добавить свой источник вручную
              </span>
              <button
                type="button"
                onClick={() => setShowCustomSource(false)}
                className="rounded-full p-1 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
                aria-label="Закрыть панель своего источника"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                id="input-custom-source-url"
                type="text"
                value={customSourceUrl}
                onChange={(e) => setCustomSourceUrl(e.target.value)}
                placeholder="https://... (сайт бренда, YouTube, Instagram, TikTok)"
                className="vt-input sm:col-span-6 text-xs"
              />
              <input
                id="input-custom-source-credit"
                type="text"
                value={customSourceCredit}
                onChange={(e) => setCustomSourceCredit(e.target.value)}
                placeholder="Автор / Источник (напр. @brand / Site)"
                className="vt-input sm:col-span-4 text-xs"
              />
              <button
                id="btn-apply-custom-source"
                type="button"
                onClick={handleSubmitCustomSource}
                disabled={!customSourceUrl.trim() && !(mode === 'url' && url.trim())}
                className="vt-btn-primary sm:col-span-2 py-2 text-xs"
              >
                Добавить
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
