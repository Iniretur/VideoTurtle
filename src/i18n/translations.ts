import type { AppLanguage } from '../types';

export interface UiStrings {
  systemHealthy: string;
  searchHistory: string;
  recentSearches: string;
  clear: string;
  historyEmpty: string;
  googleConnected: string;
  connectGoogle: string;
  help: string;
  settings: string;
  stop: string;
  tabUrl: string;
  tabScreenshots: string;
  tabName: string;
  videoUrlLabel: string;
  timecodeLabel: string;
  timecodeHint: string;
  analyzeBtn: string;
  analyzingBtn: string;
  searchByPhotosBtn: string;
  searchByNameBtn: string;
  productNameLabel: string;
  section1Title: string;
  captureFrameBtn: string;
  uploadScreenshotsBtn: string;
  addScreenshotSlot: string;
  findOriginBtn: string;
  generateAiBtn: string;
  section2Title: string;
  confirmedLabel: string;
  useAsSourceBtn: string;
  selectedSourceBtn: string;
  section3Title: string;
  itemTitleLabel: string;
  descriptionLabel: string;
  regenerateBtn: string;
  linkTimecodeLabel: string;
  origSuffixLabel: string;
  creditLabel: string;
  subscribersLabel: string;
  docPreviewTitle: string;
  section4Title: string;
  createNewDocBtn: string;
  targetDocLabel: string;
  exportDocBtn: string;
  copyTextBtn: string;
  copiedBtn: string;
  settingsTitle: string;
  appearanceSection: string;
  themeLabel: string;
  themeLight: string;
  themeDark: string;
  themePotuzhna: string;
  themeAzerbaijan: string;
  mascotLabel: string;
  mascotTurtle: string;
  mascotFrog: string;
  mascotSeal: string;
  mascotPhimosis: string;
  languageLabel: string;
  cursorDefaultLabel: string;
  cursorPointerLabel: string;
  saveSettingsBtn: string;
  closeBtn: string;
  checkUpdatesBtn: string;
  checkingUpdatesBtn: string;
  updateAvailableTitle: string;
  changelogTitle: string;
  downloadUpdateBtn: string;
  downloadingBg: string;
  installUpdateBtn: string;
  reloadPageBtn: string;
  updateInstalledMsg: string;
  stoppedTitle: string;
  stoppedDesc: string;
}

