import { BUYABLE_CHAMPIONS } from '../../game/units';
import {
  ITEM_DEFINITIONS,
  SPECIAL_COMPONENT_ITEMS,
  TACTICIAN_ITEMS,
  type ItemId,
} from './items';

export interface StageCarouselSlotPlan {
  slotIndex: number;
  configId: string;
  itemId: ItemId;
  extraItemId?: ItemId;
}

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

/**
 * Authentic 《星穹弈境 / 星穹弈境》 Stage-Scaled Carousel Generator (incl. Spatula & Frying Pan odds!):
 * - Stage 2-4: 1~3 cost champions + Base Components (~15% chance for 1 Spatula/Frying Pan, ~3% chance for 3 Spatulas/Pans!)
 * - Stage 3-4: 2~4 cost champions + Components/Completed/Emblem (~15% for 1 Spatula/Pan, ~3% for 3 Spatulas/Pans!)
 * - Stage 4-4: 3~5 cost champions + Completed + Emblems (~14% for 1 Spatula/Pan, ~4% for rare Tactician's Crown/Cape/Shield!)
 * - Stage 5-4: 4~5 cost champions (67% 5-cost!) + Completed / Ornn Artifact / Emblem (~8% chance for Tactician's Crown/Cape/Shield!)
 * - Stage 6-4+: 100% 5-Cost Legendaries + DOUBLE Completed Items (~12% chance for Tactician's Crown/Cape/Shield on slot 0!)
 */
