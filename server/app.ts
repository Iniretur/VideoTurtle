import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { promisify } from 'node:util';
import express, { Express, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import {
  AppSettings,
  ConfigManager,
  DEFAULT_AI_PROMPT,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OLLAMA_MODEL,
  DEFAULT_OLLAMA_URL,
  parseGoogleCredentialsJson,
} from './config.js';
import { analyzeVideo, FetchLike } from './services/videoAnalyzer.js';
import { findImageOrigin, resolveVisualSearchLinks } from './services/originFinder.js';
import { generateProductDescription } from './services/geminiService.js';
import { extractTranscriptSnippet } from './services/transcriptService.js';
import { GoogleAuthService } from './services/googleAuth.js';
import {
  createNewGoogleDoc,
  exportEntryToGoogleDoc,
  ExportToGoogleDocInput,
} from './services/googleDocs.js';
import { HistoryService } from './services/historyService.js';
import { cleanupUploadsDir } from './services/uploadCleanup.js';
import { UpdateService } from './services/updateService.js';
import { checkGitHubLatestRelease, getLocalAppVersion } from './utils/version.js';

export interface CreateAppOptions {
  configManager?: ConfigManager;
  fetchFn?: FetchLike;
  disableRateLimit?: boolean;
  exportDocOverride?: typeof exportEntryToGoogleDoc;
  createDocOverride?: typeof createNewGoogleDoc;
  onShutdown?: () => void;
}

function getRequestBaseUrl(req: Request, fallbackPort: number): string {
  const host = req.get('host');
  if (host) {
    return `${req.protocol || 'http'}://${host}`;
  }
  return `http://localhost:${fallbackPort}`;
}

function translateUnexpectedErrorRu(err: unknown): string {
  if (err instanceof Error && err.message) {
    if (/invalid_grant|Token has been expired or revoked/i.test(err.message)) {
      return 'Срок действия авторизации Google истёк или доступ был отозван. Нажмите на статус Google в шапке и переподключите аккаунт.';
    }
    if (/quotaExceeded|rateLimitExceeded/i.test(err.message)) {
      return 'Исчерпана дневная квота Google API. Попробуйте позже или проверьте квоты проекта в Google Cloud Console.';
    }
    if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(err.message)) {
      return 'Ошибка сетевого соединения при обращении к внешнему сервису. Проверьте подключение к интернету.';
    }
    return err.message;
  }
  return 'Произошла непредвиденная ошибка сервера.';
}

