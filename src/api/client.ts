import type {
  AiProvider,
  AppSettings,
  CandidateFrame,
  ExportDocResponse,
  FreeReverseSearchLink,
  HealthResponse,
  HistoryItem,
  RankedOriginSource,
  SettingsResponse,
  UpdateStatus,
  VideoAnalysisResult,
} from '../types';

import { recordAppErrorLog } from '../utils/errorLogCollector';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch (err) {
    recordAppErrorLog(
      'API',
      `${init?.method || 'GET'} ${url} -> NetworkError: ${
        err instanceof Error ? err.message : 'connection failed'
      }`
    );
    throw new Error(
      'Нет связи с локальным сервером VideoTurtle. Убедитесь, что контейнер или сервер запущен.'
    );
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const errMsg =
      (data as { error?: string } | null)?.error ||
      `Ошибка запроса к серверу (код ${res.status}).`;
    recordAppErrorLog('API', `${init?.method || 'GET'} ${url} -> HTTP ${res.status}: ${errMsg}`);
    throw new Error(errMsg);
  }

  return data as T;
}

export const apiClient = {
  getHealth: () => requestJson<HealthResponse>('/api/health'),

  getSettings: () => requestJson<SettingsResponse>('/api/settings'),

  saveSettings: (settings: Partial<AppSettings>) =>
    requestJson<{
      ok: boolean;
      message: string;
      settings: AppSettings;
      googleConnected: boolean;
    }>('/api/settings', {
      method: 'POST',
      body: JSON.stringify(settings),
    }),

  importCredentialsJson: (rawJson: string) =>
    requestJson<{
      ok: boolean;
      message: string;
      clientId: string;
      settings: AppSettings;
    }>('/api/settings/import-credentials', {
      method: 'POST',
      body: JSON.stringify({ rawJson }),
    }),

  testConnection: (
    target: 'youtube' | 'gemini' | 'ollama' | 'oauth' | 'brave' | 'googleCse',
    draft?: Partial<AppSettings>
  ) =>
    requestJson<{ ok: boolean; message: string }>('/api/settings/test-connection', {
      method: 'POST',
      body: JSON.stringify({ target, draft }),
    }),

  getGoogleAuthUrl: () =>
    requestJson<{ authUrl: string }>('/api/auth/google?json=1'),

  logoutGoogle: () =>
    requestJson<{ ok: boolean; message: string }>('/api/auth/logout', {
      method: 'POST',
    }),

  analyzeVideo: (url: string, topicOrTimestamp?: string) =>
    requestJson<VideoAnalysisResult>('/api/analyze', {
      method: 'POST',
      body: JSON.stringify({ url, topicOrTimestamp }),
    }),

  uploadCustomFrame: (filename: string, dataUrl: string) =>
    requestJson<{ frame: CandidateFrame }>('/api/upload-frame', {
      method: 'POST',
      body: JSON.stringify({ filename, dataUrl }),
    }),

  captureFrame: (payload: {
    videoId?: string;
    videoUrl?: string;
    timestampSeconds?: number;
  }) =>
    requestJson<{ frame: CandidateFrame }>('/api/capture-frame', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  findOrigin: (
    imageUrl: string,
    hintQuery?: string,
    videoDescription?: string,
    meta?: {
      videoUrl?: string;
      videoTitle?: string;
      timestampSeconds?: number;
      formattedTimestamp?: string;
    }
  ) =>
    requestJson<{
      provider: string;
      sources: RankedOriginSource[];
      freeVisualLinks: FreeReverseSearchLink[];
    }>('/api/find-origin', {
      method: 'POST',
      body: JSON.stringify({
        imageUrl,
        videoUrl: meta?.videoUrl,
        hintQuery,
        videoDescription,
        videoTitle: meta?.videoTitle,
        timestampSeconds: meta?.timestampSeconds,
        formattedTimestamp: meta?.formattedTimestamp,
      }),
    }),

  getVisualSearchLinks: (imageUrl: string) =>
    requestJson<{
      publicImageUrl: string | null;
      links: FreeReverseSearchLink[];
    }>('/api/visual-search-links', {
      method: 'POST',
      body: JSON.stringify({ imageUrl }),
    }),

  generateDescription: (payload: {
    videoUrl?: string;
    timestampSeconds?: number;
    videoTitle?: string;
    videoDescription?: string;
    topicHint?: string;
    originTitle?: string;
    creatorCredit?: string;
    selectedFrameUrl?: string;
    selectedFrameUrls?: string[];
  }) =>
    requestJson<{
      description: string;
      sentenceCount: number;
      modelUsed: string;
      providerUsed: AiProvider;
      fallbackNotice?: string;
    }>('/api/generate-description', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createGoogleDoc: (title?: string) =>
    requestJson<{
      ok: boolean;
      documentId: string;
      documentUrl: string;
      title: string;
      message: string;
    }>('/api/docs/create', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  exportToGoogleDoc: (payload: {
    docIdOrUrl?: string;
    itemTitle: string;
    description: string;
    videoUrl: string;
    isOriginalSource: boolean;
    credit: string;
    subscribers: string;
    sources?: Array<{
      videoUrl: string;
      isOriginalSource?: boolean;
      credit: string;
      subscribers: string;
    }>;
    selectedFrameUrl?: string;
    selectedFrameUrls?: string[];
  }) =>
    requestJson<ExportDocResponse>('/api/export-doc', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getHistory: () => requestJson<{ items: HistoryItem[] }>('/api/history'),

  saveHistory: (
    payload: Omit<HistoryItem, 'id' | 'updatedAt'> & { id?: string }
  ) =>
    requestJson<{ ok: boolean; item: HistoryItem }>('/api/history', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteHistoryItem: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  clearHistory: () =>
    requestJson<{ ok: boolean }>('/api/history', { method: 'DELETE' }),

  shutdownApp: () =>
    requestJson<{ ok: boolean; message: string }>('/api/system/shutdown', {
      method: 'POST',
    }),

  refreshHealth: () => requestJson<HealthResponse>('/api/health?refresh=1'),

  getUpdateStatus: () => requestJson<UpdateStatus>('/api/updates/status'),

  startUpdateDownload: () =>
    requestJson<UpdateStatus>('/api/updates/download', { method: 'POST' }),

  installUpdate: () =>
    requestJson<UpdateStatus>('/api/updates/install', { method: 'POST' }),
};
