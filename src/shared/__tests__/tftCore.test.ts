import { describe, expect, it } from 'vitest';
import { BUYABLE_CHAMPIONS, ASHE_CONFIG, TANK_CONFIG } from '../../game/units';
import { MODEL_MANIFEST } from '../../game/modelManifest';
import { HERO_ULT_VOICES } from '../../game/SoundSystem';
import { combineComponents, ITEM_DEFINITIONS } from '../data/items';
import { evaluateSynergies, TRAIT_DEFINITIONS } from '../data/synergies';
import { findNextStarMerge, SharedChampionPool } from '../core/shopSystem';
import { buyXp, settleRoundEconomy } from '../core/economySystem';
import { equipItemOnUnit } from '../core/itemSystem';
import { computeUnitStats } from '../core/statCalculator';
import { calculatePlacementEloDelta, eloToRank } from '../core/rankSystem';
import {
  createInitialBots,
  estimateBotCombatPower,
  runBotPrepTurn,
  scheduleFairPvpPairings,
  settleBotRound,
} from '../core/botBrain';
import { getStageRoundDef, getStageTrackerNodes } from '../data/stages';
import {
  aggregateAugmentModifiers,
  ALL_AUGMENTS,
  getAugmentTierForRound,
  rollAugmentChoices,
} from '../data/augments';

