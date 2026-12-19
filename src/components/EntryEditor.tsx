import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, FileText, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import {
  DEFAULT_DOC_FORMATTING,
  type DocFormattingConfig,
  type DocLineStyle,
  type OriginSourceEntry,
} from '../types';
import { copyFormattedDocEntryToClipboard } from '../utils/docClipboard';

interface EntryEditorProps {
  itemTitle: string;
  description: string;
  videoUrl: string;
  isOriginalSource: boolean;
  credit: string;
  subscribers: string;
  additionalSources?: OriginSourceEntry[];
  selectedFrameUrls: string[];
  isGeneratingDesc: boolean;
  docFormatting?: DocFormattingConfig;
  onItemTitleChange: (val: string) => void;
  onDescriptionChange: (val: string) => void;
  onVideoUrlChange: (val: string) => void;
  onIsOriginalChange: (val: boolean) => void;
  onCreditChange: (val: string) => void;
  onSubscribersChange: (val: string) => void;
  onUpdateAdditionalSource?: (index: number, patch: Partial<OriginSourceEntry>) => void;
  onRemoveAdditionalSource?: (index: number) => void;
  onRegenerateDescription: () => void;
}

function countApproxSentences(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const protectedDecimals = cleaned.replace(/(\d)\.(\d)/g, '$1_$2');
  const parts = protectedDecimals
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length;
}

function toReactStyle(style: DocLineStyle): React.CSSProperties {
  return {
    color: style.color,
    fontFamily: `"${style.fontFamily}", Helvetica, Arial, sans-serif`,
    fontSize: `${style.fontSizePt}pt`,
    fontWeight: style.bold ? 700 : 400,
    fontStyle: style.italic ? 'italic' : 'normal',
    textDecoration: style.underline ? 'underline' : 'none',
    backgroundColor: 'transparent',
  };
}

const DescriptionTextarea: React.FC<{
  description: string;
  minHeightPx: number;
  maxHeightPx: number;
  onDescriptionChange: (val: string) => void;
}> = ({ description, minHeightPx, maxHeightPx, onDescriptionChange }) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(maxHeightPx, Math.max(minHeightPx, el.scrollHeight));
    el.style.height = `${nextHeight}px`;
  }, [description, minHeightPx, maxHeightPx]);

  return (
    <textarea
      ref={ref}
      id="field-description"
      rows={2}
      value={description}
      onChange={(e) => onDescriptionChange(e.target.value)}
      placeholder="Краткое описание простым языком (до 2 предложений): что за устройство, что делает, главная фишка и отличие от аналогов."
      style={{ minHeight: `${minHeightPx}px`, maxHeight: `${maxHeightPx}px` }}
      className="vt-input resize-y overflow-y-auto leading-relaxed"
    />
  );
};

const CopyPreviewButton: React.FC<{
  title: string;
  description: string;
  url: string;
  isOriginal: boolean;
  credit: string;
  subscribers: string;
  additionalSources?: OriginSourceEntry[];
  fmt: DocFormattingConfig;
}> = ({ title, description, url, isOriginal, credit, subscribers, additionalSources, fmt }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyFormattedDocEntryToClipboard({
      title,
      description,
      url,
      isOriginal,
      credit,
      subscribers,
      additionalSources,
      formatting: fmt,
    });
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      id="btn-copy-doc-preview"
      type="button"
      onClick={handleCopy}
      className="vt-btn-secondary py-1 px-2.5 text-[11px]"
      title="Скопировать блок с настроенным форматированием для вставки в Google Docs"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-brand-600" />
          <span>Скопировано!</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3 text-ink-secondary" />
          <span>Копировать в буфер</span>
        </>
      )}
    </button>
  );
};

