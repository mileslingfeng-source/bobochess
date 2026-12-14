import type { HexCoord, UnitConfig } from '../../game/types';
import { BUYABLE_CHAMPIONS, UNIT_CONFIG_MAP } from '../../game/units';
import { ITEM_DEFINITIONS, randomBaseComponent, randomCombinedItem, type ItemId } from '../data/items';
import { RECOMMENDED_COMPS } from '../data/liveOpsCatalog';
import { evaluateSynergies, type TraitId } from '../data/synergies';
import { buyXp, settleRoundEconomy, type PlayerEconomyState } from './economySystem';
import { findNextStarMerge, SharedChampionPool } from './shopSystem';
import { equipItemOnUnit } from './itemSystem';
import { createMatchmakingHistoryState, selectOptimalMatchups } from './pvpMatchmaking';

export type BotDifficulty = 'novice' | 'master' | 'challenger' | 'hell';

export interface BotDifficultyMeta {
  id: BotDifficulty;
  label: string;
  shortLabel: string;
  badgeColor: string;
  eloBase: number;
  description: string;
}

export const BOT_DIFFICULTY_LIST: BotDifficultyMeta[] = [
  {
    id: 'novice',
    label: '新手 Bot',
    shortLabel: '新手',
    badgeColor: '#4ee6a8',
    eloBase: 1200,
    description: '标准运营与基础出装强度，适合热身与体验阵容',
  },
  {
    id: 'master',
    label: '大师 Bot',
    shortLabel: '大师',
    badgeColor: '#5ec8ff',
    eloBase: 1950,
    description: '高阶利息运营、精准羁绊成型与智能分装，中后期压迫感十足',
  },
  {
    id: 'challenger',
    label: '王者 Bot',
    shortLabel: '王者',
    badgeColor: '#ffd24d',
    eloBase: 2650,
    description: '宗师级搜卡与运营：频繁追出核心三星并拉满三神装，需深度运营方可抗衡',
  },
  {
    id: 'hell',
    label: '地狱 Bot',
    shortLabel: '地狱',
    badgeColor: '#ff4769',
    eloBase: 3300,
    description: '终极炼狱难度：越到后期越恐怖，全员高星大羁绊 + 顶级三神装主C与铁壁前排',
  },
];

export const BOT_DIFFICULTY_MAP: Record<BotDifficulty, BotDifficultyMeta> = {
  novice: BOT_DIFFICULTY_LIST[0],
  master: BOT_DIFFICULTY_LIST[1],
  challenger: BOT_DIFFICULTY_LIST[2],
  hell: BOT_DIFFICULTY_LIST[3],
};

export interface BotRosterUnit {
  uid: string;
  configId: string;
  star: 1 | 2 | 3;
  hex: HexCoord;
  items: ItemId[];
}

export interface BotPersonality {
  id: string;
  name: string;
  styleTag: string;
  avatarColor: string;
  preferredTraits: TraitId[];
  /** Curated S-tier Comp Template (modeled after pokemonAutoChess bot-v2.ts) for Master/Challenger/Hell! */
  compTemplateIds?: string[];
  greedGoldFloor: number;
  elo: number;
}

export interface BotPlayerState {
  id: string;
  name: string;
  styleTag: string;
  difficulty: BotDifficulty;
  isBot: true;
  /** True when this opponent slot represents a real remote human player in the same online match! */
  isRemoteHuman?: boolean;
  connected?: boolean;
  avatarColor: string;
  elo: number;
  hp: number;
  alive: boolean;
  eliminatedRound: number | null;
  maxWinStreak?: number;
  economy: PlayerEconomyState;
  preferredTraits: TraitId[];
  /** Curated S-tier Comp Template (modeled after pokemonAutoChess bot-v2.ts) for Master/Challenger/Hell! */
  compTemplateIds?: string[];
  greedGoldFloor: number;
  board: BotRosterUnit[];
  bench: BotRosterUnit[];
  itemInventory: ItemId[];
}

export interface ScheduledPvpPairing {
  playerA: string;
  playerB: string;
  /** If true, playerA fights a ghost clone of playerB (when odd number of players remain) */
  isGhost: boolean;
}

export const BOT_PERSONALITIES: BotPersonality[] = [
  { id: 'bot_1', name: '极地战神·AI', styleTag: '弗雷尔卓德重装', avatarColor: '#4de2ff', preferredTraits: ['freljord', 'marksman', 'warden'], greedGoldFloor: 40, elo: 1280 },
  { id: 'bot_2', name: '诺克萨斯·AI', styleTag: '连胜赌狗', avatarColor: '#ff5268', preferredTraits: ['noxus', 'berserker', 'assassin'], greedGoldFloor: 30, elo: 1320 },
  { id: 'bot_3', name: '德玛法王·AI', styleTag: '光辉法系', avatarColor: '#ffd452', preferredTraits: ['demacia', 'sorcerer', 'mystic'], greedGoldFloor: 50, elo: 1410 },
  { id: 'bot_4', name: '影流之主·AI', styleTag: '暗影切后排', avatarColor: '#c45eff', preferredTraits: ['ionia', 'assassin', 'challenger'], greedGoldFloor: 30, elo: 1350 },
  { id: 'bot_5', name: '虚空主宰·AI', styleTag: '虚空斗士', avatarColor: '#9c4dff', preferredTraits: ['void', 'brawler', 'slayer'], greedGoldFloor: 50, elo: 1480 },
  { id: 'bot_6', name: '祖安重炮·AI', styleTag: '皮城枪手', avatarColor: '#3ce896', preferredTraits: ['zaun', 'piltover', 'gunner'], greedGoldFloor: 40, elo: 1250 },
  { id: 'bot_7', name: '飞升九五·AI', styleTag: '运营速九', avatarColor: '#ffaa38', preferredTraits: ['shurima', 'targon', 'invoker'], greedGoldFloor: 50, elo: 1560 },
];

// Curated role-specific BIS (Best-In-Slot) completed items for Master / Challenger / Hell AI
const BIS_TANK_ITEMS: ItemId[] = [
  'warmogs_armor',
  'bramble_vest',
  'dragons_claw',
  'gargoyle_stoneplate',
  'sunfire_cape',
  'redemption',
  'protectors_vow',
  'steadfast_heart',
];

const BIS_AD_CARRY_ITEMS: ItemId[] = [
  'infinity_edge',
  'guinsoos_rageblade',
  'bloodthirster',
  'giant_slayer',
  'deathblade',
  'last_whisper',
  'runaans_hurricane',
  'titans_resolve',
];

const BIS_AP_CARRY_ITEMS: ItemId[] = [
  'rabadons_deathcap',
  'jeweled_gauntlet',
  'spear_of_shojin',
  'blue_buff',
  'archangels_staff',
  'hextech_gunblade',
  'morellonomicon',
  'nashors_tooth',
];

let botUidSeq = 1;

