import {
  BUY_XP_AMOUNT,
  BUY_XP_COST,
  getBaseRoundIncome,
  getInterestGold,
  getStreakBonusGold,
  MAX_LEVEL,
  ROUND_PASSIVE_XP,
  XP_TO_NEXT_LEVEL,
} from '../data/shopOdds';

export interface PlayerEconomyState {
  gold: number;
  level: number;
  xp: number;
  streak: number; // >0 win streak, <0 loss streak
}

export function addXpAndLevelUp(state: PlayerEconomyState, amount: number): boolean {
  if (state.level >= MAX_LEVEL) return false;
  state.xp += amount;
  let leveled = false;
  while (state.level < MAX_LEVEL) {
    const needed = XP_TO_NEXT_LEVEL[state.level];
    if (needed > 0 && state.xp >= needed) {
      state.xp -= needed;
      state.level += 1;
      leveled = true;
    } else {
      break;
    }
  }
  if (state.level >= MAX_LEVEL) state.xp = 0;
  return leveled;
}

export function buyXp(state: PlayerEconomyState): { ok: boolean; leveledUp: boolean } {
  if (state.level >= MAX_LEVEL || state.gold < BUY_XP_COST) {
    return { ok: false, leveledUp: false };
  }
  state.gold -= BUY_XP_COST;
  const leveledUp = addXpAndLevelUp(state, BUY_XP_AMOUNT);
  return { ok: true, leveledUp };
}

export interface RoundIncomeBreakdown {
  base: number;
  interest: number;
  streakBonus: number;
  winBonus: number;
  total: number;
  leveledUp: boolean;
}

/**
 * Authentic 《星穹弈境 / 星穹弈境》 Two-Stage Round Economy Settlement:
 * 1) Combat End (`applyCombatEndWinAndStreak`):
 *    - Updates PvP Win/Loss Streak immediately.
 *    - Grants +1 Gold IMMEDIATELY upon winning a PvP round (NOT PvE!).
 *    - Does NOT calculate interest yet, so players can sell bench units or pick up gold orbs
 *      during the post-combat transition countdown to cross 10/20/30/40/50 gold thresholds!
 * 2) Prep Start (`settlePrepStartIncome`):
 *    - Triggered the EXACT instant the transition countdown finishes and the next round begins!
 *    - Computes Interest (10% of LIVE gold right at Prep start, max 5 or 5+augment),
 *      Base Round Gold, Streak Bonus Gold (2-3=+1, 4=+2, 5+=+3 for both win & loss streaks),
 *      and Passive +2 XP!
 */
export function applyCombatEndWinAndStreak(
  state: PlayerEconomyState,
  won: boolean,
  isPvp: boolean,
  isDraw = false,
): { winBonus: number; streak: number } {
  if (isPvp) {
    if (isDraw) {
      // Overtime Draw breaks BOTH win and loss streaks cleanly to 0!
      state.streak = 0;
    } else if (won) {
      state.streak = state.streak >= 0 ? state.streak + 1 : 1;
    } else {
      state.streak = state.streak <= 0 ? state.streak - 1 : -1;
    }
  }
  const winBonus = isPvp && won && !isDraw ? 1 : 0;
  if (winBonus > 0) {
    state.gold += winBonus;
  }
  return { winBonus, streak: state.streak };
}

export function settlePrepStartIncome(
  state: PlayerEconomyState,
  completedStageIndex: number,
  bonusMaxInterest = 0,
): RoundIncomeBreakdown {
  const interestCap = 5 + Math.max(0, bonusMaxInterest);
  const interest = Math.min(interestCap, Math.max(0, Math.floor(state.gold / 10)));
  const base = getBaseRoundIncome(completedStageIndex);
  // Authentic TFT / 《星穹弈境》: streak gold applies at the start of the next round
  // based on current PvP streak (PvE rounds preserve the streak without resetting it)!
  const streakBonus = getStreakBonusGold(Math.abs(state.streak));
  const total = base + interest + streakBonus;
  state.gold += total;

  const leveledUp = addXpAndLevelUp(state, ROUND_PASSIVE_XP);
  return { base, interest, streakBonus, winBonus: 0, total, leveledUp };
}

/**
 * Combined Single-Step Round Economy Settlement (used for Bots, Server AFK auto-rounds & legacy callers).
 * Note: computes interest BEFORE adding winBonus to stay 100% deterministic for existing unit tests,
 * while live player combat uses `applyCombatEndWinAndStreak` -> transition -> `settlePrepStartIncome`!
 */
export function settleRoundEconomy(
  state: PlayerEconomyState,
  stageIndex: number,
  won: boolean,
  isPvp: boolean,
  bonusMaxInterest = 0,
): RoundIncomeBreakdown {
  const interestCap = 5 + Math.max(0, bonusMaxInterest);
  const interest = Math.min(interestCap, Math.max(0, Math.floor(state.gold / 10)));
  const base = getBaseRoundIncome(stageIndex);

  if (isPvp) {
    if (won) {
      state.streak = state.streak >= 0 ? state.streak + 1 : 1;
    } else {
      state.streak = state.streak <= 0 ? state.streak - 1 : -1;
    }
  }

  // Authentic TFT / 《星穹弈境》: streak gold applies at the end of EVERY combat round
  // based on current PvP streak (PvE rounds preserve the streak without resetting it)!
  const streakBonus = getStreakBonusGold(Math.abs(state.streak));
  const winBonus = isPvp && won ? 1 : 0;
  const total = base + interest + streakBonus + winBonus;
  state.gold += total;

  const leveledUp = addXpAndLevelUp(state, ROUND_PASSIVE_XP);
  return { base, interest, streakBonus, winBonus, total, leveledUp };
}
