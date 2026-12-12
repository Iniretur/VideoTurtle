import fs from 'node:fs';
import path from 'node:path';
import { ReverseImageProvider } from '../config.js';
import {
  formatSubscriberCountRu,
  parseVideoUrl,
} from './urlParser.js';
import {
  FetchLike,
  buildCreditString,
  fetchYouTubeChannelInfo,
} from './videoAnalyzer.js';

export interface RawOriginCandidate {
  title: string;
  url: string;
  sourceName?: string;
  thumbnailUrl?: string;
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

const REUPLOAD_OR_AGGREGATOR_PATTERNS = [
  /pinterest\./i,
  /reddit\.com/i,
  /9gag\.com/i,
  /pikabu\.ru/i,
  /aliexpress\./i,
  /temu\.com/i,
  /alibaba\.com/i,
  /ebay\./i,
  /amazon\./i,
  /ozon\.ru/i,
  /wildberries\.ru/i,
  /knowyourmeme\.com/i,
  /imgur\.com/i,
];

const REUPLOAD_TITLE_KEYWORDS = [
  'compilation',
  'top 10',
  'top 5',
  'best gadgets',
  'cool gadgets',
  'amazing inventions',
  'tiktok made me buy',
  'подборка',
  'топ 10',
  'топ-10',
  'товары с алиэкспресс',
  'перезалив',
  'repost',
  'viral shorts',
];

const OFFICIAL_KEYWORDS = [
  'official',
  'официальный',
  'launch',
  'introducing',
  'meet the',
  'trailer',
  'kickstarter',
  'indiegogo',
  'product',
];

function extractDomain(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  } catch {
    return '';
  }
}

function detectPlatformAndHandle(
  url: string,
  domain: string,
  sourceName?: string,
  title?: string
): { platform: string; handle: string; author: string } {
  try {
    const u = new URL(url);
    if (domain === 'youtube.com' || domain === 'youtu.be' || domain.endsWith('.youtube.com')) {
      const handleMatch = u.pathname.match(/^\/(@[a-zA-Z0-9._-]+)/);
      const author = sourceName?.replace(/\s*-\s*YouTube$/i, '').trim() || 'YouTube';
      const handle = handleMatch?.[1] || (author.startsWith('@') ? author : `@${author.replace(/\s+/g, '')}`);
      return { platform: 'YouTube', handle, author };
    }

    if (domain === 'instagram.com' || domain.endsWith('.instagram.com')) {
      const parts = u.pathname.split('/').filter(Boolean);
      let user = '';
      if (parts[0] && !['p', 'reel', 'reels', 'tv', 'explore', 'stories'].includes(parts[0])) {
        user = parts[0];
      }
      const author = user || sourceName || 'Instagram';
      const handle = `@${author.replace(/^@/, '').replace(/\s+/g, '')}`;
      return { platform: 'Instagram', handle, author };
    }

    if (domain === 'tiktok.com' || domain.endsWith('.tiktok.com')) {
      const match = u.pathname.match(/\/@([a-zA-Z0-9._-]+)/);
      const author = match?.[1] || sourceName || 'TikTok';
      const handle = `@${author.replace(/^@/, '').replace(/\s+/g, '')}`;
      return { platform: 'TikTok', handle, author };
    }

    if (domain === 'x.com' || domain === 'twitter.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      const user = parts[0] && !['i', 'intent', 'search', 'home'].includes(parts[0]) ? parts[0] : '';
      const author = user || sourceName || 'X';
      return { platform: 'X', handle: `@${author.replace(/^@/, '')}`, author };
    }

    if (domain.includes('kickstarter.com')) {
      const brand = sourceName || title?.split(/[-–|:]/)[0]?.trim() || 'Kickstarter';
      return {
        platform: 'Kickstarter',
        handle: `@${brand.replace(/[^a-zA-Z0-9а-яА-ЯёЁ._-]/g, '') || 'Kickstarter'}`,
        author: brand,
      };
    }

    if (domain.includes('indiegogo.com')) {
      const brand = sourceName || title?.split(/[-–|:]/)[0]?.trim() || 'Indiegogo';
      return {
        platform: 'Indiegogo',
        handle: `@${brand.replace(/[^a-zA-Z0-9а-яА-ЯёЁ._-]/g, '') || 'Indiegogo'}`,
        author: brand,
      };
    }
  } catch {
    // Fallback below
  }

  const brandBase = domain.split('.')[0] || sourceName || 'Web';
  return {
    platform: 'Сайт бренда',
    handle: `@${brandBase}`,
    author: sourceName || domain || 'Web',
  };
}