export function generateStageCarouselPlan(
  stageNumber: number,
  rng: () => number = Math.random,
  slotCount = 9,
): StageCarouselSlotPlan[] {
  const allIds = Object.keys(ITEM_DEFINITIONS) as ItemId[];
  const baseItems = allIds.filter((id) => ITEM_DEFINITIONS[id].category === 'component');
  const specialComponents: readonly ItemId[] = SPECIAL_COMPONENT_ITEMS;
  const tacticianItems: readonly ItemId[] = TACTICIAN_ITEMS;
  const combinedItems = allIds.filter((id) => ITEM_DEFINITIONS[id].category === 'combined');
  const artifactItems = allIds.filter((id) => ITEM_DEFINITIONS[id].category === 'artifact');
  const radiantItems = allIds.filter((id) => ITEM_DEFINITIONS[id].category === 'radiant');
  const emblemItems = allIds.filter((id) => ITEM_DEFINITIONS[id].category === 'emblem');

  const specialRoll = rng();
  const emblemRoll = rng();
  const isMultiSpecialCarousel = specialRoll < 0.008;
  const hasSingleSpecialCarousel = !isMultiSpecialCarousel && specialRoll < 0.06;
  const hasTacticianCarousel =
    (stageNumber === 4 && specialRoll < 0.01) ||
    (stageNumber === 5 && specialRoll < 0.03) ||
    (stageNumber >= 6 && specialRoll < 0.05);
  const hasStageEmblemSlot =
    (stageNumber === 3 && emblemRoll < 0.12) ||
    (stageNumber === 4 && emblemRoll < 0.25) ||
    (stageNumber === 5 && emblemRoll < 0.35) ||
    (stageNumber >= 6 && emblemRoll < 0.45);

  const byCost = (cost: number) => {
    const list = BUYABLE_CHAMPIONS.filter((c) => c.cost === cost);
    return list.length > 0 ? list : BUYABLE_CHAMPIONS;
  };

  // Track used hero IDs so the SAME champion NEVER appears twice in a single Carousel round!
  const usedHeroIds = new Set<string>();
  const pickUniqueFromCost = (primaryCost: number) => {
    const preferred = byCost(primaryCost).filter((c) => !usedHeroIds.has(c.id));
    if (preferred.length > 0) {
      const hero = pickFrom(preferred, rng);
      usedHeroIds.add(hero.id);
      return hero;
    }
    // Fallback to nearest cost tier without duplicates (e.g. if 5-cost pool < slotCount in Stage 6+)
    const fallbackOrder = [primaryCost - 1, primaryCost + 1, primaryCost - 2, primaryCost + 2, 4, 3, 2, 1, 5];
    for (const c of fallbackOrder) {
      if (c < 1 || c > 5) continue;
      const alt = byCost(c).filter((h) => !usedHeroIds.has(h.id));
      if (alt.length > 0) {
        const hero = pickFrom(alt, rng);
        usedHeroIds.add(hero.id);
        return hero;
      }
    }
    const anyUnused = BUYABLE_CHAMPIONS.filter((h) => !usedHeroIds.has(h.id));
    const hero = pickFrom(anyUnused.length > 0 ? anyUnused : BUYABLE_CHAMPIONS, rng);
    usedHeroIds.add(hero.id);
    return hero;
  };

  const pickHeroForStage = (slotIdx: number) => {
    if (stageNumber >= 6) {
      // Stage 6-4+: 5-Cost Legendaries (unique; overflows to 4-cost if > pool size)
      return pickUniqueFromCost(5);
    }
    if (stageNumber === 5) {
      // Stage 5-4: 6x 5-cost + 3x 4-cost (all unique)
      return pickUniqueFromCost(slotIdx < 6 ? 5 : 4);
    }
    if (stageNumber === 4) {
      // Stage 4-4: 3x 5-cost + 4x 4-cost + 2x 3-cost (all unique)
      const cost = slotIdx < 3 ? 5 : slotIdx < 7 ? 4 : 3;
      return pickUniqueFromCost(cost);
    }
    if (stageNumber === 3) {
      // Stage 3-4: 3x 4-cost + 4x 3-cost + 2x 2-cost (all unique)
      const cost = slotIdx < 3 ? 4 : slotIdx < 7 ? 3 : 2;
      return pickUniqueFromCost(cost);
    }
    // Stage 2-4: 2x 3-cost + 4x 2-cost + 3x 1-cost (all unique)
    const cost = slotIdx < 2 ? 3 : slotIdx < 6 ? 2 : 1;
    return pickUniqueFromCost(cost);
  };

  const slots: StageCarouselSlotPlan[] = [];
  for (let slotIndex = 0; slotIndex < slotCount; slotIndex++) {
    const hero = pickHeroForStage(slotIndex);
    let itemId: ItemId = pickFrom(baseItems, rng);
    let extraItemId: ItemId | undefined;

    if (stageNumber >= 6) {
      // Stage 6-4+: EVERY 5-cost carries TWO Completed Items (rare max 1 Emblem/Tactician slot)
      itemId = pickFrom(combinedItems, rng);
      if (slotIndex === 0 && hasTacticianCarousel && tacticianItems.length > 0) {
        extraItemId = pickFrom(tacticianItems, rng);
      } else if (slotIndex < 2 && radiantItems.length > 0) {
        extraItemId = pickFrom(radiantItems, rng);
      } else if (slotIndex < 4 && artifactItems.length > 0) {
        extraItemId = pickFrom(artifactItems, rng);
      } else if (slotIndex === 4 && hasStageEmblemSlot && emblemItems.length > 0) {
        extraItemId = pickFrom(emblemItems, rng);
      } else {
        extraItemId = pickFrom(combinedItems, rng);
      }
    } else if (stageNumber === 5) {
      // Stage 5-4: Completed + Artifacts (rare max 1 Emblem / Tactician slot)
      if (slotIndex === 0 && hasTacticianCarousel && tacticianItems.length > 0) {
        itemId = pickFrom(tacticianItems, rng);
      } else if (slotIndex < 2 && artifactItems.length > 0) {
        itemId = pickFrom(artifactItems, rng);
      } else if (slotIndex === 2 && hasStageEmblemSlot && emblemItems.length > 0) {
        itemId = pickFrom(emblemItems, rng);
      } else {
        itemId = pickFrom(combinedItems, rng);
      }
    } else if (stageNumber === 4) {
      // Stage 4-4: Completed items + rare single Emblem or Spatula/Frying Pan / Tactician slot
      if (slotIndex === 0 && hasTacticianCarousel && tacticianItems.length > 0) {
        itemId = pickFrom(tacticianItems, rng);
      } else if (slotIndex === 0 && hasSingleSpecialCarousel && specialComponents.length > 0) {
        itemId = pickFrom(specialComponents, rng);
      } else if (slotIndex === 1 && hasStageEmblemSlot && emblemItems.length > 0) {
        itemId = pickFrom(emblemItems, rng);
      } else {
        itemId = pickFrom(combinedItems, rng);
      }
    } else if (stageNumber === 3) {
      // Stage 3-4: 2 Completed + Components (rare 12% Emblem, 6% single / 0.8% triple Spatula/Frying Pan)
      if (slotIndex === 0 && hasStageEmblemSlot && emblemItems.length > 0) {
        itemId = pickFrom(emblemItems, rng);
      } else if (slotIndex < 3) {
        itemId = pickFrom(combinedItems, rng);
      } else if (isMultiSpecialCarousel && slotIndex < 6) {
        itemId = pickFrom(specialComponents, rng);
      } else if (hasSingleSpecialCarousel && slotIndex === 3) {
        itemId = pickFrom(specialComponents, rng);
      } else {
        itemId = pickFrom(baseItems, rng);
      }
    } else {
      // Stage 2-4: 1 Component each (with authentic 15% single / 3% triple Spatula/Frying Pan odds!)
      if (isMultiSpecialCarousel && slotIndex < 3) {
        itemId = pickFrom(specialComponents, rng);
      } else if (hasSingleSpecialCarousel && slotIndex === 0) {
        itemId = pickFrom(specialComponents, rng);
      } else {
        itemId = pickFrom(baseItems, rng);
      }
    }

    slots.push({
      slotIndex,
      configId: hero.id,
      itemId,
      extraItemId,
    });
  }

  return slots;
}
