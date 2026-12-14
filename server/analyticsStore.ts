import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { BUYABLE_CHAMPIONS } from '../src/game/units';
import { AUGMENT_DEFINITIONS, type AugmentId } from '../src/shared/data/augments';
import { ITEM_DEFINITIONS, type ItemId } from '../src/shared/data/items';
import { TRAIT_DEFINITIONS, type TraitId } from '../src/shared/data/synergies';

export interface HeroTelemetryEntry {
  configId: string;
  name: string;
  cost: number;
  star: 1 | 2 | 3;
  combatPower: number;
  damageDealt: number;
  damageTaken: number;
  healingDone: number;
  items: string[];
}

export interface TraitTelemetryEntry {
  traitId: string;
  name: string;
  style: 'bronze' | 'silver' | 'gold' | 'prismatic';
  count: number;
}

export interface MatchParticipantTelemetry {
  playerId: string;
  playerName: string;
  isHuman: boolean;
  placement: number;
  finalHp: number;
  finalLevel: number;
  totalGoldEarned: number;
  maxWinStreak: number;
  combatPower: number;
  units: HeroTelemetryEntry[];
  synergies: TraitTelemetryEntry[];
  augments: string[];
}

export interface MatchTelemetryRecord {
  matchId: string;
  playedAt: string;
  patchVersion: string;
  mode: 'ranked' | 'normal' | 'double_joy';
  botDifficulty: string;
  durationSec: number;
  totalRounds: number;
  finalStage: string;
  portalId: string | null;
  participants: MatchParticipantTelemetry[];
}

export type BalanceStatus = 'overpowered' | 'balanced' | 'underpowered';

export interface HeroAnalyticsRow {
  configId: string;
  name: string;
  cost: number;
  picks: number;
  pickRatePct: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
  threeStarRatePct: number;
  avgCombatPower: number;
  avgDamageDealt: number;
  avgDamageTaken: number;
  avgHealingDone: number;
  topItems: string[];
  balanceStatus: BalanceStatus;
  recommendation: string;
}

export interface TraitAnalyticsRow {
  traitId: string;
  name: string;
  activations: number;
  playRatePct: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
  avgUnitCount: number;
  highTierWinRatePct: number;
  balanceStatus: BalanceStatus;
  recommendation: string;
}

export interface ItemAnalyticsRow {
  itemId: string;
  name: string;
  category: string;
  equips: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
  topHeroName: string;
  balanceStatus: BalanceStatus;
}

export interface AugmentAnalyticsRow {
  augmentId: string;
  name: string;
  tier: string;
  picks: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
}

export interface BalanceInsightItem {
  severity: 'nerf' | 'buff' | 'watch';
  domain: 'hero' | 'trait' | 'item';
  targetName: string;
  metricSummary: string;
  advice: string;
}

export interface AnalyticsDashboardSummary {
  kpis: {
    totalMatches: number;
    totalCompositions: number;
    avgDurationSec: number;
    medianDurationSec: number;
    avgRounds: number;
    totalHeroSamples: number;
    totalDamageRecorded: number;
    avgBoardPower: number;
    imbalanceAlerts: number;
  };
  durationBuckets: Array<{ label: string; count: number }>;
  balanceInsights: BalanceInsightItem[];
  heroes: HeroAnalyticsRow[];
  traits: TraitAnalyticsRow[];
  items: ItemAnalyticsRow[];
  augments: AugmentAnalyticsRow[];
  recentMatches: Array<{
    matchId: string;
    playedAt: string;
    patchVersion: string;
    mode: string;
    durationSec: number;
    totalRounds: number;
    finalStage: string;
    winnerName: string;
    winnerPower: number;
    winnerTraits: string[];
    winnerUnits: string[];
  }>;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const ANALYTICS_FILE = path.join(DATA_DIR, 'match_analytics.json');
const MAX_STORED_MATCHES = 800;

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function classifyBalance(avgPlacement: number, top4RatePct: number, samples: number): BalanceStatus {
  if (samples < 3) return 'balanced';
  if (avgPlacement <= 3.35 || top4RatePct >= 68) return 'overpowered';
  if (avgPlacement >= 5.35 || top4RatePct <= 30) return 'underpowered';
  return 'balanced';
}

export class AnalyticsStore {
  private matches: MatchTelemetryRecord[] = [];
  private persistPath: string | null;

