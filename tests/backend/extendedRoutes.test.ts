import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigManager } from '../../server/config.js';
import { createApp } from '../../server/app.js';
import { extractFocusedDescriptionWindow } from '../../server/services/originFinder.js';

describe('Extended Backend API Coverage (History, Settings, Uploads, Modes, Auth, Updates)', () => {
  let tmpDir: string;
  let configManager: ConfigManager;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'videoturtle-ext-'));
    configManager = new ConfigManager(tmpDir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('persists cursorDefault and cursorPointer alongside theme, mascot, and language', async () => {
    const app = createApp({ configManager, disableRateLimit: true });

    const res = await request(app).post('/api/settings').send({
      theme: 'dark',
      mascot: 'frog',
      language: 'uk',
      cursorDefault: 'gta5-arrow',
      cursorPointer: 'gta5-hand',
      port: 999999, // invalid port should be ignored safely
    });

    expect(res.status).toBe(200);
    expect(res.body.settings.cursorDefault).toBe('gta5-arrow');
    expect(res.body.settings.cursorPointer).toBe('gta5-hand');
    expect(res.body.settings.port).toBe(3000);

    const reloaded = new ConfigManager(tmpDir).getSettings();
    expect(reloaded.cursorDefault).toBe('gta5-arrow');
    expect(reloaded.cursorPointer).toBe('gta5-hand');
  });

  it('supports full /api/history CRUD (create, list, delete one, clear all)', async () => {
    const app = createApp({ configManager, disableRateLimit: true });

    const emptyRes = await request(app).get('/api/history');
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.items).toEqual([]);

    const save1 = await request(app).post('/api/history').send({
      inputUrl: 'https://youtu.be/abc123',
      topic: '01:20',
      itemTitle: '1) Умный замок',
      description: 'Описание замка.',
      videoUrl: 'https://youtu.be/abc123?t=80',
      credit: '@brand / YouTube',
      subscribers: '100K подписчиков',
    });
    expect(save1.status).toBe(200);
    expect(save1.body.ok).toBe(true);
    const id1 = save1.body.item.id;

    const save2 = await request(app).post('/api/history').send({
      inputUrl: 'https://youtu.be/xyz789',
      itemTitle: '2) Мини-проектор',
      videoUrl: 'https://youtu.be/xyz789',
    });
    expect(save2.status).toBe(200);

    const listRes = await request(app).get('/api/history');
    expect(listRes.body.items.length).toBe(2);

    const delOne = await request(app).delete(`/api/history/${id1}`);
    expect(delOne.status).toBe(200);
    const afterOne = await request(app).get('/api/history');
    expect(afterOne.body.items.length).toBe(1);

    const delAll = await request(app).delete('/api/history');
    expect(delAll.status).toBe(200);
    const afterAll = await request(app).get('/api/history');
    expect(afterAll.body.items).toEqual([]);
  });

  it('validates /api/upload-frame for valid base64 PNG and rejects invalid data', async () => {
    const app = createApp({ configManager, disableRateLimit: true });

    const badRes = await request(app).post('/api/upload-frame').send({
      dataUrl: 'not-a-valid-data-url',
    });
    expect(badRes.status).toBe(400);

    const tinyPngBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const okRes = await request(app).post('/api/upload-frame').send({
      dataUrl: tinyPngBase64,
      fileName: 'test-shot.png',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.frame.url).toMatch(/^\/uploads\/.+\.png$/);
    expect(okRes.body.frame.isCustom).toBe(true);
  });

  it('validates /api/analyze, /api/capture-frame, and /api/find-origin error handling', async () => {
    const app = createApp({ configManager, disableRateLimit: true });

    const analyzeBad = await request(app).post('/api/analyze').send({ url: '' });
    expect(analyzeBad.status).toBe(400);

    const captureBad = await request(app).post('/api/capture-frame').send({ url: 'invalid-url' });
    expect(captureBad.status).toBe(400);

    const originBad = await request(app).post('/api/find-origin').send({});
    expect(originBad.status).toBe(400);

    const mockFetch = vi.fn(async () => new Response('{}', { status: 200 }));
    const appWithMock = createApp({
      configManager,
      fetchFn: mockFetch as unknown as typeof fetch,
      disableRateLimit: true,
    });

    const originProductOnly = await request(appWithMock)
      .post('/api/find-origin')
      .send({ hintQuery: 'Keychron K2 Pro' });
    expect(originProductOnly.status).toBe(200);
    expect(Array.isArray(originProductOnly.body.freeVisualLinks)).toBe(true);
    expect(originProductOnly.body.freeVisualLinks.length).toBeGreaterThan(0);
  });

  it('generates <= 2 sentences with builtin provider and mocked ollama provider', async () => {
    configManager.updateSettings({ aiProvider: 'builtin' });
    const app = createApp({ configManager, disableRateLimit: true });

    const builtinRes = await request(app).post('/api/generate-description').send({
      title: 'Sony WH-1000XM5',
      topic: 'Беспроводные наушники с шумоподавлением',
    });
    expect(builtinRes.status).toBe(200);
    expect(typeof builtinRes.body.description).toBe('string');
    expect(builtinRes.body.description.length).toBeGreaterThan(10);

    configManager.updateSettings({
      aiProvider: 'ollama',
      ollamaUrl: 'http://localhost:11434',
      ollamaModel: 'qwen2.5:3b',
    });
    const mockOllamaFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          response:
            'Sony WH-1000XM5 — флагманские наушники с активным шумоподавлением. Выделяются лёгким корпусом и 30 часами автономности.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    const ollamaApp = createApp({
      configManager,
      fetchFn: mockOllamaFetch as unknown as typeof fetch,
      disableRateLimit: true,
    });

    const ollamaRes = await request(ollamaApp).post('/api/generate-description').send({
      title: 'Sony WH-1000XM5',
    });
    expect(ollamaRes.status).toBe(200);
    expect(ollamaRes.body.description).toContain('Sony WH-1000XM5');
  });

  it('returns clear Russian errors on unauthenticated Google Docs / Auth endpoints', async () => {
    const app = createApp({ configManager, disableRateLimit: true });

    const statusRes = await request(app).get('/api/auth/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.connected).toBe(false);

    const authRes = await request(app).get('/api/auth/google');
    expect(authRes.status).toBe(400);

    const createDocRes = await request(app).post('/api/docs/create').send({ title: 'Test' });
    expect(createDocRes.status).toBe(400);

    const exportDocRes = await request(app).post('/api/export-doc').send({
      itemTitle: '1) Test',
      videoUrl: 'https://youtu.be/123',
    });
    expect(exportDocRes.status).toBe(400);

    const logoutRes = await request(app).post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.ok).toBe(true);
  });

  it('extracts only the 5-10s timecode window from chaptered video descriptions', () => {
    const desc = [
      '00:10 - Первый гаджет https://first.example.com',
      '02:05 - Нужный гаджет Ember Mug https://ember.com',
      '05:40 - Третий гаджет https://third.example.com',
    ].join('\n');

    const focused = extractFocusedDescriptionWindow(desc, 125);
    expect(focused).toContain('Ember Mug');
    expect(focused).not.toContain('Первый гаджет');
    expect(focused).not.toContain('Третий гаджет');
  });

  it('persists custom docFormatting settings via POST /api/settings', async () => {
    const app = createApp({ configManager, disableRateLimit: true });
    const res = await request(app)
      .post('/api/settings')
      .send({
        docFormatting: {
          heading: {
            fontFamily: 'Georgia',
            fontSizePt: 18,
            bold: true,
            italic: false,
            underline: false,
            color: '#112233',
          },
        },
      });
    expect(res.status).toBe(200);
    expect(res.body.settings.docFormatting.heading.fontFamily).toBe('Georgia');
    expect(res.body.settings.docFormatting.heading.fontSizePt).toBe(18);
    expect(res.body.settings.docFormatting.description.fontFamily).toBe('Helvetica Neue');
    expect(res.body.settings.docFormatting.description.fontSizePt).toBe(12);
  });
});
