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
import {
  extractSearchQueriesFromTranscript,
  extractTranscriptSnippet,
} from './transcriptService.js';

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

    if (domain === 'vimeo.com' || domain.endsWith('.vimeo.com')) {
      const parts = u.pathname.split('/').filter(Boolean);
      const user =
        parts[0] && !/^\d+$/.test(parts[0]) && !['channels', 'groups', 'search', 'watch'].includes(parts[0])
          ? parts[0]
          : '';
      const author = user || sourceName || 'Vimeo';
      return {
        platform: 'Vimeo',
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
  hintQuery?: string,
  contextText?: string
): RankedOriginSource[] {
  const normalizeCandidateUrl = (raw: string): string => {
    try {
      const u = new URL(raw);
      const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'igshid', 'si'];
      for (const p of dropParams) u.searchParams.delete(p);
      return u.toString().replace(/\/+$/, '');
    } catch {
      return raw.replace(/\/+$/, '');
    }
  };

  const mergedMap = new Map<
    string,
    { cand: RawOriginCandidate; viaSet: Set<string>; count: number }
  >();
  for (const cand of candidates) {
    const cleanUrl = (cand.url || '').trim();
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) continue;
    const normKey = normalizeCandidateUrl(cleanUrl);
    const existing = mergedMap.get(normKey);
    if (existing) {
      existing.count += 1;
      if (cand.foundVia) existing.viaSet.add(cand.foundVia);
      if (!existing.cand.thumbnailUrl && cand.thumbnailUrl) {
        existing.cand.thumbnailUrl = cand.thumbnailUrl;
      }
      if ((!existing.cand.sourceName || existing.cand.sourceName.length < 3) && cand.sourceName) {
        existing.cand.sourceName = cand.sourceName;
      }
    } else {
      const viaSet = new Set<string>();
      if (cand.foundVia) viaSet.add(cand.foundVia);
      mergedMap.set(normKey, { cand: { ...cand, url: cleanUrl }, viaSet, count: 1 });
    }
  }

  const hintTokens = (hintQuery || '')
    .toLowerCase()
    .split(/[^a-zA-Z0-9а-яА-ЯёЁ]+/)
    .filter((t) => t.length >= 3);

  const contextTokens = (contextText || '')
    .toLowerCase()
    .split(/[^a-zA-Z0-9а-яА-ЯёЁ]+/)
    .filter((t) => t.length >= 4)
    .slice(0, 40);

  const ranked: RankedOriginSource[] = [];
  let index = 0;

  for (const { cand, viaSet } of mergedMap.values()) {
    const cleanUrl = cand.url;
    const domain = extractDomain(cleanUrl);
    if (!domain) continue;

    const { platform, handle, author } = detectPlatformAndHandle(
      cleanUrl,
      domain,
      cand.sourceName,
      cand.title
    );

    const hay = `${cand.title || ''} ${cand.sourceName || ''} ${cleanUrl}`.toLowerCase();
    const titleLower = (cand.title || '').toLowerCase();
    let score = 45;
    let isOfficial = false;

    if (platform === 'YouTube') {
      score += 40;
    } else if (platform === 'Instagram' || platform === 'TikTok') {
      score += 32;
    } else if (platform === 'Vimeo') {
      score += 30;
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
    } else if (
      brandCore.length >= 4 &&
      contextTokens.some((tok) => brandCore.includes(tok) || tok.includes(brandCore))
    ) {
      score += 14;
    }

    const authorLower = author.toLowerCase();
    if (
      hintTokens.some((tok) => tok.length >= 4 && authorLower.includes(tok))
    ) {
      score += 20;
      isOfficial = true;
    }

    // Proportional title-token overlap bonus (0..24)
    if (hintTokens.length > 0) {
      const matchedTokens = hintTokens.filter((tok) => titleLower.includes(tok)).length;
      score += Math.round((matchedTokens / hintTokens.length) * 24);
    }

    // Video description credit & multi-channel corroboration bonuses
    if (viaSet.has('Из описания ролика')) {
      score += 18;
    }
    if (viaSet.size > 1) {
      score += Math.min(28, (viaSet.size - 1) * 14);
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
    const confidencePercent = Math.max(35, Math.min(99, Math.round((score / 155) * 100)));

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
      foundVia: Array.from(viaSet).join(' + ') || cand.foundVia,
      score,
      confidencePercent,
      thumbnailUrl: cand.thumbnailUrl,
    });
    index += 1;
  }

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

