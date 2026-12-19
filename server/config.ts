import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

export type AiProvider = 'gemini' | 'ollama' | 'builtin';
export type AppTheme = 'light' | 'dark' | 'potuzhna' | 'azerbaijan';
export type AppMascot = 'turtle' | 'frog' | 'seal' | 'phimosis';
export type AppLanguage = 'ru' | 'uk';

export interface DocLineStyle {
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  color: string;
}

export interface DocFormattingConfig {
  heading: DocLineStyle;
  description: DocLineStyle;
  link: DocLineStyle;
  credit: DocLineStyle;
  subscribers: DocLineStyle;
}

export const DEFAULT_DOC_FORMATTING: DocFormattingConfig = {
  heading: {
    fontFamily: 'Helvetica Neue',
    fontSizePt: 16,
    bold: false,
    italic: false,
    underline: false,
    color: '#000000',
  },
  description: {
    fontFamily: 'Helvetica Neue',
    fontSizePt: 12,
    bold: false,
    italic: false,
    underline: false,
    color: '#000000',
  },
  link: {
    fontFamily: 'Helvetica Neue',
    fontSizePt: 12,
    bold: false,
    italic: false,
    underline: true,
    color: '#1155cc',
  },
  credit: {
    fontFamily: 'Helvetica Neue',
    fontSizePt: 12,
    bold: false,
    italic: false,
    underline: false,
    color: '#000000',
  },
  subscribers: {
    fontFamily: 'Helvetica Neue',
    fontSizePt: 12,
    bold: false,
    italic: false,
    underline: false,
    color: '#000000',
  },
};

export interface AppSettings {
  youtubeApiKey: string;
  braveApiKey: string;
  googleCseApiKey: string;
  googleCseCx: string;
  aiProvider: AiProvider;
  geminiApiKey: string;
  geminiModel: string;
  ollamaUrl: string;
  ollamaModel: string;
  googleClientId: string;
  googleClientSecret: string;
  aiPromptTemplate: string;
  defaultGoogleDocId: string;
  port: number;
  theme: AppTheme;
  mascot: AppMascot;
  language: AppLanguage;
  cursorDefault: string;
  cursorPointer: string;
  uiScale: number;
  docFormatting: DocFormattingConfig;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_OLLAMA_URL = 'http://localhost:11434';
export const DEFAULT_OLLAMA_MODEL = 'qwen2.5:3b';

export const DEFAULT_AI_PROMPT = `Ты — опытный редактор технологических и продуктовых обзоров для YouTube.
Напиши краткое описание показанного устройства или продукта простым, живым русским языком СТРОГО не более чем в 2 предложениях.
Обязательно отрази 4 момента:
1) что это за устройство или продукт;
2) какую задачу оно выполняет (что делает);
3) в чём его главная уникальная фишка;
4) чем оно выгодно отличается от обычных аналогов.
Не используй списки, эмодзи, вводные штампы, рекламные клише и кавычки вокруг всего текста. Верни только готовый текст описания (максимум 2 предложения).`;

export function parseGoogleCredentialsJson(rawJson: string | Record<string, unknown>): {
  clientId: string;
  clientSecret: string;
  redirectUris?: string[];
} {
  let parsed: Record<string, unknown>;
  if (typeof rawJson === 'string') {
    try {
      parsed = JSON.parse(rawJson) as Record<string, unknown>;
    } catch {
      throw new Error('Не удалось прочитать файл credentials.json: некорректный формат JSON.');
    }
  } else {
    parsed = rawJson;
  }

  const container =
    (parsed.web as Record<string, unknown> | undefined) ??
    (parsed.installed as Record<string, unknown> | undefined) ??
    parsed;

  const clientId = typeof container?.client_id === 'string' ? container.client_id.trim() : '';
  const clientSecret =
    typeof container?.client_secret === 'string' ? container.client_secret.trim() : '';
  const redirectUris = Array.isArray(container?.redirect_uris)
    ? container.redirect_uris.filter((u): u is string => typeof u === 'string')
    : undefined;

  if (!clientId || !clientSecret) {
    throw new Error(
      'В файле credentials.json не найдены поля client_id и client_secret. Скачайте OAuth 2.0 Client ID из Google Cloud Console.'
    );
  }

  return { clientId, clientSecret, redirectUris };
}

export function extractGoogleDocId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (match?.[1]) {
    return match[1];
  }
  return trimmed;
}

