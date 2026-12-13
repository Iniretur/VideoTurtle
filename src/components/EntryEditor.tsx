import React, { useMemo, useState } from 'react';
import { Check, Copy, FileText, Loader2, RefreshCw } from 'lucide-react';
import {
  DEFAULT_DOC_FORMATTING,
  type DocFormattingConfig,
  type DocLineStyle,
} from '../types';

interface EntryEditorProps {
  itemTitle: string;
  description: string;
  videoUrl: string;
  isOriginalSource: boolean;
  credit: string;
  subscribers: string;
  selectedFrameUrls: string[];
  isGeneratingDesc: boolean;
  docFormatting?: DocFormattingConfig;
  onItemTitleChange: (val: string) => void;
  onDescriptionChange: (val: string) => void;
  onVideoUrlChange: (val: string) => void;
  onIsOriginalChange: (val: boolean) => void;
  onCreditChange: (val: string) => void;
  onSubscribersChange: (val: string) => void;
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

function toInlineCss(style: DocLineStyle): string {
  return `color:${style.color};font-family:'${style.fontFamily}',Helvetica,Arial,sans-serif;font-size:${style.fontSizePt}pt;font-weight:${style.bold ? 'bold' : 'normal'};font-style:${style.italic ? 'italic' : 'normal'};text-decoration:${style.underline ? 'underline' : 'none'};background-color:transparent;`;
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

const CopyPreviewButton: React.FC<{
  title: string;
  description: string;
  url: string;
  isOriginal: boolean;
  credit: string;
  subscribers: string;
  fmt: DocFormattingConfig;
}> = ({ title, description, url, isOriginal, credit, subscribers, fmt }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const linkLine = `${url || 'https://youtu.be/...'}${isOriginal ? ' - ориг' : ''}`;
    const plainLines = [
      title,
      description,
      linkLine,
      `credit: ${credit}`,
      subscribers,
    ].filter((l) => l !== '');
    const plainText = plainLines.join('\n');

    const escapeHtml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const html = `
      <div style="color:#000000;background-color:#ffffff;line-height:1.45;">
        <h3 style="${toInlineCss(fmt.heading)}margin:0 0 4px 0;">${escapeHtml(title)}</h3>
        ${description ? `<p style="${toInlineCss(fmt.description)}margin:0 0 4px 0;">${escapeHtml(description)}</p>` : ''}
        <p style="${toInlineCss(fmt.link)}margin:0 0 2px 0;"><a href="${escapeHtml(url || '')}" style="color:${fmt.link.color};text-decoration:${fmt.link.underline ? 'underline' : 'none'};">${escapeHtml(url || 'https://youtu.be/...')}</a>${isOriginal ? ' - ориг' : ''}</p>
        <p style="${toInlineCss(fmt.credit)}margin:0 0 2px 0;">credit: ${escapeHtml(credit)}</p>
        <p style="${toInlineCss(fmt.subscribers)}margin:0;">${escapeHtml(subscribers)}</p>
      </div>
    `.trim();

    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plainText], { type: 'text/plain' }),
        });
        await navigator.clipboard.write([item]);
      } else {
        await navigator.clipboard.writeText(plainText);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      try {
        await navigator.clipboard.writeText(plainText);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // clipboard unavailable
      }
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
  selectedFrameUrls,
  isGeneratingDesc,
  docFormatting = DEFAULT_DOC_FORMATTING,
  onItemTitleChange,
  onDescriptionChange,
  onVideoUrlChange,
  onIsOriginalChange,
  onCreditChange,
  onSubscribersChange,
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

          <textarea
            id="field-description"
            rows={4}
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            placeholder="Краткое описание простым языком (до 2 предложений): что за устройство, что делает, главная фишка и отличие от аналогов."
            className="vt-input resize-y leading-relaxed"
          />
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
