import fs from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';

const rootDir = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
const version = process.env.RELEASE_VERSION || `v${pkg.version}`;
const normalizedTag = version.startsWith('v') ? version : `v${version}`;

const distClientIndex = path.join(rootDir, 'dist', 'client', 'index.html');
const distServerIndex = path.join(rootDir, 'dist', 'server', 'index.js');

if (!fs.existsSync(distClientIndex) || !fs.existsSync(distServerIndex)) {
  console.error('Error: dist/client or dist/server is missing. Run "npm run build" first.');
  process.exit(1);
}

const releaseDir = path.join(rootDir, 'release');
fs.mkdirSync(releaseDir, { recursive: true });

const zipFilename = `VideoTurtle-${normalizedTag}.zip`;
const zipPath = path.join(releaseDir, zipFilename);
if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

const output = fs.createWriteStream(zipPath);
const archive = archiver('zip', { zlib: { level: 9 } });

const donePromise = new Promise((resolve, reject) => {
  output.on('close', resolve);
  archive.on('error', reject);
});

archive.pipe(output);

// Pre-built frontend + backend + source for Docker multi-stage build
archive.directory(path.join(rootDir, 'dist'), 'dist');
archive.directory(path.join(rootDir, 'src'), 'src');
archive.directory(path.join(rootDir, 'server'), 'server');
archive.directory(path.join(rootDir, 'ollama-ui'), 'ollama-ui');

// Root files (explicitly EXCLUDING data/config.json, data/tokens.json, data/uploads, and .env)
const plainFiles = [
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'tsconfig.client.json',
  'tsconfig.server.json',
  'tsconfig.test.json',
  'vite.config.ts',
  'tailwind.config.js',
  'postcss.config.js',
  'index.html',
  'Dockerfile',
  'docker-compose.yml',
  '.dockerignore',
  'start.bat',
  'start-ollama.bat',
  'auto-update.ps1',
  'stop.bat',
  'update.bat',
  '.env.example',
  'README.md',
  'README.ru.md',
];

for (const file of plainFiles) {
  const full = path.join(rootDir, file);
  if (fs.existsSync(full)) {
    if (file.endsWith('.bat')) {
      const content = fs.readFileSync(full, 'utf-8').replace(/\r?\n/g, '\r\n');
      archive.append(Buffer.from(content, 'utf-8'), { name: file });
    } else {
      archive.file(full, { name: file });
    }
  }
}

// Executable macOS/Linux scripts with 0755 permissions preserved inside zip
for (const execScript of ['start.command', 'update.command']) {
  const full = path.join(rootDir, execScript);
  if (fs.existsSync(full)) {
    archive.file(full, { name: execScript, mode: 0o755 });
  }
}

// Keep empty data/.gitkeep placeholder only — never overwrite user's data/ files on extraction
archive.append('', { name: 'data/.gitkeep' });

await archive.finalize();
await donePromise;

console.log(`✅ Release archive created: ${zipPath} (${archive.pointer()} bytes)`);
