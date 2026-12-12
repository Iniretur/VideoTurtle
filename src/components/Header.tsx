import React from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  HelpCircle,
  History,
  Link2Off,
  Power,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import type { HealthResponse } from '../types';

interface HeaderProps {
  health: HealthResponse | null;
  historyCount: number;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenPatchNotes: () => void;
  onOpenHelp: (initialTab?: 'quickstart' | 'setup' | 'update' | 'troubleshooting') => void;
  onConnectGoogle: () => void;
  onDisconnectGoogle: () => void;
  onStopApp: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  health,
  historyCount,
  onOpenSettings,
  onOpenHistory,
  onOpenPatchNotes,
  onOpenHelp,
  onConnectGoogle,
  onDisconnectGoogle,
  onStopApp,
}) => {
  const versionLabel = health?.version ? `v${health.version}` : 'v1.0.7';
  const googleConnected = Boolean(health?.googleConnected);

  return (
    <header className="sticky top-0 z-30 border-b border-canvas-border bg-canvas-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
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
                <div className="flex items-center gap-1.5">
                  <a
                    id="update-available-link"
                    href={health.releaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100"
                    title="Скачать свежий архив с GitHub Releases"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5 text-amber-600" />
                    <span>Доступно обновление v{health.latestVersion}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onOpenHelp('update')}
                    className="text-xs text-amber-700 underline hover:text-amber-900"
                  >
                    Как обновить?
                  </button>
                </div>
              )}
            </div>
            <p className="hidden text-xs text-ink-muted sm:block">
              Рабочее место исследователя контента: кадры, первоисточники и экспорт в Google Docs
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {googleConnected ? (
            <div className="inline-flex items-center rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-800">
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 text-brand-600" />
              <span id="google-status-pill">Google подключен</span>
              <button
                id="btn-disconnect-google"
                type="button"
                onClick={onDisconnectGoogle}
                className="ml-2 rounded p-0.5 text-brand-700/70 transition-colors hover:bg-brand-100 hover:text-brand-800"
                title="Отключить или сменить аккаунт Google"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
              title="Авторизоваться через Google для экспорта в Google Docs"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
              <span id="google-status-pill">Подключить Google</span>
            </button>
          )}

          <button
            id="btn-open-history"
            type="button"
            onClick={onOpenHistory}
            className="vt-btn-secondary py-1.5 px-3 text-xs"
            title="История поисков и автосохранённые черновики"
          >
            <History className="h-4 w-4 text-ink-secondary" />
            <span>История</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-canvas-subtle px-1.5 py-0.2 text-[10px] font-bold text-ink">
                {historyCount}
              </span>
            )}
          </button>

          <button
            id="btn-open-help"
            type="button"
            onClick={() => onOpenHelp('quickstart')}
            className="vt-btn-secondary py-1.5 px-3 text-xs"
            title="Инструкция по настройке ключей, обновлению и решению проблем"
          >
            <HelpCircle className="h-4 w-4 text-ink-secondary" />
            <span className="hidden md:inline">Справка</span>
          </button>

          <button
            id="btn-open-settings"
            type="button"
            onClick={onOpenSettings}
            className="vt-btn-secondary py-1.5 px-3 text-xs font-semibold"
            title="Открыть настройки ключей API и параметров ИИ"
          >
            <Settings className="h-4 w-4 text-ink-secondary" />
            <span>Настройки</span>
          </button>

          <button
            id="btn-stop-app"
            type="button"
            onClick={onStopApp}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
            title="Остановить приложение и Docker-контейнер"
          >
            <Power className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Остановить</span>
          </button>
        </div>
      </div>
    </header>
  );
};