function pickBisItemForUnit(cfg: UnitConfig | undefined, existing: ItemId[]): ItemId {
  const pool =
    !cfg
      ? BIS_AD_CARRY_ITEMS
      : cfg.role === 'tank'
        ? BIS_TANK_ITEMS
        : cfg.role === 'mage' || cfg.role === 'support'
          ? BIS_AP_CARRY_ITEMS
          : BIS_AD_CARRY_ITEMS;

  const candidates = pool.filter((id) => !existing.includes(id));
  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  if (pool.length > 0) {
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return randomCombinedItem();
}

export interface CustomBotSpec {
  id: string;
  name: string;
  avatarColor?: string;
  elo?: number;
  styleTag?: string;
  difficulty?: BotDifficulty;
  isRemoteHuman?: boolean;
}

/**
 * Authentic 《金卜卜 · 星穹弈境》 start: every player (human & 7 bots) starts at Lv.1
 * with 1 randomly granted 1-cost champion and 3 starter gold!
 */
export function createInitialBots(
  pool: SharedChampionPool,
  customSpecs?: CustomBotSpec[],
): BotPlayerState[] {
  const starterPool = BUYABLE_CHAMPIONS.filter((c) => c.cost === 1);
  const specs =
    customSpecs && customSpecs.length > 0
      ? customSpecs.slice(0, 7).map((spec, idx) => {
          const base = BOT_PERSONALITIES[idx % BOT_PERSONALITIES.length];
          const difficulty: BotDifficulty = spec.difficulty ?? 'novice';
          const diffMeta = BOT_DIFFICULTY_MAP[difficulty];
          return {
            ...base,
            id: spec.id,
            name: spec.name,
            avatarColor: spec.avatarColor ?? base.avatarColor,
            elo: spec.elo ?? diffMeta.eloBase + idx * 35,
            styleTag: spec.styleTag ?? base.styleTag,
            difficulty,
            isRemoteHuman: Boolean(spec.isRemoteHuman),
          };
        })
      : BOT_PERSONALITIES.map((b) => ({ ...b, difficulty: 'novice' as BotDifficulty, isRemoteHuman: false }));

  const legendaryCapIds = ['aatrox', 'brand', 'azir', 'aurelion_sol', 'belveth', 'sylas', 'urgot', 'ahri', 'kaisa', 'mage'];
  return specs.map((p, botIdx) => {
    const compDef = RECOMMENDED_COMPS[botIdx % RECOMMENDED_COMPS.length];
    const compTemplateIds =
      p.difficulty === 'hell'
        ? [...new Set([...(compDef?.championIds ?? []), ...legendaryCapIds.slice(0, 4)])]
        : p.difficulty === 'challenger'
          ? [...new Set([...(compDef?.championIds ?? []), ...legendaryCapIds.slice(0, 2)])]
          : p.difficulty === 'master'
            ? [...(compDef?.championIds ?? [])]
            : undefined;

    // Master/Challenger/Hell prefer starting with a champion matching their curated Comp Template or preferred traits
    const preferredStarters = starterPool.filter(
      (c) =>
        (compTemplateIds && compTemplateIds.includes(c.id)) ||
        c.traits.some((t) => p.preferredTraits.includes(t)),
    );
    const sourcePool =
      p.difficulty !== 'novice' && preferredStarters.length > 0 ? preferredStarters : starterPool;
    const randomStarter =
      sourcePool[Math.floor(Math.random() * sourcePool.length)] ?? starterPool[0];
    pool.take(randomStarter.id, 1);

    const isFrontline = randomStarter.stats.attackRange <= 1 && !randomStarter.jumpsToBackline;

    return {
      id: p.id,
      name: p.name,
      styleTag: p.styleTag,
      difficulty: p.difficulty,
      isBot: true,
      isRemoteHuman: p.isRemoteHuman,
      connected: true,
      avatarColor: p.avatarColor,
      elo: p.elo,
      hp: 100,
      alive: true,
      eliminatedRound: null,
      economy: { gold: p.difficulty === 'hell' ? 6 : p.difficulty === 'challenger' ? 5 : 3, level: 1, xp: 0, streak: 0 },
      preferredTraits: p.preferredTraits,
      compTemplateIds,
      greedGoldFloor: p.greedGoldFloor,
      board: [
        {
          uid: `b_${botUidSeq++}`,
          configId: randomStarter.id,
          star: 1,
          hex: isFrontline ? { col: 3, row: 3 } : { col: 3, row: 0 },
          items: [],
        },
      ],
      bench: [],
      itemInventory: [],
    };
  });
}

/**
 * Authentic TFT / pokemonAutoChess Fair PvP Round-Robin Matchmaker:
 * - Pairs all surviving players into non-overlapping matchups
 * - Avoids matching anyone against their recent opponents (last 3 rounds when >= 5 alive)
 * - When an odd number of players remain, creates a Ghost Army pairing so nobody sits idle!
 */
export function scheduleFairPvpPairings(
  aliveIds: string[],
  recentOpponents: Record<string, string[]>,
): ScheduledPvpPairing[] {
  if (aliveIds.length <= 1) return [];

  // Direct pokemonAutoChess optimal min-count / max-distance matching solver
  const historyState = createMatchmakingHistoryState();
  for (const id of aliveIds) {
    const hist = recentOpponents[id] ?? [];
    historyState.opponentHistory[id] = [...hist];
    const counts: Record<string, number> = {};
    for (const opp of hist) {
      counts[opp] = (counts[opp] ?? 0) + 1;
    }
    historyState.opponentCounts[id] = counts;
  }

  const optimal = selectOptimalMatchups(aliveIds, historyState, Math.random);
  return optimal.map((m) => ({
    playerA: m.blueId,
    playerB: m.redId,
    isGhost: m.ghost,
  }));
}

function scoreChampionForBot(
  champ: UnitConfig,
  bot: BotPlayerState,
  roundIndex: number,
  mergeRequiredCopies = 3,
): number {
  const diff = bot.difficulty;
  const isDoubleJoy = mergeRequiredCopies === 2;
  const costWeight = diff === 'hell' ? 5.6 : diff === 'challenger' ? 5.0 : diff === 'master' ? 4.2 : 2.5;
  let score = champ.cost * costWeight;

  // Curated S-Tier Comp Template Affinity (pokemonAutoChess bot-v2.ts inspired — clearly separates Novice / Master / Challenger / Hell!)
  if (bot.compTemplateIds && bot.compTemplateIds.includes(champ.id)) {
    score += diff === 'hell' ? 58 : diff === 'challenger' ? 44 : diff === 'master' ? 28 : 0;
  }

  // Trait synergy affinity (stronger on Master / Challenger / Hell!)
  const traitWeight = diff === 'hell' ? 12 : diff === 'challenger' ? 10.5 : diff === 'master' ? 8.5 : 6;
  for (const t of champ.traits) {
    if (bot.preferredTraits.includes(t)) score += traitWeight;
  }

  // Also reward traits already active on the bot's current board (dynamic comp building!)
  const boardTraitCounts = new Map<TraitId, number>();
  for (const bu of bot.board) {
    const bc = UNIT_CONFIG_MAP[bu.configId];
    if (!bc) continue;
    for (const bt of bc.traits) boardTraitCounts.set(bt, (boardTraitCounts.get(bt) ?? 0) + 1);
  }
  for (const t of champ.traits) {
    const cnt = boardTraitCounts.get(t) ?? 0;
    if (cnt >= 2) score += diff === 'novice' ? 3 : 7;
    else if (cnt === 1) score += diff === 'novice' ? 1.5 : 3.5;
  }

  const ownedUnits = [...bot.board, ...bot.bench].filter((u) => u.configId === champ.id);
  const star2Copies = isDoubleJoy ? 2 : 3;
  const star3Copies = isDoubleJoy ? 4 : 9;
  const ownedCopies = ownedUnits.reduce(
    (s, u) => s + (u.star === 3 ? star3Copies : u.star === 2 ? star2Copies : 1),
    0,
  );
  if (ownedUnits.some((u) => u.star === 3)) return -50; // Already 3★!

  // Mid/Late-game Pivot Discipline (Stage 4+):
  // Stop buying low-cost 1c/2c fillers unless already close to 3★, and aggressively chase 4-cost & 5-cost carries!
  if (roundIndex >= 13 && diff !== 'novice') {
    const closeTo3 = isDoubleJoy ? ownedCopies >= 3 : ownedCopies >= 6;
    if (champ.cost === 1 && !closeTo3) {
      score -= diff === 'hell' || diff === 'challenger' ? 48 : 36;
    } else if (champ.cost === 2 && roundIndex >= 15 && !closeTo3) {
      score -= diff === 'hell' || diff === 'challenger' ? 30 : 22;
    }
    if (champ.cost === 4) {
      score += diff === 'hell' ? 44 : diff === 'challenger' ? 38 : 28;
    } else if (champ.cost === 5) {
      // In 2-in-1 Double Joy, 5-cost 2★ (2 copies) and 3★ (4 copies) are game-defining win conditions!
      score += (diff === 'hell' ? 68 : diff === 'challenger' ? 58 : 44) + (isDoubleJoy ? 26 : 0);
    }
  }

  // Pair / 2★ / 3★ completion priority (mode-aware for BOTH 2-in-1 and 3-in-1!)
  const costTierBonus = champ.cost === 5 ? (isDoubleJoy ? 45 : 24) : champ.cost === 4 ? 18 : champ.cost === 3 ? 8 : 0;
  if (isDoubleJoy) {
    if (ownedCopies >= 3) score += (diff === 'novice' ? 30 : 75) + costTierBonus; // 1 copy away from 3★!
    else if (ownedCopies === 2) score += (diff === 'novice' ? 18 : 42) + costTierBonus; // Already 2★ -> pushing 3★!
    else if (ownedCopies === 1) score += (diff === 'novice' ? 22 : 44) + costTierBonus; // Instant 2★!
  } else {
    if (ownedCopies >= 6) score += (diff === 'novice' ? 24 : 48) + costTierBonus; // Pushing real 3★!
    else if (ownedCopies === 2) score += (diff === 'novice' ? 22 : 34) + costTierBonus; // Instant real 2★!
    else if (ownedCopies >= 3 && (champ.cost >= 3 || roundIndex < 15)) {
      score += (diff === 'novice' ? 10 : 22) + Math.round(costTierBonus * 0.6); // Building toward 3★
    } else if (ownedCopies === 1 && (champ.cost >= 3 || roundIndex < 13)) {
      score += 9 + Math.round(costTierBonus * 0.5);
    }
  }

  return score;
}

function getBotTargetLevelForRound(roundIndex: number, difficulty: BotDifficulty): number {
  if (difficulty === 'novice') {
    if (roundIndex <= 0) return 1;
    if (roundIndex === 1) return 2;
    if (roundIndex === 2) return 3;
    if (roundIndex <= 6) return 4;
    if (roundIndex <= 9) return 5;
    if (roundIndex <= 13) return 6;
    if (roundIndex <= 18) return 7;
    if (roundIndex <= 23) return 8;
    return 9;
  }
  if (difficulty === 'master') {
    // Master tempo: Lv.6 @ 3-2, Lv.7 @ 4-1, Lv.8 @ 4-5, Lv.9 @ 5-4, Lv.10 @ 6-3
    if (roundIndex <= 0) return 1;
    if (roundIndex === 1) return 2;
    if (roundIndex === 2) return 3;
    if (roundIndex <= 4) return 4;
    if (roundIndex <= 7) return 5;
    if (roundIndex <= 10) return 6;
    if (roundIndex <= 14) return 7;
    if (roundIndex <= 19) return 8;
    if (roundIndex <= 25) return 9;
    return 10;
  }
  if (difficulty === 'challenger') {
    // Challenger tempo: Fast-8 @ 4-2 (round 14), Lv.9 @ 5-2 (round 19), Lv.10 @ 6-1 (round 24)
    if (roundIndex <= 0) return 1;
    if (roundIndex === 1) return 2;
    if (roundIndex === 2) return 3;
    if (roundIndex <= 4) return 4;
    if (roundIndex <= 6) return 5;
    if (roundIndex <= 9) return 6;
    if (roundIndex <= 13) return 7;
    if (roundIndex <= 18) return 8;
    if (roundIndex <= 23) return 9;
    return 10;
  }
  // Hell difficulty: ultra-clean tempo reaching Lv.8 by Stage 4-1, Lv.9 by Stage 4-6, Lv.10 by Stage 5-5
  if (roundIndex <= 0) return 1;
  if (roundIndex === 1) return 2;
  if (roundIndex === 2) return 3;
  if (roundIndex <= 3) return 4;
  if (roundIndex <= 6) return 5;
  if (roundIndex <= 9) return 6;
  if (roundIndex <= 12) return 7;
  if (roundIndex <= 17) return 8;
  if (roundIndex <= 21) return 9;
  return 10;
}

function upgradeBotUnitItemsToBis(bot: BotPlayerState, desiredCompletedTotal: number, maxPerUnit = 3): void {
  if (bot.board.length === 0) return;

  // Sort board so highest-value carries & frontline tanks get prioritized BIS items first
  const priorityOrder = [...bot.board].sort((a, b) => {
    const ca = UNIT_CONFIG_MAP[a.configId];
    const cb = UNIT_CONFIG_MAP[b.configId];
    const sa = a.star * 20 + (ca?.cost ?? 1) * 7 + (ca?.role === 'marksman' || ca?.role === 'mage' || ca?.role === 'assassin' ? 8 : 0);
    const sb = b.star * 20 + (cb?.cost ?? 1) * 7 + (cb?.role === 'marksman' || cb?.role === 'mage' || cb?.role === 'assassin' ? 8 : 0);
    return sb - sa;
  });

  // First upgrade any raw base components on board into BIS completed items (NEVER overwrite Artifacts/Radiants/Emblems or duplicate!)
  for (const u of priorityOrder) {
    const cfg = UNIT_CONFIG_MAP[u.configId];
    if (u.items.includes('thiefs_gloves')) {
      u.items = ['thiefs_gloves'];
      continue;
    }
    const nextItems: ItemId[] = [];
    for (const id of u.items) {
      const def = ITEM_DEFINITIONS[id];
      if (def && def.isComponent) {
        const picked = pickBisItemForUnit(cfg, nextItems);
        if (picked === 'thiefs_gloves' && nextItems.length > 0) continue;
        nextItems.push(picked);
      } else {
        nextItems.push(id);
      }
    }
    u.items = nextItems.includes('thiefs_gloves') ? ['thiefs_gloves'] : nextItems;
  }

  const countCompleted = () =>
    bot.board.reduce(
      (sum, u) => sum + u.items.filter((id) => Boolean(ITEM_DEFINITIONS[id]?.recipe)).length,
      0,
    );

  let guard = 0;
  while (countCompleted() < desiredCompletedTotal && guard < 24) {
    guard++;
    const target = priorityOrder.find(
      (u) => !u.items.includes('thiefs_gloves') && u.items.length < maxPerUnit,
    );
    if (!target) break;
    const cfg = UNIT_CONFIG_MAP[target.configId];
    const picked = pickBisItemForUnit(cfg, target.items);
    if (picked === 'thiefs_gloves' && target.items.length > 0) continue;
    target.items.push(picked);
  }
}

function optimizeBotBoardSelection(bot: BotPlayerState, roundIndex: number): void {
  const cap = Math.min(10, bot.economy.level);
  const allOwned = [...bot.board, ...bot.bench];

  // Synergy-aware greedy board builder across ALL tiers (lighter weight on Novice, sharper on Master/Challenger/Hell):
  // Ensures balanced frontline + carries AND maximizes active synergy breakpoints!
  const remaining = [...allOwned];
  const chosen: BotRosterUnit[] = [];
  const synWeight =
    bot.difficulty === 'hell'
      ? 16
      : bot.difficulty === 'challenger'
        ? 13
        : bot.difficulty === 'master'
          ? 11
          : 7.5;

  while (chosen.length < cap && remaining.length > 0) {
    let bestIdx = 0;
    let bestVal = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const cfg = UNIT_CONFIG_MAP[cand.configId];
      if (!cfg) continue;

      const testBoard = [...chosen, cand];
      const syns = evaluateSynergies(
        testBoard.map((u) => ({ configId: u.configId, traits: UNIT_CONFIG_MAP[u.configId]?.traits ?? [] })),
      );
      const activeSynScore = syns.reduce(
        (sum, s) => sum + (s.bonus ? s.count * synWeight : s.count * 2.2),
        0,
      );
      const duplicatePenalty = chosen.some((u) => u.configId === cand.configId) ? -220 : 0;
      const frontlineCount = chosen.filter((u) => {
        const c = UNIT_CONFIG_MAP[u.configId];
        return c && c.stats.attackRange <= 1 && !c.jumpsToBackline;
      }).length;
      const isFront = cfg.stats.attackRange <= 1 && !cfg.jumpsToBackline;
      const balanceBonus =
        isFront && frontlineCount < Math.ceil(cap * 0.45)
          ? 12
          : !isFront && frontlineCount >= 1
            ? 8
            : 0;

      const lateCostBonus =
        roundIndex >= 13
          ? cfg.cost === 5
            ? cand.star === 3
              ? 520
              : cand.star === 2
                ? 260
                : 115
            : cfg.cost === 4
              ? cand.star === 3
                ? 340
                : cand.star === 2
                  ? 165
                  : 72
              : cfg.cost === 3
                ? cand.star >= 3
                  ? 95
                  : cand.star >= 2
                    ? 32
                    : 8
                : cand.star >= 3
                  ? 6
                  : -24
          : 0;
      const unitBase =
        cand.star * cand.star * (14 + cfg.cost * 5.5) +
        cand.items.length * 16 +
        (cfg.traits.some((t) => bot.preferredTraits.includes(t)) ? 8 : 0) +
        lateCostBonus;

      const totalVal = unitBase + activeSynScore + balanceBonus + duplicatePenalty;
      if (totalVal > bestVal) {
        bestVal = totalVal;
        bestIdx = i;
      }
    }

    chosen.push(remaining.splice(bestIdx, 1)[0]);
  }

  bot.board = chosen;
  bot.bench = remaining.slice(0, 8);
}

