import fs from 'node:fs';
import {
  AiProvider,
  DEFAULT_AI_PROMPT,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OLLAMA_MODEL,
  DEFAULT_OLLAMA_URL,
} from '../config.js';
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

export function splitSentencesRu(rawText: string): string[] {
  let cleaned = rawText
    .replace(/\r\n/g, ' ')
    .replace(/\n+/g, ' ')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/^["«]+|["»]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  cleaned = cleaned.replace(/(\d)\.(\d)/g, `$1${ABBR_PLACEHOLDER}$2`);
  cleaned = cleaned.replace(/(^|\s)(т)\.(д|п|е|к)\./gi, `$1$2${ABBR_PLACEHOLDER}$3.`);

  const titleRegex = new RegExp(`(?:^|\\s)(${TITLE_ABBREVIATIONS.join('|')})`, 'gi');
  cleaned = cleaned.replace(titleRegex, (m) => m.replace(/\./g, ABBR_PLACEHOLDER));

  const unitRegex = new RegExp(
    `(?:^|\\s)(?:${UNIT_OR_ETC_ABBREVIATIONS.map((a) =>
      a.replace(/\\\./g, `(?:\\.|${ABBR_PLACEHOLDER})`)
    ).join('|')})(?!\\s+[A-ZА-ЯЁ])`,
    'g'
  );
  cleaned = cleaned.replace(unitRegex, (m) => m.replace(/\./g, ABBR_PLACEHOLDER));

  return cleaned
    .split(/(?<=[.!?…])\s+/)
    .map((part) => part.replaceAll(ABBR_PLACEHOLDER, '.').trim())
    .filter(Boolean);
}

export interface DescriptionValidationResult {
  isValid: boolean;
  sentenceCount: number;
  text: string;
}

export function validateAndClampDescription(rawText: string): DescriptionValidationResult {
  const sentences = splitSentencesRu(rawText);
  if (sentences.length === 0) {
    return { isValid: false, sentenceCount: 0, text: '' };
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
  aiProvider?: AiProvider;
  geminiApiKey?: string;
  geminiModel?: string;
  ollamaUrl?: string;
  ollamaModel?: string;
  promptTemplate?: string;
  videoTitle?: string;
  videoDescription?: string;
  topicHint?: string;
  originTitle?: string;
  creatorCredit?: string;
  transcriptSnippet?: string;
  selectedFrameUrl?: string;
  selectedFrameUrls?: string[];
  uploadsDir?: string;
  fetchFn?: FetchLike;
}

/**
 * 100% free, zero-API-key offline fallback draft generator so the app works
 * even before the user configures Gemini or Ollama.
 */
export function generateBuiltInDescription(input: GenerateDescriptionInput): string {
  const subject =
    input.topicHint?.trim() ||
    input.originTitle?.trim() ||
    input.videoTitle?.trim() ||
    'Устройство из ролика';

  const cleanSubject = subject.replace(/^\d+\)\s*/, '').trim();
  const extraHint = input.creatorCredit
    ? ` (источник ${input.creatorCredit.replace(/^credit:\s*/i, '').trim()})`
    : '';

  const draft = `${cleanSubject} — это современное устройство или технологическое решение, показанное в ролике${extraHint}. В отличие от обычных аналогов, оно выделяется продуманной конструкцией и удобством в повседневном использовании.`;
  return validateAndClampDescription(draft).text;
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
    // Non-fatal
  }
  return null;
}

