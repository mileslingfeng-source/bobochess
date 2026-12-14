/**
 * Authentic 《金铲铲之战》 / TFT Economy, XP, Bag Pool, and Level 1-10 Shop Odds.
 */

export const MAX_LEVEL = 10;
export const REROLL_COST = 2;
export const BUY_XP_COST = 4;
export const BUY_XP_AMOUNT = 4;
export const ROUND_PASSIVE_XP = 2;
export const MAX_INTEREST_GOLD = 5;
export const STARTING_PLAYER_HP = 100;

/**
 * Shared champion pool copies per cost tier (1-cost to 5-cost).
 */
export const POOL_BAG_SIZES: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 30,
  2: 25,
  3: 18,
  4: 10,
  5: 9,
};

/**
 * XP needed to advance FROM `level` TO `level + 1`.
 */
export const XP_TO_NEXT_LEVEL: Record<number, number> = {
  1: 2,
  2: 2,
  3: 6,
  4: 10,
  5: 20,
  6: 36,
  7: 56,
  8: 68,
  9: 68,
  10: 0,
};

/**
 * [1-cost, 2-cost, 3-cost, 4-cost, 5-cost] percentage odds by player level.
 */
export const SHOP_ODDS_BY_LEVEL: Record<number, [number, number, number, number, number]> = {
  1: [100, 0, 0, 0, 0],
  2: [100, 0, 0, 0, 0],
  3: [75, 25, 0, 0, 0],
  4: [55, 30, 15, 0, 0],
  5: [45, 33, 20, 2, 0],
  6: [30, 40, 25, 5, 0],
  7: [16, 30, 43, 10, 1],
  8: [15, 20, 32, 30, 3],
  9: [10, 17, 25, 33, 15],
  10: [5, 10, 20, 40, 25],
};

export function getBaseRoundIncome(stageIndex: number): number {
  if (stageIndex <= 1) return 2;
  if (stageIndex === 2) return 3;
  if (stageIndex === 3) return 4;
  return 5;
}

export function getStreakBonusGold(streakAbs: number): number {
  if (streakAbs >= 5) return 3;
  if (streakAbs >= 4) return 2;
  if (streakAbs >= 2) return 1;
  return 0;
}

export function getInterestGold(currentGold: number): number {
  return Math.min(MAX_INTEREST_GOLD, Math.max(0, Math.floor(currentGold / 10)));
}

export function getSellValue(cost: number, star: 1 | 2 | 3, mergeCopies: 2 | 3 = 3): number {
  if (star === 1) return cost;
  if (mergeCopies === 2) {
    // Double Joy Mode (2-to-merge): 2★ = 2 copies, 3★ = 4 copies
    if (star === 2) return cost === 1 ? 2 : cost * 2 - 1;
    return cost === 1 ? 4 : cost * 4 - 1;
  }
  if (star === 2) return cost === 1 ? 3 : cost * 3 - 1;
  return cost === 1 ? 9 : cost * 9 - 1;
}

/**
 * Star multipliers matching 《金铲铲之战》 (1★ -> 2★ -> 3★).
 */
export const STAR_HP_MULT: Record<1 | 2 | 3, number> = { 1: 1.0, 2: 1.8, 3: 3.24 };
export const STAR_AD_MULT: Record<1 | 2 | 3, number> = { 1: 1.0, 2: 1.5, 3: 2.25 };
export const STAR_SKILL_MULT: Record<1 | 2 | 3, number> = { 1: 1.0, 2: 1.55, 3: 2.45 };
export const STAR_VISUAL_SCALE: Record<1 | 2 | 3, number> = { 1: 0.9, 2: 1.1, 3: 1.32 };

/**
 * Authentic Modern 《金铲铲之战》 / TFT (Set 10-13) Player Round Damage Formula:
 * - Total PvP Damage = Stage Base + 1 per Surviving Enemy Champion (+ 1 per Surviving Trait Summon)
 *   * Stage 1: 0, Stage 2: 2, Stage 3: 5, Stage 4: 7, Stage 5: 9, Stage 6: 12, Stage 7: 15, Stage 8+: 20
 *   * Example: Stage 2-1 losing to 4 surviving champions = 2 + 4 = 6 HP (NEVER 10 HP!)
 *   * Example: Stage 3 losing to 4 surviving champions = 5 + 4 = 9 HP
 *   * Example: Stage 4 losing to 5 surviving champions = 7 + 5 = 12 HP
 * - PvE Losses: Stage Base is ALWAYS 0, and each surviving monster deals 2 HP
 */
export interface RoundDamageOptions {
  isPve?: boolean;
  traitSummonUnits?: number;
}

export function computePlayerRoundDamage(
  stageNumber: number,
  survivingEnemyUnits: number,
  options?: RoundDamageOptions,
): number {
  const isPve = Boolean(options?.isPve);
  const stageBaseTable: Record<number, number> = {
    1: 0,
    2: 2,
    3: 5,
    4: 7,
    5: 9,
    6: 12,
    7: 15,
  };
  const stageBase = isPve
    ? 0
    : stageNumber >= 8
      ? 20
      : (stageBaseTable[stageNumber] ?? 2);
  const realUnits = Math.max(0, Math.round(survivingEnemyUnits));
  const traitSummons = Math.max(0, Math.round(options?.traitSummonUnits ?? 0));
  // Modern TFT (Set 10-13): PvP surviving champions deal 1 HP each (+1 per trait summon); PvE monsters deal 2 HP each.
  const unitDmg = isPve ? realUnits * 2 : realUnits;
  return Math.max(2, stageBase + unitDmg + traitSummons);
}
