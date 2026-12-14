import {
  ALL_CRAFT_COMPONENTS,
  BASE_ITEMS,
  combineComponents,
  EMBLEM_ITEMS,
  ITEM_DEFINITIONS,
  SPECIAL_COMPONENT_ITEMS,
  type CraftComponentId,
  type EmblemItemId,
  type ItemId,
} from './items';
import { SHOP_ODDS_BY_LEVEL } from './shopOdds';
import { getStageRoundDef } from './stages';
import { TRAIT_DEFINITIONS, type TraitId } from './synergies';

export interface ComponentCraftRow {
  partnerId: CraftComponentId;
  resultId: ItemId;
  isEmblem: boolean;
  isTactician: boolean;
}

/**
 * Returns ALL 10 visual crafting recipes for any crafting component (8 Base Components + Spatula + Frying Pan).
 * - For Spatula / Frying Pan: lists the 8 Trait Emblems first, followed by the 2 Tactician's +1 Pop Crowns.
 * - For Base Components: lists the 8 Standard Combined Items first, followed by the 2 Spatula/Frying Pan Emblems.
 */
export function getComponentCraftOutcomes(compId: ItemId): ComponentCraftRow[] {
  const def = ITEM_DEFINITIONS[compId];
  if (!def || !def.isComponent) return [];

  const orderedPartners: CraftComponentId[] =
    def.category === 'special_component'
      ? [...BASE_ITEMS, ...SPECIAL_COMPONENT_ITEMS]
      : [...ALL_CRAFT_COMPONENTS];

  const rows: ComponentCraftRow[] = [];
  for (const partnerId of orderedPartners) {
    const resultId = combineComponents(compId, partnerId);
    if (!resultId) continue;
    const resDef = ITEM_DEFINITIONS[resultId];
    if (!resDef) continue;
    rows.push({
      partnerId,
      resultId,
      isEmblem: resDef.category === 'emblem',
      isTactician: resDef.category === 'tactician',
    });
  }
  return rows;
}

/**
 * Formats an item's numerical stats, +1 Team Size, and Granted Trait into concise RPG stat badges.
 */
export function formatItemStatChips(itemId: ItemId): string[] {
  const def = ITEM_DEFINITIONS[itemId];
  if (!def) return [];
  const chips: string[] = [];
  if (def.grantsTeamSize) chips.push(`👑 +${def.grantsTeamSize} 最大人口`);
  if (def.grantsTrait) {
    const tDef = TRAIT_DEFINITIONS[def.grantsTrait];
    chips.push(`${tDef?.icon ?? '📖'} 赋予【${tDef?.name ?? def.grantsTrait}】羁绊`);
  }
  const s = def.stats;
  if (s.hp) chips.push(`+${s.hp} 生命`);
  if (s.hpPercent) chips.push(`+${Math.round(s.hpPercent * 100)}% 生命`);
  if (s.ad) chips.push(`+${s.ad} 物攻`);
  if (s.ap) chips.push(`+${s.ap} 法强`);
  if (s.asPercent) chips.push(`+${Math.round(s.asPercent * 100)}% 攻速`);
  if (s.armor) chips.push(`+${s.armor} 护甲`);
  if (s.mr) chips.push(`+${s.mr} 魔抗`);
  if (s.startMana) chips.push(`+${s.startMana} 初始蓝`);
  if (s.critChance) chips.push(`+${Math.round(s.critChance * 100)}% 暴击`);
  if (s.critDamage) chips.push(`+${Math.round(s.critDamage * 100)}% 暴伤`);
  if (s.omnivamp) chips.push(`+${Math.round(s.omnivamp * 100)}% 吸血`);
  if (s.damageAmp) chips.push(`+${Math.round(s.damageAmp * 100)}% 增伤`);
  if (s.durability) chips.push(`+${Math.round(s.durability * 100)}% 减伤`);
  if (s.attackRange) chips.push(`+${s.attackRange} 射程`);
  return chips;
}

const TRAIT_TO_EMBLEM_MAP = new Map<TraitId, { emblemId: EmblemItemId; recipe: [CraftComponentId, CraftComponentId] }>();
for (const emblemId of EMBLEM_ITEMS) {
  const def = ITEM_DEFINITIONS[emblemId];
  if (def.grantsTrait && def.recipe) {
    TRAIT_TO_EMBLEM_MAP.set(def.grantsTrait, { emblemId, recipe: def.recipe });
  }
}

/**
 * Looks up the exact Spatula/Frying Pan Emblem recipe for a given Trait (all 12 Origins + 4 Classes).
 */
export function getEmblemRecipeForTrait(
  traitId: TraitId,
): { emblemId: EmblemItemId; recipe: [CraftComponentId, CraftComponentId] } | null {
  return TRAIT_TO_EMBLEM_MAP.get(traitId) ?? null;
}

export interface NextRoundStrategicPreview {
  kind: 'carousel' | 'augment' | 'boss_pve';
  label: string;
  badgeText: string;
  tooltip: string;
}

/**
 * Returns a concise strategic alert if the VERY NEXT round is a key TFT inflection point
 * (Shared Carousel X-4, Hextech Augment 2-1/3-2/4-2, or Stage Finale Raid Boss X-7).
 */
export function getNextRoundPreview(currentRoundIndex: number): NextRoundStrategicPreview | null {
  const nextIdx = currentRoundIndex + 1;
  const nextDef = getStageRoundDef(nextIdx);
  if (nextDef.kind === 'carousel') {
    return {
      kind: 'carousel',
      label: nextDef.label,
      badgeText: `🎡 下关 ${nextDef.label} 选秀`,
      tooltip: `下一回合为 ${nextDef.label} 共享选秀（按血量倒序释放，有几率刷出金铲铲/金锅锅或成品大件）`,
    };
  }
  if (nextIdx === 3 || nextIdx === 11 || nextIdx === 18) {
    return {
      kind: 'augment',
      label: nextDef.label,
      badgeText: `✨ 下关 ${nextDef.label} 强化`,
      tooltip: `下一回合 ${nextDef.label} 将开启三选一海克斯强化，请提前规划当前羁绊与经济！`,
    };
  }
  if (nextDef.kind === 'pve' && nextDef.enemies.some((e) => e.isBoss)) {
    return {
      kind: 'boss_pve',
      label: nextDef.label,
      badgeText: `🐉 下关 ${nextDef.label} 首领`,
      tooltip: `下一回合 ${nextDef.label} 为史诗野怪首领战，击败可掉落奥恩神器/纹章之书/光明武器铁砧！`,
    };
  }
  return null;
}

export interface LevelUpOddsDiffRow {
  cost: 1 | 2 | 3 | 4 | 5;
  curPct: number;
  nextPct: number;
  delta: number;
}

/**
 * Computes the exact 1~5 cost shop odds diff between `level` and `level + 1` for the Buy-XP hover preview.
 */
export function getLevelUpOddsDiff(level: number): LevelUpOddsDiffRow[] {
  const curLv = Math.max(1, Math.min(10, Math.round(level)));
  if (curLv >= 10) return [];
  const curOdds = SHOP_ODDS_BY_LEVEL[curLv];
  const nextOdds = SHOP_ODDS_BY_LEVEL[curLv + 1];
  return ([1, 2, 3, 4, 5] as const).map((cost, idx) => ({
    cost,
    curPct: curOdds[idx],
    nextPct: nextOdds[idx],
    delta: nextOdds[idx] - curOdds[idx],
  }));
}
