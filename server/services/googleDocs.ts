import fs from 'node:fs';
import { Readable } from 'node:stream';
import { google, docs_v1 } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import {
  DEFAULT_DOC_FORMATTING,
  DocFormattingConfig,
  DocLineStyle,
  extractGoogleDocId,
} from '../config.js';
import { validateAndClampDescription } from './geminiService.js';
import { resolveLocalUploadPath } from './originFinder.js';
import { FetchLike } from './videoAnalyzer.js';

export const MAX_DOC_IMAGE_WIDTH_PT = 450;

export interface DocExportImage {
  uri: string;
  widthPt?: number;
  heightPt?: number;
}

export interface DocExportSource {
  videoUrl: string;
  isOriginalSource?: boolean;
  credit: string;
  subscribers: string;
}

export interface DocExportEntry {
  itemTitle: string;
  itemNumber?: number;
  description: string;
  videoUrl: string;
  isOriginalSource?: boolean;
  credit: string;
  subscribers: string;
  sources?: DocExportSource[];
  imageUri?: string;
  imageWidthPt?: number;
  imageHeightPt?: number;
  images?: DocExportImage[];
  docFormatting?: DocFormattingConfig;
}

export interface ImageDimensions {
  width: number;
  height: number;
}

/**
 * Lightweight binary header inspector for PNG, JPEG, and WebP buffers
 * so aspect ratio is preserved in Google Docs without native C++ dependencies.
 */
export function readImageDimensions(buf: Buffer): ImageDimensions | null {
  if (!buf || buf.length < 24) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR width (16..19), height (20..23)
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width > 0 && height > 0) return { width, height };
  }

  // JPEG: FF D8 ... scan for SOF0..SOF3 / SOF5..SOF15 markers
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      if (marker === 0xff) {
        offset++;
        continue;
      }
      // Standalone markers without length
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const blockLen = buf.readUInt16BE(offset + 2);
      if (blockLen < 2) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 8 < buf.length) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        if (width > 0 && height > 0) return { width, height };
      }
      offset += 2 + blockLen;
    }
  }

  // WebP: RIFF....WEBP
  if (
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunkType = buf.toString('ascii', 12, 16);
    if (chunkType === 'VP8 ' && buf.length >= 30) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkType === 'VP8L' && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0) return { width, height };
    } else if (chunkType === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      if (width > 0 && height > 0) return { width, height };
    }
  }

  return null;
}

export function calculateScaledDocDimensionsPt(
  dims: ImageDimensions | null,
  maxWidthPt: number = MAX_DOC_IMAGE_WIDTH_PT
): { widthPt: number; heightPt?: number } {
  if (!dims || dims.width <= 0 || dims.height <= 0) {
    return { widthPt: maxWidthPt };
  }
  const widthPt = maxWidthPt;
  const heightPt = Math.max(40, Math.round((dims.height / dims.width) * widthPt));
  return { widthPt, heightPt };
}

export function formatNumberedHeadingTitle(
  rawTitle: string,
  fallbackNumber: number = 1
): string {
  const trimmed = rawTitle.trim() || 'Без названия';
  // If user already started with "1) ..." or "1. ...", normalize to "N) Название"
  const existingMatch = trimmed.match(/^(\d+)\s*[).]\s*(.+)$/);
  if (existingMatch) {
    return `${existingMatch[1]}) ${existingMatch[2].trim()}`;
  }
  return `${fallbackNumber}) ${trimmed}`;
}

export function detectNextItemNumberFromDoc(doc: docs_v1.Schema$Document): number {
  let maxNumber = 0;
  const content = doc.body?.content || [];
  for (const elem of content) {
    const para = elem.paragraph;
    if (!para) continue;
    const text = (para.elements || [])
      .map((e) => e.textRun?.content || '')
      .join('')
      .trim();
    const match = text.match(/^(\d+)\)\s+\S+/);
    if (match?.[1]) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNumber) {
        maxNumber = n;
      }
    }
  }
  return maxNumber + 1;
}

