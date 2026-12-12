import fs from 'node:fs';
import { DEFAULT_AI_PROMPT, DEFAULT_GEMINI_MODEL } from '../config.js';
import { resolveLocalUploadPath } from './originFinder.js';
import { FetchLike } from './videoAnalyzer.js';

const TITLE_ABBREVIATIONS = ['им\\.', 'проф\\.', 'рис\\.', 'стр\\.', 'v\\.', 'vs\\.'];

const UNIT_OR_ETC_ABBREVIATIONS = [
  'т\\.д\\.',
  'т\\.п\\.',
  'т\\.е\\.',
  'т\\.к\\.',
  'и\\s+др\\.',
  'и\\s+пр\\.',
  'др\\.',
  'пр\\.',
  'г\\.',
  'гг\\.',
  'см\\.',
  'мм\\.',
  'км\\.',
  'кг\\.',
  'сек\\.',
  'мин\\.',
  'тыс\\.',
  'млн\\.',
  'млрд\\.',
  'руб\\.',
  'долл\\.',
  'вер\\.',
  'etc\\.',
];

const ABBR_PLACEHOLDER = 'abbreviation_dot';

/**
 * Splits Russian/mixed text into clean sentences while preserving decimal numbers (e.g., 2.5)
 * and common Russian/English abbreviations (т.д., мм., г., etc.), including when an abbreviation
 * like "и т.д." concludes a sentence before a capitalized next sentence.
 */
export function splitSentencesRu(rawText: string): string[] {
  let cleaned = rawText
    .replace(/\r\n/g, ' ')
    .replace(/\n+/g, ' ')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/^["«]+|["»]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  // Protect decimals like 2.5 or 3.14
  cleaned = cleaned.replace(/(\d)\.(\d)/g, `$1${ABBR_PLACEHOLDER}$2`);

  // Protect internal dots in double-dot abbreviations ("т.д." -> "т<dot>д.")
  cleaned = cleaned.replace(
    /(^|\s)(т)\.(д|п|е|к)\./gi,
    `$1$2${ABBR_PLACEHOLDER}$3.`
  );

  // Protect title/reference abbreviations unconditionally (e.g., "им. Баумана")
  const titleRegex = new RegExp(`(?:^|\\s)(${TITLE_ABBREVIATIONS.join('|')})`, 'gi');
  cleaned = cleaned.replace(titleRegex, (m) => m.replace(/\./g, ABBR_PLACEHOLDER));

  // Protect unit / "и т.д." trailing dot ONLY when NOT followed by whitespace + Capitalized new sentence
  const unitRegex = new RegExp(
    `(?:^|\\s)(?:${UNIT_OR_ETC_ABBREVIATIONS.map((a) =>
      a.replace(/\\\./g, `(?:\\.|${ABBR_PLACEHOLDER})`)
    ).join('|')})(?!\\s+[A-ZА-ЯЁ])`,
    'g'
  );
  cleaned = cleaned.replace(unitRegex, (m) => m.replace(/\./g, ABBR_PLACEHOLDER));

  // Split after sentence-ending punctuation (. ! ? …) followed by whitespace
  const rawParts = cleaned
    .split(/(?<=[.!?…])\s+/)
    .map((part) => part.replaceAll(ABBR_PLACEHOLDER, '.').trim())
    .filter(Boolean);

  return rawParts;
}

export interface DescriptionValidationResult {
  isValid: boolean;
  sentenceCount: number;
  text: string;
}

/**
 * Validates and enforces the strict <= 2 sentences constraint for AI descriptions.
 */
export function validateAndClampDescription(rawText: string): DescriptionValidationResult {
  const sentences = splitSentencesRu(rawText);
  if (sentences.length === 0) {
    return {
      isValid: false,
      sentenceCount: 0,
      text: '',
    };
  }

  const wasWithinLimit = sentences.length <= 2;
  const selected = sentences.slice(0, 2);
  let joined = selected.join(' ').trim();
  if (joined && !/[.!?…]$/.test(joined)) {
    joined += '.';
  }

  return {
    isValid: wasWithinLimit,
    sentenceCount: selected.length,
    text: joined,
  };
}

