import {
  ParsedVideoUrl,
  VideoPlatform,
  formatSubscriberCountRu,
  parseVideoUrl,
} from './urlParser.js';

export interface CandidateFrame {
  id: string;
  url: string;
  label: string;
  isCustom?: boolean;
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

export type FetchLike = typeof fetch;

const CHANNEL_CACHE_TTL_MS = 30 * 60 * 1000;
const ANALYSIS_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CHANNEL_CACHE = 200;
const MAX_ANALYSIS_CACHE = 50;

const channelInfoCache = new Map<
  string,
  {
    expiresAt: number;
    data: {
      channelTitle?: string;
      channelHandle?: string;
      subscriberCount?: number;
      subscribersFormatted?: string;
    };
  }
>();

const videoAnalysisCache = new Map<
  string,
  { expiresAt: number; data: Omit<VideoAnalysisResult, 'parsed'> }
>();

export function clearVideoAnalyzerCache(): void {
  channelInfoCache.clear();
  videoAnalysisCache.clear();
}

function normalizeHandle(raw?: string, fallbackName?: string): string {
  if (raw && raw.trim()) {
    const clean = raw.trim();
    return clean.startsWith('@') ? clean : `@${clean.replace(/\s+/g, '')}`;
  }
  if (fallbackName && fallbackName.trim()) {
    const trimmed = fallbackName.trim();
    return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
  }
  return '@unknown';
}

export function buildCreditString(handleOrName: string, platformLabel: string): string {
  const handle = normalizeHandle(handleOrName);
  return `${handle} / ${platformLabel}`;
}

async function checkImageExists(url: string, fetchFn: FetchLike): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetchFn(url, { method: 'HEAD', signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

async function buildYouTubeFrames(
  videoId: string,
  apiThumbUrl: string | undefined,
  fetchFn: FetchLike
): Promise<CandidateFrame[]> {
  const maxResUrl = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
  const sdResUrl = `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`;
  const hqDefaultUrl = apiThumbUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const [hasMaxRes, hasSdRes] = await Promise.all([
    checkImageExists(maxResUrl, fetchFn),
    checkImageExists(sdResUrl, fetchFn),
  ]);

  const candidates: CandidateFrame[] = [];
  if (hasMaxRes) {
    candidates.push({
      id: `yt-${videoId}-maxres`,
      url: maxResUrl,
      label: 'Обложка (HD 1280p)',
    });
  }
  if (hasSdRes) {
    candidates.push({
      id: `yt-${videoId}-sd`,
      url: sdResUrl,
      label: 'Обложка (SD 640p)',
    });
  }
  if (!hasMaxRes && !hasSdRes) {
    candidates.push({
      id: `yt-${videoId}-hq`,
      url: hqDefaultUrl,
      label: 'Обложка видео',
    });
  }

  candidates.push(
    {
      id: `yt-${videoId}-frame1`,
      url: `https://i.ytimg.com/vi/${videoId}/hq1.jpg`,
      label: 'Кадр 1 (начало)',
    },
    {
      id: `yt-${videoId}-frame2`,
      url: `https://i.ytimg.com/vi/${videoId}/hq2.jpg`,
      label: 'Кадр 2 (середина)',
    },
    {
      id: `yt-${videoId}-frame3`,
      url: `https://i.ytimg.com/vi/${videoId}/hq3.jpg`,
      label: 'Кадр 3 (финал)',
    }
  );

  if (hasMaxRes || hasSdRes) {
    candidates.push({
      id: `yt-${videoId}-frame0`,
      url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      label: 'Кадр 4 (общий)',
    });
  }

  return candidates;
}

export async function fetchYouTubeChannelInfo(
  channelId: string,
  youtubeApiKey: string,
  fetchFn: FetchLike = fetch
): Promise<{
  channelTitle?: string;
  channelHandle?: string;
  subscriberCount?: number;
  subscribersFormatted?: string;
}> {
  const useCache = fetchFn === fetch;
  if (useCache) {
    const cached = channelInfoCache.get(channelId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const chanUrl = new URL('https://www.googleapis.com/youtube/v3/channels');
  chanUrl.searchParams.set('part', 'snippet,statistics');
  chanUrl.searchParams.set('id', channelId);
  chanUrl.searchParams.set('key', youtubeApiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  const res = await fetchFn(chanUrl.toString(), { signal: controller.signal }).finally(() =>
    clearTimeout(timer)
  );
  if (!res.ok) {
    return {};
  }
  const data = (await res.json()) as {
    items?: Array<{
      snippet?: { title?: string; customUrl?: string };
      statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean };
    }>;
  };
  const item = data.items?.[0];
  if (!item) return {};

  const subCount =
    !item.statistics?.hiddenSubscriberCount && item.statistics?.subscriberCount
      ? Number(item.statistics.subscriberCount)
      : undefined;

  const info = {
    channelTitle: item.snippet?.title,
    channelHandle: item.snippet?.customUrl
      ? normalizeHandle(item.snippet.customUrl)
      : undefined,
    subscriberCount: Number.isFinite(subCount) ? subCount : undefined,
    subscribersFormatted: formatSubscriberCountRu(subCount),
  };

  if (useCache) {
    if (channelInfoCache.size >= MAX_CHANNEL_CACHE) {
      const oldest = channelInfoCache.keys().next().value;
      if (oldest) channelInfoCache.delete(oldest);
    }
    channelInfoCache.set(channelId, {
      expiresAt: Date.now() + CHANNEL_CACHE_TTL_MS,
      data: info,
    });
  }

  return info;
}

async function analyzeYouTubeVideo(
  parsed: ParsedVideoUrl,
  youtubeApiKey: string,
  fetchFn: FetchLike
): Promise<VideoAnalysisResult> {
  const videoId = parsed.videoId!;
  const warnings: string[] = [];
  let title = '';
  let description = '';
  let channelTitle = '';
  let channelHandle = '';
  let channelId = '';
  let subscriberCount: number | undefined;
  let subscribersFormatted = '';
  let apiThumbUrl: string | undefined;

  if (youtubeApiKey) {
    const videoApiUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videoApiUrl.searchParams.set('part', 'snippet,statistics');
    videoApiUrl.searchParams.set('id', videoId);
    videoApiUrl.searchParams.set('key', youtubeApiKey);

    const res = await fetchFn(videoApiUrl.toString());
    if (res.ok) {
      const json = (await res.json()) as {
        items?: Array<{
          snippet?: {
            title?: string;
            description?: string;
            channelId?: string;
            channelTitle?: string;
            thumbnails?: Record<string, { url?: string }>;
          };
        }>;
      };
      const item = json.items?.[0];
      if (!item) {
        throw new Error(
          'Видео YouTube не найдено или доступ к нему ограничен (приватное видео).'
        );
      }
      title = item.snippet?.title || '';
      description = item.snippet?.description || '';
      channelTitle = item.snippet?.channelTitle || '';
      channelId = item.snippet?.channelId || '';
      apiThumbUrl =
        item.snippet?.thumbnails?.maxres?.url ||
        item.snippet?.thumbnails?.standard?.url ||
        item.snippet?.thumbnails?.high?.url;

      if (channelId) {
        const chanInfo = await fetchYouTubeChannelInfo(channelId, youtubeApiKey, fetchFn);
        channelHandle =
          chanInfo.channelHandle || normalizeHandle(undefined, channelTitle);
        subscriberCount = chanInfo.subscriberCount;
        subscribersFormatted = chanInfo.subscribersFormatted || '';
      }
    } else if (res.status === 400 || res.status === 403) {
      warnings.push(
        'Ключ YouTube Data API отклонен или исчерпана квота — использованы базовые данные oEmbed (без числа подписчиков).'
      );
    }
  } else {
    warnings.push(
      'Ключ YouTube Data API не указан в Настройках — загружены базовые метаданные без количества подписчиков.'
    );
  }

  // Fallback to official YouTube oEmbed if Data API wasn't used or didn't return title
  if (!title) {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const oembedRes = await fetchFn(oembedUrl);
    if (oembedRes.ok) {
      const oembed = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
        author_url?: string;
        thumbnail_url?: string;
      };
      title = oembed.title || `Видео YouTube (${videoId})`;
      channelTitle = oembed.author_name || 'YouTube';
      if (oembed.author_url) {
        const handleMatch = oembed.author_url.match(/\/(@[^/?#]+)/);
        if (handleMatch?.[1]) {
          channelHandle = handleMatch[1];
        }
      }
      apiThumbUrl = apiThumbUrl || oembed.thumbnail_url;
    } else {
      title = parsed.topicHint || `Видео YouTube (${videoId})`;
      channelTitle = 'YouTube';
    }
  }

  if (!channelHandle) {
    channelHandle = normalizeHandle(undefined, channelTitle || 'YouTube');
  }

  const frames = await buildYouTubeFrames(videoId, apiThumbUrl, fetchFn);
  const credit = buildCreditString(channelHandle, 'YouTube');

  return {
    parsed,
    title,
    description,
    channelTitle,
    channelHandle,
    channelUrl: channelId ? `https://www.youtube.com/channel/${channelId}` : undefined,
    subscriberCount,
    subscribersFormatted,
    credit,
    frames,
    warnings,
  };
}

function getOembedEndpoint(platform: VideoPlatform, normalizedUrl: string): string | null {
  if (platform === 'tiktok') {
    return `https://www.tiktok.com/oembed?url=${encodeURIComponent(normalizedUrl)}`;
  }
  if (platform === 'vimeo') {
    return `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(normalizedUrl)}`;
  }
  // Noembed is a clean public oEmbed gateway supporting standard oEmbed providers without scraping
  return `https://noembed.com/embed?url=${encodeURIComponent(normalizedUrl)}`;
}

export async function analyzeVideo(
  rawUrl: string,
  topicOrTimestamp: string | undefined,
  youtubeApiKey: string,
  fetchFn: FetchLike = fetch
): Promise<VideoAnalysisResult> {
  const parsed = parseVideoUrl(rawUrl, topicOrTimestamp);
  const useCache = fetchFn === fetch;
  const cacheKey = `${parsed.normalizedUrl}|yt:${youtubeApiKey ? '1' : '0'}`;

  if (useCache) {
    const cached = videoAnalysisCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ...cached.data,
        parsed,
      };
    }
  }

  let result: VideoAnalysisResult;
  if (parsed.platform === 'youtube' && parsed.videoId) {
    result = await analyzeYouTubeVideo(parsed, youtubeApiKey, fetchFn);
  } else {

  const warnings: string[] = [];
  let title = parsed.topicHint || '';
  let channelTitle = '';
  let channelHandle = parsed.creatorHandle || '';
  const frames: CandidateFrame[] = [];

  const oembedEndpoint = getOembedEndpoint(parsed.platform, parsed.normalizedUrl);
  if (oembedEndpoint) {
    try {
      const res = await fetchFn(oembedEndpoint);
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          author_name?: string;
          author_url?: string;
          thumbnail_url?: string;
          error?: string;
        };
        if (!data.error) {
          title = data.title || title;
          channelTitle = data.author_name || channelTitle;
          if (!channelHandle && data.author_url) {
            const match = data.author_url.match(/\/@?([a-zA-Z0-9._-]+)\/?$/);
            if (match?.[1]) {
              channelHandle = `@${match[1].replace(/^@/, '')}`;
            }
          }
          if (!channelHandle && data.author_name) {
            channelHandle = normalizeHandle(undefined, data.author_name);
          }
          if (data.thumbnail_url) {
            frames.push({
              id: `${parsed.platform}-thumb-1`,
              url: data.thumbnail_url,
              label: `Превью ${parsed.platformLabel}`,
            });
          }
        }
      }
    } catch {
      // Non-fatal: user can upload a manual screenshot
    }
  }

  if (frames.length === 0) {
    warnings.push(
      `Платформа ${parsed.platformLabel} не предоставила открытое превью через официальный oEmbed API. Пожалуйста, загрузите или вставьте свой скриншот кадра.`
    );
  }

  if (!title) {
    title = `Видео ${parsed.platformLabel}`;
  }
  if (!channelHandle) {
    channelHandle = parsed.creatorHandle || `@${parsed.platform}`;
  }

    result = {
      parsed,
      title,
      description: '',
      channelTitle: channelTitle || channelHandle,
      channelHandle,
      subscribersFormatted: '',
      credit: buildCreditString(channelHandle, parsed.platformLabel),
      frames,
      warnings,
    };
  }

  if (useCache) {
    if (videoAnalysisCache.size >= MAX_ANALYSIS_CACHE) {
      const oldest = videoAnalysisCache.keys().next().value;
      if (oldest) videoAnalysisCache.delete(oldest);
    }
    const { parsed: _parsed, ...rest } = result;
    videoAnalysisCache.set(cacheKey, {
      expiresAt: Date.now() + ANALYSIS_CACHE_TTL_MS,
      data: rest,
    });
  }

  return result;
}