async function searchYouTubeHtmlFallback(
  query: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!query.trim()) return [];
  try {
    const endpoint = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      query.trim()
    )}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetchFn(endpoint, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,ru;q=0.8',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const html = await res.text();

    const out: RawOriginCandidate[] = [];
    const seenIds = new Set<string>();
    const videoRendererRegex =
      /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]*?"title":\{"runs":\[\{"text":"((?:\\.|[^"\\])*)"\}/g;
    let m: RegExpExecArray | null;
    while ((m = videoRendererRegex.exec(html)) !== null && out.length < 25) {
      const videoId = m[1];
      if (seenIds.has(videoId)) continue;
      seenIds.add(videoId);
      const rawTitle = m[2].replace(/\\"/g, '"').replace(/\\u0026/g, '&');
      out.push({
        title: rawTitle || 'YouTube видео',
        url: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        foundVia: 'YouTube (открытый поиск)',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchYouTubeFree(
  query: string,
  youtubeApiKey: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!query.trim()) return [];
  if (!youtubeApiKey) {
    return searchYouTubeHtmlFallback(query, fetchFn);
  }
  try {
    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('type', 'video');
    url.searchParams.set('maxResults', '25');
    url.searchParams.set('q', query.trim());
    url.searchParams.set('key', youtubeApiKey);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(url.toString(), { signal: controller.signal }).finally(() =>
      clearTimeout(timer)
    );
    if (!res.ok) return searchYouTubeHtmlFallback(query, fetchFn);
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

    const apiItems = (data.items || [])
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

    if (apiItems.length === 0) {
      return searchYouTubeHtmlFallback(query, fetchFn);
    }
    return apiItems;
  } catch {
    return searchYouTubeHtmlFallback(query, fetchFn);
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

async function searchBraveApi(
  query: string,
  braveApiKey: string,
  fetchFn: FetchLike,
  foundViaLabel = 'Brave Search API'
): Promise<RawOriginCandidate[]> {
  if (!query || !braveApiKey) return [];
  try {
    const endpoint = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(
      query
    )}&count=15`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(endpoint, {
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': braveApiKey,
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const json = (await res.json()) as {
      web?: {
        results?: Array<{
          title?: string;
          url?: string;
          profile?: { name?: string };
          thumbnail?: { src?: string };
        }>;
      };
    };

    const out: RawOriginCandidate[] = [];
    for (const item of json.web?.results || []) {
      if (!item.url || !/^https?:\/\//i.test(item.url)) continue;
      out.push({
        title: item.title || item.url,
        url: item.url,
        sourceName: item.profile?.name,
        thumbnailUrl: item.thumbnail?.src,
        foundVia: foundViaLabel,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchGoogleCustomSearch(
  query: string,
  apiKey: string,
  cx: string,
  fetchFn: FetchLike,
  foundViaLabel = 'Google Custom Search'
): Promise<RawOriginCandidate[]> {
  if (!query || !apiKey || !cx) return [];
  try {
    const url = new URL('https://www.googleapis.com/customsearch/v1');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('cx', cx);
    url.searchParams.set('q', query);
    url.searchParams.set('num', '10');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(url.toString(), { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];

    const json = (await res.json()) as {
      items?: Array<{
        title?: string;
        link?: string;
        displayLink?: string;
        pagemap?: {
          cse_thumbnail?: Array<{ src?: string }>;
          cse_image?: Array<{ src?: string }>;
        };
      }>;
    };

    const out: RawOriginCandidate[] = [];
    for (const item of json.items || []) {
      if (!item.link || !/^https?:\/\//i.test(item.link)) continue;
      out.push({
        title: item.title || item.link,
        url: item.link,
        sourceName: item.displayLink,
        thumbnailUrl:
          item.pagemap?.cse_thumbnail?.[0]?.src ||
          item.pagemap?.cse_image?.[0]?.src,
        foundVia: foundViaLabel,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchKickstarterPublic(
  query: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!query) return [];
  try {
    const endpoint = `https://www.kickstarter.com/projects/search.json?term=${encodeURIComponent(
      query
    )}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(endpoint, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const json = (await res.json()) as {
      projects?: Array<{
        name?: string;
        creator?: { name?: string };
        photo?: { med?: string; full?: string };
        urls?: { web?: { project?: string } };
      }>;
    };

    const out: RawOriginCandidate[] = [];
    for (const proj of (json.projects || []).slice(0, 8)) {
      const projUrl = proj.urls?.web?.project;
      if (!projUrl || !/^https?:\/\//i.test(projUrl)) continue;
      out.push({
        title: proj.name || projUrl,
        url: projUrl,
        sourceName: proj.creator?.name || 'Kickstarter',
        thumbnailUrl: proj.photo?.med || proj.photo?.full,
        foundVia: 'Kickstarter (прямой поиск)',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchVimeoPublic(
  query: string,
  fetchFn: FetchLike
): Promise<RawOriginCandidate[]> {
  if (!query) return [];
  try {
    const endpoint = `https://vimeo.com/search?q=${encodeURIComponent(query)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(endpoint, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const html = await res.text();
    const out: RawOriginCandidate[] = [];
    const seen = new Set<string>();
    const rx = /"uri":"\/videos\/(\d+)"[\s\S]{0,400}?"name":"([^"]{2,180})"/g;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(html)) !== null && out.length < 8) {
      const id = m[1];
      if (seen.has(id)) continue;
      seen.add(id);
      const title = m[2].replace(/\\"/g, '"').replace(/\\u0026/g, '&');
      out.push({
        title,
        url: `https://vimeo.com/${id}`,
        sourceName: 'Vimeo',
        foundVia: 'Vimeo (прямой поиск)',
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
      { label: 'Яндекс Картинки', url: 'https://yandex.ru/images/' },
      { label: 'Yandex Global', url: 'https://yandex.com/images/' },
      { label: 'Bing Visual Search', url: 'https://www.bing.com/visualsearch' },
      { label: 'Google Картинки', url: 'https://images.google.com/' },
      { label: 'TinEye', url: 'https://tineye.com/' },
      { label: 'Baidu 识图', url: 'https://graph.baidu.com/' },
      { label: '360 识图', url: 'https://st.so.com/' },
      { label: 'Sogou 识图', url: 'https://pic.sogou.com/' },
      { label: 'Lenso.ai', url: 'https://lenso.ai/' },
      { label: 'Copyseeker', url: 'https://copyseeker.net/' },
      { label: 'ImgOps', url: 'https://imgops.com/' },
      { label: 'Trace.moe', url: 'https://trace.moe/' },
      { label: 'SauceNAO', url: 'https://saucenao.com/' },
      { label: 'IQDB', url: 'https://iqdb.org/' },
      { label: 'IQDB 3D', url: 'https://3d.iqdb.org/' },
      { label: 'Ascii2D', url: 'https://ascii2d.net/' },
      { label: 'Karma Decay', url: 'https://karmadecay.com/' },
      { label: 'Berify', url: 'https://berify.com/' },
      { label: 'DupliChecker', url: 'https://www.duplichecker.com/reverse-image-search.php' },
      { label: 'SmallSEOTools', url: 'https://smallseotools.com/reverse-image-search/' },
      { label: 'Prepostseo', url: 'https://www.prepostseo.com/reverse-image-search' },
      { label: 'Labnol', url: 'https://www.labnol.org/reverse/' },
      { label: 'FaceCheck.id', url: 'https://facecheck.id/' },
      { label: 'Search4faces', url: 'https://search4faces.com/' },
    ];
  }
  const encoded = encodeURIComponent(imageUrl);
  return [
    {
      label: 'Google Lens',
      url: `https://lens.google.com/uploadbyurl?url=${encoded}`,
    },
    {
      label: 'Яндекс Картинки',
      url: `https://yandex.ru/images/search?rpt=imageview&url=${encoded}`,
    },
    {
      label: 'Yandex Global',
      url: `https://yandex.com/images/search?rpt=imageview&url=${encoded}`,
    },
    {
      label: 'Bing Visual Search',
      url: `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${encoded}`,
    },
    {
      label: 'Google Картинки',
      url: `https://www.google.com/searchbyimage?image_url=${encoded}&client=app`,
    },
    {
      label: 'TinEye',
      url: `https://tineye.com/search?url=${encoded}`,
    },
    {
      label: 'Baidu 识图',
      url: `https://graph.baidu.com/details?isfromtusoupc=1&tn=pc&carousel=0&promotion_name=pc_image_shituindex&extUiData%5BisLogoShow%5D=1&image=${encoded}`,
    },
    {
      label: '360 识图',
      url: `https://st.so.com/r?src=st_www&imgurl=${encoded}`,
    },
    {
      label: 'Sogou 识图',
      url: `https://pic.sogou.com/ris?query=${encoded}&flag=1`,
    },
    {
      label: 'Lenso.ai',
      url: 'https://lenso.ai/',
    },
    {
      label: 'Copyseeker',
      url: 'https://copyseeker.net/',
    },
    {
      label: 'ImgOps',
      url: `https://imgops.com/${imageUrl}`,
    },
    {
      label: 'Trace.moe',
      url: `https://trace.moe/?url=${encoded}`,
    },
    {
      label: 'SauceNAO',
      url: `https://saucenao.com/search.php?url=${encoded}`,
    },
    {
      label: 'IQDB',
      url: `https://iqdb.org/?url=${encoded}`,
    },
    {
      label: 'IQDB 3D',
      url: `https://3d.iqdb.org/?url=${encoded}`,
    },
    {
      label: 'Ascii2D',
      url: `https://ascii2d.net/search/url/${encoded}`,
    },
    {
      label: 'Karma Decay',
      url: `https://karmadecay.com/search?q=${encoded}`,
    },
    {
      label: 'Berify',
      url: 'https://berify.com/',
    },
    {
      label: 'DupliChecker',
      url: 'https://www.duplichecker.com/reverse-image-search.php',
    },
    {
      label: 'SmallSEOTools',
      url: 'https://smallseotools.com/reverse-image-search/',
    },
    {
      label: 'Prepostseo',
      url: 'https://www.prepostseo.com/reverse-image-search',
    },
    {
      label: 'Labnol',
      url: 'https://www.labnol.org/reverse/',
    },
    {
      label: 'FaceCheck.id',
      url: 'https://facecheck.id/',
    },
    {
      label: 'Search4faces',
      url: 'https://search4faces.com/',
    },
  ];
}

async function uploadLocalImageToFreeTempHost(
  localPath: string,
  fetchFn: FetchLike
): Promise<string | null> {
  try {
    const fileBuf = fs.readFileSync(localPath);
    const ext = path.extname(localPath).toLowerCase() || '.jpg';
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : 'image/jpeg';

    // 1. Free anonymous 1-hour temp host: litterbox.catbox.moe
    try {
      const form = new FormData();
      form.append('reqtype', 'fileupload');
      form.append('time', '1h');
      form.append('fileToUpload', new Blob([fileBuf], { type: mime }), path.basename(localPath));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetchFn('https://litterbox.catbox.moe/resources/internals/api.php', {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const text = (await res.text()).trim();
        if (/^https?:\/\//i.test(text)) return text;
      }
    } catch {
      // Try fallback host
    }

    // 2. Fallback free temp host: tmpfiles.org
    try {
      const form = new FormData();
      form.append('file', new Blob([fileBuf], { type: mime }), path.basename(localPath));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetchFn('https://tmpfiles.org/api/v1/upload', {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as { data?: { url?: string } };
        const rawUrl = json.data?.url || '';
        if (/^https?:\/\/tmpfiles\.org\//i.test(rawUrl)) {
          return rawUrl.replace('https://tmpfiles.org/', 'https://tmpfiles.org/dl/');
        }
      }
    } catch {
      // ignore
    }
  } catch {
    // ignore file read error
  }
  return null;
}

const tempPublicImageCache = new Map<string, string>();

export async function resolveVisualSearchLinks(options: {
  imageUrl: string;
  uploadsDir: string;
  fetchFn?: FetchLike;
}): Promise<{ publicImageUrl: string | null; links: FreeReverseSearchLink[] }> {
  const raw = (options.imageUrl || '').trim();
  const fetchFn = options.fetchFn || fetch;
  let publicImageUrl: string | null = null;

  if (/^https?:\/\//i.test(raw) && !/localhost|127\.0\.0\.1/i.test(raw)) {
    publicImageUrl = raw;
  } else {
    const cached = tempPublicImageCache.get(raw);
    if (cached) {
      publicImageUrl = cached;
    } else {
      const localPath = resolveLocalUploadPath(raw, options.uploadsDir);
      if (localPath && fs.existsSync(localPath)) {
        publicImageUrl = await uploadLocalImageToFreeTempHost(localPath, fetchFn);
        if (publicImageUrl) {
          tempPublicImageCache.set(raw, publicImageUrl);
        }
      }
    }
  }

  return {
    publicImageUrl,
    links: buildFreeReverseSearchLinks(publicImageUrl || raw),
  };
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
  braveApiKey?: string;
  googleCseApiKey?: string;
  googleCseCx?: string;
  videoUrl?: string;
  hintQuery?: string;
  videoTitle?: string;
  videoDescription?: string;
  transcriptSnippet?: string;
  timestampSeconds?: number;
  formattedTimestamp?: string;
  aiProvider?: 'gemini' | 'ollama' | 'builtin';
  geminiApiKey?: string;
  geminiModel?: string;
  ollamaUrl?: string;
  ollamaModel?: string;
  fetchFn?: FetchLike;
}

function parseInlineTimestampSec(raw: string): number | null {
  const parts = raw.split(':').map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function extractFocusedDescriptionWindow(
  descriptionText?: string,
  timestampSeconds?: number
): string {
  if (!descriptionText || !descriptionText.trim()) return '';
  if (!timestampSeconds || timestampSeconds <= 0) return descriptionText;

  const lines = descriptionText.split(/\r?\n/);
  const timestamped: Array<{ sec: number; line: string }> = [];
  for (const line of lines) {
    const m = line.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
    if (m) {
      const sec = parseInlineTimestampSec(m[1]);
      if (sec !== null) {
        timestamped.push({ sec, line });
      }
    }
  }

  if (timestamped.length === 0) {
    return descriptionText;
  }

  // Strictly focus on [timestampSeconds - 5 .. timestampSeconds + 15] window
  const windowLines = timestamped
    .filter((item) => item.sec >= timestampSeconds - 5 && item.sec <= timestampSeconds + 15)
    .map((item) => item.line);

  if (windowLines.length > 0) {
    return windowLines.join('\n');
  }

  // Fallback: closest timestamped line at or just before timestampSeconds
  const prior = timestamped
    .filter((item) => item.sec <= timestampSeconds)
    .sort((a, b) => b.sec - a.sec)[0];
  return prior ? prior.line : descriptionText;
}

interface AiOriginDiscovery {
  searchQuery?: string;
  extraQueries?: string[];
  candidates: RawOriginCandidate[];
}

async function identifyOriginsWithSelectedAi(
  options: FindOriginOptions,
  localImagePath: string | null,
  focusedDescription: string,
  transcriptSnippet: string,
  fetchFn: FetchLike
): Promise<AiOriginDiscovery> {
  const provider = options.aiProvider || 'builtin';
  if (provider === 'builtin') {
    return { candidates: [] };
  }
  if (provider === 'gemini' && !options.geminiApiKey) {
    return { candidates: [] };
  }

  const timecodeRule =
    options.timestampSeconds && options.timestampSeconds > 0
      ? `ВАЖНО: Ссылка содержит таймкод ${
          options.formattedTimestamp || `${options.timestampSeconds}с`
        } (${options.timestampSeconds} сек). Учитывай ТОЛЬКО тот продукт/гаджет/материал, который показан начиная с этого таймкода и в последующие 5–10 секунд. Игнорируй остальные товары из других частей видео.`
      : '';

  const prompt = [
    'Ты помогаешь контент-исследователю найти точное название продукта/гаджета и его официальные первоисточники (официальный сайт бренда, официальный YouTube-канал, Instagram, TikTok, Facebook, Kickstarter, Vimeo).',
    timecodeRule,
    options.videoTitle ? `Название видео: ${options.videoTitle}` : '',
    options.hintQuery ? `Подсказка / тема: ${options.hintQuery}` : '',
    focusedDescription ? `Фрагмент описания видео:\n${focusedDescription.slice(0, 1200)}` : '',
    transcriptSnippet
      ? `Фрагмент субтитров/речи у таймкода:\n${transcriptSnippet.slice(0, 750)}`
      : '',
    'Верни СТРОГО валидный JSON без markdown-обёрток:',
    '{"productName":"точное название продукта и бренда","searchQuery":"короткий поисковый запрос для YouTube/Google","extraQueries":["дополнительный запрос (бренд + модель)","ещё вариант запроса"],"officialWebsite":"https://... или пусто","youtubeUrl":"https://... или пусто","instagramUrl":"https://... или пусто","tiktokUrl":"https://... или пусто","facebookUrl":"https://... или пусто","kickstarterUrl":"https://... или пусто","vimeoUrl":"https://... или пусто"}',
  ]
    .filter(Boolean)
    .join('\n\n');

  let imageBase64 = '';
  let imageMime = 'image/jpeg';
  if (localImagePath) {
    try {
      const buf = fs.readFileSync(localImagePath);
      imageBase64 = buf.toString('base64');
      const ext = path.extname(localImagePath).toLowerCase();
      imageMime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
              ? 'image/gif'
              : 'image/jpeg';
    } catch {
      imageBase64 = '';
    }
  }

  let rawText = '';
  try {
    if (provider === 'gemini' && options.geminiApiKey) {
      const model = options.geminiModel || 'gemini-3.5-flash-lite';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(options.geminiApiKey)}`;
      const parts: Array<Record<string, unknown>> = [{ text: prompt }];
      if (imageBase64) {
        parts.push({ inlineData: { mimeType: imageMime, data: imageBase64 } });
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 500 },
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        rawText = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
      }
    } else if (provider === 'ollama' && options.ollamaUrl) {
      const endpoint = `${options.ollamaUrl.replace(/\/$/, '')}/api/generate`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: options.ollamaModel || 'qwen2.5:3b',
          prompt,
          stream: false,
          ...(imageBase64 ? { images: [imageBase64] } : {}),
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as { response?: string };
        rawText = json.response || '';
      }
    }
  } catch {
    return { candidates: [] };
  }

  if (!rawText) return { candidates: [] };

  try {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { candidates: [] };
    const parsed = JSON.parse(jsonMatch[0]) as {
      productName?: string;
      searchQuery?: string;
      extraQueries?: string[];
      officialWebsite?: string;
      youtubeUrl?: string;
      instagramUrl?: string;
      tiktokUrl?: string;
      facebookUrl?: string;
      kickstarterUrl?: string;
      vimeoUrl?: string;
    };

    const candidates: RawOriginCandidate[] = [];
    const label = parsed.productName || options.hintQuery || 'Официальный источник';
    const addCandidate = (url: string | undefined, via: string) => {
      const clean = (url || '').trim();
      if (/^https?:\/\//i.test(clean) && !/example\.com|placeholder/i.test(clean)) {
        candidates.push({
          title: label,
          url: clean,
          sourceName: parsed.productName,
          foundVia: via,
        });
      }
    };

    addCandidate(parsed.officialWebsite, 'ИИ: Официальный сайт');
    addCandidate(parsed.youtubeUrl, 'ИИ: Официальный YouTube');
    addCandidate(parsed.instagramUrl, 'ИИ: Instagram');
    addCandidate(parsed.tiktokUrl, 'ИИ: TikTok');
    addCandidate(parsed.facebookUrl, 'ИИ: Facebook');
    addCandidate(parsed.kickstarterUrl, 'ИИ: Kickstarter');
    addCandidate(parsed.vimeoUrl, 'ИИ: Vimeo');

    const extraQueries = Array.isArray(parsed.extraQueries)
      ? parsed.extraQueries
          .filter((q): q is string => typeof q === 'string' && q.trim().length >= 3)
          .map((q) => q.trim())
          .slice(0, 3)
      : [];

    return {
      searchQuery: (parsed.searchQuery || parsed.productName || '').trim(),
      extraQueries,
      candidates,
    };
  } catch {
    return { candidates: [] };
  }
}

/**
 * Multi-Channel Origin Finder:
 * Runs all configured and free public channels simultaneously:
 * 1. Optional yt-dlp transcript snippet around timestamp (cached, non-fatal).
 * 2. Selected AI model (Gemini/Ollama) with 5-10s timecode & transcript focus.
 * 3. Video description link extraction.
 * 4. YouTube (Data API v3 / free fallback).
 * 5. Brave Search API (if configured) — web + social/platform queries.
 * 6. Google Custom Search JSON API (if configured) — web + social/platform queries.
 * 7. Public Kickstarter & Vimeo discovery + DuckDuckGo web & social fallback + extra transcript queries.
 * 8. Returns strictly up to 25 ranked sources.
 */
const ORIGIN_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_ORIGIN_CACHE = 40;
const originSearchCache = new Map<
  string,
  {
    expiresAt: number;
    data: {
      sources: RankedOriginSource[];
      freeVisualLinks: FreeReverseSearchLink[];
    };
  }
>();

export function clearOriginFinderCache(): void {
  originSearchCache.clear();
}

export async function findImageOrigin(
  options: FindOriginOptions
): Promise<{
  sources: RankedOriginSource[];
  freeVisualLinks: FreeReverseSearchLink[];
}> {
  const fetchFn = options.fetchFn || fetch;
  const useCache = !options.fetchFn;
  const originCacheKey = useCache
    ? JSON.stringify([
        options.hintQuery || '',
        options.videoUrl || '',
        options.imageUrl || '',
        options.timestampSeconds || 0,
        options.aiProvider || 'builtin',
      ])
    : '';
  if (useCache) {
    const cached = originSearchCache.get(originCacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const focusedDescription = extractFocusedDescriptionWindow(
    options.videoDescription,
    options.timestampSeconds
  );
  const localPath = options.imageUrl
    ? resolveLocalUploadPath(options.imageUrl, options.uploadsDir)
    : null;

  const [transcriptResult, publicTempImageUrl] = await Promise.all([
    options.transcriptSnippet !== undefined
      ? Promise.resolve(
          options.transcriptSnippet
            ? { text: options.transcriptSnippet, cuesCount: 1 }
            : null
        )
      : options.videoUrl
        ? extractTranscriptSnippet({
            videoUrl: options.videoUrl,
            timestampSeconds: options.timestampSeconds,
          })
        : Promise.resolve(null),
    localPath ? uploadLocalImageToFreeTempHost(localPath, fetchFn) : Promise.resolve(null),
  ]);

  const transcriptSnippet = transcriptResult?.text || '';

  const aiDiscovery = await identifyOriginsWithSelectedAi(
    options,
    localPath,
    focusedDescription,
    transcriptSnippet,
    fetchFn
  );

  const query = (aiDiscovery.searchQuery || options.hintQuery || options.videoTitle || '').trim();
  const socialQuery = query
    ? `${query} site:instagram.com OR site:tiktok.com OR site:facebook.com OR site:vimeo.com OR site:kickstarter.com`
    : '';

  const heuristicQueries = extractSearchQueriesFromTranscript(transcriptSnippet, query);
  const extraQueries: string[] = [];
  const seenQueries = new Set<string>(query ? [query.toLowerCase()] : []);
  for (const eq of [...(aiDiscovery.extraQueries || []), ...heuristicQueries]) {
    const clean = eq.trim();
    const lower = clean.toLowerCase();
    if (clean.length >= 3 && !seenQueries.has(lower)) {
      seenQueries.add(lower);
      extraQueries.push(clean);
      if (extraQueries.length >= 2) break;
    }
  }

  const [
    descCandidates,
    ytCandidates,
    braveWebCandidates,
    braveSocialCandidates,
    googleCseWebCandidates,
    googleCseSocialCandidates,
    kickstarterCandidates,
    vimeoCandidates,
    ddgCandidates,
    webCandidates,
    socialCandidates,
    extraChannelResults,
  ] = await Promise.all([
    Promise.resolve(extractOriginLinksFromDescription(focusedDescription)),
    searchYouTubeFree(query, options.youtubeApiKey, fetchFn),
    searchBraveApi(query, options.braveApiKey || '', fetchFn, 'Brave Search (Web)'),
    searchBraveApi(socialQuery, options.braveApiKey || '', fetchFn, 'Brave Search (Соцсети/Платформы)'),
    searchGoogleCustomSearch(
      query,
      options.googleCseApiKey || '',
      options.googleCseCx || '',
      fetchFn,
      'Google Custom Search (Web)'
    ),
    searchGoogleCustomSearch(
      socialQuery,
      options.googleCseApiKey || '',
      options.googleCseCx || '',
      fetchFn,
      'Google Custom Search (Соцсети/Платформы)'
    ),
    searchKickstarterPublic(query, fetchFn),
    searchVimeoPublic(query, fetchFn),
    searchDuckDuckGoInstantFree(query, fetchFn),
    searchDuckDuckGoHtmlFree(query, 'Веб-поиск (официальные сайты)', fetchFn),
    searchDuckDuckGoHtmlFree(
      socialQuery,
      'Соцсети и платформы (Instagram / TikTok / Facebook / Vimeo / Kickstarter)',
      fetchFn
    ),
    Promise.all(
      extraQueries.map(async (eq) => {
        const [ytExtra, webExtra, ksExtra, vmExtra, braveExtra, cseExtra] = await Promise.all([
          searchYouTubeFree(eq, options.youtubeApiKey, fetchFn),
          searchDuckDuckGoHtmlFree(eq, 'Субтитры + Веб-поиск', fetchFn),
          searchKickstarterPublic(eq, fetchFn),
          searchVimeoPublic(eq, fetchFn),
          searchBraveApi(eq, options.braveApiKey || '', fetchFn, 'Субтитры + Brave Search'),
          searchGoogleCustomSearch(
            eq,
            options.googleCseApiKey || '',
            options.googleCseCx || '',
            fetchFn,
            'Субтитры + Google Custom Search'
          ),
        ]);
        return [
          ...ytExtra,
          ...webExtra,
          ...ksExtra,
          ...vmExtra,
          ...braveExtra,
          ...cseExtra,
        ];
      })
    ),
  ]);

  const combined = [
    ...aiDiscovery.candidates,
    ...descCandidates,
    ...braveWebCandidates,
    ...braveSocialCandidates,
    ...googleCseWebCandidates,
    ...googleCseSocialCandidates,
    ...ytCandidates,
    ...kickstarterCandidates,
    ...vimeoCandidates,
    ...socialCandidates,
    ...webCandidates,
    ...ddgCandidates,
    ...extraChannelResults.flat(),
  ];
  const rankingContext = [focusedDescription, transcriptSnippet].filter(Boolean).join('\n');
  const ranked = rankOriginCandidates(combined, query, rankingContext);
  await enrichYouTubeSourcesWithSubscribers(ranked, options.youtubeApiKey, fetchFn);

  const finalResult = {
    sources: ranked.slice(0, 25),
    freeVisualLinks: buildFreeReverseSearchLinks(publicTempImageUrl || options.imageUrl),
  };

  if (useCache) {
    if (originSearchCache.size >= MAX_ORIGIN_CACHE) {
      const oldest = originSearchCache.keys().next().value;
      if (oldest) originSearchCache.delete(oldest);
    }
    originSearchCache.set(originCacheKey, {
      expiresAt: Date.now() + ORIGIN_CACHE_TTL_MS,
      data: finalResult,
    });
  }

  return finalResult;
}
