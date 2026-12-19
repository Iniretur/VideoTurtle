import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  HelpCircle,
  Loader2,
  MousePointer,
  Palette,
  PlugZap,
  RotateCcw,
  Server,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import { apiClient } from '../api/client';
import {
  DEFAULT_DOC_FORMATTING,
  type AiProvider,
  type AppLanguage,
  type AppMascot,
  type AppSettings,
  type AppTheme,
  type DocFormattingConfig,
  type DocLineStyle,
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
    uiScale?: number;
    docFormatting?: DocFormattingConfig;
  }) => void;
}

type TestTarget = 'youtube' | 'gemini' | 'ollama' | 'oauth' | 'brave' | 'googleCse';
type SettingsSection = 'appearance' | 'cursors' | 'formatting' | 'ai' | 'google' | 'system';

interface TestStatus {
  loading: boolean;
  ok?: boolean;
  message?: string;
}

const HowToGetKeyHint: React.FC<{ title: string; steps: string[] }> = ({
  title,
  steps,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-2 rounded-md border border-canvas-border bg-white/80">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] font-medium text-brand-700 hover:bg-canvas/50"
      >
        <span className="inline-flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5" />
          <span>{title}</span>
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <ol className="list-decimal space-y-1 border-t border-canvas-border px-7 py-2.5 text-[11px] leading-relaxed text-ink-secondary">
          {steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}
    </div>
  );
};

interface SecretKeyFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  isConfigured: boolean;
  helperText?: string;
  testTarget?: TestTarget;
  testStatus?: TestStatus;
  onChange: (val: string) => void;
  onTest?: (target: TestTarget) => void;
}