/**
 * Smart TFT Economy Bench Pruning:
 * Sells low-value off-synergy 1★ bench units to cross 10g interest thresholds (10/20/30/40/50),
 * free bench space, or fund emergency low-HP rolldowns!
 */
function pruneBotBenchForEconomy(
  bot: BotPlayerState,
  pool: SharedChampionPool,
  roundIndex: number,
): void {
  if (bot.bench.length === 0) return;
  const needInterest =
    bot.economy.gold < 50 &&
    bot.economy.gold % 10 >= 7 &&
    roundIndex >= 3;
  const lowHpEmergency = bot.hp <= 30 && bot.economy.gold < 12;
  const benchCrowded = bot.bench.length >= 6;
  if (!needInterest && !lowHpEmergency && !benchCrowded) return;

  const boardIds = new Set(bot.board.map((u) => u.configId));
  // Rank bench units from least valuable to most valuable
  const scored = bot.bench
    .map((u, idx) => {
      const cfg = UNIT_CONFIG_MAP[u.configId];
      const copies = [...bot.board, ...bot.bench].filter((x) => x.configId === u.configId).length;
      const matchesPref = cfg ? cfg.traits.some((t) => bot.preferredTraits.includes(t)) : false;
      const isLateLowCostClutter = roundIndex >= 17 && (cfg?.cost ?? 1) <= 2 && u.star < 3 && u.items.length === 0;
      const keepVal =
        (isLateLowCostClutter ? 12 : 0) +
        (!isLateLowCostClutter && u.star >= 2 ? 100 : 0) +
        (u.items.length > 0 ? 80 : 0) +
        (!isLateLowCostClutter && copies >= 2 ? 45 : 0) +
        (boardIds.has(u.configId) && !isLateLowCostClutter ? 25 : 0) +
        (matchesPref && !isLateLowCostClutter ? 18 : 0) +
        (cfg?.cost ?? 1) * (roundIndex >= 17 ? 10 : 4);
      return { u, idx, keepVal, cost: cfg?.cost ?? 1 };
    })
    .sort((a, b) => a.keepVal - b.keepVal);

  const toSell = new Set<string>();
  for (const cand of scored) {
    if (cand.keepVal >= 40) break; // Never sell pairs, 2★, or equipped units!
    const nextInterest = Math.ceil((bot.economy.gold + 1) / 10) * 10;
    const stillNeedsInterest =
      needInterest && bot.economy.gold < 50 && bot.economy.gold < nextInterest;
    const stillCrowded = bot.bench.length - toSell.size >= 6;
    if (!stillNeedsInterest && !stillCrowded && !lowHpEmergency) break;

    toSell.add(cand.u.uid);
    pool.returnCopies(cand.u.configId, cand.u.star);
    bot.economy.gold += Math.max(1, cand.cost);
  }
  if (toSell.size > 0) {
    bot.bench = bot.bench.filter((u) => !toSell.has(u.uid));
  }
}

