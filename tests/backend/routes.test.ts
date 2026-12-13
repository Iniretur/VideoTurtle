import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfigManager } from '../../server/config.js';
import { createApp } from '../../server/app.js';
import { GoogleAuthService } from '../../server/services/googleAuth.js';

describe('Mocked Express API Routes (/api/health, /api/analyze, /api/find-origin, /api/generate-description, /api/export-doc)', () => {
  let tmpDir: string;
  let configManager: ConfigManager;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'videoturtle-routes-'));
    configManager = new ConfigManager(tmpDir);
    configManager.updateSettings({
      youtubeApiKey: 'test-yt-key',
      aiProvider: 'gemini',
      geminiApiKey: 'test-gemini-key',
      googleClientId: '123-client.apps.googleusercontent.com',
      googleClientSecret: 'GOCSPX-secret',
    });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('GET /api/health returns app version and detects newer GitHub release non-blockingly', async () => {
    const mockFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          tag_name: 'v1.4.0',
          html_url: 'https://github.com/Iniretur/VideoTurtle/releases/tag/v1.4.0',
          body: '- Добавлена новая функция\n- Исправлена ошибка',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const app = createApp({
      configManager,
      fetchFn: mockFetch as unknown as typeof fetch,
      disableRateLimit: true,
    });

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.version).toBe('1.0.9');
    expect(res.body.latestVersion).toBe('1.4.0');
    expect(res.body.updateAvailable).toBe(true);
    expect(res.body.releaseNotes).toContain('Добавлена новая функция');

    const updRes = await request(app).get('/api/updates/status');
    expect(updRes.status).toBe(200);
    expect(updRes.body.state).toBe('idle');
  });

  it('POST /api/analyze fetches YouTube Data API metadata, channel subscriber count, and candidate frames', async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === 'HEAD') {
        return new Response(null, { status: 200 });
      }
      if (url.includes('youtube/v3/videos')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                snippet: {
                  title: 'Ember Mug 2 Review',
                  description: 'Testing heated ceramic mug',
                  channelId: 'UC_MKBHD',
                  channelTitle: 'Marques Brownlee',
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('youtube/v3/channels')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                snippet: { title: 'Marques Brownlee', customUrl: '@mkbhd' },
                statistics: { subscriberCount: '19600000' },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 200 });
    });

    const app = createApp({
      configManager,
      fetchFn: mockFetch as unknown as typeof fetch,
      disableRateLimit: true,
    });

    const res = await request(app).post('/api/analyze').send({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      topicOrTimestamp: '01:10',
    });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Ember Mug 2 Review');
    expect(res.body.credit).toBe('@mkbhd / YouTube');
    expect(res.body.subscribersFormatted).toBe('20M подписчиков');
    expect(res.body.parsed.timestampedUrl).toBe('https://youtu.be/dQw4w9WgXcQ?t=70');
    expect(res.body.frames.length).toBeGreaterThanOrEqual(5);
  });

  it('POST /api/find-origin uses free description extraction + YouTube Search + DuckDuckGo and returns free visual links', async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('youtube/v3/search')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: { videoId: 'emberVid123' },
                snippet: {
                  title: 'Ember Mug 2 Official Product Video',
                  channelTitle: 'Ember',
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('youtube/v3/videos')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                snippet: { channelId: 'UC_EMBER', channelTitle: 'Ember Official' },
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('youtube/v3/channels')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                snippet: { title: 'Ember', customUrl: '@ember' },
                statistics: { subscriberCount: '48200' },
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.duckduckgo.com')) {
        return new Response(
          JSON.stringify({
            Heading: 'Ember Technologies',
            AbstractURL: 'https://ember.com/',
          }),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 200 });
    });

    const app = createApp({
      configManager,
      fetchFn: mockFetch as unknown as typeof fetch,
      disableRateLimit: true,
    });

    const res = await request(app).post('/api/find-origin').send({
      imageUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
      hintQuery: 'Ember Mug',
      videoDescription: 'Check out Pinterest: https://www.pinterest.com/pin/999/',
    });

    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('free-builtin');
    expect(res.body.sources.length).toBeGreaterThanOrEqual(2);
    expect(res.body.sources[0].credit).toBe('@ember / YouTube');
    expect(res.body.sources[0].subscribersFormatted).toBe('48K подписчиков');
    expect(res.body.sources[0].isOfficial).toBe(true);
    expect(res.body.freeVisualLinks.length).toBeGreaterThanOrEqual(2);
  });

  it('POST /api/generate-description calls Gemini and enforces <= 2 Russian sentences, and falls back gracefully without key', async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: 'Ember Mug 2 — это умная кружка с встроенным аккумулятором, поддерживающая заданную температуру напитка. В отличие от обычных термокружек, она управляется со смартфона. Третье лишнее предложение будет отсечено.',
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('', { status: 404 });
    });

    const app = createApp({
      configManager,
      fetchFn: mockFetch as unknown as typeof fetch,
      disableRateLimit: true,
    });

    const res = await request(app).post('/api/generate-description').send({
      videoTitle: 'Ember Mug 2',
    });

    expect(res.status).toBe(200);
    expect(res.body.sentenceCount).toBe(2);
    expect(res.body.description).not.toContain('Третье лишнее');

    // Verify zero-key fallback works without failing when Gemini key is empty
    configManager.updateSettings({ geminiApiKey: '' });
    const fallbackRes = await request(app).post('/api/generate-description').send({
      videoTitle: 'Умная кружка Ember',
    });
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.providerUsed).toBe('builtin');
    expect(fallbackRes.body.sentenceCount).toBe(2);
    expect(fallbackRes.body.fallbackNotice).toBeTruthy();
  });

  it('POST /api/generate-description surfaces exact Google Gemini 404 error reason and strips models/ prefix', async () => {
    configManager.updateSettings({
      geminiApiKey: 'test-gemini-key',
      geminiModel: 'models/gemini-unknown-test',
    });

    let requestedUrl = '';
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          error: {
            code: 404,
            message: 'models/gemini-unknown-test is not found for API version v1beta',
          },
        }),
        { status: 404 }
      );
    });

    const app = createApp({
      configManager,
      fetchFn: mockFetch as unknown as typeof fetch,
      disableRateLimit: true,
    });

    const res = await request(app).post('/api/generate-description').send({
      videoTitle: 'Test',
    });

    expect(res.status).toBe(400);
    expect(requestedUrl).toContain('/v1beta/models/gemini-unknown-test:generateContent');
    expect(res.body.error).toContain('404');
    expect(res.body.error).toContain('is not found for API version v1beta');
  });

  it('POST /api/export-doc exports entry and remembers last used Google Doc ID', async () => {
    const authService = new GoogleAuthService(configManager);
    authService.saveTokens({ refresh_token: 'mock-refresh-token' });

    const mockExportDoc = vi.fn(async () => ({
      documentId: 'doc-xyz-999',
      documentUrl: 'https://docs.google.com/document/d/doc-xyz-999/edit',
      documentTitle: 'Дайджест гаджетов',
      itemTitleUsed: '1) Умная кружка Ember Mug 2',
      nextSuggestedNumber: 2,
    }));

    const app = createApp({
      configManager,
      disableRateLimit: true,
      exportDocOverride: mockExportDoc,
    });

    const res = await request(app).post('/api/export-doc').send({
      docIdOrUrl: 'doc-xyz-999',
      itemTitle: '1) Умная кружка Ember Mug 2',
      description: 'Умная кружка с подогревом.',
      videoUrl: 'https://youtu.be/emberVid123?t=45',
      isOriginalSource: true,
      credit: '@ember / YouTube',
      subscribers: '48K подписчиков',
    });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.documentId).toBe('doc-xyz-999');
    expect(res.body.nextSuggestedNumber).toBe(2);
    expect(configManager.getSettings().defaultGoogleDocId).toBe('doc-xyz-999');
  });

  it('persists, lists, and deletes workspace drafts via /api/history and triggers onShutdown via /api/system/shutdown', async () => {
    const onShutdown = vi.fn();
    const app = createApp({
      configManager,
      disableRateLimit: true,
      onShutdown,
    });

    const saveRes = await request(app).post('/api/history').send({
      inputUrl: 'https://youtu.be/test123?t=30',
      topicOrTimestamp: '0:30',
      itemTitle: '1) Умный гаджет',
      description: 'Краткое описание.',
      videoUrl: 'https://youtu.be/test123?t=30',
      isOriginalSource: false,
      credit: '@brand / YouTube',
      subscribers: '10K подписчиков',
      selectedFrameUrl: '',
      frames: [],
    });

    expect(saveRes.status).toBe(200);
    const savedId = saveRes.body.item.id;

    const listRes = await request(app).get('/api/history');
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].itemTitle).toBe('1) Умный гаджет');

    const delRes = await request(app).delete(`/api/history/${savedId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.ok).toBe(true);

    const stopRes = await request(app).post('/api/system/shutdown');
    expect(stopRes.status).toBe(200);
    expect(stopRes.body.ok).toBe(true);
  });
});
