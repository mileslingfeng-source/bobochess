/**
 * Authentic 《金铲铲之战》 / TFT Ranked Tier & Elo Rating System
 * Tiers (10):
 *  - Regular (IV / III / II / I, 100 LP each): 黑铁 -> 青铜 -> 白银 -> 黄金 -> 铂金 -> 翡翠 -> 钻石
 *  - Apex (Pure LP): 超凡大师 (0+ LP) -> 傲世宗师 (300+ LP) -> 最强王者 (600+ LP)
 *
 * Official 《金铲铲之战》 Protection Rules:
 *  1. Tier Demotion Shield (大段位不掉段): Losing at 0 LP in Bronze IV / Silver IV / Gold IV / Platinum IV / Emerald IV / Diamond IV / Master 0 LP will NEVER demote to the lower major tier.
 *  2. Division 0 LP Buffer (小段零点缓冲): Losing LP when > 0 LP inside a non-IV division clamps at 0 LP once before demoting to 75 LP of the lower division on a subsequent bottom-4 finish.
 *  3. Guaranteed Top-4 Gain & Bottom-4 Loss: Top 4 always gains >= +10 LP; Bottom 4 always loses <= -10 LP (before protection clamps).
 */

export interface RankTierInfo {
  tierId: string;
  tierIndex: number;
  tierName: string;
  division: string; // IV, III, II, I or '' for Master+
  lp: number;
  icon: string;
  color: string;
  elo: number;
  nextPromotionElo: number | null;
  seasonRewardDesc: string;
}

export interface RankTierMeta {
  tierId: string;
  tierIndex: number;
  tierName: string;
  icon: string;
  color: string;
  minElo: number;
  hasDivisions: boolean;
  lpToPromote: number;
  demotionShield: boolean;
  seasonRewardDesc: string;
  seasonRewardGold: number;
  seasonRewardShards: number;
  seasonRewardPacks: number;
}

const TIER_BANDS: RankTierMeta[] = [
  {
    tierId: 'tier_0',
    tierIndex: 0,
    tierName: '黑铁',
    icon: '🔩',
    color: '#8f969e',
    minElo: 0,
    hasDivisions: true,
    lpToPromote: 100,
    demotionShield: true,
    seasonRewardDesc: '星币 ×200 · 赛季参与徽章',
    seasonRewardGold: 200,
    seasonRewardShards: 5,
    seasonRewardPacks: 0,
  },
  {
    tierId: 'tier_1',
    tierIndex: 1,
    tierName: '青铜',
    icon: '🥉',
    color: '#cd8c52',
    minElo: 400,
    hasDivisions: true,
    lpToPromote: 100,
    demotionShield: true,
    seasonRewardDesc: '星币 ×400 · 星灵碎片 ×10',
    seasonRewardGold: 400,
    seasonRewardShards: 10,
    seasonRewardPacks: 0,
  },
  {
    tierId: 'tier_2',
    tierIndex: 2,
    tierName: '白银',
    icon: '🥈',
    color: '#c4d8e8',
    minElo: 800,
    hasDivisions: true,
    lpToPromote: 100,
    demotionShield: true,
    seasonRewardDesc: '星币 ×600 · 星灵碎片 ×20 · 召唤包 ×1',
    seasonRewardGold: 600,
    seasonRewardShards: 20,
    seasonRewardPacks: 1,
  },
  {
    tierId: 'tier_3',
    tierIndex: 3,
    tierName: '黄金',
    icon: '🥇',
    color: '#ffd452',
    minElo: 1200,
    hasDivisions: true,
    lpToPromote: 100,
    demotionShield: true,
    seasonRewardDesc: '赛季胜利小小英雄 · 召唤包 ×2 · 黄金框',
    seasonRewardGold: 1000,
    seasonRewardShards: 35,
    seasonRewardPacks: 2,
  },
  {
    tierId: 'tier_4',
    tierIndex: 4,
    tierName: '铂金',
    icon: '💠',
    color: '#4ee6d4',
    minElo: 1600,
    hasDivisions: true,
    lpToPromote: 100,
    demotionShield: true,
    seasonRewardDesc: '召唤包 ×3 · 星灵碎片 ×50 · 铂金框',
    seasonRewardGold: 1400,
    seasonRewardShards: 50,
    seasonRewardPacks: 3,
  },
  {
    tierId: 'tier_5',
    tierIndex: 5,
    tierName: '翡翠',
    icon: '💚',
    color: '#39e88a',
    minElo: 2000,
    hasDivisions: true,
    lpToPromote: 100,
    demotionShield: true,
    seasonRewardDesc: '召唤包 ×4 · 星灵碎片 ×80 · 翡翠框',
    seasonRewardGold: 1800,
    seasonRewardShards: 80,
    seasonRewardPacks: 4,
  },
  {
    tierId: 'tier_6',
    tierIndex: 6,
    tierName: '钻石',
    icon: '💎',
    color: '#6cb8ff',
    minElo: 2400,
    hasDivisions: true,
    lpToPromote: 100,
    demotionShield: true,
    seasonRewardDesc: '召唤包 ×5 · 星灵碎片 ×120 · 钻石流光框',
    seasonRewardGold: 2400,
    seasonRewardShards: 120,
    seasonRewardPacks: 5,
  },
  {
    tierId: 'tier_7',
    tierIndex: 7,
    tierName: '超凡大师',
    icon: '🔮',
    color: '#cc6bff',
    minElo: 2800,
    hasDivisions: false,
    lpToPromote: 300,
    demotionShield: true,
    seasonRewardDesc: '召唤包 ×8 · 史诗碎片 ×150 · 大师紫晶框',
    seasonRewardGold: 3200,
    seasonRewardShards: 150,
    seasonRewardPacks: 8,
  },
  {
    tierId: 'tier_8',
    tierIndex: 8,
    tierName: '傲世宗师',
    icon: '🔥',
    color: '#ff5268',
    minElo: 3100,
    hasDivisions: false,
    lpToPromote: 300,
    demotionShield: false,
    seasonRewardDesc: '召唤包 ×12 · 传说碎片 ×200 · 宗师烈焰框',
    seasonRewardGold: 4500,
    seasonRewardShards: 200,
    seasonRewardPacks: 12,
  },
  {
    tierId: 'tier_9',
    tierIndex: 9,
    tierName: '最强王者',
    icon: '👑',
    color: '#ffe066',
    minElo: 3400,
    hasDivisions: false,
    lpToPromote: 0,
    demotionShield: false,
    seasonRewardDesc: '召唤包 ×20 · 传说小小英雄自选碎片 ×300 · 王者至尊框',
    seasonRewardGold: 6000,
    seasonRewardShards: 300,
    seasonRewardPacks: 20,
  },
];