/**
 * Ranks reverse image search matches so official product/brand YouTube channels,
 * official Instagram/TikTok profiles, and official brand/crowdfunding pages
 * consistently rank higher than compilations, marketplaces, and re-uploaders.
 */
export function rankOriginCandidates(
  candidates: RawOriginCandidate[],
  hintQuery?: string
): RankedOriginSource[] {
  const seenUrls = new Set<string>();
  const hintTokens = (hintQuery || '')
    .toLowerCase()
    .split(/[^a-zA-Z0-9а-яА-ЯёЁ]+/)
    .filter((t) => t.length >= 3);

  const ranked: RankedOriginSource[] = [];

  candidates.forEach((cand, index) => {
    const cleanUrl = (cand.url || '').trim();
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) return;
    if (seenUrls.has(cleanUrl)) return;
    seenUrls.add(cleanUrl);

    const domain = extractDomain(cleanUrl);
    if (!domain) return;

    const { platform, handle, author } = detectPlatformAndHandle(
      cleanUrl,
      domain,
      cand.sourceName,
      cand.title
    );

    const hay = `${cand.title || ''} ${cand.sourceName || ''} ${cleanUrl}`.toLowerCase();
    let score = 50;
    let isOfficial = false;

    // Platform priority weighting
    if (platform === 'YouTube') {
      score += 40;
    } else if (platform === 'Instagram' || platform === 'TikTok') {
      score += 32;
    } else if (platform === 'Kickstarter' || platform === 'Indiegogo') {
      score += 36;
      isOfficial = true;
    } else if (platform === 'X') {
      score += 22;
    }

    // Official brand/channel signals
    if (OFFICIAL_KEYWORDS.some((kw) => hay.includes(kw))) {
      score += 22;
      isOfficial = true;
    }

    // Domain matches hint tokens (e.g., brand domain matches product name)
    const brandCore = domain.split('.')[0] || '';
    if (
      brandCore.length >= 3 &&
      hintTokens.some((tok) => brandCore.includes(tok) || tok.includes(brandCore))
    ) {
      score += 28;
      isOfficial = true;
    }

    // Author/channel matches hint tokens
    const authorLower = author.toLowerCase();
    if (
      hintTokens.some(
        (tok) => tok.length >= 4 && authorLower.includes(tok)
      )
    ) {
      score += 20;
      isOfficial = true;
    }

    // Penalize aggregators, marketplaces, and compilation re-uploaders
    const isAggregatorDomain = REUPLOAD_OR_AGGREGATOR_PATTERNS.some((rx) => rx.test(domain));
    if (isAggregatorDomain) {
      score -= 45;
      isOfficial = false;
    }

    const isCompilationTitle = REUPLOAD_TITLE_KEYWORDS.some((kw) => hay.includes(kw));
    if (isCompilationTitle) {
      score -= 35;
      isOfficial = false;
    }

    // Promote clean YouTube watch/channel links without compilation signals as strong official candidates
    if (platform === 'YouTube' && !isCompilationTitle && score >= 95) {
      isOfficial = true;
    }

    let badgeRu = 'Веб-источник';
    if (isAggregatorDomain || isCompilationTitle) {
      badgeRu = 'Возможный перезалив';
    } else if (isOfficial && platform === 'YouTube') {
      badgeRu = 'Официальный YouTube';
    } else if (isOfficial && (platform === 'Instagram' || platform === 'TikTok')) {
      badgeRu = `Официальный ${platform}`;
    } else if (isOfficial) {
      badgeRu = 'Официальный бренд';
    } else if (platform === 'YouTube') {
      badgeRu = 'YouTube-канал';
    } else if (platform === 'Instagram' || platform === 'TikTok' || platform === 'X') {
      badgeRu = `Профиль ${platform}`;
    }

    const serviceLabel =
      platform === 'Сайт бренда' ? domain : platform;

    ranked.push({
      id: `origin-${index}-${ ranked.length }`,
      title: cand.title || author || domain,
      url: cleanUrl,
      domain,
      platform,
      channelOrAuthor: author,
      handle,
      credit: buildCreditString(handle, serviceLabel),
      subscribersFormatted: '',
      isOfficial,
      badgeRu,
      score,
      thumbnailUrl: cand.thumbnailUrl,
    });
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

async function enrichYouTubeSourcesWithSubscribers(
  sources: RankedOriginSource[],
  youtubeApiKey: string,
  fetchFn: FetchLike
): Promise<void> {
  if (!youtubeApiKey) return;

  const ytSources = sources.filter((s) => s.platform === 'YouTube').slice(0, 5);
  for (const src of ytSources) {
    try {
      const parsed = parseVideoUrl(src.url);
      if (parsed.platform !== 'youtube' || !parsed.videoId) continue;

      const videoUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
      videoUrl.searchParams.set('part', 'snippet');
      videoUrl.searchParams.set('id', parsed.videoId);
      videoUrl.searchParams.set('key', youtubeApiKey);

      const vRes = await fetchFn(videoUrl.toString());
      if (!vRes.ok) continue;
      const vData = (await vRes.json()) as {
        items?: Array<{ snippet?: { channelId?: string; channelTitle?: string } }>;
      };
      const snippet = vData.items?.[0]?.snippet;
      if (!snippet?.channelId) continue;

      const chan = await fetchYouTubeChannelInfo(snippet.channelId, youtubeApiKey, fetchFn);
      if (chan.channelTitle) {
        src.channelOrAuthor = chan.channelTitle;
      }
      if (chan.channelHandle) {
        src.handle = chan.channelHandle;
        src.credit = buildCreditString(chan.channelHandle, 'YouTube');
      } else if (snippet.channelTitle) {
        src.handle = `@${snippet.channelTitle.replace(/\s+/g, '')}`;
        src.credit = buildCreditString(src.handle, 'YouTube');
      }
      if (chan.subscriberCount !== undefined) {
        src.subscriberCount = chan.subscriberCount;
        src.subscribersFormatted =
          chan.subscribersFormatted || formatSubscriberCountRu(chan.subscriberCount);
      }
    } catch {
      // Best-effort enrichment; keep original source entry if YouTube lookup fails
    }
  }
}

async function searchWithSerpApi(
  publicImageUrl: string,
  serpApiKey: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!serpApiKey) {
    throw new Error(
      'Не указан ключ SerpApi. Откройте «Настройки» и введите SerpApi API Key (или переключитесь на Google Cloud Vision).'
    );
  }

  const endpoint = new URL('https://serpapi.com/search.json');
  endpoint.searchParams.set('engine', 'google_lens');
  endpoint.searchParams.set('url', publicImageUrl);
  endpoint.searchParams.set('api_key', serpApiKey);
  endpoint.searchParams.set('hl', 'ru');

  const res = await fetchFn(endpoint.toString());
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new Error('Неверный ключ SerpApi или доступ запрещён. Проверьте ключ в Настройках.');
    }
    if (res.status === 429) {
      throw new Error('Превышен лимит запросов SerpApi. Подождите немного или проверьте тариф.');
    }
    throw new Error(`Ошибка запроса к SerpApi (код ${res.status}).`);
  }

  const data = (await res.json()) as {
    error?: string;
    visual_matches?: Array<{
      title?: string;
      link?: string;
      source?: string;
      thumbnail?: string;
    }>;
    exact_matches?: Array<{
      title?: string;
      link?: string;
      source?: string;
      thumbnail?: string;
    }>;
  };

  if (data.error) {
    throw new Error(`SerpApi вернул ошибку: ${data.error}`);
  }

  const combined = [...(data.exact_matches || []), ...(data.visual_matches || [])];
  return combined
    .filter((item) => Boolean(item.link))
    .map((item) => ({
      title: item.title || item.source || 'Источник',
      url: item.link!,
      sourceName: item.source,
      thumbnailUrl: item.thumbnail,
    }));
}