/**
 * Builds the exact Google Docs batchUpdate request array in strict order:
 * 1. Heading 3: "1) Название пункта"
 * 2. Paragraph: "(описание)" (strictly <= 2 sentences)
 * 3. Line / Link: "ссылка с таймкодом" (clickable link + optional " - ориг" suffix)
 * 4. Line: "credit: @name / Service"
 * 5. Line: "000K подписчиков"
 * 6. Image: Selected screenshot resized to max width 450pt preserving aspect ratio
 */
export function buildGoogleDocAppendRequests(
  entry: DocExportEntry,
  insertionIndex: number = 1
): docs_v1.Schema$Request[] {
  const requests: docs_v1.Schema$Request[] = [];
  const startIdx = Math.max(1, insertionIndex);

  const separator = startIdx > 1 ? '\n' : '';
  const headingTitle = formatNumberedHeadingTitle(
    entry.itemTitle,
    entry.itemNumber || 1
  );
  const clampedDesc =
    validateAndClampDescription(entry.description).text ||
    entry.description.trim() ||
    'Описание не указано.';

  const rawSources: DocExportSource[] =
    entry.sources && entry.sources.length > 0
      ? entry.sources
      : [
          {
            videoUrl: entry.videoUrl,
            isOriginalSource: entry.isOriginalSource,
            credit: entry.credit,
            subscribers: entry.subscribers,
          },
        ];

  const headingLine = `${headingTitle}\n`;
  const descLine = `${clampedDesc}\n`;

  const hStart = startIdx + separator.length;
  const hEnd = hStart + headingLine.length;

  const dStart = hEnd;
  const dEnd = dStart + descLine.length;

  interface SourceOffsetSpan {
    cleanUrl: string;
    lStart: number;
    lUrlEnd: number;
    lEnd: number;
    cStart: number;
    cEnd: number;
    sStart: number;
    sEnd: number;
  }

  let runningIdx = dEnd;
  let sourcesText = '';
  const sourceSpans: SourceOffsetSpan[] = [];

  for (const src of rawSources) {
    const rawLinkField = (src.videoUrl || '').trim();
    const hasInlineOrig = /\s+-\s*ориг\.?$/i.test(rawLinkField);
    const cleanUrl = rawLinkField.replace(/\s+-\s*ориг\.?$/i, '').trim();
    const shouldAppendOrig = Boolean(src.isOriginalSource || hasInlineOrig);
    const linkSuffix = shouldAppendOrig ? ' - ориг' : '';

    const cleanCreditBody =
      (src.credit || '').trim().replace(/^credit:\s*/i, '').trim() || '@unknown / Web';
    const cleanSubscribers = (src.subscribers || '').trim() || '—';

    const linkLine = `${cleanUrl}${linkSuffix}\n`;
    const creditLine = `credit: ${cleanCreditBody}\n`;
    const subscribersLine = `${cleanSubscribers}\n`;

    const lStart = runningIdx;
    const lUrlEnd = lStart + cleanUrl.length;
    const lEnd = lStart + linkLine.length;

    const cStart = lEnd;
    const cEnd = cStart + creditLine.length;

    const sStart = cEnd;
    const sEnd = sStart + subscribersLine.length;

    sourcesText += linkLine + creditLine + subscribersLine;
    runningIdx = sEnd;

    sourceSpans.push({
      cleanUrl,
      lStart,
      lUrlEnd,
      lEnd,
      cStart,
      cEnd,
      sStart,
      sEnd,
    });
  }

  const lastSEnd = runningIdx;
  const fullBlockText = separator + headingLine + descLine + sourcesText;

  // 1. Insert the structured text block
  requests.push({
    insertText: {
      location: { index: startIdx },
      text: fullBlockText,
    },
  });

  const fmt = entry.docFormatting || DEFAULT_DOC_FORMATTING;

  const hexToRgbColor = (hex: string): docs_v1.Schema$OptionalColor => {
    const clean = hex.replace(/^#/, '');
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
      return { color: { rgbColor: { red: 0, green: 0, blue: 0 } } };
    }
    return {
      color: {
        rgbColor: {
          red: parseInt(clean.slice(0, 2), 16) / 255,
          green: parseInt(clean.slice(2, 4), 16) / 255,
          blue: parseInt(clean.slice(4, 6), 16) / 255,
        },
      },
    };
  };

  const buildLineTextStyle = (
    start: number,
    end: number,
    style: DocLineStyle,
    clearBg: boolean = false
  ): docs_v1.Schema$Request => ({
    updateTextStyle: {
      range: { startIndex: start, endIndex: end },
      textStyle: {
        weightedFontFamily: { fontFamily: style.fontFamily, weight: style.bold ? 700 : 400 },
        fontSize: { magnitude: style.fontSizePt, unit: 'PT' },
        bold: style.bold,
        italic: style.italic,
        underline: style.underline,
        foregroundColor: hexToRgbColor(style.color),
        ...(clearBg ? { backgroundColor: {} } : {}),
      },
      fields: clearBg
        ? 'weightedFontFamily,fontSize,bold,italic,underline,foregroundColor,backgroundColor'
        : 'weightedFontFamily,fontSize,bold,italic,underline,foregroundColor',
    },
  });

  // 2. Style Heading 3 on the numbered item title (default: Helvetica Neue 16pt, non-bold, no background fill)
  requests.push({
    updateParagraphStyle: {
      range: { startIndex: hStart, endIndex: hEnd },
      paragraphStyle: { namedStyleType: 'HEADING_3' },
      fields: 'namedStyleType',
    },
  });
  if (hEnd - 1 > hStart) {
    requests.push(buildLineTextStyle(hStart, hEnd - 1, fmt.heading, true));
  }

  // 3. Ensure body lines use NORMAL_TEXT and per-line formatting (default: Helvetica Neue 12pt)
  requests.push({
    updateParagraphStyle: {
      range: { startIndex: dStart, endIndex: lastSEnd },
      paragraphStyle: { namedStyleType: 'NORMAL_TEXT' },
      fields: 'namedStyleType',
    },
  });
  if (dEnd - 1 > dStart) {
    requests.push(buildLineTextStyle(dStart, dEnd - 1, fmt.description));
  }

  for (const span of sourceSpans) {
    if (span.lEnd - 1 > span.lStart) {
      requests.push(buildLineTextStyle(span.lStart, span.lEnd - 1, fmt.link));
    }
    if (span.cEnd - 1 > span.cStart) {
      requests.push(buildLineTextStyle(span.cStart, span.cEnd - 1, fmt.credit));
    }
    if (span.sEnd - 1 > span.sStart) {
      requests.push(buildLineTextStyle(span.sStart, span.sEnd - 1, fmt.subscribers));
    }

    // 4. Make the URL clickable while leaving optional " - ориг" unlinked plain text
    if (/^https?:\/\//i.test(span.cleanUrl) && span.lUrlEnd > span.lStart) {
      requests.push({
        updateTextStyle: {
          range: { startIndex: span.lStart, endIndex: span.lUrlEnd },
          textStyle: {
            link: { url: span.cleanUrl },
          },
          fields: 'link',
        },
      });
    }
  }

  // 5. Append 1 or 2 resized inline images right after the last subscribers line
  const imagesToInsert: DocExportImage[] =
    entry.images && entry.images.length > 0
      ? entry.images.slice(0, 2)
      : entry.imageUri
        ? [
            {
              uri: entry.imageUri,
              widthPt: entry.imageWidthPt,
              heightPt: entry.imageHeightPt,
            },
          ]
        : [];

  let cursor = lastSEnd;
  for (const img of imagesToInsert) {
    const maxW = imagesToInsert.length > 1 ? 220 : MAX_DOC_IMAGE_WIDTH_PT;
    const widthPt = Math.min(
      maxW,
      img.widthPt && img.widthPt > 0 ? img.widthPt : maxW
    );

    const objectSize: docs_v1.Schema$Size = {
      width: { magnitude: widthPt, unit: 'PT' },
    };
    if (img.heightPt && img.heightPt > 0) {
      const scaledH =
        img.widthPt && img.widthPt > 0
          ? Math.max(40, Math.round((img.heightPt / img.widthPt) * widthPt))
          : img.heightPt;
      objectSize.height = { magnitude: scaledH, unit: 'PT' };
    }

    requests.push({
      insertInlineImage: {
        location: { index: cursor },
        uri: img.uri,
        objectSize,
      },
    });
    cursor += 1;
  }

  if (imagesToInsert.length > 0) {
    requests.push({
      insertText: {
        location: { index: cursor },
        text: '\n',
      },
    });
  }

  return requests;
}

