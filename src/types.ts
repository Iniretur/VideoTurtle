export type AiProvider = 'gemini' | 'ollama' | 'builtin';
export type SearchMode = 'url' | 'screenshots' | 'name';
export type AppTheme = 'light' | 'dark';
export type AppMascot = 'turtle' | 'frog';
export type AppLanguage = 'ru' | 'uk';

export interface AppSettings {
  youtubeApiKey: string;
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
  selectedFrameUrl: string;
  frames: CandidateFrame[];
  exportedDocUrl?: string;
}
