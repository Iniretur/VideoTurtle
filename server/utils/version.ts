import fs from 'node:fs';
import path from 'node:path';
import { FetchLike } from '../services/videoAnalyzer.js';

export function getLocalAppVersion(): string {
  try {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const raw = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as { version?: string };
    return raw.version || '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export function isNewerSemver(current: string, latest: string): boolean {
  const clean = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => Number(n) || 0);

  const cur = clean(current);
  const lat = clean(latest);
  const len = Math.max(cur.length, lat.length, 3);
  for (let i = 0; i < len; i++) {
    const a = cur[i] || 0;
    const b = lat[i] || 0;
    if (b > a) return true;
    if (b < a) return false;
  }
  return false;
}

interface ReleaseCache {
  checkedAt: number;
  latestVersion: string | null;
  releaseUrl: string;
}

let cachedRelease: ReleaseCache | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000;

export async function checkGitHubLatestRelease(
  currentVersion: string,
  fetchFn: FetchLike = fetch,
  bypassCache = false
): Promise<{
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseUrl: string;
}> {
  const repo = process.env.GITHUB_REPO || 'Iniretur/VideoTurtle';
  const defaultReleasesPage = `https://github.com/${repo}/releases`;

  if (
    !bypassCache &&
    cachedRelease &&
    Date.now() - cachedRelease.checkedAt < CACHE_TTL_MS
  ) {
    return {
      currentVersion,
      latestVersion: cachedRelease.latestVersion,
      updateAvailable: cachedRelease.latestVersion
        ? isNewerSemver(currentVersion, cachedRelease.latestVersion)
        : false,
      releaseUrl: cachedRelease.releaseUrl,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetchFn(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `VideoTurtle/${currentVersion}`,
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        tag_name?: string;
        html_url?: string;
      };
      const latestVersion = json.tag_name ? json.tag_name.replace(/^v/i, '') : null;
      const releaseUrl = json.html_url || defaultReleasesPage;
      cachedRelease = {
        checkedAt: Date.now(),
        latestVersion,
        releaseUrl,
      };
      return {
        currentVersion,
        latestVersion,
        updateAvailable: latestVersion
          ? isNewerSemver(currentVersion, latestVersion)
          : false,
        releaseUrl,
      };
    }
  } catch {
    // Non-blocking check: silently fall back if offline or GitHub API rate-limited
  }

  cachedRelease = {
    checkedAt: Date.now(),
    latestVersion: null,
    releaseUrl: defaultReleasesPage,
  };

  return {
    currentVersion,
    latestVersion: null,
    updateAvailable: false,
    releaseUrl: defaultReleasesPage,
  };
}
