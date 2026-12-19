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

    await screen.findByText('Подключить Google');
    await user.click(screen.getByRole('button', { name: /Настройки/i }));

    await user.click(await screen.findByRole('button', { name: /Курсоры/i }));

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

    await screen.findByText('Подключить Google');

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

    await user.click(screen.getByRole('button', { name: /Скачать обновление/i }));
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

    const stopTrackMock = vi.fn();
    vi.stubGlobal('navigator', {
      ...navigator,
      mediaDevices: {
        getDisplayMedia: vi.fn().mockResolvedValue({
          getVideoTracks: () => [{ stop: stopTrackMock }],
          getTracks: () => [{ stop: stopTrackMock }],
        }),
      },
    });

    const drawImageMock = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: drawImageMock,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,ZmFrZWNhbnZhcw=='
    );

    const origCreateElement = document.createElement.bind(document);
    const createElSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName.toLowerCase() === 'video') {
        Object.defineProperty(el, 'videoWidth', { value: 1280, configurable: true });
        Object.defineProperty(el, 'videoHeight', { value: 720, configurable: true });
        Object.defineProperty(el, 'play', { value: vi.fn().mockResolvedValue(undefined), configurable: true });
        setTimeout(() => {
          el.dispatchEvent(new Event('loadedmetadata'));
        }, 0);
      }
      return el;
    });

    const onCaptureCanvasFrame = vi.fn().mockResolvedValue(undefined);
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
        onCaptureCleanFrame={vi.fn()}
        onCaptureCanvasFrame={onCaptureCanvasFrame}
        onGenerateDescription={vi.fn()}
      />
    );

    const ytIframe = document.getElementById('vt-yt-iframe');
    if (ytIframe) fireEvent.load(ytIframe);

    await user.click(screen.getByRole('button', { name: /Скриншот на Canvas \(YT API\)/i }));

    await waitFor(() => {
      expect(pauseVideoMock).toHaveBeenCalled();
      expect(drawImageMock).toHaveBeenCalled();
      expect(onCaptureCanvasFrame).toHaveBeenCalledWith(
        'data:image/jpeg;base64,ZmFrZWNhbnZhcw==',
        42.5
      );
      expect(stopTrackMock).toHaveBeenCalled();
    });
    createElSpy.mockRestore();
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

  it('captures clean frame directly from native HTML5 <video> onto Canvas without getDisplayMedia', async () => {
    const user = userEvent.setup();
    const drawImageMock = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: drawImageMock,
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/jpeg;base64,aHRtbDV2aWRlbw=='
    );

    const onCaptureCanvasFrame = vi.fn().mockResolvedValue(undefined);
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
        onCaptureCanvasFrame={onCaptureCanvasFrame}
        onGenerateDescription={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /HTML5-плеер/i }));
    const videoEl = container.querySelector('#vt-html5-video') as HTMLVideoElement;
    expect(videoEl).toBeTruthy();
    vi.spyOn(videoEl, 'readyState', 'get').mockReturnValue(4);
    vi.spyOn(videoEl, 'videoWidth', 'get').mockReturnValue(1280);
    vi.spyOn(videoEl, 'videoHeight', 'get').mockReturnValue(720);
    vi.spyOn(videoEl, 'currentTime', 'get').mockReturnValue(19.4);
    const pauseSpy = vi.spyOn(videoEl, 'pause').mockImplementation(() => {});

    await user.click(screen.getByRole('button', { name: /Скриншот на Canvas/i }));

    await waitFor(() => {
      expect(pauseSpy).toHaveBeenCalled();
      expect(drawImageMock).toHaveBeenCalledWith(videoEl, 0, 0, 1280, 720);
      expect(onCaptureCanvasFrame).toHaveBeenCalledWith(
        'data:image/jpeg;base64,aHRtbDV2aWRlbw==',
        19.4
      );
    });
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

  it('renders "Ща напишу" button and opens the target YouTube link on click', async () => {
    const openMock = vi.fn();
    vi.stubGlobal('open', openMock);
    const user = userEvent.setup();
    render(<App />);

    const btn = await screen.findByRole('button', { name: /Ща напишу/i });
    await user.click(btn);
    expect(openMock).toHaveBeenCalledWith(
      'https://youtu.be/hAnjhL4F3hk?t=5',
      '_blank',
      'noopener,noreferrer'
    );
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
});
