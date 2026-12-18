import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ConfigManager } from '../../server/config.js';
import { createApp } from '../../server/app.js';

describe('GET /api/video-stream (Range Support, Caching, Rate-Limit Exemption)', () => {
  let tmpDir: string;
  let configManager: ConfigManager;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'videoturtle-stream-'));
    configManager = new ConfigManager(tmpDir);
    configManager.ensureDirectories();
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns 400 when url query parameter is missing or invalid', async () => {
    const app = createApp({ configManager, disableRateLimit: true });
    const res1 = await request(app).get('/api/video-stream');
    expect(res1.status).toBe(400);

    const res2 = await request(app).get('/api/video-stream?url=not-a-url');
    expect(res2.status).toBe(400);
  });

  it('serves cached local MP4 with 200 OK, 206 Partial Content Range, and 416 out-of-range', async () => {
    const videoUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const hash = crypto.createHash('sha1').update(videoUrl).digest('hex').slice(0, 12);
    const cachedPath = path.join(configManager.uploadsDir, `stream-${hash}.mp4`);
    const payload = Buffer.alloc(16384, 0x41);
    payload.write('FTYPMP4TEST', 0);
    fs.writeFileSync(cachedPath, payload);

    const app = createApp({ configManager, disableRateLimit: true });

    const fullRes = await request(app)
      .get(`/api/video-stream?url=${encodeURIComponent(videoUrl)}`)
      .buffer(true);
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers['content-type']).toContain('video/mp4');
    expect(fullRes.headers['accept-ranges']).toBe('bytes');
    expect(fullRes.headers['content-length']).toBe('16384');

    const rangeRes = await request(app)
      .get(`/api/video-stream?url=${encodeURIComponent(videoUrl)}`)
      .set('Range', 'bytes=0-10');
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers['content-range']).toBe('bytes 0-10/16384');
    expect(rangeRes.headers['content-length']).toBe('11');
    expect(Buffer.from(rangeRes.body).toString()).toBe('FTYPMP4TEST');

    const badRange = await request(app)
      .get(`/api/video-stream?url=${encodeURIComponent(videoUrl)}`)
      .set('Range', 'bytes=99999-100050');
    expect(badRange.status).toBe(416);
  });

  it('does not rate-limit /api/video-stream across 70 consecutive Range requests', async () => {
    const videoUrl = 'https://www.youtube.com/watch?v=9bZkp7q19f0';
    const hash = crypto.createHash('sha1').update(videoUrl).digest('hex').slice(0, 12);
    const cachedPath = path.join(configManager.uploadsDir, `stream-${hash}.mp4`);
    fs.writeFileSync(cachedPath, Buffer.alloc(12000, 0x42));

    // Enable rate limiter!
    const app = createApp({ configManager, disableRateLimit: false });

    for (let i = 0; i < 70; i++) {
      const res = await request(app)
        .get(`/api/video-stream?url=${encodeURIComponent(videoUrl)}`)
        .set('Range', 'bytes=0-99');
      expect(res.status).toBe(206);
    }
  });
});
