import { UNIT_CONFIG_MAP } from '../../game/units';
import { ITEM_DEFINITIONS, type ItemId } from '../data/items';
import { evaluateSynergies } from '../data/synergies';
import { createSeededRng } from './deterministicRng';

export interface SimBoardUnitInput {
  configId: string;
  star: 1 | 2 | 3;
  hex: { col: number; row: number };
  items: ItemId[];
}

export interface BotBattleSimResult {
  winner: 'A' | 'B' | 'draw';
  /** Realistic elapsed combat duration in seconds (0.2s precision) */
  durationSec: number;
  survivingA: number;
  survivingB: number;
}

interface SimUnit {
  team: 'A' | 'B';
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  shield: number;
  ad: number;
  ap: number;
  armor: number;
  mr: number;
  as: number;
  range: number;
  mana: number;
  maxMana: number;
  attackCooldown: number;
  skillPower: number;
  role: string;
  alive: boolean;
}

function hexToSimPos(col: number, row: number): { x: number; z: number } {
  const x = (col - 3) * 1.85 + (row % 2 === 1 ? 0.92 : 0);
  const z = (3.5 - row) * 1.6;
  return { x, z };
}

function getStarMult(star: 1 | 2 | 3, cost: number): { hpMult: number; adMult: number; skillMult: number } {
  if (star === 3) {
    return {
      hpMult: cost >= 4 ? 3.5 : 3.24,
      adMult: cost >= 4 ? 2.45 : 2.25,
      skillMult: cost >= 5 ? 3.8 : cost === 4 ? 2.85 : 2.4,
    };
  }
  if (star === 2) {
    return { hpMult: 1.8, adMult: 1.5, skillMult: 1.55 };
  }
  return { hpMult: 1, adMult: 1, skillMult: 1 };
}

function buildSimTeam(
  units: SimBoardUnitInput[],
  team: 'A' | 'B',
  mirrorForB: boolean,
): SimUnit[] {
  const syns = evaluateSynergies(
    units.map((u) => ({
      configId: u.configId,
      traits: UNIT_CONFIG_MAP[u.configId]?.traits ?? [],
    })),
  );
  const teamHpBonus = syns.reduce((acc, s) => acc + (s.bonus?.flatHp ?? 0), 0);
  const teamHpPercent = syns.reduce((acc, s) => acc + (s.bonus?.hpPercent ?? 0), 0);
  const teamAdBonus = syns.reduce((acc, s) => acc + (s.bonus?.flatAd ?? 0), 0);
  const teamAsBonus = syns.reduce((acc, s) => acc + (s.bonus?.asPercent ?? 0), 0);
  const teamArmorBonus = syns.reduce((acc, s) => acc + (s.bonus?.flatArmor ?? 0), 0);
  const teamMrBonus = syns.reduce((acc, s) => acc + (s.bonus?.flatMr ?? 0), 0);
  const teamApBonus = syns.reduce((acc, s) => acc + (s.bonus?.flatAp ?? 0), 0);

  const result: SimUnit[] = [];
  for (const u of units) {
    const cfg = UNIT_CONFIG_MAP[u.configId];
    if (!cfg) continue;
    const st = cfg.stats;
    const scale = getStarMult(u.star, cfg.cost);
    let maxHp = Math.round((st.maxHp * scale.hpMult + teamHpBonus) * (1 + teamHpPercent));
    let ad = Math.round(st.attackDamage * scale.adMult) + teamAdBonus;
    let ap = 100 + teamApBonus;
    let armor = (st.armor ?? 30) + teamArmorBonus;
    let mr = (st.magicResist ?? 30) + teamMrBonus;
    let as = st.attackSpeed * (1 + teamAsBonus);
    let startMana = st.startMana ?? 0;

    for (const itemId of u.items ?? []) {
      const item = ITEM_DEFINITIONS[itemId];
      if (!item?.stats) continue;
      maxHp += item.stats.hp ?? 0;
      if (item.stats.hpPercent) maxHp = Math.round(maxHp * (1 + item.stats.hpPercent));
      ad += item.stats.ad ?? 0;
      ap += item.stats.ap ?? 0;
      armor += item.stats.armor ?? 0;
      mr += item.stats.mr ?? 0;
      as *= 1 + (item.stats.asPercent ?? 0);
      startMana += item.stats.startMana ?? 0;
    }

    const col = mirrorForB ? 6 - u.hex.col : u.hex.col;
    const row = mirrorForB ? 7 - u.hex.row : u.hex.row;
    const pos = hexToSimPos(Math.max(0, Math.min(6, col)), Math.max(0, Math.min(7, row)));

    const maxMana = Math.max(30, st.maxMana ?? 80);
    const baseSkillDmg = (cfg.skill?.bonusDamage ?? 0) + st.attackDamage * (cfg.skill?.damageMultiplier ?? 1.8);
    result.push({
      team,
      x: pos.x,
      z: pos.z,
      hp: Math.max(120, maxHp),
      maxHp: Math.max(120, maxHp),
      shield: 0,
      ad: Math.max(20, ad),
      ap: Math.max(100, ap),
      armor: Math.max(10, armor),
      mr: Math.max(10, mr),
      as: Math.max(0.45, Math.min(4.2, as)),
      range: Math.max(1.9, (st.attackRange ?? 1.8) * 1.15),
      mana: Math.min(maxMana * 0.85, startMana),
      maxMana,
      attackCooldown: 0.3,
      skillPower: Math.round(baseSkillDmg * scale.skillMult),
      role: cfg.role,
      alive: true,
    });
  }
  return result;
}

