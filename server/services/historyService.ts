import fs from 'node:fs';
import crypto from 'node:crypto';
import { ConfigManager } from '../config.js';

export interface HistoryItem {
  id: string;
  updatedAt: string;
  inputUrl: string;
  topicOrTimestamp: string;
  itemTitle: string;
  description: string;
  videoUrl: string;
  isOriginalSource: boolean;
  credit: string;
  subscribers: string;
  selectedFrameUrl: string;
  frames: Array<{ id: string; url: string; label: string; isCustom?: boolean }>;
  exportedDocUrl?: string;
}

const MAX_HISTORY_ITEMS = 50;

export class HistoryService {
  constructor(private readonly configManager: ConfigManager) {}

  public list(): HistoryItem[] {
    if (!fs.existsSync(this.configManager.historyPath)) {
      return [];
    }
    try {
      const raw = fs.readFileSync(this.configManager.historyPath, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as HistoryItem[]) : [];
    } catch {
      return [];
    }
  }

  private writeAll(items: HistoryItem[]): void {
    this.configManager.ensureDirectories();
    const tmp = `${this.configManager.historyPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS), null, 2), 'utf-8');
    fs.renameSync(tmp, this.configManager.historyPath);
  }

  public upsert(payload: Omit<HistoryItem, 'id' | 'updatedAt'> & { id?: string }): HistoryItem {
    const items = this.list();
    const now = new Date().toISOString();
    const id = payload.id?.trim() || `draft-${crypto.randomBytes(6).toString('hex')}`;

    const entry: HistoryItem = {
      id,
      updatedAt: now,
      inputUrl: payload.inputUrl || '',
      topicOrTimestamp: payload.topicOrTimestamp || '',
      itemTitle: payload.itemTitle || '',
      description: payload.description || '',
      videoUrl: payload.videoUrl || '',
      isOriginalSource: Boolean(payload.isOriginalSource),
      credit: payload.credit || '',
      subscribers: payload.subscribers || '',
      selectedFrameUrl: payload.selectedFrameUrl || '',
      frames: Array.isArray(payload.frames) ? payload.frames.slice(0, 16) : [],
      exportedDocUrl: payload.exportedDocUrl,
    };

    const filtered = items.filter((item) => item.id !== id);
    const updated = [entry, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    this.writeAll(updated);
    return entry;
  }

  public remove(id: string): boolean {
    const items = this.list();
    const next = items.filter((item) => item.id !== id);
    if (next.length === items.length) {
      return false;
    }
    this.writeAll(next);
    return true;
  }

  public clear(): void {
    this.writeAll([]);
  }
}