async function loadImageBuffer(
  frameUrl: string,
  uploadsDir: string,
  fetchFn: FetchLike
): Promise<{ buffer: Buffer; mimeType: string }> {
  const localPath = resolveLocalUploadPath(frameUrl, uploadsDir);
  if (localPath && fs.existsSync(localPath)) {
    const ext = localPath.toLowerCase();
    const mimeType = ext.endsWith('.png')
      ? 'image/png'
      : ext.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
    return {
      buffer: fs.readFileSync(localPath),
      mimeType,
    };
  }

  const res = await fetchFn(frameUrl);
  if (!res.ok) {
    throw new Error(`Не удалось загрузить изображение кадра (код ${res.status}).`);
  }
  const contentType =
    (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
  const arr = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arr),
    mimeType: contentType,
  };
}

export async function uploadTemporaryPublicDriveImage(
  authClient: OAuth2Client,
  buffer: Buffer,
  mimeType: string,
  filename: string = `videoturtle-frame-${Date.now()}.jpg`
): Promise<{
  fileId: string;
  publicUrl: string;
  cleanup: () => Promise<void>;
}> {
  const drive = google.drive({ version: 'v3', auth: authClient });

  const created = await drive.files.create({
    requestBody: {
      name: filename,
      mimeType,
    },
    media: {
      mimeType,
      body: Readable.from(buffer),
    },
    fields: 'id, webContentLink',
  });

  const fileId = created.data.id;
  if (!fileId) {
    throw new Error('Google Drive не вернул ID загруженного изображения.');
  }

  await drive.permissions.create({
    fileId,
    requestBody: {
      role: 'reader',
      type: 'anyone',
    },
  });

  const publicUrl =
    created.data.webContentLink ||
    `https://drive.google.com/uc?export=download&id=${fileId}`;

  return {
    fileId,
    publicUrl,
    cleanup: async () => {
      await drive.files.delete({ fileId }).catch(() => undefined);
    },
  };
}