export const RANK_TIERS = TIER_BANDS.map((b) => ({
  tierId: b.tierId,
  tierIndex: b.tierIndex,
  tierName: b.tierName,
  icon: b.icon,
  color: b.color,
  minElo: b.minElo,
  hasDivisions: b.hasDivisions,
  seasonRewardDesc: b.seasonRewardDesc,
  seasonRewardGold: b.seasonRewardGold,
  seasonRewardShards: b.seasonRewardShards,
  seasonRewardPacks: b.seasonRewardPacks,
}));

export function eloToRank(elo: number): RankTierInfo {
  const safeElo = Math.max(0, Math.round(elo));
  let band = TIER_BANDS[0];
  for (const b of TIER_BANDS) {
    if (safeElo >= b.minElo) band = b;
  }

  const nextBand = TIER_BANDS[band.tierIndex + 1] ?? null;

  if (!band.hasDivisions) {
    // Master+ LP is measured from Master floor (2800), matching TFT / JinChanChan
    const masterFloor = TIER_BANDS[7].minElo;
    return {
      tierId: band.tierId,
      tierIndex: band.tierIndex,
      tierName: band.tierName,
      division: '',
      lp: Math.max(0, safeElo - masterFloor),
      icon: band.icon,
      color: band.color,
      elo: safeElo,
      nextPromotionElo: nextBand ? nextBand.minElo : null,
      seasonRewardDesc: band.seasonRewardDesc,
    };
  }

  const offset = safeElo - band.minElo;
  const divIdx = Math.min(3, Math.floor(offset / 100));
  const divisions = ['IV', 'III', 'II', 'I'];
  const nextDivElo = band.minElo + (divIdx + 1) * 100;
  return {
    tierId: band.tierId,
    tierIndex: band.tierIndex,
    tierName: band.tierName,
    division: divisions[divIdx],
    lp: offset % 100,
    icon: band.icon,
    color: band.color,
    elo: safeElo,
    nextPromotionElo: nextDivElo,
    seasonRewardDesc: band.seasonRewardDesc,
  };
}

/**
 * 8-Player Placement Elo / LP Delta (1st-4th gain, 5th-8th lose), adjusted slightly by lobby average Elo.
 */
const BASE_PLACEMENT_DELTAS = [46, 32, 20, 10, -10, -20, -32, -44];

export function calculatePlacementEloDelta(
  placement: number, // 1..8
  playerElo: number,
  lobbyAvgElo: number,
): number {
  const idx = Math.min(7, Math.max(0, placement - 1));
  const base = BASE_PLACEMENT_DELTAS[idx];
  const diffFactor = Math.max(-10, Math.min(10, Math.round((lobbyAvgElo - playerElo) / 60)));
  const raw = base + diffFactor;
  // Guarantee Top 4 always gains >= +10 LP and Bottom 4 always loses <= -10 LP
  if (placement <= 4) return Math.max(10, raw);
  return Math.min(-10, raw);
}

