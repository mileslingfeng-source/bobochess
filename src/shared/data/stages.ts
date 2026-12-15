import type { HexCoord } from '../../game/types';

export type RoundKind = 'pve' | 'pvp' | 'carousel';

export interface EnemySpawnEntry {
  configId: string;
  star: 1 | 2 | 3;
  hex: HexCoord;
  items?: string[];
  isBoss?: boolean;
  bossScale?: number;
  bossTitle?: string;
}

export interface StageRoundDef {
  index: number;
  stageNumber: number;
  subRound: number; // e.g. 2 for 1-2, 4 for 2-4
  label: string;
  title: string;
  kind: RoundKind;
  prepSeconds: number;
  combatSeconds: number;
  overtimeSeconds: number;
  transitionSeconds: number;
  carouselCompletedItems?: boolean;
  orbDrops?: Array<'white' | 'blue' | 'gold'>;
  enemies: EnemySpawnEntry[];
}

export interface StageTrackerNode {
  roundIndex: number;
  label: string;
  kind: RoundKind;
  status: 'done_win' | 'done_loss' | 'done_neutral' | 'current' | 'upcoming';
}

function makePvpRound(
  index: number,
  stageNumber: number,
  subRound: number,
  prepSeconds: number,
): StageRoundDef {
  return {
    index,
    stageNumber,
    subRound,
    label: `${stageNumber}-${subRound}`,
    title: `第${stageNumber - 1}正式阶段 · 玩家决斗`,
    kind: 'pvp',
    prepSeconds,
    combatSeconds: 35,
    overtimeSeconds: 15,
    transitionSeconds: 4,
    enemies: [],
  };
}

function makeCarouselRound(
  index: number,
  stageNumber: number,
  completedItems: boolean,
): StageRoundDef {
  const title =
    stageNumber >= 6
      ? '终极选秀 · 5费双神装'
      : stageNumber === 5
        ? '决胜选秀 · 5费神器成装'
        : completedItems
          ? '巅峰选秀 · 成品神装'
          : '共享选秀 · 装备争夺';
  return {
    index,
    stageNumber,
    subRound: 4,
    label: `${stageNumber}-4`,
    title,
    kind: 'carousel',
    prepSeconds: 30,
    combatSeconds: 30,
    overtimeSeconds: 0,
    transitionSeconds: 3,
    carouselCompletedItems: completedItems,
    enemies: [],
  };
}

/**
 * Complete 《星穹弈境》 / Teamfight Tactics Stage Progression:
 * - Stage 1 (3 PvE Minion Rounds): 1-2, 1-3, 1-4 (All players start Lv.1 with 1 random 1-cost hero!)
 * - Stage 2 (Official Stage 1): 2-1, 2-2, 2-3 PvP -> 2-4 Carousel -> 2-5, 2-6 PvP -> 2-7 Krugs PvE
 * - Stage 3 (Official Stage 2): 3-1, 3-2, 3-3 PvP -> 3-4 Carousel -> 3-5, 3-6 PvP -> 3-7 Wolves PvE
 * - Stage 4 (Official Stage 3): 4-1, 4-2, 4-3 PvP -> 4-4 Carousel -> 4-5, 4-6 PvP -> 4-7 Raptors PvE
 * - Stage 5 (Finals):           5-1, 5-2, 5-3 PvP -> 5-4 Carousel -> 5-5, 5-6 PvP -> 5-7 Elder Dragon PvE
 * - Stage 6+ dynamically continues in the exact 7-round cycle via `getStageRoundDef(roundIndex)`.
 */
