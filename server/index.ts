import { ConfigManager } from './config.js';
import { createApp } from './app.js';

const configManager = new ConfigManager();
const settings = configManager.getSettings();
const port = settings.port;

const app = createApp({ configManager });

const server = app.listen(port, () => {
  console.log(`\n🐢 VideoTurtle запущен локально: http://localhost:${port}`);
  console.log(`📁 Папка пользовательских настроек: ${configManager.dataDir}\n`);
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `\n❌ Ошибка: порт ${port} уже занят другой программой.\n` +
        `Закройте предыдущее окно VideoTurtle или измените порт в файле data/config.json (или переменной PORT).\n`
    );
    process.exit(1);
  }
  console.error('Ошибка запуска сервера:', err);
  process.exit(1);
});
