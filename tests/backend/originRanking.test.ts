import { describe, expect, it } from 'vitest';
import {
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
    ]);

    expect(ranked.length).toBe(2);
    expect(ranked[0].platform).toBe('Kickstarter');
    expect(ranked[0].isOfficial).toBe(true);
  });
});