export const STAGE_ROUNDS: StageRoundDef[] = [
  // === Stage 1: 3 PvE Warmup Rounds ===
  {
    index: 0,
    stageNumber: 1,
    subRound: 2,
    label: '1-2',
    title: '野怪热身 · 暗影斥候',
    kind: 'pve',
    prepSeconds: 18,
    combatSeconds: 30,
    overtimeSeconds: 10,
    transitionSeconds: 5,
    orbDrops: ['white', 'blue'],
    enemies: [
      { configId: 'void_caster', star: 1, hex: { col: 3, row: 1 } },
    ],
  },
  {
    index: 1,
    stageNumber: 1,
    subRound: 3,
    label: '1-3',
    title: '野怪热身 · 骷髅哨兵',
    kind: 'pve',
    prepSeconds: 22,
    combatSeconds: 30,
    overtimeSeconds: 10,
    transitionSeconds: 5,
    orbDrops: ['white', 'blue'],
    enemies: [
      { configId: 'skeleton_guard', star: 1, hex: { col: 3, row: 2 } },
      { configId: 'void_caster', star: 1, hex: { col: 2, row: 0 } },
    ],
  },
  {
    index: 2,
    stageNumber: 1,
    subRound: 4,
    label: '1-4',
    title: '野怪热身 · 暗影精英队',
    kind: 'pve',
    prepSeconds: 26,
    combatSeconds: 35,
    overtimeSeconds: 10,
    transitionSeconds: 6,
    orbDrops: ['blue', 'gold'],
    enemies: [
      { configId: 'skeleton_guard', star: 1, hex: { col: 2, row: 2 } },
      { configId: 'skeleton_guard', star: 1, hex: { col: 4, row: 2 } },
      { configId: 'void_caster', star: 1, hex: { col: 3, row: 0 } },
    ],
  },

  // === Stage 2: Official Duel Stage 1 (7 Rounds — TFT Official Pacing: 2-1 Augment 48s, Std PvP 30s) ===
  makePvpRound(3, 2, 1, 48),
  makePvpRound(4, 2, 2, 30),
  makePvpRound(5, 2, 3, 30),
  makeCarouselRound(6, 2, false),
  makePvpRound(7, 2, 5, 30),
  makePvpRound(8, 2, 6, 30),
  {
    index: 9,
    stageNumber: 2,
    subRound: 7,
    label: '2-7',
    title: '强力首领 · 石甲虫巨像',
    kind: 'pve',
    prepSeconds: 28,
    combatSeconds: 35,
    overtimeSeconds: 10,
    transitionSeconds: 6,
    orbDrops: ['blue', 'blue', 'gold'],
    enemies: [
      { configId: 'pve_krug_small', star: 1, hex: { col: 1, row: 3 } },
      {
        configId: 'pve_krug_boss',
        star: 2,
        hex: { col: 3, row: 2 },
        isBoss: true,
        bossScale: 1.72,
        bossTitle: '古老石甲虫王',
      },
      { configId: 'pve_krug_small', star: 1, hex: { col: 5, row: 3 } },
    ],
  },

  // === Stage 3: Official Duel Stage 2 (7 Rounds — 3-2 Augment 44s, Std PvP 30s) ===
  makePvpRound(10, 3, 1, 30),
  makePvpRound(11, 3, 2, 44),
  makePvpRound(12, 3, 3, 30),
  makeCarouselRound(13, 3, false),
  makePvpRound(14, 3, 5, 30),
  makePvpRound(15, 3, 6, 30),
  {
    index: 16,
    stageNumber: 3,
    subRound: 7,
    label: '3-7',
    title: '强力首领 · 暗影噬魂狼王',
    kind: 'pve',
    prepSeconds: 28,
    combatSeconds: 35,
    overtimeSeconds: 10,
    transitionSeconds: 6,
    orbDrops: ['blue', 'gold', 'gold'],
    enemies: [
      { configId: 'pve_wolf_small', star: 1, hex: { col: 1, row: 0 } },
      {
        configId: 'pve_wolf_boss',
        star: 2,
        hex: { col: 3, row: 2 },
        items: ['bloodthirster'],
        isBoss: true,
        bossScale: 1.78,
        bossTitle: '暗影噬魂狼王',
      },
      { configId: 'pve_wolf_small', star: 1, hex: { col: 5, row: 0 } },
      { configId: 'pve_wolf_small', star: 1, hex: { col: 2, row: 3 } },
      { configId: 'pve_wolf_small', star: 1, hex: { col: 4, row: 3 } },
    ],
  },

  // === Stage 4: Official Duel Stage 3 (7 Rounds — 4-2 Augment 45s, Std PvP 32s) ===
  makePvpRound(17, 4, 1, 32),
  makePvpRound(18, 4, 2, 45),
  makePvpRound(19, 4, 3, 32),
  makeCarouselRound(20, 4, false),
  makePvpRound(21, 4, 5, 32),
  makePvpRound(22, 4, 6, 32),
  {
    index: 23,
    stageNumber: 4,
    subRound: 7,
    label: '4-7',
    title: '强力首领 · 炽焰锋喙领主',
    kind: 'pve',
    prepSeconds: 30,
    combatSeconds: 35,
    overtimeSeconds: 10,
    transitionSeconds: 6,
    orbDrops: ['blue', 'gold', 'gold'],
    enemies: [
      { configId: 'pve_raptor_small', star: 1, hex: { col: 1, row: 3 } },
      {
        configId: 'pve_raptor_boss',
        star: 2,
        hex: { col: 3, row: 1 },
        items: ['rabadons_deathcap'],
        isBoss: true,
        bossScale: 1.85,
        bossTitle: '绯红锋喙领主',
      },
      { configId: 'pve_raptor_small', star: 1, hex: { col: 5, row: 3 } },
      { configId: 'pve_raptor_small', star: 1, hex: { col: 1, row: 0 } },
      { configId: 'pve_raptor_small', star: 1, hex: { col: 5, row: 0 } },
    ],
  },

  // === Stage 5: Finals Stage (7 Rounds — Late-Game High-APM PvP 35s) ===
  makePvpRound(24, 5, 1, 35),
  makePvpRound(25, 5, 2, 35),
  makePvpRound(26, 5, 3, 35),
  makeCarouselRound(27, 5, true),
  makePvpRound(28, 5, 5, 35),
  makePvpRound(29, 5, 6, 35),
  {
    index: 30,
    stageNumber: 5,
    subRound: 7,
    label: '5-7',
    title: '史诗首领 · 远古灭世巨龙',
    kind: 'pve',
    prepSeconds: 32,
    combatSeconds: 40,
    overtimeSeconds: 15,
    transitionSeconds: 6,
    orbDrops: ['gold', 'gold', 'gold'],
    enemies: [
      {
        configId: 'pve_dragon_boss',
        star: 3,
        hex: { col: 3, row: 2 },
        items: ['warmogs_armor', 'dragons_claw', 'bloodthirster'],
        isBoss: true,
        bossScale: 1.92,
        bossTitle: '远古灭世巨龙',
      },
      { configId: 'pve_krug_small', star: 2, hex: { col: 1, row: 3 }, items: ['bramble_vest'] },
      { configId: 'pve_krug_small', star: 2, hex: { col: 5, row: 3 }, items: ['titans_resolve'] },
      { configId: 'pve_raptor_small', star: 2, hex: { col: 3, row: 0 } },
    ],
  },
];

