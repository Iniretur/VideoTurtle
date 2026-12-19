import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanupUploadsDir } from '../../server/services/uploadCleanup.js';

describe('Automatic Upload & Stream Cache Cleanup', () => {
  const tempDirs: string[] = [];

  function makeTempDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vt-cleanup-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    for (const d of tempDirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  it('deletes previous video streams when switching to a new video URL (keepStreamHash)', () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, 'stream-old111.mp4'), 'old-video');
    fs.writeFileSync(path.join(dir, 'stream-new222.mp4'), 'new-video');
    fs.writeFileSync(path.join(dir, 'capture-1.jpg'), 'fresh-frame');

    const stats = cleanupUploadsDir({
      uploadsDir: dir,
      keepStreamHash: 'new222',
    });

    expect(stats.deletedStreams).toBe(1);
    expect(fs.existsSync(path.join(dir, 'stream-old111.mp4'))).toBe(false);
    expect(fs.existsSync(path.join(dir, 'stream-new222.mp4'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'capture-1.jpg'))).toBe(true);
  });

  it('deletes expired streams (>30m), stale temp clips (>5m), and old screenshots (>24h)', () => {
    const dir = makeTempDir();
    const now = Date.now();

    const expiredStream = path.join(dir, 'stream-expired.mp4');
    const staleTmp = path.join(dir, 'stream-abc.tmp.mp4');
    const oldClip = path.join(dir, 'capture-1-clip.mp4');
    const oldImage = path.join(dir, 'capture-old.jpg');
    const freshImage = path.join(dir, 'custom-fresh.png');

    fs.writeFileSync(expiredStream, 'video');
    fs.writeFileSync(staleTmp, 'tmp');
    fs.writeFileSync(oldClip, 'clip');
    fs.writeFileSync(oldImage, 'old-img');
    fs.writeFileSync(freshImage, 'fresh-img');

    const setAge = (file: string, ageMs: number) => {
      const t = new Date(now - ageMs);
      fs.utimesSync(file, t, t);
    };

    setAge(expiredStream, 35 * 60 * 1000);
    setAge(staleTmp, 6 * 60 * 1000);
    setAge(oldClip, 6 * 60 * 1000);
    setAge(oldImage, 25 * 60 * 60 * 1000);
    setAge(freshImage, 5 * 60 * 1000);

    const stats = cleanupUploadsDir({ uploadsDir: dir, nowMs: now });

    expect(stats.deletedStreams).toBe(1);
    expect(stats.deletedTempFiles).toBe(2);
    expect(stats.deletedOldImages).toBe(1);
    expect(fs.existsSync(expiredStream)).toBe(false);
    expect(fs.existsSync(staleTmp)).toBe(false);
    expect(fs.existsSync(oldClip)).toBe(false);
    expect(fs.existsSync(oldImage)).toBe(false);
    expect(fs.existsSync(freshImage)).toBe(true);
  });

  it('wipes all streams immediately when maxStreamFiles is 0 (shutdown)', () => {
    const dir = makeTempDir();
    fs.writeFileSync(path.join(dir, 'stream-active.mp4'), 'video');
    fs.writeFileSync(path.join(dir, 'stream-active.tmp.mp4'), 'tmp');

    const stats = cleanupUploadsDir({ uploadsDir: dir, maxStreamFiles: 0 });
    expect(stats.deletedStreams).toBe(1);
    expect(stats.deletedTempFiles).toBe(1);
    expect(fs.existsSync(path.join(dir, 'stream-active.mp4'))).toBe(false);
  });
});