export async function generateProductDescription(
  input: GenerateDescriptionInput
): Promise<{
  description: string;
  sentenceCount: number;
  modelUsed: string;
  providerUsed: AiProvider;
  fallbackNotice?: string;
}> {
  const fetchFn = input.fetchFn || fetch;
  const provider: AiProvider = input.aiProvider || 'gemini';
  const systemPrompt = (input.promptTemplate || DEFAULT_AI_PROMPT).trim();

  const contextLines = [
    input.topicHint ? `Тема / фокус исследователя: ${input.topicHint}` : '',
    input.videoTitle ? `Название видео: ${input.videoTitle}` : '',
    input.originTitle ? `Найденный первоисточник: ${input.originTitle}` : '',
    input.creatorCredit ? `Автор / Бренд: ${input.creatorCredit}` : '',
    input.videoDescription
      ? `Фрагмент описания видео: ${input.videoDescription.slice(0, 900)}`
      : '',
    input.transcriptSnippet
      ? `Фрагмент субтитров/речи у таймкода: ${input.transcriptSnippet.slice(0, 750)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const userMessage = `${systemPrompt}\n\nКонтекст о продукте/видео:\n${
    contextLines || 'Опиши продукт на изображении.'
  }\n\nНапоминание: ответ строго на русском языке, максимум 2 предложения, без списков и заголовков.`;

  // Mode 1: Built-in zero-key offline generator
  if (provider === 'builtin' || (provider === 'gemini' && !input.geminiApiKey)) {
    const builtIn = generateBuiltInDescription(input);
    const notice =
      provider === 'gemini' && !input.geminiApiKey
        ? 'Бесплатный ключ Gemini API ещё не настроен — сформирован базовый шаблон описания (можно отредактировать вручную).'
        : undefined;
    return {
      description: builtIn,
      sentenceCount: validateAndClampDescription(builtIn).sentenceCount,
      modelUsed: 'builtin-template',
      providerUsed: 'builtin',
      fallbackNotice: notice,
    };
  }

  // Mode 2: Local Ollama (100% free forever, runs locally on PC)
  if (provider === 'ollama') {
    const baseUrl = (input.ollamaUrl || DEFAULT_OLLAMA_URL).replace(/\/$/, '');
    const model = (input.ollamaModel || DEFAULT_OLLAMA_MODEL).trim();
    const res = await fetchFn(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: userMessage,
        stream: false,
      }),
    });

    if (!res.ok) {
      throw new Error(
        `Не удалось подключиться к локальной Ollama (${baseUrl}, код ${res.status}). Убедитесь, что Ollama запущена.`
      );
    }

    const data = (await res.json()) as { response?: string };
    const validated = validateAndClampDescription(data.response || '');
    if (!validated.text) {
      throw new Error('Локальная модель Ollama вернула пустой ответ.');
    }
    return {
      description: validated.text,
      sentenceCount: validated.sentenceCount,
      modelUsed: model,
      providerUsed: 'ollama',
    };
  }

  // Mode 3: Google Gemini Free Tier
  const model = (input.geminiModel || DEFAULT_GEMINI_MODEL)
    .trim()
    .replace(/^models\//i, '');
  const parts: Array<Record<string, unknown>> = [{ text: userMessage }];

  const frameList = (
    input.selectedFrameUrls && input.selectedFrameUrls.length > 0
      ? input.selectedFrameUrls
      : input.selectedFrameUrl
        ? [input.selectedFrameUrl]
        : []
  ).slice(0, 4);

  for (const fUrl of frameList) {
    const inlineImage = await loadOptionalFrameInlineData(
      fUrl,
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
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(input.geminiApiKey || '')}`;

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
    let googleErrorDetail = '';
    try {
      const errBody = (await res.json()) as {
        error?: { message?: string; status?: string };
      };
      if (errBody?.error?.message) {
        googleErrorDetail = errBody.error.message;
      }
    } catch {
      // Non-JSON error body
    }
    const detailSuffix = googleErrorDetail ? ` Детали Google: ${googleErrorDetail}` : '';

    if (res.status === 404) {
      throw new Error(
        `Модель Gemini «${model}» не найдена (404).${detailSuffix} Проверьте имя модели в Настройках (например, gemini-3.5-flash-lite или gemini-3.5-flash).`
      );
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(
        `Ошибка доступа к Google Gemini API (код ${res.status}).${detailSuffix} Проверьте ключ и имя модели в Настройках.`
      );
    }
    if (res.status === 429) {
      throw new Error(
        `Превышен минутный лимит бесплатного тарифа Gemini API (429).${detailSuffix} Подождите 10–15 секунд и нажмите «Перегенерировать».`
      );
    }
    throw new Error(`Ошибка Google Gemini API (код ${res.status}).${detailSuffix}`);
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
    providerUsed: 'gemini',
  };
}
