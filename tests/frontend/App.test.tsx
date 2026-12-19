import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';

describe('VideoTurtle Frontend (100% Russian UI & Research Workflow)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);

      if (url === '/api/health') {
        return new Response(
          JSON.stringify({
            status: 'ok',
            version: '1.0.0',
            latestVersion: '1.2.0',
            updateAvailable: true,
            releaseUrl: 'https://github.com/Iniretur/VideoTurtle/releases/tag/v1.2.0',
            releaseNotes: '- Добавлена анимированная черепашка\n- Улучшен поиск',
            googleConnected: true,
            configuredKeys: {
              youtube: true,
              ai: true,
              googleOAuth: true,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/settings' && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            settings: {
              youtubeApiKey: 'yt-key',
              aiProvider: 'gemini',
              geminiApiKey: 'gem-key',
              geminiModel: 'gemini-2.5-flash',
              ollamaUrl: 'http://localhost:11434',
              ollamaModel: 'qwen2.5:7b',
              googleClientId: '123.apps.googleusercontent.com',
              googleClientSecret: 'secret',
              aiPromptTemplate: 'Тестовый промпт',
              defaultGoogleDocId: 'doc-default-1',
              port: 3000,
            },
            defaults: {
              geminiModel: 'gemini-2.5-flash',
              aiPromptTemplate: 'Промпт по умолчанию',
            },
            googleConnected: true,
            oauthRedirectUri: 'http://localhost:3000/api/auth/google/callback',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/history' && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url === '/api/history' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body || '{}'));
        return new Response(
          JSON.stringify({
            ok: true,
            item: { id: 'draft-1', updatedAt: new Date().toISOString(), ...body },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/settings' && init?.method === 'POST') {
        const body = JSON.parse(String(init.body || '{}'));
        return new Response(
          JSON.stringify({
            ok: true,
            message: 'Настройки успешно сохранены.',
            settings: body,
            googleConnected: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/analyze' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            parsed: {
              originalUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
              normalizedUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
              timestampedUrl: 'https://youtu.be/dQw4w9WgXcQ?t=84',
              platform: 'youtube',
              platformLabel: 'YouTube',
              videoId: 'dQw4w9WgXcQ',
              timestampSeconds: 84,
            },
            title: 'Обзор Ember Mug 2',
            description: 'Тест кружки',
            channelTitle: 'TechReviewer',
            channelHandle: '@techreviewer',
            subscribersFormatted: '320K подписчиков',
            credit: '@techreviewer / YouTube',
            frames: [
              {
                id: 'frame-1',
                url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
                label: 'Обложка (HD)',
              },
              {
                id: 'frame-2',
                url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hq1.jpg',
                label: 'Кадр 1 (начало)',
              },
            ],
            warnings: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/find-origin' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            provider: 'serpapi',
            sources: [
              {
                id: 'src-1',
                title: 'Ember Mug 2 — Official Trailer',
                url: 'https://www.youtube.com/watch?v=emberOfficial',
                domain: 'youtube.com',
                platform: 'YouTube',
                channelOrAuthor: 'Ember',
                handle: '@ember',
                credit: '@ember / YouTube',
                subscribersFormatted: '55K подписчиков',
                isOfficial: true,
                badgeRu: 'Официальный YouTube',
                score: 120,
              },
              {
                id: 'src-2',
                title: 'Ember Mug 2 — Instagram Reel',
                url: 'https://www.instagram.com/p/emberReel/',
                domain: 'instagram.com',
                platform: 'Instagram',
                channelOrAuthor: 'Ember Tech',
                handle: '@embertech',
                credit: '@embertech / Instagram',
                subscribersFormatted: '120K подписчиков',
                isOfficial: true,
                badgeRu: 'Instagram',
                score: 110,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/generate-description' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            description:
              'Ember Mug 2 — умная кружка с подогревом напитка до точного градуса. Отличается от термокружек встроенным аккумулятором и управлением со смартфона.',
            sentenceCount: 2,
            modelUsed: 'gemini-2.5-flash',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/export-doc' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            ok: true,
            documentId: 'doc-default-1',
            documentUrl: 'https://docs.google.com/document/d/doc-default-1/edit',
            documentTitle: 'Подборка гаджетов',
            itemTitleUsed: '1) Умная кружка Ember',
            nextSuggestedNumber: 2,
            message: 'Пункт «1) Умная кружка Ember» успешно добавлен в Google Документ!',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/upload-frame' && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            frame: {
              id: 'uploaded-1',
              url: '/api/uploads/test-photo.png',
              label: 'test-photo.png',
              isCustom: true,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response('{}', { status: 200 });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders 100% Russian header, version badge, update banner, and executes full research & export flow', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Verify Russian UI controls & version/update indicators
    expect(await screen.findByRole('button', { name: /Настройки/i })).toBeInTheDocument();
    expect(screen.getByText('Доступно обновление VideoTurtle!')).toBeInTheDocument();
    expect(screen.getByText('Добавлена анимированная черепашка')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Скачать, установить и перезагрузить/i })).toBeInTheDocument();
    expect(screen.getByText('v1.0.0')).toBeInTheDocument();
    expect(screen.getAllByText('v1.2.0').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /Настройки/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /По ссылке на видео/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Поиск по скриншотам/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Поиск по названию продукта/i })).toBeInTheDocument();

    // 1. Analyze Video URL with embedded timestamp
    const urlInput = screen.getByLabelText(/Ссылка на видео/i);
    await user.type(urlInput, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=84');
    expect(screen.getByLabelText(/Таймкод \(напр\. 12:45\)/i)).toHaveValue('1:24');
    await user.click(screen.getByRole('button', { name: /Анализировать/i }));

    // Removed buttons should not be present
    expect(screen.queryByRole('button', { name: /Открыть видеофайл/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Найти первоисточник по фото и названию/i })).not.toBeInTheDocument();

    // 2. Select Second Candidate Frame
    const secondFrameBtn = await screen.findByRole('button', {
      name: /Кадр 1 \(начало\)/i,
    });
    await user.click(secondFrameBtn);

    // Analyze must NOT auto-run origin search or AI description generation
    const calledUrlsAfterAnalyze = fetchMock.mock.calls.map(([u]) => String(u));
    expect(calledUrlsAfterAnalyze.some((u) => u.includes('/api/find-origin'))).toBe(false);
    expect(calledUrlsAfterAnalyze.some((u) => u.includes('/api/generate-description'))).toBe(false);
    expect(screen.getByLabelText(/Описание \(макс\. 2 предложения\)/i)).toHaveValue('');
    expect(screen.queryByRole('button', { name: /Использовать как источник/i })).not.toBeInTheDocument();

    // 3. Manually trigger Origin Search & apply multiple Official Sources
    await user.click(screen.getByRole('button', { name: /Найти первоисточник/i }));
    const useSourceBtns = await screen.findAllByRole('button', {
      name: /Использовать как источник/i,
    });
    expect(useSourceBtns).toHaveLength(2);
    await user.click(useSourceBtns[0]);
    await user.click(useSourceBtns[1]);

    expect(screen.getByRole('button', { name: /Выбран \(#1\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Выбран \(#2\)/i })).toBeInTheDocument();
    expect(screen.getByText(/Дополнительный источник #2/i)).toBeInTheDocument();
    expect(screen.getByText(/credit: @embertech \/ Instagram/i)).toBeInTheDocument();

    expect(screen.getByLabelText(/Автор \/ Источник/i)).toHaveValue('@ember / YouTube');
    expect(screen.getByLabelText(/Подписчики/i)).toHaveValue('55K подписчиков');
    expect(screen.getByLabelText(/Добавить суффикс «- ориг»/i)).toBeChecked();
    expect(screen.getByLabelText(/Ссылка на видео/i)).toHaveValue('https://www.youtube.com/watch?v=emberOfficial');

    // 4. Generate AI Description & Inline Edit Title
    await user.click(screen.getByRole('button', { name: /Перегенерировать/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Описание \(макс\. 2 предложения\)/i)).toHaveValue(
        'Ember Mug 2 — умная кружка с подогревом напитка до точного градуса. Отличается от термокружек встроенным аккумулятором и управлением со смартфона.'
      );
    });

    const titleField = screen.getByLabelText(/Номер и название пункта/i);
    await user.clear(titleField);
    await user.type(titleField, '1) Умная кружка Ember');

    // 5. Export to Document
    await user.click(screen.getByRole('button', { name: /Добавить в документ/i }));
    expect(
      await screen.findByText(/Открыть обновлённый документ/i)
    ).toBeInTheDocument();

    const exportCall = fetchMock.mock.calls.find(([u]) => String(u) === '/api/export-doc');
    expect(exportCall).toBeDefined();
    const exportBody = JSON.parse(String(exportCall?.[1]?.body || '{}'));
    expect(exportBody.sources).toHaveLength(2);
    expect(exportBody.sources[0].videoUrl).toBe('https://www.youtube.com/watch?v=emberOfficial');
    expect(exportBody.sources[1].videoUrl).toBe('https://www.instagram.com/p/emberReel/');

    // Auto-incremented next item prefix
    expect(titleField).toHaveValue('2) ');
  });

  it('opens Russian Settings modal, edits API keys, and auto-saves configuration', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /Настройки/i });
    await user.click(screen.getByRole('button', { name: /Настройки/i }));

    expect(
      await screen.findByRole('heading', { name: /Настройки \(только бесплатные сервисы\)/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /YouTube и ИИ/i }));

    const ytKeyInput = await screen.findByLabelText(/YouTube Data API Key/i);
    await user.clear(ytKeyInput);
    await user.type(ytKeyInput, 'NEW-YT-API-KEY-999');

    expect(
      await screen.findByText('Настройки успешно сохранены.')
    ).toBeInTheDocument();

    const postCall = fetchMock.mock.calls.find(
      ([u, init]) => u === '/api/settings' && init?.method === 'POST'
    );
    expect(postCall).toBeDefined();
    expect(JSON.parse(String(postCall![1].body)).youtubeApiKey).toBe(
      'NEW-YT-API-KEY-999'
    );
  });

  it('shows short Russian Patch Notes modal automatically when app version updated', async () => {
    window.localStorage.setItem('videoturtle_seen_version', '0.9.9');
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: /Что нового в VideoTurtle v1\.0\.0/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Понятно/i }));
    expect(window.localStorage.getItem('videoturtle_seen_version')).toBe('1.0.0');
  });

  it('switches dark theme, frog mascot, and Ukrainian language in SettingsDrawer', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /Настройки/i });
    await user.click(screen.getByRole('button', { name: /Настройки/i }));

    const themeSelect = (await screen.findByLabelText(/Тема оформления/i)) as HTMLSelectElement;
    const mascotSelect = screen.getByLabelText(/Персонаж \(маскот\)/i) as HTMLSelectElement;
    const langSelect = screen.getByLabelText(/Язык интерфейса/i) as HTMLSelectElement;

    expect(themeSelect).toHaveAttribute('id', 'select-app-theme');
    expect(mascotSelect).toHaveAttribute('id', 'select-app-mascot');
    expect(langSelect).toHaveAttribute('id', 'select-app-language');

    await user.selectOptions(themeSelect, 'dark');
    await user.selectOptions(mascotSelect, 'frog');
    await user.selectOptions(langSelect, 'uk');

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(await screen.findByRole('button', { name: /Налаштування/i })).toBeInTheDocument();
  });

  it('does not auto-run origin search or AI description in Screenshots or Product Name modes until manual button click', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /Настройки/i });

    // Mode 3: Product Name
    await user.click(screen.getByRole('tab', { name: /Поиск по названию продукта/i }));
    const nameInput = screen.getByLabelText(/Название продукта \/ гаджета/i);
    await user.type(nameInput, 'Ember Mug 2');
    await user.click(screen.getByRole('button', { name: /Применить название/i }));

    expect(screen.getByLabelText(/Номер и название пункта/i)).toHaveValue('1) Ember Mug 2');
    const callsAfterName = fetchMock.mock.calls.map(([u]) => String(u));
    expect(callsAfterName.some((u) => u.includes('/api/find-origin'))).toBe(false);
    expect(callsAfterName.some((u) => u.includes('/api/generate-description'))).toBe(false);

    // Mode 2: Screenshots (upload 1 photo + apply)
    await user.click(screen.getByRole('tab', { name: /Поиск по скриншотам/i }));
    const fileInput = document.getElementById('analyze-screenshots-file-input') as HTMLInputElement;
    const file = new File(['dummy'], 'test-photo.png', { type: 'image/png' });
    await user.upload(fileInput, file);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Применить фото/i })).not.toBeDisabled();
    });
    await user.click(screen.getByRole('button', { name: /Применить фото/i }));

    const callsAfterPhoto = fetchMock.mock.calls.map(([u]) => String(u));
    expect(callsAfterPhoto.some((u) => u.includes('/api/find-origin'))).toBe(false);
    expect(callsAfterPhoto.some((u) => u.includes('/api/generate-description'))).toBe(false);

    // Manual button in OriginResults triggers /api/find-origin
    await user.click(screen.getByRole('button', { name: /Найти первоисточник/i }));
    await waitFor(() => {
      const callsAfterManual = fetchMock.mock.calls.map(([u]) => String(u));
      expect(callsAfterManual.some((u) => u.includes('/api/find-origin'))).toBe(true);
    });
  });
});
