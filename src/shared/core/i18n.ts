/**
 * Lightweight zero-dependency ZH/EN Internationalization (i18n) foundation
 * for BoboChess (《星穹弈境》) global GitHub & overseas H5 expansion.
 */
import { useEffect, useState } from 'react';

export type AppLocale = 'zh' | 'en';

const LOCALE_STORAGE_KEY = 'bobochess_locale_v1';

const DICT: Record<AppLocale, Record<string, string>> = {
  zh: {
    brandName: '星穹弈境 · BoboChess',
    playNow: '立即开始对局',
    modeHyper: '2合1 极速爽局',
    modeRanked: '3合1 经典排位',
    vault: '星穹藏品',
    sponsor: '创始者赞助',
    leaderboard: '天梯排行',
    settings: '画面与设置',
    openSourceNotice: '开源引擎 (AGPL-3.0) · 官方服 bobochess.top',
  },
  en: {
    brandName: 'BoboChess · Astral Arena',
    playNow: 'Play Match Now',
    modeHyper: '2-for-1 Hyper Mode',
    modeRanked: '3-for-1 Classic Ranked',
    vault: 'Starlight Vault',
    sponsor: 'Founder Sponsor',
    leaderboard: 'Leaderboard',
    settings: 'Settings',
    openSourceNotice: 'Open-Core (AGPL-3.0) · Official Server bobochess.top',
  },
};

const listeners = new Set<(loc: AppLocale) => void>();

export function getCurrentLocale(): AppLocale {
  if (typeof window === 'undefined') return 'zh';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
    const nav = String(window.navigator.language || '').toLowerCase();
    return nav.startsWith('zh') ? 'zh' : 'en';
  } catch {
    return 'zh';
  }
}

export function setAppLocale(locale: AppLocale): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }
  listeners.forEach((fn) => fn(locale));
}

export function t(key: string, locale: AppLocale = getCurrentLocale()): string {
  return DICT[locale]?.[key] ?? DICT.zh[key] ?? key;
}

export function useLocale(): readonly [AppLocale, (next: AppLocale) => void] {
  const [locale, setLoc] = useState<AppLocale>(() => getCurrentLocale());
  useEffect(() => {
    listeners.add(setLoc);
    return () => {
      listeners.delete(setLoc);
    };
  }, []);
  return [locale, setAppLocale] as const;
}