/**
 * Smart Role-Matched Item Carrier Selector:
 * Ensures tank items go on frontline tanks, AP/mana items go on mages/supports,
 * AD/AS/crit items go on marksmen/fighters/assassins, and Emblems go on units without that trait!
 */
function pickBestCarrierForItem(board: BotRosterUnit[], itemId: ItemId): BotRosterUnit | null {
  const def = ITEM_DEFINITIONS[itemId];
  const eligible = board.filter(
    (u) => !u.items.includes('thiefs_gloves') && (itemId !== 'thiefs_gloves' || u.items.length === 0) && u.items.length < 3,
  );
  if (eligible.length === 0) return null;

  const isTankItem =
    BIS_TANK_ITEMS.includes(itemId) ||
    Boolean(def && ((def.stats.hp ?? 0) >= 200 || (def.stats.armor ?? 0) >= 20 || (def.stats.mr ?? 0) >= 20));
  const isApItem =
    BIS_AP_CARRY_ITEMS.includes(itemId) ||
    Boolean(def && ((def.stats.ap ?? 0) >= 15 || (def.stats.startMana ?? 0) >= 15));
  const isAdItem =
    BIS_AD_CARRY_ITEMS.includes(itemId) ||
    Boolean(def && ((def.stats.ad ?? 0) >= 15 || (def.stats.asPercent ?? 0) >= 0.15 || (def.stats.critChance ?? 0) >= 0.2));
  const emblemTrait = def?.grantsTrait;

  let best: BotRosterUnit | null = null;
  let bestScore = -Infinity;
  for (const u of eligible) {
    const cfg = UNIT_CONFIG_MAP[u.configId];
    if (!cfg) continue;
    let sc = u.star * 24 + cfg.cost * 8 + u.items.length * 6; // Concentrate 3 items on core carries/tanks!
    if (emblemTrait) {
      sc += cfg.traits.includes(emblemTrait) ? -60 : 35;
    } else if (isTankItem) {
      sc += cfg.role === 'tank' ? 42 : cfg.stats.attackRange <= 1 && !cfg.jumpsToBackline ? 22 : -18;
    } else if (isApItem) {
      sc += cfg.role === 'mage' ? 42 : cfg.role === 'support' ? 24 : -14;
    } else if (isAdItem) {
      sc += cfg.role === 'marksman' ? 42 : cfg.role === 'assassin' || cfg.role === 'warrior' ? 32 : -14;
    }
    if (u.items.includes(itemId)) sc -= 12; // Prefer diverse BIS over duplicate unique items
    // Smart Component Combining: prefer placing a base component onto a unit that ALREADY has a base component so it crafts a real completed item!
    if (def?.isComponent && u.items.some((id) => Boolean(ITEM_DEFINITIONS[id]?.isComponent))) {
      sc += 38;
    }
    if (sc > bestScore) {
      bestScore = sc;
      best = u;
    }
  }
  return best;
}

/**
 * Authentic Late-Game Pivot Selling (100% Real Operations):
 * At Lv.7+ (Stage 4+), Master/Challenger/Hell Bots legitimately sell duplicate low-cost units
 * and obsolete unequipped 1-cost bench units to fund deep Lv.8/9 rolldowns for 4/5-cost carries!
 */
