import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  analyzeVideo,
  clearVideoAnalyzerCache,
  fetchYouTubeChannelInfo,
} from '../../server/services/videoAnalyzer.js';

describe('videoAnalyzer caching & performance', () => {
  afterEach(() => {
    clearVideoAnalyzerCache();
    vi.unstubAllGlobals();
  });

  it('caches analyzeVideo metadata and candidate frames by normalized URL', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const s = String(url);
      if (s.includes('/oembed')) {
        return new Response(
          JSON.stringify({
            title: 'Cached Gadget Video',
            author_name: 'GadgetLab',
            author_url: 'https://www.youtube.com/@gadgetlab',
            thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
          }),
          { status: 200 }
        );
      }
      return new Response('', { status: 200 });
    });

    vi.stubGlobal('fetch', fetchMock);

    const first = await analyzeVideo(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=15',
      undefined,
      ''
    );
    const firstCalls = fetchMock.mock.calls.length;
    expect(first.title).toBe('Cached Gadget Video');
    expect(firstCalls).toBeGreaterThan(0);

    // Second call with different timestamp on the same video should hit cache (0 new fetch calls)
    const second = await analyzeVideo(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90',
      undefined,
      ''
    );
    expect(second.title).toBe('Cached Gadget Video');
    expect(second.parsed.timestampSeconds).toBe(90);
    expect(fetchMock.mock.calls.length).toBe(firstCalls);
  });

  it('caches YouTube channel subscriber info by channelId', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          items: [
            {
              snippet: { title: 'TechChannel', customUrl: '@techchannel' },
              statistics: { subscriberCount: '250000' },
            },
          ],
        }),
        { status: 200 }
      );
    });

    vi.stubGlobal('fetch', fetchMock);

    const info1 = await fetchYouTubeChannelInfo('UC12345', 'YT_KEY');
    const info2 = await fetchYouTubeChannelInfo('UC12345', 'YT_KEY');

    expect(info1.subscriberCount).toBe(250000);
    expect(info2.subscriberCount).toBe(250000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
