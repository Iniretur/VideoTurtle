import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Express, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import {
  AppSettings,
  ConfigManager,
  DEFAULT_AI_PROMPT,
  DEFAULT_GEMINI_MODEL,
  parseGoogleCredentialsJson,
} from './config.js';
import { analyzeVideo, FetchLike } from './services/videoAnalyzer.js';
import { findImageOrigin } from './services/originFinder.js';
import { generateProductDescription } from './services/geminiService.js';
import { GoogleAuthService } from './services/googleAuth.js';
import {
  createNewGoogleDoc,
  exportEntryToGoogleDoc,
  ExportToGoogleDocInput,
  uploadTemporaryPublicDriveImage,
} from './services/googleDocs.js';
import { checkGitHubLatestRelease, getLocalAppVersion } from './utils/version.js';

export interface CreateAppOptions {
  configManager?: ConfigManager;
  fetchFn?: FetchLike;
  disableRateLimit?: boolean;
  exportDocOverride?: typeof exportEntryToGoogleDoc;
  createDocOverride?: typeof createNewGoogleDoc;
}

// Minimal 1x1 transparent PNG in base64 for testing Google Cloud Vision API key connectivity
const TINY_1X1_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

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
  const exportDocFn = options.exportDocOverride || exportEntryToGoogleDoc;
  const createDocFn = options.createDocOverride || createNewGoogleDoc;

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '25mb' }));

  if (!options.disableRateLimit) {
    const apiLimiter = rateLimit({
      windowMs: 60 * 1000,
      limit: 60,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error:
          'Слишком много запросов за короткое время. Пожалуйста, подождите несколько секунд.',
      },
    });
    app.use('/api', apiLimiter);
  }

  // Serve locally uploaded manual screenshots
  app.use('/uploads', express.static(configManager.uploadsDir));

  // 1. Health & Version / GitHub Release Check
  app.get('/api/health', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const version = getLocalAppVersion();
      const settings = configManager.getSettings();
      const releaseInfo = await checkGitHubLatestRelease(
        version,
        fetchFn,
        Boolean(options.fetchFn)
      );

      res.json({
        status: 'ok',
        version,
        latestVersion: releaseInfo.latestVersion,
        updateAvailable: releaseInfo.updateAvailable,
        releaseUrl: releaseInfo.releaseUrl,
        googleConnected: googleAuth.isConnected(),
        configuredKeys: {
          youtube: Boolean(settings.youtubeApiKey),
          gemini: Boolean(settings.geminiApiKey),
          reverseImage:
            settings.reverseImageProvider === 'vision'
              ? Boolean(settings.googleVisionApiKey)
              : Boolean(settings.serpApiKey),
          googleOAuth: Boolean(settings.googleClientId && settings.googleClientSecret),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // 2. Settings (GET / POST / Import credentials.json / Test connection)
  app.get('/api/settings', (req: Request, res: Response) => {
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
          target?: 'youtube' | 'gemini' | 'serpapi' | 'vision' | 'oauth';
          draft?: Partial<AppSettings>;
        };
        const current = configManager.getSettings();
        const effective: AppSettings = { ...current, ...(draft || {}) };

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
            res.status(400).json({ ok: false, error: 'Введите Google Gemini API Key.' });
            return;
          }
          const model = effective.geminiModel || DEFAULT_GEMINI_MODEL;
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}?key=${encodeURIComponent(effective.geminiApiKey)}`;
          const r = await fetchFn(url);
          if (!r.ok) {
            res.status(400).json({
              ok: false,
              error: `Не удалось подключиться к модели «${model}» (код ${r.status}). Проверьте Gemini API Key и имя модели.`,
            });
            return;
          }
          res.json({
            ok: true,
            message: `Ключ Gemini API действителен, модель «${model}» доступна!`,
          });
          return;
        }

        if (target === 'serpapi') {
          if (!effective.serpApiKey) {
            res.status(400).json({ ok: false, error: 'Введите SerpApi API Key.' });
            return;
          }
          const url = `https://serpapi.com/account.json?api_key=${encodeURIComponent(
            effective.serpApiKey
          )}`;
          const r = await fetchFn(url);
          if (!r.ok) {
            res.status(400).json({
              ok: false,
              error: `SerpApi отклонил ключ (код ${r.status}). Проверьте правильность ключа.`,
            });
            return;
          }
          const acc = (await r.json()) as { plan_searches_left?: number; account_email?: string };
          const extra =
            typeof acc.plan_searches_left === 'number'
              ? ` Осталось запросов по тарифу: ${acc.plan_searches_left}.`
              : '';
          res.json({
            ok: true,
            message: `Подключение к SerpApi успешно!${extra}`,
          });
          return;
        }

        if (target === 'vision') {
          if (!effective.googleVisionApiKey) {
            res.status(400).json({
              ok: false,
              error: 'Введите Google Cloud Vision API Key.',
            });
            return;
          }
          const url = `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(
            effective.googleVisionApiKey
          )}`;
          const r = await fetchFn(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requests: [
                {
                  image: { content: TINY_1X1_PNG_BASE64 },
                  features: [{ type: 'WEB_DETECTION', maxResults: 1 }],
                },
              ],
            }),
          });
          if (!r.ok) {
            res.status(400).json({
              ok: false,
              error: `Google Cloud Vision API вернул ошибку (код ${r.status}). Проверьте ключ и включение Cloud Vision API.`,
            });
            return;
          }
          res.json({
            ok: true,
            message: 'Подключение к Google Cloud Vision API успешно проверено!',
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

  // 5. Reverse Image Search (Origin Finder)
  app.post('/api/find-origin', async (req: Request, res: Response) => {
    try {
      const { imageUrl, hintQuery } = (req.body || {}) as {
        imageUrl?: string;
        hintQuery?: string;
      };
      if (!imageUrl || !imageUrl.trim()) {
        res.status(400).json({
          error: 'Сначала выберите кадр из списка или загрузите свой скриншот.',
        });
        return;
      }

      const settings = configManager.getSettings();
      const baseUrl = getRequestBaseUrl(req, settings.port);

      const sources = await findImageOrigin({
        imageUrl: imageUrl.trim(),
        uploadsDir: configManager.uploadsDir,
        provider: settings.reverseImageProvider,
        serpApiKey: settings.serpApiKey,
        googleVisionApiKey: settings.googleVisionApiKey,
        youtubeApiKey: settings.youtubeApiKey,
        hintQuery,
        fetchFn,
        uploadTempPublicUrl: async (localFilePath: string) => {
          if (!googleAuth.isConnected()) {
            return null;
          }
          const client = googleAuth.getAuthorizedClient(baseUrl);
          const buf = fs.readFileSync(localFilePath);
          const mimeType = localFilePath.toLowerCase().endsWith('.png')
            ? 'image/png'
            : 'image/jpeg';
          const uploaded = await uploadTemporaryPublicDriveImage(client, buf, mimeType);
          return {
            publicUrl: uploaded.publicUrl,
            cleanup: uploaded.cleanup,
          };
        },
      });

      res.json({
        provider: settings.reverseImageProvider,
        sources,
      });
    } catch (err) {
      res.status(400).json({ error: translateUnexpectedErrorRu(err) });
    }
  });

  // 6. AI Description Generation (Gemini)
  app.post('/api/generate-description', async (req: Request, res: Response) => {
    try {
      const {
        videoTitle,
        videoDescription,
        topicHint,
        originTitle,
        creatorCredit,
        selectedFrameUrl,
      } = (req.body || {}) as {
        videoTitle?: string;
        videoDescription?: string;
        topicHint?: string;
        originTitle?: string;
        creatorCredit?: string;
        selectedFrameUrl?: string;
      };

      const settings = configManager.getSettings();
      const result = await generateProductDescription({
        geminiApiKey: settings.geminiApiKey,
        geminiModel: settings.geminiModel,
        promptTemplate: settings.aiPromptTemplate,
        videoTitle,
        videoDescription,
        topicHint,
        originTitle,
        creatorCredit,
        selectedFrameUrl,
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
        selectedFrameUrl,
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
        selectedFrameUrl: selectedFrameUrl?.trim() || undefined,
        uploadsDir: configManager.uploadsDir,
        fetchFn,
      });

      // Remember last used Google Doc ID automatically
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

  // 8. Serve built frontend static bundle in production
  const clientDistDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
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