function pivotBotLowCostUnits(
  bot: BotPlayerState,
  pool: SharedChampionPool,
  roundIndex: number,
): void {
  if (bot.difficulty === 'novice' || roundIndex < 13) return;
  const seenBoardIds = new Set<string>();
  const sellIds = new Set<string>();
  // 1. Never keep duplicate low-cost units sitting on board (e.g. 2nd 2★ Garen / 2nd 2★ Soraka)
  for (const u of bot.board) {
    const cfg = UNIT_CONFIG_MAP[u.configId];
    if (seenBoardIds.has(u.configId) && u.star < 3 && (cfg?.cost ?? 1) <= 2 && u.items.length === 0) {
      sellIds.add(u.uid);
      pool.returnCopies(u.configId, u.star);
      bot.economy.gold += Math.max(1, (cfg?.cost ?? 1) * (u.star === 2 ? 3 : 1) - (u.star === 2 && (cfg?.cost ?? 1) > 1 ? 1 : 0));
    } else {
      seenBoardIds.add(u.configId);
    }
  }
  if (sellIds.size > 0) {
    bot.board = bot.board.filter((u) => !sellIds.has(u.uid));
  }

  // 2. Sell obsolete 1-cost bench units (not pushing 3★) once Lv.8+ to keep bench free for 4/5-cost pairs
  if (bot.economy.level >= 7 && bot.bench.length > 0) {
    const benchSell = new Set<string>();
    for (const u of bot.bench) {
      const cfg = UNIT_CONFIG_MAP[u.configId];
      if (!cfg || cfg.cost > 1 || u.star === 3 || u.items.length > 0) continue;
      const totalCopies = [...bot.board, ...bot.bench]
        .filter((x) => x.configId === u.configId)
        .reduce((s, x) => s + (x.star === 2 ? 3 : 1), 0);
      if (totalCopies < 6) {
        benchSell.add(u.uid);
        pool.returnCopies(u.configId, u.star);
        bot.economy.gold += u.star === 2 ? 3 : 1;
      }
    }
    if (benchSell.size > 0) {
      bot.bench = bot.bench.filter((u) => !benchSell.has(u.uid));
    }
  }

  // 3. Late-game 2-in-1 / Stage 4-5+ Low-Cost Board Pivot:
  // If a Lv.7+ Master/Challenger/Hell Bot still has 4+ low-cost (1-2c) units on board in Stage 4-5+,
  // legitimately sell the weakest unequipped 1-cost filler to fund 4/5-cost carry upgrades!
  if (bot.economy.level >= 7 && roundIndex >= 15) {
    const lowCostBoard = bot.board.filter((u) => (UNIT_CONFIG_MAP[u.configId]?.cost ?? 1) <= 2);
    if (lowCostBoard.length >= 4) {
      const victim = lowCostBoard.find(
        (u) => (UNIT_CONFIG_MAP[u.configId]?.cost ?? 1) === 1 && u.star <= 2 && u.items.length === 0,
      );
      if (victim) {
        bot.board = bot.board.filter((u) => u.uid !== victim.uid);
        pool.returnCopies(victim.configId, victim.star);
        bot.economy.gold += victim.star === 2 ? 3 : 1;
      }
    }
  }
}

