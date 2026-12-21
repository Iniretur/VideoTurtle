import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { FrameSelector } from '../../src/components/FrameSelector';
import { OriginResults } from '../../src/components/OriginResults';
import { MascotLogo } from '../../src/components/MascotLogo';
import { SettingsDrawer } from '../../src/components/SettingsDrawer';
import { UpdateTurtleBanner } from '../../src/components/UpdateTurtleBanner';
import { PatchNotesModal } from '../../src/components/PatchNotesModal';
import { UI_STRINGS } from '../../src/i18n/translations';
import {
  CURSOR_PRESETS,
  applyCursorStyles,
  getCursorCssValue,
} from '../../src/utils/cursors';

describe('VideoTurtle Extended Frontend Features (Cursors, Mascot, Modes, Modals, Updates)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.className = '';
    document.documentElement.style.removeProperty('--vt-cursor-default');
    document.documentElement.style.removeProperty('--vt-cursor-pointer');
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);

      if (url === '/api/health') {
        return new Response(
          JSON.stringify({
            status: 'ok',
            version: '1.1.0',
            latestVersion: null,
            updateAvailable: false,
            releaseUrl: 'https://github.com/Iniretur/VideoTurtle/releases',
            googleConnected: false,
            configuredKeys: { youtube: false, ai: false, googleOAuth: false },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/settings' && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            settings: {
              youtubeApiKey: '',
              aiProvider: 'builtin',
              geminiApiKey: '',
              geminiModel: 'gemini-3.5-flash-lite',
              ollamaUrl: 'http://localhost:11434',
              ollamaModel: 'qwen2.5:3b',
              googleClientId: '',
              googleClientSecret: '',
              aiPromptTemplate: 'Промпт',
              defaultGoogleDocId: '',
              port: 3000,
              theme: 'light',
              mascot: 'turtle',
              language: 'ru',
              cursorDefault: 'system',
              cursorPointer: 'system',
            },
            defaults: {
              geminiModel: 'gemini-3.5-flash-lite',
              aiPromptTemplate: 'Промпт по умолчанию',
            },
            googleConnected: false,
            oauthRedirectUri: 'http://localhost:3000/api/auth/google/callback',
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
            googleConnected: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/history') {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ error: 'Not mocked' }), { status: 404 });
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('provides 14 custom cursors including GTA 5 browser cursors and applies CSS variables', () => {
    expect(CURSOR_PRESETS.length).toBeGreaterThanOrEqual(14);
    expect(CURSOR_PRESETS.some((c) => c.id === 'gta5-arrow')).toBe(true);
    expect(CURSOR_PRESETS.some((c) => c.id === 'gta5-hand')).toBe(true);

    expect(getCursorCssValue('system', 'default')).toBe('auto');
    expect(getCursorCssValue('system', 'pointer')).toBe('pointer');
    expect(getCursorCssValue('unknown-id', 'pointer')).toBe('pointer');

    const gtaArrowCss = getCursorCssValue('gta5-arrow', 'default');
    expect(gtaArrowCss).toContain('data:image/svg+xml');
    expect(gtaArrowCss).toContain('auto');

    const gtaHandCss = getCursorCssValue('gta5-hand', 'pointer');
    expect(gtaHandCss).toContain('data:image/svg+xml');
    expect(gtaHandCss).toContain('pointer');

    applyCursorStyles('gta5-arrow', 'gta5-hand');
    expect(document.documentElement.style.getPropertyValue('--vt-cursor-default')).toContain(
      'data:image/svg+xml'
    );
    expect(document.documentElement.style.getPropertyValue('--vt-cursor-pointer')).toContain(
      'data:image/svg+xml'
    );
  });

  it('renders distinct detailed Turtle and Frog SVG logos in MascotLogo', () => {
    const { container, rerender } = render(<MascotLogo mascot="turtle" />);
    const turtlePaths = container.querySelectorAll('path').length;
    expect(turtlePaths).toBeGreaterThanOrEqual(7);

    rerender(<MascotLogo mascot="frog" />);
    const frogEllipses = container.querySelectorAll('ellipse').length;
    expect(frogEllipses).toBeGreaterThanOrEqual(4);
  });

  it('changes custom cursors (including GTA 5) in Settings modal, previews live, and auto-saves them', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /Настройки/i });
    await user.click(screen.getByRole('button', { name: /Настройки/i }));

    await user.click(
      await screen.findByRole('button', { name: /Курсоры/i }, { timeout: 3000 })
    );

    const defaultSelect = (await screen.findByLabelText(/Курсор \(обычный\)/i)) as HTMLSelectElement;
    const pointerSelect = screen.getByLabelText(/Курсор \(при наведении\)/i) as HTMLSelectElement;

    await user.selectOptions(defaultSelect, 'gta5-arrow');
    await user.selectOptions(pointerSelect, 'gta5-hand');

    expect(document.documentElement.style.getPropertyValue('--vt-cursor-default')).toContain(
      'data:image/svg+xml'
    );
    expect(document.documentElement.style.getPropertyValue('--vt-cursor-pointer')).toContain(
      'data:image/svg+xml'
    );

    await waitFor(() => {
      const postCalls = fetchMock.mock.calls.filter(
        ([u, init]) => u === '/api/settings' && init?.method === 'POST'
      );
      expect(postCalls.length).toBeGreaterThan(0);
      const lastBody = JSON.parse(String(postCalls[postCalls.length - 1][1].body));
      expect(lastBody.cursorDefault).toBe('gta5-arrow');
      expect(lastBody.cursorPointer).toBe('gta5-hand');
    });
  });

  it('switches between all 3 search mode tabs and opens Help, History, and Stop modals', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findByRole('button', { name: /Настройки/i });

    // Switch to Screenshots mode and verify 1-4 photo upload slots
    await user.click(screen.getByRole('tab', { name: /Поиск по скриншотам/i }));
    expect(screen.getByLabelText(/Уточнение или название гаджета/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Загрузить фото/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Фото 1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Фото 4/i })).toBeInTheDocument();

    // Switch to Product Name mode
    await user.click(screen.getByRole('tab', { name: /Поиск по названию продукта/i }));
    expect(screen.getByLabelText(/Название продукта \/ гаджета/i)).toBeInTheDocument();

    // Open History dropdown
    await user.click(screen.getByRole('button', { name: /История поисков/i }));
    expect(await screen.findByText(/История поисков пока пуста/i)).toBeInTheDocument();

    // Open Help modal
    await user.click(screen.getAllByRole('button', { name: /^Инструкция$/i })[0]);
    expect(await screen.findByRole('heading', { name: /Справка и настройка VideoTurtle/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Закрыть справку/i }));

    // Click Stop button and verify stopped screen renders
    await user.click(screen.getByRole('button', { name: /Остановить/i }));
    expect(await screen.findByRole('heading', { name: /VideoTurtle остановлен/i })).toBeInTheDocument();
  });

  it('renders UpdateTurtleBanner with frog mascot and triggers download action', async () => {
    const user = userEvent.setup();
    const onDownload = vi.fn();
    const onInstall = vi.fn();
    const onDismiss = vi.fn();

    render(
      <UpdateTurtleBanner
        latestVersion="2.0.0"
        releaseUrl="https://github.com/Iniretur/VideoTurtle/releases/tag/v2.0.0"
        releaseNotes="- Новая фича"
        updateStatus={{
          state: 'idle',
          progressPercent: 0,
          targetVersion: null,
          assetName: null,
          downloadedPath: null,
          error: null,
        }}
        mascot="frog"
        t={UI_STRINGS.ru}
        onDownload={onDownload}
        onInstall={onInstall}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText('Доступно обновление VideoTurtle!')).toBeInTheDocument();
    expect(screen.getByText('Новая фича')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Скачать, установить и перезагрузить/i }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it('renders PatchNotesModal and closes when user clicks Понятно', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<PatchNotesModal isOpen={true} currentVersion="1.1.0" onClose={onClose} />);

    expect(
      screen.getByRole('heading', { name: /Что нового в VideoTurtle v1\.1\.0/i })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Понятно/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('restores cached theme, mascot, language, and cursors from localStorage on startup', async () => {
    window.localStorage.setItem(
      'videoturtle_appearance_cache',
      JSON.stringify({
        theme: 'dark',
        mascot: 'frog',
        language: 'uk',
        cursorDefault: 'gta5-arrow',
        cursorPointer: 'gta5-hand',
      })
    );

    render(<App />);

    expect(await screen.findByRole('button', { name: /Налаштування/i })).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--vt-cursor-default')).toContain(
      'data:image/svg+xml'
    );
    expect(document.documentElement.style.getPropertyValue('--vt-cursor-pointer')).toContain(
      'data:image/svg+xml'
    );
  });

  it('checks for updates out-of-turn via #btn-check-updates and opens banner without crawl animation', async () => {
    const user = userEvent.setup();

    fetchMock.mockImplementation(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/health') {
        return new Response(
          JSON.stringify({
            status: 'ok',
            version: '1.1.3',
            latestVersion: null,
            updateAvailable: false,
            releaseUrl: 'https://github.com/Iniretur/VideoTurtle/releases',
            googleConnected: false,
            configuredKeys: { youtube: false, ai: false, googleOAuth: false },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/health?refresh=1') {
        return new Response(
          JSON.stringify({
            status: 'ok',
            version: '1.1.3',
            latestVersion: '1.2.0',
            updateAvailable: true,
            releaseUrl: 'https://github.com/Iniretur/VideoTurtle/releases/tag/v1.2.0',
            releaseNotes: '- Мгновенная проверка обновлений',
            googleConnected: false,
            configuredKeys: { youtube: false, ai: false, googleOAuth: false },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/settings' && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            settings: {
              youtubeApiKey: '',
              aiProvider: 'builtin',
              geminiApiKey: '',
              geminiModel: 'gemini-3.5-flash-lite',
              ollamaUrl: 'http://localhost:11434',
              ollamaModel: 'qwen2.5:3b',
              googleClientId: '',
              googleClientSecret: '',
              aiPromptTemplate: 'Промпт',
              defaultGoogleDocId: '',
              port: 3000,
              theme: 'light',
              mascot: 'turtle',
              language: 'ru',
              cursorDefault: 'system',
              cursorPointer: 'system',
            },
            defaults: {
              geminiModel: 'gemini-3.5-flash-lite',
              aiPromptTemplate: 'Промпт по умолчанию',
            },
            googleConnected: false,
            oauthRedirectUri: 'http://localhost:3000/api/auth/google/callback',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/history') {
        return new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not mocked' }), { status: 404 });
    });

    render(<App />);

    const checkBtn = await screen.findByRole('button', { name: /Проверить обновления/i });
    await user.click(checkBtn);

    const banner = await screen.findByText('Доступно обновление VideoTurtle!');
    expect(banner).toBeInTheDocument();
    const bannerWrapper = document.getElementById('update-turtle-banner');
    expect(bannerWrapper).not.toBeNull();
    expect(bannerWrapper!.className).not.toContain('animate-turtle-crawl');
    expect(document.title).toContain('[v1.2.0]');
  });

  it('renders Google Docs preview with black text in dark mode and provides Copy button, UI scale slider, and Форматирование текста tab', async () => {
    window.localStorage.setItem(
      'videoturtle_appearance_cache',
      JSON.stringify({ theme: 'dark', uiScale: 115 })
    );
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('button', { name: /Копировать в буфер/i })).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.fontSize).toBe(`${(115 / 100) * 16}px`);

    const previewEl = document.querySelector('.vt-docs-preview') as HTMLElement | null;
    expect(previewEl).not.toBeNull();
    expect(previewEl!.style.backgroundColor).toBe('rgb(255, 255, 255)');
    expect(previewEl!.style.color).toBe('rgb(0, 0, 0)');
    expect(previewEl!.style.fontFamily).toContain('Helvetica Neue');
    const headingEl = previewEl!.querySelector('p') as HTMLElement;
    expect(headingEl.style.fontSize).toBe('16pt');
    expect(headingEl.style.fontWeight).toBe('400');

    await user.click(screen.getByRole('button', { name: /Настройки/i }));
    const scaleInput = (await screen.findByLabelText(/Масштаб интерфейса/i)) as HTMLInputElement;
    expect(scaleInput.value).toBe('115');

    await user.click(screen.getByRole('button', { name: /Форматирование текста/i }));
    const headingFontSelect = (await screen.findByLabelText(/Шрифт/i, {
      selector: '#fmt-font-heading',
    })) as HTMLSelectElement;
    expect(headingFontSelect.value).toBe('Helvetica Neue');
    await user.selectOptions(headingFontSelect, 'Georgia');
    expect(headingEl.style.fontFamily).toContain('Georgia');
  });

  it('supports seal mascot in Settings, MascotLogo, and plays animation + animal sound on logo click', async () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const fakeAudioCtx = vi.fn().mockImplementation(() => ({
      currentTime: 0,
      destination: {},
      createOscillator: () => ({
        type: 'sine',
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: startMock,
        stop: stopMock,
      }),
      createBiquadFilter: () => ({
        type: 'bandpass',
        frequency: { setValueAtTime: vi.fn() },
        Q: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      }),
      createGain: () => ({
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      }),
      close: vi.fn().mockResolvedValue(undefined),
    }));
    vi.stubGlobal('AudioContext', fakeAudioCtx);

    const { container } = render(<MascotLogo mascot="seal" />);
    expect(container.querySelectorAll('ellipse').length).toBeGreaterThanOrEqual(4);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /Настройки/i }));
    const mascotSelect = (await screen.findByLabelText(/Персонаж \(маскот\)/i)) as HTMLSelectElement;
    await user.selectOptions(mascotSelect, 'seal');
    await user.click(screen.getByRole('button', { name: /Закрыть настройки/i }));

    const logoBtn = screen.getByRole('button', { name: /Анимация и звук маскота/i });
    await user.click(logoBtn);

    expect(await screen.findByText('Ау-ау!')).toBeInTheDocument();
    expect(fakeAudioCtx).toHaveBeenCalled();
    expect(startMock).toHaveBeenCalled();
  });

  it('preserves pasted API keys in SettingsDrawer even when parent re-renders with new initialSettings object', async () => {
    const user = userEvent.setup();
    const baseSettings = {
      youtubeApiKey: '',
      braveApiKey: '',
      googleCseApiKey: '',
      googleCseCx: '',
      aiProvider: 'gemini' as const,
      geminiApiKey: '',
      geminiModel: 'gemini-3.5-flash-lite',
      ollamaUrl: 'http://localhost:11434',
      ollamaModel: 'qwen2.5:3b',
      googleClientId: '',
      googleClientSecret: '',
      aiPromptTemplate: '',
      defaultGoogleDocId: '',
      port: 3000,
    };

    const { rerender } = render(
      <SettingsDrawer
        isOpen={true}
        initialSettings={{ ...baseSettings }}
        defaultPrompt=""
        oauthRedirectUri="http://localhost:3000/api/auth/google/callback"
        t={UI_STRINGS.ru}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /YouTube и ИИ/i }));
    const braveInput = screen.getByLabelText(/Brave Search API Key/i) as HTMLInputElement;
    await user.type(braveInput, 'BSA-pasted-secret-123');
    expect(braveInput.value).toBe('BSA-pasted-secret-123');

    // Simulate App re-rendering with a new initialSettings object reference before autosave finishes
    rerender(
      <SettingsDrawer
        isOpen={true}
        initialSettings={{ ...baseSettings }}
        defaultPrompt=""
        oauthRedirectUri="http://localhost:3000/api/auth/google/callback"
        t={UI_STRINGS.ru}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    expect((screen.getByLabelText(/Brave Search API Key/i) as HTMLInputElement).value).toBe(
      'BSA-pasted-secret-123'
    );

    await waitFor(() => {
      const saveCall = fetchMock.mock.calls.find(
        ([u, init]) =>
          String(u).includes('/api/settings') &&
          !String(u).includes('test-connection') &&
          init?.method === 'POST'
      );
      expect(saveCall).toBeTruthy();
      expect(String(saveCall?.[1]?.body || '')).toContain('BSA-pasted-secret-123');
    });
  });

  it('pauses video via YouTube IFrame API and captures frame onto HTML Canvas', async () => {
    const user = userEvent.setup();
    const pauseVideoMock = vi.fn();
    const playVideoMock = vi.fn();
    const seekToMock = vi.fn();

    vi.stubGlobal('YT', {
      Player: vi.fn((_el: unknown, opts?: { events?: { onReady?: (e: { target: unknown }) => void } }) => {
        const instance = {
          getCurrentTime: () => 42.5,
          pauseVideo: pauseVideoMock,
          playVideo: playVideoMock,
          seekTo: seekToMock,
          getPlayerState: () => 1,
        };
        setTimeout(() => opts?.events?.onReady?.({ target: instance }), 0);
        return instance;
      }),
    });

    const onCaptureCleanFrame = vi.fn();
    render(
      <FrameSelector
        frames={[]}
        selectedFrameUrls={[]}
        youtubeVideoId="dQw4w9WgXcQ"
        urlTimestampSeconds={42}
        isUploading={false}
        isCapturing={false}
        isGeneratingDesc={false}
        onToggleSelectFrame={vi.fn()}
        onRemoveFrame={vi.fn()}
        onUploadFiles={vi.fn()}
        onCaptureCleanFrame={onCaptureCleanFrame}
        onGenerateDescription={vi.fn()}
      />
    );

    const ytIframe = document.getElementById('vt-yt-iframe');
    if (ytIframe) fireEvent.load(ytIframe);

    await waitFor(() => {
      expect(window.YT?.Player).toHaveBeenCalled();
    });

    await user.click(screen.getByRole('button', { name: /Сделать скриншот кадра/i }));

    expect(pauseVideoMock).toHaveBeenCalled();
    expect(onCaptureCleanFrame).toHaveBeenCalledWith(42.5);
  });

  it('copies rich HTML with exact Helvetica Neue span styling (no Arial fallback) for Google Docs', async () => {
    const { copyFormattedDocEntryToClipboard } = await import('../../src/utils/docClipboard');
    let capturedHtml = '';
    vi.stubGlobal('Blob', class {
      public parts: unknown[];
      constructor(parts: unknown[]) {
        this.parts = parts;
      }
      async text() {
        return this.parts.map(String).join('');
      }
    });
    vi.stubGlobal('ClipboardItem', class {
      constructor(items: Record<string, { text: () => Promise<string> }>) {
        void items['text/html'].text().then((t) => {
          capturedHtml = t;
        });
      }
    });
    const writeMock = vi.fn().mockResolvedValue(undefined);
    const origClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      value: { write: writeMock, writeText: vi.fn() },
      configurable: true,
    });

    try {
      const ok = await copyFormattedDocEntryToClipboard({
        title: '1) Tennibot',
        description: 'Робот для сбора мячей.',
        url: 'https://www.youtube.com/watch?v=dAX1yj6rc4Q',
        isOriginal: true,
        credit: '@tennibot / YouTube',
        subscribers: '897 подписчиков',
      });

      expect(ok).toBe(true);
      expect(writeMock).toHaveBeenCalled();
      await waitFor(() => {
        expect(capturedHtml).toContain("font-family:'Helvetica Neue'");
        expect(capturedHtml).not.toContain(',Arial');
        expect(capturedHtml).toContain('font-size:16pt');
        expect(capturedHtml).toContain('font-size:12pt');
      });
    } finally {
      if (origClipboard) {
        Object.defineProperty(navigator, 'clipboard', origClipboard);
      }
    }
  });

  it('pauses native HTML5 <video> and calls backend frame capture on "Сделать скриншот кадра"', async () => {
    const user = userEvent.setup();
    const onCaptureCleanFrame = vi.fn();
    const { container } = render(
      <FrameSelector
        frames={[]}
        selectedFrameUrls={[]}
        videoUrl="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        youtubeVideoId="dQw4w9WgXcQ"
        isUploading={false}
        isCapturing={false}
        isGeneratingDesc={false}
        onToggleSelectFrame={vi.fn()}
        onRemoveFrame={vi.fn()}
        onUploadFiles={vi.fn()}
        onCaptureCleanFrame={onCaptureCleanFrame}
        onGenerateDescription={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const videoEl = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    expect(videoEl).toBeTruthy();
    vi.spyOn(videoEl, 'currentTime', 'get').mockReturnValue(19.4);
    const pauseSpy = vi.spyOn(videoEl, 'pause').mockImplementation(() => {});

    await user.click(screen.getByRole('button', { name: /Сделать скриншот кадра/i }));

    expect(pauseSpy).toHaveBeenCalled();
    expect(onCaptureCleanFrame).toHaveBeenCalledWith(19.4);
  });

  it('supports phimosis mascot with clinic webpage theme, monitor sound, and syringe cursor', async () => {
    const startMock = vi.fn();
    const stopMock = vi.fn();
    const fakeAudioCtx = vi.fn(() => ({
      currentTime: 0,
      destination: {},
      createOscillator: () => ({
        type: 'sine',
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: startMock,
        stop: stopMock,
      }),
      createGain: () => ({
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      }),
      close: vi.fn().mockResolvedValue(undefined),
    }));
    vi.stubGlobal('AudioContext', fakeAudioCtx);

    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /Настройки/i }));
    const mascotSelect = (await screen.findByLabelText(/Персонаж \(маскот\)/i)) as HTMLSelectElement;
    await user.selectOptions(mascotSelect, 'phimosis');
    expect(document.documentElement.dataset.mascot).toBe('phimosis');

    await user.click(screen.getByRole('button', { name: /Курсоры/i }));
    const cursorDefaultSelect = (await screen.findByLabelText(/Курсор \(обычный\)/i)) as HTMLSelectElement;
    await user.selectOptions(cursorDefaultSelect, 'syringe');
    expect(document.documentElement.style.getPropertyValue('--vt-cursor-default')).toContain(
      'data:image/svg+xml'
    );

    await user.click(screen.getByRole('button', { name: /Закрыть настройки/i }));
    await user.click(screen.getByRole('button', { name: /Анимация и звук маскота/i }));

    expect(await screen.findByText('Пик-пик!')).toBeInTheDocument();
    expect(fakeAudioCtx).toHaveBeenCalled();
    expect(startMock).toHaveBeenCalled();
  });

  it('switches between HTML5 player and YouTube player and keeps YT API controls working', async () => {
    const user = userEvent.setup();
    const playVideoMock = vi.fn();
    const pauseVideoMock = vi.fn();
    const seekToMock = vi.fn();

    vi.stubGlobal('YT', {
      Player: vi.fn((_el: unknown, opts?: { events?: { onReady?: (e: { target: unknown }) => void } }) => {
        const instance = {
          getCurrentTime: () => 10,
          pauseVideo: pauseVideoMock,
          playVideo: playVideoMock,
          seekTo: seekToMock,
          getPlayerState: () => 2,
        };
        setTimeout(() => opts?.events?.onReady?.({ target: instance }), 0);
        return instance;
      }),
    });

    const { container } = render(
      <FrameSelector
        frames={[]}
        selectedFrameUrls={[]}
        videoUrl="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        youtubeVideoId="dQw4w9WgXcQ"
        isUploading={false}
        isCapturing={false}
        isGeneratingDesc={false}
        onToggleSelectFrame={vi.fn()}
        onRemoveFrame={vi.fn()}
        onUploadFiles={vi.fn()}
        onCaptureCleanFrame={vi.fn()}
        onGenerateDescription={vi.fn()}
      />
    );

    // YouTube IFrame player is open by default
    const ytIframe = container.querySelector('#vt-yt-iframe') as HTMLIFrameElement;
    expect(ytIframe).toBeTruthy();
    fireEvent.load(ytIframe);

    // YT.Player should mount on the iframe and controls should work
    await waitFor(() => {
      expect(window.YT?.Player).toHaveBeenCalled();
    });

    await user.click(screen.getByRole('button', { name: /\+5с/i }));
    expect(seekToMock).toHaveBeenCalledWith(15, true);

    await user.click(screen.getByRole('button', { name: /Плей \/ Пауза/i }));
    expect(playVideoMock).toHaveBeenCalled();

    // Switch to HTML5 player
    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const videoEl = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    expect(videoEl).toBeTruthy();
    expect(videoEl.getAttribute('src')).toContain('&r=1');
  });

  it('switches to Potuzhna (blue & gold) theme in SettingsDrawer and applies html.potuzhna class', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /Настройки/i }));
    const themeSelect = (await screen.findByLabelText(/Тема оформления/i)) as HTMLSelectElement;
    await user.selectOptions(themeSelect, 'potuzhna');

    expect(document.documentElement.classList.contains('potuzhna')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('does not render "Ща напишу" button or noisy connection status pill in Header', async () => {
    const { container } = render(<App />);

    await screen.findByRole('button', { name: /Настройки/i });
    expect(screen.queryByRole('button', { name: /Ща напишу/i })).not.toBeInTheDocument();
    expect(container.querySelector('#google-status-pill')).not.toBeInTheDocument();
    expect(container.querySelector('#btn-connect-google')).not.toBeInTheDocument();
    expect(screen.queryByText(/Статус модулей:/i)).not.toBeInTheDocument();
  });

  it('renders expanded visual search engines and opens all tabs at once via "Открыть все сразу"', async () => {
    const openMock = vi
      .fn()
      .mockReturnValueOnce({}) // 1st tab opens
      .mockReturnValue(null); // remaining tabs blocked by browser popup blocker
    vi.stubGlobal('open', openMock);
    const user = userEvent.setup();

    const links = [
      { label: 'Google Lens', url: 'https://lens.google.com/uploadbyurl?url=test' },
      { label: 'Яндекс Картинки', url: 'https://yandex.ru/images/search?rpt=imageview&url=test' },
      { label: 'TinEye', url: 'https://tineye.com/search?url=test' },
      { label: 'SauceNAO', url: 'https://saucenao.com/search.php?url=test' },
    ];

    render(
      <OriginResults
        sources={[]}
        freeVisualLinks={links}
        isSearching={false}
        hasSearched={true}
        onUseSource={vi.fn()}
      />
    );

    const openAllBtn = screen.getByRole('button', { name: /Открыть все сразу \(4\)/i });
    await user.click(openAllBtn);

    expect(openMock).toHaveBeenCalledTimes(4);
    for (const lnk of links) {
      expect(openMock).toHaveBeenCalledWith(lnk.url, '_blank');
    }
    expect(screen.getByText(/Браузер заблокировал 3 из 4 вкладок/i)).toBeInTheDocument();
  });

  it('allows customizing enabled visual search engines and hides unchecked ones', async () => {
    const user = userEvent.setup();
    const links = [
      { label: 'Google Lens', url: 'https://lens.google.com/uploadbyurl?url=test' },
      { label: 'Яндекс Картинки', url: 'https://yandex.ru/images/search?rpt=imageview&url=test' },
      { label: 'Lenso.ai', url: 'https://lenso.ai/' },
    ];

    render(
      <OriginResults
        sources={[]}
        freeVisualLinks={links}
        isSearching={false}
        hasSearched={true}
        onUseSource={vi.fn()}
      />
    );

    // By default, upload-only Lenso.ai is hidden, direct-URL Google Lens & Яндекс Картинки are visible
    expect(screen.getByRole('button', { name: /Открыть все сразу \(2\)/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Lenso\.ai/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Настроить/i }));
    const customizer = document.getElementById('visual-engines-customizer')!;
    expect(customizer).toBeInTheDocument();

    const yandexCheckbox = customizer.querySelectorAll('input[type="checkbox"]')[1] as HTMLInputElement;
    await user.click(yandexCheckbox);

    expect(screen.getByRole('button', { name: /Открыть все сразу \(1\)/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Яндекс Картинки/i })).not.toBeInTheDocument();
  });

  it('resets workspace fields and player to initial state when clicking "Сбросить"', async () => {
    const user = userEvent.setup();
    render(<App />);

    const urlInput = await screen.findByLabelText(/Ссылка на видео/i);
    await user.type(urlInput, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    const titleField = screen.getByLabelText(/Номер и название пункта/i);
    await user.clear(titleField);
    await user.type(titleField, '1) Тестовый гаджет');

    await user.click(document.getElementById('btn-reset-workspace')!);

    expect(urlInput).toHaveValue('');
    expect(titleField).toHaveValue('1) ');
    expect(
      screen.getByText(/Страница, плеер и поля сброшены в исходное состояние/i)
    ).toBeInTheDocument();
  });

  it('shows "Скопировать логи" button on error toast and copies error + console/API logs', async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    const origClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock, write: vi.fn() },
      configurable: true,
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const u = String(input);
        if (u === '/api/health') {
          return new Response(
            JSON.stringify({
              status: 'ok',
              version: '1.3.11',
              latestVersion: null,
              updateAvailable: false,
              releaseUrl: '',
              googleConnected: false,
              configuredKeys: { youtube: false, ai: false, googleOAuth: false },
            }),
            { status: 200 }
          );
        }
        if (u === '/api/settings') {
          return new Response(
            JSON.stringify({ settings: {}, defaults: {}, googleConnected: false }),
            { status: 200 }
          );
        }
        if (u === '/api/analyze') {
          return new Response(JSON.stringify({ error: 'Тестовая ошибка анализа' }), {
            status: 400,
          });
        }
        return new Response('{}', { status: 200 });
      })
    );

    try {
      render(<App />);
      const urlInput = await screen.findByLabelText(/Ссылка на видео/i);
      await user.type(urlInput, 'https://www.youtube.com/watch?v=broken');
      await user.click(screen.getByRole('button', { name: /Анализировать/i }));

      const copyBtn = await screen.findByRole('button', { name: /Скопировать логи/i });
      await user.click(copyBtn);

      expect(writeTextMock).toHaveBeenCalledTimes(1);
      const copiedText = String(writeTextMock.mock.calls[0][0]);
      expect(copiedText).toContain('Тестовая ошибка анализа');
      expect(copiedText).toContain('/api/analyze -> HTTP 400');
    } finally {
      if (origClipboard) {
        Object.defineProperty(navigator, 'clipboard', origClipboard);
      }
    }
  });

  it('provides custom source buttons in all 3 search modes, removes Google from header/buttons, and randomizes update turtle across 8 positions', async () => {
    const user = userEvent.setup();
    const { TURTLE_POSITIONS } = await import('../../src/components/UpdateTurtleBanner');
    expect(TURTLE_POSITIONS).toHaveLength(8);
    expect(new Set(TURTLE_POSITIONS.map((p) => p.id)).size).toBe(8);

    const { container } = render(<App />);
    await screen.findByRole('button', { name: /Настройки/i });

    // Header should not contain "Google"
    const header = container.querySelector('header');
    expect(header?.textContent || '').not.toContain('Google');

    // Custom source button is now in Section 2 (OriginResults), not in AnalyzeBar
    expect(container.querySelector('#btn-custom-source-url')).not.toBeInTheDocument();
    expect(container.querySelector('#btn-custom-source-screenshots')).not.toBeInTheDocument();
    expect(container.querySelector('#btn-custom-source-name')).not.toBeInTheDocument();

    const customBtn = container.querySelector('#btn-custom-source') as HTMLButtonElement;
    expect(customBtn).toBeInTheDocument();
    await user.click(customBtn);
    await user.type(
      container.querySelector('#input-custom-source-url') as HTMLInputElement,
      'https://brand.example.com/product'
    );
    await user.type(
      container.querySelector('#input-custom-source-credit') as HTMLInputElement,
      'credit: @brand / brand.example.com'
    );
    await user.click(container.querySelector('#btn-apply-custom-source') as HTMLButtonElement);
    expect(await screen.findByText(/Свой источник добавлен: https:\/\/brand\.example\.com\/product/i)).toBeInTheDocument();
  });

  it('scales description textarea maxHeight proportionally to text length and supports Azerbaijan theme with Ilham Aliyev portraits', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const descField = (await screen.findByLabelText(/Описание \(макс\. 2 предложения\)/i)) as HTMLTextAreaElement;
    expect(descField.style.maxHeight).toBe('92px');

    await user.type(
      descField,
      'Первая строка описания.\nВторая строка.\nТретья строка.\nЧетвёртая строка.\nПятая строка.'
    );
    expect(parseInt(descField.style.maxHeight, 10)).toBeGreaterThan(92);

    await user.click(screen.getByRole('button', { name: /Настройки/i }));
    const themeSelect = (await screen.findByLabelText(/Тема оформления/i)) as HTMLSelectElement;
    await user.selectOptions(themeSelect, 'azerbaijan');

    expect(document.documentElement.classList.contains('azerbaijan')).toBe(true);
    const azBanner = container.querySelector('#azerbaijan-portrait-banner');
    expect(azBanner).toBeInTheDocument();
    expect(azBanner?.textContent).toContain('BAKU WINAMP EDITION');
    const portraits = azBanner?.querySelectorAll('img');
    expect(portraits?.length).toBe(4);
    portraits?.forEach((img) => {
      expect(img.getAttribute('src')).toBeTruthy();
    });
  });

  it('flushes pending theme auto-save when closing Settings immediately after selecting azerbaijan', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    await user.click(await screen.findByRole('button', { name: /Настройки/i }));
    const themeSelect = (await screen.findByLabelText(/Тема оформления/i)) as HTMLSelectElement;
    await user.selectOptions(themeSelect, 'azerbaijan');

    // Immediately close Settings before 450ms debounce expires
    await user.keyboard('{Escape}');

    await waitFor(() => {
      const postCalls = fetchMock.mock.calls.filter(
        ([u, init]) => u === '/api/settings' && init?.method === 'POST'
      );
      expect(postCalls.length).toBeGreaterThan(0);
      const lastBody = JSON.parse(String(postCalls[postCalls.length - 1][1].body));
      expect(lastBody.theme).toBe('azerbaijan');
    });

    expect(document.documentElement.classList.contains('azerbaijan')).toBe(true);
    expect(container.querySelector('#azerbaijan-portrait-banner')).toBeInTheDocument();
  });

  it('opens HotkeysModal on "/" key press, closes on Escape, and documents hotkeys in HelpModal', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    await screen.findByRole('button', { name: /Настройки/i });

    // Press "/" outside inputs to open HotkeysModal
    await user.keyboard('/');
    expect(
      await screen.findByRole('heading', { name: /Горячие клавиши VideoTurtle/i }, { timeout: 3000 })
    ).toBeInTheDocument();
    expect(container.querySelector('#hotkeys-modal')).toBeInTheDocument();

    // Press Escape to close HotkeysModal
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(container.querySelector('#hotkeys-modal')).not.toBeInTheDocument();
    });

    // Open HelpModal and switch to Горячие клавиши tab
    await user.click(screen.getByRole('button', { name: /Инструкция/i }));
    const hotkeysTab = await screen.findByRole(
      'button',
      { name: /Горячие клавиши/i },
      { timeout: 3000 }
    );
    await user.click(hotkeysTab);
    expect(screen.getByText(/Открыть меню горячих клавиш/i)).toBeInTheDocument();
  });
});
