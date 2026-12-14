import type { UnitConfig } from '../../game/types';
import { ITEM_DEFINITIONS, type ItemId } from '../data/items';
import { POOL_BAG_SIZES, SHOP_ODDS_BY_LEVEL } from '../data/shopOdds';
import { isUniqueItem } from './itemSystem';

export interface ShopOffer {
  slotIndex: number;
  configId: string;
  cost: 1 | 2 | 3 | 4 | 5;
  purchased: boolean;
}

/**
 * Authentic 《金铲铲之战》 Shared Champion Pool (Bag) & Level-Weighted 5-Slot Shop Roller.
 * Pure TypeScript so it runs identically in both client single-player & Colyseus server!
 */
export class SharedChampionPool {
  private counts = new Map<string, number>();
  private catalogByCost = new Map<number, UnitConfig[]>();
  private catalogById = new Map<string, UnitConfig>();

  constructor(buyableChampions: UnitConfig[]) {
    for (const champ of buyableChampions) {
      if (champ.cost < 1 || champ.cost > 5) continue;
      const cost = champ.cost as 1 | 2 | 3 | 4 | 5;
      this.catalogById.set(champ.id, champ);
      const list = this.catalogByCost.get(cost) ?? [];
      list.push(champ);
      this.catalogByCost.set(cost, list);
      this.counts.set(champ.id, POOL_BAG_SIZES[cost]);
    }
  }

  public getRemaining(configId: string): number {
    return this.counts.get(configId) ?? 0;
  }

  public exportCounts(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [k, v] of this.counts.entries()) out[k] = v;
    return out;
  }

  public syncFromServerCounts(serverCounts: Record<string, number>): void {
    for (const [k, v] of Object.entries(serverCounts)) {
      if (this.counts.has(k) && typeof v === 'number' && Number.isFinite(v)) {
        this.counts.set(k, Math.max(0, Math.round(v)));
      }
    }
  }

  public take(configId: string, amount = 1): boolean {
    const cur = this.counts.get(configId) ?? 0;
    if (cur < amount) return false;
    this.counts.set(configId, cur - amount);
    return true;
  }

  public returnCopies(configId: string, star: 1 | 2 | 3, mergeCopies: 2 | 3 = 3): void {
    const champ = this.catalogById.get(configId);
    if (!champ || champ.cost < 1 || champ.cost > 5) return;
    const cost = champ.cost as 1 | 2 | 3 | 4 | 5;
    const copies =
      star === 1 ? 1 : mergeCopies === 2 ? (star === 2 ? 2 : 4) : star === 2 ? 3 : 9;
    const maxCap = POOL_BAG_SIZES[cost];
    const cur = this.counts.get(configId) ?? 0;
    this.counts.set(configId, Math.min(maxCap, cur + copies));
  }

  private rollCostTier(level: number, rng: () => number): 1 | 2 | 3 | 4 | 5 {
    const clampedLevel = Math.min(10, Math.max(1, level));
    const odds = SHOP_ODDS_BY_LEVEL[clampedLevel];
    const roll = rng() * 100;
    let acc = 0;
    for (let i = 0; i < 5; i++) {
      acc += odds[i];
      if (roll < acc) return (i + 1) as 1 | 2 | 3 | 4 | 5;
    }
    return 1;
  }

  /**
   * Draws a 5-slot shop offer weighted by player level & remaining copies in the shared bag.
   * - `excludedIds`: champions the player already owns at 3★ (NEVER appear!).
   * - `avoidIds`: unbought champions from the immediately preceding shop roll (TFT Bad-Luck Protection:
   *   strongly avoids showing the exact same unwanted cards back-to-back on an active reroll!).
   */
  public rollShop(
    level: number,
    rng: () => number = Math.random,
    excludedIds?: ReadonlySet<string>,
    avoidIds?: ReadonlySet<string>,
  ): ShopOffer[] {
    const offers: ShopOffer[] = [];
    for (let slot = 0; slot < 5; slot++) {
      const desiredCost = this.rollCostTier(level, rng);
      let picked: UnitConfig | null = null;

      // Try desired cost, fallback downward/upward if a tier is depleted
      const tryOrder: number[] = [desiredCost, 1, 2, 3, 4, 5];
      for (const costTier of tryOrder) {
        const allEligible = (this.catalogByCost.get(costTier) ?? []).filter(
          (c) => this.getRemaining(c.id) > 0 && !excludedIds?.has(c.id),
        );
        if (allEligible.length === 0) continue;

        // TFT Bad-Luck Shop Protection: prefer non-avoided champions first when available
        const fresh = avoidIds && avoidIds.size > 0
          ? allEligible.filter((c) => !avoidIds.has(c.id))
          : allEligible;
        const candidates = fresh.length > 0 ? fresh : allEligible;

        const totalWeight = candidates.reduce((sum, c) => sum + this.getRemaining(c.id), 0);
        let r = rng() * totalWeight;
        for (const cand of candidates) {
          r -= this.getRemaining(cand.id);
          if (r <= 0) {
            picked = cand;
            break;
          }
        }
        if (picked) break;
      }

      if (picked) {
        offers.push({
          slotIndex: slot,
          configId: picked.id,
          cost: picked.cost as 1 | 2 | 3 | 4 | 5,
          purchased: false,
        });
      }
    }
    return offers;
  }
}