export interface RankedEloUpdateResult {
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  promoted: boolean;
  demotionProtected: boolean;
  protectionReason?: string;
}

/**
 * Apply authentic 《金铲铲之战》 LP change with:
 *  - Major Tier Demotion Shield (Bronze IV ~ Diamond IV & Master 0 LP cannot drop a major tier)
 *  - Division 0 LP Buffer (dropping below a division floor from >0 LP clamps at 0 LP once)
 */
export function applyRankedEloChange(
  eloBefore: number,
  placement: number,
  lobbyAvgElo: number,
): RankedEloUpdateResult {
  const safeBefore = Math.max(0, Math.round(eloBefore));
  const rawDelta = calculatePlacementEloDelta(placement, safeBefore, lobbyAvgElo);
  const beforeRank = eloToRank(safeBefore);

  if (rawDelta >= 0) {
    const eloAfter = safeBefore + rawDelta;
    const afterRank = eloToRank(eloAfter);
    const promoted =
      afterRank.tierIndex > beforeRank.tierIndex ||
      (afterRank.tierIndex === beforeRank.tierIndex && afterRank.division !== beforeRank.division);
    return {
      eloBefore: safeBefore,
      eloAfter,
      eloDelta: rawDelta,
      promoted,
      demotionProtected: false,
    };
  }

  let eloAfter = Math.max(0, safeBefore + rawDelta);
  let demotionProtected = false;
  let protectionReason: string | undefined;

  const band = TIER_BANDS[beforeRank.tierIndex];

  // 1. Major Tier Demotion Shield (Bronze IV ~ Master 0 LP never drops below tier floor)
  if (band.demotionShield && eloAfter < band.minElo) {
    eloAfter = band.minElo;
    demotionProtected = true;
    protectionReason = `${band.tierName}大段位保护生效，不掉大段`;
  } else if (band.hasDivisions) {
    // 2. Division 0 LP Buffer: if player started above the current division floor and would drop below it, clamp to 0 LP once
    const currentDivFloor = Math.floor(safeBefore / 100) * 100;
    if (safeBefore > currentDivFloor && eloAfter < currentDivFloor) {
      eloAfter = currentDivFloor;
      demotionProtected = true;
      protectionReason = `小段位 0 胜点保护生效`;
    } else if (safeBefore === currentDivFloor && eloAfter < currentDivFloor) {
      // Already at 0 LP in a non-IV division -> demote to 75 LP of the lower division
      eloAfter = Math.max(band.minElo, currentDivFloor - 25);
    }
  }

  return {
    eloBefore: safeBefore,
    eloAfter,
    eloDelta: eloAfter - safeBefore,
    promoted: false,
    demotionProtected,
    protectionReason,
  };
}

/**
 * Official season soft reset: drops ~1.5 major tiers (floor Bronze IV for Gold+, Iron IV for lower).
 */
export function computeSeasonSoftResetElo(elo: number): number {
  const safe = Math.max(0, Math.round(elo));
  if (safe >= 2800) return 1600; // Master+ -> Platinum IV
  if (safe >= 2400) return 1400; // Diamond -> Gold II
  if (safe >= 2000) return 1200; // Emerald -> Gold IV
  if (safe >= 1600) return 900;  // Platinum -> Silver III
  if (safe >= 1200) return 600;  // Gold -> Bronze II
  if (safe >= 800) return 400;   // Silver -> Bronze IV
  return Math.max(0, Math.floor(safe * 0.5));
}

export interface CareerStatsSummary {
  gamesPlayed: number;
  wins: number;
  top4: number;
  winRatePct: number;
  top4RatePct: number;
  avgPlacement: number;
}

export function computeCareerStats(
  gamesPlayed: number,
  wins: number,
  top4: number,
  history?: Array<{ placement: number }>,
): CareerStatsSummary {
  const safeGames = Math.max(0, Math.round(gamesPlayed));
  const safeWins = Math.max(0, Math.min(safeGames, Math.round(wins)));
  const safeTop4 = Math.max(0, Math.min(safeGames, Math.round(top4)));
  const winRatePct = safeGames > 0 ? Math.round((safeWins / safeGames) * 1000) / 10 : 0;
  const top4RatePct = safeGames > 0 ? Math.round((safeTop4 / safeGames) * 1000) / 10 : 0;
  let avgPlacement = 0;
  if (history && history.length > 0) {
    const valid = history.filter((h) => Number.isFinite(h.placement) && h.placement >= 1 && h.placement <= 8);
    if (valid.length > 0) {
      const sum = valid.reduce((acc, h) => acc + h.placement, 0);
      avgPlacement = Math.round((sum / valid.length) * 10) / 10;
    }
  }
  return {
    gamesPlayed: safeGames,
    wins: safeWins,
    top4: safeTop4,
    winRatePct,
    top4RatePct,
    avgPlacement,
  };
}
