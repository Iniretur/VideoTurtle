import type { AppLanguage, AppMascot, AppTheme } from '../types';

export const APPEARANCE_CACHE_KEY = 'videoturtle_appearance_cache';

export interface CachedAppearance {
  theme?: AppTheme;
  mascot?: AppMascot;
  language?: AppLanguage;
  cursorDefault?: string;
  cursorPointer?: string;
  uiScale?: number;
}

export function readAppearanceCache(): CachedAppearance {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(APPEARANCE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: CachedAppearance = {};
    if (parsed.theme === 'dark' || parsed.theme === 'light') out.theme = parsed.theme;
    if (parsed.mascot === 'frog' || parsed.mascot === 'turtle') out.mascot = parsed.mascot;
    if (parsed.language === 'uk' || parsed.language === 'ru') out.language = parsed.language;
    if (typeof parsed.cursorDefault === 'string' && parsed.cursorDefault.trim()) {
      out.cursorDefault = parsed.cursorDefault.trim();
    }
    if (typeof parsed.cursorPointer === 'string' && parsed.cursorPointer.trim()) {
      out.cursorPointer = parsed.cursorPointer.trim();
    }
    if (typeof parsed.uiScale === 'number' && parsed.uiScale >= 75 && parsed.uiScale <= 125) {
      out.uiScale = Math.round(parsed.uiScale);
    }
    return out;
  } catch {
    return {};
  }
}

export function writeAppearanceCache(patch: CachedAppearance): CachedAppearance {
  const merged: CachedAppearance = {
    ...readAppearanceCache(),
    ...Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined && v !== '')
    ),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }
  return merged;
}
