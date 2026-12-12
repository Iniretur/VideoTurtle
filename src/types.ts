export type ReverseImageProvider = 'serpapi' | 'vision';

export interface AppSettings {
  youtubeApiKey: string;
  geminiApiKey: string;
  reverseImageProvider: ReverseImageProvider;
  serpApiKey: string;
  googleVisionApiKey: string;
  googleClientId: string;
  googleClientSecret: string;
  geminiModel: string;
  aiPromptTemplate: string;
  defaultGoogleDocId: string;
  port: number;
}

export interface HealthResponse {
  status: string;
  version: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseUrl: string;
  googleConnected: boolean;
  configuredKeys: {
    youtube: boolean;
    gemini: boolean;
    reverseImage: boolean;
    googleOAuth: boolean;
  };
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
  score: number;
  thumbnailUrl?: string;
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
