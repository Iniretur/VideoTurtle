import React, { useState, useEffect } from 'react';
import { BookOpen, Keyboard, KeyRound, RefreshCw, Wrench, X } from 'lucide-react';
import { HOTKEYS_LIST } from '../data/hotkeys';

export type HelpTab = 'quickstart' | 'setup' | 'update' | 'troubleshooting' | 'hotkeys';

interface HelpModalProps {
  isOpen: boolean;
  initialTab?: HelpTab;
  onClose: () => void;
  onOpenSettings: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  isOpen,
  initialTab = 'quickstart',
  onClose,
  onOpenSettings,
}) => {
  const [tab, setTab] = useState<HelpTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-elevated">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-canvas-border px-6 py-4">
          <div>
            <h2 id="help-modal-title" className="text-base font-bold text-ink">
              Справка и настройка VideoTurtle
            </h2>
            <p className="text-xs text-ink-muted">
              Пошаговое руководство для работы, настройки ключей и обновления программы
            </p>
          </div>
          <button
            id="btn-close-help"
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-canvas-subtle hover:text-ink"
            aria-label="Закрыть справку"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-canvas-border bg-canvas/60 px-6 py-2">
          <button
            type="button"
            onClick={() => setTab('quickstart')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'quickstart'
                ? 'bg-brand-600 text-white'
                : 'text-ink-secondary hover:bg-canvas-subtle'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Как пользоваться</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('setup')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'setup'
                ? 'bg-brand-600 text-white'
                : 'text-ink-secondary hover:bg-canvas-subtle'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Получение ключей и Google Cloud</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('update')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'update'
                ? 'bg-brand-600 text-white'
                : 'text-ink-secondary hover:bg-canvas-subtle'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Обновление версии</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('troubleshooting')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'troubleshooting'
                ? 'bg-brand-600 text-white'
                : 'text-ink-secondary hover:bg-canvas-subtle'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Решение проблем</span>
          </button>

          <button
            id="btn-help-tab-hotkeys"
            type="button"
            onClick={() => setTab('hotkeys')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'hotkeys'
                ? 'bg-brand-600 text-white'
                : 'text-ink-secondary hover:bg-canvas-subtle'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span>Горячие клавиши</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm leading-relaxed text-ink">
          {tab === 'quickstart' && (
            <div className="space-y-3">
              <h3 className="font-bold text-ink">Ежедневный рабочий процесс (6 простых шагов)</h3>
              <ol className="list-decimal space-y-2 pl-5 text-xs sm:text-sm text-ink-secondary">
                <li>
                  <strong className="text-ink">Вставьте ссылку на ролик</strong> (YouTube, Shorts, TikTok, Instagram) и при необходимости таймкод или название гаджета (например: <code>Умная кружка 01:24</code>), затем нажмите <strong>«Анализировать»</strong>.
                </li>
                <li>
                  <strong className="text-ink">Выберите или сделайте скриншот кадра:</strong> используйте кнопки <strong>«Плей / Пауза»</strong> и <code>-5с / -1с / +1с / +5с</code> (YouTube IFrame API), чтобы остановить ролик точно на нужном кадре, затем нажмите <strong>«Скриншот на Canvas (YT API)»</strong> (переносит кадр на HTML Canvas в браузере; при первом нажатии разрешите доступ к текущей вкладке) или <strong>«Сделать скриншот кадра»</strong> (чистый кадр с сервера без оверлеев плеера). Также можно загрузить фото или вставить через <code>Ctrl+V</code>.
                </li>
                <li>
                  <strong className="text-ink">Найдите первоисточник:</strong> нажмите <strong>«Найти первоисточник»</strong>. Программа найдёт официальные каналы брендов на YouTube, в Instagram и TikTok, чтобы избежать проблем с авторскими правами. Нажмите <strong>«Использовать как источник»</strong> у подходящего результата.
                </li>
                <li>
                  <strong className="text-ink">Сгенерируйте описание ИИ:</strong> нажмите <strong>«Сгенерировать описание ИИ»</strong> (или «Перегенерировать»). ИИ составит лаконичное описание строго до 2 предложений на русском языке.
                </li>
                <li>
                  <strong className="text-ink">Проверьте поля:</strong> при необходимости отредактируйте заголовок, описание, галочку <code>- ориг</code>, автора или число подписчиков.
                </li>
                <li>
                  <strong className="text-ink">Отправьте в Google Docs:</strong> нажмите <strong>«Добавить в Google Doc»</strong>. Запись и отмасштабированный скриншот мгновенно добавятся в конец вашего документа!
                </li>
              </ol>
            </div>
          )}

          {tab === 'setup' && (
            <div className="space-y-3.5 text-xs sm:text-sm text-ink-secondary">
              <h3 className="font-bold text-ink text-sm">Настройка ключей без редактирования кода</h3>
              <p>
                Все ключи вводятся один раз через кнопку <strong>«Настройки»</strong> в правом верхнем углу:
              </p>
              <div className="space-y-2.5">
                <div className="rounded-lg border border-canvas-border bg-canvas/50 p-3">
                  <p className="font-semibold text-ink">1. Google Cloud (YouTube API + Google Docs/Drive OAuth)</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    <li>Откройте <code>console.cloud.google.com</code> и создайте новый проект (например, <code>VideoTurtle</code>).</li>
                    <li>В разделе <strong>APIs &amp; Services → Library</strong> включите 3 API: <strong>YouTube Data API v3</strong>, <strong>Google Docs API</strong> и <strong>Google Drive API</strong> (и <em>Cloud Vision API</em>, если планируете искать по картинке через Google Vision).</li>
                    <li>В разделе <strong>Credentials → Create Credentials → API key</strong> создайте ключ и вставьте его в поле <em>YouTube Data API Key</em>.</li>
                    <li>В разделе <strong>OAuth consent screen</strong> выберите <em>External</em>, заполните название и <strong>ОБЯЗАТЕЛЬНО добавьте свой Gmail в список «Test users»</strong>!</li>
                    <li>В разделе <strong>Credentials → Create Credentials → OAuth client ID</strong> выберите тип <em>Web application</em>, добавьте в <em>Authorized redirect URIs</em> адрес <code>http://localhost:3000/api/auth/google/callback</code>, скачайте JSON-файл и нажмите <strong>«Загрузить credentials.json»</strong> в Настройках приложения.</li>
                  </ul>
                </div>

                <div className="rounded-lg border border-canvas-border bg-canvas/50 p-3">
                  <p className="font-semibold text-ink">2. Бесплатный ИИ: Google Gemini или локальная Ollama</p>
                  <p className="mt-0.5">
                    Перейдите на <code>aistudio.google.com/apikey</code> (банковская карта не нужна), нажмите <strong>Create API key</strong> и вставьте ключ в Настройки. Либо выберите локальную <strong>Ollama</strong> / встроенный шаблон без ключей.
                  </p>
                </div>

                <div className="rounded-lg border border-canvas-border bg-canvas/50 p-3">
                  <p className="font-semibold text-ink">3. Многоканальный поиск первоисточника (YouTube, соцсети, веб, Kickstarter, Vimeo)</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    <li>VideoTurtle автоматически ищет одновременно через все доступные каналы: YouTube Data API v3, открытый поиск Kickstarter и Vimeo, DuckDuckGo, а также через настроенные вами ключи <strong>Brave Search API</strong> и <strong>Google Custom Search JSON API</strong>.</li>
                    <li><strong>Brave Search API (по желанию, 2 000 запросов/мес бесплатно):</strong> зарегистрируйтесь на <code>api.search.brave.com</code>, выберите тариф <em>Free</em>, создайте токен в <em>API Keys</em> и вставьте в Настройках.</li>
                    <li>
                      <strong>Google Custom Search JSON API (по желанию, 100 запросов/день бесплатно):</strong>
                      <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                        <li>В <code>console.cloud.google.com</code> откройте <strong>APIs &amp; Services → Library</strong>, найдите <strong>Custom Search API</strong> и нажмите <strong>Enable</strong>.</li>
                        <li>В <strong>Credentials → + Create Credentials → API key</strong> создайте ключ (или используйте существующий ключ из того же проекта, убедившись, что в его ограничениях разрешён <em>Custom Search API</em>).</li>
                        <li>Откройте <code>programmablesearchengine.google.com/controlpanel/all</code> → нажмите <strong>Add</strong>, задайте любое имя и в пункте <em>What to search?</em> выберите <strong>Search the entire web</strong> («Поиск по всему интернету») → <strong>Create</strong>.</li>
                        <li>Нажмите <strong>Customize</strong>, скопируйте <strong>Search engine ID</strong> (<code>cx</code>) и вставьте оба поля (API Key и <code>cx</code>) в Настройки VideoTurtle.</li>
                      </ol>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {tab === 'update' && (
            <div className="space-y-3 text-xs sm:text-sm text-ink-secondary">
              <h3 className="font-bold text-ink text-sm">Безопасное обновление без потери настроек</h3>
              <p>
                Все ваши ключи API, выбранный документ и вход в аккаунт Google хранятся в отдельной папке <code>data/</code> (файлы <code>data/config.json</code> и <code>data/tokens.json</code>). В архивах новых версий на GitHub папка <code>data/</code> отсутствует, поэтому ваши настройки не затираются!
              </p>
              <ol className="list-decimal space-y-1.5 pl-5">
                <li>Когда в шапке появится уведомление <strong>«Доступно обновление»</strong>, нажмите на него и скачайте свежий <code>.zip</code>-архив с GitHub Releases.</li>
                <li>Закройте запущенное окно терминала VideoTurtle.</li>
                <li>Распакуйте файлы новой версии поверх текущей папки приложения с заменой файлов (либо запустите скрипт <code>update.bat</code> на Windows / <code>update.command</code> на macOS, указав путь к скачанному архиву или папке).</li>
                <li>Снова запустите <code>start.bat</code> или <code>start.command</code> — все ваши ключи и Google-авторизация останутся на месте!</li>
              </ol>
            </div>
          )}

          {tab === 'troubleshooting' && (
            <div className="space-y-3 text-xs sm:text-sm text-ink-secondary">
              <h3 className="font-bold text-ink text-sm">Частые ошибки и способы их решения</h3>

              <div className="rounded-lg border border-canvas-border bg-canvas/50 p-3">
                <p className="font-semibold text-ink">
                  Ошибка 403: «Access blocked: App has not completed the Google verification process»
                </p>
                <p className="mt-1">
                  Вы не добавили свой адрес Gmail в список тестовых пользователей. Откройте <strong>Google Cloud Console → APIs &amp; Services → OAuth consent screen → Audience (Test users)</strong>, нажмите <em>Add Users</em>, впишите свой Gmail и сохраните.
                </p>
              </div>

              <div className="rounded-lg border border-canvas-border bg-canvas/50 p-3">
                <p className="font-semibold text-ink">
                  Ошибка «Token has been expired or revoked» / «Срок действия авторизации Google истёк»
                </p>
                <p className="mt-1">
                  В тестовом режиме Google токены могут истекать через 7 дней. Нажмите значок отключения рядом со статусом <strong>«Google подключен»</strong> в верхней панели и нажмите <strong>«Подключить Google»</strong> заново.
                </p>
              </div>

              <div className="rounded-lg border border-canvas-border bg-canvas/50 p-3">
                <p className="font-semibold text-ink">
                  Предупреждение Windows SmartScreen или macOS «Неизвестный разработчик» при запуске
                </p>
                <p className="mt-1">
                  <strong>Windows:</strong> в синем окне SmartScreen нажмите <em>«Подробнее» (More info) → «Выполнить в любом случае» (Run anyway)</em>.<br />
                  <strong>macOS:</strong> нажмите правой кнопкой мыши (Control + клик) по файлу <code>start.command</code> → выберите <em>«Открыть» (Open)</em> и подтвердите запуск в появившемся окне.
                </p>
              </div>

              <div className="rounded-lg border border-canvas-border bg-canvas/50 p-3">
                <p className="font-semibold text-ink">
                  Порт 3000 уже занят (EADDRINUSE)
                </p>
                <p className="mt-1">
                  Вероятно, у вас уже открыто предыдущее окно VideoTurtle. Закройте лишнее окно терминала либо укажите другой порт (например, <code>3005</code>) в меню <strong>«Настройки»</strong>.
                </p>
              </div>
            </div>
          )}

          {tab === 'hotkeys' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-ink">Горячие клавиши VideoTurtle</h3>
                <span className="text-xs text-ink-muted">
                  Подсказка: нажмите <kbd className="rounded border border-canvas-border bg-canvas-subtle px-1.5 py-0.5 font-mono text-[11px]">/</kbd> в любой момент для быстрого вызова списка
                </span>
              </div>
              <div className="divide-y divide-canvas-border rounded-xl border border-canvas-border bg-canvas/40 px-4">
                {HOTKEYS_LIST.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink">{item.label}</p>
                      <p className="text-[11px] text-ink-secondary">{item.description}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k, idx) => (
                        <React.Fragment key={k}>
                          {idx > 0 && <span className="text-[10px] text-ink-muted">+</span>}
                          <kbd className="inline-flex min-w-[26px] items-center justify-center rounded-lg border border-canvas-borderStrong bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-ink shadow-sm">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-canvas-border bg-canvas/60 px-6 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="vt-btn-secondary text-xs"
          >
            Перейти в Настройки
          </button>
          <button type="button" onClick={onClose} className="vt-btn-primary text-xs">
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
};
