import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Copy, Power, X } from 'lucide-react';
import { apiClient } from './api/client';
import { Header } from './components/Header';
import { AnalyzeBar } from './components/AnalyzeBar';
import { FrameSelector } from './components/FrameSelector';
import { OriginResults } from './components/OriginResults';
import { EntryEditor } from './components/EntryEditor';
import { GoogleDocExport } from './components/GoogleDocExport';
import type { HelpTab } from './components/HelpModal';
import { UpdateTurtleBanner } from './components/UpdateTurtleBanner';
import ilhamAliyevPortrait from './assets/ilham-aliyev.jpg';

const loadSettingsDrawer = () =>
  import('./components/SettingsDrawer').then((m) => ({ default: m.SettingsDrawer }));
const SettingsDrawer = lazy(loadSettingsDrawer);
const HelpModal = lazy(() =>
  import('./components/HelpModal').then((m) => ({ default: m.HelpModal }))
);
const PatchNotesModal = lazy(() =>
  import('./components/PatchNotesModal').then((m) => ({ default: m.PatchNotesModal }))
);
const HotkeysModal = lazy(() =>
  import('./components/HotkeysModal').then((m) => ({ default: m.HotkeysModal }))
);
import { UI_STRINGS } from './i18n/translations';
import { applyCursorStyles } from './utils/cursors';
import { readAppearanceCache, writeAppearanceCache } from './utils/appearanceCache';
import { buildClientVisualSearchLinks } from './utils/visualSearchLinks';
import { playDiscordNotificationSound } from './utils/mascotSound';
import {
  formatErrorLogsForCopy,
  installErrorLogCollector,
} from './utils/errorLogCollector';
import {
  DEFAULT_DOC_FORMATTING,
  type AppLanguage,
  type AppMascot,
  type AppSettings,
  type AppTheme,
  type CandidateFrame,
  type DocFormattingConfig,
  type FreeReverseSearchLink,
  type OriginSourceEntry,
  type HealthResponse,
  type HistoryItem,
  type RankedOriginSource,
  type SearchMode,
  type UpdateStatus,
  type VideoAnalysisResult,
} from './types';

interface ToastNotice {
  type: 'success' | 'error' | 'warning';
  text: string;
}

function parseTimeTokenToSeconds(raw: string): number | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  if (/^\d+(?:\.\d+)?s?$/i.test(s)) {
    const n = Number(s.replace(/s$/i, ''));
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
  }
  if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(s)) {
    const parts = s.split(':').map(Number);
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  const hms = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (hms && (hms[1] || hms[2] || hms[3])) {
    return (
      Number(hms[1] || 0) * 3600 +
      Number(hms[2] || 0) * 60 +
      Number(hms[3] || 0)
    );
  }
  return undefined;
}

function parseClientTimestampSeconds(
  topicOrTimestamp: string,
  inputUrl: string,
  analyzedTimestamp?: number
): number | undefined {
  const manual = parseTimeTokenToSeconds(topicOrTimestamp);
  if (manual !== undefined) return manual;

  if (typeof analyzedTimestamp === 'number' && Number.isFinite(analyzedTimestamp) && analyzedTimestamp >= 0) {
    return analyzedTimestamp;
  }

  try {
    const u = new URL(inputUrl.trim());
    const tParam = u.searchParams.get('t') || u.searchParams.get('start');
    if (tParam) {
      const parsed = parseTimeTokenToSeconds(tParam);
      if (parsed !== undefined) return parsed;
    }
  } catch {
    // ignore invalid partial URL
  }
  return undefined;
}

