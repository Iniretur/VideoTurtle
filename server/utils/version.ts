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

export interface LatestReleaseInfo {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  releaseUrl: string;
  releaseNotes: string;
  assetUrl: string | null;
  assetName: string | null;
}

interface ReleaseCache {
  checkedAt: number;
  latestVersion: string | null;
  releaseUrl: string;
  releaseNotes: string;
  assetUrl: string | null;
  assetName: string | null;
}

let cachedRelease: ReleaseCache | null = null;
const CACHE_TTL_MS = 3 * 60 * 1000;

export async function checkGitHubLatestRelease(
  currentVersion: string,
  fetchFn: FetchLike = fetch,
  bypassCache = false
): Promise<LatestReleaseInfo> {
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
      releaseNotes: cachedRelease.releaseNotes,
      assetUrl: cachedRelease.assetUrl,
      assetName: cachedRelease.assetName,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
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
        body?: string;
        assets?: Array<{ name?: string; browser_download_url?: string }>;
      };
      const latestVersion = json.tag_name ? json.tag_name.replace(/^v/i, '') : null;
      const releaseUrl = json.html_url || defaultReleasesPage;
      const zipAsset = (json.assets || []).find(
        (a) => a.name && /^VideoTurtle-.*\.zip$/i.test(a.name) && a.browser_download_url
      );

      const releaseNotes = (json.body || '').trim();
      const assetUrl = zipAsset?.browser_download_url || null;
      const assetName = zipAsset?.name || null;

      cachedRelease = {
        checkedAt: Date.now(),
        latestVersion,
        releaseUrl,
        releaseNotes,
        assetUrl,
        assetName,
      };
      return {
        currentVersion,
        latestVersion,
        updateAvailable: latestVersion
          ? isNewerSemver(currentVersion, latestVersion)
          : false,
        releaseUrl,
        releaseNotes,
        assetUrl,
        assetName,
      };
    }
  } catch {
    // Non-blocking check
  }

  return {
    currentVersion,
    latestVersion: null,
    updateAvailable: false,
    releaseUrl: defaultReleasesPage,
    releaseNotes: '',
    assetUrl: null,
    assetName: null,
  };
}
