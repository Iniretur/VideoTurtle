import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Instagram,
  Loader2,
  Rocket,
  Search,
  Trash2,
  Video,
  Youtube,
} from 'lucide-react';
import type { FreeReverseSearchLink, RankedOriginSource } from '../types';

interface OriginResultsProps {
  sources: RankedOriginSource[];
  freeVisualLinks: FreeReverseSearchLink[];
  confirmedTitle?: string;
  isSearching: boolean;
  hasSearched: boolean;
  canFindOrigin?: boolean;
  activeSourceUrl?: string;
  selectedSourceUrls?: string[];
  onUseSource: (source: RankedOriginSource) => void;
  onFindOrigin?: () => void;
  onClearSources?: () => void;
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
  if (p === 'vimeo') {
    return <Video className="h-4 w-4 shrink-0 text-sky-500" />;
  }
  if (p === 'kickstarter' || p === 'indiegogo') {
    return <Rocket className="h-4 w-4 shrink-0 text-emerald-600" />;
  }
  return <Globe className="h-4 w-4 shrink-0 text-brand-600" />;
};

function resolvePreviewThumb(src: RankedOriginSource): string | null {
  if (src.thumbnailUrl) return src.thumbnailUrl;
  try {
    const u = new URL(src.url);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    }
    if (host.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://i.ytimg.com/vi/${v}/hqdefault.jpg`;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed') && parts[1]) {
        return `https://i.ytimg.com/vi/${parts[1]}/hqdefault.jpg`;
      }
    }
  } catch {
    // ignore invalid url
  }
  return null;
}

