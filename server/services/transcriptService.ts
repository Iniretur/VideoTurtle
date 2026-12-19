import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface TranscriptCue {
  startSec: number;
  endSec: number;
  text: string;
}

export interface TranscriptSnippetResult {
  text: string;
  language?: string;
  cuesCount: number;
}

export type ExecFileLike = (
  file: string,
  args: string[],
  options: { timeout?: number }
) => Promise<{ stdout: string; stderr: string }>;

const MAX_CACHE_ENTRIES = 30;
const transcriptCache = new Map<
  string,
  { cues: TranscriptCue[]; language?: string; cachedAt: number }
>();

export function clearTranscriptCache(): void {
  transcriptCache.clear();
}

function normalizeCacheKey(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    if (/youtube\.com|youtu\.be/i.test(u.hostname)) {
      if (u.hostname.includes('youtu.be')) {
        const id = u.pathname.replace(/^\/+/, '').split('/')[0];
        if (id) return `yt:${id}`;
      }
      const v = u.searchParams.get('v');
      if (v) return `yt:${v}`;
      const shortsMatch = u.pathname.match(/\/shorts\/([A-Za-z0-9_-]{6,})/);
      if (shortsMatch?.[1]) return `yt:${shortsMatch[1]}`;
    }
    u.searchParams.delete('t');
    u.searchParams.delete('start');
    return u.toString();
  } catch {
    return rawUrl.trim();
  }
}

export function parseSubtitleTimestamp(raw: string): number | null {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return null;
}

