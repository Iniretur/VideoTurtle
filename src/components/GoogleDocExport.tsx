import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FilePlus2,
  Loader2,
  Send,
} from 'lucide-react';
import type { DocFormattingConfig, OriginSourceEntry } from '../types';
import { copyFormattedDocEntryToClipboard } from '../utils/docClipboard';

interface GoogleDocExportProps {
  docIdOrUrl: string;
  googleConnected: boolean;
  oauthConfigured: boolean;
  isCreatingDoc: boolean;
  isExporting: boolean;
  canExport: boolean;
  itemTitle: string;
  description: string;
  videoUrl: string;
  isOriginalSource: boolean;
  credit: string;
  subscribers: string;
  additionalSources?: OriginSourceEntry[];
  docFormatting?: DocFormattingConfig;
  lastExportedDocUrl: string;
  lastExportedMessage: string;
  onDocIdChange: (val: string) => void;
  onCreateNewDoc: () => void;
  onExport: () => void;
  onConnectGoogle: () => void;
  onOpenSettings: () => void;
}

export const GoogleDocExport: React.FC<GoogleDocExportProps> = ({
  docIdOrUrl,
  googleConnected,
  oauthConfigured,
  isCreatingDoc,
  isExporting,
  canExport,
  itemTitle,
  description,
  videoUrl,
  isOriginalSource,
  credit,
  subscribers,
  additionalSources = [],
  docFormatting,
  lastExportedDocUrl,
  lastExportedMessage,
  onDocIdChange,
  onCreateNewDoc,
  onExport,
  onConnectGoogle,
  onOpenSettings,
}) => {
  const [copiedBlock, setCopiedBlock] = useState(false);
  const [showInlineGuide, setShowInlineGuide] = useState(false);

  const handleCopyForDocs = async () => {
    const ok = await copyFormattedDocEntryToClipboard({
      title: itemTitle.trim() || '1) Название пункта',
      description: description.trim() || '(описание)',
      url: videoUrl,
      isOriginal: isOriginalSource,
      credit,
      subscribers: subscribers.trim() || '—',
      additionalSources,
      formatting: docFormatting,
    });
    if (ok) {
      setCopiedBlock(true);
      setTimeout(() => setCopiedBlock(false), 2000);
    }
  };

  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Экспорт в Google Docs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-ink">4. Экспорт в Google Docs</h2>
          <p className="text-xs text-ink-muted">
            {googleConnected
              ? 'Вставьте ссылку на документ или создайте новый — запись добавится автоматически'
              : 'Google не подключен: можно скопировать текст вручную или подключить автоэкспорт'}
          </p>
        </div>

        <button
          id="btn-create-new-doc"
          type="button"
          onClick={onCreateNewDoc}
          disabled={!googleConnected || isCreatingDoc || isExporting}
          className="vt-btn-secondary py-1.5 px-3 text-xs"
          title={
            googleConnected
              ? 'Создать новый документ в Google Диске'
              : 'Сначала подключите аккаунт Google'
          }
        >
          {isCreatingDoc ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FilePlus2 className="h-3.5 w-3.5 text-brand-600" />
          )}
          <span>Создать новый документ</span>
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label htmlFor="field-target-doc" className="vt-label">
            Целевой Google Документ (ссылка или ID)
          </label>
          <input
            id="field-target-doc"
            type="text"
            value={docIdOrUrl}
            onChange={(e) => onDocIdChange(e.target.value)}
            placeholder="https://docs.google.com/document/d/.../edit (оставьте пустым для автосоздания)"
            className="vt-input font-mono text-xs"
          />
        </div>

        {!googleConnected && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {oauthConfigured
                  ? 'Статус: Google-аккаунт не подключен (ключи OAuth уже сохранены).'
                  : 'Статус: автоэкспорт в Google Docs пока не настроен.'}
              </span>
              <div className="flex items-center gap-2">
                {oauthConfigured ? (
                  <button
                    type="button"
                    onClick={onConnectGoogle}
                    className="rounded-md bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-950"
                  >
                    Подключить Google
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="rounded-md bg-amber-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-950"
                  >
                    Настроить в 1 клик
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowInlineGuide((v) => !v)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-900 underline"
                >
                  <span>Инструкция</span>
                  {showInlineGuide ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {showInlineGuide && (
              <ol className="mt-2.5 list-decimal space-y-1 border-t border-amber-200/80 pt-2 pl-4 text-[11px] leading-relaxed text-amber-900">
                <li>
                  Откройте <strong>console.cloud.google.com</strong> → создайте бесплатный проект → включите <strong>Google Docs API</strong> и <strong>Google Drive API</strong>.
                </li>
                <li>
                  В <strong>OAuth consent screen</strong> выберите <em>External</em> и <strong>добавьте свой Gmail в «Test users»</strong>.
                </li>
                <li>
                  В <strong>Credentials → Create OAuth client ID (Web application)</strong> добавьте Redirect URI: <code>http://localhost:3000/api/auth/google/callback</code> и скачайте JSON.
                </li>
                <li>
                  Нажмите <strong>«Настроить в 1 клик»</strong> → <strong>«Загрузить credentials.json»</strong>, затем нажмите <strong>«Подключить Google»</strong>.
                </li>
              </ol>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            id="btn-export-google-doc"
            type="button"
            onClick={onExport}
            disabled={isExporting || !canExport}
            className="vt-btn-primary flex-1 py-2.5 text-sm font-semibold"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Добавляем в Google Doc...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Добавить в Google Doc</span>
              </>
            )}
          </button>

          <button
            id="btn-copy-entry-text"
            type="button"
            onClick={handleCopyForDocs}
            disabled={!canExport}
            className="vt-btn-secondary py-2.5 px-3.5 text-xs"
            title="Скопировать отформатированный текст для ручной вставки"
          >
            {copiedBlock ? (
              <>
                <Check className="h-4 w-4 text-brand-600" />
                <span>Скопировано!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-ink-secondary" />
                <span>Копировать текст</span>
              </>
            )}
          </button>
        </div>

        {lastExportedDocUrl && (
          <div
            id="export-success-banner"
            className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-800"
          >
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-brand-900">
                  {lastExportedMessage || 'Пункт успешно добавлен в Google Документ!'}
                </p>
                <a
                  href={lastExportedDocUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-brand-700 underline hover:text-brand-900"
                >
                  <span>Открыть обновлённый Google Документ</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
