import { describe, expect, it } from 'vitest';
import {
  formatSubscriberCountRu,
  parseTopicAndTimestamp,
  parseVideoUrl,
} from '../../server/services/urlParser.js';

describe('URL Parsing & Timestamp Normalization', () => {
  it('parses standard YouTube watch URLs and converts manual MM:SS timestamp into youtu.be?t=', () => {
    const parsed = parseVideoUrl(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&ab_channel=Test',
      'Умная кружка 01:25'
    );
    expect(parsed.platform).toBe('youtube');
    expect(parsed.videoId).toBe('dQw4w9WgXcQ');
    expect(parsed.timestampSeconds).toBe(85);
    expect(parsed.formattedTimestamp).toBe('1:25');
    expect(parsed.topicHint).toBe('Умная кружка');
    expect(parsed.timestampedUrl).toBe('https://youtu.be/dQw4w9WgXcQ?t=85');
  });

  it('parses YouTube Shorts URLs and preserves embedded t parameter when manual timecode is omitted', () => {
    const parsed = parseVideoUrl('https://youtube.com/shorts/abc123XYZ_-?t=42');
    expect(parsed.platform).toBe('youtube');
    expect(parsed.videoId).toBe('abc123XYZ_-');
    expect(parsed.normalizedUrl).toBe('https://www.youtube.com/shorts/abc123XYZ_-');
    expect(parsed.timestampSeconds).toBe(42);
    expect(parsed.timestampedUrl).toBe('https://youtu.be/abc123XYZ_-?t=42');
  });

  it('parses youtu.be short links with 1m30s timestamp format', () => {
    const parsed = parseVideoUrl('https://youtu.be/9bZkp7q19f0?t=1m30s');
    expect(parsed.platform).toBe('youtube');
    expect(parsed.videoId).toBe('9bZkp7q19f0');
    expect(parsed.timestampSeconds).toBe(90);
    expect(parsed.timestampedUrl).toBe('https://youtu.be/9bZkp7q19f0?t=90');
  });

  it('parses TikTok video URLs and extracts @handle and videoId', () => {
    const parsed = parseVideoUrl(
      'https://www.tiktok.com/@techgadget/video/7312345678901234567?is_from_webapp=1',
      '00:15'
    );
    expect(parsed.platform).toBe('tiktok');
    expect(parsed.creatorHandle).toBe('@techgadget');
    expect(parsed.videoId).toBe('7312345678901234567');
    expect(parsed.timestampSeconds).toBe(15);
    expect(parsed.timestampedUrl).toBe(
      'https://www.tiktok.com/@techgadget/video/7312345678901234567?t=15'
    );
  });

  it('parses Instagram Reel URLs cleanly', () => {
    const parsed = parseVideoUrl('https://www.instagram.com/ember/reel/C5xyz987/?igsh=abc');
    expect(parsed.platform).toBe('instagram');
    expect(parsed.creatorHandle).toBe('@ember');
    expect(parsed.videoId).toBe('C5xyz987');
    expect(parsed.normalizedUrl).toBe('https://www.instagram.com/reel/C5xyz987/');
  });

  it('parses HH:MM:SS topic+timestamp combinations accurately', () => {
    const res = parseTopicAndTimestamp('Лазерный проектор 1:02:05');
    expect(res.timestampSeconds).toBe(3725);
    expect(res.topicHint).toBe('Лазерный проектор');
  });

  it('formats Russian subscriber counts using K and M suffixes', () => {
    expect(formatSubscriberCountRu(840)).toBe('840 подписчиков');
    expect(formatSubscriberCountRu(12500)).toBe('13K подписчиков');
    expect(formatSubscriberCountRu(4500)).toBe('4.5K подписчиков');
    expect(formatSubscriberCountRu(1450000)).toBe('1.5M подписчиков');
  });
});
