import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Power, X } from 'lucide-react';
import { apiClient } from './api/client';
import { Header } from './components/Header';
import { AnalyzeBar } from './components/AnalyzeBar';
import { FrameSelector } from './components/FrameSelector';
import { OriginResults } from './components/OriginResults';
import { EntryEditor } from './components/EntryEditor';
import { GoogleDocExport } from './components/GoogleDocExport';
import { SettingsDrawer } from './components/SettingsDrawer';
import { HistoryDrawer } from './components/HistoryDrawer';
import { HelpModal, HelpTab } from './components/HelpModal';
import { PatchNotesModal } from './components/PatchNotesModal';
import type {
  AppSettings,
  CandidateFrame,
  FreeReverseSearchLink,
  HealthResponse,
  HistoryItem,
  RankedOriginSource,
  VideoAnalysisResult,
} from './types';

interface ToastNotice {
  type: 'success' | 'error' | 'warning';
  text: string;
}

export const App: React.FC = () => {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [defaultPrompt, setDefaultPrompt] = useState('');
  const [oauthRedirectUri, setOauthRedirectUri] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isPatchNotesOpen, setIsPatchNotesOpen] = useState(false);
  const [helpTab, setHelpTab] = useState<HelpTab>('quickstart');
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [isStopped, setIsStopped] = useState(false);

  // History & active draft tracking
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);
  const [activeHistoryId, setActiveHistoryId] = useState<string | undefined>(undefined);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [inputUrl, setInputUrl] = useState('');
  const [topicOrTimestamp, setTopicOrTimestamp] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<VideoAnalysisResult | null>(null);
  const [frames, setFrames] = useState<CandidateFrame[]>([]);
  const [selectedFrameUrl, setSelectedFrameUrl] = useState('');
  const [isUploadingFrame, setIsUploadingFrame] = useState(false);

  const [originSources, setOriginSources] = useState<RankedOriginSource[]>([]);
  const [freeVisualLinks, setFreeVisualLinks] = useState<FreeReverseSearchLink[]>([]);
  const [isSearchingOrigin, setIsSearchingOrigin] = useState(false);
  const [hasSearchedOrigin, setHasSearchedOrigin] = useState(false);
  const [activeOriginUrl, setActiveOriginUrl] = useState('');
  const [activeOriginTitle, setActiveOriginTitle] = useState('');

  const [nextItemNumber, setNextItemNumber] = useState(1);
  const [itemTitle, setItemTitle] = useState('1) ');
  const [description, setDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [isOriginalSource, setIsOriginalSource] = useState(false);
  const [credit, setCredit] = useState('');
  const [subscribers, setSubscribers] = useState('');
  const [isGeneratingDesc, setIsGeneratingDesc] = useState(false);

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

  // Persist current draft to history (debounced) whenever meaningful research data exists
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
          selectedFrameUrl: override?.selectedFrameUrl ?? selectedFrameUrl,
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
      selectedFrameUrl,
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
    selectedFrameUrl,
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
    setSelectedFrameUrl(item.selectedFrameUrl || item.frames?.[0]?.url || '');
    if (item.exportedDocUrl) {
      setLastExportedDocUrl(item.exportedDocUrl);
    }
    setNotice({
      type: 'success',
      text: 'Черновик восстановлен из истории.',
    });
  };

  const handleDeleteHistoryItem = async (id: string) => {
    try {
      await apiClient.deleteHistoryItem(id);
      setHistoryItems((prev) => prev.filter((i) => i.id !== id));
      if (activeHistoryId === id) {
        setActiveHistoryId(undefined);
      }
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
      // Server may close connection immediately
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
    setLastExportedMessage('');
    setActiveHistoryId(undefined);

    try {
      const res = await apiClient.analyzeVideo(inputUrl.trim(), topicOrTimestamp.trim());
      setAnalysis(res);
      setFrames(res.frames);
      const firstFrame = res.frames[0]?.url || '';
      setSelectedFrameUrl(firstFrame);

      // Automatically surface URL-extracted timecode in the topic/timecode field if empty
      const effectiveTopicOrTimecode =
        topicOrTimestamp.trim() || res.parsed.formattedTimestamp || '';
      if (!topicOrTimestamp.trim() && res.parsed.formattedTimestamp) {
        setTopicOrTimestamp(res.parsed.formattedTimestamp);
      }

      const cleanTitle = res.parsed.topicHint || res.title || 'Новый продукт';
      const nextTitle = `${nextItemNumber}) ${cleanTitle}`;
      setItemTitle(nextTitle);
      setVideoUrl(res.parsed.timestampedUrl);
      setIsOriginalSource(false);
      setCredit(res.credit);
      setSubscribers(res.subscribersFormatted || '');

      if (res.warnings.length > 0) {
        setNotice({ type: 'warning', text: res.warnings[0] });
      }

      // Save immediately to history
      const saved = await apiClient.saveHistory({
        inputUrl: inputUrl.trim(),
        topicOrTimestamp: effectiveTopicOrTimecode,
        itemTitle: nextTitle,
        description,
        videoUrl: res.parsed.timestampedUrl,
        isOriginalSource: false,
        credit: res.credit,
        subscribers: res.subscribersFormatted || '',
        selectedFrameUrl: firstFrame,
        frames: res.frames,
      }).catch(() => null);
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

  const handleCaptureDataUrl = useCallback(async (filename: string, dataUrl: string) => {
    setIsUploadingFrame(true);
    setNotice(null);
    try {
      const res = await apiClient.uploadCustomFrame(filename, dataUrl);
      setFrames((prev) => [res.frame, ...prev]);
      setSelectedFrameUrl(res.frame.url);
      setNotice({
        type: 'success',
        text: 'Кадр захвачен и выбран активным.',
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Ошибка загрузки кадра.',
      });
    } finally {
      setIsUploadingFrame(false);
    }
  }, []);

  const handleUploadFrameFile = useCallback(
    async (file: File) => {
      setIsUploadingFrame(true);
      setNotice(null);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Не удалось прочитать выбранный файл.'));
          reader.readAsDataURL(file);
        });
        await handleCaptureDataUrl(file.name, dataUrl);
      } catch (err) {
        setNotice({
          type: 'error',
          text: err instanceof Error ? err.message : 'Ошибка загрузки скриншота.',
        });
        setIsUploadingFrame(false);
      }
    },
    [handleCaptureDataUrl]
  );

  const handleFindOrigin = async () => {
    if (!selectedFrameUrl) {
      setNotice({
        type: 'warning',
        text: 'Сначала выберите кадр или загрузите свой скриншот.',
      });
      return;
    }

    setIsSearchingOrigin(true);
    setNotice(null);
    try {
      const hint =
        analysis?.parsed.topicHint || topicOrTimestamp || analysis?.title || itemTitle;
      const res = await apiClient.findOrigin(
        selectedFrameUrl,
        hint,
        analysis?.description
      );
      setOriginSources(res.sources);
      setFreeVisualLinks(res.freeVisualLinks || []);
      setHasSearchedOrigin(true);
    } catch (err) {
      setNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Не удалось выполнить поиск первоисточника.',
      });
    } finally {
      setIsSearchingOrigin(false);
    }
  };

  const handleUseOriginSource = (source: RankedOriginSource) => {
    setActiveOriginUrl(source.url);
    setActiveOriginTitle(source.title);
    setVideoUrl(source.url);
    setIsOriginalSource(true);
    setCredit(source.credit);
    if (source.subscribersFormatted) {
      setSubscribers(source.subscribersFormatted);
    }
    setNotice({
      type: 'success',
      text: `Выбран источник ${source.credit} — поля ссылки (с пометкой «- ориг») и автора обновлены.`,
    });
  };

  const handleGenerateDescription = async () => {
    setIsGeneratingDesc(true);
    setNotice(null);
    try {
      const res = await apiClient.generateDescription({
        videoTitle: analysis?.title || itemTitle,
        videoDescription: analysis?.description,
        topicHint: analysis?.parsed.topicHint || topicOrTimestamp,
        originTitle: activeOriginTitle,
        creatorCredit: credit,
        selectedFrameUrl: selectedFrameUrl || undefined,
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
        text: 'Сначала подключите аккаунт Google кнопкой «Подключить Google» в верхней панели.',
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
        selectedFrameUrl: selectedFrameUrl || undefined,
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

  const statusChips = health
    ? [
        { label: 'YouTube API', ok: health.configuredKeys.youtube },
        { label: 'ИИ-описания', ok: health.configuredKeys.ai },
        { label: 'Google Docs', ok: health.googleConnected },
      ]
    : [];
  const hasUnconfigured = statusChips.some((c) => !c.ok);

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        health={health}
        historyCount={historyItems.length}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onOpenPatchNotes={() => setIsPatchNotesOpen(true)}
        onOpenHelp={(tab = 'quickstart') => {
          setHelpTab(tab);
          setIsHelpOpen(true);
        }}
        onConnectGoogle={handleConnectGoogle}
        onDisconnectGoogle={handleDisconnectGoogle}
        onStopApp={handleStopApp}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-5 sm:px-6">
        {hasUnconfigured && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-canvas-border bg-white px-4 py-2.5 text-xs text-ink-secondary shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Info className="h-4 w-4 shrink-0 text-brand-600" />
              <span className="font-medium text-ink">
                Приложение готово к работе! Статус модулей:
              </span>
              {statusChips.map((chip) => (
                <span
                  key={chip.label}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    chip.ok
                      ? 'bg-brand-50 text-brand-700 border border-brand-200'
                      : 'bg-canvas-subtle text-ink-muted border border-canvas-border'
                  }`}
                >
                  {chip.label}: {chip.ok ? 'настроено' : 'не настроено'}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="vt-btn-secondary py-1 px-3 text-xs font-semibold"
            >
              Настроить (инструкция внутри)
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-sm ${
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
              <span>{notice.text}</span>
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
          url={inputUrl}
          topicOrTimestamp={topicOrTimestamp}
          isAnalyzing={isAnalyzing}
          onUrlChange={setInputUrl}
          onTopicChange={setTopicOrTimestamp}
          onAnalyze={handleAnalyze}
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-7">
            <FrameSelector
              frames={frames}
              selectedFrameUrl={selectedFrameUrl}
              youtubeVideoId={
                analysis?.parsed.platform === 'youtube' ? analysis.parsed.videoId : undefined
              }
              urlTimestampSeconds={analysis?.parsed.timestampSeconds}
              urlFormattedTimestamp={analysis?.parsed.formattedTimestamp}
              isUploading={isUploadingFrame}
              isSearchingOrigin={isSearchingOrigin}
              isGeneratingDesc={isGeneratingDesc}
              onSelectFrame={setSelectedFrameUrl}
              onUploadFile={handleUploadFrameFile}
              onCaptureDataUrl={handleCaptureDataUrl}
              onFindOrigin={handleFindOrigin}
              onGenerateDescription={handleGenerateDescription}
            />

            <OriginResults
              sources={originSources}
              freeVisualLinks={freeVisualLinks}
              isSearching={isSearchingOrigin}
              hasSearched={hasSearchedOrigin}
              activeSourceUrl={activeOriginUrl}
              onUseSource={handleUseOriginSource}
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
              selectedFrameUrl={selectedFrameUrl}
              isGeneratingDesc={isGeneratingDesc}
              onItemTitleChange={setItemTitle}
              onDescriptionChange={setDescription}
              onVideoUrlChange={setVideoUrl}
              onIsOriginalChange={setIsOriginalSource}
              onCreditChange={setCredit}
              onSubscribersChange={setSubscribers}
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

      <HistoryDrawer
        isOpen={isHistoryOpen}
        items={historyItems}
        onClose={() => setIsHistoryOpen(false)}
        onRestore={handleRestoreHistoryItem}
        onDelete={handleDeleteHistoryItem}
        onClearAll={handleClearHistory}
      />

      <SettingsDrawer
        isOpen={isSettingsOpen}
        initialSettings={settings}
        defaultPrompt={defaultPrompt}
        oauthRedirectUri={oauthRedirectUri}
        onClose={() => setIsSettingsOpen(false)}
        onSaved={(updated) => {
          setSettings(updated);
          if (updated.defaultGoogleDocId && !targetDocId) {
            setTargetDocId(updated.defaultGoogleDocId);
          }
          loadBootstrapData();
        }}
      />

      <HelpModal
        isOpen={isHelpOpen}
        initialTab={helpTab}
        onClose={() => setIsHelpOpen(false)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <PatchNotesModal
        isOpen={isPatchNotesOpen}
        currentVersion={health?.version || '1.0.7'}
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
    </div>
  );
};

export default App;
