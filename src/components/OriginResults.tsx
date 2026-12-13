import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Instagram,
  Loader2,
  Youtube,
} from 'lucide-react';
import type { FreeReverseSearchLink, RankedOriginSource } from '../types';

interface OriginResultsProps {
  sources: RankedOriginSource[];
  freeVisualLinks: FreeReverseSearchLink[];
  confirmedTitle?: string;
  isSearching: boolean;
  hasSearched: boolean;
  activeSourceUrl?: string;
  onUseSource: (source: RankedOriginSource) => void;
}

const PlatformBadgeIcon: React.FC<{ platform: string }> = ({ platform }) => {
  const p = platform.toLowerCase();
  if (p === 'youtube') {
    return <Youtube className="h-4 w-4 shrink-0 text-red-600" />;
  }
  if (p === 'instagram') {
    return <Instagram className="h-4 w-4 shrink-0 text-pink-600" />;
  }
  if (p === 'facebook') {
    return (
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-blue-600 text-[10px] font-bold text-white">
        f
      </span>
    );
  }
  if (p === 'tiktok') {
    return (
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-ink text-[10px] font-bold text-white">
        T
      </span>
    );
  }
  return <Globe className="h-4 w-4 shrink-0 text-brand-600" />;
};

export const OriginResults: React.FC<OriginResultsProps> = ({
  sources,
  freeVisualLinks,
  confirmedTitle,
  isSearching,
  hasSearched,
  activeSourceUrl,
  onUseSource,
}) => {
  const topTitle = confirmedTitle || sources[0]?.title;

  return (
    <section
      className="vt-panel p-4 sm:p-5"
      aria-label="Поиск первоисточника (YouTube, Instagram, Facebook, TikTok, Web)"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">
          2. Поиск первоисточника (YouTube, Instagram, Facebook, TikTok, Web)
        </h2>
        {sources.length > 0 && (
          <span className="rounded-md bg-canvas-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
            Найдено: {sources.length}
          </span>
        )}
      </div>

      {isSearching ? (
        <div className="flex items-center justify-center gap-2.5 rounded-lg border border-canvas-border bg-canvas/50 py-8 text-sm text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          <span>Ищем первоисточник на YouTube, Instagram, Facebook, TikTok и в Web...</span>
        </div>
      ) : sources.length === 0 ? (
        <div className="rounded-lg border border-dashed border-canvas-border bg-canvas/40 px-4 py-6 text-center text-xs text-ink-muted">
          {hasSearched
            ? 'Автоматически совпадения не найдены. Используйте бесплатный визуальный поиск ниже (Google Lens / Bing Visual Search / Яндекс Картинки).'
            : 'Нажмите «Найти первоисточник по фото и названию», чтобы найти оригинальный канал или страницу бренда.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {topTitle && (
            <div className="flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50/70 px-3 py-2 text-xs font-semibold text-brand-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
              <span className="truncate">Подтверждено: {topTitle}</span>
            </div>
          )}

          <div className="divide-y divide-canvas-border rounded-lg border border-canvas-border bg-white overflow-hidden">
            {sources.map((src) => {
              const isApplied = activeSourceUrl === src.url;
              const pct = src.confidencePercent || 85;

              return (
                <div
                  key={src.id}
                  className={`flex flex-col gap-2 px-3 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isApplied ? 'bg-brand-50/45' : 'hover:bg-canvas/40'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <PlatformBadgeIcon platform={src.platform} />
                    <span className="w-20 shrink-0 text-xs font-semibold text-ink">
                      {src.platform}
                    </span>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-w-0 max-w-[210px] items-center gap-1 truncate font-mono text-[11px] text-ink-secondary hover:text-brand-700 hover:underline"
                      title={src.url}
                    >
                      <span className="truncate">{src.url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                    <span className="hidden min-w-0 flex-1 truncate text-xs text-ink lg:inline">
                      {src.title}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
                    <span
                      className={`text-xs font-semibold ${
                        pct >= 80 ? 'text-brand-700' : 'text-ink-secondary'
                      }`}
                    >
                      {pct}% совпадение
                    </span>

                    <button
                      type="button"
                      onClick={() => onUseSource(src)}
                      className={
                        isApplied
                          ? 'inline-flex items-center gap-1 rounded-md bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white'
                          : 'vt-btn-secondary py-1 px-2.5 text-[11px]'
                      }
                    >
                      {isApplied ? 'Выбран' : 'Использовать как источник'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {freeVisualLinks.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-canvas-border pt-3">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
            <ImageIcon className="h-3.5 w-3.5 text-brand-600" />
            <span>Визуальный поиск по кадру:</span>
          </span>
          {freeVisualLinks.map((lnk) => (
            <a
              key={lnk.url}
              href={lnk.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-canvas-border bg-canvas/70 px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-brand-600 hover:text-brand-700"
            >
              <span>{lnk.label}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ))}
        </div>
      )}
    </section>
  );
};
