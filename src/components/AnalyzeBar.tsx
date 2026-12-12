import React from 'react';
import { Clock, Loader2, Search, Link as LinkIcon } from 'lucide-react';

interface AnalyzeBarProps {
  url: string;
  topicOrTimestamp: string;
  isAnalyzing: boolean;
  onUrlChange: (val: string) => void;
  onTopicChange: (val: string) => void;
  onAnalyze: (e: React.FormEvent) => void;
}

export const AnalyzeBar: React.FC<AnalyzeBarProps> = ({
  url,
  topicOrTimestamp,
  isAnalyzing,
  onUrlChange,
  onTopicChange,
  onAnalyze,
}) => {
  return (
    <section className="vt-panel p-4 sm:p-5" aria-label="Ввод ссылки для анализа видео">
      <form onSubmit={onAnalyze} className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
        <div className="md:col-span-6">
          <label htmlFor="video-url-input" className="vt-label">
            Ссылка на видео
          </label>
          <div className="relative">
            <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="video-url-input"
              type="text"
              value={url}
              onChange={(e) => onUrlChange(e.target.value)}
              placeholder="Вставьте ссылку на YouTube, Shorts, TikTok или Instagram..."
              className="vt-input pl-9"
              disabled={isAnalyzing}
              required
            />
          </div>
        </div>

        <div className="md:col-span-4">
          <label htmlFor="topic-timestamp-input" className="vt-label">
            Тема или таймкод <span className="font-normal lowercase text-ink-muted">(необязательно)</span>
          </label>
          <div className="relative">
            <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="topic-timestamp-input"
              type="text"
              value={topicOrTimestamp}
              onChange={(e) => onTopicChange(e.target.value)}
              placeholder="Напр.: 01:24 или Умная кружка 01:24"
              className="vt-input pl-9"
              disabled={isAnalyzing}
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <button
            id="btn-analyze-video"
            type="submit"
            disabled={isAnalyzing || !url.trim()}
            className="vt-btn-primary w-full py-2.5"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Анализ...</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>Анализировать</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
};