export function createApp(options: CreateAppOptions = {}): Express {
  const configManager = options.configManager || new ConfigManager();
  const fetchFn = options.fetchFn || fetch;
  const googleAuth = new GoogleAuthService(configManager);
  const historyService = new HistoryService(configManager);
  const updateService = new UpdateService(configManager);
  const exportDocFn = options.exportDocOverride || exportEntryToGoogleDoc;
  const createDocFn = options.createDocOverride || createNewGoogleDoc;

  cleanupUploadsDir({ uploadsDir: configManager.uploadsDir });
  const cleanupTimer = setInterval(() => {
    cleanupUploadsDir({ uploadsDir: configManager.uploadsDir });
  }, 10 * 60 * 1000);
  cleanupTimer.unref?.();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '25mb' }));

  if (!options.disableRateLimit) {
    const apiLimiter = rateLimit({
      windowMs: 60 * 1000,
      limit: 60,
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) =>
        req.path === '/video-stream' ||
        req.path === '/health' ||
        req.path === '/update/status',
      message: {
        error:
          'Слишком много запросов за короткое время. Пожалуйста, подождите несколько секунд.',
      },
    });
    app.use('/api', apiLimiter);
  }

  // Serve locally uploaded manual screenshots
  app.use('/uploads', express.static(configManager.uploadsDir, { maxAge: '1h', etag: true }));

  // 1. Health & Version / GitHub Release Check
  app.get('/api/health', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const version = getLocalAppVersion();
      const settings = configManager.getSettings();
      const bypassCache = Boolean(options.fetchFn) || req.query.refresh === '1';
      const releaseInfo = await checkGitHubLatestRelease(
        version,
        fetchFn,
        bypassCache
      );

      res.json({
        status: 'ok',
        version,
        latestVersion: releaseInfo.latestVersion,
        updateAvailable: releaseInfo.updateAvailable,
        releaseUrl: releaseInfo.releaseUrl,
        releaseNotes: releaseInfo.releaseNotes,
        assetUrl: releaseInfo.assetUrl,
        googleConnected: googleAuth.isConnected(),
        configuredKeys: {
          youtube: Boolean(settings.youtubeApiKey),
          ai:
            settings.aiProvider === 'builtin'
              ? true
              : settings.aiProvider === 'ollama'
                ? Boolean(settings.ollamaUrl)
                : Boolean(settings.geminiApiKey),
          googleOAuth: Boolean(settings.googleClientId && settings.googleClientSecret),
          brave: Boolean(settings.braveApiKey),
          googleCse: Boolean(settings.googleCseApiKey && settings.googleCseCx),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // 2. Settings (GET / POST / Import credentials.json / Test connection)
  app.get('/api/settings', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const settings = configManager.getSettings();
    const baseUrl = getRequestBaseUrl(req, settings.port);
    res.json({
      settings,
      defaults: {
        geminiModel: DEFAULT_GEMINI_MODEL,
        aiPromptTemplate: DEFAULT_AI_PROMPT,
      },
      googleConnected: googleAuth.isConnected(),
      oauthRedirectUri: googleAuth.getRedirectUri(baseUrl),
    });
  });

  app.post('/api/settings', (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = (req.body || {}) as Partial<AppSettings>;
      const updated = configManager.updateSettings(body);
      res.json({
        ok: true,
        message: 'Настройки успешно сохранены.',
        settings: updated,
        googleConnected: googleAuth.isConnected(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/settings/import-credentials',
    (req: Request, res: Response, next: NextFunction) => {
      try {
        const { rawJson } = (req.body || {}) as {
          rawJson?: string | Record<string, unknown>;
        };
        if (!rawJson) {
          res.status(400).json({
            error: 'Передайте содержимое файла credentials.json.',
          });
          return;
        }
        const parsed = parseGoogleCredentialsJson(rawJson);
        const updated = configManager.updateSettings({
          googleClientId: parsed.clientId,
          googleClientSecret: parsed.clientSecret,
        });
        res.json({
          ok: true,
          message:
            'Файл credentials.json успешно импортирован и сохранён! Теперь можно подключить Google-аккаунт.',
          clientId: parsed.clientId,
          settings: updated,
        });
      } catch (err) {
        res.status(400).json({
          error: translateUnexpectedErrorRu(err),
        });
      }
    }
  );

  app.post(
    '/api/settings/test-connection',
    async (req: Request, res: Response) => {
      try {
        const { target, draft } = (req.body || {}) as {
          target?: 'youtube' | 'gemini' | 'ollama' | 'oauth' | 'brave' | 'googleCse';
          draft?: Partial<AppSettings>;
        };
        const current = configManager.getSettings();
        const effective: AppSettings = { ...current, ...(draft || {}) };

        if (target === 'brave') {
          if (!effective.braveApiKey) {
            res.status(400).json({ ok: false, error: 'Введите Brave Search API Key.' });
            return;
          }
          const r = await fetchFn(
            'https://api.search.brave.com/res/v1/web/search?q=test&count=1',
            {
              headers: {
                Accept: 'application/json',
                'X-Subscription-Token': effective.braveApiKey,
              },
            }
          );
          if (!r.ok) {
            res.status(400).json({
              ok: false,
              error: `Brave Search API отклонил ключ (код ${r.status}). Проверьте токен в кабинете Brave Search API.`,
            });
            return;
          }
          res.json({ ok: true, message: 'Подключение к Brave Search API работает исправно!' });
          return;
        }

        if (target === 'googleCse') {
          if (!effective.googleCseApiKey || !effective.googleCseCx) {
            res.status(400).json({
              ok: false,
              error: 'Укажите оба поля: Google Custom Search API Key и Search Engine ID (cx).',
            });
            return;
          }
          const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(
            effective.googleCseApiKey
          )}&cx=${encodeURIComponent(effective.googleCseCx)}&q=test&num=1`;
          const r = await fetchFn(url);
          if (!r.ok) {
            res.status(400).json({
              ok: false,
              error: `Google Custom Search API вернул ошибку (код ${r.status}). Проверьте API Key, CX ID и включён ли Custom Search API в Google Cloud.`,
            });
            return;
          }
          res.json({
            ok: true,
            message: 'Подключение к Google Custom Search JSON API работает исправно!',
          });
          return;
        }

        if (target === 'youtube') {
          if (!effective.youtubeApiKey) {
            res.status(400).json({ ok: false, error: 'Введите YouTube Data API Key.' });
            return;
          }
          const url = `https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=${encodeURIComponent(
            effective.youtubeApiKey
          )}`;
          const r = await fetchFn(url);
          if (!r.ok) {
            res.status(400).json({
              ok: false,
              error: `YouTube Data API отклонил ключ (код ${r.status}). Проверьте, включён ли YouTube Data API v3 в Google Cloud.`,
            });
            return;
          }
          res.json({ ok: true, message: 'Подключение к YouTube Data API v3 работает исправно!' });
          return;
        }

        if (target === 'gemini') {
          if (!effective.geminiApiKey) {
            res.status(400).json({ ok: false, error: 'Введите бесплатный Google Gemini API Key.' });
            return;
          }
          const model = (effective.geminiModel || DEFAULT_GEMINI_MODEL)
            .trim()
            .replace(/^models\//i, '');
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}?key=${encodeURIComponent(effective.geminiApiKey)}`;
          const r = await fetchFn(url);
          if (!r.ok) {
            let detail = '';
            try {
              const errJson = (await r.json()) as { error?: { message?: string } };
              if (errJson?.error?.message) detail = ` Детали: ${errJson.error.message}`;
            } catch {
              // ignore
            }
            res.status(400).json({
              ok: false,
              error: `Не удалось подключиться к модели «${model}» (код ${r.status}).${detail}`,
            });
            return;
          }
          res.json({
            ok: true,
            message: `Ключ Gemini API действителен, модель «${model}» доступна!`,
          });
          return;
        }

        if (target === 'ollama') {
          const baseUrl = (effective.ollamaUrl || DEFAULT_OLLAMA_URL).replace(/\/$/, '');
          const model = effective.ollamaModel || DEFAULT_OLLAMA_MODEL;
          const r = await fetchFn(`${baseUrl}/api/tags`);
          if (!r.ok) {
            res.status(400).json({
              ok: false,
              error: `Локальный сервер Ollama по адресу ${baseUrl} недоступен (код ${r.status}).`,
            });
            return;
          }
          res.json({
            ok: true,
            message: `Ollama доступна по адресу ${baseUrl}! Модель по умолчанию: ${model}.`,
          });
          return;
        }

        if (target === 'oauth') {
          if (!effective.googleClientId || !effective.googleClientSecret) {
            res.status(400).json({
              ok: false,
              error: 'Укажите Google OAuth Client ID и Client Secret (или загрузите credentials.json).',
            });
            return;
          }
          if (!effective.googleClientId.includes('.apps.googleusercontent.com')) {
            res.status(400).json({
              ok: false,
              error:
                'Client ID должен заканчиваться на .apps.googleusercontent.com. Проверьте введённые данные.',
            });
            return;
          }
          const connected = googleAuth.isConnected();
          res.json({
            ok: true,
            message: connected
              ? 'OAuth-ключи корректны, аккаунт Google уже подключён и готов к экспорту!'
              : 'Формат OAuth Client ID и Secret корректен. Сохраните настройки и нажмите «Подключить Google» в верхней панели.',
          });
          return;
        }

        res.status(400).json({ ok: false, error: 'Неизвестный тип проверки подключения.' });
      } catch (err) {
        res.status(400).json({
          ok: false,
          error: translateUnexpectedErrorRu(err),
        });
      }
    }
  );

  // 3. Google OAuth 2.0 Routes
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const settings = configManager.getSettings();
    res.json({
      connected: googleAuth.isConnected(),
      oauthConfigured: Boolean(settings.googleClientId && settings.googleClientSecret),
    });
  });

  app.get('/api/auth/google', (req: Request, res: Response) => {
    try {
      const settings = configManager.getSettings();
      const baseUrl = getRequestBaseUrl(req, settings.port);
      const authUrl = googleAuth.generateAuthUrl(baseUrl);
      if (req.query.json === '1') {
        res.json({ authUrl });
        return;
      }
      res.redirect(authUrl);
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  app.get('/api/auth/google/callback', async (req: Request, res: Response) => {
    const errorParam = req.query.error as string | undefined;
    const code = req.query.code as string | undefined;
    const settings = configManager.getSettings();
    const baseUrl = getRequestBaseUrl(req, settings.port);

    if (errorParam) {
      const msg =
        errorParam === 'access_denied'
          ? 'Доступ отклонён (403). Убедитесь, что вы добавили свой Gmail в список «Test users» в OAuth Consent Screen в Google Cloud Console.'
          : `Ошибка авторизации Google: ${errorParam}`;
      res.redirect(`/?googleAuth=error&message=${encodeURIComponent(msg)}`);
      return;
    }

    if (!code) {
      res.redirect(
        `/?googleAuth=error&message=${encodeURIComponent(
          'Не получен код авторизации от Google.'
        )}`
      );
      return;
    }

    try {
      await googleAuth.handleCallback(code, baseUrl);
      res.redirect('/?googleAuth=success');
    } catch (err) {
      res.redirect(
        `/?googleAuth=error&message=${encodeURIComponent(translateUnexpectedErrorRu(err))}`
      );
    }
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    googleAuth.clearTokens();
    res.json({
      ok: true,
      message: 'Аккаунт Google отключён. Вы можете подключить его заново в любой момент.',
    });
  });

  // 4. Video Metadata & Frame Extraction + Manual Frame Upload
  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const { url, topicOrTimestamp } = (req.body || {}) as {
        url?: string;
        topicOrTimestamp?: string;
      };
      if (!url || !url.trim()) {
        res.status(400).json({ error: 'Пожалуйста, вставьте ссылку на видео.' });
        return;
      }
      const settings = configManager.getSettings();
      const result = await analyzeVideo(
        url,
        topicOrTimestamp,
        settings.youtubeApiKey,
        fetchFn
      );
      const keepHash = crypto
        .createHash('sha1')
        .update(result.parsed.normalizedUrl || url.trim())
        .digest('hex')
        .slice(0, 12);
      cleanupUploadsDir({
        uploadsDir: configManager.uploadsDir,
        keepStreamHash: keepHash,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  app.post('/api/upload-frame', (req: Request, res: Response) => {
    try {
      const { filename, dataUrl } = (req.body || {}) as {
        filename?: string;
        dataUrl?: string;
      };
      if (!dataUrl || typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Не передано изображение скриншота.' });
        return;
      }

      const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
      if (!match) {
        res.status(400).json({
          error: 'Поддерживаются только изображения PNG, JPG, WEBP или GIF.',
        });
        return;
      }

      const mime = match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > 15 * 1024 * 1024) {
        res.status(400).json({
          error: 'Размер скриншота не должен превышать 15 МБ.',
        });
        return;
      }

      const ext =
        mime === 'image/png'
          ? 'png'
          : mime === 'image/webp'
            ? 'webp'
            : mime === 'image/gif'
              ? 'gif'
              : 'jpg';
      const id = `custom-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const savedName = `${id}.${ext}`;
      configManager.ensureDirectories();
      fs.writeFileSync(path.join(configManager.uploadsDir, savedName), buffer);

      const cleanLabel = filename
        ? `Свой кадр: ${path.basename(filename).slice(0, 28)}`
        : 'Свой скриншот';

      res.json({
        frame: {
          id,
          url: `/uploads/${savedName}`,
          label: cleanLabel,
          isCustom: true,
        },
      });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  // 4a. Same-origin HTML5 <video> stream proxy (direct MP4 or local cached MP4 via yt-dlp with Range support)
  const videoStreamCache = new Map<string, { streamUrl: string; expiresAt: number }>();
  const inFlightStreamResolve = new Map<string, Promise<string>>();
  const inFlightMp4Download = new Map<string, Promise<boolean>>();

  const serveLocalMp4WithRange = (req: Request, res: Response, filePath: string) => {
    const stat = fs.statSync(filePath);
    const total = stat.size;
    const range = typeof req.headers.range === 'string' ? req.headers.range : '';
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');

    if (range) {
      const m = range.match(/bytes=(\d*)-(\d*)/);
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
        if (start >= total || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }

    res.status(200);
    res.setHeader('Content-Length', String(total));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  };

  app.get('/api/video-stream', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
        res.status(400).json({ error: 'Укажите корректную ссылку на видео.' });
        return;
      }

      configManager.ensureDirectories();
      const urlHash = crypto.createHash('sha1').update(rawUrl).digest('hex').slice(0, 12);
      const cachedMp4Path = path.join(configManager.uploadsDir, `stream-${urlHash}.mp4`);
      if (fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 10000) {
        serveLocalMp4WithRange(req, res, cachedMp4Path);
        return;
      }

      const execFileAsync = promisify(execFile);
      const ua =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
      const now = Date.now();
      const failureReasons: string[] = [];
      const extractErrSummary = (err: unknown): string => {
        if (!err || typeof err !== 'object') return String(err || 'unknown error').slice(0, 180);
        const e = err as { stderr?: string; message?: string };
        const raw = (e.stderr || e.message || 'unknown error')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .pop();
        return (raw || e.message || 'unknown error').slice(0, 180);
      };

      let streamUrl = '';
      const cached = videoStreamCache.get(rawUrl);
      if (cached && cached.expiresAt > now) {
        streamUrl = cached.streamUrl;
      } else {
        let pendingResolve = inFlightStreamResolve.get(rawUrl);
        if (!pendingResolve) {
          pendingResolve = (async () => {
            const attempts: Array<{ label: string; args: string[] }> = [
              {
                label: 'js-runtime-node',
                args: [
                  '--no-playlist',
                  '--no-warnings',
                  '--no-check-certificates',
                  '--js-runtimes',
                  'node',
                  '--user-agent',
                  ua,
                  '-g',
                  '-f',
                  'best[ext=mp4][protocol^=http][protocol!*=m3u8][height<=720]/best[ext=mp4][protocol!*=m3u8]/18/best[protocol!*=m3u8][height<=720]',
                  rawUrl,
                ],
              },
              {
                label: 'android_vr-ios',
                args: [
                  '--no-playlist',
                  '--no-warnings',
                  '--no-check-certificates',
                  '--js-runtimes',
                  'node',
                  '--extractor-args',
                  'youtube:player_client=android_vr,ios,tv,web',
                  '-g',
                  '-f',
                  'best[ext=mp4][protocol^=http][protocol!*=m3u8][height<=720]/best[ext=mp4][protocol!*=m3u8]/18/best[protocol!*=m3u8]',
                  rawUrl,
                ],
              },
              {
                label: 'default-client',
                args: [
                  '--no-playlist',
                  '--no-warnings',
                  '--no-check-certificates',
                  '-g',
                  '-f',
                  '18/best[ext=mp4][protocol!*=m3u8]/best[protocol!*=m3u8]',
                  rawUrl,
                ],
              },
            ];
            try {
              for (const attempt of attempts) {
                try {
                  const { stdout } = await execFileAsync('yt-dlp', attempt.args, {
                    timeout: 12000,
                  });
                  const candidate =
                    String(stdout || '')
                      .split(/\r?\n/)
                      .map((s) => s.trim())
                      .find(
                        (s) =>
                          /^https?:\/\//i.test(s) &&
                          !/\.m3u8|manifest\.googlevideo\.com/i.test(s)
                      ) || '';
                  if (candidate) {
                    videoStreamCache.set(rawUrl, {
                      streamUrl: candidate,
                      expiresAt: Date.now() + 15 * 60 * 1000,
                    });
                    return candidate;
                  }
                  failureReasons.push(`${attempt.label}: empty stream URL`);
                } catch (err) {
                  failureReasons.push(`${attempt.label}: ${extractErrSummary(err)}`);
                }
              }
              return '';
            } finally {
              inFlightStreamResolve.delete(rawUrl);
            }
          })();
          inFlightStreamResolve.set(rawUrl, pendingResolve);
        }
        streamUrl = await pendingResolve;
      }

      if (streamUrl) {
        const rangeHeader =
          typeof req.headers.range === 'string' && req.headers.range ? req.headers.range : '';
        const headerVariants: Array<Record<string, string>> = [
          { 'User-Agent': ua, ...(rangeHeader ? { Range: rangeHeader } : {}) },
          ...(rangeHeader ? [{ Range: rangeHeader }] : [{}]),
        ];

        for (let i = 0; i < headerVariants.length; i += 1) {
          const controller = new AbortController();
          const connectTimer = setTimeout(() => controller.abort(), 10000);
          req.on('close', () => {
            clearTimeout(connectTimer);
            controller.abort();
          });

          try {
            const upstream = await fetchFn(streamUrl, {
              headers: headerVariants[i],
              signal: controller.signal,
            });
            clearTimeout(connectTimer);

            if (upstream.ok || upstream.status === 206) {
              res.status(upstream.status);
              const forwardHeaders = [
                'content-type',
                'content-length',
                'content-range',
                'accept-ranges',
              ];
              for (const h of forwardHeaders) {
                const val = upstream.headers.get(h);
                if (val) res.setHeader(h, val);
              }
              if (!upstream.headers.get('content-type')) {
                res.setHeader('Content-Type', 'video/mp4');
              }
              if (!upstream.headers.get('accept-ranges')) {
                res.setHeader('Accept-Ranges', 'bytes');
              }

              if (!upstream.body) {
                res.end();
                return;
              }

              const nodeStream = Readable.fromWeb(
                upstream.body as unknown as NodeReadableStream
              );
              nodeStream.on('error', () => {
                if (!res.headersSent) {
                  res.status(502).end();
                } else {
                  res.end();
                }
              });
              nodeStream.pipe(res);
              return;
            }
            failureReasons.push(`upstream-${i}: HTTP ${upstream.status}`);
            if (upstream.status !== 403 && upstream.status !== 401) {
              break;
            }
          } catch (err) {
            clearTimeout(connectTimer);
            failureReasons.push(`upstream-${i}: ${extractErrSummary(err)}`);
            break;
          }
        }
        videoStreamCache.delete(rawUrl);
      }

      // Deduplicated local MP4 fallback (atomic temp write, max 80MB, 30s timeout)
      let pendingDownload = inFlightMp4Download.get(rawUrl);
      if (!pendingDownload) {
        const tmpMp4Path = path.join(configManager.uploadsDir, `stream-${urlHash}.tmp.mp4`);
        pendingDownload = (async () => {
          try {
            await execFileAsync(
              'yt-dlp',
              [
                '--no-playlist',
                '--no-warnings',
                '--no-check-certificates',
                '--js-runtimes',
                'node',
                '--extractor-args',
                'youtube:player_client=android_vr,ios,tv,web',
                '--max-filesize',
                '80M',
                '-f',
                'best[ext=mp4][height<=480]/best[height<=480]/18/best[ext=mp4]/best',
                '--merge-output-format',
                'mp4',
                '-o',
                tmpMp4Path,
                rawUrl,
              ],
              { timeout: 30000 }
            );
            if (fs.existsSync(tmpMp4Path) && fs.statSync(tmpMp4Path).size > 10000) {
              fs.renameSync(tmpMp4Path, cachedMp4Path);
              cleanupUploadsDir({
                uploadsDir: configManager.uploadsDir,
                keepStreamHash: urlHash,
              });
              return true;
            }
            failureReasons.push('mp4-fallback: file missing or too small');
            return false;
          } catch (err) {
            failureReasons.push(`mp4-fallback: ${extractErrSummary(err)}`);
            return false;
          } finally {
            if (fs.existsSync(tmpMp4Path)) {
              try {
                fs.unlinkSync(tmpMp4Path);
              } catch {
                // ignore
              }
            }
            inFlightMp4Download.delete(rawUrl);
          }
        })();
        inFlightMp4Download.set(rawUrl, pendingDownload);
      }

      const downloaded = await pendingDownload;
      if (downloaded && fs.existsSync(cachedMp4Path) && fs.statSync(cachedMp4Path).size > 10000) {
        serveLocalMp4WithRange(req, res, cachedMp4Path);
        return;
      }

      res.status(502).json({
        error: 'Не удалось загрузить HTML5-видеопоток.',
        ...(failureReasons.length > 0 ? { details: failureReasons.slice(-3).join(' | ') } : {}),
      });
    } catch (err) {
      if (!res.headersSent) {
        res.status(400).json({ error: translateUnexpectedErrorRu(err) });
      }
    }
  });

  // 4b. Clean Raw Frame Capture at exact paused timestamp (no player UI overlays, no random thumbnails)
  app.post('/api/capture-frame', async (req: Request, res: Response) => {
    try {
      const { videoId, videoUrl, timestampSeconds } = (req.body || {}) as {
        videoId?: string;
        videoUrl?: string;
        timestampSeconds?: number;
      };

      const targetUrl =
        (videoUrl && /^https?:\/\//i.test(videoUrl.trim()) ? videoUrl.trim() : '') ||
        (videoId ? `https://www.youtube.com/watch?v=${videoId}` : '');

      if (!targetUrl) {
        res.status(400).json({
          error: 'Укажите корректную ссылку на видео для захвата кадра.',
        });
        return;
      }

      const seekSec = Math.max(0, Number(timestampSeconds) || 0);
      const execFileAsync = promisify(execFile);

      configManager.ensureDirectories();
      const urlHash = crypto.createHash('sha1').update(targetUrl).digest('hex').slice(0, 12);
      const cacheKey =
        videoId && /^[a-zA-Z0-9_-]{6,32}$/.test(videoId.trim())
          ? videoId.trim()
          : urlHash;
      const id = `capture-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const savedName = `${id}.jpg`;
      const outPath = path.join(configManager.uploadsDir, savedName);

      // 0. Instant path: if session-cached MP4 already exists for this videoId or URL, extract frame locally
      const candidateCachePaths = [
        path.join(configManager.uploadsDir, `stream-${cacheKey}.mp4`),
        path.join(configManager.uploadsDir, `stream-${urlHash}.mp4`),
      ];
      for (const cachedFile of candidateCachePaths) {
        if (fs.existsSync(cachedFile) && fs.statSync(cachedFile).size > 10000) {
          try {
            await execFileAsync(
              'ffmpeg',
              [
                '-ss',
                seekSec.toFixed(3),
                '-i',
                cachedFile,
                '-frames:v',
                '1',
                '-q:v',
                '2',
                '-y',
                outPath,
              ],
              { timeout: 15000 }
            );
            if (fs.existsSync(outPath) && fs.statSync(outPath).size >= 1000) {
              break;
            }
          } catch {
            // Fall through to stream/yt-dlp extraction
          }
        }
      }

      // 1. Fast path: reuse or resolve direct stream URL via yt-dlp and extract 1 frame with ffmpeg
      const ua =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
      let lastErrReason = '';

      if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 1000) {
        const now = Date.now();
        let streamUrl = '';
        const cached = videoStreamCache.get(targetUrl);
        if (cached && cached.expiresAt > now) {
          streamUrl = cached.streamUrl;
        } else {
          const attempts: string[][] = [
            [
              '--no-playlist',
              '--no-warnings',
              '--no-check-certificates',
              '--js-runtimes',
              'node',
              '--user-agent',
              ua,
              '-g',
              '-f',
              'bestvideo[height<=1080][ext=mp4][protocol!*=m3u8]/best[height<=1080][ext=mp4][protocol!*=m3u8]/18/best[protocol!*=m3u8]',
              targetUrl,
            ],
            [
              '--no-playlist',
              '--no-warnings',
              '--no-check-certificates',
              '--user-agent',
              ua,
              '-g',
              '-f',
              'bestvideo[height<=1080][ext=mp4][protocol!*=m3u8]/best[height<=1080][ext=mp4][protocol!*=m3u8]/18/best[protocol!*=m3u8]',
              targetUrl,
            ],
            [
              '--no-playlist',
              '--no-warnings',
              '--no-check-certificates',
              '--user-agent',
              ua,
              '--extractor-args',
              'youtube:player_client=tv_embedded,android,web',
              '-g',
              '-f',
              'best[height<=720][ext=mp4][protocol!*=m3u8]/18/best[protocol!*=m3u8]',
              targetUrl,
            ],
          ];
          for (const args of attempts) {
            try {
              const { stdout } = await execFileAsync('yt-dlp', args, { timeout: 15000 });
              const candidate =
                String(stdout || '')
                  .split(/\r?\n/)
                  .map((s) => s.trim())
                  .find((s) => /^https?:\/\//i.test(s) && !/\.m3u8/i.test(s)) || '';
              if (candidate) {
                streamUrl = candidate;
                videoStreamCache.set(targetUrl, {
                  streamUrl: candidate,
                  expiresAt: Date.now() + 15 * 60 * 1000,
                });
                break;
              }
            } catch (e) {
              lastErrReason = e instanceof Error ? e.message.slice(0, 140) : 'yt-dlp error';
            }
          }
        }

        if (streamUrl) {
          try {
            await execFileAsync(
              'ffmpeg',
              [
                '-user_agent',
                ua,
                '-reconnect',
                '1',
                '-reconnect_streamed',
                '1',
                '-reconnect_delay_max',
                '2',
                '-ss',
                seekSec.toFixed(3),
                '-i',
                streamUrl,
                '-frames:v',
                '1',
                '-q:v',
                '2',
                '-y',
                outPath,
              ],
              { timeout: 25000 }
            );
          } catch (e) {
            lastErrReason = e instanceof Error ? e.message.slice(0, 140) : 'ffmpeg error';
            videoStreamCache.delete(targetUrl);
          }
        }
      }

      // 2. Reliable fallback: download a tiny 2-second clip around seekSec with yt-dlp and extract frame locally
      if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 1000) {
        const tempClipPath = path.join(configManager.uploadsDir, `${id}-clip.mp4`);
        const clipStart = Math.max(0, Math.floor(seekSec));
        const clipEnd = clipStart + 2;
        try {
          await execFileAsync(
            'yt-dlp',
            [
              '--no-playlist',
              '--no-warnings',
              '--no-check-certificates',
              '--user-agent',
              ua,
              '--download-sections',
              `*${clipStart}-${clipEnd}`,
              '--force-keyframes-at-cuts',
              '-f',
              'best[height<=720][ext=mp4]/18/best[height<=720]/best',
              '--merge-output-format',
              'mp4',
              '-o',
              tempClipPath,
              targetUrl,
            ],
            { timeout: 35000 }
          );
          if (fs.existsSync(tempClipPath)) {
            const offsetInClip = Math.max(0, seekSec - clipStart);
            await execFileAsync(
              'ffmpeg',
              [
                '-ss',
                offsetInClip.toFixed(3),
                '-i',
                tempClipPath,
                '-frames:v',
                '1',
                '-q:v',
                '2',
                '-y',
                outPath,
              ],
              { timeout: 15000 }
            );
          }
        } catch (clipErr) {
          lastErrReason =
            clipErr instanceof Error ? clipErr.message.slice(0, 140) : lastErrReason;
        } finally {
          if (fs.existsSync(tempClipPath)) {
            try {
              fs.unlinkSync(tempClipPath);
            } catch {
              // ignore cleanup error
            }
          }
        }
      }

      if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 1000) {
        if (lastErrReason) {
          console.error('[capture-frame] Failed:', lastErrReason);
        }
        res.status(400).json({
          error: `Не удалось захватить кадр на ${Math.floor(seekSec)}с. Видео недоступно для yt-dlp — вставьте скриншот через Ctrl+V или загрузите файл.`,
        });
        return;
      }

      const mm = Math.floor(seekSec / 60);
      const ss = String(Math.floor(seekSec % 60)).padStart(2, '0');
      res.json({
        frame: {
          id,
          url: `/uploads/${savedName}`,
          label: `Кадр (${mm}:${ss})`,
          isCustom: true,
        },
      });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  // 5. Free Built-In Origin Finder + Selected AI Model (5-10s timecode window + local Lens upload)
  app.post('/api/find-origin', async (req: Request, res: Response) => {
    try {
      const {
        imageUrl,
        videoUrl,
        hintQuery,
        videoTitle,
        videoDescription,
        timestampSeconds,
        formattedTimestamp,
      } = (req.body || {}) as {
        imageUrl?: string;
        videoUrl?: string;
        hintQuery?: string;
        videoTitle?: string;
        videoDescription?: string;
        timestampSeconds?: number;
        formattedTimestamp?: string;
      };
      if (!imageUrl && !hintQuery) {
        res.status(400).json({
          error: 'Укажите название продукта или выберите хотя бы один скриншот.',
        });
        return;
      }

      const settings = configManager.getSettings();
      const result = await findImageOrigin({
        imageUrl: (imageUrl || '').trim(),
        videoUrl: (videoUrl || '').trim() || undefined,
        uploadsDir: configManager.uploadsDir,
        youtubeApiKey: settings.youtubeApiKey,
        braveApiKey: settings.braveApiKey,
        googleCseApiKey: settings.googleCseApiKey,
        googleCseCx: settings.googleCseCx,
        hintQuery,
        videoTitle,
        videoDescription,
        timestampSeconds,
        formattedTimestamp,
        aiProvider: settings.aiProvider,
        geminiApiKey: settings.geminiApiKey,
        geminiModel: settings.geminiModel,
        ollamaUrl: settings.ollamaUrl,
        ollamaModel: settings.ollamaModel,
        fetchFn,
      });

      res.json({
        provider: settings.aiProvider || 'free-builtin',
        sources: result.sources,
        freeVisualLinks: result.freeVisualLinks,
      });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  app.post('/api/visual-search-links', async (req: Request, res: Response) => {
    try {
      const { imageUrl } = (req.body || {}) as { imageUrl?: string };
      if (!imageUrl || !imageUrl.trim()) {
        res.status(400).json({ error: 'Не передано изображение для визуального поиска.' });
        return;
      }
      const resolved = await resolveVisualSearchLinks({
        imageUrl: imageUrl.trim(),
        uploadsDir: configManager.uploadsDir,
        fetchFn,
      });
      res.json(resolved);
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  // 6. AI Description Generation (Gemini Free / Ollama / Built-in zero-key fallback)
  app.post('/api/generate-description', async (req: Request, res: Response) => {
    try {
      const {
        videoUrl,
        timestampSeconds,
        videoTitle,
        videoDescription,
        topicHint,
        originTitle,
        creatorCredit,
        selectedFrameUrl,
        selectedFrameUrls,
      } = (req.body || {}) as {
        videoUrl?: string;
        timestampSeconds?: number;
        videoTitle?: string;
        videoDescription?: string;
        topicHint?: string;
        originTitle?: string;
        creatorCredit?: string;
        selectedFrameUrl?: string;
        selectedFrameUrls?: string[];
      };

      const settings = configManager.getSettings();
      const transcript = videoUrl?.trim()
        ? await extractTranscriptSnippet({
            videoUrl: videoUrl.trim(),
            timestampSeconds,
          })
        : null;

      const result = await generateProductDescription({
        aiProvider: settings.aiProvider,
        geminiApiKey: settings.geminiApiKey,
        geminiModel: settings.geminiModel,
        ollamaUrl: settings.ollamaUrl,
        ollamaModel: settings.ollamaModel,
        promptTemplate: settings.aiPromptTemplate,
        videoTitle,
        videoDescription,
        topicHint,
        originTitle,
        creatorCredit,
        transcriptSnippet: transcript?.text,
        selectedFrameUrl,
        selectedFrameUrls,
        uploadsDir: configManager.uploadsDir,
        fetchFn,
      });

      res.json(result);
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  // 7. Create New Google Doc & Export Entry to Google Doc
  app.post('/api/docs/create', async (req: Request, res: Response) => {
    try {
      const { title } = (req.body || {}) as { title?: string };
      const settings = configManager.getSettings();
      const baseUrl = getRequestBaseUrl(req, settings.port);
      const authClient = googleAuth.getAuthorizedClient(baseUrl);

      const created = await createDocFn(authClient, title || '');
      configManager.updateSettings({ defaultGoogleDocId: created.documentId });

      res.json({
        ok: true,
        ...created,
        message: `Создан новый документ «${created.title}»!`,
      });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  app.post('/api/export-doc', async (req: Request, res: Response) => {
    try {
      const {
        docIdOrUrl,
        createNewDocTitle,
        itemTitle,
        description,
        videoUrl,
        isOriginalSource,
        credit,
        subscribers,
        sources,
        selectedFrameUrl,
        selectedFrameUrls,
      } = (req.body || {}) as Partial<ExportToGoogleDocInput>;

      if (!itemTitle || !itemTitle.trim()) {
        res.status(400).json({ error: 'Заполните поле «Номер и название пункта».' });
        return;
      }
      if (!videoUrl || !videoUrl.trim()) {
        res.status(400).json({ error: 'Заполните поле «Ссылка с таймкодом».' });
        return;
      }

      const settings = configManager.getSettings();
      const baseUrl = getRequestBaseUrl(req, settings.port);
      const authClient = googleAuth.getAuthorizedClient(baseUrl);

      const targetDoc =
        (docIdOrUrl && docIdOrUrl.trim()) || settings.defaultGoogleDocId || '';

      const sanitizedSources = Array.isArray(sources)
        ? sources
            .filter((s) => s && typeof s.videoUrl === 'string' && s.videoUrl.trim())
            .map((s) => ({
              videoUrl: s.videoUrl.trim(),
              isOriginalSource: Boolean(s.isOriginalSource),
              credit: (s.credit || '').trim(),
              subscribers: (s.subscribers || '').trim(),
            }))
        : undefined;

      const exported = await exportDocFn({
        authClient,
        docIdOrUrl: targetDoc,
        createNewDocTitle,
        itemTitle: itemTitle.trim(),
        description: (description || '').trim(),
        videoUrl: videoUrl.trim(),
        isOriginalSource: Boolean(isOriginalSource),
        credit: (credit || '').trim(),
        subscribers: (subscribers || '').trim(),
        sources:
          sanitizedSources && sanitizedSources.length > 0
            ? sanitizedSources
            : undefined,
        selectedFrameUrl: selectedFrameUrl?.trim() || undefined,
        selectedFrameUrls: Array.isArray(selectedFrameUrls)
          ? selectedFrameUrls.slice(0, 2)
          : undefined,
        docFormatting: settings.docFormatting,
        uploadsDir: configManager.uploadsDir,
        fetchFn,
      });

      configManager.updateSettings({ defaultGoogleDocId: exported.documentId });

      res.json({
        ok: true,
        ...exported,
        message: `Пункт «${exported.itemTitleUsed}» успешно добавлен в Google Документ!`,
      });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  // 8. History & Draft Persistence
  app.get('/api/history', (_req: Request, res: Response) => {
    res.json({ items: historyService.list() });
  });

  app.post('/api/history', (req: Request, res: Response) => {
    try {
      const item = historyService.upsert(req.body || {});
      res.json({ ok: true, item });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  app.delete('/api/history/:id', (req: Request, res: Response) => {
    const removed = historyService.remove(req.params.id);
    res.json({ ok: removed });
  });

  app.delete('/api/history', (_req: Request, res: Response) => {
    historyService.clear();
    res.json({ ok: true });
  });

  // 9. Graceful Stop (stops local server / Docker container from UI)
  app.post('/api/system/shutdown', (_req: Request, res: Response) => {
    cleanupUploadsDir({
      uploadsDir: configManager.uploadsDir,
      maxStreamFiles: 0,
    });
    res.json({
      ok: true,
      message: 'VideoTurtle остановлен. Можно закрыть вкладку браузера.',
    });
    if (options.onShutdown) {
      setTimeout(() => options.onShutdown!(), 250);
    }
  });

  // 9b. Background Update Download & In-App Install
  app.get('/api/updates/status', (_req: Request, res: Response) => {
    res.json(updateService.getStatus());
  });

  app.post('/api/updates/download', (_req: Request, res: Response) => {
    const status = updateService.startBackgroundDownload(fetchFn);
    res.json(status);
  });

  app.post('/api/updates/install', (_req: Request, res: Response) => {
    try {
      const status = updateService.installDownloadedUpdate();
      res.json({
        ...status,
        message: `Обновление v${status.targetVersion || ''} установлено! Перезагрузите страницу (или перезапустите start.bat).`,
      });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  // 10. Serve built frontend static bundle in production
  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir, { maxAge: '1h', etag: true }));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  // Global Russian error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: translateUnexpectedErrorRu(err),
    });
  });

  return app;
}
