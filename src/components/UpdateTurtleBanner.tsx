import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import type { UpdateStatus } from '../types';

interface UpdateTurtleBannerProps {
  latestVersion: string;
  releaseUrl: string;
  releaseNotes?: string;
  updateStatus: UpdateStatus;
  onDownload: () => void;
  onInstall: () => void;
  onDismiss: () => void;
}

function formatRussianChangelog(rawNotes?: string): string[] {
  if (!rawNotes || !rawNotes.trim()) {
    return [
      'Улучшена стабильность работы и добавлены исправления ошибок.',
    ];
  }

  const lines = rawNotes
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- ') || l.startsWith('* ') || /^\d+\./.test(l))
    .map((l) => l.replace(/^[-*]\s+|\d+\.\s+/, '').trim())
    .filter(Boolean);

  // Prefer lines containing Cyrillic if release notes are bilingual
  const ruLines = lines.filter((l) => /[а-яА-ЯёЁ]/.test(l));
  const selected = ruLines.length > 0 ? ruLines : lines;
  if (selected.length === 0) {
    return [rawNotes.slice(0, 180).trim()];
  }
  return selected.slice(0, 5);
}

export const UpdateTurtleBanner: React.FC<UpdateTurtleBannerProps> = ({
  latestVersion,
  releaseUrl,
  releaseNotes,
  updateStatus,
  onDownload,
  onInstall,
  onDismiss,
}) => {
  const [expanded, setExpanded] = useState(true);
  const changelogLines = formatRussianChangelog(releaseNotes);

  return (
    <div
      id="update-turtle-banner"
      className="fixed bottom-4 right-4 z-40 flex max-w-sm flex-col items-end gap-2 animate-turtle-crawl"
      role="status"
      aria-live="polite"
    >
      {/* Expandable Russian Update Card */}
      {expanded && (
        <div className="w-80 sm:w-96 rounded-2xl border border-brand-200 bg-white p-4 shadow-elevated">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center rounded-md bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-700 border border-brand-200">
                Новая версия v{latestVersion}
              </span>
              <h3 className="mt-1 text-sm font-bold text-ink">
                Доступно обновление VideoTurtle!
              </h3>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-lg p-1 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
              aria-label="Скрыть уведомление об обновлении"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 rounded-lg border border-canvas-border bg-canvas/55 p-2.5">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Список изменений:
            </p>
            <ul className="list-disc space-y-1 pl-4 text-xs text-ink-secondary">
              {changelogLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          {updateStatus.state === 'downloading' && (
            <div className="mt-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-brand-700">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Скачиваем обновление в фоне...
                </span>
                <span>{updateStatus.progressPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-canvas-subtle">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all duration-300"
                  style={{ width: `${updateStatus.progressPercent}%` }}
                />
              </div>
            </div>
          )}

          {updateStatus.state === 'error' && updateStatus.error && (
            <p className="mt-2.5 rounded-md bg-red-50 px-2.5 py-1.5 text-xs text-red-700 border border-red-200">
              {updateStatus.error}
            </p>
          )}

          {updateStatus.state === 'installed' && (
            <div className="mt-3 space-y-2 rounded-lg border border-brand-200 bg-brand-50 p-2.5 text-xs text-brand-900">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-brand-600" />
                <span>Обновление v{latestVersion} установлено!</span>
              </div>
              <button
                id="btn-reload-after-update"
                type="button"
                onClick={() => window.location.reload()}
                className="vt-btn-primary w-full py-1.5 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Перезагрузить страницу</span>
              </button>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {(updateStatus.state === 'idle' || updateStatus.state === 'error') && (
              <button
                id="btn-download-update"
                type="button"
                onClick={onDownload}
                className="vt-btn-primary flex-1 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Скачать обновление</span>
              </button>
            )}

            {updateStatus.state === 'ready' && (
              <button
                id="btn-install-update"
                type="button"
                onClick={onInstall}
                className="vt-btn-primary flex-1 py-2 text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Установить новую версию</span>
              </button>
            )}

            {updateStatus.state === 'installing' && (
              <button
                type="button"
                disabled
                className="vt-btn-primary flex-1 py-2 text-xs"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Установка...</span>
              </button>
            )}

            <a
              href={releaseUrl}
              target="_blank"
              rel="noreferrer"
              className="vt-btn-secondary py-2 px-2.5 text-xs"
              title="Открыть страницу релиза на GitHub"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Animated Turtle Mascot carrying a Waving Flag */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="group flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1.5 shadow-elevated transition-transform hover:scale-105"
        title="Нажмите, чтобы открыть или свернуть уведомление об обновлении"
      >
        <svg
          width="66"
          height="42"
          viewBox="0 0 66 42"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Waving Flag on the Turtle's Shell */}
          <g className="animate-flag-wave">
            <line x1="28" y1="16" x2="28" y2="2" stroke="#146C54" strokeWidth="2" strokeLinecap="round" />
            <path d="M29 3H58L53 8.5L58 14H29V3Z" fill="#146C54" />
            <text
              x="32"
              y="10.8"
              fill="#FFFFFF"
              fontSize="7"
              fontWeight="700"
              fontFamily="monospace"
            >
              v{latestVersion}
            </text>
          </g>
          {/* Turtle Legs */}
          <rect x="17" y="32" width="5" height="6" rx="2.5" fill="#1C8568" />
          <rect x="33" y="32" width="5" height="6" rx="2.5" fill="#1C8568" />
          {/* Turtle Tail */}
          <path d="M41 29L47 30L42 33Z" fill="#1C8568" />
          {/* Turtle Head (facing left, crawling in from right edge) */}
          <circle cx="11" cy="25" r="5.5" fill="#1C8568" />
          <circle cx="9.5" cy="24" r="1.1" fill="#FFFFFF" />
          {/* Turtle Shell */}
          <path
            d="M15 30C15 20.6 21.5 14 29 14C36.5 14 43 20.6 43 30H15Z"
            fill="#146C54"
          />
          <path
            d="M21 28C21 22.5 24.5 18.5 29 18.5C33.5 18.5 37 22.5 37 28"
            stroke="#A8D7C9"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>

        <span className="text-xs font-bold text-brand-700">
          Обновление v{latestVersion}
        </span>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-ink-muted" />
        )}
      </button>
    </div>
  );
};
