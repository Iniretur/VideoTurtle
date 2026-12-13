import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FileJson,
  HelpCircle,
  Loader2,
  PlugZap,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import { apiClient } from '../api/client';
import type {
  AiProvider,
  AppLanguage,
  AppMascot,
  AppSettings,
  AppTheme,
} from '../types';
import type { UiStrings } from '../i18n/translations';
import { CURSOR_PRESETS } from '../utils/cursors';

interface SettingsDrawerProps {
  isOpen: boolean;
  initialSettings: AppSettings | null;
  defaultPrompt: string;
  oauthRedirectUri: string;
  t: UiStrings;
  onClose: () => void;
  onSaved: (updated: AppSettings) => void;
  onPreviewAppearance?: (patch: {
    theme?: AppTheme;
    mascot?: AppMascot;
    language?: AppLanguage;
    cursorDefault?: string;
    cursorPointer?: string;
  }) => void;
}

type TestTarget = 'youtube' | 'gemini' | 'ollama' | 'oauth';

interface TestStatus {
  loading?: boolean;
  ok?: boolean;
  message?: string;
}

const InlineGuide: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 rounded-md border border-canvas-border bg-white/80">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] font-semibold text-brand-700 hover:text-brand-800"
      >
        <span className="inline-flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5" />
          <span>{title}</span>
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="border-t border-canvas-border px-3 py-2.5 text-[11px] leading-relaxed text-ink-secondary space-y-1">
          {children}
        </div>
      )}
    </div>
  );
};

interface SecretInputProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  isConfigured?: boolean;
  onChange: (val: string) => void;
  onTest?: () => void;
  testStatus?: TestStatus;
  helperText?: string;
}

const SecretKeyField: React.FC<SecretInputProps> = ({
  id,
  label,
  value,
  placeholder,
  isConfigured,
  onChange,
  onTest,
  testStatus,
  helperText,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="rounded-lg border border-canvas-border bg-canvas/40 p-3.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor={id} className="text-xs font-semibold text-ink">
            {label}
          </label>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
              isConfigured
                ? 'bg-brand-50 text-brand-700 border border-brand-200'
                : 'bg-canvas-subtle text-ink-muted'
            }`}
          >
            {isConfigured ? 'Настроено' : 'Не настроено'}
          </span>
        </div>
        {onTest && (
          <button
            id={`test-${id}`}
            type="button"
            onClick={onTest}
            disabled={Boolean(testStatus?.loading)}
            className="inline-flex items-center gap-1 rounded-md border border-canvas-border bg-white px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-brand-600 hover:text-brand-700 disabled:opacity-50"
          >
            {testStatus?.loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <PlugZap className="h-3 w-3 text-brand-600" />
            )}
            <span>Проверить подключение</span>
          </button>
        )}
      </div>

      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="vt-input pr-10 font-mono text-xs"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
          aria-label={visible ? 'Скрыть ключ' : 'Показать ключ'}
          title={visible ? 'Скрыть ключ' : 'Показать ключ'}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>

      {helperText && <p className="mt-1 text-[11px] text-ink-muted">{helperText}</p>}

      {testStatus?.message && (
        <div
          className={`mt-2 flex items-start gap-1.5 rounded-md px-2.5 py-1.5 text-xs ${
            testStatus.ok
              ? 'bg-brand-50 text-brand-800 border border-brand-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {testStatus.ok ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
          )}
          <span>{testStatus.message}</span>
        </div>
      )}
    </div>
  );
};