export interface GenerateDescriptionInput {
  geminiApiKey: string;
  geminiModel?: string;
  promptTemplate?: string;
  videoTitle?: string;
  videoDescription?: string;
  topicHint?: string;
  originTitle?: string;
  creatorCredit?: string;
  selectedFrameUrl?: string;
  uploadsDir?: string;
  fetchFn?: FetchLike;
}

async function loadOptionalFrameInlineData(
  frameUrl: string | undefined,
  uploadsDir: string | undefined,
  fetchFn: FetchLike
): Promise<{ mimeType: string; data: string } | null> {
  if (!frameUrl) return null;
  try {
    if (uploadsDir) {
      const localPath = resolveLocalUploadPath(frameUrl, uploadsDir);
      if (localPath && fs.existsSync(localPath)) {
        const ext = localPath.toLowerCase();
        const mimeType = ext.endsWith('.png')
          ? 'image/png'
          : ext.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg';
        const data = fs.readFileSync(localPath).toString('base64');
        return { mimeType, data };
      }
    }

    if (/^https?:\/\//i.test(frameUrl)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetchFn(frameUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const contentType = res.headers.get('content-type') || 'image/jpeg';
        const arrayBuf = await res.arrayBuffer();
        if (arrayBuf.byteLength > 0 && arrayBuf.byteLength <= 4 * 1024 * 1024) {
          return {
            mimeType: contentType.split(';')[0].trim(),
            data: Buffer.from(arrayBuf).toString('base64'),
          };
        }
      }
    }
  } catch {
    // Non-fatal: proceed with text context if frame cannot be fetched
  }
  return null;
}

export async function generateProductDescription(
  input: GenerateDescriptionInput
): Promise<{ description: string; sentenceCount: number; modelUsed: string }> {
  if (!input.geminiApiKey) {
    throw new Error(
      'Не указан ключ Google Gemini API. Откройте «Настройки» и введите Gemini API Key.'
    );
  }

  const fetchFn = input.fetchFn || fetch;
  const model = (input.geminiModel || DEFAULT_GEMINI_MODEL).trim();
  const systemPrompt = (input.promptTemplate || DEFAULT_AI_PROMPT).trim();

  const contextLines = [
    input.topicHint ? `Тема / фокус исследователя: ${input.topicHint}` : '',
    input.videoTitle ? `Название видео: ${input.videoTitle}` : '',
    input.originTitle ? `Найденный первоисточник: ${input.originTitle}` : '',
    input.creatorCredit ? `Автор / Бренд: ${input.creatorCredit}` : '',
    input.videoDescription
      ? `Фрагмент описания видео: ${input.videoDescription.slice(0, 900)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const userMessage = `${systemPrompt}\n\nКонтекст о продукте/видео:\n${
    contextLines || 'Опиши продукт на изображении.'
  }\n\nНапоминание: ответ строго на русском языке, максимум 2 предложения, без списков и заголовков.`;

  const parts: Array<Record<string, unknown>> = [{ text: userMessage }];
  const inlineImage = await loadOptionalFrameInlineData(
    input.selectedFrameUrl,
    input.uploadsDir,
    fetchFn
  );
  if (inlineImage) {
    parts.push({
      inlineData: {
        mimeType: inlineImage.mimeType,
        data: inlineImage.data,
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(input.geminiApiKey)}`;

  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 320,
      },
    }),
  });

  if (!res.ok) {
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(
        'Ошибка доступа к Google Gemini API. Проверьте правильность ключа и названия модели в Настройках.'
      );
    }
    if (res.status === 429) {
      throw new Error(
        'Превышен лимит запросов к Google Gemini API (429). Пожалуйста, подождите несколько секунд и повторите попытку.'
      );
    }
    throw new Error(`Ошибка Google Gemini API (код ${res.status}).`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawOutput =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join(' ')
      .trim() || '';

  if (!rawOutput) {
    throw new Error('Модель Gemini вернула пустой ответ. Попробуйте нажать «Перегенерировать».');
  }

  const validated = validateAndClampDescription(rawOutput);
  return {
    description: validated.text,
    sentenceCount: validated.sentenceCount,
    modelUsed: model,
  };
}