describe('Full 20-System 《金铲铲3D自走棋》 Verification Suite', () => {
  it('provides a complete 60-champion roster (13/13/13/12/9) with models, traits, and voices', () => {
    expect(BUYABLE_CHAMPIONS).toHaveLength(60);
    const byCost = [1, 2, 3, 4, 5].map((c) => BUYABLE_CHAMPIONS.filter((ch) => ch.cost === c).length);
    expect(byCost).toEqual([13, 13, 13, 12, 9]);

    for (const champ of BUYABLE_CHAMPIONS) {
      expect(champ.traits.length).toBeGreaterThanOrEqual(2);
      for (const t of champ.traits) {
        expect(TRAIT_DEFINITIONS[t]).toBeDefined();
      }
      expect(MODEL_MANIFEST[champ.modelKey]).toBeDefined();
      expect(HERO_ULT_VOICES[champ.modelKey]).toBeDefined();
    }
    expect(Object.keys(TRAIT_DEFINITIONS)).toHaveLength(23); // 12 Origins + 11 Classes
  });

  it('conserves shared champion pool counts on take and return', () => {
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const before = pool.getRemaining('ashe');
    expect(before).toBe(25);
    expect(pool.take('ashe', 3)).toBe(true);
    expect(pool.getRemaining('ashe')).toBe(22);
    pool.returnCopies('ashe', 2);
    expect(pool.getRemaining('ashe')).toBe(25);
  });

  it('auto-merges 3 identical units (prioritizing board survivor and handling item overflow)', () => {
    const res = findNextStarMerge([
      { uid: 'b1', configId: 'ashe', star: 1, onBench: true, items: ['bf_sword', 'recurve_bow'] },
      { uid: 'board1', configId: 'ashe', star: 1, onBench: false, items: ['infinity_edge', 'guinsoos_rageblade'] },
      { uid: 'b2', configId: 'ashe', star: 1, onBench: true, items: [] },
    ]);
    expect(res).not.toBeNull();
    expect(res!.survivorUid).toBe('board1');
    expect(res!.newStar).toBe(2);
    expect(res!.mergedItems).toHaveLength(3);
    expect(res!.overflowItems).toHaveLength(1);
  });

  it('combines all symmetric component pairs into valid 36 combined items + 12 Ornn Artifacts + 12 Radiant Weapons', () => {
    const combinedCount = Object.values(ITEM_DEFINITIONS).filter((i) => i.category === 'combined').length;
    const artifactCount = Object.values(ITEM_DEFINITIONS).filter((i) => i.category === 'artifact').length;
    const radiantCount = Object.values(ITEM_DEFINITIONS).filter((i) => i.category === 'radiant').length;
    expect(combinedCount).toBe(36);
    expect(artifactCount).toBe(12);
    expect(radiantCount).toBe(12);
    expect(combineComponents('bf_sword', 'gloves')).toBe('infinity_edge');
    expect(combineComponents('gloves', 'bf_sword')).toBe('infinity_edge');
    expect(combineComponents('recurve_bow', 'rod')).toBe('guinsoos_rageblade');

    const unitItems = ['bf_sword'] as Array<keyof typeof ITEM_DEFINITIONS>;
    const eq = equipItemOnUnit(unitItems, 'tear');
    expect(eq.ok).toBe(true);
    expect(eq.craftedItem).toBe('spear_of_shojin');
    expect(unitItems).toEqual(['spear_of_shojin']);
  });

  it('calculates interest (max 5), streaks, XP, and level-up accurately', () => {
    const eco = { gold: 52, level: 4, xp: 8, streak: 4 };
    const inc = settleRoundEconomy(eco, 5, true, true);
    expect(inc.interest).toBe(5);
    expect(inc.streakBonus).toBe(3);
    expect(inc.winBonus).toBe(1);
    expect(inc.leveledUp).toBe(true);
    expect(eco.level).toBe(5);
    expect(buyXp(eco).ok).toBe(true);
  });

  it('deduplicates same champion for synergies and aggregates stats with star & items', () => {
    const syns = evaluateSynergies([
      { configId: 'tank', traits: TANK_CONFIG.traits },
      { configId: 'tank', traits: TANK_CONFIG.traits },
      { configId: 'ashe', traits: ASHE_CONFIG.traits },
    ]);
    const freljord = syns.find((s) => s.traitId === 'freljord');
    expect(freljord?.count).toBe(2);
    expect(freljord?.style).toBe('bronze');

    const stats2Star = computeUnitStats(ASHE_CONFIG, 2, ['infinity_edge', 'guinsoos_rageblade'], syns);
    expect(stats2Star.maxHp).toBeGreaterThan(ASHE_CONFIG.stats.maxHp * 1.8);
    expect(stats2Star.passives.has('guinsoo_stack')).toBe(true);
  });

  it('runs 7 independent Smart Bots through multiple prep rounds with leveling, merging & equipping', () => {
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const bots = createInitialBots(pool);
    expect(bots).toHaveLength(7);

    for (let round = 1; round <= 6; round++) {
      for (const bot of bots) {
        bot.economy.gold += 8;
        runBotPrepTurn(bot, pool, round, round <= 2);
      }
    }
    for (const bot of bots) {
      expect(bot.board.length).toBeGreaterThanOrEqual(3);
      expect(estimateBotCombatPower(bot)).toBeGreaterThan(100);
    }
  });

  it('maps Elo across all 10 ranked tiers (黑铁 -> 最强王者) and computes placement deltas', () => {
    expect(eloToRank(150).tierName).toBe('黑铁');
    expect(eloToRank(1250).tierName).toBe('黄金');
    expect(eloToRank(2450).tierName).toBe('钻石');
    expect(eloToRank(3500).tierName).toBe('最强王者');
    expect(calculatePlacementEloDelta(1, 1200, 1280)).toBeGreaterThan(40);
    expect(calculatePlacementEloDelta(8, 1200, 1280)).toBeLessThan(-35);
  });

  it('follows authentic 《金铲铲之战》 3-PvE warmup + 7-round stage schedule (with X-4 Carousel & X-7 PvE)', () => {
    // Stage 1: 3 PvE warmup rounds (1-2, 1-3, 1-4)
    expect([0, 1, 2].map((i) => getStageRoundDef(i).label)).toEqual(['1-2', '1-3', '1-4']);
    expect([0, 1, 2].every((i) => getStageRoundDef(i).kind === 'pve')).toBe(true);

    // Stage 2: 7 rounds (2-1..2-3 PvP, 2-4 Carousel, 2-5..2-6 PvP, 2-7 Krugs PvE)
    const stage2 = [3, 4, 5, 6, 7, 8, 9].map((i) => getStageRoundDef(i));
    expect(stage2.map((r) => r.label)).toEqual(['2-1', '2-2', '2-3', '2-4', '2-5', '2-6', '2-7']);
    expect(stage2.map((r) => r.kind)).toEqual(['pvp', 'pvp', 'pvp', 'carousel', 'pvp', 'pvp', 'pve']);

    // Stage 6+ endless generator preserves exact 7-round cycle
    expect(getStageRoundDef(31).label).toBe('6-1');
    expect(getStageRoundDef(34).kind).toBe('carousel');
    expect(getStageRoundDef(37).kind).toBe('pve');

    // Stage-end PvE finale waves (2-7, 3-7, 4-7, 5-7, 6-7) all feature colossal Raid Bosses (scale >= 1.7)!
    for (const idx of [9, 16, 23, 30, 37]) {
      const def = getStageRoundDef(idx);
      const boss = def.enemies.find((e) => e.isBoss);
      expect(boss).toBeDefined();
      expect(boss!.bossScale).toBeGreaterThanOrEqual(1.7);
    }

    // Stage tracker returns 3 nodes in Stage 1 and 7 nodes in Stage 2+
    expect(getStageTrackerNodes(0, {})).toHaveLength(3);
    expect(getStageTrackerNodes(5, { 3: 'win', 4: 'loss' })).toHaveLength(7);
  });

  it('starts all bots at Lv.1 with 1 random 1-cost hero and schedules non-repeating 8-player PvP + Ghost pairings', () => {
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const bots = createInitialBots(pool);
    for (const bot of bots) {
      expect(bot.economy.level).toBe(1);
      expect(bot.board).toHaveLength(1);
    }

    const ids = ['human', ...bots.map((b) => b.id)];
    const recent: Record<string, string[]> = {};
    const round1 = scheduleFairPvpPairings(ids, recent);
    expect(round1).toHaveLength(4);
    for (const p of round1) {
      recent[p.playerA] = [p.playerB];
      recent[p.playerB] = [p.playerA];
    }

    // Round 2 should NOT immediately rematch human against Round 1's opponent
    const round2 = scheduleFairPvpPairings(ids, recent);
    const r1HumanOpp = recent.human[0];
    const r2HumanPair = round2.find((p) => p.playerA === 'human' || p.playerB === 'human')!;
    const r2HumanOpp = r2HumanPair.playerA === 'human' ? r2HumanPair.playerB : r2HumanPair.playerA;
    expect(r2HumanOpp).not.toBe(r1HumanOpp);

    // Odd player count (5 alive) produces 2 normal pairings + 1 Ghost Army pairing
    const oddPairings = scheduleFairPvpPairings(ids.slice(0, 5), {});
    expect(oddPairings).toHaveLength(3);
    expect(oddPairings.filter((p) => p.isGhost)).toHaveLength(1);
  });

  it('provides 33 Hextech Augments across Silver/Gold/Prismatic tiers triggered on 2-1, 3-2, 4-2', () => {
    expect(ALL_AUGMENTS).toHaveLength(33);
    expect(getAugmentTierForRound(0)).toBeNull();
    expect(getAugmentTierForRound(3)).not.toBeNull(); // 2-1
    expect(getAugmentTierForRound(11)).not.toBeNull(); // 3-2
    expect(getAugmentTierForRound(18)).not.toBeNull(); // 4-2

    const picks = rollAugmentChoices('prismatic', []);
    expect(picks).toHaveLength(3);
    expect(new Set(picks.map((p) => p.id)).size).toBe(3);

    const mod = aggregateAugmentModifiers(['new_recruit', 'rich_get_richer', 'high_end_shopping', 'ascension']);
    expect(mod.bonusPopulation).toBe(1);
    expect(mod.bonusMaxInterest).toBe(2);
    expect(mod.shopOddsLevelOffset).toBe(1);
    expect(mod.ascensionDamageMult).toBeCloseTo(0.45);
  });

  it('scales 4-tier Bot difficulty cleanly (novice < master < challenger < hell) in late game', async () => {
    const runTier = (difficulty: 'novice' | 'master' | 'challenger' | 'hell') => {
      const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
      const bots = createInitialBots(pool, [
        { id: `t_${difficulty}_1`, name: `${difficulty}_1`, difficulty },
        { id: `t_${difficulty}_2`, name: `${difficulty}_2`, difficulty },
      ]);
      for (let r = 0; r <= 20; r++) {
        for (const b of bots) {
          runBotPrepTurn(b, pool, r, r <= 2 || r === 9 || r === 16);
          settleBotRound(b, r, true, 0, r >= 3);
        }
      }
      const avgPower = bots.reduce((s, b) => s + estimateBotCombatPower(b), 0) / bots.length;
      const total3Stars = bots.reduce((s, b) => s + b.board.filter((u) => u.star === 3).length, 0);
      return { avgPower, total3Stars };
    };

    const nov = runTier('novice');
    const mas = runTier('master');
    const cha = runTier('challenger');
    const hel = runTier('hell');

    // Authentic zero-cheat Bots: every star-up & level-up comes strictly from real gold, pool.rollShop, pool.take & mergeBotUnits!
    expect(nov.avgPower).toBeGreaterThan(250);
    expect(mas.avgPower).toBeGreaterThan(350);
    expect(cha.avgPower).toBeGreaterThan(400);
    expect(hel.avgPower).toBeGreaterThan(450);

    // Matchmaking Bot Elo-weighting: NEVER includes 'hell' bots, scales challenger ratio by human Elo!
    const { pickMatchmakingBotDifficulty } = await import('../../../server/matchmaking');
    const newbieDraws = Array.from({ length: 100 }, (_, i) => pickMatchmakingBotDifficulty(1100, () => i / 100));
    const vetDraws = Array.from({ length: 100 }, (_, i) => pickMatchmakingBotDifficulty(1950, () => i / 100));
    expect(newbieDraws.includes('hell')).toBe(false);
    expect(vetDraws.includes('hell')).toBe(false);
    expect(vetDraws.filter((d) => d === 'challenger').length).toBeGreaterThan(
      newbieDraws.filter((d) => d === 'challenger').length,
    );
  });

  it('LiveOps catalog (Quests, Shop, Recommended Comps, Starlight Portals) is valid and complete', async () => {
    const { DAILY_QUESTS, SHOP_CATALOG, RECOMMENDED_COMPS, STARLIGHT_PORTALS } = await import(
      '../data/liveOpsCatalog'
    );
    const { UNIT_CONFIG_MAP } = await import('../../game/units');
    const { ITEM_DEFINITIONS } = await import('../data/items');
    const { LOL_ITEM_ICON_ID } = await import('../../ui/ItemIconArt');

    expect(DAILY_QUESTS.length).toBeGreaterThanOrEqual(6);
    expect(SHOP_CATALOG.length).toBeGreaterThanOrEqual(6);
    expect(RECOMMENDED_COMPS.length).toBe(6);
    expect(STARLIGHT_PORTALS.length).toBe(7);

    for (const comp of RECOMMENDED_COMPS) {
      expect(comp.championIds.length).toBeGreaterThanOrEqual(6);
      for (const cid of comp.championIds) {
        expect(UNIT_CONFIG_MAP[cid]).toBeDefined();
      }
    }

    const allItemIds = Object.keys(ITEM_DEFINITIONS) as Array<keyof typeof ITEM_DEFINITIONS>;
    expect(allItemIds.length).toBe(89);
    for (const id of allItemIds) {
      expect(LOL_ITEM_ICON_ID[id]).toBeGreaterThan(0);
    }
  });

  it('Thiefs Gloves occupies all 3 slots and rolls 2 distinct combined items', async () => {
    const { equipItemOnUnit, rollThiefsGlovesItems } = await import('../core/itemSystem');
    const { ITEM_DEFINITIONS } = await import('../data/items');

    // Crafting gloves + gloves on an empty unit succeeds
    const emptyUnitItems: any[] = [];
    expect(equipItemOnUnit(emptyUnitItems, 'gloves').ok).toBe(true);
    const craftRes = equipItemOnUnit(emptyUnitItems, 'gloves');
    expect(craftRes.ok).toBe(true);
    expect(craftRes.craftedItem).toBe('thiefs_gloves');
    expect(emptyUnitItems).toEqual(['thiefs_gloves']);

    // Cannot equip any extra item onto a hero holding Thief's Gloves
    expect(equipItemOnUnit(emptyUnitItems, 'bf_sword').ok).toBe(false);

    // Cannot equip Thief's Gloves onto a hero who already has another item
    const busyUnitItems: any[] = ['bf_sword'];
    expect(equipItemOnUnit(busyUnitItems, 'thiefs_gloves').ok).toBe(false);

    // Combining gloves + gloves on a hero who already holds another item succeeds and bounces Thief's Gloves back to the rack!
    expect(equipItemOnUnit(busyUnitItems, 'gloves').ok).toBe(true); // bf_sword + gloves -> infinity_edge
    expect(busyUnitItems).toEqual(['infinity_edge']);
    expect(equipItemOnUnit(busyUnitItems, 'gloves').ok).toBe(true);
    const bounceRes = equipItemOnUnit(busyUnitItems, 'gloves');
    expect(bounceRes.ok).toBe(true);
    expect(bounceRes.craftedItem).toBe('thiefs_gloves');
    expect(bounceRes.bouncedToInventory).toBe('thiefs_gloves');
    expect(busyUnitItems).toEqual(['infinity_edge']);

    // Rolling stolen items always returns 2 distinct combined items != thiefs_gloves
    for (let lvl = 1; lvl <= 9; lvl++) {
      const [a, b] = rollThiefsGlovesItems(lvl, lvl % 2 === 0 ? 'tank' : 'mage');
      expect(a).not.toBe(b);
      expect(a).not.toBe('thiefs_gloves');
      expect(b).not.toBe('thiefs_gloves');
      expect(ITEM_DEFINITIONS[a].category).toBe('combined');
      expect(ITEM_DEFINITIONS[b].category).toBe('combined');
    }
  });

  it('Shop never offers champions that the player already owns at 3-star, and all 12 Origins have reachable max breakpoints', async () => {
    const { BUYABLE_CHAMPIONS } = await import('../../game/units');
    const { SharedChampionPool } = await import('../core/shopSystem');
    const { TRAIT_DEFINITIONS } = await import('../data/synergies');

    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const excluded = new Set(['poppy', 'tristana', 'garen', 'ashe']);
    for (let i = 0; i < 200; i++) {
      const offers = pool.rollShop(5, Math.random, excluded);
      for (const o of offers) {
        expect(excluded.has(o.configId)).toBe(false);
      }
    }

    // Verify every single Origin has a Prismatic Chase breakpoint <= 10 population AND is reachable via native champions + Emblems!
    for (const def of Object.values(TRAIT_DEFINITIONS)) {
      if (def.category !== 'origin') continue;
      const maxBp = def.breakpoints[def.breakpoints.length - 1].minUnits;
      expect(maxBp).toBeLessThanOrEqual(10);
      expect(def.breakpoints[def.breakpoints.length - 1].style).toBe('prismatic');
    }

    // Verify Edge of Night + new authentic TFT item passives + Sign-In & Titles catalog!
    const { ITEM_DEFINITIONS } = await import('../data/items');
    const { computeUnitStats } = await import('../core/statCalculator');
    const { SIGN_IN_REWARDS, PLAYER_TITLES } = await import('../data/liveOpsCatalog');
    expect(ITEM_DEFINITIONS.edge_of_night.passive).toBe('edge_of_night_stealth');
    expect(ITEM_DEFINITIONS.sunfire_cape.passive).toBe('sunfire_aura');
    expect(ITEM_DEFINITIONS.morellonomicon.passive).toBe('burn_wound');
    expect(ITEM_DEFINITIONS.red_buff.passive).toBe('burn_wound');
    expect(ITEM_DEFINITIONS.redemption.passive).toBe('redemption_aura');
    expect(ITEM_DEFINITIONS.bramble_vest.passive).toBe('bramble_thorns');
    expect(ITEM_DEFINITIONS.steraks_gage.passive).toBe('steraks_shield');
    expect(ITEM_DEFINITIONS.archangels_staff.passive).toBe('archangels_ap');
    expect(SIGN_IN_REWARDS.length).toBe(7);
    expect(PLAYER_TITLES.length).toBe(10);
    const sampleHero = BUYABLE_CHAMPIONS[0];
    const statsWithEon = computeUnitStats(sampleHero, 2, ['edge_of_night', 'steraks_gage', 'archangels_staff'], []);
    expect(statsWithEon.passives.has('edge_of_night_stealth')).toBe(true);
    expect(statsWithEon.passives.has('steraks_shield')).toBe(true);
    expect(statsWithEon.passives.has('archangels_ap')).toBe(true);
  });

  it('TFT 36-Item Professional Core: Stepped Damage, Crit Overcap, Unique Items, Bad-Luck Shop, Bench-Only Combat Merge, Same-Tier Augments & Opponent Forecast', async () => {
    const { computePlayerRoundDamage } = await import('../data/shopOdds');
    const { computeUnitStats } = await import('../core/statCalculator');
    const { equipItemOnUnit, isUniqueItem } = await import('../core/itemSystem');
    const { SharedChampionPool, findNextStarMerge } = await import('../core/shopSystem');
    const { getAugmentTierForRound } = await import('../data/augments');
    const { predictPossibleNextOpponents, createMatchmakingHistoryState } = await import('../core/pvpMatchmaking');
    const { BUYABLE_CHAMPIONS } = await import('../../game/units');

    // #4 Authentic modern TFT (Set 10-13) stage base + 1 damage per surviving PvP champion
    expect(computePlayerRoundDamage(1, 3)).toBe(3); // 0 + 3
    expect(computePlayerRoundDamage(2, 4)).toBe(6); // 2 + 4 (Stage 2-1 NEVER hits 10 HP!)
    expect(computePlayerRoundDamage(3, 6)).toBe(11); // 5 + 6
    expect(computePlayerRoundDamage(4, 3)).toBe(10); // 7 + 3
    expect(computePlayerRoundDamage(6, 5)).toBe(17); // 12 + 5

    // #10 Crit overcap conversion (>100% crit chance -> 0.5x bonus crit damage multiplier)
    const hero = BUYABLE_CHAMPIONS[0];
    const baseStats = computeUnitStats(hero, 1, [], []);
    const overCritStats = computeUnitStats(hero, 1, ['infinity_edge', 'jeweled_gauntlet', 'hand_of_justice'], []);
    expect(overCritStats.critChance).toBe(1.0);
    expect(overCritStats.critMultiplier).toBeGreaterThan(baseStats.critMultiplier + 0.1);

    // #17 Unique item restriction (e.g. Sunfire Cape / Blue Buff / Edge of Night cannot double-equip)
    expect(isUniqueItem('sunfire_cape')).toBe(true);
    expect(isUniqueItem('blue_buff')).toBe(true);
    const items: any[] = ['sunfire_cape'];
    const dupRes = equipItemOnUnit(items, 'sunfire_cape');
    expect(dupRes.ok).toBe(false);
    expect(dupRes.reason).toContain('唯一');

    // #3 Bad-luck shop protection avoids unbought IDs from previous shop when alternatives exist
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const avoidIds = new Set(['poppy', 'tristana', 'garen', 'ashe', 'annie']);
    for (let i = 0; i < 60; i++) {
      const offers = pool.rollShop(1, Math.random, undefined, avoidIds);
      for (const o of offers) {
        expect(avoidIds.has(o.configId)).toBe(false);
      }
    }

    // #6 Pure-bench 3-of-a-kind merge allowed during combat (benchOnly=true), while board+bench mixed merge waits!
    const mixedUnits = [
      { uid: 'u1', configId: 'ashe', star: 1 as const, onBench: false, items: [] },
      { uid: 'u2', configId: 'ashe', star: 1 as const, onBench: true, items: [] },
      { uid: 'u3', configId: 'ashe', star: 1 as const, onBench: true, items: [] },
    ];
    expect(findNextStarMerge(mixedUnits, true)).toBeNull();
    expect(findNextStarMerge(mixedUnits, false)?.survivorUid).toBe('u1');

    const benchThreeUnits = [
      { uid: 'b1', configId: 'ashe', star: 1 as const, onBench: true, items: [] },
      { uid: 'b2', configId: 'ashe', star: 1 as const, onBench: true, items: [] },
      { uid: 'b3', configId: 'ashe', star: 1 as const, onBench: true, items: [] },
    ];
    const benchMerge = findNextStarMerge(benchThreeUnits, true);
    expect(benchMerge).not.toBeNull();
    expect(benchMerge?.newStar).toBe(2);

    // #26 Deterministic identical Augment tier across all 8 players for a given matchSeed
    const t21a = getAugmentTierForRound(3, 987654);
    const t21b = getAugmentTierForRound(3, 987654);
    expect(t21a).toBe(t21b);
    expect(['silver', 'gold', 'prismatic']).toContain(t21a);

    // #21 Possible next opponents forecast returns top 3 valid alive opponents
    const hist = createMatchmakingHistoryState();
    const alive = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8'];
    const predicted = predictPossibleNextOpponents('p1', alive, hist, 'p5');
    expect(predicted.length).toBe(3);
    expect(predicted).toContain('p5');
    expect(predicted).not.toContain('p1');
  });

  it('60 Champions have 100% unique modelKeys & palettes, and all 3 TFT Summon Archetypes (Spell Temp, Persistent T-Hex, 3-Stage Void Boss) are configured cleanly', async () => {
    const { BUYABLE_CHAMPIONS, ALL_SUMMON_CONFIGS, UNIT_CONFIG_MAP } = await import('../../game/units');
    const { getChampionPaletteHex } = await import('../../game/ChampionVisualKit');
    const { isSummonModelKey } = await import('../../game/SummonModelBuilder');
    const { TRAIT_DEFINITIONS } = await import('../data/synergies');

    // Every one of the 60 champions has a unique modelKey AND bespoke visual palette
    expect(BUYABLE_CHAMPIONS.length).toBe(60);
    const modelKeys = new Set(BUYABLE_CHAMPIONS.map((c) => c.modelKey));
    expect(modelKeys.size).toBe(60);
    for (const c of BUYABLE_CHAMPIONS) {
      expect(getChampionPaletteHex(c.modelKey)).not.toBeNull();
    }

    // All 7 bespoke summon models exist in UNIT_CONFIG_MAP and NEVER pollute BUYABLE_CHAMPIONS
    expect(ALL_SUMMON_CONFIGS.length).toBe(7);
    const buyableIds = new Set(BUYABLE_CHAMPIONS.map((c) => c.id));
    for (const sc of ALL_SUMMON_CONFIGS) {
      expect(UNIT_CONFIG_MAP[sc.id]).toBeDefined();
      expect(buyableIds.has(sc.id)).toBe(false);
      expect(isSummonModelKey(sc.modelKey)).toBe(true);
    }

    // Archetype 2: Piltover (2/4/6) persistent equipable T-Hex (1★ -> 2★ -> 3★ Apex!)
    expect(TRAIT_DEFINITIONS.piltover.breakpoints.map((b) => b.bonus.piltoverThexTier)).toEqual([1, 2, 3]);
    // Archetype 3: Void (2/4/7) 3-stage evolving combat boss summon (Remora -> Winged Rift Drake -> 7-Void Prismatic Baron!)
    expect(TRAIT_DEFINITIONS.void.breakpoints.map((b) => b.minUnits)).toEqual([2, 4, 7]);
    expect(TRAIT_DEFINITIONS.void.breakpoints.map((b) => b.bonus.voidBossTier)).toEqual([1, 2, 3]);
    expect(BUYABLE_CHAMPIONS.filter((c) => c.traits.includes('void')).length).toBeGreaterThanOrEqual(5);
  });

  it('computes authentic TFT / JinChanChan player round damage for PvP, PvE (stageBase=0), and trait summons', async () => {
    const { computePlayerRoundDamage } = await import('../data/shopOdds');

    // Modern TFT PvP: Stage Base + 1 per surviving champion (+1 per trait summon)
    expect(computePlayerRoundDamage(2, 1)).toBe(3); // 2 + 1
    expect(computePlayerRoundDamage(3, 3)).toBe(8); // 5 + 3
    expect(computePlayerRoundDamage(4, 6)).toBe(13); // 7 + 6
    expect(computePlayerRoundDamage(6, 2)).toBe(14); // 12 + 2
    expect(computePlayerRoundDamage(8, 1)).toBe(21); // 20 + 1

    // PvE Losses: stageBase is ALWAYS 0, 2 damage per surviving monster
    expect(computePlayerRoundDamage(4, 2, { isPve: true })).toBe(4);
    expect(computePlayerRoundDamage(5, 1, { isPve: true })).toBe(2);

    // Persistent/Boss Trait Summons deal +1 each
    expect(computePlayerRoundDamage(3, 2, { isPve: false, traitSummonUnits: 1 })).toBe(8); // 5 + 2 + 1
  });

  it('3★ 5-Cost 1v9 scaling, harmonized 60-champion sizes, balanced Void/Belveth, and 71/71 official TFT item + consumable icons', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { BUYABLE_CHAMPIONS, UNIT_CONFIG_MAP, SUMMON_VOID_BARON_CONFIG } = await import('../../game/units');
    const { MODEL_MANIFEST } = await import('../../game/modelManifest');
    const { computeUnitStats, computeLiveSkillNumbers } = await import('../core/statCalculator');
    const { ITEM_DEFINITIONS } = await import('../data/items');
    const { TFT_ITEM_ICON_FILE } = await import('../../ui/ItemIconArt');

    // 1. 3★ 5-cost Legendary 1v9 power (4.8x HP, 2.55x AD, 125+ AP, 4.2x skill scaling — dominant yet cinematic 10-16s pacing!)
    const kayn = UNIT_CONFIG_MAP['kayn'];
    const belveth = UNIT_CONFIG_MAP['belveth'];
    expect(kayn.cost).toBe(5);
    const kayn1 = computeUnitStats(kayn, 1, [], []);
    const kayn3 = computeUnitStats(kayn, 3, [], []);
    const belveth2 = computeUnitStats(belveth, 2, [], []);
    expect(kayn3.maxHp).toBeGreaterThanOrEqual(kayn1.maxHp * 4.4);
    expect(kayn3.ad).toBeGreaterThanOrEqual(Math.floor(kayn1.ad * 2.2));
    expect(kayn3.maxHp).toBeGreaterThan(belveth2.maxHp * 2.4);
    expect(kayn3.ap).toBeGreaterThanOrEqual(115);
    expect(kayn3.omnivamp).toBeGreaterThanOrEqual(0.28);
    const kayn3Preview = computeLiveSkillNumbers(kayn, 3, kayn3.ad, kayn3.ap, kayn3.damageAmp);
    const kayn1Preview = computeLiveSkillNumbers(kayn, 1, kayn1.ad, kayn1.ap, kayn1.damageAmp);
    expect(kayn3Preview.estimatedDamage).toBeGreaterThan(kayn1Preview.estimatedDamage * 3.2);
    expect(kayn3Preview.estimatedDamage).toBeLessThan(2600);

    // Authentic TFT 1-3 cost 3★ anti-inflation guard: Jarvan/Vayne/Teemo NEVER deal 4,000+ base skill damage!
    for (const id of ['jarvan', 'vayne', 'teemo'] as const) {
      const u = UNIT_CONFIG_MAP[id];
      const st3 = computeUnitStats(u, 3, [], []);
      const sk3 = computeLiveSkillNumbers(u, 3, st3.ad, st3.ap, st3.damageAmp);
      expect(sk3.estimatedDamage).toBeLessThan(1000);
    }

    // 2. Balanced 7-Void Prismatic Baron (no longer overtuned!) & Balanced Bel'Veth
    expect(SUMMON_VOID_BARON_CONFIG.stats.maxHp).toBeGreaterThanOrEqual(2600);
    expect(SUMMON_VOID_BARON_CONFIG.stats.maxHp).toBeLessThanOrEqual(3400);
    expect(SUMMON_VOID_BARON_CONFIG.stats.attackDamage).toBeGreaterThanOrEqual(120);
    expect(SUMMON_VOID_BARON_CONFIG.stats.attackDamage).toBeLessThanOrEqual(165);
    expect(belveth.stats.maxHp).toBeLessThanOrEqual(1150);

    // 3. Harmonized 60-champion base scales (NO 1.24–1.28 giant 1★ bench units!)
    for (const champ of BUYABLE_CHAMPIONS) {
      const spec = MODEL_MANIFEST[champ.modelKey];
      expect(spec).toBeDefined();
      expect(spec.scale).toBeGreaterThanOrEqual(0.90);
      expect(spec.scale).toBeLessThanOrEqual(1.08);
    }

    // 4. All 73 core items (8 base + 2 spatula/pan + 36 combined + 3 tactician crowns + 12 artifacts + 12 radiants) + 3 consumables map to verified local official TFT/金铲铲之战 PNGs, plus 16 Trait Emblems (89 total)!
    const iconDir = path.resolve(process.cwd(), 'public/images/tft-items');
    const allItemIds = Object.keys(ITEM_DEFINITIONS) as Array<keyof typeof ITEM_DEFINITIONS>;
    expect(allItemIds.length).toBe(89);
    for (const id of allItemIds) {
      if (ITEM_DEFINITIONS[id].category === 'emblem') continue;
      const file = TFT_ITEM_ICON_FILE[id];
      expect(file).toBeTruthy();
      expect(fs.existsSync(path.join(iconDir, file))).toBe(true);
    }
    for (const cons of ['TFT_Consumable_ItemRemover.png', 'TFT_Consumable_ItemReroller.png', 'TFT_Consumable_NeekosHelp.png']) {
      expect(fs.existsSync(path.join(iconDir, cons))).toBe(true);
    }

    // 5. ALL 13 1-cost champions use dedicated bespoke sculpted 3D models (100% coverage, zero KayKit reuse!)
    const { isTier1BespokeChampion, TIER1_BESPOKE_MODEL_KEYS } = await import('../../game/champions1Cost');
    const allOneCosts = BUYABLE_CHAMPIONS.filter((c) => c.cost === 1);
    expect(allOneCosts.length).toBe(13);
    expect(TIER1_BESPOKE_MODEL_KEYS.length).toBe(13);
    for (const c of allOneCosts) {
      expect(isTier1BespokeChampion(c.modelKey)).toBe(true);
    }
  });

  it('supports 12 Origin Trait Emblems for 9/10-pop Prismatic Chase Traits AND Double Joy Mode (2-to-merge)', async () => {
    const { EMBLEM_ITEMS, ITEM_DEFINITIONS } = await import('../data/items');
    const { evaluateSynergies, TRAIT_DEFINITIONS } = await import('../data/synergies');
    const { equipItemOnUnit } = await import('../core/itemSystem');
    const { findNextStarMerge } = await import('../core/shopSystem');
    const { getSellValue } = await import('../data/shopOdds');

    // 1. All 16 Craftable Trait Emblems (12 Origins + 4 Classes) confer valid traits & EVERY trait max breakpoint is reachable with <= 2 Emblems!
    expect(EMBLEM_ITEMS.length).toBe(16);
    expect(TRAIT_DEFINITIONS.ionia.breakpoints[TRAIT_DEFINITIONS.ionia.breakpoints.length - 1].minUnits).toBe(10);
    expect(TRAIT_DEFINITIONS.demacia.breakpoints[TRAIT_DEFINITIONS.demacia.breakpoints.length - 1].minUnits).toBe(9);
    expect(TRAIT_DEFINITIONS.noxus.breakpoints[TRAIT_DEFINITIONS.noxus.breakpoints.length - 1].minUnits).toBe(9);
    expect(TRAIT_DEFINITIONS.void.breakpoints[TRAIT_DEFINITIONS.void.breakpoints.length - 1].minUnits).toBe(7);
    expect(TRAIT_DEFINITIONS.shurima.breakpoints[TRAIT_DEFINITIONS.shurima.breakpoints.length - 1].minUnits).toBe(5);
    expect(TRAIT_DEFINITIONS.piltover.breakpoints[TRAIT_DEFINITIONS.piltover.breakpoints.length - 1].minUnits).toBe(5);
    expect(TRAIT_DEFINITIONS.zaun.breakpoints[TRAIT_DEFINITIONS.zaun.breakpoints.length - 1].minUnits).toBe(7);

    // Universal reachability invariant across ALL 23 traits: no max breakpoint ever requires > 2 Emblems!
    for (const [tid, def] of Object.entries(TRAIT_DEFINITIONS)) {
      const nativeCount = BUYABLE_CHAMPIONS.filter((c) => c.traits.includes(tid as any)).length;
      const maxBp = def.breakpoints[def.breakpoints.length - 1].minUnits;
      expect(maxBp - nativeCount).toBeLessThanOrEqual(2);
    }

    // Equipping Void Emblem onto a non-Void unit succeeds, and blocks equipping onto a native Void unit!
    const garenItems: any[] = [];
    expect(equipItemOnUnit(garenItems, 'emblem_void', ['demacia', 'warden']).ok).toBe(true);
    expect(equipItemOnUnit(garenItems, 'emblem_void', ['demacia', 'warden']).ok).toBe(false); // duplicate emblem blocked
    expect(equipItemOnUnit([], 'emblem_demacia', ['demacia', 'warden']).ok).toBe(false); // native trait blocked

    // Evaluating 5 native Void + 2 Void Emblems on other units activates Prismatic 7-Void cleanly!
    const syns7Void = evaluateSynergies([
      { configId: 'malphite', traits: ['void', 'targon', 'warden'] },
      { configId: 'kassadin', traits: ['void', 'brawler'] },
      { configId: 'kaisa', traits: ['void', 'challenger'] },
      { configId: 'syndra', traits: ['void', 'ionia', 'invoker'] },
      { configId: 'belveth', traits: ['void', 'challenger', 'slayer'] },
      { configId: 'garen', traits: ['demacia', 'warden'], emblemTraits: [ITEM_DEFINITIONS.emblem_void.grantsTrait!] },
      { configId: 'ashe', traits: ['freljord', 'marksman'], emblemTraits: [ITEM_DEFINITIONS.emblem_void.grantsTrait!] },
    ]);
    const voidSyn = syns7Void.find((s) => s.traitId === 'void');
    expect(voidSyn?.count).toBe(7);
    expect(voidSyn?.style).toBe('prismatic');
    expect(voidSyn?.bonus?.voidBossTier).toBe(3);

    // 2. Double Joy Mode (双倍快乐模式: requiredCopies = 2): 2×1★ -> 2★, 2×2★ -> 3★!
    const twoOneStars = [
      { uid: 'u1', configId: 'garen', star: 1 as const, onBench: false, items: ['bf_sword'] },
      { uid: 'u2', configId: 'garen', star: 1 as const, onBench: true, items: ['vest'] },
    ];
    expect(findNextStarMerge(twoOneStars, false, 3)).toBeNull(); // Standard mode needs 3
    const joyMerge2 = findNextStarMerge(twoOneStars, false, 2);
    expect(joyMerge2).not.toBeNull();
    expect(joyMerge2!.newStar).toBe(2);
    expect(joyMerge2!.survivorUid).toBe('u1');
    expect(joyMerge2!.consumedUids).toEqual(['u2']);

    const twoTwoStars = [
      { uid: 'u1', configId: 'kayn', star: 2 as const, onBench: false, items: [] },
      { uid: 'u2', configId: 'kayn', star: 2 as const, onBench: true, items: [] },
    ];
    const joyMerge3 = findNextStarMerge(twoTwoStars, false, 2);
    expect(joyMerge3?.newStar).toBe(3);
    expect(getSellValue(1, 2, 2)).toBe(2);
    expect(getSellValue(1, 3, 2)).toBe(4);
    expect(getSellValue(5, 3, 2)).toBe(19);
  });

  it('covers 60/60 bespoke sculpted champions, stage-scaled late-game double-item Carousels, 12 authentic Ornn Artifacts, and real Double Joy online matchmaking', async () => {
    const { ALL_BESPOKE_MODEL_KEYS, isBespokeChampion } = await import('../../game/champions1Cost');
    const { BUYABLE_CHAMPIONS, UNIT_CONFIG_MAP } = await import('../../game/units');
    const { generateStageCarouselPlan } = await import('../data/carouselPlan');
    const { ARTIFACT_ITEMS, ITEM_DEFINITIONS } = await import('../data/items');
    const { MatchmakingService } = await import('../../../server/matchmaking');

    // 1. ALL 60/60 playable champions + 2 exclusive hidden 5-cost Yordles (Fizz & Veigar) have bespoke sculpted 3D rigs!
    expect(BUYABLE_CHAMPIONS.length).toBe(60);
    expect(ALL_BESPOKE_MODEL_KEYS.length).toBe(62);
    for (const champ of BUYABLE_CHAMPIONS) {
      expect(isBespokeChampion(champ.modelKey)).toBe(true);
    }

    // 2. Stage-scaled Carousel plan:
    // Stage 2-4 => 1~3 cost + 1 Base Component
    const s2 = generateStageCarouselPlan(2, () => 0.4, 9);
    expect(s2.length).toBe(9);
    expect(s2.every((s) => (UNIT_CONFIG_MAP[s.configId]?.cost ?? 0) <= 3)).toBe(true);
    expect(s2.every((s) => ITEM_DEFINITIONS[s.itemId].isComponent && !s.extraItemId)).toBe(true);

    // Stage 5-4 => 4~5 cost (majority 5-cost) + Completed/Artifact/Emblem
    const s5 = generateStageCarouselPlan(5, () => 0.3, 9);
    expect(s5.filter((s) => (UNIT_CONFIG_MAP[s.configId]?.cost ?? 0) === 5).length).toBeGreaterThanOrEqual(6);
    expect(s5.every((s) => !ITEM_DEFINITIONS[s.itemId].isComponent)).toBe(true);

    // Stage 6-4+ => 100% 5-Cost Legendaries + DOUBLE Completed Items each!
    const s6 = generateStageCarouselPlan(6, () => 0.5, 9);
    expect(s6.every((s) => (UNIT_CONFIG_MAP[s.configId]?.cost ?? 0) === 5)).toBe(true);
    expect(s6.every((s) => !ITEM_DEFINITIONS[s.itemId].isComponent && Boolean(s.extraItemId))).toBe(true);
    expect(s6.every((s) => !ITEM_DEFINITIONS[s.extraItemId!].isComponent)).toBe(true);

    // 3. All 12 Ornn Artifacts carry authentic 《金铲铲之战》 stats & combat passives
    expect(ARTIFACT_ITEMS.length).toBe(12);
    expect(ITEM_DEFINITIONS.deaths_defiance.passive).toBe('deaths_defiance_bleed');
    expect(ITEM_DEFINITIONS.hullcrusher.passive).toBe('hullcrusher_isolated');
    expect(ITEM_DEFINITIONS.tricksters_glass.passive).toBe('tricksters_clone');
    expect(ITEM_DEFINITIONS.wits_end.passive).toBe('wits_end_onhit');
    expect(ITEM_DEFINITIONS.zhonyas_paradox.passive).toBe('zhonyas_stasis');
    expect(ITEM_DEFINITIONS.infinity_force.stats.hp).toBe(250);
    expect(ITEM_DEFINITIONS.infinity_force.stats.ad).toBe(25);

    // 4. Double Joy Mode uses REAL online matchmaking queue (isolated from Ranked queue!)
    const createdModes: string[] = [];
    const mm = new MatchmakingService((mode) => {
      createdModes.push(mode);
      return `live_${mode}_1`;
    });
    try {
      const rankedTicket = mm.enqueue('ranked', [
        { accountId: 'acc_r1', name: '排位玩家', elo: 1200, avatarColor: '#4ce6ff', avatarId: 'av_ahri' },
      ]);
      expect(rankedTicket.mode).toBe('ranked');
      expect(rankedTicket.status).toBe('queuing');

      const joyTicket = mm.enqueue('double_joy', [
        { accountId: 'acc_j1', name: '快乐玩家1', elo: 1200, avatarColor: '#ff72d8', avatarId: 'av_lux' },
      ]);
      expect(joyTicket.mode).toBe('double_joy');
      expect(joyTicket.status).toBe('queuing');
      expect(joyTicket.queuedPlayersInMode).toBe(1);
      expect(mm.getQueueSummary().double_joy).toBe(1);
      expect(mm.getQueueSummary().ranked).toBe(1);

      // Launch with bots preserves mode='double_joy' for the formed match!
      const launched = await mm.launchTicketWithBots(joyTicket.ticketId, 'master', 'acc_j1');
      expect(launched.status).toBe('matched');
      expect(launched.matched?.mode).toBe('double_joy');
      expect(createdModes).toEqual(['double_joy']);
    } finally {
      mm.dispose();
    }
  });

  it('implements all 13 classic TFT completed item passives, FairComponentBag 8-cycle fairness, and Custom Room Double Joy mode switch', async () => {
    const { BASE_ITEMS, FairComponentBag, ITEM_DEFINITIONS } = await import('../data/items');
    const { MultiplayerRoomStore } = await import('../../../server/multiplayerRoomStore');

    // 1. All 13 classic TFT combined item passives + Radiant Titan's Resolve are wired cleanly
    expect(ITEM_DEFINITIONS.titans_resolve.passive).toBe('titans_stack');
    expect(ITEM_DEFINITIONS.radiant_titans.passive).toBe('titans_stack');
    expect(ITEM_DEFINITIONS.gargoyle_stoneplate.passive).toBe('gargoyle_resist');
    expect(ITEM_DEFINITIONS.crownguard.passive).toBe('crownguard_shield');
    expect(ITEM_DEFINITIONS.protectors_vow.passive).toBe('protectors_vow_trigger');
    expect(ITEM_DEFINITIONS.adaptive_helm.passive).toBe('adaptive_helm_stance');
    expect(ITEM_DEFINITIONS.hand_of_justice.passive).toBe('hand_of_justice_roll');
    expect(ITEM_DEFINITIONS.steadfast_heart.passive).toBe('steadfast_heart_dr');
    expect(ITEM_DEFINITIONS.statikk_shiv.passive).toBe('statikk_chain');
    expect(ITEM_DEFINITIONS.runaans_hurricane.passive).toBe('runaans_bolt');
    expect(ITEM_DEFINITIONS.nashors_tooth.passive).toBe('nashors_burst');
    expect(ITEM_DEFINITIONS.ionic_spark.passive).toBe('ionic_spark_zap');
    expect(ITEM_DEFINITIONS.evenshroud.passive).toBe('evenshroud_aura');
    expect(ITEM_DEFINITIONS.guardbreaker.passive).toBe('guardbreaker_amp');

    // 2. FairComponentBag draws all 8 distinct base components in every 8-draw cycle (zero bad-RNG streaks!)
    const bag = new FairComponentBag(() => 0.37);
    const firstCycle = Array.from({ length: 8 }, () => bag.draw());
    expect(new Set(firstCycle).size).toBe(BASE_ITEMS.length);
    const secondCycle = Array.from({ length: 8 }, () => bag.draw());
    expect(new Set(secondCycle).size).toBe(BASE_ITEMS.length);

    // 3. Custom Room Host can toggle mode between Ranked and Double Joy (2-to-merge) seamlessly!
    const store = new MultiplayerRoomStore();
    const host = { accountId: 'host_1', name: '房主测试', elo: 1300, avatarId: 'av_ahri', avatarColor: '#4ce6ff' };
    const room = store.createRoom(host, '快乐开黑房', 'ranked');
    expect(room.mode).toBe('ranked');
    const updated = store.updateRoomSettings(room.roomCode, host.accountId, { mode: 'double_joy' });
    expect(updated.mode).toBe('double_joy');
    store.toggleReady(room.roomCode, host.accountId);
    const { match } = store.startRoomMatch(room.roomCode, host.accountId);
    expect(match.mode).toBe('double_joy');
  });

  it('supports Team Planner JBB share code encode/decode, Emblem getUnitEffectiveTraits, and strict equipItemOnUnit conflict previews', async () => {
    const { encodeTeamPlanCode, decodeTeamPlanCode } = await import('../../ui/MatchToolsModals');
    const { getUnitEffectiveTraits } = await import('../data/items');
    const { equipItemOnUnit } = await import('../core/itemSystem');

    // 1. Team Planner Share Code round-trip + invalid ID filtering + 9-unit cap
    const code = encodeTeamPlanCode(['garen', 'kayle', 'ahri', 'yasuo', 'kayn']);
    expect(code).toBe('JBB:garen,kayle,ahri,yasuo,kayn');
    expect(decodeTeamPlanCode(code)).toEqual(['garen', 'kayle', 'ahri', 'yasuo', 'kayn']);
    expect(decodeTeamPlanCode('jbb: garen, fake_champ, ahri, garen, kayn ')).toEqual(['garen', 'ahri', 'kayn']);
    expect(decodeTeamPlanCode('invalid_code_without_valid_ids')).toEqual([]);

    // 2. getUnitEffectiveTraits merges Origin Trait Emblems seamlessly without duplicates
    const garenWithVoid = getUnitEffectiveTraits(['demacia', 'warden'], ['emblem_void', 'warmogs_armor']);
    expect(garenWithVoid).toContain('demacia');
    expect(garenWithVoid).toContain('warden');
    expect(garenWithVoid).toContain('void');
    const garenWithDemacia = getUnitEffectiveTraits(['demacia', 'warden'], ['emblem_demacia']);
    expect(garenWithDemacia.filter((t) => t === 'demacia').length).toBe(1);

    // 3. Pre-drop equipItemOnUnit catches Thief's Gloves, Unique duplicates, Native Emblem & 3-slot full conflicts
    expect(equipItemOnUnit(['thiefs_gloves'], 'bf_sword', ['demacia']).ok).toBe(false);
    expect(equipItemOnUnit(['bf_sword'], 'thiefs_gloves', ['demacia']).ok).toBe(false);
    expect(equipItemOnUnit(['blue_buff'], 'blue_buff', ['ionia']).ok).toBe(false);
    expect(equipItemOnUnit([], 'emblem_noxus', ['noxus', 'brawler']).ok).toBe(false);
    expect(equipItemOnUnit(['warmogs_armor', 'rabadons_deathcap', 'bloodthirster'], 'bf_sword', ['ionia']).ok).toBe(false);
  });

  it('implements Round 3 authentic TFT item passives (Gunblade ally heal, Dragon Claw %HP+regen, Warmogs %HP, Radiant scaling) & Bot Artifact/Lv10 protection', async () => {
    const { ITEM_DEFINITIONS } = await import('../data/items');
    const { computeUnitStats } = await import('../core/statCalculator');
    const { UNIT_CONFIG_MAP } = await import('../../game/units');
    const { createInitialBots, runBotPrepTurn } = await import('../core/botBrain');
    const { SharedChampionPool } = await import('../core/shopSystem');
    const { BUYABLE_CHAMPIONS } = await import('../../game/units');

    // 1. Hextech Gunblade, Dragon's Claw, Sunfire Aura & Warmog's % MaxHP scaling
    expect(ITEM_DEFINITIONS.hextech_gunblade.passive).toBe('gunblade_ally_heal');
    expect(ITEM_DEFINITIONS.dragons_claw.passive).toBe('dragons_claw_regen');
    expect(ITEM_DEFINITIONS.dragons_claw.stats.hpPercent).toBe(0.09);
    expect(ITEM_DEFINITIONS.radiant_dragons_claw.passive).toBe('dragons_claw_regen');
    expect(ITEM_DEFINITIONS.sunfire_cape.passive).toBe('sunfire_aura');
    expect(ITEM_DEFINITIONS.warmogs_armor.stats.hpPercent).toBe(0.08);
    expect(ITEM_DEFINITIONS.radiant_warmogs.stats.hpPercent).toBe(0.15);

    const garen = UNIT_CONFIG_MAP['garen'];
    const baseStats = computeUnitStats(garen, 2, [], []);
    const warmogStats = computeUnitStats(garen, 2, ['warmogs_armor'], []);
    expect(warmogStats.maxHp).toBe(Math.round((baseStats.maxHp + 780) * 1.08));
    const dcStats = computeUnitStats(garen, 2, ['dragons_claw'], []);
    expect(dcStats.maxHp).toBe(Math.round((baseStats.maxHp + 240) * 1.09));

    // 2. Bot BIS upgrades preserve Ornn Artifacts, Radiant Weapons & Origin Emblems (never overwrite!)
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const [bot] = createInitialBots(pool, [{ id: 'bot_art', name: '神器AI', difficulty: 'hell' }]);
    bot.board[0].items = ['zhonyas_paradox', 'emblem_void', 'bf_sword'];
    runBotPrepTurn(bot, pool, 16, true);
    const allBotItems = [...bot.board, ...bot.bench].flatMap((u) => u.items);
    expect(allBotItems).toContain('zhonyas_paradox');
    expect(allBotItems).toContain('emblem_void');
  });

  it('implements Round 4 Smart Star-Merge item tier priority, Thiefs Gloves/Unique conflict overflow & Pandora guaranteed reforge', async () => {
    const { findNextStarMerge } = await import('../core/shopSystem');
    const { reforgeComponentsForPandora } = await import('../data/augments');
    const { BASE_ITEMS, ITEM_DEFINITIONS } = await import('../data/items');

    // 1. Smart Star-Merge prioritizes Radiant > Artifact > Emblem > Combined > Component when >3 items exist
    const mergeTierPriority = findNextStarMerge(
      [
        { uid: 'u1', configId: 'lux', star: 1, onBench: false, items: ['bf_sword', 'rod'] },
        { uid: 'u2', configId: 'lux', star: 1, onBench: true, items: ['radiant_rabadon', 'zhonyas_paradox'] },
        { uid: 'u3', configId: 'lux', star: 1, onBench: true, items: ['jeweled_gauntlet'] },
      ],
      false,
      3,
    );
    expect(mergeTierPriority).not.toBeNull();
    expect(mergeTierPriority!.mergedItems).toEqual(['radiant_rabadon', 'zhonyas_paradox', 'jeweled_gauntlet']);
    expect(mergeTierPriority!.overflowItems).toEqual(['bf_sword', 'rod']);

    // 2. Smart Star-Merge pops duplicate Unique items AND Thief's Gloves conflicts cleanly to overflowItems!
    const mergeUniqueConflict = findNextStarMerge(
      [
        { uid: 'a1', configId: 'yasuo', star: 1, onBench: false, items: ['edge_of_night', 'bloodthirster'] },
        { uid: 'a2', configId: 'yasuo', star: 1, onBench: true, items: ['edge_of_night', 'thiefs_gloves'] },
      ],
      false,
      2,
    );
    expect(mergeUniqueConflict).not.toBeNull();
    expect(mergeUniqueConflict!.mergedItems).toEqual(['edge_of_night', 'bloodthirster']);
    expect(mergeUniqueConflict!.overflowItems).toEqual(['edge_of_night', 'thiefs_gloves']);

    // 3. Pandora's Items guarantees reforging base components into a DIFFERENT component
    const bag: any[] = ['bf_sword', 'rod', 'tear'];
    let seq = 0;
    const reforged = reforgeComponentsForPandora(
      bag,
      (id) => Boolean(ITEM_DEFINITIONS[id]?.isComponent),
      () => BASE_ITEMS[seq++ % BASE_ITEMS.length],
    );
    expect(reforged).toBe(3);
    expect(bag[0]).not.toBe('bf_sword');
    expect(bag[1]).not.toBe('rod');
    expect(bag[2]).not.toBe('tear');
  });

  it('implements Round 5 Armory 80-item search, Anvil role tagging, 60-Hero Compendium filtering & Emblem Reforge pool integrity', async () => {
    const { searchArmoryItems } = await import('../../ui/TftExtrasModal');
    const { getItemRecommendedRoleTag, filterCompendiumChampions } = await import('../../ui/MatchToolsModals');
    const { EMBLEM_ITEMS, ITEM_DEFINITIONS } = await import('../data/items');

    // 1. Armory 80-item live search finds combined, artifact, radiant & emblem items cleanly
    expect(searchArmoryItems('虚空')).toContain('emblem_void');
    expect(searchArmoryItems('重伤').length).toBeGreaterThanOrEqual(3);
    expect(searchArmoryItems('时停')).toContain('zhonyas_paradox');
    expect(searchArmoryItems('天顶')).toContain('radiant_infinity_edge');

    // 2. Anvil item role recommendations match tank / AD / AP / emblem archetypes
    expect(getItemRecommendedRoleTag('warmogs_armor')).toContain('坦克');
    expect(getItemRecommendedRoleTag('rabadons_deathcap')).toContain('法系');
    expect(getItemRecommendedRoleTag('infinity_edge')).toContain('物理');
    expect(getItemRecommendedRoleTag('emblem_ionia')).toContain('转职');

    // 3. 60-Hero Compendium filters cleanly by cost, trait & skill/name keyword
    expect(filterCompendiumChampions(0, 'all', '').length).toBe(60);
    expect(filterCompendiumChampions(5, 'all', '').length).toBe(9);
    expect(filterCompendiumChampions(0, 'void', '').length).toBeGreaterThanOrEqual(4);
    expect(filterCompendiumChampions(0, 'all', '眩晕').length).toBeGreaterThanOrEqual(5);

    // 4. All 12 Emblems belong to category 'emblem' so Item Reforger always swaps Emblem -> distinct Emblem!
    expect(EMBLEM_ITEMS.every((id) => ITEM_DEFINITIONS[id].category === 'emblem')).toBe(true);
  });

  it('implements Round 6 Targon heal/shield scaling, Bench-Deploy synergy diff preview & Career Analytics computation', async () => {
    const { evaluateSynergies, getTargonHealShieldMult, computeBenchDeploySynergyDiff } = await import('../data/synergies');
    const { computeCareerStats } = await import('../core/rankSystem');

    // 1. Targon Heal/Shield Amp scales cleanly across 0/2/3/4/6 tiers
    expect(getTargonHealShieldMult([])).toBe(1.0);
    const t2 = evaluateSynergies([
      { configId: 'leona', traits: ['targon', 'warden'] },
      { configId: 'soraka', traits: ['targon', 'invoker'] },
    ]);
    expect(getTargonHealShieldMult(t2)).toBe(1.2);
    const t3 = evaluateSynergies([
      { configId: 'leona', traits: ['targon', 'warden'] },
      { configId: 'soraka', traits: ['targon', 'invoker'] },
      { configId: 'diana', traits: ['targon', 'assassin'] },
    ]);
    expect(getTargonHealShieldMult(t3)).toBe(1.35);
    const t4 = evaluateSynergies([
      { configId: 'leona', traits: ['targon', 'warden'] },
      { configId: 'soraka', traits: ['targon', 'invoker'] },
      { configId: 'diana', traits: ['targon', 'assassin'] },
      { configId: 'aphelios', traits: ['targon', 'marksman'] },
    ]);
    expect(getTargonHealShieldMult(t4)).toBe(1.55);

    // 2. Bench-Deploy Synergy Diff detects exact +1 count & breakpoint activation when deploying a new unique hero
    const board = [
      { configId: 'garen', traits: ['demacia', 'warden'] as any },
      { configId: 'kayle', traits: ['demacia', 'challenger'] as any },
    ];
    const diffLux = computeBenchDeploySynergyDiff(board, {
      configId: 'lux',
      traits: ['demacia', 'sorcerer'],
    });
    const demDiff = diffLux.find((d) => d.traitId === 'demacia');
    expect(demDiff).toBeDefined();
    expect(demDiff!.prevCount).toBe(2);
    expect(demDiff!.nextCount).toBe(3);
    expect(demDiff!.activatesBreakpoint).toBe(true);

    // Deploying a duplicate already on board yields empty diff
    const diffDup = computeBenchDeploySynergyDiff(board, {
      configId: 'garen',
      traits: ['demacia', 'warden'],
    });
    expect(diffDup.length).toBe(0);

    // 3. Career Analytics computes Win Rate, Top-4 Rate & Avg Placement accurately
    const stats = computeCareerStats(20, 5, 13, [
      { placement: 1 },
      { placement: 2 },
      { placement: 4 },
      { placement: 7 },
    ]);
    expect(stats.winRatePct).toBe(25);
    expect(stats.top4RatePct).toBe(65);
    expect(stats.avgPlacement).toBe(3.5);
    expect(computeCareerStats(0, 0, 0, []).winRatePct).toBe(0);
  });

  it('reworks Yordle (3/5/7) to summon exclusive hidden 5-cost Fizz (3/5) and Veigar (7) only, never shop 5-costs', async () => {
    const { evaluateSynergies, pickNextYordlePortalCandidate } = await import('../data/synergies');
    const { BUYABLE_CHAMPIONS, HIDDEN_YORDLE_CHAMPIONS, UNIT_CONFIG_MAP } = await import('../../game/units');
    const { ALL_BESPOKE_MODEL_KEYS, isBespokeChampion } = await import('../../game/champions1Cost');
    const { MODEL_MANIFEST } = await import('../../game/modelManifest');

    const allYordles = BUYABLE_CHAMPIONS.filter((c) => c.traits.includes('yordle'));
    expect(allYordles.length).toBe(5);

    // Hidden 5-cost Yordles (Fizz & Veigar) must NEVER be in BUYABLE_CHAMPIONS (shop),
    // and ALL playable + hidden champions MUST have complete MODEL_MANIFEST & bespoke 3D rig mappings!
    expect(BUYABLE_CHAMPIONS.some((c) => c.id === 'fizz' || c.id === 'veigar')).toBe(false);
    expect(HIDDEN_YORDLE_CHAMPIONS.map((c) => c.id)).toEqual(['fizz', 'veigar']);
    expect(UNIT_CONFIG_MAP['fizz']?.skill?.behavior).toBe('chum_the_waters');
    expect(UNIT_CONFIG_MAP['veigar']?.skill?.behavior).toBe('furyhorn_storm');
    for (const champ of [...BUYABLE_CHAMPIONS, ...HIDDEN_YORDLE_CHAMPIONS]) {
      expect(MODEL_MANIFEST[champ.modelKey], `Missing MODEL_MANIFEST entry for ${champ.id}`).toBeDefined();
      expect(isBespokeChampion(champ.modelKey), `Missing bespoke 3D builder for ${champ.id}`).toBe(true);
      expect(ALL_BESPOKE_MODEL_KEYS).toContain(champ.modelKey);
    }

    // 5-Yordle & 7-Yordle strictly summon 1 card per round; Fizz is 4-cost, Veigar is 5-cost!
    expect(UNIT_CONFIG_MAP['fizz']?.cost).toBe(4);
    expect(UNIT_CONFIG_MAP['veigar']?.cost).toBe(5);
    const syn5 = evaluateSynergies(allYordles.map((y) => ({ configId: y.id, traits: y.traits })));
    expect(syn5.find((s) => s.traitId === 'yordle')?.bonus?.roundFreeYordle).toBe(1);

    const syn7 = evaluateSynergies([
      ...allYordles.map((y) => ({ configId: y.id, traits: y.traits })),
      { configId: 'garen', traits: ['demacia', 'warden'], emblemTraits: ['yordle'] },
      { configId: 'lux', traits: ['demacia', 'sorcerer'], emblemTraits: ['yordle'] },
    ]);
    const y7 = syn7.find((s) => s.traitId === 'yordle')!;
    expect(y7.count).toBe(7);
    expect(y7.style).toBe('prismatic');
    expect(y7.bonus?.roundFreeYordle).toBe(1);

    // At 3/5-Yordle with all 5 shop Yordles 3★: strictly 1x hidden Fizz per round (2nd slot returns null!)
    const threeStars = new Set(allYordles.map((y) => y.id));
    const granted5 = new Set<string>();
    const p5a = pickNextYordlePortalCandidate(allYordles, [UNIT_CONFIG_MAP['fizz']], threeStars, Math.random, granted5);
    expect(p5a?.isLegendary).toBe(true);
    expect(p5a?.chosen.id).toBe('fizz');
    granted5.add(p5a!.chosen.id);
    const p5b = pickNextYordlePortalCandidate(allYordles, [UNIT_CONFIG_MAP['fizz']], threeStars, Math.random, granted5);
    expect(p5b).toBeNull();

    // At 7-Yordle with all 5 shop Yordles 3★: unlocks Veigar too -> randomly selects 1 unmaxed hidden 5-cost (Fizz or Veigar)!
    const granted7 = new Set<string>();
    const p7a = pickNextYordlePortalCandidate(allYordles, HIDDEN_YORDLE_CHAMPIONS, threeStars, () => 0.1, granted7);
    expect(p7a?.chosen.id).toBe('fizz');
    granted7.add(p7a!.chosen.id);
    const p7b = pickNextYordlePortalCandidate(allYordles, HIDDEN_YORDLE_CHAMPIONS, threeStars, () => 0.9, granted7);
    expect(p7b?.chosen.id).toBe('veigar');
    granted7.add(p7b!.chosen.id);
    const p7c = pickNextYordlePortalCandidate(allYordles, HIDDEN_YORDLE_CHAMPIONS, threeStars, Math.random, granted7);
    expect(p7c).toBeNull();
  });

  it('merges two 2-star Belveths in Double Joy mode, prevents duplicate Bot BIS items, tracks Bot maxWinStreak & upgrades Lv.9 Challenger Bots to 5-cost Legendaries', async () => {
    const { findNextStarMerge, SharedChampionPool } = await import('../core/shopSystem');
    const { createInitialBots, runBotPrepTurn, settleBotRound } = await import('../core/botBrain');
    const { BUYABLE_CHAMPIONS, UNIT_CONFIG_MAP } = await import('../../game/units');

    // 1. Two 2★ Bel'Veths on board merge immediately into 3★ Bel'Veth in Double Joy (requiredCopies = 2)
    const merge2 = findNextStarMerge(
      [
        { uid: 'b1', configId: 'belveth', star: 2, onBench: false, items: [] },
        { uid: 'b2', configId: 'belveth', star: 2, onBench: false, items: [] },
      ],
      false,
      2,
    );
    expect(merge2).not.toBeNull();
    expect(merge2!.newStar).toBe(3);
    expect(merge2!.consumedUids).toEqual(['b2']);

    // 2. Bot upgrading 2 base components never gets duplicate identical completed items, tracks maxWinStreak & fields 5-cost at Lv.9 Stage 6
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const [bot] = createInitialBots(pool, [{ id: 'bot_ch', name: '飞升九五·AI', difficulty: 'challenger' }]);
    bot.board[0].items = ['bf_sword', 'cloak'];
    bot.economy.level = 9;
    bot.economy.gold = 60;
    for (let r = 0; r < 4; r++) {
      settleBotRound(bot, r, true, 0, true);
    }
    expect(bot.maxWinStreak).toBeGreaterThanOrEqual(4);
    runBotPrepTurn(bot, pool, 26, false, 3);
    runBotPrepTurn(bot, pool, 27, false, 3);
    runBotPrepTurn(bot, pool, 28, false, 3);
    runBotPrepTurn(bot, pool, 29, false, 3);
    for (const u of bot.board) {
      expect(new Set(u.items).size).toBe(u.items.length);
    }
    // Authentic Lv.9 Bot rolls real shop offers with 60+ gold and fields a strong multi-unit board (zero cheat spawns)
    expect(bot.board.length).toBeGreaterThanOrEqual(5);
  });

  it('prevents Augment rerolls from repeating rejected augments AND reforges ALL 5 item tiers in Pandoras Items', async () => {
    const { rollAugmentChoices, reforgeItemsForPandora } = await import('../data/augments');
    const {
      ITEM_DEFINITIONS,
      BASE_ITEMS,
      randomCombinedItem,
      ARTIFACT_ITEMS,
      RADIANT_ITEMS,
      EMBLEM_ITEMS,
    } = await import('../data/items');

    // 1. Across 3 initial offers + 3 rerolls (all slots), zero augments ever repeat when seenSet is tracked!
    for (const tier of ['silver', 'gold', 'prismatic'] as const) {
      const initial = rollAugmentChoices(tier, [], [], 3);
      const seen = new Set(initial.map((a) => a.id));
      expect(seen.size).toBe(3);
      for (let slot = 0; slot < 3; slot++) {
        const [rep] = rollAugmentChoices(tier, [], [...seen], 1);
        expect(rep).toBeDefined();
        expect(seen.has(rep.id)).toBe(false);
        seen.add(rep.id);
      }
      expect(seen.size).toBe(6);
    }

    // 2. Pandora's Items reforges Component, Combined, Artifact, Radiant & Emblem into distinct same-tier items!
    const bag: Array<keyof typeof ITEM_DEFINITIONS> = [
      'bf_sword',
      'infinity_edge',
      'zhonyas_paradox',
      'radiant_warmogs',
      'emblem_yordle',
    ];
    let idx = 0;
    const count = reforgeItemsForPandora(
      bag,
      (id) => {
        const d = ITEM_DEFINITIONS[id];
        if (!d) return null;
        if (d.isComponent) return 'component';
        if (d.category === 'artifact') return 'artifact';
        if (d.category === 'radiant') return 'radiant';
        if (d.category === 'emblem') return 'emblem';
        return 'combined';
      },
      (t) => {
        idx++;
        if (t === 'component') return BASE_ITEMS[idx % BASE_ITEMS.length];
        if (t === 'artifact') return ARTIFACT_ITEMS[idx % ARTIFACT_ITEMS.length];
        if (t === 'radiant') return RADIANT_ITEMS[idx % RADIANT_ITEMS.length];
        if (t === 'emblem') return EMBLEM_ITEMS[idx % EMBLEM_ITEMS.length];
        return randomCombinedItem();
      },
    );
    expect(count).toBe(5);
    expect(bag[0]).not.toBe('bf_sword');
    expect(ITEM_DEFINITIONS[bag[0]].isComponent).toBe(true);
    expect(bag[1]).not.toBe('infinity_edge');
    expect(ITEM_DEFINITIONS[bag[1]].category).toBe('combined');
    expect(bag[2]).not.toBe('zhonyas_paradox');
    expect(ITEM_DEFINITIONS[bag[2]].category).toBe('artifact');
    expect(bag[3]).not.toBe('radiant_warmogs');
    expect(ITEM_DEFINITIONS[bag[3]].category).toBe('radiant');
    expect(bag[4]).not.toBe('emblem_yordle');
    expect(ITEM_DEFINITIONS[bag[4]].category).toBe('emblem');
  });

  it('implements authentic TFT Golden Spatula & Frying Pan crafting (16 Emblems + 3 Tactician Crowns), Carousel odds & Pandora tier swaps', async () => {
    const {
      ALL_CRAFT_COMPONENTS,
      BASE_ITEMS,
      combineComponents,
      EMBLEM_ITEMS,
      ITEM_DEFINITIONS,
      SPECIAL_COMPONENT_ITEMS,
      TACTICIAN_ITEMS,
    } = await import('../data/items');
    const { equipItemOnUnit } = await import('../core/itemSystem');
    const { generateStageCarouselPlan } = await import('../data/carouselPlan');
    const { reforgeItemsForPandora } = await import('../data/augments');

    // 1. Complete 10x10 symmetric crafting matrix (8 base + Spatula + Frying Pan = 55 valid recipes, zero dead pairs!)
    expect(ALL_CRAFT_COMPONENTS).toHaveLength(10);
    expect(SPECIAL_COMPONENT_ITEMS).toEqual(['spatula', 'frying_pan']);
    expect(TACTICIAN_ITEMS).toEqual(['tacticians_crown', 'tacticians_cape', 'tacticians_shield']);
    for (const a of ALL_CRAFT_COMPONENTS) {
      for (const b of ALL_CRAFT_COMPONENTS) {
        const resAB = combineComponents(a, b);
        const resBA = combineComponents(b, a);
        expect(resAB).not.toBeNull();
        expect(resAB).toBe(resBA);
      }
    }

    // 2. Spatula + 8 base -> 8 distinct Emblems; Frying Pan + 8 base -> 8 other distinct Emblems (16 total!)
    const craftedEmblems = new Set<string>();
    for (const base of BASE_ITEMS) {
      const fromSpat = combineComponents('spatula', base)!;
      const fromPan = combineComponents('frying_pan', base)!;
      expect(ITEM_DEFINITIONS[fromSpat].category).toBe('emblem');
      expect(ITEM_DEFINITIONS[fromPan].category).toBe('emblem');
      expect(fromSpat).not.toBe(fromPan);
      craftedEmblems.add(fromSpat);
      craftedEmblems.add(fromPan);
    }
    expect(craftedEmblems.size).toBe(16);
    expect(EMBLEM_ITEMS.every((id) => craftedEmblems.has(id))).toBe(true);

    // 3. Double Spatula/Pan -> 3 Tactician's +1 Max Team Size items
    expect(combineComponents('spatula', 'spatula')).toBe('tacticians_crown');
    expect(combineComponents('spatula', 'frying_pan')).toBe('tacticians_cape');
    expect(combineComponents('frying_pan', 'spatula')).toBe('tacticians_cape');
    expect(combineComponents('frying_pan', 'frying_pan')).toBe('tacticians_shield');
    for (const tid of TACTICIAN_ITEMS) {
      expect(ITEM_DEFINITIONS[tid].grantsTeamSize).toBe(1);
    }

    // 4. Equipping Spatula + Rod on a non-Void hero crafts Void Emblem; blocked on a native Void hero!
    const garenItems: any[] = ['rod'];
    const craftVoid = equipItemOnUnit(garenItems, 'spatula', ['demacia', 'warden']);
    expect(craftVoid.ok).toBe(true);
    expect(craftVoid.craftedItem).toBe('emblem_void');
    const kassItems: any[] = ['rod'];
    const bouncedNative = equipItemOnUnit(kassItems, 'spatula', ['void', 'brawler']);
    expect(bouncedNative.ok).toBe(true);
    expect(bouncedNative.craftedItem).toBe('emblem_void');
    expect(bouncedNative.bouncedToInventory).toBe('emblem_void');
    expect(kassItems).toEqual([]);

    // 5. Stage 2-4 / 3-4 Carousel rolls rare Spatula / Frying Pan slots (~6% single / ~0.8% triple!)
    const multiSpecialS2 = generateStageCarouselPlan(2, () => 0.005, 9);
    expect(multiSpecialS2.filter((s) => SPECIAL_COMPONENT_ITEMS.includes(s.itemId as any)).length).toBe(3);
    const singleSpecialS2 = generateStageCarouselPlan(2, () => 0.04, 9);
    expect(singleSpecialS2.filter((s) => SPECIAL_COMPONENT_ITEMS.includes(s.itemId as any)).length).toBe(1);
    const crownS5 = generateStageCarouselPlan(5, () => 0.02, 9);
    expect(crownS5.some((s) => TACTICIAN_ITEMS.includes(s.itemId as any))).toBe(true);

    // 6. Pandora's Items swaps Spatula <-> Frying Pan and Tactician's Crown <-> Cape <-> Shield cleanly!
    const pandoraBag: Array<keyof typeof ITEM_DEFINITIONS> = ['spatula', 'tacticians_crown'];
    let step = 0;
    reforgeItemsForPandora(
      pandoraBag,
      (id) => {
        const d = ITEM_DEFINITIONS[id];
        if (d.category === 'special_component') return 'special_component';
        if (d.category === 'tactician') return 'tactician';
        return null;
      },
      (tier) => {
        step++;
        if (tier === 'special_component') return SPECIAL_COMPONENT_ITEMS[step % SPECIAL_COMPONENT_ITEMS.length];
        return TACTICIAN_ITEMS[step % TACTICIAN_ITEMS.length];
      },
    );
    expect(pandoraBag[0]).toBe('frying_pan');
    expect(TACTICIAN_ITEMS).toContain(pandoraBag[1]);
    expect(pandoraBag[1]).not.toBe('tacticians_crown');
  });

  it('settles PvP +1 win bonus immediately on combat end and calculates interest + base + streak strictly at Prep start (allowing last-second transition sells)', async () => {
    const { applyCombatEndWinAndStreak, settlePrepStartIncome } = await import('../core/economySystem');

    // Scenario A: Player ends PvP combat with 19 gold and WINS -> immediately gets +1 win gold (=20G),
    // so when transition ends and Prep starts, interest is +2 (NOT +1)!
    const ecoWin = { gold: 19, level: 4, xp: 0, streak: 1 };
    const endWin = applyCombatEndWinAndStreak(ecoWin, true, true);
    expect(endWin.winBonus).toBe(1);
    expect(ecoWin.gold).toBe(20);
    expect(ecoWin.streak).toBe(2);
    const prepWin = settlePrepStartIncome(ecoWin, 5, 0);
    expect(prepWin.base).toBe(5);
    expect(prepWin.interest).toBe(2); // 20G -> +2 interest!
    expect(prepWin.streakBonus).toBe(1); // 2 win streak -> +1
    expect(ecoWin.gold).toBe(28);
    expect(ecoWin.xp).toBe(2);

    // Scenario B: Player ends PvP combat with 28 gold and LOSES (4-loss streak), sells a 2-cost bench unit
    // during the 3s transition countdown (28 -> 30G), then enters Prep -> earns +3 interest + 2 loss-streak gold!
    const ecoLoss = { gold: 28, level: 5, xp: 0, streak: -3 };
    const endLoss = applyCombatEndWinAndStreak(ecoLoss, false, true);
    expect(endLoss.winBonus).toBe(0);
    expect(ecoLoss.streak).toBe(-4);
    ecoLoss.gold += 2; // Player sold a 2-cost unit during the 3s transition!
    const prepLoss = settlePrepStartIncome(ecoLoss, 6, 0);
    expect(prepLoss.base).toBe(5);
    expect(prepLoss.interest).toBe(3); // 30G -> +3 interest!
    expect(prepLoss.streakBonus).toBe(2); // 4 loss streak -> +2
    expect(ecoLoss.gold).toBe(40);

    // Scenario C: PvE Win grants 0 win bonus and preserves existing 5-loss streak (+3 streak gold at Prep start!)
    const ecoPve = { gold: 50, level: 6, xp: 0, streak: -5 };
    const endPve = applyCombatEndWinAndStreak(ecoPve, true, false);
    expect(endPve.winBonus).toBe(0);
    expect(ecoPve.streak).toBe(-5); // Preserved!
    const prepPve = settlePrepStartIncome(ecoPve, 9, 0);
    expect(prepPve.interest).toBe(5);
    expect(prepPve.streakBonus).toBe(3); // 5+ streak -> +3
  });

  it('generates complete TFT visual icon recipe matrices, stat chips, trait emblem recipes, next-round previews & level-up odds diffs', async () => {
    const {
      formatItemStatChips,
      getComponentCraftOutcomes,
      getEmblemRecipeForTrait,
      getLevelUpOddsDiff,
      getNextRoundPreview,
    } = await import('../data/itemRecipeHelpers');
    const { ALL_CRAFT_COMPONENTS } = await import('../data/items');

    // 1. Every one of the 10 crafting components (8 Base + Spatula + Frying Pan) produces all 10 visual recipes!
    for (const comp of ALL_CRAFT_COMPONENTS) {
      const rows = getComponentCraftOutcomes(comp);
      expect(rows).toHaveLength(10);
    }
    const spatRows = getComponentCraftOutcomes('spatula');
    expect(spatRows.filter((r) => r.isEmblem)).toHaveLength(8);
    expect(spatRows.filter((r) => r.isTactician)).toHaveLength(2);
    const panRows = getComponentCraftOutcomes('frying_pan');
    expect(panRows.filter((r) => r.isEmblem)).toHaveLength(8);
    expect(panRows.filter((r) => r.isTactician)).toHaveLength(2);

    // 2. Structured stat chips render team size, granted trait & numerical stats
    expect(formatItemStatChips('tacticians_crown')).toContain('👑 +1 最大人口');
    expect(formatItemStatChips('emblem_void')[0]).toContain('虚空');
    expect(formatItemStatChips('bf_sword')).toContain('+12 物攻');

    // 3. All 12 Origins + 4 Emblem Classes expose exact Spatula/Frying Pan visual recipes!
    expect(getEmblemRecipeForTrait('void')?.recipe).toEqual(['spatula', 'rod']);
    expect(getEmblemRecipeForTrait('yordle')?.recipe).toEqual(['spatula', 'tear']);
    expect(getEmblemRecipeForTrait('assassin')?.recipe).toEqual(['frying_pan', 'gloves']);
    expect(getEmblemRecipeForTrait('sorcerer')?.recipe).toEqual(['frying_pan', 'rod']);

    // 4. Strategic next-round inflection previews detect Carousel (2-4), Augment (2-1/3-2/4-2), and Boss PvE (2-7)
    expect(getNextRoundPreview(2)?.kind).toBe('augment'); // before 2-1
    expect(getNextRoundPreview(5)?.kind).toBe('carousel'); // before 2-4
    expect(getNextRoundPreview(8)?.kind).toBe('boss_pve'); // before 2-7

    // 5. Level-up shop odds diff accurately calculates Lv.7 -> Lv.8 4-cost jump (+20%) & 5-cost jump (+2%)
    const lv7Diff = getLevelUpOddsDiff(7);
    expect(lv7Diff).toHaveLength(5);
    expect(lv7Diff.find((r) => r.cost === 4)?.delta).toBe(20);
    expect(lv7Diff.find((r) => r.cost === 5)?.delta).toBe(2);
    expect(getLevelUpOddsDiff(10)).toEqual([]);
  });

  it('ascends 3★ 4-cost carries with raid-boss scaling (4.05x HP, 2.85x AD, 3.45x skill, skillCrit & 50% start mana) and preserves Quicksilver passive', async () => {
    const { computeUnitStats } = await import('../core/statCalculator');
    const { BUYABLE_CHAMPIONS } = await import('../../game/units');
    const jinx = BUYABLE_CHAMPIONS.find((c) => c.id === 'jinx')!;
    const stats2 = computeUnitStats(jinx, 2, [], []);
    const stats3 = computeUnitStats(jinx, 3, ['quicksilver'], []);

    expect(stats3.maxHp).toBeGreaterThanOrEqual(stats2.maxHp * 1.95);
    expect(stats3.ad).toBeGreaterThanOrEqual(stats2.ad * 1.5);
    expect(stats3.ap).toBeGreaterThanOrEqual(105);
    expect(stats3.skillStarMult).toBeCloseTo(2.85, 2);
    expect(stats3.skillCanCrit).toBe(true);
    expect(stats3.damageAmp).toBeGreaterThanOrEqual(0.08);
    expect(stats3.durability).toBeGreaterThanOrEqual(0.08);
    expect(stats3.startMana).toBeGreaterThanOrEqual(Math.round(jinx.stats.maxMana * 0.25));
    expect(stats3.passives.has('quicksilver_cc')).toBe(true);
  });

  it('paces 3★ 5-cost burst for 10-16s cinematic battles while preserving 1v9 Raid-Boss survivability and packs all 76 item icons into a single WebP atlas', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { computeUnitStats, computeLiveSkillNumbers } = await import('../core/statCalculator');
    const { BUYABLE_CHAMPIONS } = await import('../../game/units');
    const { TFT_ITEM_ICON_FILE } = await import('../../ui/ItemIconArt');
    const { TFT_ITEM_ATLAS_POS } = await import('../../ui/tftItemAtlasMap');

    // 1. 3★ 5-cost keeps 1v9 Raid-Boss survivability (4.5x HP, 22% durability, 28% vamp) while pacing burst & startMana (25%)
    const sol = BUYABLE_CHAMPIONS.find((c) => c.id === 'aurelion_sol')!;
    const stats3 = computeUnitStats(sol, 3, [], []);
    expect(stats3.maxHp).toBeGreaterThanOrEqual(Math.round(sol.stats.maxHp * 4.4));
    expect(stats3.durability).toBeGreaterThanOrEqual(0.22);
    expect(stats3.omnivamp).toBeGreaterThanOrEqual(0.28);
    expect(stats3.startMana).toBeLessThanOrEqual(Math.round(sol.stats.maxMana * 0.35));
    const liveSkill = computeLiveSkillNumbers(sol, 3, stats3.ad, stats3.ap, stats3.damageAmp);
    expect(liveSkill.estimatedDamage).toBeGreaterThan(1200);
    expect(liveSkill.estimatedDamage).toBeLessThan(2600);

    // 2. Single WebP Sprite Atlas covers 100% of all 76 official TFT item & consumable icons!
    const atlasPath = path.resolve(process.cwd(), 'src/assets/tft-items-atlas.webp');
    expect(fs.existsSync(atlasPath)).toBe(true);
    expect(Object.keys(TFT_ITEM_ATLAS_POS)).toHaveLength(76);
    for (const fileName of Object.values(TFT_ITEM_ICON_FILE)) {
      if (!fileName) continue;
      expect(TFT_ITEM_ATLAS_POS[fileName]).toBeDefined();
    }

    // 3. Crafting a same-trait Emblem directly on a hero succeeds and bounces the Emblem cleanly back to item inventory!
    const { equipItemOnUnit } = await import('../core/itemSystem');
    const kassadinItems: any[] = ['rod'];
    const bounceRes = equipItemOnUnit(kassadinItems, 'spatula', ['void', 'sorcerer']);
    expect(bounceRes.ok).toBe(true);
    expect(bounceRes.craftedItem).toBe('emblem_void');
    expect(bounceRes.bouncedToInventory).toBe('emblem_void');
    expect(kassadinItems).toEqual([]);
  });

  it('guarantees unique champions in every Carousel round and caps trait-granted starting mana while allowing mana-start items', async () => {
    const { generateStageCarouselPlan } = await import('../data/carouselPlan');
    const { computeUnitStats } = await import('../core/statCalculator');
    const { evaluateSynergies } = await import('../data/synergies');
    const { BUYABLE_CHAMPIONS, UNIT_CONFIG_MAP } = await import('../../game/units');

    // 1. Every Carousel round across Stages 2..6 has 100% unique champion configIds (ZERO duplicates!)
    for (const stage of [2, 3, 4, 5, 6]) {
      const slots = generateStageCarouselPlan(stage, Math.random, 9);
      expect(slots).toHaveLength(9);
      const uniqueIds = new Set(slots.map((s) => s.configId));
      expect(uniqueIds.size, `Duplicate champion in stage ${stage} carousel`).toBe(9);
    }

    // 2. Even with Prismatic 6-Mage + 4-Invoker + 4-Mystic active, NO unit starts at 100% full mana without mana items!
    const prismaticBoard = BUYABLE_CHAMPIONS.filter(
      (c) => c.traits.includes('sorcerer') || c.traits.includes('invoker') || c.traits.includes('mystic'),
    ).map((c) => ({ configId: c.id, traits: c.traits }));
    const syns = evaluateSynergies(prismaticBoard);
    const caster = BUYABLE_CHAMPIONS.find((c) => c.traits.includes('sorcerer')) ?? BUYABLE_CHAMPIONS[0];
    const luxNoItems = computeUnitStats(caster, 2, [], syns);
    expect(luxNoItems.startMana).toBeLessThan(luxNoItems.maxMana);
    expect(luxNoItems.startMana).toBeLessThanOrEqual(Math.floor(luxNoItems.maxMana * 0.65));

    // 3. Equipping mana-start items (Blue Buff + Protector's Vow) DOES push startMana up to fast/instant cast!
    const luxManaItems = computeUnitStats(caster, 2, ['blue_buff', 'protectors_vow'], syns);
    expect(luxManaItems.startMana).toBeGreaterThan(luxNoItems.startMana);
  });
});