function cleanCueLine(raw: string): string {
  return raw
    .replace(/<\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}>/g, ' ')
    .replace(/<\/?[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses WebVTT (.vtt) or SubRip (.srt) subtitle content into deduplicated cues.
 */
export function parseSubtitleText(rawContent: string): TranscriptCue[] {
  const lines = rawContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const cues: TranscriptCue[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    const arrowIdx = line.indexOf('-->');
    if (arrowIdx !== -1) {
      const startPart = line.slice(0, arrowIdx).trim();
      const endAndSettings = line.slice(arrowIdx + 3).trim();
      const endPart = endAndSettings.split(/\s+/)[0] || '';
      const startSec = parseSubtitleTimestamp(startPart);
      const endSec = parseSubtitleTimestamp(endPart);

      i += 1;
      const textParts: string[] = [];
      while (i < lines.length && lines[i].trim() !== '') {
        const cleaned = cleanCueLine(lines[i]);
        if (cleaned) {
          textParts.push(cleaned);
        }
        i += 1;
      }

      if (startSec !== null && endSec !== null && textParts.length > 0) {
        const joined = textParts.join(' ').replace(/\s+/g, ' ').trim();
        if (joined) {
          const prev = cues[cues.length - 1];
          // YouTube auto-captions often repeat the previous rolling line
          if (prev && (prev.text === joined || joined.startsWith(prev.text))) {
            if (joined.length > prev.text.length) {
              prev.text = joined;
              prev.endSec = Math.max(prev.endSec, endSec);
            }
          } else if (prev && prev.text.endsWith(joined)) {
            prev.endSec = Math.max(prev.endSec, endSec);
          } else {
            cues.push({ startSec, endSec, text: joined });
          }
        }
      }
    } else {
      i += 1;
    }
  }

  return cues;
}

/**
 * Slices transcript cues around the target timestamp (~[-15s, +20s]) to keep token usage minimal.
 */
export function sliceTranscriptWindow(
  cues: TranscriptCue[],
  timestampSeconds?: number,
  beforeSec = 15,
  afterSec = 20,
  maxChars = 750
): TranscriptSnippetResult | null {
  if (!cues.length) return null;

  const target =
    typeof timestampSeconds === 'number' && Number.isFinite(timestampSeconds) && timestampSeconds > 0
      ? timestampSeconds
      : 0;

  const minSec = Math.max(0, target - (target > 0 ? beforeSec : 0));
  const maxSec = target > 0 ? target + afterSec : 35;

  const matching = cues.filter((c) => c.endSec >= minSec && c.startSec <= maxSec);
  const selected = matching.length > 0 ? matching : cues.slice(0, 8);

  const uniqueLines: string[] = [];
  for (const cue of selected) {
    const t = cue.text.trim();
    if (!t) continue;
    const prev = uniqueLines[uniqueLines.length - 1];
    if (prev === t) continue;
    if (prev && t.startsWith(prev)) {
      uniqueLines[uniqueLines.length - 1] = t;
    } else {
      uniqueLines.push(t);
    }
  }

  let joined = uniqueLines.join(' ').replace(/\s+/g, ' ').trim();
  if (!joined) return null;

  if (joined.length > maxChars) {
    joined = `${joined.slice(0, maxChars - 1).trimEnd()}…`;
  }

  return {
    text: joined,
    cuesCount: selected.length,
  };
}

const TRANSCRIPT_STOPWORDS = new Set([
  'this', 'that', 'with', 'from', 'have', 'here', 'there', 'they', 'what', 'when',
  'where', 'which', 'about', 'just', 'like', 'very', 'more', 'some', 'your', 'will',
  'would', 'could', 'should', 'video', 'youtube', 'channel', 'subscribe', 'today',
  'really', 'actually', 'pretty', 'super', 'thing', 'stuff', 'music', 'applause',
]);

/**
 * Extracts likely brand/product search queries from a transcript snippet without needing AI.
 */
export function extractSearchQueriesFromTranscript(
  transcriptText?: string,
  baseHint?: string
): string[] {
  if (!transcriptText) return [];
  const queries: string[] = [];
  const seen = new Set<string>();
  const baseLower = (baseHint || '').toLowerCase();

  const pushQuery = (q: string) => {
    const clean = q.replace(/\s+/g, ' ').trim();
    if (clean.length < 3) return;
    const lower = clean.toLowerCase();
    if (seen.has(lower) || lower === baseLower) return;
    seen.add(lower);
    queries.push(clean);
  };

  // 1. Multi-word capitalized/alphanumeric product or brand names (e.g. "Anker Prime 27650", "DJI Osmo Pocket 3")
  const multiWordMatches =
    transcriptText.match(/\b[A-ZА-ЯЁ][A-Za-zА-Яа-яЁё0-9-]{1,20}(?:\s+[A-ZА-ЯЁ0-9][A-Za-zА-Яа-яЁё0-9.-]{0,20}){1,3}\b/g) ||
    [];
  for (const m of multiWordMatches) {
    const tokens = m.split(/\s+/);
    if (tokens.every((t) => TRANSCRIPT_STOPWORDS.has(t.toLowerCase()))) continue;
    pushQuery(m);
    if (queries.length >= 3) break;
  }

  // 2. Standalone Latin brand/model tokens inside Russian/multilingual speech (e.g. "Ugreen", "Baseus", "Xreal")
  if (queries.length < 3) {
    const latinTokens = transcriptText.match(/\b[A-Za-z][A-Za-z0-9-]{2,22}\b/g) || [];
    const interesting: string[] = [];
    for (const token of latinTokens) {
      const lower = token.toLowerCase();
      if (TRANSCRIPT_STOPWORDS.has(lower)) continue;
      if (!interesting.some((t) => t.toLowerCase() === lower)) {
        interesting.push(token);
      }
      if (interesting.length >= 3) break;
    }
    if (interesting.length >= 2) {
      pushQuery(interesting.slice(0, 2).join(' '));
    }
    for (const tok of interesting) {
      if (queries.length >= 3) break;
      if (/^[A-Z]/.test(tok) || /\d/.test(tok)) {
        pushQuery(tok);
      }
    }
  }

  return queries.slice(0, 3);
}

/**
 * Safely fetches and caches subtitles/auto-captions around a video timestamp via yt-dlp.
 * Never throws: returns null on timeout, missing subtitles, or unsupported URLs.
 */
export async function extractTranscriptSnippet(options: {
  videoUrl?: string;
  timestampSeconds?: number;
  beforeSec?: number;
  afterSec?: number;
  execFileFn?: ExecFileLike;
}): Promise<TranscriptSnippetResult | null> {
  const rawUrl = (options.videoUrl || '').trim();
  if (!/^https?:\/\//i.test(rawUrl)) {
    return null;
  }

  const cacheKey = normalizeCacheKey(rawUrl);
  const cached = transcriptCache.get(cacheKey);
  if (cached) {
    const sliced = sliceTranscriptWindow(
      cached.cues,
      options.timestampSeconds,
      options.beforeSec,
      options.afterSec
    );
    return sliced ? { ...sliced, language: cached.language } : null;
  }

  const execFn: ExecFileLike =
    options.execFileFn ||
    ((file, args, opts) =>
      execFileAsync(file, args, {
        ...opts,
        maxBuffer: 2 * 1024 * 1024,
      }));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vt-subs-'));
  try {
    const outTemplate = path.join(tmpDir, 'subs.%(ext)s');
    const args = [
      '--skip-download',
      '--write-subs',
      '--write-auto-subs',
      '--sub-langs',
      'ru.*,en.*,uk.*,ru,en,uk',
      '--sub-format',
      'vtt/srt/best',
      '--no-playlist',
      '--no-warnings',
      '--js-runtimes',
      'node',
      '-o',
      outTemplate,
      rawUrl,
    ];

    await execFn('yt-dlp', args, { timeout: 7000 });

    const files = fs
      .readdirSync(tmpDir)
      .filter((f) => /\.(vtt|srt)$/i.test(f))
      .sort((a, b) => {
        // Prefer Russian, then English, then Ukrainian, then any other
        const score = (name: string) => {
          if (/\.ru[.-]/i.test(name)) return 0;
          if (/\.en[.-]/i.test(name)) return 1;
          if (/\.uk[.-]/i.test(name)) return 2;
          return 3;
        };
        return score(a) - score(b);
      });

    if (files.length === 0) {
      return null;
    }

    const chosenFile = files[0];
    const langMatch = chosenFile.match(/\.([a-z]{2}(?:-[A-Za-z0-9]+)?)\.(?:vtt|srt)$/i);
    const language = langMatch?.[1];
    const rawSubs = fs.readFileSync(path.join(tmpDir, chosenFile), 'utf8');
    const cues = parseSubtitleText(rawSubs);
    if (cues.length === 0) {
      return null;
    }

    if (transcriptCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = transcriptCache.keys().next().value;
      if (oldestKey) transcriptCache.delete(oldestKey);
    }
    transcriptCache.set(cacheKey, { cues, language, cachedAt: Date.now() });

    const sliced = sliceTranscriptWindow(
      cues,
      options.timestampSeconds,
      options.beforeSec,
      options.afterSec
    );
    return sliced ? { ...sliced, language } : null;
  } catch {
    return null;
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}