async function searchWithGoogleVision(
  imageBase64OrUrl: { base64?: string; imageUri?: string },
  visionApiKey: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!visionApiKey) {
    throw new Error(
      'Не указан ключ Google Cloud Vision API. Откройте «Настройки» и добавьте ключ.'
    );
  }

  const endpoint = `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(
    visionApiKey
  )}`;

  const imagePayload = imageBase64OrUrl.base64
    ? { content: imageBase64OrUrl.base64 }
    : { source: { imageUri: imageBase64OrUrl.imageUri } };

  const res = await fetchFn(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requests: [
        {
          image: imagePayload,
          features: [{ type: 'WEB_DETECTION', maxResults: 20 }],
        },
      ],
    }),
  });

  if (!res.ok) {
    if (res.status === 400 || res.status === 403) {
      throw new Error(
        'Ошибка доступа к Google Cloud Vision API. Убедитесь, что Cloud Vision API включён в Google Cloud и ключ корректен.'
      );
    }
    throw new Error(`Ошибка запроса к Google Cloud Vision API (код ${res.status}).`);
  }

  const data = (await res.json()) as {
    responses?: Array<{
      error?: { message?: string };
      webDetection?: {
        pagesWithMatchingImages?: Array<{
          url?: string;
          pageTitle?: string;
          fullMatchingImages?: Array<{ url?: string }>;
          partialMatchingImages?: Array<{ url?: string }>;
        }>;
      };
    }>;
  };

  const first = data.responses?.[0];
  if (first?.error?.message) {
    throw new Error(`Google Vision API: ${first.error.message}`);
  }

  const pages = first?.webDetection?.pagesWithMatchingImages || [];
  return pages
    .filter((p) => Boolean(p.url))
    .map((p) => ({
      title: (p.pageTitle || '').replace(/<[^>]+>/g, '').trim() || 'Веб-страница',
      url: p.url!,
      thumbnailUrl:
        p.fullMatchingImages?.[0]?.url || p.partialMatchingImages?.[0]?.url,
    }));
}

