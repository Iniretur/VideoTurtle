import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { HOTKEYS_LIST } from '../data/hotkeys';

interface HotkeysModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HotkeysModal: React.FC<HotkeysModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      id="hotkeys-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hotkeys-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="hotkeys-modal"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-canvas-border bg-white shadow-elevated"
      >
        <div className="flex items-center justify-between border-b border-canvas-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-brand-600" />
            <div>
              <h2 id="hotkeys-modal-title" className="text-sm font-bold text-ink">
                Горячие клавиши VideoTurtle
              </h2>
              <p className="text-[11px] text-ink-muted">
                Нажмите <kbd className="rounded border border-canvas-border bg-canvas-subtle px-1.5 py-0.5 font-mono text-[10px]">/</kbd> в любой момент (вне поля ввода), чтобы открыть или закрыть это меню
              </p>
            </div>
          </div>
          <button
            id="btn-close-hotkeys"
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
            aria-label="Закрыть горячие клавиши"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] divide-y divide-canvas-border overflow-y-auto px-5 py-2">
          {HOTKEYS_LIST.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-4 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink">{item.label}</p>
                <p className="text-[11px] text-ink-secondary">{item.description}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {item.keys.map((k, idx) => (
                  <React.Fragment key={k}>
                    {idx > 0 && <span className="text-[10px] text-ink-muted">+</span>}
                    <kbd className="inline-flex min-w-[26px] items-center justify-center rounded-lg border border-canvas-borderStrong bg-canvas-subtle px-2 py-1 font-mono text-[11px] font-semibold text-ink shadow-sm">
                      {k}
                    </kbd>
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
