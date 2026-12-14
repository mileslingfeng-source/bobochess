import type { UnitConfig } from '../../game/types';
import { getUnitEffectiveTraits, ITEM_DEFINITIONS, type ItemId, type ItemPassiveTag } from '../data/items';
import { STAR_AD_MULT, STAR_HP_MULT, STAR_SKILL_MULT } from '../data/shopOdds';
import type { ActiveSynergy } from '../data/synergies';

export interface ComputedUnitStats {
  maxHp: number;
  maxMana: number;
  startMana: number;
  ad: number; // 物理攻击 (AD)
  ap: number; // 法术强度 (AP, 100 = 100%)
  as: number; // 攻击速度 (AS)
  armor: number; // 护甲 (物理抗性)
  mr: number; // 魔法抗性
  attackRange: number; // 攻击距离 (格)
  critChance: number; // 暴击几率 (0..1)
  critMultiplier: number; // 暴击伤害倍率 (1.4 = 140%)
  omnivamp: number; // 全能吸血 (0..0.85)
  damageAmp: number; // 伤害增幅 (0.15 = +15%)
  durability: number; // 伤害减免 (0.15 = 15%减伤)
  skillCanCrit: boolean; // 技能是否可暴击 (无尽/法爆/刺客/珠光莲花)
  skillStarMult: number;
  passives: Set<ItemPassiveTag>;
}

/**
 * Unified 《金铲铲之战 / 云顶之弈》 Full 14-Attribute Stat Aggregator:
 * Combines Base Stats * Star Multiplier + Equipped Items (Base/Combined/Artifact/Radiant) + Active Synergies!
 */
interface ThreeStarTierProfile {
  hpMult: number;
  adMult: number;
  skillMult: number;
  ap: number;
  asBonus: number;
  resistBonus: number;
  critChanceBonus: number;
  critMultBonus: number;
  omnivamp: number;
  damageAmp: number;
  durability: number;
  startManaRatio: number;
  skillCanCrit: boolean;
}

/**
 * Authentic 《云顶之弈 / 金铲铲之战》 (TFT Set 10–13) 1–5 Cost 3★ Power Ladder:
 * - 1–3 cost 3★: Standard TFT 3.24x HP, 2.25x AD, 2.25x–2.35x skill base (ZERO free bloated AP/AS/Crit/Amp/Vamp!)
 * - 4 cost 3★: Strong Raid-Boss Carry (3.60x HP, 2.35x AD, 2.85x skill, modest +10 resists, +10% vamp, skill crit)
 * - 5 cost 3★: Legendary 1v9 Ascension (4.50x HP, 2.25x AD, 3.50x skill, +32 resists, +28% vamp, +22% durability, skill crit)
 */
export function getThreeStarProfile(cost: number): ThreeStarTierProfile {
  if (cost >= 5) {
    return {
      hpMult: 4.5,
      adMult: 2.25,
      skillMult: 3.5,
      ap: 115,
      asBonus: 0.15,
      resistBonus: 32,
      critChanceBonus: 0.1,
      critMultBonus: 0.12,
      omnivamp: 0.28,
      damageAmp: 0.1,
      durability: 0.22,
      startManaRatio: 0.25,
      skillCanCrit: true,
    };
  }
  if (cost === 4) {
    return {
      hpMult: 3.6,
      adMult: 2.35,
      skillMult: 2.85,
      ap: 105,
      asBonus: 0.08,
      resistBonus: 10,
      critChanceBonus: 0.05,
      critMultBonus: 0.08,
      omnivamp: 0.1,
      damageAmp: 0.08,
      durability: 0.08,
      startManaRatio: 0.25,
      skillCanCrit: true,
    };
  }
  if (cost === 3) {
    return {
      hpMult: 3.24,
      adMult: 2.25,
      skillMult: 2.35,
      ap: 100,
      asBonus: 0,
      resistBonus: 0,
      critChanceBonus: 0,
      critMultBonus: 0,
      omnivamp: 0,
      damageAmp: 0,
      durability: 0,
      startManaRatio: 0,
      skillCanCrit: false,
    };
  }
  if (cost === 2) {
    return {
      hpMult: 3.24,
      adMult: 2.25,
      skillMult: 2.25,
      ap: 100,
      asBonus: 0,
      resistBonus: 0,
      critChanceBonus: 0,
      critMultBonus: 0,
      omnivamp: 0,
      damageAmp: 0,
      durability: 0,
      startManaRatio: 0,
      skillCanCrit: false,
    };
  }
  // 1-cost 3★ (and 0-cost summons at 3★)
  return {
    hpMult: 3.24,
    adMult: 2.25,
    skillMult: 2.25,
    ap: 100,
    asBonus: 0,
    resistBonus: 0,
    critChanceBonus: 0,
    critMultBonus: 0,
    omnivamp: 0,
    damageAmp: 0,
    durability: 0,
    startManaRatio: 0,
    skillCanCrit: false,
  };
}

