export type AiProvider = 'gemini' | 'ollama' | 'builtin';
export type SearchMode = 'url' | 'screenshots' | 'name';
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
  braveApiKey?: string;
  googleCseApiKey?: string;
  googleCseCx?: string;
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
  theme?: AppTheme;
  mascot?: AppMascot;
  language?: AppLanguage;
  cursorDefault?: string;
  cursorPointer?: string;
  uiScale?: number;
  docFormatting?: DocFormattingConfig;
}

export interface HealthResponse {
  status: string;
  version: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseUrl: string;
  releaseNotes?: string;
  assetUrl?: string | null;
  googleConnected: boolean;
  configuredKeys: {
    youtube: boolean;
    ai: boolean;
    googleOAuth: boolean;
    brave?: boolean;
    googleCse?: boolean;
  };
}

export interface UpdateStatus {
  state: 'idle' | 'downloading' | 'ready' | 'installing' | 'installed' | 'error';
  progressPercent: number;
  targetVersion: string | null;
  assetName: string | null;
  downloadedPath: string | null;
  error: string | null;
  message?: string;
}

export interface SettingsResponse {
  settings: AppSettings;
  defaults: {
    geminiModel: string;
    aiPromptTemplate: string;
  };
  googleConnected: boolean;
  oauthRedirectUri: string;
}

export interface CandidateFrame {
  id: string;
  url: string;
  label: string;
  isCustom?: boolean;
}

export interface ParsedVideoUrl {
  originalUrl: string;
  normalizedUrl: string;
  timestampedUrl: string;
  platform: 'youtube' | 'tiktok' | 'instagram' | 'vimeo' | 'other';
  platformLabel: string;
  videoId?: string;
  creatorHandle?: string;
  timestampSeconds?: number;
  formattedTimestamp?: string;
  topicHint?: string;
}

export interface VideoAnalysisResult {
  parsed: ParsedVideoUrl;
  title: string;
  description: string;
  channelTitle: string;
  channelHandle: string;
  channelUrl?: string;
  subscriberCount?: number;
  subscribersFormatted: string;
  credit: string;
  frames: CandidateFrame[];
  warnings: string[];
}

export interface RankedOriginSource {
  id: string;
  title: string;
  url: string;
  domain: string;
  platform: string;
  channelOrAuthor: string;
  handle: string;
  credit: string;
  subscriberCount?: number;
  subscribersFormatted: string;
  isOfficial: boolean;
  badgeRu: string;
  foundVia?: string;
  score: number;
  confidencePercent: number;
  thumbnailUrl?: string;
}

export interface FreeReverseSearchLink {
  label: string;
  url: string;
}

export interface ExportDocResponse {
  ok: boolean;
  documentId: string;
  documentUrl: string;
  documentTitle: string;
  itemTitleUsed: string;
  nextSuggestedNumber: number;
  message: string;
}

export interface OriginSourceEntry {
  url: string;
  isOriginalSource: boolean;
  credit: string;
  subscribers: string;
  title?: string;
}

export interface HistoryItem {
  id: string;
  updatedAt: string;
  inputUrl: string;
  topicOrTimestamp: string;
  itemTitle: string;
  description: string;
  videoUrl: string;
  isOriginalSource: boolean;
  credit: string;
  subscribers: string;
  additionalSources?: OriginSourceEntry[];
  selectedFrameUrl: string;
  frames: CandidateFrame[];
  exportedDocUrl?: string;
}