  constructor(persistPath: string | null = ANALYTICS_FILE) {
    this.persistPath = persistPath;
    this.load();
  }

  private load(): void {
    if (this.persistPath) {
      try {
        if (fs.existsSync(this.persistPath)) {
          const parsed = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as MatchTelemetryRecord[];
          if (Array.isArray(parsed)) {
            const realOnly = parsed.filter((m) => !String(m.matchId || '').startsWith('seed_m_'));
            this.matches = realOnly.slice(-MAX_STORED_MATCHES);
            if (realOnly.length !== parsed.length) {
              this.save();
            }
          }
        }
      } catch {
        this.matches = [];
      }
    }
  }

  private save(): void {
    if (!this.persistPath) return;
    try {
      atomicWriteJson(this.persistPath, this.matches.slice(-MAX_STORED_MATCHES));
    } catch {
      // ignore disk errors
    }
  }

  private seedBaselineTelemetry(): void {
    const sampleItems: ItemId[] = [
      'infinity_edge',
      'guinsoos_rageblade',
      'rabadons_deathcap',
      'spear_of_shojin',
      'warmogs_armor',
      'bloodthirster',
      'jeweled_gauntlet',
      'edge_of_night',
      'dragons_claw',
      'bramble_vest',
      'titans_resolve',
      'last_whisper',
    ];
    const sampleAugs: AugmentId[] = Object.keys(AUGMENT_DEFINITIONS).slice(0, 12) as AugmentId[];
    const traitKeys = Object.keys(TRAIT_DEFINITIONS) as TraitId[];
    const now = Date.now();

    for (let m = 0; m < 10; m++) {
      const durationSec = 780 + ((m * 137) % 660); // 13m ~ 24m
      const totalRounds = 18 + (m % 9);
      const stageMajor = Math.min(6, 4 + Math.floor((totalRounds - 14) / 5));
      const stageMinor = 1 + (totalRounds % 6);
      const participants: MatchParticipantTelemetry[] = [];

      for (let p = 0; p < 8; p++) {
        const placement = p + 1;
        const unitCount = placement <= 2 ? 8 : placement <= 4 ? 7 : 6;
        const units: HeroTelemetryEntry[] = [];
        const traitCounter = new Map<string, number>();

        for (let u = 0; u < unitCount; u++) {
          const pickIdx = (m * 11 + p * 7 + u * 5) % BUYABLE_CHAMPIONS.length;
          const cfg = BUYABLE_CHAMPIONS[pickIdx];
          const star: 1 | 2 | 3 = placement <= 2 && u === 0 ? 3 : placement <= 5 && u < 4 ? 2 : 1;
          const power = Math.round(cfg.cost * 145 * (star === 3 ? 2.55 : star === 2 ? 1.6 : 1) + (u < 2 ? 220 : 60));
          const dmgDealt = Math.round(power * (1.8 + ((m + p + u) % 5) * 0.45));
          const dmgTaken = Math.round(power * (1.4 + ((p + u) % 4) * 0.35));
          const heal = cfg.role === 'support' || cfg.role === 'warrior' ? Math.round(power * 0.65) : Math.round(power * 0.12);
          const uItems =
            u < 2
              ? [sampleItems[(m + p + u) % sampleItems.length], sampleItems[(m * 3 + p + u + 4) % sampleItems.length]]
              : u === 2
                ? [sampleItems[(m + u + 2) % sampleItems.length]]
                : [];
          units.push({
            configId: cfg.id,
            name: cfg.name,
            cost: cfg.cost,
            star,
            combatPower: power,
            damageDealt: dmgDealt,
            damageTaken: dmgTaken,
            healingDone: heal,
            items: uItems,
          });
          for (const tr of cfg.traits) {
            traitCounter.set(tr, (traitCounter.get(tr) ?? 0) + 1);
          }
        }

        const synergies: TraitTelemetryEntry[] = [...traitCounter.entries()]
          .filter(([, cnt]) => cnt >= 2)
          .slice(0, 4)
          .map(([tid, cnt]) => {
            const def = TRAIT_DEFINITIONS[tid as TraitId] ?? TRAIT_DEFINITIONS[traitKeys[0]];
            const style: TraitTelemetryEntry['style'] =
              cnt >= 6 ? 'prismatic' : cnt >= 4 ? 'gold' : cnt >= 3 ? 'silver' : 'bronze';
            return { traitId: tid, name: def?.name ?? tid, style, count: cnt };
          });

        const totalPower = units.reduce((s, u) => s + u.combatPower, 0);
        participants.push({
          playerId: p === 0 ? 'seed_freljord' : `seed_p_${p}`,
          playerName: ['寒冰领主', '诺克萨斯之手', '光辉圣女', '暗影宗师', '麦林炮手', '祖安狂人', '星穹弈士', '极地战神'][p],
          isHuman: p === 0,
          placement,
          finalHp: placement === 1 ? 18 + (m % 35) : 0,
          finalLevel: placement <= 2 ? 9 : placement <= 5 ? 8 : 7,
          totalGoldEarned: 95 + (8 - placement) * 14,
          maxWinStreak: placement === 1 ? 5 + (m % 4) : Math.max(1, 5 - Math.floor(placement / 2)),
          combatPower: totalPower,
          units,
          synergies,
          augments: [sampleAugs[(m + p) % sampleAugs.length], sampleAugs[(m + p + 5) % sampleAugs.length]],
        });
      }

      this.matches.push({
        matchId: `seed_m_${1000 + m}`,
        playedAt: new Date(now - (10 - m) * 3600_000 * 3).toISOString(),
        patchVersion: 'v1.5.0 正式公测版',
        mode: 'ranked',
        botDifficulty: m % 3 === 0 ? 'challenger' : m % 2 === 0 ? 'master' : 'novice',
        durationSec,
        totalRounds,
        finalStage: `${stageMajor}-${stageMinor}`,
        portalId: 'starlight_treasury',
        participants,
      });
    }
  }

