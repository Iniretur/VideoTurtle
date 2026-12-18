import { DEFAULT_DOC_FORMATTING, type DocFormattingConfig, type DocLineStyle } from '../types';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Google Docs paste sanitizer falls back to Arial if a font-family list includes
 * fallback fonts (like ", Helvetica, Arial, sans-serif") or is only on block tags.
 * Putting ONLY `'Helvetica Neue'` on inline <span> tags matches Google Docs' native clipboard HTML.
 */
function toGoogleDocsSpanCss(style: DocLineStyle): string {
  return [
    `font-family:'${style.fontFamily}'`,
    `font-size:${style.fontSizePt}pt`,
    `color:${style.color}`,
    `font-weight:${style.bold ? '700' : '400'}`,
    `font-style:${style.italic ? 'italic' : 'normal'}`,
    `text-decoration:${style.underline ? 'underline' : 'none'}`,
    'background-color:transparent',
  ].join(';');
}

export async function copyFormattedDocEntryToClipboard(params: {
  title: string;
  description: string;
  url: string;
  isOriginal: boolean;
  credit: string;
  subscribers: string;
  formatting?: DocFormattingConfig;
}): Promise<boolean> {
  const fmt = params.formatting || DEFAULT_DOC_FORMATTING;
  const cleanUrl = (params.url || '').trim().replace(/\s+-\s*ориг\.?$/i, '');
  const displayUrl = cleanUrl || 'https://youtu.be/...';
  const suffix = params.isOriginal ? ' - ориг' : '';
  const cleanCredit = (params.credit || '').trim().replace(/^credit:\s*/i, '');
  const creditLine = cleanCredit ? `credit: ${cleanCredit}` : 'credit: @unknown';

  const plainLines = [
    params.title,
    params.description,
    `${displayUrl}${suffix}`,
    creditLine,
    params.subscribers,
  ].filter((l) => l !== '');
  const plainText = plainLines.join('\n');

  const hCss = toGoogleDocsSpanCss(fmt.heading);
  const dCss = toGoogleDocsSpanCss(fmt.description);
  const lCss = toGoogleDocsSpanCss(fmt.link);
  const cCss = toGoogleDocsSpanCss(fmt.credit);
  const sCss = toGoogleDocsSpanCss(fmt.subscribers);

  const html = `<!DOCTYPE html><html><body><!--StartFragment--><div style="background-color:#ffffff;color:#000000;"><h3 style="margin:0 0 4pt 0;font-weight:${fmt.heading.bold ? '700' : '400'};font-family:'${fmt.heading.fontFamily}';font-size:${fmt.heading.fontSizePt}pt;"><span style="${hCss}">${escapeHtml(params.title)}</span></h3>${
    params.description
      ? `<p style="margin:0 0 4pt 0;font-family:'${fmt.description.fontFamily}';font-size:${fmt.description.fontSizePt}pt;"><span style="${dCss}">${escapeHtml(params.description)}</span></p>`
      : ''
  }<p style="margin:0 0 2pt 0;font-family:'${fmt.link.fontFamily}';font-size:${fmt.link.fontSizePt}pt;"><a href="${escapeHtml(cleanUrl || displayUrl)}" style="${lCss}"><span style="${lCss}">${escapeHtml(displayUrl)}</span></a>${
    suffix ? `<span style="${toGoogleDocsSpanCss({ ...fmt.link, underline: false, color: fmt.credit.color })}">${escapeHtml(suffix)}</span>` : ''
  }</p><p style="margin:0 0 2pt 0;font-family:'${fmt.credit.fontFamily}';font-size:${fmt.credit.fontSizePt}pt;"><span style="${cCss}">${escapeHtml(creditLine)}</span></p>${
    params.subscribers
      ? `<p style="margin:0;font-family:'${fmt.subscribers.fontFamily}';font-size:${fmt.subscribers.fontSizePt}pt;"><span style="${sCss}">${escapeHtml(params.subscribers)}</span></p>`
      : ''
  }</div><!--EndFragment--></body></html>`;

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(plainText);
      return true;
    }
  } catch {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(plainText);
        return true;
      }
    } catch {
      // clipboard unavailable
    }
  }
  return false;
}
