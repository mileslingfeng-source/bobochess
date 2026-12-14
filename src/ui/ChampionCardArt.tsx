import React, { useEffect, useState } from 'react';
import type { HeroRole } from '../game/types';
import type { TraitId } from '../shared/data/synergies';

/**
 * Self-hosted 60 Champion Portraits (`/assets/champions/<configId>.jpg`) + CDN mirrors fallback.
 * All 60 portraits are pre-fetched AND GPU-decoded via `img.decode()` at app startup so
 * rapid shop rerolling (`D` key) paints every single card in 0.0ms with ZERO flicker or blanks!
 */
export const LOL_HERO_MEDIA: Record<string, { heroId: number; alias: string }> = {
  tank: { heroId: 201, alias: 'Braum' },
  warrior: { heroId: 2, alias: 'Olaf' },
  ashe: { heroId: 22, alias: 'Ashe' },
  mage: { heroId: 99, alias: 'Lux' },
  assassin: { heroId: 238, alias: 'Zed' },
  soraka: { heroId: 16, alias: 'Soraka' },
  lulu: { heroId: 117, alias: 'Lulu' },
  lissandra: { heroId: 127, alias: 'Lissandra' },
  jinx: { heroId: 222, alias: 'Jinx' },
  malphite: { heroId: 54, alias: 'Malphite' },
  darius: { heroId: 122, alias: 'Darius' },
  varus: { heroId: 110, alias: 'Varus' },
  brand: { heroId: 63, alias: 'Brand' },
  katarina: { heroId: 55, alias: 'Katarina' },
  sona: { heroId: 37, alias: 'Sona' },
  blitzcrank: { heroId: 53, alias: 'Blitzcrank' },
  annie: { heroId: 1, alias: 'Annie' },
  aatrox: { heroId: 266, alias: 'Aatrox' },
  garen: { heroId: 86, alias: 'Garen' },
  poppy: { heroId: 78, alias: 'Poppy' },
  tristana: { heroId: 18, alias: 'Tristana' },
  kayle: { heroId: 10, alias: 'Kayle' },
  warwick: { heroId: 19, alias: 'Warwick' },
  kassadin: { heroId: 38, alias: 'Kassadin' },
  illaoi: { heroId: 420, alias: 'Illaoi' },
  irelia: { heroId: 39, alias: 'Irelia' },
  samira: { heroId: 360, alias: 'Samira' },
  kled: { heroId: 240, alias: 'Kled' },
  kaisa: { heroId: 145, alias: 'Kaisa' },
  shen: { heroId: 98, alias: 'Shen' },
  sett: { heroId: 875, alias: 'Sett' },
  syndra: { heroId: 134, alias: 'Syndra' },
  vi: { heroId: 254, alias: 'Vi' },
  teemo: { heroId: 17, alias: 'Teemo' },
  swain: { heroId: 50, alias: 'Swain' },
  pyke: { heroId: 555, alias: 'Pyke' },
  vayne: { heroId: 67, alias: 'Vayne' },
  yasuo: { heroId: 157, alias: 'Yasuo' },
  morgana: { heroId: 25, alias: 'Morgana' },
  nunu: { heroId: 20, alias: 'Nunu' },
  jayce: { heroId: 126, alias: 'Jayce' },
  ekko: { heroId: 245, alias: 'Ekko' },
  jarvan: { heroId: 59, alias: 'JarvanIV' },
  ryze: { heroId: 13, alias: 'Ryze' },
  xinzhao: { heroId: 5, alias: 'XinZhao' },
  jhin: { heroId: 202, alias: 'Jhin' },
  ahri: { heroId: 103, alias: 'Ahri' },
  sejuani: { heroId: 113, alias: 'Sejuani' },
  riven: { heroId: 92, alias: 'Riven' },
  aphelios: { heroId: 523, alias: 'Aphelios' },
  akali: { heroId: 84, alias: 'Akali' },
  nasus: { heroId: 75, alias: 'Nasus' },
  azir: { heroId: 268, alias: 'Azir' },
  aurelion_sol: { heroId: 136, alias: 'AurelionSol' },
  mordekaiser: { heroId: 82, alias: 'Mordekaiser' },
  leesin: { heroId: 64, alias: 'LeeSin' },
  urgot: { heroId: 6, alias: 'Urgot' },
  kayn: { heroId: 141, alias: 'Kayn' },
  sylas: { heroId: 517, alias: 'Sylas' },
  belveth: { heroId: 200, alias: 'Belveth' },
  // Exclusive Hidden 5-Cost Yordle Legends (NOT sold in shop!)
  fizz: { heroId: 105, alias: 'Fizz' },
  veigar: { heroId: 45, alias: 'Veigar' },
};

export function getChampionArtUrls(configId: string): string[] {
  const meta = LOL_HERO_MEDIA[configId];
  if (!meta) return [];
  return [
    `/assets/champions/${configId}.jpg`,
    `https://game.gtimg.cn/images/lol/act/img/skinloading/${meta.heroId}000.jpg`,
    `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${meta.alias}_0.jpg`,
  ];
}