export const OriginResults: React.FC<OriginResultsProps> = ({
  sources,
  freeVisualLinks,
  confirmedTitle,
  isSearching,
  hasSearched,
  canFindOrigin = false,
  activeSourceUrl,
  selectedSourceUrls,
  onUseSource,
  onFindOrigin,
  onClearSources,
}) => {
  const [popupBlockedCount, setPopupBlockedCount] = useState(0);
  const topTitle = confirmedTitle || sources[0]?.title;
  const effectiveSelectedUrls =
    selectedSourceUrls && selectedSourceUrls.length > 0
      ? selectedSourceUrls
      : activeSourceUrl
        ? [activeSourceUrl]
        : [];

  return (
    <section
      className="vt-panel p-4 sm:p-5"
      aria-label="Поиск первоисточника (YouTube, Instagram, Facebook, TikTok, Vimeo, Kickstarter, Web)"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">
          2. Поиск первоисточника (YouTube, Instagram, TikTok, Vimeo, Kickstarter, Web)
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {onFindOrigin && (
            <button
              id="btn-find-origin"
              type="button"
              onClick={onFindOrigin}
              disabled={isSearching || !canFindOrigin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSearching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              <span>{isSearching ? 'Ищем...' : 'Найти первоисточник'}</span>
            </button>
          )}
          {sources.length > 0 && (
            <>
              <span className="rounded-md bg-canvas-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
                Найдено: {sources.length}
              </span>
              {effectiveSelectedUrls.length > 0 && (
                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">
                  Выбрано: {effectiveSelectedUrls.length}
                </span>
              )}
              {onClearSources && (
                <button
                  id="btn-clear-origin-sources"
                  type="button"
                  onClick={onClearSources}
                  className="inline-flex items-center gap-1 rounded-md border border-canvas-border px-2 py-0.5 text-xs font-medium text-ink-muted hover:border-red-300 hover:text-red-600"
                  title="Очистить список найденных источников"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Очистить</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {isSearching ? (
        <div className="flex items-center justify-center gap-2.5 rounded-lg border border-canvas-border bg-canvas/50 py-8 text-sm text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          <span>Ищем первоисточник на YouTube, Instagram, TikTok, Facebook, Vimeo, Kickstarter и в Web...</span>
        </div>
      ) : sources.length === 0 ? (
        <div className="rounded-lg border border-dashed border-canvas-border bg-canvas/40 px-4 py-6 text-center text-xs text-ink-muted">
          {hasSearched
            ? 'Совпадения не найдены. Попробуйте выбрать другой кадр, уточнить название или используйте бесплатный визуальный поиск ниже.'
            : 'Нажмите «Найти первоисточник» выше, чтобы вручную запустить поиск оригинального канала, соцсетей или сайта бренда.'}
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
              const selectedIdx = effectiveSelectedUrls.indexOf(src.url);
              const isApplied = selectedIdx !== -1;
              const pct = src.confidencePercent || 85;
              const thumbUrl = resolvePreviewThumb(src);

              return (
                <div
                  key={src.id}
                  className={`flex flex-col gap-2.5 px-3 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isApplied ? 'bg-brand-50/45' : 'hover:bg-canvas/40'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    {thumbUrl ? (
                      <div className="h-12 w-20 shrink-0 overflow-hidden rounded-md border border-canvas-border bg-canvas-subtle">
                        <img
                          src={thumbUrl}
                          alt={src.title}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    ) : (
                      <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-md border border-canvas-border bg-canvas-subtle">
                        <PlatformBadgeIcon platform={src.platform} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <PlatformBadgeIcon platform={src.platform} />
                        <span className="text-xs font-semibold text-ink">
                          {src.platform}
                        </span>
                        <span className="truncate text-xs text-ink-secondary">
                          {src.title}
                        </span>
                      </div>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex max-w-full items-center gap-1 truncate font-mono text-xs text-ink-muted hover:text-brand-700 hover:underline"
                        title={src.url}
                      >
                        <span className="truncate">{src.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>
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
                          ? 'inline-flex items-center gap-1 rounded-md bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white'
                          : 'vt-btn-secondary py-1 px-2.5 text-xs'
                      }
                      title={
                        isApplied
                          ? 'Нажмите, чтобы убрать этот источник из выбранных'
                          : 'Добавить источник (можно выбрать несколько)'
                      }
                    >
                      {isApplied ? `Выбран (#${selectedIdx + 1})` : 'Использовать как источник'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {freeVisualLinks.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-canvas-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary">
              <ImageIcon className="h-3.5 w-3.5 text-brand-600" />
              <span>Визуальный поиск по кадру:</span>
            </span>
            <button
              id="btn-open-all-visual-search"
              type="button"
              onClick={() => {
                let blocked = 0;
                for (const lnk of freeVisualLinks) {
                  const w = window.open(lnk.url, '_blank');
                  if (w) {
                    try {
                      w.opener = null;
                    } catch {
                      // cross-origin opener guard
                    }
                  } else {
                    blocked += 1;
                  }
                }
                setPopupBlockedCount(blocked);
              }}
              className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
              title="Открыть поиск сразу во всех сервисах в новых вкладках (разрешите всплывающие окна, если браузер заблокирует)"
            >
              <Search className="h-3 w-3" />
              <span>Открыть все сразу ({freeVisualLinks.length})</span>
            </button>
            {freeVisualLinks.map((lnk) => (
              <a
                key={lnk.url}
                href={lnk.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-canvas-border bg-canvas/70 px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-brand-600 hover:text-brand-700"
              >
                <span>{lnk.label}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>

          {popupBlockedCount > 0 && (
            <div
              id="visual-search-popup-warning"
              className="rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-950"
            >
              Браузер заблокировал {popupBlockedCount} из {freeVisualLinks.length} вкладок (встроенный блокировщик всплывающих окон оставляет только первую вкладку). Нажмите на значок заблокированного окна в адресной строке браузера → <strong>«Всегда разрешать всплывающие окна»</strong> и нажмите кнопку ещё раз, либо открывайте нужные сервисы по одному.
            </div>
          )}
        </div>
      )}
    </section>
  );
};
