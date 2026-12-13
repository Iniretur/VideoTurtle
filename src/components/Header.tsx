import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  HelpCircle,
  History,
  Link2Off,
  Power,
  RotateCcw,
  Settings,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { AppMascot, HealthResponse, HistoryItem } from '../types';
import type { UiStrings } from '../i18n/translations';

interface HeaderProps {
  health: HealthResponse | null;
  historyItems: HistoryItem[];
  mascot: AppMascot;
  t: UiStrings;
  onOpenSettings: () => void;
  onRestoreHistory: (item: HistoryItem) => void;
  onDeleteHistory: (id: string) => void;
  onClearHistory: () => void;
  onOpenPatchNotes: () => void;
  onOpenHelp: (initialTab?: 'quickstart' | 'setup' | 'update' | 'troubleshooting') => void;
  onConnectGoogle: () => void;
  onDisconnectGoogle: () => void;
  onStopApp: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  health,
  historyItems,
  mascot,
  t,
  onOpenSettings,
  onRestoreHistory,
  onDeleteHistory,
  onClearHistory,
  onOpenPatchNotes,
  onOpenHelp,
  onConnectGoogle,
  onDisconnectGoogle,
  onStopApp,
}) => {
  const [historyOpen, setHistoryOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setHistoryOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const versionLabel = health?.version ? `v${health.version}` : 'v1.0.9';
  const googleConnected = Boolean(health?.googleConnected);

  return (
    <header className="sticky top-0 z-30 border-b border-canvas-border bg-canvas-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Left: Logo (Turtle or Frog) + Version + Compact System Status Indicator */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            {mascot === 'frog' ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <circle cx="8.5" cy="7.5" r="2" />
                <circle cx="15.5" cy="7.5" r="2" />
                <path d="M5 14c0-3 3.1-5 7-5s7 2 7 5c0 2.8-3.1 4.5-7 4.5S5 16.8 5 14Z" />
                <path d="M9 14.5c1.5 1 4.5 1 6 0" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M12 10c-3.87 0-7 2.46-7 5.5V17h14v-1.5c0-3.04-3.13-5.5-7-5.5Z" />
                <path d="M19 15.5c1.66 0 3-.9 3-2s-1.34-2-3-2" />
                <path d="M5 15.5c-1.5 0-2.5-.67-3-1.5" />
                <path d="M8 17v2" />
                <path d="M16 17v2" />
                <path d="M9.5 10.4A5 5 0 0 1 12 10c.9 0 1.74.19 2.5.5" />
              </svg>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-ink sm:text-lg">
                VideoTurtle
              </h1>
              <button
                id="app-version-badge"
                type="button"
                onClick={onOpenPatchNotes}
                className="inline-flex items-center rounded-md border border-canvas-border bg-canvas-subtle px-2 py-0.5 font-mono text-xs font-medium text-ink-secondary transition-colors hover:border-brand-600 hover:text-brand-700"
                title="Посмотреть список изменений (Что нового)"
              >
                {versionLabel}
              </button>

              {health?.updateAvailable && health.latestVersion && (
                <a
                  id="update-available-link"
                  href={health.releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100"
                >
                  <ArrowUpCircle className="h-3 w-3 text-amber-600" />
                  <span>v{health.latestVersion}</span>
                </a>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  health ? 'bg-brand-500' : 'bg-amber-400'
                }`}
              />
              <span>{t.systemHealthy}</span>
            </div>
          </div>
        </div>

        {/* Right: Compact Search History Dropdown + Google + Help + Settings + Stop */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Compact Search History Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              id="btn-open-history"
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className="vt-btn-secondary py-1.5 px-3 text-xs"
              title="Недавние поиски и автосохранённые черновики"
            >
              <History className="h-3.5 w-3.5 text-ink-secondary" />
              <span>{t.searchHistory}</span>
              {historyItems.length > 0 && (
                <span className="rounded-full bg-canvas-subtle px-1.5 text-[10px] font-bold text-ink">
                  {historyItems.length}
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
            </button>

            {historyOpen && (
              <div className="absolute right-0 mt-1.5 w-80 sm:w-96 rounded-xl border border-canvas-border bg-white shadow-elevated z-50 overflow-hidden">
                <div className="flex items-center justify-between border-b border-canvas-border bg-canvas/60 px-3.5 py-2.5">
                  <span className="text-xs font-bold text-ink">
                    {t.recentSearches} ({historyItems.length})
                  </span>
                  {historyItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearHistory();
                        setHistoryOpen(false);
                      }}
                      className="text-[11px] font-medium text-red-600 hover:underline"
                    >
                      {t.clear}
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-canvas-border">
                  {historyItems.length === 0 ? (
                    <div className="p-5 text-center text-xs text-ink-muted">
                      {t.historyEmpty}
                    </div>
                  ) : (
                    historyItems.slice(0, 12).map((item) => {
                      const timeStr = new Date(item.updatedAt).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={item.id}
                          className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-canvas/50"
                        >
                          {item.selectedFrameUrl && (
                            <img
                              src={item.selectedFrameUrl}
                              alt=""
                              className="h-10 w-14 shrink-0 rounded border border-canvas-border object-cover bg-canvas-subtle"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-ink">
                              {item.itemTitle || item.inputUrl || 'Черновик'}
                            </p>
                            <div className="flex items-center gap-2 text-[10px] text-ink-muted">
                              <span className="inline-flex items-center gap-0.5">
                                <Clock className="h-2.5 w-2.5" />
                                {timeStr}
                              </span>
                              {item.exportedDocUrl && (
                                <span className="font-semibold text-brand-700">• В Doc</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onRestoreHistory(item);
                                setHistoryOpen(false);
                              }}
                              className="rounded-md bg-brand-50 p-1.5 text-brand-700 hover:bg-brand-100"
                              title="Восстановить"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteHistory(item.id)}
                              className="rounded-md p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-600"
                              title="Удалить"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {googleConnected ? (
            <div className="inline-flex items-center rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-800">
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-brand-600" />
              <span id="google-status-pill">{t.googleConnected}</span>
              <button
                id="btn-disconnect-google"
                type="button"
                onClick={onDisconnectGoogle}
                className="ml-1.5 rounded p-0.5 text-brand-700/70 hover:bg-brand-100 hover:text-brand-800"
                title="Отключить аккаунт Google"
                aria-label="Отключить аккаунт Google"
              >
                <Link2Off className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              id="btn-connect-google"
              type="button"
              onClick={onConnectGoogle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
              <span id="google-status-pill">{t.connectGoogle}</span>
            </button>
          )}

          <button
            id="btn-open-help"
            type="button"
            onClick={() => onOpenHelp('quickstart')}
            className="vt-btn-secondary py-1.5 px-2.5 text-xs"
            title={t.help}
          >
            <HelpCircle className="h-4 w-4 text-ink-secondary" />
            <span className="hidden md:inline">{t.help}</span>
          </button>

          <button
            id="btn-open-settings"
            type="button"
            onClick={onOpenSettings}
            className="vt-btn-secondary py-1.5 px-2.5 text-xs font-semibold"
            title={t.settings}
          >
            <Settings className="h-4 w-4 text-ink-secondary" />
            <span>{t.settings}</span>
          </button>

          <button
            id="btn-stop-app"
            type="button"
            onClick={onStopApp}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
            title={t.stop}
          >
            <Power className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.stop}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
