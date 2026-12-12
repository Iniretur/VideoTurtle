export type VideoPlatform = 'youtube' | 'tiktok' | 'instagram' | 'vimeo' | 'other';

export interface ParsedVideoUrl {
  originalUrl: string;
  normalizedUrl: string;
  timestampedUrl: string;
  platform: VideoPlatform;
  platformLabel: string;
  videoId?: string;
  creatorHandle?: string;
  timestampSeconds?: number;
  formattedTimestamp?: string;
  topicHint?: string;
}

const PLATFORM_LABELS: Record<VideoPlatform, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  vimeo: 'Vimeo',
  other: 'Web',
};

/**
 * Parses human timestamp strings ("1:23", "01:02:03", "83s", "1m23s", "83")
 * or mixes of topic + timestamp ("Умная кружка 01:45" -> timestamp 105s + topic "Умная кружка").
 */
export function parseTopicAndTimestamp(rawInput?: string): {
  timestampSeconds?: number;
  topicHint?: string;
} {
  if (!rawInput || !rawInput.trim()) {
    return {};
  }
  const text = rawInput.trim();

  // Pure colon timestamp or embedded colon timestamp: HH:MM:SS or MM:SS
  const colonMatch = text.match(/(?:^|\s)(\d{1,2}):(\d{2})(?::(\d{2}))?(?=\s|$)/);
  if (colonMatch) {
    const first = Number(colonMatch[1]);
    const second = Number(colonMatch[2]);
    const third = colonMatch[3] !== undefined ? Number(colonMatch[3]) : undefined;

    const seconds =
      third !== undefined ? first * 3600 + second * 60 + third : first * 60 + second;
    const leftover = text.replace(colonMatch[0], ' ').trim();
    return {
      timestampSeconds: seconds > 0 ? seconds : undefined,
      topicHint: leftover || undefined,
    };
  }

  // HMS token format: e.g., 1h2m3s, 2m15s, 45s
  const hmsMatch = text.match(
    /(?:^|\s)(?:(\d+)h)?(?:(\d+)m)?(\d+)s(?=\s|$)/i
  );
  if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
    const hours = Number(hmsMatch[1] || 0);
    const mins = Number(hmsMatch[2] || 0);
    const secs = Number(hmsMatch[3] || 0);
    const total = hours * 3600 + mins * 60 + secs;
    const leftover = text.replace(hmsMatch[0], ' ').trim();
    return {
      timestampSeconds: total > 0 ? total : undefined,
      topicHint: leftover || undefined,
    };
  }

  // Pure integer seconds: e.g., "95"
  if (/^\d{1,5}$/.test(text)) {
    const secs = Number(text);
    return {
      timestampSeconds: secs > 0 ? secs : undefined,
    };
  }

  return { topicHint: text };
}

export function parseUrlTimestampParam(rawParam: string | null): number | undefined {
  if (!rawParam) return undefined;
  const cleaned = rawParam.trim();
  if (/^\d+$/.test(cleaned)) {
    const val = Number(cleaned);
    return val > 0 ? val : undefined;
  }
  const parsed = parseTopicAndTimestamp(cleaned);
  return parsed.timestampSeconds;
}

