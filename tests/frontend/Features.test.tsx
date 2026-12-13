import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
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
});
