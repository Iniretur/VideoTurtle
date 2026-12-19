import { describe, expect, it, vi } from 'vitest';
import {
  buildFreeReverseSearchLinks,
  findImageOrigin,
  rankOriginCandidates,
  RawOriginCandidate,
} from '../../server/services/originFinder.js';

describe('Origin Source Prioritization & Ranking Logic', () => {
  it('ranks official brand YouTube and Instagram accounts above compilations, Pinterest, and AliExpress', () => {
    const rawCandidates: RawOriginCandidate[] = [
      {
        title: 'Top 10 Cool Gadgets You Must Have Compilation #shorts',
        url: 'https://www.youtube.com/watch?v=reupload999',
        sourceName: 'Viral Gadgets Compilation',
      },
      {
        title: 'Smart Heated Mug Pin',
        url: 'https://www.pinterest.com/pin/123456789/',
        sourceName: 'Pinterest',
      },
      {
        title: 'Cheap USB Mug Clone',
        url: 'https://www.aliexpress.com/item/100500999.html',
        sourceName: 'AliExpress',
      },
      {
        title: 'Ember Mug 2 — Official Launch Trailer',
        url: 'https://www.youtube.com/watch?v=emberOfficial1',
        sourceName: 'Ember',
      },
      {
        title: 'Ember (@ember) • Instagram reel',
        url: 'https://www.instagram.com/ember/reel/ABC123/',
        sourceName: 'Instagram',
      },
    ];

    const ranked = rankOriginCandidates(rawCandidates, 'Ember Mug 2');

    expect(ranked.length).toBe(5);
    // Top 2 must be the official Ember YouTube and official Ember Instagram
    expect(ranked[0].url).toBe('https://www.youtube.com/watch?v=emberOfficial1');
    expect(ranked[0].isOfficial).toBe(true);
    expect(ranked[0].badgeRu).toBe('Официальный YouTube');

    expect(ranked[1].url).toBe('https://www.instagram.com/ember/reel/ABC123/');
    expect(ranked[1].isOfficial).toBe(true);

    // Re-upload compilation and aggregators must rank at the bottom with warning badge
    const compilation = ranked.find((r) => r.url.includes('reupload999'))!;
    const pinterest = ranked.find((r) => r.domain.includes('pinterest'))!;
    const ali = ranked.find((r) => r.domain.includes('aliexpress'))!;

    expect(compilation.score).toBeLessThan(ranked[1].score);
    expect(compilation.badgeRu).toBe('Возможный перезалив');
    expect(pinterest.badgeRu).toBe('Возможный перезалив');
    expect(ali.badgeRu).toBe('Возможный перезалив');
  });

  it('deduplicates identical URLs and prioritizes Kickstarter official project pages', () => {
    const ranked = rankOriginCandidates([
      {
        title: 'Repost on Reddit',
        url: 'https://www.reddit.com/r/gadgets/comments/xyz/cool_device/',
      },
      {
        title: 'Rabbit R1 Pocket Companion on Kickstarter',
        url: 'https://www.kickstarter.com/projects/rabbit/r1-companion',
      },
      {
        title: 'Duplicate Kickstarter Link',
        url: 'https://www.kickstarter.com/projects/rabbit/r1-companion',
      },
      {
        title: 'Rabbit Studio Demo',
        url: 'https://vimeo.com/987654321',
        sourceName: 'Rabbit Studio',
      },
    ]);

    expect(ranked.length).toBe(3);
    expect(ranked[0].platform).toBe('Kickstarter');
    expect(ranked[0].isOfficial).toBe(true);
    expect(ranked.some((r) => r.platform === 'Vimeo')).toBe(true);
  });

  it('runs Brave Search API, Google Custom Search, Kickstarter, and Vimeo channels simultaneously', async () => {
    const mockFetch = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes('api.search.brave.com')) {
        return new Response(
          JSON.stringify({
            web: {
              results: [
                {
                  title: 'Official Gadget Brand Site',
                  url: 'https://coolgadget.io/official',
                  profile: { name: 'CoolGadget' },
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('googleapis.com/customsearch/v1')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                title: 'CoolGadget on Instagram',
                link: 'https://www.instagram.com/coolgadget/',
                displayLink: 'instagram.com',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('kickstarter.com/projects/search.json')) {
        return new Response(
          JSON.stringify({
            projects: [
              {
                name: 'CoolGadget Launch',
                creator: { name: 'CoolGadget Team' },
                urls: { web: { project: 'https://www.kickstarter.com/projects/cool/gadget' } },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('vimeo.com/search')) {
        return new Response(
          '"uri":"/videos/11223344","name":"CoolGadget Official Film"',
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      return new Response('{}', { status: 200 });
    });

    const res = await findImageOrigin({
      imageUrl: '',
      uploadsDir: '/tmp',
      youtubeApiKey: '',
      braveApiKey: 'brave-test-key',
      googleCseApiKey: 'cse-test-key',
      googleCseCx: 'cse-cx-id',
      hintQuery: 'CoolGadget',
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    const urls = res.sources.map((s) => s.url);
    expect(urls).toContain('https://coolgadget.io/official');
    expect(urls).toContain('https://www.instagram.com/coolgadget/');
    expect(urls).toContain('https://www.kickstarter.com/projects/cool/gadget');
    expect(urls).toContain('https://vimeo.com/11223344');
  });

  it('builds reverse image search links for 25 global visual search engines', () => {
    const links = buildFreeReverseSearchLinks('https://example.com/frame.jpg');
    expect(links).toHaveLength(25);
    const labels = links.map((l) => l.label);
    expect(labels).toContain('Google Lens');
    expect(labels).toContain('Яндекс Картинки');
    expect(labels).toContain('Yandex Global');
    expect(labels).toContain('Bing Visual Search');
    expect(labels).toContain('TinEye');
    expect(labels).toContain('Baidu 识图');
    expect(labels).toContain('Sogou 识图');
    expect(labels).toContain('Lenso.ai');
    expect(labels).toContain('Copyseeker');
    expect(labels).toContain('Trace.moe');
    expect(labels).toContain('SauceNAO');
    expect(labels).toContain('Karma Decay');
    expect(labels).toContain('Berify');
    expect(labels).toContain('ImgOps');
    for (const l of links) {
      expect(l.url).toMatch(/^https:\/\//);
    }
  });

  it('boosts candidates corroborated by multiple channels and matching title tokens while stripping tracking params', () => {
    const ranked = rankOriginCandidates(
      [
        {
          title: 'Random Gadget Unrelated Video',
          url: 'https://www.youtube.com/watch?v=unrelated1',
          foundVia: 'YouTube',
        },
        {
          title: 'Tennibot Autonomous Tennis Ball Collector Official Demo',
          url: 'https://www.youtube.com/watch?v=tennibot1&utm_source=yt',
          foundVia: 'YouTube',
        },
        {
          title: 'Tennibot Official Demo',
          url: 'https://www.youtube.com/watch?v=tennibot1',
          foundVia: 'ИИ: Официальный YouTube',
        },
      ],
      'Tennibot Tennis Ball Collector'
    );

    expect(ranked).toHaveLength(2);
    expect(ranked[0].url).toContain('tennibot1');
    expect(ranked[0].foundVia).toContain('YouTube');
    expect(ranked[0].foundVia).toContain('ИИ: Официальный YouTube');
    expect(ranked[0].confidencePercent).toBeGreaterThan(ranked[1].confidencePercent);
  });
});