/**
 * Resolves a safe, persistent data directory outside the application folder
 * (e.g. ~/.videoturtle or %USERPROFILE%\.videoturtle) so updates never reset config.
 */
export function resolveDefaultDataDir(): string {
  if (process.env.VIDEOTURTLE_DATA_DIR) {
    return path.resolve(process.env.VIDEOTURTLE_DATA_DIR);
  }
  return path.join(os.homedir(), '.videoturtle');
}

export class ConfigManager {
  public readonly dataDir: string;
  public readonly uploadsDir: string;
  public readonly configPath: string;
  public readonly tokensPath: string;
  public readonly historyPath: string;

  constructor(customDataDir?: string) {
    this.dataDir = customDataDir || resolveDefaultDataDir();
    this.uploadsDir = path.join(this.dataDir, 'uploads');
    this.configPath = path.join(this.dataDir, 'config.json');
    this.tokensPath = path.join(this.dataDir, 'tokens.json');
    this.historyPath = path.join(this.dataDir, 'history.json');
    this.ensureDirectories();
    if (!customDataDir) {
      this.migrateLegacyLocalData();
    }
  }

  public ensureDirectories(): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.uploadsDir, { recursive: true });
  }

  /**
   * One-time migration from legacy ./data/ inside the app folder to the safe external directory.
   */
  private migrateLegacyLocalData(): void {
    const legacyDir = path.resolve(process.cwd(), 'data');
    if (legacyDir === this.dataDir || !fs.existsSync(legacyDir)) {
      return;
    }
    for (const filename of ['config.json', 'tokens.json', 'history.json']) {
      const src = path.join(legacyDir, filename);
      const dst = path.join(this.dataDir, filename);
      if (fs.existsSync(src) && !fs.existsSync(dst)) {
        try {
          fs.copyFileSync(src, dst);
        } catch {
          // Best-effort migration
        }
      }
    }
  }

  private readRawFileConfig(): Partial<AppSettings> {
    if (!fs.existsSync(this.configPath)) {
      return {};
    }
    try {
      const raw = fs.readFileSync(this.configPath, 'utf-8');
      return JSON.parse(raw) as Partial<AppSettings>;
    } catch {
      return {};
    }
  }

  public getSettings(): AppSettings {
    const saved = this.readRawFileConfig();
    const envPort = Number(process.env.PORT);
    const fallbackPort = Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;

    const rawProvider = saved.aiProvider || (process.env.AI_PROVIDER as AiProvider | undefined) || 'gemini';
    const aiProvider: AiProvider =
      rawProvider === 'ollama' || rawProvider === 'builtin' ? rawProvider : 'gemini';

    const port =
      typeof saved.port === 'number' && saved.port >= 1024 && saved.port <= 65535
        ? saved.port
        : fallbackPort;

    const theme: AppTheme =
      saved.theme === 'dark' || saved.theme === 'potuzhna' || saved.theme === 'azerbaijan'
        ? saved.theme
        : 'light';
    const mascot: AppMascot =
      saved.mascot === 'frog' ||
      saved.mascot === 'seal' ||
      saved.mascot === 'phimosis'
        ? saved.mascot
        : 'turtle';
    const language: AppLanguage = saved.language === 'uk' ? 'uk' : 'ru';
    const cursorDefault =
      typeof saved.cursorDefault === 'string' && saved.cursorDefault.trim()
        ? saved.cursorDefault.trim()
        : 'system';
    const cursorPointer =
      typeof saved.cursorPointer === 'string' && saved.cursorPointer.trim()
        ? saved.cursorPointer.trim()
        : 'system';
    const uiScale =
      typeof saved.uiScale === 'number' && saved.uiScale >= 75 && saved.uiScale <= 125
        ? Math.round(saved.uiScale)
        : 100;

    const docFormatting = normalizeDocFormatting(saved.docFormatting);

    return {
      youtubeApiKey: saved.youtubeApiKey ?? process.env.YOUTUBE_API_KEY ?? '',
      braveApiKey: saved.braveApiKey ?? process.env.BRAVE_API_KEY ?? '',
      googleCseApiKey: saved.googleCseApiKey ?? process.env.GOOGLE_CSE_API_KEY ?? '',
      googleCseCx: saved.googleCseCx ?? process.env.GOOGLE_CSE_CX ?? '',
      aiProvider,
      geminiApiKey: saved.geminiApiKey ?? process.env.GEMINI_API_KEY ?? '',
      geminiModel:
        (saved.geminiModel && saved.geminiModel.trim()) ||
        process.env.GEMINI_MODEL ||
        DEFAULT_GEMINI_MODEL,
      ollamaUrl:
        (saved.ollamaUrl && saved.ollamaUrl.trim()) ||
        process.env.OLLAMA_URL ||
        DEFAULT_OLLAMA_URL,
      ollamaModel:
        (saved.ollamaModel && saved.ollamaModel.trim()) ||
        process.env.OLLAMA_MODEL ||
        DEFAULT_OLLAMA_MODEL,
      googleClientId: saved.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? '',
      googleClientSecret:
        saved.googleClientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? '',
      aiPromptTemplate:
        (saved.aiPromptTemplate && saved.aiPromptTemplate.trim()) || DEFAULT_AI_PROMPT,
      defaultGoogleDocId:
        saved.defaultGoogleDocId ?? process.env.DEFAULT_GOOGLE_DOC_ID ?? '',
      port,
      theme,
      mascot,
      language,
      cursorDefault,
      cursorPointer,
      uiScale,
      docFormatting,
    };
  }

  public updateSettings(patch: Partial<AppSettings>): AppSettings {
    this.ensureDirectories();
    const currentFile = this.readRawFileConfig();
    const currentEffective = this.getSettings();

    const nextProvider: AiProvider =
      patch.aiProvider === 'gemini' ||
      patch.aiProvider === 'ollama' ||
      patch.aiProvider === 'builtin'
        ? patch.aiProvider
        : currentEffective.aiProvider;

    const nextTheme: AppTheme =
      patch.theme === 'dark' ||
      patch.theme === 'potuzhna' ||
      patch.theme === 'azerbaijan' ||
      patch.theme === 'light'
        ? patch.theme
        : currentEffective.theme;

    const nextMascot: AppMascot =
      patch.mascot === 'frog' ||
      patch.mascot === 'seal' ||
      patch.mascot === 'phimosis' ||
      patch.mascot === 'turtle'
        ? patch.mascot
        : currentEffective.mascot;

    const nextLanguage: AppLanguage =
      patch.language === 'uk' || patch.language === 'ru'
        ? patch.language
        : currentEffective.language;

    const next: AppSettings = {
      youtubeApiKey:
        patch.youtubeApiKey !== undefined
          ? String(patch.youtubeApiKey).trim()
          : (currentFile.youtubeApiKey ?? currentEffective.youtubeApiKey),
      braveApiKey:
        patch.braveApiKey !== undefined
          ? String(patch.braveApiKey).trim()
          : (currentFile.braveApiKey ?? currentEffective.braveApiKey),
      googleCseApiKey:
        patch.googleCseApiKey !== undefined
          ? String(patch.googleCseApiKey).trim()
          : (currentFile.googleCseApiKey ?? currentEffective.googleCseApiKey),
      googleCseCx:
        patch.googleCseCx !== undefined
          ? String(patch.googleCseCx).trim()
          : (currentFile.googleCseCx ?? currentEffective.googleCseCx),
      aiProvider: nextProvider,
      geminiApiKey:
        patch.geminiApiKey !== undefined
          ? String(patch.geminiApiKey).trim()
          : (currentFile.geminiApiKey ?? currentEffective.geminiApiKey),
      geminiModel:
        patch.geminiModel !== undefined && String(patch.geminiModel).trim()
          ? String(patch.geminiModel).trim()
          : currentEffective.geminiModel,
      ollamaUrl:
        patch.ollamaUrl !== undefined && String(patch.ollamaUrl).trim()
          ? String(patch.ollamaUrl).trim().replace(/\/$/, '')
          : currentEffective.ollamaUrl,
      ollamaModel:
        patch.ollamaModel !== undefined && String(patch.ollamaModel).trim()
          ? String(patch.ollamaModel).trim()
          : currentEffective.ollamaModel,
      googleClientId:
        patch.googleClientId !== undefined
          ? String(patch.googleClientId).trim()
          : (currentFile.googleClientId ?? currentEffective.googleClientId),
      googleClientSecret:
        patch.googleClientSecret !== undefined
          ? String(patch.googleClientSecret).trim()
          : (currentFile.googleClientSecret ?? currentEffective.googleClientSecret),
      aiPromptTemplate:
        patch.aiPromptTemplate !== undefined && String(patch.aiPromptTemplate).trim()
          ? String(patch.aiPromptTemplate).trim()
          : currentEffective.aiPromptTemplate,
      defaultGoogleDocId:
        patch.defaultGoogleDocId !== undefined
          ? extractGoogleDocId(String(patch.defaultGoogleDocId).trim())
          : currentEffective.defaultGoogleDocId,
      port:
        typeof patch.port === 'number' && patch.port >= 1024 && patch.port <= 65535
          ? Math.floor(patch.port)
          : currentEffective.port,
      theme: nextTheme,
      mascot: nextMascot,
      language: nextLanguage,
      cursorDefault:
        patch.cursorDefault !== undefined && String(patch.cursorDefault).trim()
          ? String(patch.cursorDefault).trim()
          : currentEffective.cursorDefault,
      cursorPointer:
        patch.cursorPointer !== undefined && String(patch.cursorPointer).trim()
          ? String(patch.cursorPointer).trim()
          : currentEffective.cursorPointer,
      uiScale:
        typeof patch.uiScale === 'number' && patch.uiScale >= 75 && patch.uiScale <= 125
          ? Math.round(patch.uiScale)
          : currentEffective.uiScale,
      docFormatting:
        patch.docFormatting !== undefined
          ? normalizeDocFormatting(patch.docFormatting, currentEffective.docFormatting)
          : currentEffective.docFormatting,
    };

    const tempPath = `${this.configPath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(next, null, 2), 'utf-8');
    fs.renameSync(tempPath, this.configPath);
    return this.getSettings();
  }
}

function normalizeLineStyle(
  raw: Partial<DocLineStyle> | undefined,
  fallback: DocLineStyle
): DocLineStyle {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    fontFamily:
      typeof raw.fontFamily === 'string' && raw.fontFamily.trim()
        ? raw.fontFamily.trim()
        : fallback.fontFamily,
    fontSizePt:
      typeof raw.fontSizePt === 'number' && raw.fontSizePt >= 8 && raw.fontSizePt <= 36
        ? Math.round(raw.fontSizePt)
        : fallback.fontSizePt,
    bold: typeof raw.bold === 'boolean' ? raw.bold : fallback.bold,
    italic: typeof raw.italic === 'boolean' ? raw.italic : fallback.italic,
    underline: typeof raw.underline === 'boolean' ? raw.underline : fallback.underline,
    color:
      typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color.trim())
        ? raw.color.trim()
        : fallback.color,
  };
}

export function normalizeDocFormatting(
  raw: Partial<DocFormattingConfig> | undefined,
  base: DocFormattingConfig = DEFAULT_DOC_FORMATTING
): DocFormattingConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      heading: { ...base.heading },
      description: { ...base.description },
      link: { ...base.link },
      credit: { ...base.credit },
      subscribers: { ...base.subscribers },
    };
  }
  return {
    heading: normalizeLineStyle(raw.heading, base.heading),
    description: normalizeLineStyle(raw.description, base.description),
    link: normalizeLineStyle(raw.link, base.link),
    credit: normalizeLineStyle(raw.credit, base.credit),
    subscribers: normalizeLineStyle(raw.subscribers, base.subscribers),
  };
}