export function formatSecondsToTimecode(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function buildTimestampedVideoUrl(
  normalizedUrl: string,
  platform: VideoPlatform,
  videoId?: string,
  timestampSeconds?: number
): string {
  if (!timestampSeconds || timestampSeconds <= 0) {
    return normalizedUrl;
  }
  const secs = Math.floor(timestampSeconds);
  if (platform === 'youtube' && videoId) {
    return `https://youtu.be/${videoId}?t=${secs}`;
  }
  try {
    const u = new URL(normalizedUrl);
    if (platform === 'vimeo') {
      u.hash = `t=${secs}s`;
      return u.toString();
    }
    u.searchParams.set('t', String(secs));
    return u.toString();
  } catch {
    return normalizedUrl;
  }
}

export function parseVideoUrl(rawUrl: string, topicOrTimestamp?: string): ParsedVideoUrl {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Пожалуйста, укажите ссылку на видео.');
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let urlObj: URL;
  try {
    urlObj = new URL(withProtocol);
  } catch {
    throw new Error('Некорректный формат ссылки. Проверьте адрес видео.');
  }

  if (!['http:', 'https:'].includes(urlObj.protocol) || !urlObj.hostname.includes('.')) {
    throw new Error('Некорректный формат ссылки. Укажите полный веб-адрес (https://...).');
  }

  const host = urlObj.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  const extra = parseTopicAndTimestamp(topicOrTimestamp);
  let platform: VideoPlatform = 'other';
  let videoId: string | undefined;
  let creatorHandle: string | undefined;
  let urlTimestamp: number | undefined;
  let normalizedUrl = urlObj.toString();

  // 1. YouTube (youtube.com/watch, shorts, live, embed, youtu.be)
  if (
    host === 'youtube.com' ||
    host === 'youtu.be' ||
    host === 'music.youtube.com' ||
    host.endsWith('.youtube.com')
  ) {
    platform = 'youtube';
    urlTimestamp =
      parseUrlTimestampParam(urlObj.searchParams.get('t')) ??
      parseUrlTimestampParam(urlObj.searchParams.get('start'));

    if (host === 'youtu.be') {
      const seg = urlObj.pathname.split('/').filter(Boolean)[0];
      if (seg) videoId = seg;
    } else if (urlObj.pathname === '/watch') {
      const v = urlObj.searchParams.get('v');
      if (v) videoId = v;
    } else {
      const match = urlObj.pathname.match(/^\/(?:shorts|embed|live|v)\/([a-zA-Z0-9_-]{6,})/);
      if (match?.[1]) {
        videoId = match[1];
      }
    }

    if (!videoId) {
      throw new Error(
        'Не удалось определить ID видео YouTube. Укажите прямую ссылку на ролик или Shorts.'
      );
    }

    const isShorts = urlObj.pathname.startsWith('/shorts/');
    normalizedUrl = isShorts
      ? `https://www.youtube.com/shorts/${videoId}`
      : `https://www.youtube.com/watch?v=${videoId}`;
  }
  // 2. TikTok (tiktok.com/@handle/video/12345, vm.tiktok.com/...)
  else if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    platform = 'tiktok';
    urlTimestamp = parseUrlTimestampParam(urlObj.searchParams.get('t'));
    const match = urlObj.pathname.match(/^\/@([^/]+)\/video\/(\d+)/);
    if (match) {
      creatorHandle = `@${match[1]}`;
      videoId = match[2];
      normalizedUrl = `https://www.tiktok.com/@${match[1]}/video/${match[2]}`;
    } else {
      urlObj.search = '';
      normalizedUrl = urlObj.toString();
    }
  }
  // 3. Instagram (instagram.com/reel/CODE, /p/CODE, /tv/CODE, /:user/reel/CODE)
  else if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
    platform = 'instagram';
    urlTimestamp = parseUrlTimestampParam(urlObj.searchParams.get('t'));
    const reelOrPost = urlObj.pathname.match(
      /^\/(?:([^/]+)\/)?(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/
    );
    if (reelOrPost) {
      const maybeUser = reelOrPost[1];
      const kind = reelOrPost[2] === 'reels' ? 'reel' : reelOrPost[2];
      videoId = reelOrPost[3];
      if (maybeUser && !['reel', 'reels', 'p', 'tv'].includes(maybeUser)) {
        creatorHandle = `@${maybeUser.replace(/^@/, '')}`;
      }
      normalizedUrl = `https://www.instagram.com/${kind}/${videoId}/`;
    } else {
      urlObj.search = '';
      normalizedUrl = urlObj.toString();
    }
  }
  // 4. Vimeo
  else if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) {
    platform = 'vimeo';
    const match = urlObj.pathname.match(/\/(\d+)/);
    if (match?.[1]) {
      videoId = match[1];
      normalizedUrl = `https://vimeo.com/${videoId}`;
    }
    if (urlObj.hash.startsWith('#t=')) {
      urlTimestamp = parseUrlTimestampParam(urlObj.hash.slice(3));
    }
  }

  const effectiveTimestamp = extra.timestampSeconds ?? urlTimestamp;
  const timestampedUrl = buildTimestampedVideoUrl(
    normalizedUrl,
    platform,
    videoId,
    effectiveTimestamp
  );

  return {
    originalUrl: trimmed,
    normalizedUrl,
    timestampedUrl,
    platform,
    platformLabel: PLATFORM_LABELS[platform],
    videoId,
    creatorHandle,
    timestampSeconds: effectiveTimestamp,
    formattedTimestamp:
      effectiveTimestamp !== undefined
        ? formatSecondsToTimecode(effectiveTimestamp)
        : undefined,
    topicHint: extra.topicHint,
  };
}

export function formatSubscriberCountRu(rawCount?: number | string | null): string {
  if (rawCount === undefined || rawCount === null || rawCount === '') {
    return '';
  }
  const num = typeof rawCount === 'string' ? Number(rawCount) : rawCount;
  if (!Number.isFinite(num) || num < 0) {
    return '';
  }
  if (num >= 1_000_000) {
    const millions = num / 1_000_000;
    const formatted =
      millions >= 10
        ? Math.round(millions).toString()
        : (Math.round(millions * 10) / 10).toFixed(1).replace(/\.0$/, '');
    return `${formatted}M подписчиков`;
  }
  if (num >= 1_000) {
    const thousands = num / 1_000;
    const formatted =
      thousands >= 10
        ? Math.round(thousands).toString()
        : (Math.round(thousands * 10) / 10).toFixed(1).replace(/\.0$/, '');
    return `${formatted}K подписчиков`;
  }
  return `${Math.round(num)} подписчиков`;
}