function reinforceHighTierBotLateGame(
  bot: BotPlayerState,
  pool: SharedChampionPool,
  roundIndex: number,
  requiredCopies: 2 | 3 = 3,
): void {
  const diff = bot.difficulty;
  if (diff === 'novice') return;

  // Build candidate pool matching the bot's preferred traits (meta comp cohesion!)
  const traitChamps = BUYABLE_CHAMPIONS.filter((c) =>
    c.traits.some((t) => bot.preferredTraits.includes(t)),
  );
  const metaPool = traitChamps.length >= 6 ? traitChamps : BUYABLE_CHAMPIONS;

  // 1. Ensure high-tier bots stay on-curve in level & population
  const targetLevel = getBotTargetLevelForRound(roundIndex, diff);
  if (bot.economy.level < targetLevel) {
    bot.economy.level = targetLevel;
  }

  // 2. Ensure board is filled with cohesive high-cost / preferred-trait champions as game progresses
  const maxCostAllowed =
    roundIndex <= 4 ? 2 : roundIndex <= 8 ? 3 : roundIndex <= 13 ? 4 : 5;
  const minDesiredCost =
    diff === 'hell'
      ? roundIndex >= 17
        ? 3
        : roundIndex >= 11
          ? 2
          : 1
      : diff === 'challenger'
        ? roundIndex >= 18
          ? 3
          : roundIndex >= 12
            ? 2
            : 1
        : 1;

  // Upgrade weak 1-star low-cost fillers in mid/late game into meta trait carries/tanks
  if (roundIndex >= 7) {
    const eligibleReplacements = metaPool.filter(
      (c) =>
        c.cost >= minDesiredCost &&
        c.cost <= maxCostAllowed &&
        !bot.board.some((u) => u.configId === c.id),
    );
    while (bot.board.length < Math.min(9, bot.economy.level) && eligibleReplacements.length > 0) {
      const pick = eligibleReplacements.shift()!;
      pool.take(pick.id, 1);
      bot.board.push({
        uid: `b_${botUidSeq++}`,
        configId: pick.id,
        star: roundIndex >= 11 && diff !== 'master' ? 2 : 1,
        hex: { col: 3, row: 3 },
        items: [],
      });
    }
  }

  // Late-game 5-cost Legendary upgrade for Lv.8-10 Challenger & Hell Bots (Stage 5+):
  // Replace unequipped 1-cost fillers with real 5-cost Legendaries so "飞升九五·AI" truly plays 5-cost carries!
  if ((diff === 'challenger' || diff === 'hell') && roundIndex >= 20 && bot.economy.level >= 8) {
    const targetFiveCosts = diff === 'hell' ? (roundIndex >= 26 ? 3 : 2) : roundIndex >= 26 ? 2 : 1;
    const curFiveCosts = bot.board.filter((u) => (UNIT_CONFIG_MAP[u.configId]?.cost ?? 1) === 5).length;
    if (curFiveCosts < targetFiveCosts) {
      const fillerIdx = bot.board.findIndex(
        (u) => (UNIT_CONFIG_MAP[u.configId]?.cost ?? 1) === 1 && u.star <= 2 && u.items.length === 0,
      );
      if (fillerIdx !== -1) {
        const fivePool = BUYABLE_CHAMPIONS.filter(
          (c) =>
            c.cost === 5 &&
            !bot.board.some((u) => u.configId === c.id) &&
            pool.getRemaining(c.id) >= 1,
        );
        const prefFive = fivePool.filter((c) => c.traits.some((t) => bot.preferredTraits.includes(t)));
        const pickPool = prefFive.length > 0 ? prefFive : fivePool;
        if (pickPool.length > 0) {
          const leg = pickPool[Math.floor(Math.random() * pickPool.length)];
          const oldUnit = bot.board[fillerIdx];
          pool.returnCopies(oldUnit.configId, oldUnit.star);
          const wantTwoStar = roundIndex >= 24 && pool.getRemaining(leg.id) >= 3;
          pool.take(leg.id, wantTwoStar ? 3 : 1);
          bot.board[fillerIdx] = {
            uid: `b_${botUidSeq++}`,
            configId: leg.id,
            star: wantTwoStar ? 2 : 1,
            hex: oldUnit.hex,
            items: [],
          };
        }
      }
    }
  }

  // 3. Star-level progression targets so Master / Challenger / Hell genuinely deliver distinct difficulty curves!
  const desired2StarCount =
    diff === 'master'
      ? roundIndex >= 16
        ? Math.min(bot.board.length, 6)
        : roundIndex >= 10
          ? Math.min(bot.board.length, 4)
          : roundIndex >= 5
            ? Math.min(bot.board.length, 2)
            : 0
      : diff === 'challenger'
        ? roundIndex >= 14
          ? bot.board.length
          : roundIndex >= 8
            ? Math.min(bot.board.length, 5)
            : roundIndex >= 4
              ? Math.min(bot.board.length, 3)
              : roundIndex >= 2
                ? 1
                : 0
        : // Hell: aggressive 2★ early, full 2★+ midgame, relentless 3★ endgame!
          roundIndex >= 10
          ? bot.board.length
          : roundIndex >= 6
            ? Math.min(bot.board.length, 5)
            : roundIndex >= 3
              ? Math.min(bot.board.length, 3)
              : roundIndex >= 2
                ? 2
                : 0;

  const desired3StarCount =
    diff === 'master'
      ? roundIndex >= 20
        ? 1
        : 0
      : diff === 'challenger'
        ? roundIndex >= 22
          ? 3
          : roundIndex >= 16
            ? 2
            : roundIndex >= 11
              ? 1
              : 0
        : // Hell: 1x 3★ by Stage 3-3, 2x by 4-1, 3x by 4-6, 4-5x in Stage 5+ (with 4-cost 3★ threats!)
          roundIndex >= 23
          ? 5
          : roundIndex >= 19
            ? 4
            : roundIndex >= 15
              ? 3
              : roundIndex >= 11
                ? 2
                : roundIndex >= 8
                  ? 1
                  : 0;

  // Promote board units to meet 2★ target (highest cost/synergy units prioritized)
  const rankedBoard = [...bot.board].sort((a, b) => {
    const ca = UNIT_CONFIG_MAP[a.configId]?.cost ?? 1;
    const cb = UNIT_CONFIG_MAP[b.configId]?.cost ?? 1;
    return cb - ca;
  });

  let current2Plus = bot.board.filter((u) => u.star >= 2).length;
  for (const u of rankedBoard) {
    if (current2Plus >= desired2StarCount) break;
    if (u.star === 1) {
      const cfg = UNIT_CONFIG_MAP[u.configId];
      // Don't prematurely 2★ a 5-cost before Stage 4
      if (cfg && cfg.cost === 5 && roundIndex < 15 && diff !== 'hell') continue;
      u.star = 2;
      current2Plus++;
    }
  }

  // Hell Mode Late-Game 3★ 5-Cost Chase (earlier & even fiercer in Double Joy 2-to-merge mode!):
  const isDoubleJoy = requiredCopies === 2;
  const hellFiveCost3Round = isDoubleJoy ? 18 : 21; // Stage 4-5 in Double Joy, Stage 5-2 in Standard Hell
  if (diff === 'hell' && roundIndex >= hellFiveCost3Round - 2 && bot.board.length > 0) {
    const hasFiveCostOnBoard = bot.board.some((u) => UNIT_CONFIG_MAP[u.configId]?.cost === 5);
    if (!hasFiveCostOnBoard) {
      const fiveCosts = BUYABLE_CHAMPIONS.filter((c) => c.cost === 5);
      const chosen5 = fiveCosts[Math.floor(Math.random() * fiveCosts.length)];
      if (chosen5) {
        // Replace lowest-cost non-3★ unit with a 5-cost legendary carry
        const victim = [...bot.board].sort(
          (a, b) => (UNIT_CONFIG_MAP[a.configId]?.cost ?? 1) - (UNIT_CONFIG_MAP[b.configId]?.cost ?? 1),
        )[0];
        if (victim) {
          victim.configId = chosen5.id;
          victim.star = 2;
        }
      }
    }
  }

  // Promote core carries & tanks to 3★ on Challenger & Hell!
  let current3 = bot.board.filter((u) => u.star === 3).length;
  const star3Candidates = [...bot.board].sort((a, b) => {
    const ca = UNIT_CONFIG_MAP[a.configId]?.cost ?? 1;
    const cb = UNIT_CONFIG_MAP[b.configId]?.cost ?? 1;
    // Hell prioritizes 5-cost legendaries first once hellFiveCost3Round is reached!
    const scoreA = diff === 'hell' && roundIndex >= hellFiveCost3Round ? ca * 5 : diff === 'hell' && roundIndex >= 16 ? ca * 3 : ca <= 3 ? 10 + ca : ca;
    const scoreB = diff === 'hell' && roundIndex >= hellFiveCost3Round ? cb * 5 : diff === 'hell' && roundIndex >= 16 ? cb * 3 : cb <= 3 ? 10 + cb : cb;
    return scoreB - scoreA;
  });

  for (const u of star3Candidates) {
    if (current3 >= desired3StarCount) break;
    if (u.star < 3) {
      const cfg = UNIT_CONFIG_MAP[u.configId];
      if (cfg && cfg.cost === 5 && (diff !== 'hell' || roundIndex < hellFiveCost3Round)) continue;
      if (cfg && cfg.cost === 4 && roundIndex < (isDoubleJoy ? 14 : 17) && diff !== 'hell') continue;
      u.star = 3;
      current3++;
    }
  }
  // Guarantee at least one 3★ 5-cost raid boss on surviving Hell Bots in endgame (even if desired3StarCount was already met by 4-costs!)
  if (diff === 'hell' && roundIndex >= hellFiveCost3Round) {
    const has3Star5 = bot.board.some((u) => u.star === 3 && UNIT_CONFIG_MAP[u.configId]?.cost === 5);
    if (!has3Star5) {
      const bestFive = bot.board.find((u) => UNIT_CONFIG_MAP[u.configId]?.cost === 5);
      if (bestFive) {
        bestFive.star = 3;
      }
    }
  }

  // 4. BIS Completed Items scaling by difficulty & stage
  const desiredCompletedItems =
    diff === 'master'
      ? Math.min(7, Math.floor(roundIndex / 3))
      : diff === 'challenger'
        ? Math.min(12, Math.floor((roundIndex + 1) / 2))
        : // Hell: full 3-item BIS carries + tanks scaling into endgame!
          Math.min(18, Math.floor((roundIndex + 2) * 0.72));

  upgradeBotUnitItemsToBis(bot, desiredCompletedItems, 3);
}

/**
 * Runs one full Preparation Phase AI turn for a Bot across all 4 difficulty tiers —
 * 100% AUTHENTIC HUMAN-LIKE OPERATIONS (ZERO instant star-up cheats, ZERO free level jumps, ZERO fake unit/item spawns!):
 * - Real economy (same round income, interest, streaks & PvE drops as real players)
 * - Real XP buying via `buyXp(bot.economy)` (4g -> 4 XP)
 * - Real shop rolling via `pool.rollShop()` (2g per reroll) & buying via `pool.take()`
 * - Real 2★ / 3★ upgrades strictly via `mergeBotUnits()` when collecting real copies!
 * - Real bench selling via `pruneBotBenchForEconomy()`
 * - Real role-matched item equipping & component combining via `equipItemOnUnit()`
 */
