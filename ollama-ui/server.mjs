import http from 'node:http';

const PORT = Number(process.env.PORT) || 3001;
const OLLAMA_BASE = (process.env.OLLAMA_URL || 'http://ollama:11434').replace(/\/$/, '');

const HTML_PAGE = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ollama Basic UI — VideoTurtle (порт 3001)</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f6f5f0; color: #16181a; margin: 0; padding: 24px; }
    .wrap { max-width: 780px; margin: 0 auto; background: #fff; border: 1px solid #e2dfd7; border-radius: 12px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
    h1 { margin: 0 0 6px; font-size: 18px; }
    p { margin: 0 0 16px; color: #4a4f55; font-size: 13px; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
    input, select, textarea { font: inherit; padding: 8px 10px; border: 1px solid #cbc6ba; border-radius: 8px; font-size: 13px; }
    button { background: #146c54; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-size: 13px; font-weight: 600; cursor: pointer; }
    button:hover { background: #0f5441; }
    button.sec { background: #fff; color: #16181a; border: 1px solid #cbc6ba; }
    #chat { border: 1px solid #e2dfd7; border-radius: 8px; background: #faf9f6; padding: 12px; min-height: 220px; max-height: 360px; overflow-y: auto; font-size: 13px; white-space: pre-wrap; margin-bottom: 12px; }
    .status { font-size: 12px; color: #146c54; margin-bottom: 10px; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Ollama Basic UI (порт 3001)</h1>
    <p>Управление локальными моделями Ollama и проверка генерации текста (работает в отдельном контейнере).</p>
    <div class="row">
      <select id="modelSelect" style="min-width: 200px;"><option value="">Загрузка моделей...</option></select>
      <button class="sec" onclick="loadModels()">Обновить список</button>
      <input id="pullName" type="text" value="qwen2.5:3b" placeholder="Имя модели (напр. qwen2.5:3b)" />
      <button onclick="pullModel()">Скачать модель</button>
    </div>
    <div id="status" class="status"></div>
    <div id="chat">Выберите или скачайте модель, затем напишите тестовый запрос ниже.</div>
    <div class="row">
      <textarea id="prompt" rows="2" style="flex:1" placeholder="Введите сообщение для Ollama..."></textarea>
      <button onclick="sendPrompt()">Отправить</button>
    </div>
  </div>
  <script>
    async function loadModels() {
      const sel = document.getElementById('modelSelect');
      const st = document.getElementById('status');
      try {
        const r = await fetch('/api/tags');
        const d = await r.json();
        const models = d.models || [];
        sel.innerHTML = models.length
          ? models.map(m => '<option value="' + m.name + '">' + m.name + '</option>').join('')
          : '<option value="">Нет скачанных моделей (нажмите «Скачать модель»)</option>';
        st.textContent = 'Подключено к Ollama. Моделей: ' + models.length;
      } catch (e) {
        st.textContent = 'Ожидание запуска контейнера Ollama...';
      }
    }
    async function pullModel() {
      const name = document.getElementById('pullName').value.trim();
      if (!name) return;
      const st = document.getElementById('status');
      st.textContent = 'Скачивание ' + name + '... (может занять несколько минут)';
      const r = await fetch('/api/pull', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, stream: false })
      });
      if (r.ok) {
        st.textContent = 'Модель ' + name + ' успешно скачана!';
        loadModels();
      } else {
        st.textContent = 'Ошибка скачивания модели.';
      }
    }
    async function sendPrompt() {
      const model = document.getElementById('modelSelect').value;
      const prompt = document.getElementById('prompt').value.trim();
      const chat = document.getElementById('chat');
      if (!model || !prompt) return;
      chat.textContent = 'Генерация ответа...';
      const r = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt, stream: false })
      });
      const d = await r.json();
      chat.textContent = d.response || d.error || 'Пустой ответ';
    }
    loadModels();
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(HTML_PAGE);
    return;
  }

  if (req.url?.startsWith('/api/')) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    try {
      const upstream = await fetch(`${OLLAMA_BASE}${req.url}`, {
        method: req.method,
        headers: { 'Content-Type': 'application/json' },
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(text);
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: String(err) }));
    }
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Ollama Basic UI listening on http://localhost:${PORT}`);
});
