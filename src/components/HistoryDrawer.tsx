import React from 'react';
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { HistoryItem } from '../types';

interface HistoryDrawerProps {
  isOpen: boolean;
  items: HistoryItem[];
  onClose: () => void;
  onRestore: (item: HistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  items,
  onClose,
  onRestore,
  onDelete,
  onClearAll,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-drawer-title"
    >
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-elevated">
        <div className="flex items-center justify-between border-b border-canvas-border px-5 py-4">
          <div>
            <h2 id="history-drawer-title" className="text-base font-bold text-ink">
              История и автосохранения
            </h2>
            <p className="text-xs text-ink-muted">
              Все недавние поиски и правки сохраняются автоматически — можно восстановить в 1 клик
            </p>
          </div>
          <button
            id="btn-close-history"
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
            aria-label="Закрыть историю"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-canvas-border bg-canvas/50 p-8 text-center text-xs text-ink-muted">
              История пока пуста. Начните анализ видео — каждый шаг автоматически сохранится сюда.
            </div>
          ) : (
            items.map((item) => {
              const dateLabel = new Date(item.updatedAt).toLocaleString('ru-RU', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-canvas-border bg-white p-3.5 shadow-sm transition-colors hover:border-canvas-borderStrong"
                >
                  <div className="flex items-start gap-3">
                    {item.selectedFrameUrl && (
                      <img
                        src={item.selectedFrameUrl}
                        alt=""
                        className="h-14 w-20 shrink-0 rounded border border-canvas-border object-cover bg-canvas-subtle"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {dateLabel}
                        </span>
                        {item.exportedDocUrl && (
                          <span className="inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700 border border-brand-200">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            Экспортировано
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold text-ink">
                        {item.itemTitle || item.inputUrl || 'Черновик без названия'}
                      </p>
                      {item.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-ink-secondary">
                          {item.description}
                        </p>
                      )}
                      <p className="mt-1 truncate font-mono text-[11px] text-ink-muted">
                        {item.videoUrl || item.inputUrl}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-canvas-border pt-2.5">
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      className="vt-btn-ghost text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Удалить</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onRestore(item);
                        onClose();
                      }}
                      className="vt-btn-primary py-1.5 px-3 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Восстановить</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="flex items-center justify-between border-t border-canvas-border bg-canvas/60 px-5 py-3">
            <span className="text-xs text-ink-muted">Записей: {items.length}</span>
            <button
              type="button"
              onClick={onClearAll}
              className="vt-btn-ghost text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Очистить всю историю</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
