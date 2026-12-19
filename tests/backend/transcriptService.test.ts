import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearTranscriptCache,
  extractSearchQueriesFromTranscript,
  extractTranscriptSnippet,
  parseSubtitleText,
  sliceTranscriptWindow,
} from '../../server/services/transcriptService.js';
import { findImageOrigin } from '../../server/services/originFinder.js';

describe('transcriptService', () => {
  afterEach(() => {
    clearTranscriptCache();
  });

  it('parses WebVTT subtitles, strips inline tags, and deduplicates rolling lines', () => {
    const vtt = `WEBVTT
Kind: captions
Language: en

00:00:01.000 --> 00:00:03.000
<c>Check out the new</c>

00:00:03.000 --> 00:00:06.000
Check out the new <00:00:04.000><c>Anker Prime 27650 power bank</c>

00:00:40.000 --> 00:00:44.000
Next gadget is the DJI Osmo Pocket 3
`;
    const cues = parseSubtitleText(vtt);
    expect(cues).toHaveLength(2);
    expect(cues[0].text).toBe('Check out the new Anker Prime 27650 power bank');
    expect(cues[1].startSec).toBe(40);
  });

  it('parses SRT subtitles accurately', () => {
    const srt = `1
00:01:10,500 --> 00:01:14,000
Это умная кружка Ember Mug 2

2
00:01:14,200 --> 00:01:18,000
Она держит температуру кофе весь день
`;
    const cues = parseSubtitleText(srt);
    expect(cues).toHaveLength(2);
    expect(cues[0].startSec).toBeCloseTo(70.5, 2);
    expect(cues[0].text).toBe('Это умная кружка Ember Mug 2');
  });

  it('slices transcript cues around the target timestamp window', () => {
    const cues = [
      { startSec: 2, endSec: 5, text: 'Intro greeting' },
      { startSec: 58, endSec: 63, text: 'Here is the Keychron Q1 Pro keyboard' },
      { startSec: 64, endSec: 70, text: 'with wireless QMK support' },
      { startSec: 150, endSec: 155, text: 'Outro subscribe' },
    ];
    const slice = sliceTranscriptWindow(cues, 60);
    expect(slice).not.toBeNull();
    expect(slice?.text).toContain('Keychron Q1 Pro');
    expect(slice?.text).not.toContain('Intro greeting');
    expect(slice?.text).not.toContain('Outro subscribe');
  });

  it('extracts brand and model search queries from transcript text', () => {
    const queries = extractSearchQueriesFromTranscript(
      'Сегодня смотрим на Anker Prime 27650 и сравниваем с Ugreen Nexode 140W в деле.',
      'power bank review'
    );
    expect(queries.length).toBeGreaterThan(0);
    expect(queries.some((q) => q.includes('Anker Prime 27650'))).toBe(true);
  });

  it('returns null gracefully when videoUrl is invalid or yt-dlp fails', async () => {
    const invalid = await extractTranscriptSnippet({ videoUrl: 'not-a-url' });
    expect(invalid).toBeNull();

    const failed = await extractTranscriptSnippet({
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      execFileFn: vi.fn().mockRejectedValue(new Error('yt-dlp unavailable')),
    });
    expect(failed).toBeNull();
  });

  it('uses transcriptSnippet in findImageOrigin to query additional sources', async () => {
    const requestedUrls: string[] = [];
    const mockFetch = vi.fn(async (url: string) => {
      requestedUrls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({}),
        text: async () => '',
      };
    });

    await findImageOrigin({
      imageUrl: '',
      uploadsDir: '/tmp',
      youtubeApiKey: '',
      hintQuery: 'cool desk gadget',
      transcriptSnippet: 'В этом кадре показан Keychron Q1 Pro с алюминиевым корпусом.',
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    const combinedUrls = requestedUrls.map((u) => decodeURIComponent(u)).join('\n');
    expect(combinedUrls).toContain('Keychron Q1 Pro');
  });
});
