import {
  DEFAULT_DOC_FORMATTING,
  type DocFormattingConfig,
  type DocLineStyle,
  type OriginSourceEntry,
} from '../types';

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
  additionalSources?: OriginSourceEntry[];
  formatting?: DocFormattingConfig;
}): Promise<boolean> {
  const fmt = params.formatting || DEFAULT_DOC_FORMATTING;
  const allSources: OriginSourceEntry[] = [
    {
      url: params.url,
      isOriginalSource: params.isOriginal,
      credit: params.credit,
      subscribers: params.subscribers,
    },
    ...(params.additionalSources || []),
  ];

  const normalizedSources = allSources.map((src) => {
    const cleanUrl = (src.url || '').trim().replace(/\s+-\s*ориг\.?$/i, '');
    const displayUrl = cleanUrl || 'https://youtu.be/...';
    const suffix = src.isOriginalSource ? ' - ориг' : '';
    const cleanCredit = (src.credit || '').trim().replace(/^credit:\s*/i, '');
    const creditLine = cleanCredit ? `credit: ${cleanCredit}` : 'credit: @unknown';
    const subscribersLine = (src.subscribers || '').trim();
    return { cleanUrl, displayUrl, suffix, creditLine, subscribersLine };
  });

  const plainLines = [params.title, params.description];
  for (const s of normalizedSources) {
    plainLines.push(`${s.displayUrl}${s.suffix}`);
    plainLines.push(s.creditLine);
    if (s.subscribersLine) {
      plainLines.push(s.subscribersLine);
    }
  }
  const plainText = plainLines.filter((l) => l !== '').join('\n');

  const hCss = toGoogleDocsSpanCss(fmt.heading);
  const dCss = toGoogleDocsSpanCss(fmt.description);
  const lCss = toGoogleDocsSpanCss(fmt.link);
  const cCss = toGoogleDocsSpanCss(fmt.credit);
  const sCss = toGoogleDocsSpanCss(fmt.subscribers);

  const sourcesHtml = normalizedSources
    .map((s, idx) => {
      const isLast = idx === normalizedSources.length - 1;
      const linkHtml = `<p style="margin:${idx > 0 ? '6pt' : '0'} 0 2pt 0;font-family:'${fmt.link.fontFamily}';font-size:${fmt.link.fontSizePt}pt;"><a href="${escapeHtml(s.cleanUrl || s.displayUrl)}" style="${lCss}"><span style="${lCss}">${escapeHtml(s.displayUrl)}</span></a>${
        s.suffix
          ? `<span style="${toGoogleDocsSpanCss({ ...fmt.link, underline: false, color: fmt.credit.color })}">${escapeHtml(s.suffix)}</span>`
          : ''
      }</p>`;
      const creditHtml = `<p style="margin:0 0 2pt 0;font-family:'${fmt.credit.fontFamily}';font-size:${fmt.credit.fontSizePt}pt;"><span style="${cCss}">${escapeHtml(s.creditLine)}</span></p>`;
      const subsHtml = s.subscribersLine
        ? `<p style="margin:0${isLast ? '' : ' 0 2pt 0'};font-family:'${fmt.subscribers.fontFamily}';font-size:${fmt.subscribers.fontSizePt}pt;"><span style="${sCss}">${escapeHtml(s.subscribersLine)}</span></p>`
        : '';
      return linkHtml + creditHtml + subsHtml;
    })
    .join('');

  const html = `<!DOCTYPE html><html><body><!--StartFragment--><div style="background-color:#ffffff;color:#000000;"><h3 style="margin:0 0 4pt 0;font-weight:${fmt.heading.bold ? '700' : '400'};font-family:'${fmt.heading.fontFamily}';font-size:${fmt.heading.fontSizePt}pt;"><span style="${hCss}">${escapeHtml(params.title)}</span></h3>${
    params.description
      ? `<p style="margin:0 0 4pt 0;font-family:'${fmt.description.fontFamily}';font-size:${fmt.description.fontSizePt}pt;"><span style="${dCss}">${escapeHtml(params.description)}</span></p>`
      : ''
  }${sourcesHtml}</div><!--EndFragment--></body></html>`;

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