  public ingestMatch(raw: Partial<MatchTelemetryRecord>): MatchTelemetryRecord {
    const participantsRaw = Array.isArray(raw.participants) ? raw.participants : [];
    if (participantsRaw.length === 0) {
      throw new Error('缺少对局参与者遥测数据');
    }

    const participants: MatchParticipantTelemetry[] = participantsRaw.slice(0, 8).map((p, idx) => ({
      playerId: String(p.playerId || `p_${idx}`).slice(0, 48),
      playerName: String(p.playerName || `弈士_${idx + 1}`).replace(/[<>]/g, '').slice(0, 24),
      isHuman: Boolean(p.isHuman),
      placement: Math.max(1, Math.min(8, Math.round(Number(p.placement || idx + 1)))),
      finalHp: Math.max(0, Math.min(120, Math.round(Number(p.finalHp || 0)))),
      finalLevel: Math.max(1, Math.min(10, Math.round(Number(p.finalLevel || 1)))),
      totalGoldEarned: Math.max(0, Math.round(Number(p.totalGoldEarned || 0))),
      maxWinStreak: Math.max(0, Math.round(Number(p.maxWinStreak || 0))),
      combatPower: Math.max(0, Math.round(Number(p.combatPower || 0))),
      units: Array.isArray(p.units)
        ? p.units.slice(0, 12).map((u) => ({
            configId: String(u.configId || '').slice(0, 32),
            name: String(u.name || '').slice(0, 24),
            cost: Math.max(1, Math.min(5, Math.round(Number(u.cost || 1)))),
            star: (u.star === 3 ? 3 : u.star === 2 ? 2 : 1) as 1 | 2 | 3,
            combatPower: Math.max(0, Math.round(Number(u.combatPower || 0))),
            damageDealt: Math.max(0, Math.round(Number(u.damageDealt || 0))),
            damageTaken: Math.max(0, Math.round(Number(u.damageTaken || 0))),
            healingDone: Math.max(0, Math.round(Number(u.healingDone || 0))),
            items: Array.isArray(u.items) ? u.items.slice(0, 5).map((x) => String(x).slice(0, 32)) : [],
          }))
        : [],
      synergies: Array.isArray(p.synergies)
        ? p.synergies.slice(0, 10).map((s) => ({
            traitId: String(s.traitId || '').slice(0, 32),
            name: String(s.name || s.traitId || '').slice(0, 24),
            style: (['bronze', 'silver', 'gold', 'prismatic'].includes(s.style) ? s.style : 'bronze') as TraitTelemetryEntry['style'],
            count: Math.max(1, Math.min(12, Math.round(Number(s.count || 1)))),
          }))
        : [],
      augments: Array.isArray(p.augments) ? p.augments.slice(0, 4).map((a) => String(a).slice(0, 40)) : [],
    }));

    const rec: MatchTelemetryRecord = {
      matchId: String(raw.matchId || `match_${crypto.randomUUID().slice(0, 10)}`).slice(0, 48),
      playedAt: raw.playedAt || new Date().toISOString(),
      patchVersion: String(raw.patchVersion || 'v1.5.0 正式公测版').slice(0, 32),
      mode: raw.mode === 'double_joy' ? 'double_joy' : raw.mode === 'normal' ? 'normal' : 'ranked',
      botDifficulty: String(raw.botDifficulty || 'novice').slice(0, 20),
      durationSec: Math.max(5, Math.min(7200, Math.round(Number(raw.durationSec || 60)))),
      totalRounds: Math.max(1, Math.min(60, Math.round(Number(raw.totalRounds || 1)))),
      finalStage: String(raw.finalStage || '1-2').slice(0, 16),
      portalId: raw.portalId ? String(raw.portalId).slice(0, 40) : null,
      participants,
    };

    // Deduplicate by matchId
    const idx = this.matches.findIndex((m) => m.matchId === rec.matchId);
    if (idx >= 0) this.matches[idx] = rec;
    else this.matches.push(rec);

    if (this.matches.length > MAX_STORED_MATCHES) {
      this.matches = this.matches.slice(-MAX_STORED_MATCHES);
    }
    this.save();
    return rec;
  }