const SecretKeyField: React.FC<SecretKeyFieldProps> = ({
  id,
  label,
  value,
  placeholder,
  isConfigured,
  helperText,
  testTarget,
  testStatus,
  onChange,
  onTest,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="rounded-lg border border-canvas-border bg-canvas/45 p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label htmlFor={id} className="text-xs font-semibold text-ink">
            {label}
          </label>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
              isConfigured
                ? 'bg-brand-50 text-brand-700 border border-brand-200'
                : 'bg-canvas-subtle text-ink-muted border border-canvas-border'
            }`}
          >
            {isConfigured ? 'Настроено' : 'Не настроено'}
          </span>
        </div>

        {testTarget && onTest && (
          <button
            type="button"
            disabled={testStatus?.loading}
            onClick={() => onTest(testTarget)}
            className="inline-flex items-center gap-1 rounded-md border border-canvas-border bg-white px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-brand-600 hover:text-brand-700 disabled:opacity-50"
          >
            {testStatus?.loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <PlugZap className="h-3 w-3" />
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
          className="vt-input pr-10 font-mono text-xs"
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink"
          aria-label={visible ? 'Скрыть ключ' : 'Показать ключ'}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>

      {helperText && <p className="mt-1.5 text-[11px] text-ink-muted">{helperText}</p>}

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
  braveApiKey: '',
  googleCseApiKey: '',
  googleCseCx: '',
  aiProvider: 'gemini',
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: 'qwen2.5:3b',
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
  uiScale: 100,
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
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');
  const [testStatuses, setTestStatuses] = useState<Partial<Record<TestTarget, TestStatus>>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);
  const credentialsFileRef = useRef<HTMLInputElement | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestFormRef = useRef<AppSettings>(initialSettings || EMPTY_SETTINGS);
  const wasOpenRef = useRef<boolean>(false);
  const saveSeqRef = useRef<number>(0);

  const persistNow = useCallback(
    async (nextForm: AppSettings) => {
      const seq = ++saveSeqRef.current;
      setSaveState('saving');
      setErrorBanner(null);
      try {
        const res = await apiClient.saveSettings(nextForm);
        if (seq !== saveSeqRef.current) return;
        setSaveState('saved');
        onSaved(res.settings);
      } catch (err) {
        if (seq !== saveSeqRef.current) return;
        setSaveState('error');
        setErrorBanner(
          err instanceof Error ? err.message : 'Не удалось сохранить настройки.'
        );
      }
    },
    [onSaved]
  );

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if ((justOpened || !isOpen) && initialSettings) {
      latestFormRef.current = initialSettings;
      setForm(initialSettings);
    }
  }, [initialSettings, isOpen]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
        void apiClient
          .saveSettings(latestFormRef.current)
          .then((res) => onSaved(res.settings))
          .catch(() => undefined);
      }
    };
  }, [onSaved]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const updateField = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => {
    const next = { ...latestFormRef.current, [key]: val };
    latestFormRef.current = next;
    setForm(next);
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    setSaveState('saving');
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      void persistNow(latestFormRef.current);
    }, 450);
  };

  const handleTest = async (target: TestTarget) => {
    setTestStatuses((prev) => ({ ...prev, [target]: { loading: true } }));
    try {
      const res = await apiClient.testConnection(target, form);
      setTestStatuses((prev) => ({
        ...prev,
        [target]: { loading: false, ok: res.ok, message: res.message },
      }));
    } catch (err) {
      setTestStatuses((prev) => ({
        ...prev,
        [target]: {
          loading: false,
          ok: false,
          message: err instanceof Error ? err.message : 'Ошибка проверки подключения.',
        },
      }));
    }
  };

  const handleImportCredentialsFile = async (file: File) => {
    setErrorBanner(null);
    try {
      const rawJson = await file.text();
      const res = await apiClient.importCredentialsJson(rawJson);
      latestFormRef.current = res.settings;
      setForm(res.settings);
      setSaveState('saved');
      onSaved(res.settings);
    } catch (err) {
      setSaveState('error');
      setErrorBanner(
        err instanceof Error ? err.message : 'Ошибка импорта файла credentials.json.'
      );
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

  const navItems: Array<{
    id: SettingsSection;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'appearance',
      label: form.language === 'uk' ? 'Вигляд і масштаб' : 'Внешний вид и масштаб',
      icon: <Palette className="h-4 w-4" />,
    },
    {
      id: 'cursors',
      label: form.language === 'uk' ? 'Курсори' : 'Курсоры',
      icon: <MousePointer className="h-4 w-4" />,
    },
    {
      id: 'formatting',
      label: form.language === 'uk' ? 'Форматування тексту' : 'Форматирование текста',
      icon: <Type className="h-4 w-4" />,
    },
    {
      id: 'ai',
      label: 'YouTube и ИИ',
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      id: 'google',
      label: 'Google Docs и OAuth',
      icon: <FileText className="h-4 w-4" />,
    },
    {
      id: 'system',
      label: form.language === 'uk' ? 'Система' : 'Система',
      icon: <Server className="h-4 w-4" />,
    },
  ];

  const activeNav = navItems.find((n) => n.id === activeSection)!;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-[88vh] max-h-[760px] w-full max-w-5xl overflow-hidden rounded-2xl border border-canvas-border bg-white shadow-elevated">
        {/* Left Navigation Sidebar */}
        <aside className="flex w-52 sm:w-64 shrink-0 flex-col justify-between border-r border-canvas-border bg-canvas/70 p-3 sm:p-4">
          <div className="space-y-4">
            <div className="px-2 pt-1">
              <h2 id="settings-drawer-title" className="text-sm font-bold text-ink">
                {t.settingsTitle}
              </h2>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Сохраняется автоматически
              </p>
            </div>

            <nav className="space-y-1" aria-label="Разделы настроек">
              {navItems.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'text-ink-secondary hover:bg-canvas-subtle hover:text-ink'
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div
            id="settings-autosave-status"
            className="rounded-lg border border-canvas-border bg-white px-3 py-2 text-[11px]"
          >
            {saveState === 'saving' ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-600" />
                Сохраняем...
              </span>
            ) : saveState === 'saved' ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-brand-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-brand-600" />
                Настройки успешно сохранены.
              </span>
            ) : saveState === 'error' ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5 text-red-600" />
                Ошибка сохранения
              </span>
            ) : (
              <span className="text-ink-muted">Автосохранение активно</span>
            )}
          </div>
        </aside>

        {/* Right Content Area */}
        <div className="flex min-w-0 flex-1 flex-col bg-white">
          <div className="flex items-center justify-between border-b border-canvas-border px-6 py-4">
            <h3 className="text-base font-bold text-ink">{activeNav.label}</h3>
            <button
              id="btn-close-settings"
              type="button"
              onClick={onClose}
              className="rounded-lg border border-canvas-border p-1.5 text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
              aria-label="Закрыть настройки"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {errorBanner && (
              <div
                id="settings-save-banner"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{errorBanner}</span>
              </div>
            )}

            {activeSection === 'appearance' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
                      <option value="potuzhna">{t.themePotuzhna}</option>
                      <option value="azerbaijan">{t.themeAzerbaijan}</option>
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
                      <option value="seal">{t.mascotSeal}</option>
                      <option value="phimosis">{t.mascotPhimosis}</option>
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

                {/* UI Scaling Slider */}
                <div className="rounded-xl border border-canvas-border bg-canvas/45 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="input-ui-scale" className="vt-label mb-0">
                      Масштаб интерфейса
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-canvas-border bg-white px-2 py-0.5 font-mono text-xs font-bold text-ink">
                        {form.uiScale || 100}%
                      </span>
                      {(form.uiScale || 100) !== 100 && (
                        <button
                          type="button"
                          onClick={() => {
                            updateField('uiScale', 100);
                            onPreviewAppearance?.({ uiScale: 100 });
                          }}
                          className="vt-btn-ghost text-[11px]"
                        >
                          100%
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    id="input-ui-scale"
                    type="range"
                    min={75}
                    max={125}
                    step={5}
                    value={form.uiScale || 100}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateField('uiScale', val);
                      onPreviewAppearance?.({ uiScale: val });
                    }}
                    className="w-full accent-brand-600"
                  />
                  <div className="flex justify-between text-[10px] text-ink-muted">
                    <span>75% (компактнее)</span>
                    <span>100% (стандарт)</span>
                    <span>125% (крупнее)</span>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'cursors' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-canvas-border bg-canvas/45 p-4">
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
                  <p className="mt-2 text-[11px] text-ink-muted">
                    Отображается на свободном пространстве страницы.
                  </p>
                </div>

                <div className="rounded-xl border border-canvas-border bg-canvas/45 p-4">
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
                  <p className="mt-2 text-[11px] text-ink-muted">
                    Появляется при наведении на кнопки, ссылки и вкладки.
                  </p>
                </div>
              </div>
            )}

            {activeSection === 'formatting' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-canvas-border bg-canvas/45 px-3.5 py-2.5 text-xs">
                  <span className="text-ink-secondary">
                    Настройте шрифт, размер (pt), начертание и цвет для каждой строки результата (применяется к предпросмотру и экспорту в Google Docs).
                  </span>
                  <button
                    id="btn-reset-doc-formatting"
                    type="button"
                    onClick={() => {
                      updateField('docFormatting', DEFAULT_DOC_FORMATTING);
                      onPreviewAppearance?.({ docFormatting: DEFAULT_DOC_FORMATTING });
                    }}
                    className="vt-btn-ghost text-[11px]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Сбросить по умолчанию</span>
                  </button>
                </div>

                {(
                  [
                    { key: 'heading', title: '1. Заголовок пункта (1) Название)' },
                    { key: 'description', title: '2. Описание (до 2 предложений)' },
                    { key: 'link', title: '3. Ссылка с таймкодом' },
                    { key: 'credit', title: '4. Автор / Источник (credit: ...)' },
                    { key: 'subscribers', title: '5. Подписчики' },
                  ] as Array<{ key: keyof DocFormattingConfig; title: string }>
                ).map(({ key, title }) => {
                  const fmt = form.docFormatting || DEFAULT_DOC_FORMATTING;
                  const lineStyle = fmt[key] || DEFAULT_DOC_FORMATTING[key];
                  const updateLine = (patch: Partial<DocLineStyle>) => {
                    const nextFmt: DocFormattingConfig = {
                      ...fmt,
                      [key]: { ...lineStyle, ...patch },
                    };
                    updateField('docFormatting', nextFmt);
                    onPreviewAppearance?.({ docFormatting: nextFmt });
                  };

                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-canvas-border bg-canvas/45 p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">{title}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateLine({ bold: !lineStyle.bold })}
                            aria-label={`${title}: Жирный`}
                            aria-pressed={lineStyle.bold}
                            className={`h-7 w-7 rounded border text-xs font-bold transition-colors ${
                              lineStyle.bold
                                ? 'border-brand-600 bg-brand-600 text-white'
                                : 'border-canvas-border bg-white text-ink hover:bg-canvas-subtle'
                            }`}
                          >
                            B
                          </button>
                          <button
                            type="button"
                            onClick={() => updateLine({ italic: !lineStyle.italic })}
                            aria-label={`${title}: Курсив`}
                            aria-pressed={lineStyle.italic}
                            className={`h-7 w-7 rounded border text-xs italic transition-colors ${
                              lineStyle.italic
                                ? 'border-brand-600 bg-brand-600 text-white'
                                : 'border-canvas-border bg-white text-ink hover:bg-canvas-subtle'
                            }`}
                          >
                            I
                          </button>
                          <button
                            type="button"
                            onClick={() => updateLine({ underline: !lineStyle.underline })}
                            aria-label={`${title}: Подчёркнутый`}
                            aria-pressed={lineStyle.underline}
                            className={`h-7 w-7 rounded border text-xs underline transition-colors ${
                              lineStyle.underline
                                ? 'border-brand-600 bg-brand-600 text-white'
                                : 'border-canvas-border bg-white text-ink hover:bg-canvas-subtle'
                            }`}
                          >
                            U
                          </button>
                          <input
                            type="color"
                            value={lineStyle.color}
                            onChange={(e) => updateLine({ color: e.target.value })}
                            aria-label={`${title}: Цвет текста`}
                            className="h-7 w-8 cursor-pointer rounded border border-canvas-border bg-white p-0.5"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label htmlFor={`fmt-font-${key}`} className="vt-label">
                            Шрифт
                          </label>
                          <select
                            id={`fmt-font-${key}`}
                            value={lineStyle.fontFamily}
                            onChange={(e) => updateLine({ fontFamily: e.target.value })}
                            className="vt-input text-xs"
                          >
                            <option value="Helvetica Neue">Helvetica Neue</option>
                            <option value="Arial">Arial</option>
                            <option value="Inter">Inter</option>
                            <option value="Roboto">Roboto</option>
                            <option value="Georgia">Georgia</option>
                            <option value="Times New Roman">Times New Roman</option>
                            <option value="JetBrains Mono">JetBrains Mono</option>
                          </select>
                        </div>

                        <div>
                          <label htmlFor={`fmt-size-${key}`} className="vt-label">
                            Размер (pt)
                          </label>
                          <input
                            id={`fmt-size-${key}`}
                            type="number"
                            min={8}
                            max={36}
                            value={lineStyle.fontSizePt}
                            onChange={(e) =>
                              updateLine({
                                fontSizePt: Math.max(8, Math.min(36, Number(e.target.value) || 12)),
                              })
                            }
                            className="vt-input font-mono text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeSection === 'ai' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <SecretKeyField
                    id="input-youtube-key"
                    label="YouTube Data API Key (v3)"
                    value={form.youtubeApiKey}
                    placeholder="AIzaSy... (если пусто — работает бесплатный oEmbed)"
                    isConfigured={Boolean(form.youtubeApiKey)}
                    helperText="Бесплатно (10 000 запросов/день). Нужен для количества подписчиков, описания видео и поиска оригинальных YouTube-каналов."
                    testTarget="youtube"
                    testStatus={testStatuses.youtube}
                    onChange={(val) => updateField('youtubeApiKey', val)}
                    onTest={handleTest}
                  />
                  <HowToGetKeyHint
                    title="Где бесплатно взять YouTube API Key?"
                    steps={[
                      'Откройте console.cloud.google.com и войдите в Google-аккаунт.',
                      'Создайте проект (например, VideoTurtle).',
                      'Перейдите в «APIs & Services» → «Library», найдите «YouTube Data API v3» и нажмите «Enable».',
                      'Перейдите в «Credentials» → «Create Credentials» → «API key» и скопируйте ключ сюда.',
                    ]}
                  />
                </div>

                {/* Brave Search API */}
                <div className="space-y-2 rounded-xl border border-canvas-border bg-canvas/45 p-4">
                  <SecretKeyField
                    id="input-brave-key"
                    label="Brave Search API Key (поиск по всему вебу и соцсетям)"
                    value={form.braveApiKey || ''}
                    placeholder="BSA... (необязательно, но сильно улучшает поиск)"
                    isConfigured={Boolean(form.braveApiKey)}
                    helperText="Бесплатный тариф (2 000 запросов/мес). Работает одновременно с YouTube, Instagram, TikTok, Facebook, Vimeo, Kickstarter и официальными сайтами."
                    testTarget="brave"
                    testStatus={testStatuses.brave}
                    onChange={(val) => updateField('braveApiKey', val)}
                    onTest={handleTest}
                  />
                  <HowToGetKeyHint
                    title="Где бесплатно взять Brave Search API Key?"
                    steps={[
                      'Перейдите на api.search.brave.com и создайте бесплатный аккаунт.',
                      'Выберите тариф Free (2 000 запросов в месяц бесплатно).',
                      'В разделе «API Keys» создайте токен и вставьте его сюда.',
                    ]}
                  />
                </div>

                {/* Google Custom Search JSON API */}
                <div className="space-y-2.5 rounded-xl border border-canvas-border bg-canvas/45 p-4">
                  <SecretKeyField
                    id="input-google-cse-key"
                    label="Google Custom Search JSON API Key"
                    value={form.googleCseApiKey || ''}
                    placeholder="AIzaSy... (Google Cloud API Key)"
                    isConfigured={Boolean(form.googleCseApiKey && form.googleCseCx)}
                    helperText="Бесплатно до 100 запросов в день. Ищет официальные сайты брендов, Kickstarter, Vimeo и соцсети через индекс Google."
                    testTarget="googleCse"
                    testStatus={testStatuses.googleCse}
                    onChange={(val) => updateField('googleCseApiKey', val)}
                    onTest={handleTest}
                  />
                  <div>
                    <label htmlFor="input-google-cse-cx" className="vt-label">
                      Google Search Engine ID (cx)
                    </label>
                    <input
                      id="input-google-cse-cx"
                      type="text"
                      value={form.googleCseCx || ''}
                      onChange={(e) => updateField('googleCseCx', e.target.value)}
                      placeholder="Например: 0123456789abcdef0"
                      className="vt-input font-mono text-xs"
                    />
                  </div>
                  <HowToGetKeyHint
                    title="Подробная пошаговая инструкция: где бесплатно взять Google Custom Search Key и CX?"
                    steps={[
                      'Шаг 1 (Включение API): Откройте console.cloud.google.com и выберите ваш проект (например, VideoTurtle) или создайте новый.',
                      'Шаг 2: В левом меню перейдите в «APIs & Services» → «Library», введите в поиск «Custom Search API», откройте карточку и нажмите синюю кнопку «Enable» («Включить»).',
                      'Шаг 3 (API Key): Перейдите в «APIs & Services» → «Credentials» → «+ Create Credentials» → «API key». Скопируйте ключ (начинается с AIzaSy...) и вставьте в поле «Google Custom Search JSON API Key» выше. (Можно использовать тот же ключ, что и для YouTube API, если оба API включены в одном проекте).',
                      'Шаг 4 (Если ключ с ограничениями): Если вы настраивали «API restrictions» у ключа, убедитесь, что в списке разрешённых API отмечен «Custom Search API».',
                      'Шаг 5 (Создание поисковика CX): Откройте programmablesearchengine.google.com/controlpanel/all и нажмите кнопку «Add» («Добавить»).',
                      'Шаг 6: Введите любое имя (например, VideoTurtle) и в разделе «What to search?» («Что искать?») ОБЯЗАТЕЛЬНО выберите переключатель «Search the entire web» («Поиск по всему интернету»), затем нажмите «Create».',
                      'Шаг 7 (Копирование CX): Нажмите «Customize» (или откройте созданный поисковик), в блоке «Basic» найдите строку «Search engine ID», скопируйте ID (например, 0123456789abcdef0) и вставьте в поле «Google Search Engine ID (cx)» выше. После этого нажмите «Проверить подключение» — 100 запросов/день бесплатно, карта не нужна.',
                    ]}
                  />
                </div>

                <div className="space-y-3 rounded-xl border border-canvas-border bg-canvas/45 p-4">
                  <div>
                    <label htmlFor="select-ai-provider" className="vt-label">
                      Режим ИИ-описаний
                    </label>
                    <select
                      id="select-ai-provider"
                      value={form.aiProvider}
                      onChange={(e) => updateField('aiProvider', e.target.value as AiProvider)}
                      className="vt-input text-xs font-medium"
                    >
                      <option value="gemini">Google Gemini API (бесплатный тариф AI Studio)</option>
                      <option value="ollama">Локальный Ollama (бесплатно на вашем ПК, без ключей)</option>
                      <option value="builtin">Встроенный офлайн-генератор (без ИИ и ключей)</option>
                    </select>
                  </div>

                  {form.aiProvider === 'gemini' && (
                    <div className="space-y-2.5">
                      <SecretKeyField
                        id="input-gemini-key"
                        label="Google Gemini API Key"
                        value={form.geminiApiKey}
                        placeholder="AIzaSy... (бесплатный ключ из Google AI Studio)"
                        isConfigured={Boolean(form.geminiApiKey)}
                        testTarget="gemini"
                        testStatus={testStatuses.gemini}
                        onChange={(val) => updateField('geminiApiKey', val)}
                        onTest={handleTest}
                      />
                      <div>
                        <label htmlFor="input-gemini-model" className="vt-label">
                          Модель Gemini
                        </label>
                        <input
                          id="input-gemini-model"
                          type="text"
                          value={form.geminiModel}
                          onChange={(e) => updateField('geminiModel', e.target.value)}
                          placeholder="gemini-3.5-flash-lite"
                          className="vt-input font-mono text-xs"
                        />
                      </div>
                      <HowToGetKeyHint
                        title="Где бесплатно взять Gemini API Key?"
                        steps={[
                          'Откройте aistudio.google.com и войдите в Google-аккаунт.',
                          'Нажмите «Get API key» → «Create API key».',
                          'Скопируйте ключ и вставьте его в поле выше.',
                        ]}
                      />
                    </div>
                  )}

                  {form.aiProvider === 'ollama' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label htmlFor="input-ollama-url" className="vt-label">
                            URL сервера Ollama
                          </label>
                          <input
                            id="input-ollama-url"
                            type="text"
                            value={form.ollamaUrl}
                            onChange={(e) => updateField('ollamaUrl', e.target.value)}
                            placeholder="http://localhost:11434"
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
                            placeholder="qwen2.5:3b"
                            className="vt-input font-mono text-xs"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-ink-muted">
                          В Docker используйте <code className="font-mono">http://ollama:11434</code> (при запуске start-ollama.bat).
                        </span>
                        <button
                          type="button"
                          disabled={testStatuses.ollama?.loading}
                          onClick={() => handleTest('ollama')}
                          className="vt-btn-secondary py-1 px-2.5 text-[11px]"
                        >
                          {testStatuses.ollama?.loading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <PlugZap className="h-3 w-3" />
                          )}
                          <span>Проверить Ollama</span>
                        </button>
                      </div>
                      {testStatuses.ollama?.message && (
                        <p
                          className={`text-xs ${
                            testStatuses.ollama.ok ? 'text-brand-700' : 'text-red-700'
                          }`}
                        >
                          {testStatuses.ollama.message}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="input-ai-prompt" className="vt-label mb-0">
                      Системный промпт для описания (макс. 2 предложения)
                    </label>
                    <button
                      type="button"
                      onClick={() => updateField('aiPromptTemplate', defaultPrompt)}
                      className="vt-btn-ghost text-[11px]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Сбросить по умолчанию</span>
                    </button>
                  </div>
                  <textarea
                    id="input-ai-prompt"
                    rows={4}
                    value={form.aiPromptTemplate}
                    onChange={(e) => updateField('aiPromptTemplate', e.target.value)}
                    className="vt-input text-xs leading-relaxed"
                  />
                </div>
              </div>
            )}

            {activeSection === 'google' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-canvas-border bg-canvas/45 p-3">
                  <span className="text-xs text-ink-secondary">
                    Загрузите <code className="font-mono">credentials.json</code> из Google Cloud Console:
                  </span>
                  <div>
                    <input
                      ref={credentialsFileRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportCredentialsFile(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      id="btn-import-credentials"
                      type="button"
                      onClick={() => credentialsFileRef.current?.click()}
                      className="vt-btn-secondary py-1.5 px-3 text-xs"
                    >
                      <FileJson className="h-3.5 w-3.5 text-brand-600" />
                      <span>Загрузить credentials.json</span>
                    </button>
                  </div>
                </div>

                <SecretKeyField
                  id="input-google-client-id"
                  label="Google OAuth Client ID"
                  value={form.googleClientId}
                  placeholder="1234567890-xxxx.apps.googleusercontent.com"
                  isConfigured={Boolean(form.googleClientId)}
                  onChange={(val) => updateField('googleClientId', val)}
                />

                <SecretKeyField
                  id="input-google-client-secret"
                  label="Google OAuth Client Secret"
                  value={form.googleClientSecret}
                  placeholder="GOCSPX-..."
                  isConfigured={Boolean(form.googleClientSecret)}
                  testTarget="oauth"
                  testStatus={testStatuses.oauth}
                  onChange={(val) => updateField('googleClientSecret', val)}
                  onTest={handleTest}
                />

                <div className="rounded-lg border border-canvas-border bg-canvas/55 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink-secondary">
                      Authorized Redirect URI для Google Cloud Console:
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyRedirectUri}
                      className="inline-flex items-center gap-1 rounded bg-white border border-canvas-border px-2 py-1 text-[11px] font-medium text-ink hover:bg-canvas"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{copiedUri ? 'Скопировано' : 'Копировать'}</span>
                    </button>
                  </div>
                  <code className="mt-1 block break-all font-mono text-[11px] text-ink">
                    {oauthRedirectUri}
                  </code>
                </div>

                <div>
                  <label htmlFor="input-default-doc-id" className="vt-label">
                    Google Документ по умолчанию (ссылка или ID)
                  </label>
                  <input
                    id="input-default-doc-id"
                    type="text"
                    value={form.defaultGoogleDocId}
                    onChange={(e) => updateField('defaultGoogleDocId', e.target.value)}
                    placeholder="https://docs.google.com/document/d/.../edit"
                    className="vt-input font-mono text-xs"
                  />
                </div>
              </div>
            )}

            {activeSection === 'system' && (
              <div className="space-y-4">
                <div>
                  <label htmlFor="input-server-port" className="vt-label">
                    Порт локального сервера (по умолчанию 3000)
                  </label>
                  <input
                    id="input-server-port"
                    type="number"
                    min={1024}
                    max={65535}
                    value={form.port}
                    onChange={(e) => updateField('port', Number(e.target.value) || 3000)}
                    className="vt-input w-36 font-mono text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