export interface MergeableUnitRef {
  uid: string;
  configId: string;
  star: 1 | 2 | 3;
  onBench: boolean;
  items: string[];
}

export interface MergeResult {
  survivorUid: string;
  consumedUids: string[];
  newStar: 2 | 3;
  mergedItems: string[];
  overflowItems: string[];
}

/**
 * Finds the next N-of-a-kind merge (1★->2★ or 2★->3★) across board + bench.
 * - Standard Mode: `requiredCopies = 3` (3×1★->2★, 3×2★->3★).
 * - Double Joy Mode (双倍快乐模式): `requiredCopies = 2` (2×1★->2★, 2×2★->3★ — only 4 copies for 3★!).
 * - When `benchOnly = true` (during active combat!), ONLY merges pure-bench copies
 *   so players can upgrade bench units mid-fight without mutating actively fighting board units!
 * - Board units are prioritized as the survivor so upgraded heroes stay on the board!
 */
export function findNextStarMerge(
  units: MergeableUnitRef[],
  benchOnly = false,
  requiredCopies: 2 | 3 = 3,
): MergeResult | null {
  const poolUnits = benchOnly ? units.filter((u) => u.onBench) : units;
  for (const star of [1, 2] as const) {
    const groups = new Map<string, MergeableUnitRef[]>();
    for (const u of poolUnits) {
      if (u.star !== star) continue;
      const arr = groups.get(u.configId) ?? [];
      arr.push(u);
      groups.set(u.configId, arr);
    }

    for (const group of groups.values()) {
      if (group.length >= requiredCopies) {
        // Prefer keeping a board unit (and one that already has items) as the survivor
        const sorted = [...group].sort((a, b) => {
          if (a.onBench !== b.onBench) return a.onBench ? 1 : -1;
          return b.items.length - a.items.length;
        });
        const survivor = sorted[0];
        const consumed = sorted.slice(1, requiredCopies);
        const rawItems = [...survivor.items, ...consumed.flatMap((c) => c.items)];
        // Authentic TFT / 《金铲铲之战》 Smart Star-Merge Item Priority:
        // Always retain higher-tier items on the survivor (Radiant > Artifact > Emblem > Combined > Component)
        // AND strictly enforce Thief's Gloves & Unique Item non-duplication — popping conflicts cleanly to overflowItems!
        const tierRank = (id: string): number => {
          const def = ITEM_DEFINITIONS[id as ItemId];
          if (!def) return 0;
          if (def.category === 'tactician') return 6;
          if (def.category === 'radiant') return 5;
          if (def.category === 'artifact') return 4;
          if (def.category === 'emblem') return 3;
          if (def.category === 'combined') return 2;
          if (def.category === 'special_component') return 1.5;
          return 1;
        };
        const prioritized = rawItems
          .map((id, origIdx) => ({ id, origIdx, rank: tierRank(id) }))
          .sort((a, b) => b.rank - a.rank || a.origIdx - b.origIdx)
          .map((x) => x.id);

        const mergedItems: string[] = [];
        const overflowItems: string[] = [];
        for (const id of prioritized) {
          const isTg = id === 'thiefs_gloves';
          const hasTg = mergedItems.includes('thiefs_gloves');
          const dupUnique = isUniqueItem(id as ItemId) && mergedItems.includes(id);
          if (mergedItems.length >= 3 || hasTg || (isTg && mergedItems.length > 0) || dupUnique) {
            overflowItems.push(id);
          } else {
            mergedItems.push(id);
          }
        }
        return {
          survivorUid: survivor.uid,
          consumedUids: consumed.map((c) => c.uid),
          newStar: (star + 1) as 2 | 3,
          mergedItems,
          overflowItems,
        };
      }
    }
  }
  return null;
}
