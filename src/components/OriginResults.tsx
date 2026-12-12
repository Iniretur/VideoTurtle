import React from 'react';
import {
  Award,
  CheckCircle2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Loader2,
  Users,
} from 'lucide-react';
import type { FreeReverseSearchLink, RankedOriginSource } from '../types';

interface OriginResultsProps {
  sources: RankedOriginSource[];
  freeVisualLinks: FreeReverseSearchLink[];
  isSearching: boolean;
  hasSearched: boolean;
  activeSourceUrl?: string;
  onUseSource: (source: RankedOriginSource) => void;
}

export const OriginResults: React.FC<OriginResultsProps> = ({
  sources,
  freeVisualLinks,
  isSearching,
  hasSearched,
  activeSourceUrl,
  onUseSource,
}) => {
  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Результаты поиска первоисточника">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-ink">
            2. Поиск первоисточника (бесплатно, без платных API)
          </h2>
          <p className="text-xs text-ink-muted">
            Проверяем ссылки из описания, официальный поиск YouTube и открытые источники
          </p>
        </div>
        {sources.length > 0 && (
          <span className="rounded-md bg-canvas-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
            Найдено: {sources.length}
          </span>
        )}
      </div>

      {isSearching ? (
        <div className="flex items-center justify-center gap-2.5 rounded-lg border border-canvas-border bg-canvas/50 py-8 text-sm text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          <span>Ищем официальный канал бренда и первоисточник...</span>
        </div>
      ) : sources.length === 0 ? (
        <div className="rounded-lg border border-dashed border-canvas-border bg-canvas/40 px-4 py-6 text-center text-xs text-ink-muted">
          {hasSearched
            ? 'Автоматически точные первоисточники не найдены. Воспользуйтесь бесплатным визуальным поиском ниже (Google Lens / Яндекс Картинки) или вставьте данные вручную.'
            : 'Выберите кадр выше и нажмите «Найти первоисточник», чтобы определить оригинальный канал бренда или автора.'}
        </div>
      ) : (
        <div className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1">
          {sources.map((src) => {
            const isApplied = activeSourceUrl === src.url;
            const isWarningBadge = src.badgeRu === 'Возможный перезалив';

            return (
              <div
                key={src.id}
                className={`flex flex-col justify-between gap-3 rounded-lg border p-3 transition-colors sm:flex-row sm:items-center ${
                  isApplied
                    ? 'border-brand-600 bg-brand-50/40'
                    : src.isOfficial
                      ? 'border-brand-200 bg-white hover:border-brand-500/60'
                      : 'border-canvas-border bg-white hover:border-canvas-borderStrong'
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  {src.thumbnailUrl ? (
                    <img
                      src={src.thumbnailUrl}
                      alt=""
                      className="hidden h-12 w-16 shrink-0 rounded border border-canvas-border object-cover sm:block"
                      loading="lazy"
                    />
                  ) : (
                    <div className="hidden h-12 w-16 shrink-0 items-center justify-center rounded border border-canvas-border bg-canvas-subtle text-ink-muted sm:flex">
                      <Globe className="h-4 w-4" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                          isWarningBadge
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : src.isOfficial
                              ? 'bg-brand-50 text-brand-700 border border-brand-200'
                              : 'bg-canvas-subtle text-ink-secondary'
                        }`}
                      >
                        {src.isOfficial && <Award className="h-3 w-3 text-brand-600" />}
                        {src.badgeRu}
                      </span>

                      <span className="text-xs font-medium text-ink-secondary">
                        {src.credit}
                      </span>

                      {src.subscribersFormatted && (
                        <span className="inline-flex items-center gap-1 rounded bg-canvas-subtle px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                          <Users className="h-3 w-3" />
                          {src.subscribersFormatted}
                        </span>
                      )}

                      {src.foundVia && (
                        <span className="text-[10px] text-ink-muted">
                          • {src.foundVia}
                        </span>
                      )}
                    </div>

                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group inline-flex max-w-full items-center gap-1 text-sm font-semibold text-ink hover:text-brand-700"
                      title={src.url}
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted group-hover:text-brand-600" />
                    </a>

                    <p className="truncate text-xs text-ink-muted">{src.url}</p>
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onUseSource(src)}
                    className={
                      isApplied
                        ? 'inline-flex items-center gap-1.5 rounded-lg border border-brand-600 bg-brand-600 px-3 py-1.5 text-xs font-medium text-white'
                        : 'vt-btn-secondary py-1.5 px-3 text-xs'
                    }
                  >
                    {isApplied ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Выбран источником</span>
                      </>
                    ) : (
                      <span>Использовать как источник</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Free 1-Click Visual Reverse Image Search Links */}
      {freeVisualLinks.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-canvas-border pt-3">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary">
            <ImageIcon className="h-3.5 w-3.5 text-brand-600" />
            <span>Визуально по кадру (бесплатно в браузере):</span>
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
