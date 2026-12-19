import fs from 'node:fs';
import path from 'node:path';

export interface CleanupOptions {
  uploadsDir: string;
  keepStreamHash?: string;
  maxStreamFiles?: number;
  streamTtlMs?: number;
  imageTtlMs?: number;
  nowMs?: number;
}

export interface CleanupStats {
  deletedStreams: number;
  deletedTempFiles: number;
  deletedOldImages: number;
}

const DEFAULT_STREAM_TTL_MS = 30 * 60 * 1000; // 30 minutes
const DEFAULT_IMAGE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Hybrid disk-space manager for data/uploads/:
 * 1. Immediately deletes leftover *.tmp.mp4 / *-clip.mp4 files older than 5 minutes.
 * 2. Keeps at most `maxStreamFiles` (default: 1) active stream-*.mp4 files,
 *    always deleting older videos when switching to a new URL or exceeding TTL (30 min).
 * 3. Expires old screenshots (capture-*.jpg, custom-*) after 24 hours so History/session
 *    thumbnails work during the day without accumulating indefinitely.
 */
export function cleanupUploadsDir(options: CleanupOptions): CleanupStats {
  const stats: CleanupStats = {
    deletedStreams: 0,
    deletedTempFiles: 0,
    deletedOldImages: 0,
  };

  if (!options.uploadsDir || !fs.existsSync(options.uploadsDir)) {
    return stats;
  }

  const now = options.nowMs ?? Date.now();
  const streamTtlMs = options.streamTtlMs ?? DEFAULT_STREAM_TTL_MS;
  const imageTtlMs = options.imageTtlMs ?? DEFAULT_IMAGE_TTL_MS;
  const maxStreamFiles = Math.max(0, options.maxStreamFiles ?? 1);
  const keepFilename = options.keepStreamHash
    ? `stream-${options.keepStreamHash}.mp4`
    : null;

  let entries: string[] = [];
  try {
    entries = fs.readdirSync(options.uploadsDir);
  } catch {
    return stats;
  }

  const activeStreams: Array<{ name: string; fullPath: string; mtimeMs: number }> = [];

  for (const name of entries) {
    const fullPath = path.join(options.uploadsDir, name);
    let stat: fs.Stats;
    try {
      stat = fs.statSync(fullPath);
      if (!stat.isFile()) continue;
    } catch {
      continue;
    }

    const ageMs = Math.max(0, now - stat.mtimeMs);

    // 1. Always clean stale temporary download/clip artifacts
    if (name.endsWith('.tmp.mp4') || name.endsWith('-clip.mp4')) {
      if (ageMs >= 5 * 60 * 1000 || maxStreamFiles === 0) {
        try {
          fs.unlinkSync(fullPath);
          stats.deletedTempFiles += 1;
        } catch {
          // ignore
        }
      }
      continue;
    }

    // 2. Cached full video streams (stream-*.mp4)
    if (name.startsWith('stream-') && name.endsWith('.mp4')) {
      if (keepFilename && name !== keepFilename) {
        try {
          fs.unlinkSync(fullPath);
          stats.deletedStreams += 1;
        } catch {
          // ignore
        }
        continue;
      }
      if (ageMs >= streamTtlMs || maxStreamFiles === 0) {
        try {
          fs.unlinkSync(fullPath);
          stats.deletedStreams += 1;
        } catch {
          // ignore
        }
        continue;
      }
      activeStreams.push({ name, fullPath, mtimeMs: stat.mtimeMs });
      continue;
    }

    // 3. Old captured/uploaded screenshots (> 24h)
    if (name.startsWith('capture-') || name.startsWith('custom-')) {
      if (ageMs >= imageTtlMs) {
        try {
          fs.unlinkSync(fullPath);
          stats.deletedOldImages += 1;
        } catch {
          // ignore
        }
      }
    }
  }

  // Enforce LRU cap if multiple stream-*.mp4 remain
  if (activeStreams.length > maxStreamFiles) {
    activeStreams.sort((a, b) => b.mtimeMs - a.mtimeMs);
    const toRemove = activeStreams.slice(maxStreamFiles);
    for (const item of toRemove) {
      try {
        fs.unlinkSync(item.fullPath);
        stats.deletedStreams += 1;
      } catch {
        // ignore
      }
    }
  }

  return stats;
}
