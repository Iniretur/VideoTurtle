import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ConfigManager,
  parseGoogleCredentialsJson,
} from '../../server/config.js';
import { createApp } from '../../server/app.js';

describe('Settings Persistence & credentials.json Parser', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'videoturtle-settings-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('parses both web and installed Google Cloud credentials.json structures', () => {
    const webJson = JSON.stringify({
      web: {
        client_id: '12345-web.apps.googleusercontent.com',
        client_secret: 'GOCSPX-web-secret',
        redirect_uris: ['http://localhost:3000/api/auth/google/callback'],
      },
    });
    const parsedWeb = parseGoogleCredentialsJson(webJson);
    expect(parsedWeb.clientId).toBe('12345-web.apps.googleusercontent.com');
    expect(parsedWeb.clientSecret).toBe('GOCSPX-web-secret');

    const desktopJson = JSON.stringify({
      installed: {
        client_id: '98765-installed.apps.googleusercontent.com',
        client_secret: 'GOCSPX-desktop-secret',
      },
    });
    const parsedDesktop = parseGoogleCredentialsJson(desktopJson);
    expect(parsedDesktop.clientId).toBe('98765-installed.apps.googleusercontent.com');
    expect(parsedDesktop.clientSecret).toBe('GOCSPX-desktop-secret');
  });

  it('persists settings via GET/POST /api/settings and extracts Doc ID from full Google Docs URLs', async () => {
    const configManager = new ConfigManager(tmpDir);
    const app = createApp({ configManager, disableRateLimit: true });

    const initialRes = await request(app).get('/api/settings');
    expect(initialRes.status).toBe(200);
    expect(initialRes.body.settings.geminiModel).toBe('gemini-3.5-flash-lite');
    expect(initialRes.body.settings.aiProvider).toBe('gemini');

    const saveRes = await request(app)
      .post('/api/settings')
      .send({
        youtubeApiKey: 'YT-KEY-123',
        aiProvider: 'ollama',
        ollamaUrl: 'http://host.docker.internal:11434',
        ollamaModel: 'qwen2.5:7b',
        geminiApiKey: 'GEMINI-KEY-456',
        defaultGoogleDocId:
          'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit?usp=sharing',
      });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.ok).toBe(true);
    expect(saveRes.body.settings.youtubeApiKey).toBe('YT-KEY-123');
    expect(saveRes.body.settings.aiProvider).toBe('ollama');
    expect(saveRes.body.settings.defaultGoogleDocId).toBe(
      '1AbCdEfGhIjKlMnOpQrStUvWxYz'
    );

    const reloaded = new ConfigManager(tmpDir).getSettings();
    expect(reloaded.geminiApiKey).toBe('GEMINI-KEY-456');
    expect(reloaded.defaultGoogleDocId).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz');
  });

  it('imports credentials.json via POST /api/settings/import-credentials', async () => {
    const configManager = new ConfigManager(tmpDir);
    const app = createApp({ configManager, disableRateLimit: true });

    const importRes = await request(app)
      .post('/api/settings/import-credentials')
      .send({
        rawJson: JSON.stringify({
          web: {
            client_id: '777-test.apps.googleusercontent.com',
            client_secret: 'GOCSPX-imported',
          },
        }),
      });

    expect(importRes.status).toBe(200);
    expect(importRes.body.ok).toBe(true);
    expect(importRes.body.settings.googleClientId).toBe(
      '777-test.apps.googleusercontent.com'
    );
    expect(importRes.body.settings.googleClientSecret).toBe('GOCSPX-imported');
  });

  it('persists theme, mascot, and language settings via POST /api/settings', async () => {
    const configManager = new ConfigManager(tmpDir);
    const app = createApp({ configManager, disableRateLimit: true });

    const saveRes = await request(app)
      .post('/api/settings')
      .send({
        theme: 'dark',
        mascot: 'frog',
        language: 'uk',
      });

    expect(saveRes.status).toBe(200);
    expect(saveRes.body.settings.theme).toBe('dark');
    expect(saveRes.body.settings.mascot).toBe('frog');
    expect(saveRes.body.settings.language).toBe('uk');

    const reloaded = new ConfigManager(tmpDir).getSettings();
    expect(reloaded.theme).toBe('dark');
    expect(reloaded.mascot).toBe('frog');
    expect(reloaded.language).toBe('uk');

    const azRes = await request(app).post('/api/settings').send({ theme: 'azerbaijan' });
    expect(azRes.status).toBe(200);
    expect(azRes.body.settings.theme).toBe('azerbaijan');
    expect(new ConfigManager(tmpDir).getSettings().theme).toBe('azerbaijan');
  });

  it('persists and returns phimosis and seal mascots without resetting to turtle or serving stale cache', async () => {
    const configManager = new ConfigManager(tmpDir);
    const app = createApp({ configManager, disableRateLimit: true });

    const savePhimosis = await request(app)
      .post('/api/settings')
      .send({ mascot: 'phimosis' });
    expect(savePhimosis.status).toBe(200);
    expect(savePhimosis.body.settings.mascot).toBe('phimosis');

    const getPhimosis = await request(app).get('/api/settings');
    expect(getPhimosis.status).toBe(200);
    expect(getPhimosis.headers['cache-control']).toBe('no-store');
    expect(getPhimosis.body.settings.mascot).toBe('phimosis');

    expect(new ConfigManager(tmpDir).getSettings().mascot).toBe('phimosis');
  });
});
