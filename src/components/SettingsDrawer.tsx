import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileJson,
  Loader2,
  PlugZap,
  RotateCcw,
  Save,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiClient } from '../api/client';
import type { AppSettings, ReverseImageProvider } from '../types';

interface SettingsDrawerProps {
  isOpen: boolean;
  initialSettings: AppSettings | null;
  defaultPrompt: string;
  oauthRedirectUri: string;
  onClose: () => void;
  onSaved: (updated: AppSettings) => void;
}

type TestTarget = 'youtube' | 'gemini' | 'serpapi' | 'vision' | 'oauth';

interface TestStatus {
  loading?: boolean;
  ok?: boolean;
  message?: string;
}

interface SecretInputProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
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
  onChange,
  onTest,
  testStatus,
  helperText,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="rounded-lg border border-canvas-border bg-canvas/40 p-3.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-ink">
          {label}
        </label>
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
  geminiApiKey: '',
  reverseImageProvider: 'serpapi',
  serpApiKey: '',
  googleVisionApiKey: '',
  googleClientId: '',
  googleClientSecret: '',
  geminiModel: 'gemini-2.5-flash',
  aiPromptTemplate: '',
  defaultGoogleDocId: '',
  port: 3000,
};

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  initialSettings,
  defaultPrompt,
  oauthRedirectUri,
  onClose,
  onSaved,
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
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-canvas-border px-5 py-4">
          <div>
            <h2 id="settings-drawer-title" className="text-base font-bold text-ink">
              Настройки приложения
            </h2>
            <p className="text-xs text-ink-muted">
              Все ключи надёжно сохраняются локально на вашем компьютере в папке data/config.json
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

        {/* Scrollable Form Body */}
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

            {/* Section 1: API Keys */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                1. Ключи API и поиск первоисточников
              </h3>

              <SecretKeyField
                id="input-youtube-key"
                label="YouTube Data API Key (v3)"
                value={form.youtubeApiKey}
                placeholder="AIzaSy..."
                onChange={(val) => updateField('youtubeApiKey', val)}
                onTest={() => handleTest('youtube')}
                testStatus={testStatuses.youtube}
                helperText="Нужен для получения числа подписчиков, точного @никнейма и HD-метаданных YouTube-каналов."
              />

              <SecretKeyField
                id="input-gemini-key"
                label="Google Gemini API Key"
                value={form.geminiApiKey}
                placeholder="AIzaSy..."
                onChange={(val) => updateField('geminiApiKey', val)}
                onTest={() => handleTest('gemini')}
                testStatus={testStatuses.gemini}
                helperText="Бесплатно создаётся в Google AI Studio (aistudio.google.com) для генерации описаний."
              />

              {/* Reverse Image Search Provider Selector */}
              <div className="rounded-lg border border-canvas-border bg-canvas/40 p-3.5 space-y-3">
                <div>
                  <label htmlFor="select-reverse-provider" className="text-xs font-semibold text-ink block mb-1.5">
                    Провайдер обратного поиска по картинке
                  </label>
                  <select
                    id="select-reverse-provider"
                    value={form.reverseImageProvider}
                    onChange={(e) =>
                      updateField(
                        'reverseImageProvider',
                        e.target.value as ReverseImageProvider
                      )
                    }
                    className="vt-input text-xs font-medium"
                  >
                    <option value="serpapi">SerpApi (Google Lens API — рекомендуется)</option>
                    <option value="vision">Google Cloud Vision (Web Detection API)</option>
                  </select>
                </div>

                {form.reverseImageProvider === 'serpapi' ? (
                  <SecretKeyField
                    id="input-serpapi-key"
                    label="SerpApi API Key"
                    value={form.serpApiKey}
                    placeholder="Введите ключ с serpapi.com..."
                    onChange={(val) => updateField('serpApiKey', val)}
                    onTest={() => handleTest('serpapi')}
                    testStatus={testStatuses.serpapi}
                    helperText="Использует Google Lens для точного поиска официальных каналов брендов."
                  />
                ) : (
                  <SecretKeyField
                    id="input-vision-key"
                    label="Google Cloud Vision API Key"
                    value={form.googleVisionApiKey}
                    placeholder="AIzaSy..."
                    onChange={(val) => updateField('googleVisionApiKey', val)}
                    onTest={() => handleTest('vision')}
                    testStatus={testStatuses.vision}
                    helperText="Работает напрямую с локальными скриншотами через Cloud Vision Web Detection."
                  />
                )}
              </div>
            </div>

            {/* Section 2: Google OAuth 2.0 */}
            <div className="space-y-3 border-t border-canvas-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    2. Авторизация Google OAuth 2.0 (экспорт в Google Docs)
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Загрузите скачанный из Google Cloud файл credentials.json — поля заполнятся автоматически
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
                    <span className="text-ink-secondary">Authorized redirect URI для Google Cloud: </span>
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
                  onChange={(val) => updateField('googleClientSecret', val)}
                  onTest={() => handleTest('oauth')}
                  testStatus={testStatuses.oauth}
                />
              </div>
            </div>

            {/* Section 3: AI & App Preferences */}
            <div className="space-y-3.5 border-t border-canvas-border pt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
                3. Параметры ИИ и поведение приложения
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
                    placeholder="gemini-2.5-flash"
                    className="vt-input font-mono text-xs"
                  />
                  <datalist id="gemini-models-datalist">
                    <option value="gemini-2.5-flash" />
                    <option value="gemini-2.5-pro" />
                    <option value="gemini-2.0-flash" />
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

          {/* Drawer Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-canvas-border bg-canvas/60 px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="vt-btn-secondary"
            >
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