/**
 * Deterministic, fast (<0.5ms) authoritative Bot-vs-Bot combat simulator.
 * Modeled after pokemonAutoChess's server-authoritative combat loop so Bot battles
 * resolve with TRUE duration, TRUE winner, and TRUE surviving unit count — NEVER
 * cutting off mid-fight just because a human finished their own board early!
 */
export function simulateAuthoritativeBotBattle(
  boardA: SimBoardUnitInput[],
  boardB: SimBoardUnitInput[],
  seed: number,
  maxSeconds = 42,
): BotBattleSimResult {
  const teamA = buildSimTeam(boardA, 'A', false);
  const teamB = buildSimTeam(boardB, 'B', true);

  if (teamA.length === 0 && teamB.length === 0) {
    return { winner: 'draw', durationSec: 4, survivingA: 0, survivingB: 0 };
  }
  if (teamA.length === 0) {
    return { winner: 'B', durationSec: 4.5, survivingA: 0, survivingB: teamB.length };
  }
  if (teamB.length === 0) {
    return { winner: 'A', durationSec: 4.5, survivingA: teamA.length, survivingB: 0 };
  }

  const rng = createSeededRng(seed);
  const all = [...teamA, ...teamB];
  const dt = 0.2;
  let elapsed = 0;

  // Opening march-in delay (matches real 3D arena intro)
  const introDelay = 1.6;

  while (elapsed < maxSeconds) {
    elapsed += dt;
    const overtimeMult = elapsed > 24 ? 2.6 : 1.0;

    let aliveA = 0;
    let aliveB = 0;
    for (const u of all) {
      if (!u.alive) continue;
      if (u.team === 'A') aliveA++;
      else aliveB++;
    }
    if (aliveA === 0 || aliveB === 0) {
      return {
        winner: aliveA > 0 ? 'A' : 'B',
        durationSec: Number(Math.min(maxSeconds, Math.max(6.0, elapsed + introDelay)).toFixed(1)),
        survivingA: aliveA,
        survivingB: aliveB,
      };
    }

    for (const u of all) {
      if (!u.alive) continue;
      let target: SimUnit | null = null;
      let bestDist = Infinity;
      for (const cand of all) {
        if (!cand.alive || cand.team === u.team) continue;
        const d = Math.hypot(cand.x - u.x, cand.z - u.z);
        if (d < bestDist) {
          bestDist = d;
          target = cand;
        }
      }
      if (!target) continue;

      if (bestDist > u.range) {
        const moveSpeed = 3.1 * dt;
        const step = Math.min(bestDist - u.range * 0.9, moveSpeed);
        if (bestDist > 0.001) {
          u.x += ((target.x - u.x) / bestDist) * step;
          u.z += ((target.z - u.z) / bestDist) * step;
        }
        continue;
      }

      u.attackCooldown -= dt * overtimeMult;
      if (u.attackCooldown > 0) continue;
      u.attackCooldown = 1 / Math.max(0.45, u.as);

      if (u.mana >= u.maxMana) {
        u.mana = 0;
        if (u.role === 'tank') {
          u.shield = Math.min(u.maxHp * 0.42, u.shield + u.maxHp * 0.18 * (u.ap / 100));
        }
        const rawSpell = u.skillPower * (u.ap / 100) * (0.92 + rng() * 0.16);
        const mitigated = rawSpell * (100 / (100 + target.mr));
        applySimDamage(target, mitigated);
        target.mana = Math.min(target.maxMana, target.mana + 12);
      } else {
        const crit = rng() < 0.25 ? 1.4 : 1.0;
        const rawAd = u.ad * crit * (0.94 + rng() * 0.12);
        const mitigated = rawAd * (100 / (100 + target.armor));
        applySimDamage(target, mitigated);
        u.mana = Math.min(u.maxMana, u.mana + 10);
        target.mana = Math.min(target.maxMana, target.mana + 7);
      }
    }
  }

  const survivingA = teamA.filter((u) => u.alive).length;
  const survivingB = teamB.filter((u) => u.alive).length;
  return {
    winner: survivingA > survivingB ? 'A' : survivingB > survivingA ? 'B' : 'draw',
    durationSec: maxSeconds,
    survivingA,
    survivingB,
  };
}

function applySimDamage(target: SimUnit, dmg: number): void {
  if (!target.alive || dmg <= 0) return;
  let rem = dmg;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, rem);
    target.shield -= absorbed;
    rem -= absorbed;
  }
  if (rem > 0) {
    target.hp -= rem;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
    }
  }
}

/**
 * Estimates realistic Bot PvE monster wave battle duration based on stage & Bot board strength.
 */
export function simulateAuthoritativeBotPveDuration(
  board: SimBoardUnitInput[],
  stageNumber: number,
  seed: number,
): number {
  const rng = createSeededRng(seed);
  const unitCount = Math.max(1, board.length);
  const base = stageNumber <= 1 ? 11.5 : stageNumber === 2 ? 14.5 : stageNumber === 3 ? 17.5 : 20.5;
  const speedAdjust = Math.max(-2.0, Math.min(4.0, 3 - unitCount * 0.4));
  const jitter = rng() * 4.5;
  return Number(Math.max(9.5, Math.min(28, base + speedAdjust + jitter)).toFixed(1));
}
