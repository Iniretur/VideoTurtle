import fs from 'node:fs';
import path from 'node:path';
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
  foundVia?: string;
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
  /bit\.ly/i,
  /tinyurl\.com/i,
  /amzn\.to/i,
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
  'credit',
  'source',
  'original',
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
      const handle =
        handleMatch?.[1] ||
        (author.startsWith('@') ? author : `@${author.replace(/\s+/g, '')}`);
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
      const user =
        parts[0] && !['i', 'intent', 'search', 'home'].includes(parts[0])
          ? parts[0]
          : '';
      const author = user || sourceName || 'X';
      return { platform: 'X', handle: `@${author.replace(/^@/, '')}`, author };
    }

    if (domain === 'facebook.com' || domain === 'fb.watch' || domain.endsWith('.facebook.com')) {
      const parts = u.pathname.split('/').filter(Boolean);
      const user =
        parts[0] && !['watch', 'reel', 'share', 'video.php', 'groups', 'events'].includes(parts[0])
          ? parts[0]
          : '';
      const author = user || sourceName || 'Facebook';
      return {
        platform: 'Facebook',
        handle: `@${author.replace(/^@/, '').replace(/\s+/g, '')}`,
        author,
      };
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
 * Extracts creator/brand URLs directly from a video's description text
 * (100% free, zero external API calls).
 */
export function extractOriginLinksFromDescription(
  descriptionText?: string
): RawOriginCandidate[] {
  if (!descriptionText || !descriptionText.trim()) return [];
  const results: RawOriginCandidate[] = [];
  const lines = descriptionText.split(/\r?\n/);

  for (const line of lines) {
    const urls = line.match(/https?:\/\/[^\s<>"')]+/gi);
    if (!urls) continue;
    for (const rawUrl of urls) {
      const cleaned = rawUrl.replace(/[.,;!?]+$/, '');
      const domain = extractDomain(cleaned);
      if (!domain) continue;
      // Skip generic subscription/donation/social-share noise
      if (/patreon\.com|buymeacoffee|linktr\.ee|t\.me\/s\//i.test(cleaned)) continue;

      const labelPart = line
        .replace(rawUrl, '')
        .replace(/[:\-–—|]+$/, '')
        .trim();

      results.push({
        title: labelPart || `Источник из описания (${domain})`,
        url: cleaned,
        sourceName: labelPart || domain,
        foundVia: 'Из описания ролика',
      });
    }
  }

  return results;
}

/**
 * Ranks discovered sources so official product/brand YouTube channels,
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

    if (platform === 'YouTube') {
      score += 40;
    } else if (platform === 'Instagram' || platform === 'TikTok') {
      score += 32;
    } else if (platform === 'Facebook') {
      score += 28;
    } else if (platform === 'Kickstarter' || platform === 'Indiegogo') {
      score += 36;
      isOfficial = true;
    } else if (platform === 'X') {
      score += 22;
    }

    if (OFFICIAL_KEYWORDS.some((kw) => hay.includes(kw))) {
      score += 22;
      isOfficial = true;
    }

    const brandCore = domain.split('.')[0] || '';
    if (
      brandCore.length >= 3 &&
      hintTokens.some((tok) => brandCore.includes(tok) || tok.includes(brandCore))
    ) {
      score += 28;
      isOfficial = true;
    }

    const authorLower = author.toLowerCase();
    if (
      hintTokens.some((tok) => tok.length >= 4 && authorLower.includes(tok))
    ) {
      score += 20;
      isOfficial = true;
    }

    const isAggregatorDomain = REUPLOAD_OR_AGGREGATOR_PATTERNS.some((rx) =>
      rx.test(domain)
    );
    if (isAggregatorDomain) {
      score -= 45;
      isOfficial = false;
    }

    const isCompilationTitle = REUPLOAD_TITLE_KEYWORDS.some((kw) =>
      hay.includes(kw)
    );
    if (isCompilationTitle) {
      score -= 35;
      isOfficial = false;
    }

    if (platform === 'YouTube' && !isCompilationTitle && score >= 95) {
      isOfficial = true;
    }

    let badgeRu = 'Веб-источник';
    if (isAggregatorDomain || isCompilationTitle) {
      badgeRu = 'Возможный перезалив';
    } else if (isOfficial && platform === 'YouTube') {
      badgeRu = 'Официальный YouTube';
    } else if (isOfficial && (platform === 'Instagram' || platform === 'TikTok' || platform === 'Facebook')) {
      badgeRu = `Официальный ${platform}`;
    } else if (isOfficial) {
      badgeRu = 'Официальный бренд';
    } else if (platform === 'YouTube') {
      badgeRu = 'YouTube-канал';
    } else if (platform === 'Instagram' || platform === 'TikTok' || platform === 'Facebook' || platform === 'X') {
      badgeRu = `Профиль ${platform}`;
    }

    const serviceLabel = platform === 'Сайт бренда' ? domain : platform;
    const confidencePercent = Math.max(35, Math.min(99, Math.round((score / 135) * 100)));

    ranked.push({
      id: `origin-${index}-${ranked.length}`,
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
      foundVia: cand.foundVia,
      score,
      confidencePercent,
      thumbnailUrl: cand.thumbnailUrl,
    });
  });

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

async function searchYouTubeFree(
  query: string,
  youtubeApiKey: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!youtubeApiKey || !query.trim()) return [];
  try {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('maxResults', '25');
    url.searchParams.set('q', query.trim());
    url.searchParams.set('key', youtubeApiKey);

    const res = await fetchFn(url.toString());
    if (!res.ok) return [];
    const data = (await res.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          thumbnails?: { medium?: { url?: string }; high?: { url?: string } };
        };
      }>;
    };

    return (data.items || [])
      .filter((item) => Boolean(item.id?.videoId))
      .map((item) => ({
        title: item.snippet?.title || 'YouTube видео',
        url: `https://www.youtube.com/watch?v=${item.id!.videoId}`,
        sourceName: item.snippet?.channelTitle,
        thumbnailUrl:
          item.snippet?.thumbnails?.medium?.url ||
          item.snippet?.thumbnails?.high?.url,
        foundVia: 'YouTube Data API (бесплатный поиск)',
      }));
  } catch {
    return [];
  }
}

async function searchDuckDuckGoInstantFree(
  query: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!query.trim()) return [];
  try {
    const endpoint = new URL('https://api.duckduckgo.com/');
    endpoint.searchParams.set('q', query.trim());
    endpoint.searchParams.set('format', 'json');
    endpoint.searchParams.set('no_html', '1');
    endpoint.searchParams.set('skip_disambig', '1');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetchFn(endpoint.toString(), { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      Heading?: string;
      AbstractURL?: string;
      Results?: Array<{ FirstURL?: string; Text?: string }>;
      RelatedTopics?: Array<{ FirstURL?: string; Text?: string }>;
    };

    const out: RawOriginCandidate[] = [];
    if (data.AbstractURL) {
      out.push({
        title: data.Heading || query,
        url: data.AbstractURL,
        sourceName: data.Heading,
        foundVia: 'Открытый веб-справочник',
      });
    }
    for (const r of data.Results || []) {
      if (r.FirstURL) {
        out.push({
          title: r.Text || data.Heading || 'Официальный сайт',
          url: r.FirstURL,
          foundVia: 'Открытый веб-справочник',
        });
      }
    }
    for (const rt of (data.RelatedTopics || []).slice(0, 4)) {
      if (rt.FirstURL) {
        out.push({
          title: rt.Text || 'Связанный источник',
          url: rt.FirstURL,
          foundVia: 'Открытый веб-справочник',
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

function decodeDdgRedirectUrl(rawHref: string): string {
  const trimmed = rawHref.trim().replace(/&amp;/g, '&');
  if (trimmed.startsWith('//')) {
    return decodeDdgRedirectUrl(`https:${trimmed}`);
  }
  try {
    const u = new URL(trimmed, 'https://html.duckduckgo.com');
    const uddg = u.searchParams.get('uddg');
    if (uddg && /^https?:\/\//i.test(uddg)) {
      return uddg;
    }
    if (/^https?:\/\//i.test(u.href) && !u.hostname.includes('duckduckgo.com')) {
      return u.href;
    }
  } catch {
    // ignore invalid URL
  }
  return '';
}

function stripHtmlTags(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchDuckDuckGoHtmlFree(
  searchQuery: string,
  foundViaLabel: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!searchQuery.trim()) return [];
  try {
    const endpoint = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(
      searchQuery.trim()
    )}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetchFn(endpoint, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const html = await res.text();
    const out: RawOriginCandidate[] = [];
    const linkRegex =
      /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;
    while ((match = linkRegex.exec(html)) !== null && out.length < 15) {
      const targetUrl = decodeDdgRedirectUrl(match[1]);
      const title = stripHtmlTags(match[2]);
      if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) continue;
      out.push({
        title: title || targetUrl,
        url: targetUrl,
        foundVia: foundViaLabel,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function enrichYouTubeSourcesWithSubscribers(
  sources: RankedOriginSource[],
  youtubeApiKey: string,
  fetchFn: FetchLike
): Promise<void> {
  if (!youtubeApiKey) return;

  const ytSources = sources.filter((s) => s.platform === 'YouTube').slice(0, 15);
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
      // Best-effort enrichment
    }
  }
}

export function buildFreeReverseSearchLinks(imageUrl: string): FreeReverseSearchLink[] {
  if (!/^https?:\/\//i.test(imageUrl) || /localhost|127\.0\.0\.1/i.test(imageUrl)) {
    return [
      { label: 'Google Lens', url: 'https://lens.google.com/' },
      { label: 'Bing Visual Search', url: 'https://www.bing.com/visualsearch' },
      { label: 'Яндекс Картинки', url: 'https://yandex.ru/images/' },
    ];
  }
  const encoded = encodeURIComponent(imageUrl);
  return [
    {
      label: 'Google Lens',
      url: `https://lens.google.com/uploadbyurl?url=${encoded}`,
    },
    {
      label: 'Bing Visual Search',
      url: `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${encoded}`,
    },
    {
      label: 'Яндекс Картинки',
      url: `https://yandex.ru/images/search?rpt=imageview&url=${encoded}`,
    },
  ];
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

export interface FindOriginOptions {
  imageUrl: string;
  uploadsDir: string;
  youtubeApiKey: string;
  hintQuery?: string;
  videoDescription?: string;
  fetchFn?: FetchLike;
}

/**
 * 100% Free-Forever Origin Finder:
 * 1. Extracts creator/brand URLs directly from the video description.
 * 2. Searches YouTube Data API v3 (free tier) for official product/brand channels.
 * 3. Queries DuckDuckGo Instant Answer open endpoint for official brand domains.
 * 4. Ranks official sources above compilations/aggregators & provides 1-click free visual search links.
 */
export async function findImageOrigin(
  options: FindOriginOptions
): Promise<{
  sources: RankedOriginSource[];
  freeVisualLinks: FreeReverseSearchLink[];
}> {
  const fetchFn = options.fetchFn || fetch;
  const query = (options.hintQuery || '').trim();

  const [descCandidates, ytCandidates, ddgCandidates, webCandidates, socialCandidates] =
    await Promise.all([
      Promise.resolve(extractOriginLinksFromDescription(options.videoDescription)),
      searchYouTubeFree(query, options.youtubeApiKey, fetchFn),
      searchDuckDuckGoInstantFree(query, fetchFn),
      searchDuckDuckGoHtmlFree(query, 'Веб-поиск (официальные сайты)', fetchFn),
      searchDuckDuckGoHtmlFree(
        query
          ? `${query} site:instagram.com OR site:tiktok.com OR site:facebook.com`
          : '',
        'Соцсети (Instagram / TikTok / Facebook)',
        fetchFn
      ),
    ]);

  const combined = [
    ...descCandidates,
    ...ytCandidates,
    ...socialCandidates,
    ...webCandidates,
    ...ddgCandidates,
  ];
  const ranked = rankOriginCandidates(combined, query);
  await enrichYouTubeSourcesWithSubscribers(ranked, options.youtubeApiKey, fetchFn);

  return {
    sources: ranked.slice(0, 40),
    freeVisualLinks: buildFreeReverseSearchLinks(options.imageUrl),
  };
}