  public exportRawMatches(limit = 300): MatchTelemetryRecord[] {
    return this.matches.slice(-Math.min(MAX_STORED_MATCHES, Math.max(1, limit))).reverse();
  }

  public getDashboardSummary(filters?: { mode?: string; costFilter?: number }): AnalyticsDashboardSummary {
    const filtered = this.matches.filter((m) => {
      if (filters?.mode && filters.mode !== 'all' && m.mode !== filters.mode) return false;
      return true;
    });

    const totalMatches = filtered.length;
    let totalCompositions = 0;
    let totalHeroSamples = 0;
    let totalDamageRecorded = 0;
    let totalBoardPower = 0;

    const durations = filtered.map((m) => m.durationSec).sort((a, b) => a - b);
    const avgDurationSec = totalMatches > 0 ? Math.round(durations.reduce((s, d) => s + d, 0) / totalMatches) : 0;
    const medianDurationSec = totalMatches > 0 ? durations[Math.floor(durations.length / 2)] : 0;
    const avgRounds =
      totalMatches > 0
        ? Number((filtered.reduce((s, m) => s + m.totalRounds, 0) / totalMatches).toFixed(1))
        : 0;

    const buckets = [
      { label: '<10分钟', count: 0 },
      { label: '10-15分钟', count: 0 },
      { label: '15-20分钟', count: 0 },
      { label: '20-25分钟', count: 0 },
      { label: '25分钟+', count: 0 },
    ];
    for (const d of durations) {
      if (d < 600) buckets[0].count++;
      else if (d < 900) buckets[1].count++;
      else if (d < 1200) buckets[2].count++;
      else if (d < 1500) buckets[3].count++;
      else buckets[4].count++;
    }

    const heroAcc = new Map<
      string,
      {
        configId: string;
        name: string;
        cost: number;
        picks: number;
        sumPlacement: number;
        wins: number;
        top4: number;
        threeStars: number;
        sumPower: number;
        sumDmgDealt: number;
        sumDmgTaken: number;
        sumHeal: number;
        itemFreq: Map<string, number>;
      }
    >();

    const traitAcc = new Map<
      string,
      {
        traitId: string;
        name: string;
        activations: number;
        sumPlacement: number;
        wins: number;
        top4: number;
        sumCount: number;
        highTierCount: number;
        highTierWins: number;
      }
    >();

    const itemAcc = new Map<
      string,
      {
        itemId: string;
        equips: number;
        sumPlacement: number;
        wins: number;
        top4: number;
        heroFreq: Map<string, number>;
      }
    >();

    const augAcc = new Map<
      string,
      { augmentId: string; picks: number; sumPlacement: number; wins: number; top4: number }
    >();

    for (const m of filtered) {
      for (const p of m.participants) {
        totalCompositions++;
        totalBoardPower += p.combatPower;
        const isWin = p.placement === 1 ? 1 : 0;
        const isTop4 = p.placement <= 4 ? 1 : 0;

        for (const u of p.units) {
          totalHeroSamples++;
          totalDamageRecorded += u.damageDealt;
          let h = heroAcc.get(u.configId);
          if (!h) {
            h = {
              configId: u.configId,
              name: u.name || u.configId,
              cost: u.cost,
              picks: 0,
              sumPlacement: 0,
              wins: 0,
              top4: 0,
              threeStars: 0,
              sumPower: 0,
              sumDmgDealt: 0,
              sumDmgTaken: 0,
              sumHeal: 0,
              itemFreq: new Map(),
            };
            heroAcc.set(u.configId, h);
          }
          h.picks++;
          h.sumPlacement += p.placement;
          h.wins += isWin;
          h.top4 += isTop4;
          if (u.star >= 3) h.threeStars++;
          h.sumPower += u.combatPower;
          h.sumDmgDealt += u.damageDealt;
          h.sumDmgTaken += u.damageTaken;
          h.sumHeal += u.healingDone;

          for (const it of u.items) {
            h.itemFreq.set(it, (h.itemFreq.get(it) ?? 0) + 1);
            let ia = itemAcc.get(it);
            if (!ia) {
              ia = { itemId: it, equips: 0, sumPlacement: 0, wins: 0, top4: 0, heroFreq: new Map() };
              itemAcc.set(it, ia);
            }
            ia.equips++;
            ia.sumPlacement += p.placement;
            ia.wins += isWin;
            ia.top4 += isTop4;
            ia.heroFreq.set(u.name || u.configId, (ia.heroFreq.get(u.name || u.configId) ?? 0) + 1);
          }
        }

        for (const s of p.synergies) {
          let t = traitAcc.get(s.traitId);
          if (!t) {
            t = {
              traitId: s.traitId,
              name: s.name || TRAIT_DEFINITIONS[s.traitId as TraitId]?.name || s.traitId,
              activations: 0,
              sumPlacement: 0,
              wins: 0,
              top4: 0,
              sumCount: 0,
              highTierCount: 0,
              highTierWins: 0,
            };
            traitAcc.set(s.traitId, t);
          }
          t.activations++;
          t.sumPlacement += p.placement;
          t.wins += isWin;
          t.top4 += isTop4;
          t.sumCount += s.count;
          if (s.style === 'gold' || s.style === 'prismatic') {
            t.highTierCount++;
            t.highTierWins += isWin;
          }
        }

        for (const augId of p.augments) {
          let a = augAcc.get(augId);
          if (!a) {
            a = { augmentId: augId, picks: 0, sumPlacement: 0, wins: 0, top4: 0 };
            augAcc.set(augId, a);
          }
          a.picks++;
          a.sumPlacement += p.placement;
          a.wins += isWin;
          a.top4 += isTop4;
        }
      }
    }

    const compDenom = Math.max(1, totalCompositions);

    const heroes: HeroAnalyticsRow[] = [...heroAcc.values()]
      .filter((h) => !filters?.costFilter || h.cost === filters.costFilter)
      .map((h) => {
        const avgPlacement = Number((h.sumPlacement / h.picks).toFixed(2));
        const winRatePct = Number(((h.wins / h.picks) * 100).toFixed(1));
        const top4RatePct = Number(((h.top4 / h.picks) * 100).toFixed(1));
        const status = classifyBalance(avgPlacement, top4RatePct, h.picks);
        const topItems = [...h.itemFreq.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([id]) => ITEM_DEFINITIONS[id as ItemId]?.shortName ?? id);
        return {
          configId: h.configId,
          name: h.name,
          cost: h.cost,
          picks: h.picks,
          pickRatePct: Number(((h.picks / compDenom) * 100).toFixed(1)),
          avgPlacement,
          winRatePct,
          top4RatePct,
          threeStarRatePct: Number(((h.threeStars / h.picks) * 100).toFixed(1)),
          avgCombatPower: Math.round(h.sumPower / h.picks),
          avgDamageDealt: Math.round(h.sumDmgDealt / h.picks),
          avgDamageTaken: Math.round(h.sumDmgTaken / h.picks),
          avgHealingDone: Math.round(h.sumHeal / h.picks),
          topItems,
          balanceStatus: status,
          recommendation:
            status === 'overpowered'
              ? '建议微调技能伤害或最大法力值 +10'
              : status === 'underpowered'
                ? '建议提升基础生命/攻速或加强技能倍率'
                : '数值处于健康平衡区间',
        };
      })
      .sort((a, b) => a.avgPlacement - b.avgPlacement);

    const traits: TraitAnalyticsRow[] = [...traitAcc.values()]
      .map((t) => {
        const avgPlacement = Number((t.sumPlacement / t.activations).toFixed(2));
        const winRatePct = Number(((t.wins / t.activations) * 100).toFixed(1));
        const top4RatePct = Number(((t.top4 / t.activations) * 100).toFixed(1));
        const status = classifyBalance(avgPlacement, top4RatePct, t.activations);
        return {
          traitId: t.traitId,
          name: t.name,
          activations: t.activations,
          playRatePct: Number(((t.activations / compDenom) * 100).toFixed(1)),
          avgPlacement,
          winRatePct,
          top4RatePct,
          avgUnitCount: Number((t.sumCount / t.activations).toFixed(1)),
          highTierWinRatePct:
            t.highTierCount > 0 ? Number(((t.highTierWins / t.highTierCount) * 100).toFixed(1)) : 0,
          balanceStatus: status,
          recommendation:
            status === 'overpowered'
              ? '高阶羁绊统治力偏高，建议下调 4/6 阶属性加成 8%'
              : status === 'underpowered'
                ? '羁绊吃分率偏低，建议强化前期过渡或提升高阶收益'
                : '羁绊生态表现均衡',
        };
      })
      .sort((a, b) => a.avgPlacement - b.avgPlacement);

    const items: ItemAnalyticsRow[] = [...itemAcc.values()]
      .map((it) => {
        const def = ITEM_DEFINITIONS[it.itemId as ItemId];
        const avgPlacement = Number((it.sumPlacement / it.equips).toFixed(2));
        const winRatePct = Number(((it.wins / it.equips) * 100).toFixed(1));
        const top4RatePct = Number(((it.top4 / it.equips) * 100).toFixed(1));
        const topHeroName = [...it.heroFreq.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '-';
        return {
          itemId: it.itemId,
          name: def?.name ?? it.itemId,
          category: def?.category ?? 'completed',
          equips: it.equips,
          avgPlacement,
          winRatePct,
          top4RatePct,
          topHeroName,
          balanceStatus: classifyBalance(avgPlacement, top4RatePct, it.equips),
        };
      })
      .sort((a, b) => a.avgPlacement - b.avgPlacement);

    const augments: AugmentAnalyticsRow[] = [...augAcc.values()]
      .map((a) => {
        const def = AUGMENT_DEFINITIONS[a.augmentId as AugmentId];
        return {
          augmentId: a.augmentId,
          name: def?.name ?? a.augmentId,
          tier: def?.tier ?? 'gold',
          picks: a.picks,
          avgPlacement: Number((a.sumPlacement / a.picks).toFixed(2)),
          winRatePct: Number(((a.wins / a.picks) * 100).toFixed(1)),
          top4RatePct: Number(((a.top4 / a.picks) * 100).toFixed(1)),
        };
      })
      .sort((a, b) => a.avgPlacement - b.avgPlacement);

    // Automated Data-Driven Balance Recommendations Radar!
    const balanceInsights: BalanceInsightItem[] = [];
    for (const h of heroes.filter((x) => x.balanceStatus === 'overpowered').slice(0, 2)) {
      balanceInsights.push({
        severity: 'nerf',
        domain: 'hero',
        targetName: `${h.name} (${h.cost}费)`,
        metricSummary: `场均第 ${h.avgPlacement} 名 · 前四率 ${h.top4RatePct}% · 场均战力 ${h.avgCombatPower} · 场均伤害 ${h.avgDamageDealt}`,
        advice: h.recommendation,
      });
    }
    for (const h of heroes.filter((x) => x.balanceStatus === 'underpowered').slice(-2)) {
      balanceInsights.push({
        severity: 'buff',
        domain: 'hero',
        targetName: `${h.name} (${h.cost}费)`,
        metricSummary: `场均第 ${h.avgPlacement} 名 · 前四率 ${h.top4RatePct}% · 场均伤害 ${h.avgDamageDealt}`,
        advice: h.recommendation,
      });
    }
    for (const t of traits.filter((x) => x.balanceStatus === 'overpowered').slice(0, 1)) {
      balanceInsights.push({
        severity: 'nerf',
        domain: 'trait',
        targetName: `${t.name} 羁绊`,
        metricSummary: `激活 ${t.activations} 次 · 场均第 ${t.avgPlacement} 名 · 吃鸡率 ${t.winRatePct}%`,
        advice: t.recommendation,
      });
    }
    for (const t of traits.filter((x) => x.balanceStatus === 'underpowered').slice(-1)) {
      balanceInsights.push({
        severity: 'buff',
        domain: 'trait',
        targetName: `${t.name} 羁绊`,
        metricSummary: `激活 ${t.activations} 次 · 场均第 ${t.avgPlacement} 名 · 前四率 ${t.top4RatePct}%`,
        advice: t.recommendation,
      });
    }

    const imbalanceAlerts =
      heroes.filter((x) => x.balanceStatus !== 'balanced').length +
      traits.filter((x) => x.balanceStatus !== 'balanced').length;

    const recentMatches = filtered
      .slice(-25)
      .reverse()
      .map((m) => {
        const winner = m.participants.find((p) => p.placement === 1) ?? m.participants[0];
        return {
          matchId: m.matchId,
          playedAt: m.playedAt,
          patchVersion: m.patchVersion,
          mode: m.mode,
          durationSec: m.durationSec,
          totalRounds: m.totalRounds,
          finalStage: m.finalStage,
          winnerName: winner?.playerName ?? '-',
          winnerPower: winner?.combatPower ?? 0,
          winnerTraits: (winner?.synergies ?? []).slice(0, 3).map((s) => `${s.name}(${s.count})`),
          winnerUnits: (winner?.units ?? []).slice(0, 6).map((u) => `${'★'.repeat(u.star)}${u.name}`),
        };
      });

    return {
      kpis: {
        totalMatches,
        totalCompositions,
        avgDurationSec,
        medianDurationSec,
        avgRounds,
        totalHeroSamples,
        totalDamageRecorded,
        avgBoardPower: Math.round(totalBoardPower / compDenom),
        imbalanceAlerts,
      },
      durationBuckets: buckets,
      balanceInsights,
      heroes,
      traits,
      items,
      augments,
      recentMatches,
    };
  }
}