export const EntryEditor: React.FC<EntryEditorProps> = ({
  itemTitle,
  description,
  videoUrl,
  isOriginalSource,
  credit,
  subscribers,
  additionalSources = [],
  selectedFrameUrls,
  isGeneratingDesc,
  docFormatting = DEFAULT_DOC_FORMATTING,
  onItemTitleChange,
  onDescriptionChange,
  onVideoUrlChange,
  onIsOriginalChange,
  onCreditChange,
  onSubscribersChange,
  onUpdateAdditionalSource,
  onRemoveAdditionalSource,
  onRegenerateDescription,
}) => {
  const sentenceCount = useMemo(() => countApproxSentences(description), [description]);
  const cleanCreditPreview = credit.trim().replace(/^credit:\s*/i, '') || '@name / YouTube';
  const cleanUrlPreview = videoUrl.trim().replace(/\s+-\s*ориг\.?$/i, '');

  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Редактор карточки пункта">
      <div className="mb-4">
        <h2 className="text-sm font-bold text-ink">
          3. Редактирование записи перед экспортом
        </h2>
        <p className="text-xs text-ink-muted">
          Все поля можно свободно поправить вручную — в документ отправится именно этот текст
        </p>
      </div>

      <div className="space-y-3.5">
        {/* Item Number / Title */}
        <div>
          <label htmlFor="field-item-title" className="vt-label">
            Номер и название пункта
          </label>
          <input
            id="field-item-title"
            type="text"
            value={itemTitle}
            onChange={(e) => onItemTitleChange(e.target.value)}
            placeholder="1) Название устройства или продукта"
            className="vt-input font-medium"
          />
        </div>

        {/* AI Description + Regenerate */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor="field-description" className="vt-label mb-0">
              Описание (макс. 2 предложения)
            </label>
            <div className="flex items-center gap-2">
              {description.trim() && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    sentenceCount > 2
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-canvas-subtle text-ink-secondary'
                  }`}
                  title="При экспорте в Google Docs автоматически оставляются максимум 2 предложения"
                >
                  {sentenceCount} / 2 предл.
                </span>
              )}
              <button
                id="btn-regenerate-description"
                type="button"
                onClick={onRegenerateDescription}
                disabled={isGeneratingDesc}
                className="vt-btn-ghost text-brand-700 hover:bg-brand-50 hover:text-brand-800"
              >
                {isGeneratingDesc ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>Перегенерировать</span>
              </button>
            </div>
          </div>

          {(() => {
            const explicitLines = description.split(/\r?\n/);
            const approxLines = explicitLines.reduce(
              (sum, line) => sum + Math.max(1, Math.ceil(line.length / 60)),
              0
            );
            const clampedLines = Math.max(2, approxLines);
            const minHeightPx = 72;
            const maxHeightPx = Math.min(360, Math.max(92, clampedLines * 24 + 40));
            return (
              <DescriptionTextarea
                description={description}
                minHeightPx={minHeightPx}
                maxHeightPx={maxHeightPx}
                onDescriptionChange={onDescriptionChange}
              />
            );
          })()}
        </div>

        {/* Video / Timestamp URL + - ориг toggle */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="field-video-url" className="vt-label mb-0">
              Ссылка с таймкодом
            </label>
            <label
              htmlFor="checkbox-orig-suffix"
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-secondary select-none"
            >
              <input
                id="checkbox-orig-suffix"
                type="checkbox"
                checked={isOriginalSource}
                onChange={(e) => onIsOriginalChange(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-canvas-borderStrong text-brand-600 focus:ring-brand-600"
              />
              <span>Добавить суффикс «- ориг»</span>
            </label>
          </div>

          <input
            id="field-video-url"
            type="text"
            value={videoUrl}
            onChange={(e) => onVideoUrlChange(e.target.value)}
            placeholder="https://youtu.be/...?t=84"
            className="vt-input font-mono text-xs"
          />
        </div>

        {/* Credit & Subscribers */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="field-credit" className="vt-label">
              Автор / Источник
            </label>
            <input
              id="field-credit"
              type="text"
              value={credit}
              onChange={(e) => onCreditChange(e.target.value)}
              placeholder="@name / YouTube"
              className="vt-input"
            />
          </div>

          <div>
            <label htmlFor="field-subscribers" className="vt-label">
              Подписчики
            </label>
            <input
              id="field-subscribers"
              type="text"
              value={subscribers}
              onChange={(e) => onSubscribersChange(e.target.value)}
              placeholder="250K подписчиков"
              className="vt-input"
            />
          </div>
        </div>

        {/* Additional Selected Sources (#2, #3, ...) */}
        {additionalSources.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {additionalSources.map((src, idx) => (
              <div
                key={`${src.url}-${idx}`}
                className="rounded-lg border border-canvas-border bg-canvas/50 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    Дополнительный источник #{idx + 2}
                  </span>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-ink-secondary select-none">
                      <input
                        type="checkbox"
                        checked={src.isOriginalSource}
                        onChange={(e) =>
                          onUpdateAdditionalSource?.(idx, {
                            isOriginalSource: e.target.checked,
                          })
                        }
                        className="h-3.5 w-3.5 rounded border-canvas-borderStrong text-brand-600 focus:ring-brand-600"
                      />
                      <span>- ориг</span>
                    </label>
                    {onRemoveAdditionalSource && (
                      <button
                        type="button"
                        onClick={() => onRemoveAdditionalSource(idx)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-red-600"
                        title="Убрать дополнительный источник"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Убрать</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={src.url}
                  onChange={(e) =>
                    onUpdateAdditionalSource?.(idx, { url: e.target.value })
                  }
                  placeholder="https://..."
                  className="vt-input font-mono text-xs"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={src.credit}
                    onChange={(e) =>
                      onUpdateAdditionalSource?.(idx, { credit: e.target.value })
                    }
                    placeholder="@name / Service"
                    className="vt-input text-xs"
                  />
                  <input
                    type="text"
                    value={src.subscribers}
                    onChange={(e) =>
                      onUpdateAdditionalSource?.(idx, { subscribers: e.target.value })
                    }
                    placeholder="Подписчики"
                    className="vt-input text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Live Google Doc Preview */}
        <div className="pt-2">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <FileText className="h-3.5 w-3.5 text-brand-600" />
              <span>Предпросмотр блока в Google Docs</span>
            </div>
            <CopyPreviewButton
              title={itemTitle.trim() || '1) Название пункта'}
              description={description.trim()}
              url={cleanUrlPreview}
              isOriginal={isOriginalSource}
              credit={cleanCreditPreview}
              subscribers={subscribers.trim() || '000K подписчиков'}
              additionalSources={additionalSources}
              fmt={docFormatting}
            />
          </div>
          <div
            className="vt-docs-preview rounded-lg border border-canvas-border p-3.5 leading-relaxed"
            style={{
              backgroundColor: '#ffffff',
              color: '#000000',
              fontFamily: `"${docFormatting.description.fontFamily}", Helvetica, Arial, sans-serif`,
              fontSize: `${docFormatting.description.fontSizePt}pt`,
              fontWeight: 400,
            }}
          >
            <p style={toReactStyle(docFormatting.heading)}>
              {itemTitle.trim() || '1) Название пункта'}
            </p>
            <p className="mt-1" style={toReactStyle(docFormatting.description)}>
              {description.trim() || '(Здесь появится краткое описание продукта до 2 предложений)'}
            </p>
            <p className="mt-1 break-all" style={toReactStyle(docFormatting.link)}>
              <span
                className="vt-docs-link"
                style={{
                  color: docFormatting.link.color,
                  textDecoration: docFormatting.link.underline ? 'underline' : 'none',
                }}
              >
                {cleanUrlPreview || 'https://youtu.be/...'}
              </span>
              {isOriginalSource ? ' - ориг' : ''}
            </p>
            <p className="mt-0.5" style={toReactStyle(docFormatting.credit)}>
              credit: {cleanCreditPreview}
            </p>
            <p style={toReactStyle(docFormatting.subscribers)}>
              {subscribers.trim() || '000K подписчиков'}
            </p>

            {additionalSources.map((src, idx) => {
              const extraCleanUrl = src.url.trim().replace(/\s+-\s*ориг\.?$/i, '');
              const extraCleanCredit =
                src.credit.trim().replace(/^credit:\s*/i, '') || '@name / Service';
              const extraSubs = src.subscribers.trim() || '—';

              return (
                <React.Fragment key={`preview-extra-${src.url}-${idx}`}>
                  <p className="mt-1.5 break-all" style={toReactStyle(docFormatting.link)}>
                    <span
                      className="vt-docs-link"
                      style={{
                        color: docFormatting.link.color,
                        textDecoration: docFormatting.link.underline ? 'underline' : 'none',
                      }}
                    >
                      {extraCleanUrl || 'https://...'}
                    </span>
                    {src.isOriginalSource ? ' - ориг' : ''}
                  </p>
                  <p className="mt-0.5" style={toReactStyle(docFormatting.credit)}>
                    credit: {extraCleanCredit}
                  </p>
                  <p style={toReactStyle(docFormatting.subscribers)}>
                    {extraSubs}
                  </p>
                </React.Fragment>
              );
            })}

            {selectedFrameUrls.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {selectedFrameUrls.slice(0, 2).map((frameUrl, idx) => (
                  <div
                    key={`${frameUrl}-${idx}`}
                    className="overflow-hidden rounded border border-canvas-border bg-white max-w-[190px]"
                  >
                    <img
                      src={frameUrl}
                      alt={`Выбранный скриншот ${idx + 1} для экспорта`}
                      className="h-auto w-full object-contain"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
