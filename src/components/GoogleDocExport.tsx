import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  Loader2,
  Send,
} from 'lucide-react';

interface GoogleDocExportProps {
  docIdOrUrl: string;
  googleConnected: boolean;
  isCreatingDoc: boolean;
  isExporting: boolean;
  canExport: boolean;
  lastExportedDocUrl: string;
  lastExportedMessage: string;
  onDocIdChange: (val: string) => void;
  onCreateNewDoc: () => void;
  onExport: () => void;
  onConnectGoogle: () => void;
}

export const GoogleDocExport: React.FC<GoogleDocExportProps> = ({
  docIdOrUrl,
  googleConnected,
  isCreatingDoc,
  isExporting,
  canExport,
  lastExportedDocUrl,
  lastExportedMessage,
  onDocIdChange,
  onCreateNewDoc,
  onExport,
  onConnectGoogle,
}) => {
  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Экспорт в Google Docs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-ink">4. Экспорт в Google Docs</h2>
          <p className="text-xs text-ink-muted">
            Вставьте ссылку или ID документа (запоминается автоматически) либо создайте новый
          </p>
        </div>

        <button
          id="btn-create-new-doc"
          type="button"
          onClick={onCreateNewDoc}
          disabled={isCreatingDoc || isExporting}
          className="vt-btn-secondary py-1.5 px-3 text-xs"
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <span>
              Для записи в Google Docs подключите свой аккаунт Google (требуется один раз).
            </span>
            <button
              type="button"
              onClick={onConnectGoogle}
              className="font-semibold text-amber-950 underline hover:no-underline"
            >
              Подключить Google
            </button>
          </div>
        )}

        <button
          id="btn-export-google-doc"
          type="button"
          onClick={onExport}
          disabled={isExporting || !canExport}
          className="vt-btn-primary w-full py-3 text-sm font-semibold"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Добавляем запись и скриншот в Google Doc...</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>Добавить в Google Doc</span>
            </>
          )}
        </button>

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