export const UI_STRINGS: Record<AppLanguage, UiStrings> = {
  ru: {
    systemHealthy: 'Система работает штатно',
    searchHistory: 'История поисков',
    recentSearches: 'Недавние поиски',
    clear: 'Очистить',
    historyEmpty: 'История поисков пока пуста',
    googleConnected: 'Аккаунт подключён',
    connectGoogle: 'Подключить аккаунт',
    help: 'Инструкция',
    settings: 'Настройки',
    stop: 'Остановить',
    tabUrl: 'По ссылке на видео',
    tabScreenshots: 'Поиск по скриншотам (1–4 фото)',
    tabName: 'Поиск по названию продукта',
    videoUrlLabel: 'Ссылка на видео',
    timecodeLabel: 'Таймкод (напр. 12:45)',
    timecodeHint: 'Анализ кадра с момента таймкода (+5–10 сек)',
    analyzeBtn: 'Анализировать',
    analyzingBtn: 'Анализ...',
    searchByPhotosBtn: 'Найти продукт по фото',
    searchByNameBtn: 'Найти источник и описать',
    productNameLabel: 'Название продукта / гаджета',
    section1Title: '1. Визуальный кадр и мульти-ракурс (1–4 скриншота)',
    captureFrameBtn: 'Сделать скриншот кадра',
    uploadScreenshotsBtn: 'Загрузить свои скриншоты',
    addScreenshotSlot: 'Добавить скриншот',
    findOriginBtn: 'Найти первоисточник по фото и названию',
    generateAiBtn: 'Сгенерировать описание ИИ',
    section2Title: '2. Поиск первоисточника (YouTube, Instagram, Facebook, TikTok, Web)',
    confirmedLabel: 'Подтверждено:',
    useAsSourceBtn: 'Использовать как источник',
    selectedSourceBtn: 'Выбран',
    section3Title: '3. Редактирование записи перед экспортом',
    itemTitleLabel: 'Номер и название пункта',
    descriptionLabel: 'Описание (макс. 2 предложения)',
    regenerateBtn: 'Перегенерировать',
    linkTimecodeLabel: 'Ссылка с таймкодом',
    origSuffixLabel: 'Добавить суффикс «- ориг»',
    creditLabel: 'Автор / Источник',
    subscribersLabel: 'Подписчики',
    docPreviewTitle: 'Предпросмотр блока документа',
    section4Title: '4. Экспорт в документ',
    createNewDocBtn: 'Создать новый документ',
    targetDocLabel: 'Целевой документ (ссылка или ID)',
    exportDocBtn: 'Добавить в документ',
    copyTextBtn: 'Копировать текст',
    copiedBtn: 'Скопировано!',
    settingsTitle: 'Настройки (только бесплатные сервисы)',
    appearanceSection: '0. Внешний вид и язык интерфейса',
    themeLabel: 'Тема оформления',
    themeLight: 'Светлая',
    themeDark: 'Тёмная',
    themePotuzhna: 'Потужная (сине-жёлтая)',
    themeAzerbaijan: 'Азербайджан (триколор и портреты)',
    mascotLabel: 'Персонаж (маскот)',
    mascotTurtle: 'Черепашки',
    mascotFrog: 'Лягушки',
    mascotSeal: 'Тюлени',
    mascotPhimosis: 'Фимоз (клиника)',
    languageLabel: 'Язык интерфейса',
    cursorDefaultLabel: 'Курсор (обычный)',
    cursorPointerLabel: 'Курсор (при наведении)',
    saveSettingsBtn: 'Сохранить настройки',
    closeBtn: 'Закрыть',
    checkUpdatesBtn: 'Проверить обновления',
    checkingUpdatesBtn: 'Проверяем...',
    updateAvailableTitle: 'Доступно обновление VideoTurtle!',
    changelogTitle: 'Список изменений:',
    downloadUpdateBtn: 'Скачать, установить и перезагрузить',
    downloadingBg: 'Скачиваем обновление в фоне...',
    installUpdateBtn: 'Устанавливаем и перезагружаем...',
    reloadPageBtn: 'Перезагрузить страницу',
    updateInstalledMsg: 'Обновление установлено! Перезагружаем страницу...',
    stoppedTitle: 'VideoTurtle остановлен',
    stoppedDesc:
      'Сервер и контейнер корректно завершили работу, а последний черновик сохранён в истории. Вы можете закрыть эту вкладку.',
  },
  uk: {
    systemHealthy: 'Система працює штатно',
    searchHistory: 'Історія пошуків',
    recentSearches: 'Останні пошуки',
    clear: 'Очистити',
    historyEmpty: 'Історія пошуків поки порожня',
    googleConnected: 'Акаунт підключено',
    connectGoogle: 'Підключити акаунт',
    help: 'Інструкція',
    settings: 'Налаштування',
    stop: 'Зупинити',
    tabUrl: 'За посиланням на відео',
    tabScreenshots: 'Пошук за скріншотами (1–4 фото)',
    tabName: 'Пошук за назвою продукту',
    videoUrlLabel: 'Посилання на відео',
    timecodeLabel: 'Таймкод (напр. 12:45)',
    timecodeHint: 'Аналіз кадру з моменту таймкоду (+5–10 сек)',
    analyzeBtn: 'Аналізувати',
    analyzingBtn: 'Аналіз...',
    searchByPhotosBtn: 'Знайти продукт за фото',
    searchByNameBtn: 'Знайти джерело та описати',
    productNameLabel: 'Назва продукту / гаджета',
    section1Title: '1. Візуальний кадр та мульти-ракурс (1–4 скріншоти)',
    captureFrameBtn: 'Зробити скріншот кадру',
    uploadScreenshotsBtn: 'Завантажити свої скріншоти',
    addScreenshotSlot: 'Додати скріншот',
    findOriginBtn: 'Знайти першоджерело за фото та назвою',
    generateAiBtn: 'Згенерувати опис ШІ',
    section2Title: '2. Пошук першоджерела (YouTube, Instagram, Facebook, TikTok, Web)',
    confirmedLabel: 'Підтверджено:',
    useAsSourceBtn: 'Використати як джерело',
    selectedSourceBtn: 'Обрано',
    section3Title: '3. Редагування запису перед експортом',
    itemTitleLabel: 'Номер і назва пункту',
    descriptionLabel: 'Опис (макс. 2 речення)',
    regenerateBtn: 'Перегенерувати',
    linkTimecodeLabel: 'Посилання з таймкодом',
    origSuffixLabel: 'Додати суфікс «- ориг»',
    creditLabel: 'Автор / Джерело',
    subscribersLabel: 'Підписники',
    docPreviewTitle: 'Попередній перегляд блоку документа',
    section4Title: '4. Експорт у документ',
    createNewDocBtn: 'Створити новий документ',
    targetDocLabel: 'Цільовий документ (посилання або ID)',
    exportDocBtn: 'Додати в документ',
    copyTextBtn: 'Копіювати текст',
    copiedBtn: 'Скопійовано!',
    settingsTitle: 'Налаштування (лише безкоштовні сервіси)',
    appearanceSection: '0. Зовнішній вигляд і мова інтерфейсу',
    themeLabel: 'Тема оформлення',
    themeLight: 'Світла',
    themeDark: 'Темна',
    themePotuzhna: 'Потужна (синьо-жовта)',
    themeAzerbaijan: 'Азербайджан (триколор і портрети)',
    mascotLabel: 'Персонаж (маскот)',
    mascotTurtle: 'Черепашки',
    mascotFrog: 'Жабки',
    mascotSeal: 'Тюлені',
    mascotPhimosis: 'Фімоз (клініка)',
    languageLabel: 'Мова інтерфейсу',
    cursorDefaultLabel: 'Курсор (звичайний)',
    cursorPointerLabel: 'Курсор (при наведенні)',
    saveSettingsBtn: 'Зберегти налаштування',
    closeBtn: 'Закрити',
    checkUpdatesBtn: 'Перевірити оновлення',
    checkingUpdatesBtn: 'Перевіряємо...',
    updateAvailableTitle: 'Доступне оновлення VideoTurtle!',
    changelogTitle: 'Список змін:',
    downloadUpdateBtn: 'Завантажити, встановити і перезавантажити',
    downloadingBg: 'Завантажуємо оновлення у фоні...',
    installUpdateBtn: 'Встановлюємо та перезавантажуємо...',
    reloadPageBtn: 'Перезавантажити сторінку',
    updateInstalledMsg: 'Оновлення встановлено! Перезавантажуємо сторінку...',
    stoppedTitle: 'VideoTurtle зупинено',
    stoppedDesc:
      'Сервер і контейнер коректно завершили роботу, а останню чернетку збережено в історії. Ви можете закрити цю вкладку.',
  },
};
