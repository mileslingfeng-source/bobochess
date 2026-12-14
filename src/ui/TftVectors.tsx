import React from 'react';

/**
 * High-precision SVG Vector Components for the AAA TFT / 《金铲铲之战》 Fantasy UI.
 */

export function GoldenSpatulaLogoSvg({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="gsGold" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff4b8" />
          <stop offset="45%" stopColor="#f5c452" />
          <stop offset="100%" stopColor="#9e6b18" />
        </linearGradient>
        <linearGradient id="gsGem" x1="20" y1="16" x2="44" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#72f2ff" />
          <stop offset="100%" stopColor="#2668e8" />
        </linearGradient>
      </defs>
      {/* Outer Hextech Octagon Crest */}
      <polygon
        points="32,3 55,15 59,39 32,61 5,39 9,15"
        fill="rgba(10,20,38,0.88)"
        stroke="url(#gsGold)"
        strokeWidth="3"
      />
      <polygon
        points="32,8 50,18 53,37 32,55 11,37 14,18"
        fill="none"
        stroke="rgba(114,242,255,0.45)"
        strokeWidth="1.2"
      />
      {/* Stylized Golden Spatula Silhouette */}
      <path
        d="M23 16 L41 16 L43 32 C43 35 40 37 36 37 L35 37 L35 50 C35 52 29 52 29 50 L29 37 L28 37 C24 37 21 35 21 32 Z"
        fill="url(#gsGold)"
      />
      {/* Spatula Glowing Arcane Slots */}
      <rect x="26" y="20" width="2.6" height="11" rx="1.3" fill="url(#gsGem)" />
      <rect x="30.7" y="19" width="2.6" height="13" rx="1.3" fill="url(#gsGem)" />
      <rect x="35.4" y="20" width="2.6" height="11" rx="1.3" fill="url(#gsGem)" />
      {/* Crown Sparkle */}
      <circle cx="32" cy="11" r="2.2" fill="#fff6c2" />
    </svg>
  );
}

export function RankCrestSvg({ color = '#72d8ff', size = 46 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`rcMetal_${color.replace('#', '')}`} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="40%" stopColor={color} />
          <stop offset="100%" stopColor="#1c273b" />
        </linearGradient>
      </defs>
      {/* Winged Shield Backing */}
      <path
        d="M32 5 L52 14 L50 38 L32 58 L14 38 L12 14 Z"
        fill="rgba(11,20,38,0.92)"
        stroke={`url(#rcMetal_${color.replace('#', '')})`}
        strokeWidth="3.2"
      />
      {/* Wing accents */}
      <path d="M11 19 L4 14 L8 28 Z" fill={color} opacity="0.82" />
      <path d="M53 19 L60 14 L56 28 Z" fill={color} opacity="0.82" />
      {/* Center Diamond Core */}
      <polygon points="32,16 42,30 32,45 22,30" fill={color} opacity="0.9" />
      <polygon points="32,20 38,30 32,40 26,30" fill="#ffffff" opacity="0.55" />
      <circle cx="32" cy="10" r="2.4" fill="#ffe694" />
    </svg>
  );
}

export function HextechCompassSvg({ size = 210 }: { size?: number }) {
  return (
    <svg className="hextech-compass-svg" width={size} height={size} viewBox="0 0 220 220" fill="none" aria-hidden="true">
      <circle cx="110" cy="110" r="98" stroke="rgba(245,204,96,0.42)" strokeWidth="2" strokeDasharray="10 6" />
      <circle cx="110" cy="110" r="84" stroke="rgba(94,226,255,0.68)" strokeWidth="2.5" strokeDasharray="34 14" />
      <polygon points="110,8 118,28 102,28" fill="#ffd966" />
      <polygon points="110,212 118,192 102,192" fill="#ffd966" />
      <polygon points="8,110 28,102 28,118" fill="#5ce8ff" />
      <polygon points="212,110 192,102 192,118" fill="#5ce8ff" />
      <circle cx="110" cy="110" r="66" stroke="rgba(255,222,125,0.85)" strokeWidth="3" />
    </svg>
  );
}

export function PlaySwordsSvg({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 19L19 5M14 5H19V10" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 19L5 5M10 5H5V10" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 16L11 19M16 16L13 19" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function TrophyVectorSvg({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 4H17V10C17 12.76 14.76 15 12 15C9.24 15 7 12.76 7 10V4Z" stroke="currentColor" strokeWidth="2" />
      <path d="M7 6H4V9C4 10.66 5.34 12 7 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M17 6H20V9C20 10.66 18.66 12 17 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 15V19M8 20H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SummonPlusSvg({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <polygon
        points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
        fill="rgba(38,118,214,0.18)"
        stroke="rgba(108,224,255,0.72)"
        strokeWidth="2"
      />
      <path d="M24 15V33M15 24H33" stroke="#9ef0ff" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Distinct official League of Legends Champion Splash Portraits for all 8 players
 * in the Preparation Chamber & Loading Screen (replaces identical robot emojis!).
 */
const SEAT_SPLASH_ALIASES = [
  'Lux',         // Seat 0 (Host)
  'Braum',       // Bot 1 (极地战神)
  'Darius',      // Bot 2 (诺克萨斯)
  'Ahri',        // Bot 3 (德玛法王 / 艾欧)
  'Zed',         // Bot 4 (影流之主)
  'Kaisa',       // Bot 5 (虚空主宰)
  'Jinx',        // Bot 6 (祖安重炮)
  'AurelionSol', // Bot 7 (飞升九五)
];

export function getSeatSplashUrl(seatIndex: number, botId?: string): string {
  const byBotId: Record<string, string> = {
    bot_1: 'Braum',
    bot_2: 'Darius',
    bot_3: 'Lux',
    bot_4: 'Zed',
    bot_5: 'Kaisa',
    bot_6: 'Jinx',
    bot_7: 'AurelionSol',
    bot_freljord: 'Braum',
    bot_noxus: 'Darius',
    bot_demacia: 'Lux',
    bot_assassin: 'Zed',
    bot_void: 'Kaisa',
    bot_zaun: 'Jinx',
    bot_fast9: 'AurelionSol',
  };
  const alias = (botId && byBotId[botId]) || SEAT_SPLASH_ALIASES[seatIndex % SEAT_SPLASH_ALIASES.length];
  return `https://game.gtimg.cn/images/lol/act/img/champion/${alias}.png`;
}

let seatPortraitsPreloaded = false;
export function preloadSeatPortraits(): void {
  if (seatPortraitsPreloaded || typeof window === 'undefined') return;
  seatPortraitsPreloaded = true;
  for (const alias of SEAT_SPLASH_ALIASES) {
    const img = new Image();
    img.decoding = 'async';
    img.src = `https://game.gtimg.cn/images/lol/act/img/champion/${alias}.png`;
  }
}