const EMPTY_SETTINGS: AppSettings = {
  youtubeApiKey: '',
  aiProvider: 'gemini',
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:7b',
  googleClientId: '',
  googleClientSecret: '',
  aiPromptTemplate: '',
  defaultGoogleDocId: '',
  port: 3000,
  theme: 'light',
  mascot: 'turtle',
  language: 'ru',
  cursorDefault: 'system',
  cursorPointer: 'system',
};

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  initialSettings,
  defaultPrompt,
  oauthRedirectUri,
  t,
  onClose,
  onSaved,
  onPreviewAppearance,
}) => {
  const [form, setForm] = useState<AppSettings>(initialSettings || EMPTY_SETTINGS);
  const [testStatuses, setTestStatuses] = useState<Partial<Record<TestTarget, TestStatus>>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);
  const credentialsFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialSettings) {
      setForm(initialSettings);
    }
  }, [initialSettings, isOpen]);

  if (!isOpen) return null;

  const updateField = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setBanner(null);
  };

  const handleTest = async (target: TestTarget) => {
    setTestStatuses((prev) => ({
      ...prev,
      [target]: { loading: true },
    }));
    try {
      const res = await apiClient.testConnection(target, form);
      setTestStatuses((prev) => ({
        ...prev,
        [target]: { loading: false, ok: true, message: res.message },
      }));
    } catch (err) {
      setTestStatuses((prev) => ({
        ...prev,
        [target]: {
          loading: false,
          ok: false,
          message: err instanceof Error ? err.message : 'Ошибка проверки подключения',
        },
      }));
    }
  };

  const handleCredentialsUpload = async (file: File | undefined) => {
    if (!file) return;
    setBanner(null);
    try {
      const rawText = await file.text();
      const res = await apiClient.importCredentialsJson(rawText);
      setForm(res.settings);
      onSaved(res.settings);
      setBanner({ ok: true, text: res.message });
    } catch (err) {
      setBanner({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : 'Не удалось прочитать файл credentials.json.',
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setBanner(null);
    try {
      const res = await apiClient.saveSettings(form);
      setForm(res.settings);
      onSaved(res.settings);
      setBanner({ ok: true, text: res.message });
    } catch (err) {
      setBanner({
        ok: false,
        text: err instanceof Error ? err.message : 'Ошибка сохранения настроек.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(oauthRedirectUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-drawer-title"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-elevated">
        <div className="flex items-center justify-between border-b border-canvas-border px-5 py-4">
          <div>
            <h2 id="settings-drawer-title" className="text-base font-bold text-ink">
              Настройки (только бесплатные сервисы)
            </h2>
            <p className="text-xs text-ink-muted">
              Все ключи необязательны для старта и сохраняются локально в data/config.json
            </p>
          </div>
          <button
            id="btn-close-settings"
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
            aria-label="Закрыть настройки"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
            {banner && (
              <div
                id="settings-save-banner"
                className={`flex items-start gap-2 rounded-lg border p-3 text-xs font-medium ${
                  banner.ok
                    ? 'border-brand-200 bg-brand-50 text-brand-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {banner.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                )}
                <span>{banner.text}</span>
              </div>
            )}

            {/* 0. Appearance, Mascot & Language */}
            <div className="space-y-3 rounded-xl border border-canvas-border bg-canvas/45 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                {t.appearanceSection}
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="select-app-theme" className="vt-label">
                    {t.themeLabel}
                  </label>
                  <select
                    id="select-app-theme"
                    value={form.theme || 'light'}
                    onChange={(e) => {
                      const val = e.target.value as AppTheme;
                      updateField('theme', val);
                      onPreviewAppearance?.({ theme: val });
                    }}
                    className="vt-input text-xs font-medium"
                  >
                    <option value="light">{t.themeLight}</option>
                    <option value="dark">{t.themeDark}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="select-app-mascot" className="vt-label">
                    {t.mascotLabel}
                  </label>
                  <select
                    id="select-app-mascot"
                    value={form.mascot || 'turtle'}
                    onChange={(e) => {
                      const val = e.target.value as AppMascot;
                      updateField('mascot', val);
                      onPreviewAppearance?.({ mascot: val });
                    }}
                    className="vt-input text-xs font-medium"
                  >
                    <option value="turtle">{t.mascotTurtle}</option>
                    <option value="frog">{t.mascotFrog}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="select-app-language" className="vt-label">
                    {t.languageLabel}
                  </label>
                  <select
                    id="select-app-language"
                    value={form.language || 'ru'}
                    onChange={(e) => {
                      const val = e.target.value as AppLanguage;
                      updateField('language', val);
                      onPreviewAppearance?.({ language: val });
                    }}
                    className="vt-input text-xs font-medium"
                  >
                    <option value="ru">Русский</option>
                    <option value="uk">Українська</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                <div>
                  <label htmlFor="select-cursor-default" className="vt-label">
                    {t.cursorDefaultLabel}
                  </label>
                  <select
                    id="select-cursor-default"
                    value={form.cursorDefault || 'system'}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateField('cursorDefault', val);
                      onPreviewAppearance?.({ cursorDefault: val });
                    }}
                    className="vt-input text-xs font-medium"
                  >
                    {CURSOR_PRESETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {form.language === 'uk' ? c.labelUk : c.labelRu}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="select-cursor-pointer" className="vt-label">
                    {t.cursorPointerLabel}
                  </label>
                  <select
                    id="select-cursor-pointer"
                    value={form.cursorPointer || 'system'}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateField('cursorPointer', val);
                      onPreviewAppearance?.({ cursorPointer: val });
                    }}
                    className="vt-input text-xs font-medium"
                  >
                    {CURSOR_PRESETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {form.language === 'uk' ? c.labelUk : c.labelRu}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 1. YouTube Data API v3 */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                1. YouTube Data API v3 (бесплатно, по желанию)
              </h3>

              <SecretKeyField
                id="input-youtube-key"
                label="YouTube Data API Key (v3)"
                value={form.youtubeApiKey}
                placeholder="AIzaSy... (если пусто — работает бесплатный oEmbed)"
                isConfigured={Boolean(form.youtubeApiKey)}
                onChange={(val) => updateField('youtubeApiKey', val)}
                onTest={() => handleTest('youtube')}
                testStatus={testStatuses.youtube}
                helperText="Без ключа видео всё равно открывается, но без числа подписчиков и расширенного поиска."
              />

              <InlineGuide title="Как получить бесплатный YouTube Data API Key за 1 минуту">
                <p>1. Откройте <strong>console.cloud.google.com</strong> и создайте любой проект (привязка карты не нужна).</p>
                <p>2. В <strong>APIs &amp; Services → Library</strong> найдите <strong>YouTube Data API v3</strong> и нажмите <em>Enable</em>.</p>
                <p>3. Перейдите в <strong>Credentials → + Create Credentials → API key</strong>, скопируйте ключ и вставьте выше.</p>
              </InlineGuide>
            </div>

            {/* 2. Free AI Description Provider */}
            <div className="space-y-3 border-t border-canvas-border pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                2. Генерация описаний ИИ (полностью бесплатно)
              </h3>

              <div>
                <label htmlFor="select-ai-provider" className="vt-label">
                  Режим генерации текста
                </label>
                <select
                  id="select-ai-provider"
                  value={form.aiProvider}
                  onChange={(e) => updateField('aiProvider', e.target.value as AiProvider)}
                  className="vt-input text-xs font-medium"
                >
                  <option value="gemini">Google Gemini (бесплатный тариф AI Studio — рекомендуется)</option>
                  <option value="ollama">Локальная Ollama (100% офлайн на вашем ПК, бесплатно)</option>
                  <option value="builtin">Встроенный шаблон (без ключей и интернета)</option>
                </select>
              </div>

              {form.aiProvider === 'gemini' && (
                <>
                  <SecretKeyField
                    id="input-gemini-key"
                    label="Google Gemini API Key"
                    value={form.geminiApiKey}
                    placeholder="AIzaSy... (если пусто — сработает встроенный шаблон)"
                    isConfigured={Boolean(form.geminiApiKey)}
                    onChange={(val) => updateField('geminiApiKey', val)}
                    onTest={() => handleTest('gemini')}
                    testStatus={testStatuses.gemini}
                    helperText="Бесплатно в Google AI Studio (aistudio.google.com), карта не требуется."
                  />

                  <InlineGuide title="Как бесплатно получить Gemini API Key (без карты)">
                    <p>1. Откройте <strong>aistudio.google.com/apikey</strong> и войдите в обычный Gmail.</p>
                    <p>2. Нажмите <strong>Create API key</strong>, выберите проект и скопируйте ключ в поле выше.</p>
                  </InlineGuide>
                </>
              )}

              {form.aiProvider === 'ollama' && (
                <div className="rounded-lg border border-canvas-border bg-canvas/40 p-3.5 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="input-ollama-url" className="vt-label">
                        Адрес Ollama
                      </label>
                      <input
                        id="input-ollama-url"
                        type="text"
                        value={form.ollamaUrl}
                        onChange={(e) => updateField('ollamaUrl', e.target.value)}
                        placeholder="http://host.docker.internal:11434"
                        className="vt-input font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="input-ollama-model" className="vt-label">
                        Модель Ollama
                      </label>
                      <input
                        id="input-ollama-model"
                        type="text"
                        value={form.ollamaModel}
                        onChange={(e) => updateField('ollamaModel', e.target.value)}
                        placeholder="qwen2.5:7b"
                        className="vt-input font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTest('ollama')}
                      className="vt-btn-secondary py-1.5 text-xs"
                    >
                      <PlugZap className="h-3.5 w-3.5 text-brand-600" />
                      <span>Проверить подключение к Ollama</span>
                    </button>
                    <a
                      href="http://localhost:3001"
                      target="_blank"
                      rel="noreferrer"
                      className="vt-btn-secondary py-1.5 text-xs text-brand-700"
                    >
                      Открыть базовый UI Ollama (порт 3001)
                    </a>
                  </div>
                  <p className="text-[11px] text-ink-muted">
                    При запуске через Docker Compose используйте адрес <code>http://ollama:11434</code> (или <code>http://host.docker.internal:11434</code> для Ollama на хосте).
                  </p>
                  {testStatuses.ollama?.message && (
                    <p className="text-xs text-ink-secondary">{testStatuses.ollama.message}</p>
                  )}
                </div>
              )}
            </div>

            {/* 3. Google OAuth 2.0 */}
            <div className="space-y-3 border-t border-canvas-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    3. Google Docs OAuth 2.0 (по желанию)
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Нужен только для прямой отправки в Google Docs (можно копировать текст и без него)
                  </p>
                </div>

                <div>
                  <input
                    ref={credentialsFileRef}
                    id="credentials-json-file-input"
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => {
                      handleCredentialsUpload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    id="btn-upload-credentials-json"
                    type="button"
                    onClick={() => credentialsFileRef.current?.click()}
                    className="vt-btn-secondary py-1.5 px-3 text-xs"
                  >
                    <FileJson className="h-3.5 w-3.5 text-brand-600" />
                    <span>Загрузить credentials.json</span>
                  </button>
                </div>
              </div>

              {oauthRedirectUri && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-canvas-border bg-canvas-subtle/60 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-ink-secondary">Redirect URI: </span>
                    <code className="font-mono text-[11px] font-semibold text-ink break-all">
                      {oauthRedirectUri}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyRedirectUri}
                    className="inline-flex items-center gap-1 rounded bg-white border border-canvas-border px-2 py-1 text-[11px] font-medium text-ink hover:bg-canvas"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedUri ? 'Скопировано' : 'Копировать'}</span>
                  </button>
                </div>
              )}

              <div className="rounded-lg border border-canvas-border bg-canvas/40 p-3.5 space-y-3">
                <div>
                  <label htmlFor="input-google-client-id" className="text-xs font-semibold text-ink block mb-1">
                    Google OAuth Client ID
                  </label>
                  <input
                    id="input-google-client-id"
                    type="text"
                    value={form.googleClientId}
                    onChange={(e) => updateField('googleClientId', e.target.value)}
                    placeholder="1234567890-abc...apps.googleusercontent.com"
                    className="vt-input font-mono text-xs"
                  />
                </div>

                <SecretKeyField
                  id="input-google-client-secret"
                  label="Google OAuth Client Secret"
                  value={form.googleClientSecret}
                  placeholder="GOCSPX-..."
                  isConfigured={Boolean(form.googleClientId && form.googleClientSecret)}
                  onChange={(val) => updateField('googleClientSecret', val)}
                  onTest={() => handleTest('oauth')}
                  testStatus={testStatuses.oauth}
                />
              </div>

              <InlineGuide title="Пошаговая инструкция: Google OAuth и ошибка 403 (прямо здесь)">
                <p>1. В <strong>console.cloud.google.com → APIs &amp; Services → Library</strong> включите <strong>Google Docs API</strong> и <strong>Google Drive API</strong>.</p>
                <p>2. В <strong>OAuth consent screen → External</strong> заполните имя приложения и <strong>ОБЯЗАТЕЛЬНО добавьте свой Gmail в «Test users»</strong> (без этого будет ошибка 403 Access blocked).</p>
                <p>3. В <strong>Credentials → + Create Credentials → OAuth client ID → Web application</strong> добавьте Redirect URI (скопируйте его выше) и нажмите <strong>Download JSON</strong>.</p>
                <p>4. Нажмите кнопку <strong>«Загрузить credentials.json»</strong> выше, сохраните настройки и нажмите <strong>«Подключить Google»</strong> в шапке.</p>
              </InlineGuide>
            </div>

            {/* 4. AI Prompt & App Preferences */}
            <div className="space-y-3.5 border-t border-canvas-border pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                4. Параметры ИИ и порт сервера
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="input-gemini-model" className="vt-label">
                    Модель Gemini
                  </label>
                  <input
                    id="input-gemini-model"
                    list="gemini-models-datalist"
                    type="text"
                    value={form.geminiModel}
                    onChange={(e) => updateField('geminiModel', e.target.value)}
                    placeholder="gemini-3.5-flash-lite"
                    className="vt-input font-mono text-xs"
                  />
                  <datalist id="gemini-models-datalist">
                    <option value="gemini-3.5-flash-lite" />
                    <option value="gemini-3.5-flash" />
                    <option value="gemini-3.5-pro" />
                    <option value="gemini-2.5-flash" />
                  </datalist>
                </div>

                <div>
                  <label htmlFor="input-server-port" className="vt-label">
                    Порт локального сервера
                  </label>
                  <input
                    id="input-server-port"
                    type="number"
                    min={1024}
                    max={65535}
                    value={form.port}
                    onChange={(e) => updateField('port', Number(e.target.value) || 3000)}
                    className="vt-input font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="input-default-doc-id" className="vt-label">
                  ID или ссылка Google Документа по умолчанию
                </label>
                <input
                  id="input-default-doc-id"
                  type="text"
                  value={form.defaultGoogleDocId}
                  onChange={(e) => updateField('defaultGoogleDocId', e.target.value)}
                  placeholder="Необязательно — обновляется автоматически при экспорте"
                  className="vt-input font-mono text-xs"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="input-ai-prompt" className="vt-label mb-0">
                    Системный промпт для ИИ-описаний
                  </label>
                  <button
                    id="btn-reset-prompt"
                    type="button"
                    onClick={() => updateField('aiPromptTemplate', defaultPrompt)}
                    className="vt-btn-ghost"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Сбросить по умолчанию</span>
                  </button>
                </div>
                <textarea
                  id="input-ai-prompt"
                  rows={5}
                  value={form.aiPromptTemplate}
                  onChange={(e) => updateField('aiPromptTemplate', e.target.value)}
                  className="vt-input text-xs leading-relaxed"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-canvas-border bg-canvas/60 px-5 py-3.5">
            <button type="button" onClick={onClose} className="vt-btn-secondary">
              Закрыть
            </button>
            <button
              id="btn-save-settings"
              type="submit"
              disabled={isSaving}
              className="vt-btn-primary"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Сохранение...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Сохранить настройки</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
