import { combineComponents, ITEM_DEFINITIONS, type CombinedItemId, type ItemId } from '../data/items';
import type { TraitId } from '../data/synergies';

export interface EquipResult {
  ok: boolean;
  craftedItem?: ItemId;
  /** When crafting a Trait Emblem directly on a hero who already has that trait, the craft succeeds and the emblem bounces back to the Item Inventory (authentic TFT/《金铲铲之战》 rule!). */
  bouncedToInventory?: ItemId;
  reason?: string;
}

/**
 * Authentic 《金铲铲之战 / 云顶之弈》 Unique Items (唯一装备):
 * A champion can carry at most 1 copy of any unique item below!
 */
export const UNIQUE_ITEM_IDS = new Set<ItemId>([
  'thiefs_gloves',
  'blue_buff',
  'radiant_blue_buff',
  'sunfire_cape',
  'morellonomicon',
  'red_buff',
  'edge_of_night',
  'last_whisper',
  'ionic_spark',
  'evenshroud',
  'gold_collector',
  'zhonyas_paradox',
]);

export function isUniqueItem(itemId: ItemId): boolean {
  return UNIQUE_ITEM_IDS.has(itemId);
}

const ALL_STEALABLE_COMBINED: CombinedItemId[] = (
  Object.keys(ITEM_DEFINITIONS) as ItemId[]
).filter(
  (id): id is CombinedItemId =>
    ITEM_DEFINITIONS[id].category === 'combined' && id !== 'thiefs_gloves',
);

const HIGH_TIER_CARRY_ITEMS: CombinedItemId[] = [
  'infinity_edge',
  'jeweled_gauntlet',
  'rabadons_deathcap',
  'guinsoos_rageblade',
  'spear_of_shojin',
  'blue_buff',
  'bloodthirster',
  'hextech_gunblade',
  'giant_slayer',
  'deathblade',
  'last_whisper',
  'hand_of_justice',
  'archangels_staff',
  'nashors_tooth',
];

const HIGH_TIER_TANK_ITEMS: CombinedItemId[] = [
  'warmogs_armor',
  'bramble_vest',
  'dragons_claw',
  'gargoyle_stoneplate',
  'sunfire_cape',
  'redemption',
  'protectors_vow',
  'steadfast_heart',
  'crownguard',
  'titans_resolve',
  'steraks_gage',
  'evenshroud',
  'adaptive_helm',
];

/**
 * Authentic 《金铲铲之战 / 云顶之弈》 Thief's Gloves (窃贼手套) Roller:
 * Grants 2 distinct temporary Combined Items every round (and immediately on equip!).
 * Item quality / role-synergy weight scales upward with player level (Lv.1-10),
 * mirroring TFT's level-scaled Thief's Gloves loot table!
 */
export function rollThiefsGlovesItems(
  playerLevel: number,
  role?: string,
  rng: () => number = Math.random,
): [CombinedItemId, CombinedItemId] {
  const highQualityChance = Math.min(0.85, Math.max(0.25, 0.2 + playerLevel * 0.075));
  const preferTank = role === 'tank' || role === 'warrior';
  const preferredPool = preferTank ? HIGH_TIER_TANK_ITEMS : HIGH_TIER_CARRY_ITEMS;

  const pickOne = (exclude?: CombinedItemId): CombinedItemId => {
    const usePreferred = rng() < highQualityChance;
    const basePool = usePreferred ? preferredPool : ALL_STEALABLE_COMBINED;
    const candidates = basePool.filter((id) => id !== exclude);
    const pool = candidates.length > 0 ? candidates : ALL_STEALABLE_COMBINED.filter((id) => id !== exclude);
    return pool[Math.floor(rng() * pool.length)] ?? 'infinity_edge';
  };

  const first = pickOne();
  const second = pickOne(first);
  return [first, second];
}