export interface FindOriginOptions {
  imageUrl: string;
  uploadsDir: string;
  provider: ReverseImageProvider;
  serpApiKey: string;
  googleVisionApiKey: string;
  youtubeApiKey: string;
  hintQuery?: string;
  uploadTempPublicUrl?: (localFilePath: string) => Promise<{
    publicUrl: string;
    cleanup: () => Promise<void>;
  } | null>;
  fetchFn?: FetchLike;
}

export function resolveLocalUploadPath(imageUrl: string, uploadsDir: string): string | null {
  let pathname = imageUrl;
  if (/^https?:\/\//i.test(imageUrl)) {
    try {
      const u = new URL(imageUrl);
      if (u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
        return null;
      }
      pathname = u.pathname;
    } catch {
      return null;
    }
  }
  if (pathname.startsWith('/uploads/')) {
    const filename = path.basename(pathname);
    const fullPath = path.join(uploadsDir, filename);
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }
  return null;
}

export async function findImageOrigin(
  options: FindOriginOptions
): Promise<RankedOriginSource[]> {
  const fetchFn = options.fetchFn || fetch;
  const localPath = resolveLocalUploadPath(options.imageUrl, options.uploadsDir);
  let rawCandidates: RawOriginCandidate[] = [];

  if (options.provider === 'vision') {
    if (localPath) {
      const base64 = fs.readFileSync(localPath).toString('base64');
      rawCandidates = await searchWithGoogleVision({ base64 }, options.googleVisionApiKey, fetchFn);
    } else {
      rawCandidates = await searchWithGoogleVision(
        { imageUri: options.imageUrl },
        options.googleVisionApiKey,
        fetchFn
      );
    }
  } else {
    // SerpApi (Google Lens) requires a publicly reachable HTTPS URL
    if (localPath) {
      if (options.uploadTempPublicUrl) {
        const temp = await options.uploadTempPublicUrl(localPath);
        if (temp) {
          try {
            rawCandidates = await searchWithSerpApi(
              temp.publicUrl,
              options.serpApiKey,
              fetchFn
            );
          } finally {
            await temp.cleanup().catch(() => undefined);
          }
        } else if (options.googleVisionApiKey) {
          // Seamless fallback to Vision API if Vision key is also configured
          const base64 = fs.readFileSync(localPath).toString('base64');
          rawCandidates = await searchWithGoogleVision(
            { base64 },
            options.googleVisionApiKey,
            fetchFn
          );
        } else {
          throw new Error(
            'Для поиска по локально загруженному скриншоту через SerpApi подключите аккаунт Google (чтобы создать временную ссылку на кадр) или выберите Google Cloud Vision в Настройках.'
          );
        }
      } else {
        throw new Error(
          'SerpApi требует публичный URL изображения. Подключите Google-аккаунт или используйте Google Cloud Vision для локальных скриншотов.'
        );
      }
    } else {
      rawCandidates = await searchWithSerpApi(options.imageUrl, options.serpApiKey, fetchFn);
    }
  }

  const ranked = rankOriginCandidates(rawCandidates, options.hintQuery);
  await enrichYouTubeSourcesWithSubscribers(ranked, options.youtubeApiKey, fetchFn);
  return ranked.slice(0, 12);
}
