import React from 'react';
import {
  Clock,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Search,
} from 'lucide-react';
import type { SearchMode } from '../types';
import { UI_STRINGS, type UiStrings } from '../i18n/translations';

interface AnalyzeBarProps {
  mode: SearchMode;
  url: string;
  topicOrTimestamp: string;
  productNameQuery: string;
  isAnalyzing: boolean;
  hasScreenshots: boolean;
  t?: UiStrings;
  onModeChange: (mode: SearchMode) => void;
  onUrlChange: (val: string) => void;
  onTopicChange: (val: string) => void;
  onProductNameChange: (val: string) => void;
  onAnalyze: (e: React.FormEvent) => void;
  onSearchByScreenshots: (e: React.FormEvent) => void;
  onSearchByName: (e: React.FormEvent) => void;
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
  t = UI_STRINGS.ru,
  onModeChange,
  onUrlChange,
  onTopicChange,
  onProductNameChange,
  onAnalyze,
  onSearchByScreenshots,
  onSearchByName,
}) => {
  const handleUrlInput = (nextUrl: string) => {
    onUrlChange(nextUrl);
    const extracted = extractFormattedTimestampFromUrl(nextUrl);
    if (extracted) {
      onTopicChange(extracted);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* 3-Tab Search Mode Switcher */}
      <div
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-canvas-border bg-white p-1 shadow-sm"
        role="tablist"
        aria-label="Режим поиска"
      >
        <button
          id="tab-mode-url"
          type="button"
          role="tab"
          aria-selected={mode === 'url'}
          onClick={() => onModeChange('url')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'url'
              ? 'bg-canvas-subtle text-ink shadow-sm border border-canvas-border'
              : 'text-ink-secondary hover:text-ink hover:bg-canvas/60'
          }`}
        >
          <LinkIcon className="h-3.5 w-3.5 text-brand-600" />
          <span>{t.tabUrl}</span>
        </button>

        <button
          id="tab-mode-screenshots"
          type="button"
          role="tab"
          aria-selected={mode === 'screenshots'}
          onClick={() => onModeChange('screenshots')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'screenshots'
              ? 'bg-canvas-subtle text-ink shadow-sm border border-canvas-border'
              : 'text-ink-secondary hover:text-ink hover:bg-canvas/60'
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5 text-brand-600" />
          <span>{t.tabScreenshots}</span>
        </button>

        <button
          id="tab-mode-name"
          type="button"
          role="tab"
          aria-selected={mode === 'name'}
          onClick={() => onModeChange('name')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            mode === 'name'
              ? 'bg-canvas-subtle text-ink shadow-sm border border-canvas-border'
              : 'text-ink-secondary hover:text-ink hover:bg-canvas/60'
          }`}
        >
          <Search className="h-3.5 w-3.5 text-brand-600" />
          <span>{t.tabName}</span>
        </button>
      </div>

      {/* Main Input Card */}
      <section className="vt-panel p-4 sm:p-5" aria-label="Панель ввода для анализа">
        {mode === 'url' && (
          <form onSubmit={onAnalyze} className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-start">
            <div className="md:col-span-6">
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
                  className="vt-input pl-9"
                  disabled={isAnalyzing}
                  required
                />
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

            <div className="md:col-span-2 md:pt-[22px]">
              <button
                id="btn-analyze-video"
                type="submit"
                disabled={isAnalyzing || !url.trim()}
                className="vt-btn-primary w-full py-2.5"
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
            </div>
          </form>
        )}

        {mode === 'screenshots' && (
          <form
            onSubmit={onSearchByScreenshots}
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-8">
              <label htmlFor="screenshot-hint-input" className="vt-label">
                Уточнение или название гаджета <span className="font-normal lowercase text-ink-muted">(необязательно)</span>
              </label>
              <input
                id="screenshot-hint-input"
                type="text"
                value={productNameQuery}
                onChange={(e) => onProductNameChange(e.target.value)}
                placeholder="Загрузите 1–4 скриншота ниже и при желании добавьте подсказку..."
                className="vt-input"
                disabled={isAnalyzing}
              />
            </div>

            <div className="md:col-span-4">
              <button
                id="btn-search-by-screenshots"
                type="submit"
                disabled={isAnalyzing || !hasScreenshots}
                className="vt-btn-primary w-full py-2.5"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Распознаём...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>Найти продукт по фото</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {mode === 'name' && (
          <form
            onSubmit={onSearchByName}
            className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end"
          >
            <div className="md:col-span-8">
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

            <div className="md:col-span-4">
              <button
                id="btn-search-by-name"
                type="submit"
                disabled={isAnalyzing || !productNameQuery.trim()}
                className="vt-btn-primary w-full py-2.5"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Поиск...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    <span>Найти источник и описать</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
