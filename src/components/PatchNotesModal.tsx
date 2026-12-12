import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { PATCH_NOTES } from '../data/patchNotes';

interface PatchNotesModalProps {
  isOpen: boolean;
  currentVersion: string;
  onClose: () => void;
}

export const PatchNotesModal: React.FC<PatchNotesModalProps> = ({
  isOpen,
  currentVersion,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="patch-notes-title"
    >
      <div className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-elevated">
        <div className="flex items-center justify-between border-b border-canvas-border px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 id="patch-notes-title" className="text-base font-bold text-ink">
                Что нового в VideoTurtle v{currentVersion}
              </h2>
              <p className="text-xs text-ink-muted">
                Краткий список последних изменений
              </p>
            </div>
          </div>

          <button
            id="btn-close-patch-notes"
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
            aria-label="Закрыть список изменений"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {PATCH_NOTES.map((rel, idx) => {
            const isCurrent = rel.version === currentVersion || idx === 0;
            return (
              <div
                key={rel.version}
                className={`rounded-xl border p-3.5 ${
                  isCurrent
                    ? 'border-brand-200 bg-brand-50/40'
                    : 'border-canvas-border bg-canvas/30'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-ink">
                    v{rel.version}
                    {isCurrent && (
                      <span className="ml-2 rounded bg-brand-600 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-white">
                        Текущая
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-ink-muted">{rel.date}</span>
                </div>
                <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-secondary">
                  {rel.changes.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end border-t border-canvas-border bg-canvas/60 px-5 py-3">
          <button
            id="btn-ack-patch-notes"
            type="button"
            onClick={onClose}
            className="vt-btn-primary py-1.5 px-4 text-xs"
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
};