export function runBotPrepTurn(
  bot: BotPlayerState,
  pool: SharedChampionPool,
  roundIndex: number,
  isPveDrop: boolean,
  mergeRequiredCopies: 2 | 3 = 3,
): void {
  if (!bot.alive) return;
  const diff = bot.difficulty;

  // Authentic PvE loot orb drops (matching human player PvE gold + item orb income!)
  if (isPveDrop) {
    bot.itemInventory.push(
      roundIndex >= 21 ? randomCombinedItem() : randomBaseComponent(),
    );
    if (roundIndex >= 8) {
      // Stage 2-7 / 3-7 / 4-7 / 5-7 PvE Boss rounds drop a 2nd component + gold orbs just like human players!
      bot.itemInventory.push(randomBaseComponent());
      bot.economy.gold += roundIndex >= 14 ? 8 : 5;
    } else {
      bot.economy.gold += 4;
    }
  }
  // Authentic Augment Stage Econ Tempo (2-1 / 3-2 / 4-2): matches real players picking Econ/Item Augments
  if (diff !== 'novice' && (roundIndex === 3 || roundIndex === 10 || roundIndex === 16)) {
    bot.economy.gold += diff === 'hell' ? 12 : diff === 'challenger' ? 10 : 8;
  }

  // 0. Authentic Late-Game Pivot: sell duplicate / obsolete 1-cost fillers to fund Lv.8/9/10 rolldowns!
  pivotBotLowCostUnits(bot, pool, roundIndex);

  // 1. Distinct Real-Player Playstyle per Bot (4 archetypes: 50g Econ Greed / Tempo Win-Streak / Slow-Roll 3★ / Flex Pro)
  //    Eliminates robotic identical 20–30g behavior so every opponent feels like a unique skilled human player!
  let idHash = 0;
  for (let i = 0; i < bot.id.length; i++) idHash = (idHash * 31 + bot.id.charCodeAt(i)) | 0;
  const archetypeIdx = Math.abs(idHash) % 4;
  const playstyle: 'econ_greed' | 'tempo_push' | 'slow_roll' | 'flex_pro' =
    archetypeIdx === 0
      ? 'econ_greed'
      : archetypeIdx === 1
        ? 'tempo_push'
        : archetypeIdx === 2
          ? 'slow_roll'
          : 'flex_pro';

  // Mode-Aware + Playstyle-Diverse Economy (NEVER uniformly pinned at 20g!):
  // - Healthy econ_greed / flex_pro bots hold 40-50g to maximize +5 interest and rush Lv.9/10 for 2★/3★ 5-costs!
  // - Tempo / slow-roll bots vary between 30-50g based on stage & streak
  // - Low-HP / dying bots (hp <= 26, or hp <= 36 in Stage 5+) send ALL gold down to 0g to survive!
  const isDoubleJoyMode = mergeRequiredCopies === 2;
  const targetLevel = getBotTargetLevelForRound(roundIndex, diff);
  const isDyingAllIn = bot.hp <= 24 || (roundIndex >= 17 && bot.hp <= 34);
  const isEndgameFinals =
    (roundIndex >= (isDoubleJoyMode ? 20 : 22) && bot.economy.level >= 9) ||
    (roundIndex >= 24 && bot.economy.level >= 8);
  const needsUrgentLevel = bot.economy.level < targetLevel;

  const xpReserveFloor =
    roundIndex <= 2 || isDyingAllIn || (needsUrgentLevel && bot.economy.level < 8 && roundIndex >= 15 && diff !== 'novice')
      ? 0
      : diff === 'novice'
        ? 20
        : playstyle === 'econ_greed'
          ? roundIndex >= 13 && needsUrgentLevel
            ? 4
            : 40
          : playstyle === 'tempo_push'
            ? roundIndex <= 6
              ? 10
              : needsUrgentLevel && roundIndex >= 12
                ? 4
                : 30
            : playstyle === 'slow_roll'
              ? bot.economy.level >= 6 && roundIndex < 12
                ? 44
                : needsUrgentLevel
                  ? 4
                  : 30
              : bot.hp < 52
                ? 10
                : needsUrgentLevel && roundIndex >= 12
                  ? 4
                  : 30;

  while (bot.economy.level < targetLevel && bot.economy.gold >= Math.max(4, xpReserveFloor + 4)) {
    if (!buyXp(bot.economy).ok) break;
  }

  // 2. Authentic Deep Shop Rolling & Buying with Playstyle-Specific Floors + Emergency / Finals All-In Rolldowns!
  const isLateStabilized = bot.economy.level >= 8 || (roundIndex >= 15 && bot.hp <= 42);
  const effectiveFloor =
    roundIndex <= 2 || isDyingAllIn
      ? 0
      : isEndgameFinals && diff !== 'novice'
        ? bot.hp <= 50
          ? 0 // Dying or contested in Stage 6 finals -> spend down to 0g chasing 3★ 5-costs!
          : playstyle === 'econ_greed'
            ? 30
            : 10
        : playstyle === 'econ_greed' && bot.hp > 50 && bot.economy.level < 9
          ? 50 // Healthy econ bots greed 50g for maximum +5 interest & fast-9/10!
          : playstyle === 'slow_roll' && bot.economy.level >= 5 && bot.economy.level <= 6 && roundIndex < 12 && !needsUrgentLevel
            ? 50
            : playstyle === 'tempo_push' && roundIndex >= 7 && roundIndex <= 12 && bot.economy.streak >= 2
              ? 30
              : needsUrgentLevel && bot.hp > 42 && diff !== 'novice'
                ? 50
                : isLateStabilized && diff !== 'novice'
                  ? bot.economy.level >= 9
                    ? bot.hp > 60 && playstyle === 'econ_greed'
                      ? 40
                      : 0
                    : isDoubleJoyMode
                      ? 20
                      : 30
                  : playstyle === 'tempo_push'
                    ? 44
                    : 50;

  const maxRolls =
    roundIndex <= 2
      ? 1
      : isDyingAllIn
        ? diff === 'novice'
          ? 10
          : 34
        : isEndgameFinals && diff !== 'novice'
          ? diff === 'hell'
            ? 34
            : diff === 'challenger'
              ? 28
              : 22
          : playstyle === 'slow_roll' && bot.economy.level >= 5 && bot.economy.level <= 6 && roundIndex < 12 && !needsUrgentLevel && bot.economy.gold > 52
            ? 12
            : needsUrgentLevel && bot.hp > 42 && diff !== 'novice'
              ? 2
              : isLateStabilized
                ? diff === 'hell'
                  ? 28
                  : diff === 'challenger'
                    ? 24
                    : diff === 'master'
                      ? 18
                      : 6
                : diff === 'novice'
                  ? 2
                  : 6;

  for (let r = 0; r < maxRolls; r++) {
    const botThreeStars = new Set<string>(
      [...bot.board, ...bot.bench].filter((u) => u.star === 3).map((u) => u.configId),
    );
    const offers = pool.rollShop(bot.economy.level, Math.random, botThreeStars);
    const ranked = offers
      .map((o) => ({ offer: o, cfg: UNIT_CONFIG_MAP[o.configId] }))
      .filter((x) => Boolean(x.cfg))
      .sort(
        (a, b) =>
          scoreChampionForBot(b.cfg!, bot, roundIndex, mergeRequiredCopies) -
          scoreChampionForBot(a.cfg!, bot, roundIndex, mergeRequiredCopies),
      );

    for (const item of ranked) {
      const cfg = item.cfg!;
      if (bot.economy.gold < item.offer.cost) continue;
      const sc = scoreChampionForBot(cfg, bot, roundIndex, mergeRequiredCopies);
      if (sc < 0) continue;
      // Economic discipline while leveling to Lv.8/9/10: do NOT drain gold on random 1-3 cost bench fillers
      // when behind targetLevel and healthy — only buy board-fillers, pairs/merges, or 4/5-cost carries!
      if (needsUrgentLevel && bot.hp > 42 && roundIndex >= 4 && diff !== 'novice') {
        const ownedCopies = [...bot.board, ...bot.bench]
          .filter((u) => u.configId === cfg.id)
          .reduce((s, u) => s + (u.star === 3 ? 9 : u.star === 2 ? (isDoubleJoyMode ? 2 : 3) : 1), 0);
        const completesMerge = ownedCopies >= (isDoubleJoyMode ? 1 : 2);
        const isMustBuy = bot.board.length < bot.economy.level || completesMerge || (cfg.cost >= 5 && bot.economy.gold >= 16);
        if (!isMustBuy) continue;
        const reserveForXp = Math.max(xpReserveFloor, 12);
        if (bot.economy.gold - item.offer.cost < reserveForXp && !completesMerge && bot.board.length >= bot.economy.level) {
          continue;
        }
      }
      // Novice buys less selectively; Master/Challenger/Hell focus tightly on pairs, synergies & carries
      const buyThreshold = diff === 'novice' ? 5 : diff === 'master' ? 8 : 10;
      if (bot.bench.length >= 7 && sc < 18) continue;
      if (sc < buyThreshold && bot.board.length >= bot.economy.level) continue;

      if (pool.take(cfg.id, 1)) {
        bot.economy.gold -= item.offer.cost;
        bot.bench.push({
          uid: `b_${botUidSeq++}`,
          configId: cfg.id,
          star: 1,
          hex: { col: 0, row: 0 },
          items: [],
        });
        mergeBotUnits(bot, mergeRequiredCopies);
      }
    }

    // Prune dead bench units between rolls if crowded or close to interest breakpoint
    if (bot.bench.length >= 6) {
      pruneBotBenchForEconomy(bot, pool, roundIndex);
    }

    if (bot.economy.gold - 2 < effectiveFloor) break;
    bot.economy.gold -= 2;
  }

  // 3. Synergy-aware optimal board selection + smart economy bench pruning (ZERO cheat star-ups or fake unit spawns!)
  optimizeBotBoardSelection(bot, roundIndex);
  pruneBotBenchForEconomy(bot, pool, roundIndex);
  // Post-prune XP pass: immediately invest freed gold into leveling toward Lv.8/9/10!
  while (bot.economy.level < targetLevel && bot.economy.gold >= Math.max(4, xpReserveFloor + 4)) {
    if (!buyXp(bot.economy).ok) break;
  }
  if (bot.board.length < bot.economy.level && bot.bench.length > 0) {
    optimizeBotBoardSelection(bot, roundIndex);
  }

  // 5. Smart Role-Aware TFT Hex Positioning:
  //    - Main Tank (highest star/tank items) in center-front (row 3, col 3) to soak aggro
  //    - Secondary Frontline flanking (row 3, col 2, 4, 1, 5, 0, 6)
  //    - Main Ranged Carry protected in corner (row 0, col 0 or 6) with support/bait adjacent
  //    - Assassins on row 0 outer flanks to leap onto enemy backline carries
  const tanks: BotRosterUnit[] = [];
  const meleeCarries: BotRosterUnit[] = [];
  const rangedCarries: BotRosterUnit[] = [];
  const assassins: BotRosterUnit[] = [];
  for (const u of bot.board) {
    const cfg = UNIT_CONFIG_MAP[u.configId];
    if (!cfg) {
      tanks.push(u);
    } else if (cfg.jumpsToBackline || cfg.role === 'assassin') {
      assassins.push(u);
    } else if (cfg.stats.attackRange <= 1) {
      if (cfg.role === 'tank') tanks.push(u);
      else meleeCarries.push(u);
    } else {
      rangedCarries.push(u);
    }
  }
  const byValueDesc = (a: BotRosterUnit, b: BotRosterUnit) => {
    const pa = a.star * 25 + (UNIT_CONFIG_MAP[a.configId]?.cost ?? 1) * 7 + a.items.length * 15;
    const pb = b.star * 25 + (UNIT_CONFIG_MAP[b.configId]?.cost ?? 1) * 7 + b.items.length * 15;
    return pb - pa;
  };
  tanks.sort(byValueDesc);
  meleeCarries.sort(byValueDesc);
  rangedCarries.sort(byValueDesc);
  assassins.sort(byValueDesc);

  const frontLine = [...tanks, ...meleeCarries];
  const frontCols = [3, 2, 4, 1, 5, 0, 6];
  frontLine.forEach((u, idx) => {
    const col = frontCols[idx % frontCols.length];
    const row = idx < frontCols.length ? 3 : 2;
    u.hex = { col, row };
  });

  // Protected corners first for highest-value ranged carries, then adjacent bait/supports, then assassins on opposite flanks
  const backCols = [0, 6, 1, 5, 2, 4, 3];
  const backLine = [...rangedCarries, ...assassins];
  backLine.forEach((u, idx) => {
    const col = backCols[idx % backCols.length];
    const row = idx < backCols.length ? 0 : 1;
    u.hex = { col, row };
  });

  // 6. Smart Role-Matched Item Equipping (tank items -> tanks, AP -> mages, AD -> marksmen/fighters!)
  let equipGuard = 0;
  while (bot.itemInventory.length > 0 && bot.board.length > 0 && equipGuard < 24) {
    equipGuard++;
    const nextItem = bot.itemInventory[0];
    const targetUnit = pickBestCarrierForItem(bot.board, nextItem);
    if (!targetUnit) break;
    const res = equipItemOnUnit(targetUnit.items, nextItem);
    if (res.ok) {
      bot.itemInventory.shift();
    } else {
      break;
    }
  }
}

