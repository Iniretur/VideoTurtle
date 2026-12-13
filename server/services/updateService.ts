import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { ConfigManager } from '../config.js';
import { FetchLike } from './videoAnalyzer.js';
import { checkGitHubLatestRelease, getLocalAppVersion } from '../utils/version.js';

export type UpdateDownloadState =
  | 'idle'
  | 'downloading'
  | 'ready'
  | 'installing'
  | 'installed'
  | 'error';

export interface UpdateStatus {
  state: UpdateDownloadState;
  progressPercent: number;
  targetVersion: string | null;
  assetName: string | null;
  downloadedPath: string | null;
  error: string | null;
}

export class UpdateService {
  private status: UpdateStatus = {
    state: 'idle',
    progressPercent: 0,
    targetVersion: null,
    assetName: null,
    downloadedPath: null,
    error: null,
  };

  constructor(private readonly configManager: ConfigManager) {}

  public getStatus(): UpdateStatus {
    return { ...this.status };
  }

  public startBackgroundDownload(fetchFn: FetchLike = fetch): UpdateStatus {
    if (this.status.state === 'downloading') {
      return this.getStatus();
    }

    this.status = {
      state: 'downloading',
      progressPercent: 5,
      targetVersion: null,
      assetName: null,
      downloadedPath: null,
      error: null,
    };

    void this.runDownload(fetchFn);
    return this.getStatus();
  }

  private async runDownload(fetchFn: FetchLike): Promise<void> {
    try {
      const currentVersion = getLocalAppVersion();
      const info = await checkGitHubLatestRelease(currentVersion, fetchFn, true);

      if (!info.updateAvailable || !info.latestVersion || !info.assetUrl) {
        this.status = {
          state: 'error',
          progressPercent: 0,
          targetVersion: info.latestVersion,
          assetName: info.assetName,
          downloadedPath: null,
          error: 'Архив новой версии не найден на GitHub Releases.',
        };
        return;
      }

      const assetName = info.assetName || `VideoTurtle-v${info.latestVersion}.zip`;
      this.status.targetVersion = info.latestVersion;
      this.status.assetName = assetName;
      this.status.progressPercent = 15;

      const updatesDir = path.join(this.configManager.dataDir, 'updates');
      fs.mkdirSync(updatesDir, { recursive: true });
      const targetZipPath = path.join(updatesDir, assetName);

      const res = await fetchFn(info.assetUrl, {
        headers: { 'User-Agent': `VideoTurtle/${currentVersion}` },
      });
      if (!res.ok) {
        throw new Error(`Ошибка скачивания архива (код ${res.status}).`);
      }

      const totalBytes = Number(res.headers.get('content-length') || 0);
      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            if (totalBytes > 0) {
              this.status.progressPercent = Math.min(
                95,
                Math.max(15, Math.round((received / totalBytes) * 90) + 5)
              );
            } else {
              this.status.progressPercent = Math.min(90, this.status.progressPercent + 10);
            }
          }
        }
        fs.writeFileSync(targetZipPath, Buffer.concat(chunks));
      } else {
        const arr = await res.arrayBuffer();
        fs.writeFileSync(targetZipPath, Buffer.from(arr));
      }

      this.status = {
        state: 'ready',
        progressPercent: 100,
        targetVersion: info.latestVersion,
        assetName,
        downloadedPath: targetZipPath,
        error: null,
      };
    } catch (err) {
      this.status = {
        ...this.status,
        state: 'error',
        error:
          err instanceof Error
            ? err.message
            : 'Не удалось скачать обновление в фоне.',
      };
    }
  }

  public installDownloadedUpdate(targetDir: string = process.cwd()): UpdateStatus {
    if (this.status.state !== 'ready' || !this.status.downloadedPath) {
      throw new Error('Обновление ещё не скачано. Сначала нажмите «Скачать обновление».');
    }
    if (!fs.existsSync(this.status.downloadedPath)) {
      throw new Error('Скачанный файл обновления не найден на диске.');
    }

    this.status.state = 'installing';
    try {
      const zip = new AdmZip(this.status.downloadedPath);
      const entries = zip.getEntries();

      for (const entry of entries) {
        if (entry.isDirectory) continue;
        // Never overwrite anything inside data/
        if (entry.entryName.startsWith('data/')) continue;

        const destPath = path.resolve(targetDir, entry.entryName);
        if (!destPath.startsWith(path.resolve(targetDir))) continue;

        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.writeFileSync(destPath, entry.getData());
      }

      this.status = {
        ...this.status,
        state: 'installed',
        progressPercent: 100,
        error: null,
      };
      return this.getStatus();
    } catch (err) {
      this.status = {
        ...this.status,
        state: 'error',
        error:
          err instanceof Error
            ? err.message
            : 'Не удалось распаковать и установить обновление.',
      };
      throw err;
    }
  }
}