/**
 * Equips an item onto a hero (max 3 slots) with authentic Thief's Gloves rules:
 * - Thief's Gloves occupies ALL 3 equipment slots (cannot be equipped on a hero holding other items,
 *   and a hero holding Thief's Gloves cannot equip any additional items).
 * - If both the new item and an existing item on the hero are Base Components,
 *   automatically combines them into the authentic 36-recipe Combined Item!
 */
export function equipItemOnUnit(
  unitItems: ItemId[],
  newItem: ItemId,
  unitBaseTraits?: TraitId[],
): EquipResult {
  const newDef = ITEM_DEFINITIONS[newItem];
  if (!newDef) return { ok: false, reason: '未知装备' };

  if (unitItems.includes('thiefs_gloves')) {
    return { ok: false, reason: '该英雄已装备【窃贼手套】（占用全部 3 个装备栏），无法穿戴其他装备' };
  }

  if (newItem === 'thiefs_gloves') {
    if (unitItems.length > 0) {
      return { ok: false, reason: '【窃贼手套】需占用全部 3 个装备栏，目标英雄当前已有其他装备' };
    }
    unitItems.push('thiefs_gloves');
    return { ok: true };
  }

  // Authentic TFT Origin Emblem check: cannot equip if hero already has that Origin or already wears that Emblem!
  if (newDef.grantsTrait) {
    if (unitBaseTraits?.includes(newDef.grantsTrait)) {
      return { ok: false, reason: `该英雄天生拥有该阵营羁绊，无法佩戴【${newDef.name}】！` };
    }
    if (unitItems.includes(newItem)) {
      return { ok: false, reason: `同一英雄无法重复佩戴【${newDef.name}】！` };
    }
  }

  // Unique Item check (direct equip of a completed/artifact/radiant unique item)
  if (!newDef.isComponent && UNIQUE_ITEM_IDS.has(newItem) && unitItems.includes(newItem)) {
    return { ok: false, reason: `【${newDef.name}】为唯一装备，同一英雄仅可穿戴 1 件！` };
  }

  // Check if the new component combines with an existing component on the hero
  if (newDef.isComponent) {
    const existingCompIdx = unitItems.findIndex((id) => ITEM_DEFINITIONS[id]?.isComponent);
    if (existingCompIdx !== -1) {
      const combined = combineComponents(unitItems[existingCompIdx], newItem);
      if (combined) {
        if (combined === 'thiefs_gloves' && unitItems.length > 1) {
          // Authentic 《金铲铲之战》 rule: allow crafting Thief's Gloves directly on a hero who holds other items,
          // consume the hero's existing Gloves, and bounce Thief's Gloves cleanly back to the item rack!
          unitItems.splice(existingCompIdx, 1);
          return { ok: true, craftedItem: 'thiefs_gloves', bouncedToInventory: 'thiefs_gloves' };
        }
        const combDef = ITEM_DEFINITIONS[combined];
        if (combDef?.grantsTrait) {
          if (unitBaseTraits?.includes(combDef.grantsTrait) || unitItems.includes(combined)) {
            // Authentic 《金铲铲之战》 rule: allow crafting the emblem directly on the hero,
            // consume the existing component, and bounce the finished emblem cleanly back to the item rack!
            unitItems.splice(existingCompIdx, 1);
            return { ok: true, craftedItem: combined, bouncedToInventory: combined };
          }
        }
        if (UNIQUE_ITEM_IDS.has(combined) && unitItems.includes(combined)) {
          return {
            ok: false,
            reason: `【${combDef?.name ?? combined}】为唯一装备，该英雄已穿戴 1 件，无法重复合成！`,
          };
        }
        unitItems.splice(existingCompIdx, 1, combined);
        return { ok: true, craftedItem: combined };
      }
    }
  }

  if (unitItems.length >= 3) {
    return { ok: false, reason: '该英雄已穿满 3 件装备' };
  }

  unitItems.push(newItem);
  return { ok: true };
}