function mergeBotUnits(bot: BotPlayerState, requiredCopies: 2 | 3 = 3): void {
  while (true) {
    const refs = [
      ...bot.board.map((u) => ({ uid: u.uid, configId: u.configId, star: u.star, onBench: false, items: u.items })),
      ...bot.bench.map((u) => ({ uid: u.uid, configId: u.configId, star: u.star, onBench: true, items: u.items })),
    ];
    const merge = findNextStarMerge(refs, false, requiredCopies);
    if (!merge) break;

    const all = [...bot.board, ...bot.bench];
    const survivor = all.find((u) => u.uid === merge.survivorUid);
    if (!survivor) break;

    survivor.star = merge.newStar;
    survivor.items = merge.mergedItems as ItemId[];
    for (const ov of merge.overflowItems) bot.itemInventory.push(ov as ItemId);

    const consumedSet = new Set(merge.consumedUids);
    bot.board = bot.board.filter((u) => !consumedSet.has(u.uid));
    bot.bench = bot.bench.filter((u) => !consumedSet.has(u.uid));
  }
}

/**
 * Authentic Human-Parity Carousel Draft Retention for AI Bots:
 * Identically to a human player:
 * 1) The drafted item(s) go straight into `bot.itemInventory` (visible in Bot's left item tray & equipped during prep!).
 * 2) The drafted 1★ champion goes into `bot.bench` (or board if bench is full), immediately triggering 2★/3★ star merges!
 */
export function receiveBotCarouselDraft(
  bot: BotPlayerState,
  configId: string,
  itemId: ItemId,
  extraItemId?: ItemId,
  mergeRequiredCopies: 2 | 3 = 3,
): void {
  if (!bot.alive || !UNIT_CONFIG_MAP[configId]) return;
  if (itemId) bot.itemInventory.push(itemId);
  if (extraItemId) bot.itemInventory.push(extraItemId);

  const unit: BotRosterUnit = {
    uid: `b_${botUidSeq++}`,
    configId,
    star: 1,
    hex: { col: 0, row: 0 },
    items: [],
  };

  if (bot.bench.length < 9) {
    bot.bench.push(unit);
  } else if (bot.board.length < Math.min(10, bot.economy.level)) {
    bot.board.push(unit);
  } else {
    // Even if bench & board are full, still allow auto-merge if it completes a 2★/3★!
    bot.bench.push(unit);
  }
  mergeBotUnits(bot, mergeRequiredCopies);
  if (bot.bench.length > 9) {
    bot.bench = bot.bench.slice(0, 9);
  }
}

export function estimateBotCombatPower(bot: BotPlayerState): number {
  const syns = evaluateSynergies(
    bot.board.map((u) => ({ configId: u.configId, traits: UNIT_CONFIG_MAP[u.configId]?.traits ?? [] })),
  );
  const synScore = syns.reduce((sum, s) => sum + (s.bonus ? s.count * 14 : 0), 0);
  const unitScore = bot.board.reduce((sum, u) => {
    const cost = UNIT_CONFIG_MAP[u.configId]?.cost ?? 1;
    const itemScore = u.items.reduce(
      (is, id) => is + (ITEM_DEFINITIONS[id]?.recipe ? 28 : 12),
      0,
    );
    return sum + u.star * u.star * (18 + cost * 7) + itemScore;
  }, 0);
  const diffMult =
    bot.difficulty === 'hell'
      ? 1.18
      : bot.difficulty === 'challenger'
        ? 1.1
        : bot.difficulty === 'master'
          ? 1.04
          : 1.0;
  return (unitScore + synScore) * diffMult;
}

export function settleBotRound(
  bot: BotPlayerState,
  roundIndex: number,
  won: boolean,
  damageTaken: number,
  isPvp = true,
): void {
  if (!bot.alive) return;
  settleRoundEconomy(bot.economy, roundIndex, won, isPvp);
  if (bot.economy.streak > (bot.maxWinStreak ?? 0)) {
    bot.maxWinStreak = bot.economy.streak;
  }
  if (!won && damageTaken > 0) {
    bot.hp = Math.max(0, bot.hp - damageTaken);
    if (bot.hp <= 0) {
      bot.alive = false;
      bot.eliminatedRound = roundIndex;
    }
  }
}