export function computeUnitStats(
  config: UnitConfig,
  star: 1 | 2 | 3,
  items: ItemId[],
  activeSynergies: ActiveSynergy[],
): ComputedUnitStats {
  const base = config.stats;
  const p3 = star === 3 ? getThreeStarProfile(config.cost) : null;

  let maxHp = Math.round(base.maxHp * (p3 ? p3.hpMult : STAR_HP_MULT[star]));
  let hpPercentBonus = 0;
  let ad = Math.round(base.attackDamage * (p3 ? p3.adMult : STAR_AD_MULT[star]));
  let ap = p3 ? p3.ap : 100;
  let asPercentBonus = p3 ? p3.asBonus : 0;
  let armor = base.armor + (p3 ? p3.resistBonus : 0);
  let mr = base.magicResist + (p3 ? p3.resistBonus : 0);
  let attackRange = base.attackRange;
  let critChance = base.critChance + (p3 ? p3.critChanceBonus : 0);
  let critMultiplier = base.critMultiplier + (p3 ? p3.critMultBonus : 0);
  let omnivamp = p3 ? p3.omnivamp : 0;
  let damageAmp = p3 ? p3.damageAmp : 0;
  let durability = p3 ? p3.durability : 0;
  // Separate base/trait startMana from item-granted startMana so traits (even prismatic!)
  // NEVER cause units to start at 100% full mana, while mana-start items (Blue Buff, Protector's Vow, Tear, Shojin) still work!
  const baseStartMana =
    p3 && p3.startManaRatio > 0
      ? Math.max(base.startMana, Math.round(base.maxMana * p3.startManaRatio))
      : base.startMana;
  let itemStartMana = 0;
  let traitStartMana = 0;
  let maxMana = base.maxMana;
  let manaCostReduction = 0;
  let skillCanCrit = p3 ? p3.skillCanCrit : false;
  const passives = new Set<ItemPassiveTag>();

  // 1. Apply equipped items (Base, Combined, Ornn Artifacts, Radiant Weapons)
  for (const itemId of items) {
    const def = ITEM_DEFINITIONS[itemId];
    if (!def) continue;
    const s = def.stats;
    if (s.hp) maxHp += s.hp;
    if (s.hpPercent) hpPercentBonus += s.hpPercent;
    if (s.ad) ad += s.ad;
    if (s.ap) ap += s.ap;
    if (s.asPercent) asPercentBonus += s.asPercent;
    if (s.armor) armor += s.armor;
    if (s.mr) mr += s.mr;
    if (s.attackRange) attackRange += s.attackRange;
    if (s.critChance) critChance += s.critChance;
    if (s.critDamage) critMultiplier += s.critDamage;
    if (s.omnivamp) omnivamp += s.omnivamp;
    if (s.damageAmp) damageAmp += s.damageAmp;
    if (s.durability) durability += s.durability;
    if (s.startMana) itemStartMana += s.startMana;
    if (def.passive) {
      passives.add(def.passive);
      if (def.passive === 'blue_buff') {
        maxMana = Math.max(20, maxMana - 10);
      }
      if (def.passive === 'spell_crit') {
        skillCanCrit = true;
      }
    }
  }

  // 2. Apply active team & trait-holder synergies (including traits granted by equipped Origin Emblems!)
  const effectiveTraits = getUnitEffectiveTraits(config.traits, items);
  for (const syn of activeSynergies) {
    if (!syn.bonus) continue;
    const applies = syn.bonus.teamWide || effectiveTraits.includes(syn.traitId);
    if (!applies) continue;
    const b = syn.bonus;
    if (b.flatHp) maxHp += b.flatHp;
    if (b.hpPercent) hpPercentBonus += b.hpPercent;
    if (b.flatAd) ad += b.flatAd;
    if (b.flatAp) ap += b.flatAp;
    if (b.asPercent) asPercentBonus += b.asPercent;
    if (b.flatArmor) armor += b.flatArmor;
    if (b.flatMr) mr += b.flatMr;
    if (b.critChance) critChance += b.critChance;
    if (b.critDamage) critMultiplier += b.critDamage;
    if (b.omnivamp) omnivamp += b.omnivamp;
    if (b.damageAmp) damageAmp += b.damageAmp;
    if (b.durability) durability += b.durability;
    if (b.startMana) traitStartMana += b.startMana;
    if (b.manaReduction) manaCostReduction += b.manaReduction;
    if (b.spellCrit) skillCanCrit = true;
  }

  if (hpPercentBonus > 0) {
    maxHp = Math.round(maxHp * (1 + hpPercentBonus));
  }
  if (manaCostReduction > 0) {
    // Cap trait mana-cost reduction at 25% so units still need attacks/hits before casting
    maxMana = Math.max(30, Math.round(maxMana * (1 - Math.min(0.25, manaCostReduction))));
  }

  // Authentic TFT Mana-Start Rule:
  // Base + Trait starting mana is capped at 60% of maxMana (even with prismatic traits, NEVER full-mana open without mana items!),
  // while mana-start items (Blue Buff, Protector's Vow, Tear, Shojin, etc.) stack on top freely up to maxMana!
  const nonItemManaCap = Math.max(Math.min(baseStartMana, maxMana - 10), Math.floor(maxMana * 0.6));
  const cappedBaseAndTraitMana = Math.min(nonItemManaCap, baseStartMana + traitStartMana);
  const startMana = Math.min(maxMana, cappedBaseAndTraitMana + itemStartMana);

  // Authentic TFT / 《金铲铲之战》 Crit-Overcap Conversion:
  // Every 1% Critical Strike Chance above 100% converts into +0.5% Critical Strike Damage!
  if (critChance > 1.0) {
    const overcap = critChance - 1.0;
    critMultiplier = Number((critMultiplier + overcap * 0.5).toFixed(3));
    critChance = 1.0;
  }

  const finalAs = Math.min(5.0, Number((base.attackSpeed * (1 + asPercentBonus)).toFixed(2)));
  return {
    maxHp,
    maxMana,
    startMana: Math.min(maxMana, startMana),
    ad,
    ap,
    as: finalAs,
    armor,
    mr,
    attackRange,
    critChance,
    critMultiplier,
    omnivamp: Math.min(0.85, omnivamp),
    damageAmp,
    durability: Math.min(0.65, durability),
    skillCanCrit,
    skillStarMult: p3 ? p3.skillMult : STAR_SKILL_MULT[star],
    passives,
  };
}