/**
 * Returns the exact scheduled StageRoundDef for any roundIndex (supports Stage 6-1+ endlessly).
 */
export function getStageRoundDef(roundIndex: number): StageRoundDef {
  if (roundIndex >= 0 && roundIndex < STAGE_ROUNDS.length) {
    return STAGE_ROUNDS[roundIndex];
  }
  const offsetAfterStage1 = Math.max(0, roundIndex - 3);
  const stageNumber = 2 + Math.floor(offsetAfterStage1 / 7);
  const subRound = (offsetAfterStage1 % 7) + 1;

  if (subRound === 4) {
    return makeCarouselRound(roundIndex, stageNumber, true);
  }
  if (subRound === 7) {
    return {
      index: roundIndex,
      stageNumber,
      subRound: 7,
      label: `${stageNumber}-7`,
      title: '史诗首领 · 虚空纳什巨兽',
      kind: 'pve',
      prepSeconds: 32,
      combatSeconds: 40,
      overtimeSeconds: 15,
      transitionSeconds: 6,
      orbDrops: ['gold', 'gold', 'gold'],
      enemies: [
        {
          configId: 'pve_baron_boss',
          star: 3,
          hex: { col: 3, row: 2 },
          items: ['warmogs_armor', 'bramble_vest', 'dragons_claw'],
          isBoss: true,
          bossScale: 1.98,
          bossTitle: '裂隙星蚀巨兽',
        },
        { configId: 'skeleton_guard', star: 2, hex: { col: 1, row: 3 }, items: ['bloodthirster'] },
        { configId: 'skeleton_guard', star: 2, hex: { col: 5, row: 3 }, items: ['titans_resolve'] },
        { configId: 'void_caster', star: 2, hex: { col: 2, row: 0 }, items: ['rabadons_deathcap'] },
        { configId: 'void_caster', star: 2, hex: { col: 4, row: 0 }, items: ['guinsoos_rageblade'] },
      ],
    };
  }
  return makePvpRound(roundIndex, stageNumber, subRound, 35);
}

/**
 * Builds the classic 《星穹弈境》 Stage Progress Bar nodes for the current stage
 * (3 nodes in Stage 1: 1-2..1-4; 7 nodes in Stage 2+: X-1..X-7).
 */
export function getStageTrackerNodes(
  currentRoundIndex: number,
  outcomeHistory: Record<number, 'win' | 'loss' | 'neutral'>,
): StageTrackerNode[] {
  const curDef = getStageRoundDef(currentRoundIndex);
  const startIndex = curDef.stageNumber === 1 ? 0 : 3 + (curDef.stageNumber - 2) * 7;
  const count = curDef.stageNumber === 1 ? 3 : 7;
  const nodes: StageTrackerNode[] = [];

  for (let i = 0; i < count; i++) {
    const rIdx = startIndex + i;
    const def = getStageRoundDef(rIdx);
    let status: StageTrackerNode['status'];
    if (rIdx === currentRoundIndex) {
      status = 'current';
    } else if (rIdx > currentRoundIndex) {
      status = 'upcoming';
    } else {
      const prev = outcomeHistory[rIdx];
      status = prev === 'win' ? 'done_win' : prev === 'loss' ? 'done_loss' : 'done_neutral';
    }
    nodes.push({
      roundIndex: rIdx,
      label: def.label,
      kind: def.kind,
      status,
    });
  }
  return nodes;
}