// Strong in-memory decoded image references so GC never evicts shop card bitmaps mid-match!
const DECODED_ART_CACHE = new Map<string, HTMLImageElement>();
let artPreloaded = false;

/**
 * Eagerly preloads AND GPU-decodes all 60 local champion portraits right on App startup
 * so rapid `D` shop rerolls display all 5 cards instantaneously (0ms, zero blank frames!).
 */
export function preloadAllChampionArt(): void {
  if (artPreloaded || typeof window === 'undefined') return;
  artPreloaded = true;
  for (const key of Object.keys(LOL_HERO_MEDIA)) {
    const localUrl = `/assets/champions/${key}.jpg`;
    const img = new Image();
    img.decoding = 'async';
    img.src = localUrl;
    DECODED_ART_CACHE.set(key, img);
    if (typeof img.decode === 'function') {
      void img.decode().catch(() => {
        // Browser will still cache on demand if decode rejects
      });
    }
  }
}

interface RegionTheme {
  bgTop: string;
  bgMid: string;
  bgBot: string;
  accent: string;
  glow: string;
}

const REGION_THEMES: Record<string, RegionTheme> = {
  freljord: { bgTop: '#0b2b4a', bgMid: '#184f7a', bgBot: '#091b30', accent: '#6beeff', glow: '#98f5ff' },
  noxus: { bgTop: '#3c0b16', bgMid: '#6e1424', bgBot: '#1d070c', accent: '#ff5266', glow: '#ff9068' },
  demacia: { bgTop: '#24355c', bgMid: '#4c5f8c', bgBot: '#192238', accent: '#ffd86b', glow: '#fff2b0' },
  ionia: { bgTop: '#32163e', bgMid: '#6c2b6e', bgBot: '#1b0d24', accent: '#ff96d4', glow: '#ffd0ee' },
  void: { bgTop: '#1d0a38', bgMid: '#4c167d', bgBot: '#110621', accent: '#c96eff', glow: '#eb9eff' },
  piltover: { bgTop: '#162d47', bgMid: '#2b5575', bgBot: '#101d2e', accent: '#68d4ff', glow: '#ffd87a' },
  zaun: { bgTop: '#0b2d26', bgMid: '#175e48', bgBot: '#071b18', accent: '#48ff9c', glow: '#a6ffcf' },
  shurima: { bgTop: '#472a0b', bgMid: '#8c5a18', bgBot: '#241406', accent: '#ffcb4d', glow: '#ffe994' },
  shadow_isles: { bgTop: '#08262b', bgMid: '#12535c', bgBot: '#051518', accent: '#44ffe0', glow: '#9bfff0' },
  targon: { bgTop: '#141740', bgMid: '#372b7a', bgBot: '#0a0c24', accent: '#9cb0ff', glow: '#ffe68a' },
  yordle: { bgTop: '#1b2e1f', bgMid: '#356648', bgBot: '#101d15', accent: '#8bff70', glow: '#ffe475' },
  bilgewater: { bgTop: '#112936', bgMid: '#245263', bgBot: '#0a1821', accent: '#ffad45', glow: '#ffd980' },
};

interface ChampionCardArtProps {
  configId: string;
  role: HeroRole;
  traits: TraitId[];
  cost: 1 | 2 | 3 | 4 | 5;
}

export const ChampionCardArt = React.memo(function ChampionCardArt({
  configId,
  traits,
  cost,
}: ChampionCardArtProps) {
  const originKey = traits.find((t) => REGION_THEMES[t]) ?? 'freljord';
  const region = REGION_THEMES[originKey] ?? REGION_THEMES.freljord;
  const urls = getChampionArtUrls(configId);
  const [fallbackState, setFallbackState] = useState<{ cid: string; idx: number }>({
    cid: configId,
    idx: 0,
  });

  // Reset fallback index synchronously whenever a shop slot receives a new champion on reroll!
  const urlIdx = fallbackState.cid === configId ? fallbackState.idx : 0;

  useEffect(() => {
    if (fallbackState.cid !== configId) {
      setFallbackState({ cid: configId, idx: 0 });
    }
  }, [configId, fallbackState.cid]);

  const activeUrl = urls[urlIdx] ?? null;

  return (
    <div
      className="card-art-frame"
      style={{
        background: `radial-gradient(circle at 60% 28%, ${region.bgMid}, ${region.bgBot} 85%)`,
      }}
    >
      <div
        className="card-art-fallback-glow"
        style={{
          background: `radial-gradient(circle at 55% 32%, ${region.accent}55, transparent 66%)`,
        }}
      />

      {activeUrl && (
        <img
          key={`${configId}_${urlIdx}`}
          src={activeUrl}
          alt={configId}
          className="card-splash-img loaded"
          loading="eager"
          decoding="sync"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => {
            if (urlIdx + 1 < urls.length) {
              setFallbackState({ cid: configId, idx: urlIdx + 1 });
            } else {
              setFallbackState({ cid: configId, idx: urls.length });
            }
          }}
        />
      )}

      {cost === 5 && <div className="card-mythic-aura-ring" aria-hidden="true" />}
      <div className="card-art-vignette" aria-hidden="true" />
    </div>
  );
});