/**
 * Computes exact live scaled skill numbers for Hero Inspector & Combat Engine!
 * Mirrors TFT/《金铲铲之战》: Physical skills scale with AD + AP/Star; Magic skills scale with AP * Star;
 * Shields & Heals scale directly with AP * Star; all damage scales with Damage Amp!
 */
export function computeLiveSkillNumbers(
  config: UnitConfig,
  star: 1 | 2 | 3,
  ad: number,
  ap: number,
  damageAmp = 0,
): {
  damageType: 'physical' | 'magic' | 'true' | 'utility';
  estimatedDamage: number;
  estimatedShield: number;
  estimatedHeal: number;
  /** Authentic TFT AD scaling percentage for the current star level (e.g. 210 => 210% 攻击力) */
  adScalePct: number;
  /** Authentic TFT AP scaling percentage for the current star level (e.g. 320 => 320% 法强) */
  apScalePct: number;
  /** Authentic TFT Shield AP scaling percentage for the current star level */
  shieldApPct: number;
  /** Authentic TFT Heal AP scaling percentage for the current star level */
  healApPct: number;
  /** 1★ / 2★ / 3★ scaling preview strings (e.g. [210, 315, 495]) */
  starDamageTiers: [number, number, number];
  starShieldTiers: [number, number, number];
  starHealTiers: [number, number, number];
} {
  const sk = config.skill;
  if (!sk) {
    return {
      damageType: 'utility',
      estimatedDamage: 0,
      estimatedShield: 0,
      estimatedHeal: 0,
      adScalePct: 0,
      apScalePct: 0,
      shieldApPct: 0,
      healApPct: 0,
      starDamageTiers: [0, 0, 0],
      starShieldTiers: [0, 0, 0],
      starHealTiers: [0, 0, 0],
    };
  }
  const starMultFor = (s: 1 | 2 | 3) => (s === 3 ? getThreeStarProfile(config.cost).skillMult : STAR_SKILL_MULT[s]);
  const adRatioFor = (s: 1 | 2 | 3) =>
    s === 3
      ? config.cost >= 5
        ? 1.45
        : config.cost === 4
          ? 1.25
          : 1.12
      : s === 2
        ? 1.05
        : 1.0;

  const starMult = starMultFor(star);
  const apRatio = ap / 100;
  const ampMult = 1 + damageAmp;

  const isPhys =
    sk.damageType === 'physical' ||
    (!sk.damageType &&
      (config.role === 'marksman' || config.role === 'warrior' || config.role === 'assassin'));
  const isTrue = sk.damageType === 'true';
  const damageType: 'physical' | 'magic' | 'true' | 'utility' =
    sk.damageType ?? (sk.damageMultiplier <= 0 && sk.bonusDamage <= 0 ? 'utility' : isPhys ? 'physical' : 'magic');

  const adSkillStarRatio = adRatioFor(star);

  let rawDmg = 0;
  let adScalePct = 0;
  let apScalePct = 0;
  if (sk.damageMultiplier > 0 || sk.bonusDamage > 0) {
    if (isPhys || isTrue) {
      adScalePct = Math.round(sk.damageMultiplier * adSkillStarRatio * 100);
      apScalePct = Math.round(sk.bonusDamage * starMult);
      rawDmg = (ad * sk.damageMultiplier * adSkillStarRatio + sk.bonusDamage * starMult * apRatio) * ampMult;
    } else {
      // Magic-primary: pure AP * Star * DamageAmp scaling (fallback to AD only if bonusDamage === 0)
      if (sk.bonusDamage > 0) {
        apScalePct = Math.round(sk.bonusDamage * starMult);
        rawDmg = sk.bonusDamage * starMult * apRatio * ampMult;
      } else {
        adScalePct = Math.round(sk.damageMultiplier * adSkillStarRatio * 100);
        rawDmg = ad * sk.damageMultiplier * adSkillStarRatio * apRatio * ampMult;
      }
    }
  }

  const shieldApPct = sk.shieldAmount ? Math.round(sk.shieldAmount * starMult) : 0;
  const healApPct = sk.healAmount ? Math.round(sk.healAmount * starMult) : 0;
  const estimatedShield = sk.shieldAmount ? Math.round(sk.shieldAmount * starMult * apRatio) : 0;
  const estimatedHeal = sk.healAmount ? Math.round(sk.healAmount * starMult * apRatio) : 0;

  // Star tier preview values (mirrors TFT/金铲铲 1★/2★/3★ bracket notation)
  const tierVal = (s: 1 | 2 | 3) => {
    const sm = starMultFor(s);
    const ar = adRatioFor(s);
    if (isPhys || isTrue) return Math.round(sk.damageMultiplier * ar * 100);
    return sk.bonusDamage > 0 ? Math.round(sk.bonusDamage * sm) : Math.round(sk.damageMultiplier * ar * 100);
  };
  const starDamageTiers: [number, number, number] =
    sk.damageMultiplier > 0 || sk.bonusDamage > 0 ? [tierVal(1), tierVal(2), tierVal(3)] : [0, 0, 0];
  const starShieldTiers: [number, number, number] = sk.shieldAmount
    ? [Math.round(sk.shieldAmount * starMultFor(1)), Math.round(sk.shieldAmount * starMultFor(2)), Math.round(sk.shieldAmount * starMultFor(3))]
    : [0, 0, 0];
  const starHealTiers: [number, number, number] = sk.healAmount
    ? [Math.round(sk.healAmount * starMultFor(1)), Math.round(sk.healAmount * starMultFor(2)), Math.round(sk.healAmount * starMultFor(3))]
    : [0, 0, 0];

  return {
    damageType,
    estimatedDamage: Math.round(rawDmg),
    estimatedShield,
    estimatedHeal,
    adScalePct,
    apScalePct,
    shieldApPct,
    healApPct,
    starDamageTiers,
    starShieldTiers,
    starHealTiers,
  };
}