export async function createNewGoogleDoc(
  authClient: OAuth2Client,
  title: string
): Promise<{ documentId: string; documentUrl: string; title: string }> {
  const docs = google.docs({ version: 'v1', auth: authClient });
  const cleanTitle =
    title.trim() ||
    `VideoTurtle — Подборка (${new Date().toLocaleDateString('ru-RU')})`;
  const res = await docs.documents.create({
    requestBody: { title: cleanTitle },
  });
  const documentId = res.data.documentId;
  if (!documentId) {
    throw new Error('Не удалось создать новый Google Документ.');
  }
  return {
    documentId,
    documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
    title: res.data.title || cleanTitle,
  };
}

export interface ExportToGoogleDocInput {
  authClient: OAuth2Client;
  docIdOrUrl?: string;
  createNewDocTitle?: string;
  itemTitle: string;
  description: string;
  videoUrl: string;
  isOriginalSource?: boolean;
  credit: string;
  subscribers: string;
  sources?: DocExportSource[];
  selectedFrameUrl?: string;
  selectedFrameUrls?: string[];
  docFormatting?: DocFormattingConfig;
  uploadsDir: string;
  fetchFn?: FetchLike;
}

export async function exportEntryToGoogleDoc(
  input: ExportToGoogleDocInput
): Promise<{
  documentId: string;
  documentUrl: string;
  documentTitle: string;
  itemTitleUsed: string;
  nextSuggestedNumber: number;
}> {
  const fetchFn = input.fetchFn || fetch;
  const docs = google.docs({ version: 'v1', auth: input.authClient });

  let documentId = extractGoogleDocId(input.docIdOrUrl || '');
  if (!documentId) {
    const created = await createNewGoogleDoc(
      input.authClient,
      input.createNewDocTitle || ''
    );
    documentId = created.documentId;
  }

  let docResponse;
  try {
    docResponse = await docs.documents.get({ documentId });
  } catch (err: unknown) {
    const status = (err as { code?: number })?.code;
    if (status === 404) {
      throw new Error(
        'Google Документ не найден (404). Проверьте ссылку/ID или нажмите «Создать новый документ».'
      );
    }
    if (status === 403) {
      throw new Error(
        'Нет доступа к указанному Google Документу (403). С минимальными правами drive.file приложение может редактировать документы, созданные через кнопку «Создать новый документ», либо доступные вашему токену.'
      );
    }
    throw err;
  }

  const doc = docResponse.data;
  const bodyContent = doc.body?.content || [];
  const lastElement = bodyContent[bodyContent.length - 1];
  const insertionIndex = Math.max(1, (lastElement?.endIndex || 2) - 1);

  const detectedNextNum = detectNextItemNumberFromDoc(doc);
  const formattedHeading = formatNumberedHeadingTitle(
    input.itemTitle,
    detectedNextNum
  );
  const usedNumberMatch = formattedHeading.match(/^(\d+)\)/);
  const usedNumber = usedNumberMatch ? Number(usedNumberMatch[1]) : detectedNextNum;

  const frameUrls = (
    input.selectedFrameUrls && input.selectedFrameUrls.length > 0
      ? input.selectedFrameUrls
      : input.selectedFrameUrl
        ? [input.selectedFrameUrl]
        : []
  )
    .map((u) => u.trim())
    .filter(Boolean)
    .slice(0, 2);

  const uploadedImages: DocExportImage[] = [];
  const cleanups: Array<() => Promise<void>> = [];

  for (const frameUrl of frameUrls) {
    const { buffer, mimeType } = await loadImageBuffer(
      frameUrl,
      input.uploadsDir,
      fetchFn
    );
    const dims = readImageDimensions(buffer);
    const maxW = frameUrls.length > 1 ? 220 : MAX_DOC_IMAGE_WIDTH_PT;
    const scaled = calculateScaledDocDimensionsPt(dims, maxW);

    const uploaded = await uploadTemporaryPublicDriveImage(
      input.authClient,
      buffer,
      mimeType
    );
    uploadedImages.push({
      uri: uploaded.publicUrl,
      widthPt: scaled.widthPt,
      heightPt: scaled.heightPt,
    });
    cleanups.push(uploaded.cleanup);
  }

  try {
    const requests = buildGoogleDocAppendRequests(
      {
        itemTitle: formattedHeading,
        itemNumber: usedNumber,
        description: input.description,
        videoUrl: input.videoUrl,
        isOriginalSource: input.isOriginalSource,
        credit: input.credit,
        subscribers: input.subscribers,
        sources: input.sources,
        images: uploadedImages,
        docFormatting: input.docFormatting,
      },
      insertionIndex
    );

    await docs.documents.batchUpdate({
      documentId,
      requestBody: { requests },
    });
  } finally {
    await Promise.all(cleanups.map((fn) => fn().catch(() => undefined)));
  }

  return {
    documentId,
    documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
    documentTitle: doc.title || 'Google Документ',
    itemTitleUsed: formattedHeading,
    nextSuggestedNumber: usedNumber + 1,
  };
}
