import { ConfigManager } from './config.js';
import { createApp } from './app.js';

const configManager = new ConfigManager();
const settings = configManager.getSettings();
const port = settings.port;

let server: ReturnType<ReturnType<typeof createApp>['listen']> | null = null;

const app = createApp({
  configManager,
  onShutdown: () => {
    console.log('\n🛑 Получена команда остановки из интерфейса. Завершаем работу VideoTurtle...');
    if (server) {
      server.close(() => {
        process.exit(0);
      });
    }
    setTimeout(() => process.exit(0), 800).unref();
  },
});

server = app.listen(port, () => {
  console.log(`\n🐢 VideoTurtle запущен локально: http://localhost:${port}`);
  console.log(`📁 Папка пользовательских настроек: ${configManager.dataDir}\n`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `\n❌ Ошибка: порт ${port} уже занят другой программой.\n` +
        `Закройте предыдущее окно VideoTurtle или измените порт в файле config.json (или переменной PORT).\n`
    );
    process.exit(1);
  }
  console.error('Ошибка запуска сервера:', err);
  process.exit(1);
});