export const App: React.FC = () => {
  const initialCache = readAppearanceCache();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [theme, setTheme] = useState<AppTheme>(initialCache.theme || 'light');
  const [mascot, setMascot] = useState<AppMascot>(initialCache.mascot || 'turtle');
  const [language, setLanguage] = useState<AppLanguage>(initialCache.language || 'ru');
  const [cursorDefault, setCursorDefault] = useState<string>(initialCache.cursorDefault || 'system');
  const [cursorPointer, setCursorPointer] = useState<string>(initialCache.cursorPointer || 'system');
  const [uiScale, setUiScale] = useState<number>(initialCache.uiScale || 100);
  const [docFormatting, setDocFormatting] = useState<DocFormattingConfig>(
    initialCache.docFormatting || DEFAULT_DOC_FORMATTING
  );
  const t = UI_STRINGS[language] || UI_STRINGS.ru;
  const [defaultPrompt, setDefaultPrompt] = useState('');
  const [oauthRedirectUri, setOauthRedirectUri] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isPatchNotesOpen, setIsPatchNotesOpen] = useState(false);
  const [isHotkeysOpen, setIsHotkeysOpen] = useState(false);
  const [helpTab, setHelpTab] = useState<HelpTab>('quickstart');
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [isStopped, setIsStopped] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
  const [instantUpdateBanner, setInstantUpdateBanner] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({
    state: 'idle',
    progressPercent: 0,
    targetVersion: null,
    assetName: null,
    downloadedPath: null,
    error: null,
  });

  // History & active draft tracking
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | undefined>(undefined);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Search Mode & Inputs
  const [searchMode, setSearchMode] = useState<SearchMode>('url');
  const [inputUrl, setInputUrl] = useState('');
  const [topicOrTimestamp, setTopicOrTimestamp] = useState('');
  const [productNameQuery, setProductNameQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);

  // Visual Frames (1-4 slots, 1-2 selected for export)
  const [frames, setFrames] = useState<CandidateFrame[]>([]);
  const [selectedFrameUrls, setSelectedFrameUrls] = useState<string[]>([]);
  const [isUploadingFrame, setIsUploadingFrame] = useState(false);
  const [isCapturingFrame, setIsCapturingFrame] = useState(false);

  // Origin Tracing
  const [originSources, setOriginSources] = useState<RankedOriginSource[]>([]);
  const [freeVisualLinks, setFreeVisualLinks] = useState<FreeReverseSearchLink[]>([]);
  const [isSearchingOrigin, setIsSearchingOrigin] = useState(false);
  const [hasSearchedOrigin, setHasSearchedOrigin] = useState(false);
  const [activeOriginUrl, setActiveOriginUrl] = useState('');
  const [activeOriginTitle, setActiveOriginTitle] = useState('');
  const [selectedOriginUrls, setSelectedOriginUrls] = useState<string[]>([]);
  const [additionalSources, setAdditionalSources] = useState<OriginSourceEntry[]>([]);

  // Editable Fields
  const [nextItemNumber, setNextItemNumber] = useState(1);
  const [itemTitle, setItemTitle] = useState('1) ');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [isOriginalSource, setIsOriginalSource] = useState(false);
  const [credit, setCredit] = useState('');
  const [subscribers, setSubscribers] = useState('');
  const [isGeneratingDesc, setIsGeneratingDesc] = useState(false);

  // Google Docs Export
  const [targetDocId, setTargetDocId] = useState('');
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [lastExportedDocUrl, setLastExportedDocUrl] = useState('');
  const [lastExportedMessage, setLastExportedMessage] = useState('');

  const loadBootstrapData = useCallback(async () => {
    try {
      const [healthRes, settingsRes, historyRes] = await Promise.all([
        apiClient.getHealth(),
        apiClient.getSettings(),
        apiClient.getHistory().catch(() => ({ items: [] as HistoryItem[] })),
      ]);
      setHealth(healthRes);
      try {
        const seen = window.localStorage.getItem('videoturtle_seen_version');
        if (seen && seen !== healthRes.version) {
          setIsPatchNotesOpen(true);
        } else if (!seen) {
          window.localStorage.setItem('videoturtle_seen_version', healthRes.version);
        }
      } catch {
        // localStorage unavailable
      }
      setSettings(settingsRes.settings);
      const cached = readAppearanceCache();
      const nextTheme = cached.theme ?? settingsRes.settings.theme ?? 'light';
      const nextMascot = cached.mascot ?? settingsRes.settings.mascot ?? 'turtle';
      const nextLang = cached.language ?? settingsRes.settings.language ?? 'ru';
      const nextCursorDefault =
        cached.cursorDefault ?? settingsRes.settings.cursorDefault ?? 'system';
      const nextCursorPointer =
        cached.cursorPointer ?? settingsRes.settings.cursorPointer ?? 'system';
      const nextUiScale =
        cached.uiScale ?? settingsRes.settings.uiScale ?? 100;
      setTheme(nextTheme);
      setMascot(nextMascot);
      setLanguage(nextLang);
      setCursorDefault(nextCursorDefault);
      setCursorPointer(nextCursorPointer);
      setUiScale(nextUiScale);
      writeAppearanceCache({
        theme: nextTheme,
        mascot: nextMascot,
        language: nextLang,
        cursorDefault: nextCursorDefault,
        cursorPointer: nextCursorPointer,
        uiScale: nextUiScale,
      });
      setDefaultPrompt(settingsRes.defaults.aiPromptTemplate);
      setOauthRedirectUri(settingsRes.oauthRedirectUri);
      setHistoryItems(historyRes.items || []);
      if (settingsRes.settings.defaultGoogleDocId) {
        setTargetDocId((prev) => prev || settingsRes.settings.defaultGoogleDocId);
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Не удалось загрузить конфигурацию приложения.',
      });
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('potuzhna', theme === 'potuzhna');
    document.documentElement.classList.toggle('azerbaijan', theme === 'azerbaijan');
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.mascot = mascot;
  }, [mascot]);

  useEffect(() => {
    applyCursorStyles(cursorDefault, cursorPointer);
  }, [cursorDefault, cursorPointer]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${(uiScale / 100) * 16}px`;
  }, [uiScale]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase() || '';
      const isTyping =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean(target?.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        const exportBtn = document.getElementById('btn-export-google-doc') as HTMLButtonElement | null;
        if (exportBtn && !exportBtn.disabled) {
          e.preventDefault();
          exportBtn.click();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (isHotkeysOpen) setIsHotkeysOpen(false);
        else if (isHelpOpen) setIsHelpOpen(false);
        else if (isPatchNotesOpen) setIsPatchNotesOpen(false);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/' || e.code === 'Slash') {
        e.preventDefault();
        setIsHotkeysOpen((prev) => !prev);
        return;
      }

      if (isSettingsOpen || isHelpOpen || isPatchNotesOpen || isHotkeysOpen) {
        return;
      }

      if (e.code === 'Space') {
        const playBtn = document.getElementById('btn-yt-toggle-play') as HTMLButtonElement | null;
        if (playBtn) {
          e.preventDefault();
          playBtn.click();
        }
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        const step = e.shiftKey ? 5 : 1;
        const delta = e.code === 'ArrowLeft' ? `-${step}` : `+${step}`;
        const seekBtn = document.querySelector(
          `button[title="Перемотать на ${delta} сек"]`
        ) as HTMLButtonElement | null;
        if (seekBtn) {
          e.preventDefault();
          seekBtn.click();
        }
      } else if (e.code === 'KeyS') {
        const capBtn = document.getElementById('btn-capture-frame') as HTMLButtonElement | null;
        if (capBtn && !capBtn.disabled) {
          e.preventDefault();
          capBtn.click();
        }
      } else if (e.code === 'KeyF') {
        const findBtn = document.getElementById('btn-find-origin') as HTMLButtonElement | null;
        if (findBtn && !findBtn.disabled) {
          e.preventDefault();
          findBtn.click();
        }
      } else if (e.code === 'KeyG') {
        const genBtn = document.getElementById('btn-regenerate-description') as HTMLButtonElement | null;
        if (genBtn && !genBtn.disabled) {
          e.preventDefault();
          genBtn.click();
        }
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [isHotkeysOpen, isHelpOpen, isPatchNotesOpen, isSettingsOpen]);

  const notifiedUpdateVersionRef = useRef<string | null>(null);

  useEffect(() => {
    if (health?.updateAvailable && health.latestVersion) {
      document.title = `🔔 [v${health.latestVersion}] Новое обновление! — VideoTurtle`;
      if (notifiedUpdateVersionRef.current !== health.latestVersion) {
        const played = playDiscordNotificationSound();
        if (played) {
          notifiedUpdateVersionRef.current = health.latestVersion;
        } else {
          const onFirstInteraction = () => {
            if (notifiedUpdateVersionRef.current !== health.latestVersion) {
              playDiscordNotificationSound();
              notifiedUpdateVersionRef.current = health.latestVersion;
            }
            window.removeEventListener('pointerdown', onFirstInteraction);
            window.removeEventListener('keydown', onFirstInteraction);
          };
          window.addEventListener('pointerdown', onFirstInteraction, { once: true });
          window.addEventListener('keydown', onFirstInteraction, { once: true });
          return () => {
            window.removeEventListener('pointerdown', onFirstInteraction);
            window.removeEventListener('keydown', onFirstInteraction);
          };
        }
      }
    } else {
      document.title = 'VideoTurtle — Исследование видеоконтента и экспорт в Google Docs';
    }
  }, [health?.updateAvailable, health?.latestVersion]);

  const [copiedErrorLogs, setCopiedErrorLogs] = useState(false);

  useEffect(() => {
    installErrorLogCollector();
  }, []);

  useEffect(() => {
    setCopiedErrorLogs(false);
    if (!notice) return;
    const ms = notice.type === 'error' ? 8000 : 5000;
    const timer = setTimeout(() => setNotice(null), ms);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    loadBootstrapData();

    const params = new URLSearchParams(window.location.search);
    const authResult = params.get('googleAuth');
    if (authResult === 'success') {
      setNotice({
        type: 'success',
        text: 'Аккаунт Google успешно подключён! Теперь вы можете экспортировать записи напрямую в Google Docs.',
      });
      window.history.replaceState({}, '', window.location.pathname);
    } else if (authResult === 'error') {
      const msg =
        params.get('message') ||
        'Не удалось завершить авторизацию Google. Проверьте настройки OAuth.';
      setNotice({ type: 'error', text: msg });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [loadBootstrapData]);

  // Periodically check for new GitHub Releases while the app is running
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const freshHealth = await apiClient.refreshHealth();
        setHealth(freshHealth);
      } catch {
        // Non-blocking background check
      }
    }, 3 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const autoInstallPendingRef = useRef(false);

  const handleInstallUpdate = useCallback(async () => {
    try {
      setUpdateStatus((prev) => ({ ...prev, state: 'installing' }));
      const st = await apiClient.installUpdate();
      setUpdateStatus(st);
      if (st.message) {
        setNotice({ type: 'success', text: st.message });
      }
      if (st.state === 'installed') {
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      }
    } catch (err) {
      setUpdateStatus((prev) => ({
        ...prev,
        state: 'error',
        error: err instanceof Error ? err.message : 'Ошибка установки обновления.',
      }));
    }
  }, []);

  // Poll background download progress while downloading, then auto-install & reload
  useEffect(() => {
    if (updateStatus.state !== 'downloading') return;
    const poll = setInterval(async () => {
      try {
        const st = await apiClient.getUpdateStatus();
        setUpdateStatus(st);
        if (st.state === 'ready' && autoInstallPendingRef.current) {
          autoInstallPendingRef.current = false;
          void handleInstallUpdate();
        }
      } catch {
        // ignore transient error
      }
    }, 700);
    return () => clearInterval(poll);
  }, [updateStatus.state, handleInstallUpdate]);

  const handleCheckUpdates = async () => {
    setIsCheckingUpdates(true);
    try {
      const freshHealth = await apiClient.refreshHealth();
      setHealth(freshHealth);
      if (freshHealth.updateAvailable && freshHealth.latestVersion) {
        setInstantUpdateBanner(true);
        setUpdateDismissed(false);
      } else {
        setNotice({
          type: 'success',
          text: `У вас уже установлена последняя версия v${freshHealth.version}.`,
        });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Не удалось проверить обновления.',
      });
    } finally {
      setIsCheckingUpdates(false);
    }
  };

  const handleDownloadUpdate = async () => {
    try {
      autoInstallPendingRef.current = true;
      const st = await apiClient.startUpdateDownload();
      setUpdateStatus(st);
      if (st.state === 'ready') {
        autoInstallPendingRef.current = false;
        await handleInstallUpdate();
      }
    } catch (err) {
      autoInstallPendingRef.current = false;
      setUpdateStatus((prev) => ({
        ...prev,
        state: 'error',
        error: err instanceof Error ? err.message : 'Ошибка запуска скачивания.',
      }));
    }
  };

  const primaryFrameUrl = selectedFrameUrls[0] || frames[0]?.url || '';

  useEffect(() => {
    const raw = primaryFrameUrl.trim();
    if (!raw) return;
    const isLocalFrame =
      raw.startsWith('/api/uploads/') ||
      /localhost|127\.0\.0\.1/i.test(raw);
    if (!isLocalFrame) return;

    let cancelled = false;
    apiClient
      .getVisualSearchLinks(raw)
      .then((res) => {
        if (!cancelled && Array.isArray(res.links) && res.links.length > 0) {
          setFreeVisualLinks(res.links);
        }
      })
      .catch(() => {
        // Keep client fallback links on network error
      });

    return () => {
      cancelled = true;
    };
  }, [primaryFrameUrl]);

  const persistCurrentDraft = useCallback(
    async (override?: Partial<HistoryItem>) => {
      const urlVal = override?.inputUrl ?? inputUrl;
      const vidUrlVal = override?.videoUrl ?? videoUrl;
      const descVal = override?.description ?? description;
      if (!urlVal.trim() && !vidUrlVal.trim() && !descVal.trim()) {
        return;
      }
      try {
        const res = await apiClient.saveHistory({
          id: activeHistoryId,
          inputUrl: urlVal,
          topicOrTimestamp: override?.topicOrTimestamp ?? topicOrTimestamp,
          itemTitle: override?.itemTitle ?? itemTitle,
          description: descVal,
          videoUrl: vidUrlVal,
          isOriginalSource: override?.isOriginalSource ?? isOriginalSource,
          credit: override?.credit ?? credit,
          subscribers: override?.subscribers ?? subscribers,
          selectedFrameUrl: override?.selectedFrameUrl ?? primaryFrameUrl,
          frames: override?.frames ?? frames,
          exportedDocUrl: override?.exportedDocUrl,
        });
        setActiveHistoryId(res.item.id);
        setHistoryItems((prev) => [
          res.item,
          ...prev.filter((i) => i.id !== res.item.id),
        ]);
      } catch {
        // Non-blocking auto-save
      }
    },
    [
      activeHistoryId,
      inputUrl,
      topicOrTimestamp,
      itemTitle,
      description,
      videoUrl,
      isOriginalSource,
      credit,
      subscribers,
      primaryFrameUrl,
      frames,
    ]
  );

  useEffect(() => {
    if (!inputUrl.trim() && !videoUrl.trim() && !description.trim()) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      persistCurrentDraft();
    }, 1500);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    inputUrl,
    topicOrTimestamp,
    itemTitle,
    description,
    videoUrl,
    isOriginalSource,
    credit,
    subscribers,
    primaryFrameUrl,
    frames,
    persistCurrentDraft,
  ]);

  const handleRestoreHistoryItem = (item: HistoryItem) => {
    setActiveHistoryId(item.id);
    setInputUrl(item.inputUrl);
    setTopicOrTimestamp(item.topicOrTimestamp);
    setItemTitle(item.itemTitle);
    setDescription(item.description);
    setVideoUrl(item.videoUrl);
    setIsOriginalSource(item.isOriginalSource);
    setCredit(item.credit);
    setSubscribers(item.subscribers);
    setFrames(item.frames || []);
    const restoredFrame = item.selectedFrameUrl || item.frames?.[0]?.url || '';
    setSelectedFrameUrls(restoredFrame ? [restoredFrame] : []);
    if (item.exportedDocUrl) {
      setLastExportedDocUrl(item.exportedDocUrl);
    }
    setNotice({
      type: 'success',
      text: 'Черновик восстановлен из истории поисков.',
    });
  };

  const handleDeleteHistoryItem = async (id: string) => {
    try {
      await apiClient.deleteHistoryItem(id);
      setHistoryItems((prev) => prev.filter((i) => i.id !== id));
      if (activeHistoryId === id) setActiveHistoryId(undefined);
    } catch {
      // ignore
    }
  };

  const handleClearHistory = async () => {
    try {
      await apiClient.clearHistory();
      setHistoryItems([]);
      setActiveHistoryId(undefined);
    } catch {
      // ignore
    }
  };

  const handleStopApp = async () => {
    await persistCurrentDraft();
    try {
      await apiClient.shutdownApp();
    } catch {
      // Server closes connection immediately
    }
    setIsStopped(true);
  };

  const handleConnectGoogle = async () => {
    try {
      const { authUrl } = await apiClient.getGoogleAuthUrl();
      window.location.href = authUrl;
    } catch (err) {
      setNotice({
        type: 'warning',
        text:
          err instanceof Error
            ? err.message
            : 'Сначала укажите Google OAuth Client ID и Secret в Настройках.',
      });
      setIsSettingsOpen(true);
    }
  };

  const handleDisconnectGoogle = async () => {
    try {
      const res = await apiClient.logoutGoogle();
      setHealth((prev) => (prev ? { ...prev, googleConnected: false } : prev));
      setNotice({ type: 'success', text: res.message });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Ошибка отключения аккаунта Google.',
      });
    }
  };

  const handleToggleSelectFrame = (url: string) => {
    setSelectedFrameUrls((prev) => {
      if (prev.includes(url)) {
        return prev.filter((u) => u !== url);
      }
      if (prev.length >= 2) {
        return [prev[1], url];
      }
      return [...prev, url];
    });
  };

  const handleRemoveFrame = (id: string) => {
    const target = frames.find((f) => f.id === id);
    const nextFrames = frames.filter((f) => f.id !== id);
    setFrames(nextFrames);
    if (target) {
      setSelectedFrameUrls((prev) => prev.filter((u) => u !== target.url));
    }
  };

  const handleResetWorkspace = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setInputUrl('');
    setTopicOrTimestamp('');
    setProductNameQuery('');
    setIsAnalyzing(false);
    setAnalysis(null);
    setFrames([]);
    setSelectedFrameUrls([]);
    setIsUploadingFrame(false);
    setIsCapturingFrame(false);
    setOriginSources([]);
    setFreeVisualLinks([]);
    setIsSearchingOrigin(false);
    setHasSearchedOrigin(false);
    setActiveOriginUrl('');
    setActiveOriginTitle('');
    setSelectedOriginUrls([]);
    setAdditionalSources([]);
    setItemTitle(`${nextItemNumber}) `);
    setDescription('');
    setVideoUrl('');
    setIsOriginalSource(false);
    setCredit('');
    setSubscribers('');
    setIsGeneratingDesc(false);
    setLastExportedMessage('');
    setActiveHistoryId(undefined);
    setNotice({
      type: 'success',
      text: 'Страница, плеер и поля сброшены в исходное состояние.',
    });
  }, [nextItemNumber]);

  // Mode 1: By Video URL
  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim()) return;

    setIsAnalyzing(true);
    setNotice(null);
    setOriginSources([]);
    setFreeVisualLinks([]);
    setHasSearchedOrigin(false);
    setActiveOriginUrl('');
    setActiveOriginTitle('');
    setSelectedOriginUrls([]);
    setAdditionalSources([]);
    setLastExportedMessage('');
    setActiveHistoryId(undefined);

    try {
      const res = await apiClient.analyzeVideo(inputUrl.trim(), topicOrTimestamp.trim());
      setAnalysis(res);
      const topFrames = res.frames.slice(0, 4);
      setFrames(topFrames);
      const firstFrame = topFrames[0]?.url || '';
      setSelectedFrameUrls(firstFrame ? [firstFrame] : []);

      const effectiveTopicOrTimecode =
        topicOrTimestamp.trim() || res.parsed.formattedTimestamp || '';
      if (!topicOrTimestamp.trim() && res.parsed.formattedTimestamp) {
        setTopicOrTimestamp(res.parsed.formattedTimestamp);
      }

      const cleanTitle = res.parsed.topicHint || res.title || 'Новый продукт';
      const nextTitle = `${nextItemNumber}) ${cleanTitle}`;
      setItemTitle(nextTitle);
      setDescription('');
      setVideoUrl(res.parsed.timestampedUrl);
      setIsOriginalSource(false);
      setCredit(res.credit);
      setSubscribers(res.subscribersFormatted || '');

      if (res.warnings.length > 0) {
        setNotice({ type: 'warning', text: res.warnings[0] });
      }

      const saved = await apiClient
        .saveHistory({
          inputUrl: inputUrl.trim(),
          topicOrTimestamp: effectiveTopicOrTimecode,
          itemTitle: nextTitle,
          description: '',
          videoUrl: res.parsed.timestampedUrl,
          isOriginalSource: false,
          credit: res.credit,
          subscribers: res.subscribersFormatted || '',
          selectedFrameUrl: firstFrame,
          frames: topFrames,
        })
        .catch(() => null);
      if (saved?.item) {
        setActiveHistoryId(saved.item.id);
        setHistoryItems((prev) => [
          saved.item,
          ...prev.filter((i) => i.id !== saved.item.id),
        ]);
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Не удалось проанализировать ссылку.',
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Manual Origin Search (triggered by button in OriginResults)
  const handleFindOrigin = async () => {
    const cleanItemTitle = itemTitle.replace(/^\d+\)\s*/, '').trim();
    const queryHint =
      productNameQuery.trim() ||
      analysis?.parsed.topicHint ||
      analysis?.title ||
      cleanItemTitle;

    if (!primaryFrameUrl && !queryHint) {
      setNotice({
        type: 'warning',
        text: 'Сначала вставьте ссылку и нажмите «Анализировать», загрузите скриншот или введите название.',
      });
      return;
    }

    setIsSearchingOrigin(true);
    setNotice(null);
    try {
      const originRes = await apiClient.findOrigin(
        primaryFrameUrl || '',
        queryHint || undefined,
        analysis?.description,
        {
          videoUrl: analysis?.parsed.originalUrl || inputUrl.trim() || undefined,
          videoTitle: analysis?.title || cleanItemTitle || undefined,
          timestampSeconds: analysis?.parsed.timestampSeconds,
          formattedTimestamp: analysis?.parsed.formattedTimestamp,
        }
      );
      setOriginSources(originRes.sources);
      setFreeVisualLinks(originRes.freeVisualLinks || []);
      setHasSearchedOrigin(true);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Не удалось выполнить поиск первоисточников.',
      });
    } finally {
      setIsSearchingOrigin(false);
    }
  };

  // Mode 2: Prepare item from 1-4 Screenshots (origin search & AI description remain manual)
  const handleSearchByScreenshots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (frames.length === 0) {
      setNotice({
        type: 'warning',
        text: 'Сначала загрузите 1–4 скриншота продукта ниже.',
      });
      return;
    }

    setNotice(null);
    setOriginSources([]);
    setFreeVisualLinks([]);
    setHasSearchedOrigin(false);
    setActiveOriginUrl('');
    setActiveOriginTitle('');
    setSelectedOriginUrls([]);
    setAdditionalSources([]);
    setDescription('');

    const hint = productNameQuery.trim() || itemTitle.replace(/^\d+\)\s*/, '').trim();
    if (hint) {
      setItemTitle(`${nextItemNumber}) ${hint}`);
    }

    setNotice({
      type: 'success',
      text: 'Скриншоты готовы. Нажмите «Найти первоисточник» или «Сгенерировать описание ИИ» при необходимости.',
    });
  };

  // Mode 3: Prepare item from Product Name (origin search & AI description remain manual)
  const handleSearchByName = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = productNameQuery.trim();
    if (!q) return;

    setNotice(null);
    setOriginSources([]);
    setFreeVisualLinks([]);
    setHasSearchedOrigin(false);
    setActiveOriginUrl('');
    setActiveOriginTitle(q);
    setSelectedOriginUrls([]);
    setAdditionalSources([]);
    setDescription('');
    setItemTitle(`${nextItemNumber}) ${q}`);

    setNotice({
      type: 'success',
      text: `Название «${q}» подставлено в карточку. Нажмите «Найти первоисточник» или «Сгенерировать описание ИИ» при необходимости.`,
    });
  };

  const handleUploadFiles = useCallback(async (fileList: FileList) => {
    const filesToProcess = Array.from(fileList).slice(0, 4);
    if (filesToProcess.length === 0) return;

    setIsUploadingFrame(true);
    setNotice(null);
    try {
      const uploadedFrames: CandidateFrame[] = [];
      for (const file of filesToProcess) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
          reader.readAsDataURL(file);
        });
        const res = await apiClient.uploadCustomFrame(file.name, dataUrl);
        uploadedFrames.push(res.frame);
      }

      setFrames((prev) => [...uploadedFrames, ...prev].slice(0, 4));
      setSelectedFrameUrls((prev) => {
        if (prev.length >= 2) return prev;
        const needed = 2 - prev.length;
        const additions = uploadedFrames.slice(0, needed).map((f) => f.url);
        return [...prev, ...additions];
      });
      setNotice({
        type: 'success',
        text: `Загружено скриншотов: ${uploadedFrames.length}.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Ошибка загрузки скриншота.',
      });
    } finally {
      setIsUploadingFrame(false);
    }
  }, []);

  const handleCaptureCleanFrame = useCallback(
    async (pausedTimestampSeconds?: number) => {
      setIsCapturingFrame(true);
      setNotice(null);
      try {
        const targetSec =
          typeof pausedTimestampSeconds === 'number'
            ? pausedTimestampSeconds
            : analysis?.parsed.timestampSeconds ?? 0;
        const res = await apiClient.captureFrame({
          videoId:
            analysis?.parsed.platform === 'youtube' ? analysis.parsed.videoId : undefined,
          videoUrl: analysis?.parsed.normalizedUrl || inputUrl.trim() || undefined,
          timestampSeconds: targetSec,
        });
        const capturedFrame = res.frame;
        setFrames((prev) => [capturedFrame, ...prev].slice(0, 4));
        setSelectedFrameUrls((prev) =>
          prev.length < 2 ? [...prev, capturedFrame.url] : [capturedFrame.url, prev[1]]
        );
        setNotice({
          type: 'success',
          text: 'Чистый кадр захвачен с текущей паузы без интерфейса плеера и добавлен в сетку.',
        });
      } catch (err) {
        setNotice({
          type: 'error',
          text: err instanceof Error ? err.message : 'Не удалось захватить кадр.',
        });
      } finally {
        setIsCapturingFrame(false);
      }
    },
    [analysis, inputUrl]
  );

  const handleUseOriginSource = async (source: RankedOriginSource) => {
    const alreadyIndex = selectedOriginUrls.indexOf(source.url);

    // Toggle OFF if already selected
    if (alreadyIndex !== -1) {
      const nextUrls = selectedOriginUrls.filter((u) => u !== source.url);
      setSelectedOriginUrls(nextUrls);

      if (alreadyIndex === 0) {
        if (additionalSources.length > 0) {
          const [promoted, ...rest] = additionalSources;
          setAdditionalSources(rest);
          setActiveOriginUrl(promoted.url);
          setActiveOriginTitle(promoted.title || '');
          setVideoUrl(promoted.url);
          setIsOriginalSource(promoted.isOriginalSource);
          setCredit(promoted.credit);
          setSubscribers(promoted.subscribers);
        } else {
          setActiveOriginUrl('');
          setActiveOriginTitle('');
        }
      } else {
        setAdditionalSources((prev) => prev.filter((s) => s.url !== source.url));
      }

      setNotice({
        type: 'success',
        text: `Источник ${source.credit} убран из выбранных.`,
      });
      return;
    }

    // Toggle ON as additional source (#2, #3, ...) without overwriting primary player/source
    if (selectedOriginUrls.length > 0) {
      setSelectedOriginUrls((prev) => [...prev, source.url]);
      setAdditionalSources((prev) => [
        ...prev,
        {
          url: source.url,
          isOriginalSource: true,
          credit: source.credit,
          subscribers: source.subscribersFormatted || '',
          title: source.title,
        },
      ]);
      setNotice({
        type: 'success',
        text: `Дополнительный источник ${source.credit} добавлен в итоговый блок.`,
      });
      return;
    }

    // First selected source: populate primary fields AND load into top player
    setSelectedOriginUrls([source.url]);
    setActiveOriginUrl(source.url);
    setActiveOriginTitle(source.title);
    setVideoUrl(source.url);
    setIsOriginalSource(true);
    setCredit(source.credit);
    if (source.subscribersFormatted) {
      setSubscribers(source.subscribersFormatted);
    }

    // Load selected video source into the top bar & player for frame/thumbnail selection
    setInputUrl(source.url);
    setSearchMode('url');

    const isVideoPlatform =
      /youtube\.com|youtu\.be|tiktok\.com|instagram\.com|vimeo\.com|facebook\.com|fb\.watch/i.test(
        source.url
      );

    if (isVideoPlatform) {
      setIsAnalyzing(true);
      try {
        const data = await apiClient.analyzeVideo(source.url);
        setAnalysis(data);
        setFrames(data.frames.slice(0, 4));
        if (data.frames[0]) {
          setSelectedFrameUrls([data.frames[0].url]);
        }
        if (data.subscribersFormatted && !source.subscribersFormatted) {
          setSubscribers(data.subscribersFormatted);
        }
        setNotice({
          type: 'success',
          text: `Источник ${source.credit} выбран и загружен в плеер для выбора превью.`,
        });
      } catch {
        setNotice({
          type: 'success',
          text: `Выбран источник ${source.credit} — поля ссылки (с пометкой «- ориг») и автора обновлены.`,
        });
      } finally {
        setIsAnalyzing(false);
      }
    } else {
      setNotice({
        type: 'success',
        text: `Выбран источник ${source.credit} — поля ссылки (с пометкой «- ориг») и автора обновлены.`,
      });
    }
  };

  const handleUpdateAdditionalSource = (
    index: number,
    patch: Partial<OriginSourceEntry>
  ) => {
    setAdditionalSources((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveAdditionalSource = (index: number) => {
    const removed = additionalSources[index];
    setAdditionalSources((prev) => prev.filter((_, idx) => idx !== index));
    if (removed) {
      setSelectedOriginUrls((prev) => prev.filter((u) => u !== removed.url));
    }
  };

  const handleGenerateDescription = async () => {
    setIsGeneratingDesc(true);
    setNotice(null);
    try {
      const res = await apiClient.generateDescription({
        videoUrl: analysis?.parsed.originalUrl || inputUrl.trim() || undefined,
        timestampSeconds: analysis?.parsed.timestampSeconds,
        videoTitle: analysis?.title || productNameQuery || itemTitle,
        videoDescription: analysis?.description,
        topicHint: productNameQuery || analysis?.parsed.topicHint || topicOrTimestamp,
        originTitle: activeOriginTitle,
        creatorCredit: credit,
        selectedFrameUrl: primaryFrameUrl || undefined,
        selectedFrameUrls: frames.slice(0, 4).map((f) => f.url),
      });
      setDescription(res.description);
      if (res.fallbackNotice) {
        setNotice({ type: 'warning', text: res.fallbackNotice });
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Не удалось сгенерировать описание.',
      });
    } finally {
      setIsGeneratingDesc(false);
    }
  };

  const handleCreateNewDoc = async () => {
    if (!health?.googleConnected) {
      setNotice({
        type: 'warning',
        text: 'Сначала подключите аккаунт в Настройках.',
      });
      return;
    }

    setIsCreatingDoc(true);
    setNotice(null);
    try {
      const res = await apiClient.createGoogleDoc();
      setTargetDocId(res.documentUrl);
      setLastExportedDocUrl(res.documentUrl);
      setLastExportedMessage(res.message);
      setNotice({ type: 'success', text: res.message });
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Не удалось создать Google Документ.',
      });
    } finally {
      setIsCreatingDoc(false);
    }
  };

  const handleExportToGoogleDoc = async () => {
    if (!health?.googleConnected) {
      setNotice({
        type: 'warning',
        text: 'Google не подключен — используйте кнопку «Копировать текст» справа или подключите Google в Настройках.',
      });
      return;
    }

    setIsExporting(true);
    setNotice(null);
    try {
      const res = await apiClient.exportToGoogleDoc({
        docIdOrUrl: targetDocId.trim() || undefined,
        itemTitle,
        description,
        videoUrl,
        isOriginalSource,
        credit,
        subscribers,
        sources: [
          {
            videoUrl,
            isOriginalSource,
            credit,
            subscribers,
          },
          ...additionalSources.map((s) => ({
            videoUrl: s.url,
            isOriginalSource: s.isOriginalSource,
            credit: s.credit,
            subscribers: s.subscribers,
          })),
        ],
        selectedFrameUrl: selectedFrameUrls[0] || undefined,
        selectedFrameUrls: selectedFrameUrls.slice(0, 2),
      });

      await persistCurrentDraft({ exportedDocUrl: res.documentUrl });
      setTargetDocId(res.documentUrl);
      setLastExportedDocUrl(res.documentUrl);
      setLastExportedMessage(res.message);
      setNextItemNumber(res.nextSuggestedNumber);
      setItemTitle(`${res.nextSuggestedNumber}) `);
      setNotice({ type: 'success', text: res.message });
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Не удалось добавить запись в Google Документ.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  if (isStopped) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas p-6">
        <div className="vt-panel max-w-md p-8 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Power className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-ink">VideoTurtle остановлен</h1>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Сервер и контейнер корректно завершили работу, а последний черновик сохранён в истории. Вы можете закрыть эту вкладку.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        health={health}
        historyItems={historyItems}
        mascot={mascot}
        t={t}
        isCheckingUpdates={isCheckingUpdates}
        onCheckUpdates={handleCheckUpdates}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onRestoreHistory={handleRestoreHistoryItem}
        onDeleteHistory={handleDeleteHistoryItem}
        onClearHistory={handleClearHistory}
        onOpenPatchNotes={() => setIsPatchNotesOpen(true)}
        onOpenHelp={(tab = 'quickstart') => {
          setHelpTab(tab);
          setIsHelpOpen(true);
        }}
        onResetWorkspace={handleResetWorkspace}
        onConnectGoogle={handleConnectGoogle}
        onDisconnectGoogle={handleDisconnectGoogle}
        onStopApp={handleStopApp}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6">
        {theme === 'azerbaijan' && (
          <div
            id="azerbaijan-portrait-banner"
            className="vt-panel overflow-hidden p-3 sm:p-4"
          >
            <div className="mb-2.5 flex h-2 w-full overflow-hidden rounded-full shadow-inner">
              <span className="flex-1 bg-[#00B5E2]" />
              <span className="flex-1 bg-[#EF3340]" />
              <span className="flex-1 bg-[#509E2F]" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={ilhamAliyevPortrait}
                  alt="Ильхам Алиев"
                  className="h-16 w-12 rounded-xl border-2 border-[#fbbf24] object-cover shadow-md"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#fbbf24] tracking-wide">
                    <span>🇦🇿 BAKU WINAMP EDITION • АЗЕРБАЙДЖАН</span>
                    <span className="inline-flex h-3.5 items-end gap-0.5 rounded bg-black/40 px-1.5 py-0.5" aria-hidden="true">
                      <span className="w-1 h-full bg-[#00B5E2] animate-az-eq" style={{ animationDelay: '0ms' }} />
                      <span className="w-1 h-full bg-[#EF3340] animate-az-eq" style={{ animationDelay: '150ms' }} />
                      <span className="w-1 h-full bg-[#509E2F] animate-az-eq" style={{ animationDelay: '300ms' }} />
                      <span className="w-1 h-full bg-[#fbbf24] animate-az-eq" style={{ animationDelay: '450ms' }} />
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Полный скин в цветах триколора и золота Баку с официальными портретами Ильхама Алиева
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <img
                  src={ilhamAliyevPortrait}
                  alt="Портрет Ильхама Алиева — Баку"
                  className="h-14 w-11 rounded-xl border-2 border-[#00B5E2] object-cover shadow-md"
                />
                <img
                  src={ilhamAliyevPortrait}
                  alt="Портрет Ильхама Алиева — Парадный"
                  className="h-14 w-11 rounded-xl border-2 border-[#EF3340] object-cover shadow-md"
                />
                <img
                  src={ilhamAliyevPortrait}
                  alt="Портрет Ильхама Алиева — Резиденция"
                  className="h-14 w-11 rounded-xl border-2 border-[#509E2F] object-cover shadow-md"
                />
              </div>
            </div>
          </div>
        )}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed top-16 right-4 z-50 flex max-w-sm items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-elevated animate-toast-in ${
              notice.type === 'success'
                ? 'border-brand-200 bg-brand-50 text-brand-900'
                : notice.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <div className="flex items-start gap-2">
              {notice.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              ) : (
                <AlertTriangle
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    notice.type === 'warning' ? 'text-amber-600' : 'text-red-600'
                  }`}
                />
              )}
              <div className="space-y-1.5">
                <span className="block">{notice.text}</span>
                {notice.type === 'error' && (
                  <button
                    id="btn-copy-error-logs"
                    type="button"
                    onClick={async () => {
                      const report = formatErrorLogsForCopy(notice.text, health?.version);
                      try {
                        await navigator.clipboard?.writeText(report);
                        setCopiedErrorLogs(true);
                        setTimeout(() => setCopiedErrorLogs(false), 2000);
                      } catch {
                        // clipboard unavailable
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-red-800 hover:bg-red-100"
                  >
                    {copiedErrorLogs ? (
                      <>
                        <Check className="h-3 w-3 text-brand-600" />
                        <span>Логи скопированы!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Скопировать логи</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Скрыть уведомление"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <AnalyzeBar
          mode={searchMode}
          url={inputUrl}
          topicOrTimestamp={topicOrTimestamp}
          productNameQuery={productNameQuery}
          isAnalyzing={isAnalyzing}
          hasScreenshots={frames.length > 0}
          frames={frames}
          isUploading={isUploadingFrame}
          t={t}
          onModeChange={(nextMode) => {
            setSearchMode(nextMode);
            if (nextMode === 'screenshots' && !inputUrl.trim()) {
              setAnalysis(null);
            }
          }}
          onUrlChange={(nextUrl) => {
            setInputUrl(nextUrl);
            if (!nextUrl.trim()) {
              setAnalysis(null);
              setOriginSources([]);
              setFreeVisualLinks([]);
              setHasSearchedOrigin(false);
              setActiveOriginUrl('');
              setActiveOriginTitle('');
              setVideoUrl('');
            }
          }}
          onTopicChange={setTopicOrTimestamp}
          onProductNameChange={setProductNameQuery}
          onUploadFiles={handleUploadFiles}
          onRemoveFrame={handleRemoveFrame}
          onAnalyze={handleAnalyze}
          onSearchByScreenshots={handleSearchByScreenshots}
          onSearchByName={handleSearchByName}
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-7">
            <FrameSelector
              frames={frames}
              selectedFrameUrls={selectedFrameUrls}
              youtubeVideoId={
                searchMode === 'url' && analysis?.parsed.platform === 'youtube'
                  ? analysis.parsed.videoId
                  : undefined
              }
              vimeoVideoId={
                searchMode === 'url' && analysis?.parsed.platform === 'vimeo'
                  ? analysis.parsed.videoId
                  : undefined
              }
              videoUrl={
                searchMode === 'url'
                  ? analysis?.parsed.normalizedUrl || inputUrl.trim() || undefined
                  : undefined
              }
              urlTimestampSeconds={parseClientTimestampSeconds(
                topicOrTimestamp,
                inputUrl,
                analysis?.parsed.timestampSeconds
              )}
              urlFormattedTimestamp={analysis?.parsed.formattedTimestamp}
              isUploading={isUploadingFrame}
              isCapturing={isCapturingFrame}
              isGeneratingDesc={isGeneratingDesc}
              onToggleSelectFrame={handleToggleSelectFrame}
              onRemoveFrame={handleRemoveFrame}
              onUploadFiles={handleUploadFiles}
              onCaptureCleanFrame={handleCaptureCleanFrame}
              onGenerateDescription={handleGenerateDescription}
              onResetPlayer={() => {
                setAnalysis(null);
                setInputUrl('');
                setFrames([]);
                setSelectedFrameUrls([]);
              }}
            />

            <OriginResults
              sources={originSources}
              freeVisualLinks={
                freeVisualLinks.length > 0
                  ? freeVisualLinks
                  : primaryFrameUrl
                    ? buildClientVisualSearchLinks(primaryFrameUrl)
                    : []
              }
              confirmedTitle={activeOriginTitle || analysis?.title}
              isSearching={isSearchingOrigin}
              hasSearched={hasSearchedOrigin}
              canFindOrigin={Boolean(
                primaryFrameUrl ||
                  analysis?.title ||
                  productNameQuery.trim() ||
                  itemTitle.replace(/^\d+\)\s*/, '').trim()
              )}
              activeSourceUrl={activeOriginUrl}
              selectedSourceUrls={selectedOriginUrls}
              onUseSource={handleUseOriginSource}
              onFindOrigin={handleFindOrigin}
              onClearSources={() => {
                setOriginSources([]);
                setFreeVisualLinks([]);
                setHasSearchedOrigin(false);
                setActiveOriginUrl('');
                setActiveOriginTitle('');
                setSelectedOriginUrls([]);
                setAdditionalSources([]);
              }}
              onApplyCustomSource={(customUrl, customCredit) => {
                const cleanUrl = customUrl.trim();
                if (!cleanUrl) return;
                let domain = cleanUrl;
                try {
                  domain = new URL(/^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`).hostname.replace(/^www\./, '');
                } catch {
                  // ignore
                }
                const derivedCredit = customCredit || `credit: @${domain.split('.')[0]} / ${domain}`;
                if (!videoUrl) {
                  setVideoUrl(cleanUrl);
                  setCredit(derivedCredit);
                  setIsOriginalSource(true);
                  setActiveOriginUrl(cleanUrl);
                } else {
                  setAdditionalSources((prev) => [
                    ...prev,
                    {
                      url: cleanUrl,
                      isOriginalSource: true,
                      credit: derivedCredit,
                      subscribers: '',
                    },
                  ]);
                }
                setNotice({
                  type: 'success',
                  text: `Свой источник добавлен: ${cleanUrl}`,
                });
              }}
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            <EntryEditor
              itemTitle={itemTitle}
              description={description}
              videoUrl={videoUrl}
              isOriginalSource={isOriginalSource}
              credit={credit}
              subscribers={subscribers}
              additionalSources={additionalSources}
              selectedFrameUrls={selectedFrameUrls}
              isGeneratingDesc={isGeneratingDesc}
              docFormatting={docFormatting}
              onItemTitleChange={setItemTitle}
              onDescriptionChange={setDescription}
              onVideoUrlChange={setVideoUrl}
              onIsOriginalChange={setIsOriginalSource}
              onCreditChange={setCredit}
              onSubscribersChange={setSubscribers}
              onUpdateAdditionalSource={handleUpdateAdditionalSource}
              onRemoveAdditionalSource={handleRemoveAdditionalSource}
              onRegenerateDescription={handleGenerateDescription}
            />

            <GoogleDocExport
              docIdOrUrl={targetDocId}
              googleConnected={Boolean(health?.googleConnected)}
              oauthConfigured={Boolean(health?.configuredKeys.googleOAuth)}
              isCreatingDoc={isCreatingDoc}
              isExporting={isExporting}
              canExport={Boolean(itemTitle.trim() && videoUrl.trim())}
              itemTitle={itemTitle}
              description={description}
              videoUrl={videoUrl}
              isOriginalSource={isOriginalSource}
              credit={credit}
              subscribers={subscribers}
              additionalSources={additionalSources}
              docFormatting={docFormatting}
              lastExportedDocUrl={lastExportedDocUrl}
              lastExportedMessage={lastExportedMessage}
              onDocIdChange={setTargetDocId}
              onCreateNewDoc={handleCreateNewDoc}
              onExport={handleExportToGoogleDoc}
              onConnectGoogle={handleConnectGoogle}
              onOpenSettings={() => setIsSettingsOpen(true)}
            />
          </div>
        </div>
      </main>

      <Suspense fallback={null}>
        {isSettingsOpen && (
          <SettingsDrawer
            isOpen={isSettingsOpen}
            initialSettings={
              settings
                ? {
                    ...settings,
                    theme,
                    mascot,
                    language,
                    cursorDefault,
                    cursorPointer,
                    uiScale,
                    docFormatting,
                  }
                : null
            }
            defaultPrompt={defaultPrompt}
            oauthRedirectUri={oauthRedirectUri}
            t={t}
            onClose={() => setIsSettingsOpen(false)}
            onPreviewAppearance={(patch) => {
              if (patch.theme) setTheme(patch.theme);
              if (patch.mascot) setMascot(patch.mascot);
              if (patch.language) setLanguage(patch.language);
              if (patch.cursorDefault) setCursorDefault(patch.cursorDefault);
              if (patch.cursorPointer) setCursorPointer(patch.cursorPointer);
              if (typeof patch.uiScale === 'number') setUiScale(patch.uiScale);
              if (patch.docFormatting) setDocFormatting(patch.docFormatting);
              writeAppearanceCache(patch);
            }}
            onSaved={(updated) => {
              setSettings(updated);
              if (updated.theme) setTheme(updated.theme);
              if (updated.mascot) setMascot(updated.mascot);
              if (updated.language) setLanguage(updated.language);
              if (updated.cursorDefault) setCursorDefault(updated.cursorDefault);
              if (updated.cursorPointer) setCursorPointer(updated.cursorPointer);
              if (typeof updated.uiScale === 'number') setUiScale(updated.uiScale);
              if (updated.docFormatting) setDocFormatting(updated.docFormatting);
              writeAppearanceCache({
                theme: updated.theme,
                mascot: updated.mascot,
                language: updated.language,
                cursorDefault: updated.cursorDefault,
                cursorPointer: updated.cursorPointer,
                uiScale: updated.uiScale,
                docFormatting: updated.docFormatting,
              });
              if (updated.defaultGoogleDocId && !targetDocId) {
                setTargetDocId(updated.defaultGoogleDocId);
              }
            }}
          />
        )}

        {isHelpOpen && (
          <HelpModal
            isOpen={isHelpOpen}
            initialTab={helpTab}
            onClose={() => setIsHelpOpen(false)}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        )}

        {isPatchNotesOpen && (
          <PatchNotesModal
            isOpen={isPatchNotesOpen}
            currentVersion={health?.version || '1.1.0'}
            onClose={() => {
              setIsPatchNotesOpen(false);
              if (health?.version) {
                try {
                  window.localStorage.setItem('videoturtle_seen_version', health.version);
                } catch {
                  // ignore
                }
              }
            }}
          />
        )}

        {isHotkeysOpen && (
          <HotkeysModal
            isOpen={isHotkeysOpen}
            onClose={() => setIsHotkeysOpen(false)}
          />
        )}
      </Suspense>

      {health?.updateAvailable && health.latestVersion && !updateDismissed && (
        <UpdateTurtleBanner
          latestVersion={health.latestVersion}
          releaseUrl={health.releaseUrl}
          releaseNotes={health.releaseNotes}
          updateStatus={updateStatus}
          mascot={mascot}
          t={t}
          instant={instantUpdateBanner}
          onDownload={handleDownloadUpdate}
          onInstall={handleInstallUpdate}
          onDismiss={() => setUpdateDismissed(true)}
        />
      )}
    </div>
  );
};

export default App;
