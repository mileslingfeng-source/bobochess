import type { ItemId } from './items';

export type AugmentTier = 'silver' | 'gold' | 'prismatic';

export type AugmentId =
  // Economy Augments
  | 'rich_get_richer'
  | 'level_up'
  | 'high_end_shopping'
  | 'golden_ticket'
  | 'afk_windfall'
  | 'hustler_xp'
  // Item Augments
  | 'pandoras_items'
  | 'component_grab_bag'
  | 'completed_anvil'
  | 'buried_treasures'
  | 'thieves_guild'
  // Combat Augments
  | 'celestial_blessing'
  | 'jeweled_lotus'
  | 'cybernetic_implants'
  | 'ascension'
  | 'featherweights'
  | 'thrill_of_the_hunt'
  | 'stand_united'
  | 'harmacist_shield'
  // Special / Population Augments
  | 'new_recruit'
  | 'march_of_progress'
  // 9 Additional Iconic TFT / 《星穹弈境》 Augments (Total = 30!)
  | 'trade_sector'
  | 'tiny_titans'
  | 'metabolic_accelerator'
  | 'tons_of_stats'
  | 'first_aid_kit'
  | 'tacticians_crown_aug'
  | 'prismatic_ticket'
  | 'radiant_relics'
  | 'golden_egg'
  // 2 Authentic Trait-Chase Emblem Augments (纹章之书 / 羁绊之冕 — 冲击9/10人口大羁绊!)
  | 'tome_of_traits'
  | 'duplicator_cache'
  | 'prismatic_emblem_crown';

export interface AugmentDef {
  id: AugmentId;
  name: string;
  tier: AugmentTier;
  icon: string;
  category: 'economy' | 'items' | 'combat' | 'special';
  description: string;
  immediateGold?: number;
  immediateXp?: number;
  immediateComponents?: number;
  immediateItems?: ItemId[];
  immediateCompletedItems?: number;
  immediateArtifacts?: number;
  immediateRadiants?: number;
  immediateEmblemTomes?: number;
  /** 立即获得英雄复制器数量（金色复制器，任意费用英雄可克隆） */
  immediateDuplicators?: number;
  /** 立即获得次级英雄复制器数量（仅 1–3 费英雄可克隆） */
  immediateLesserDuplicators?: number;
  immediatePlayerHp?: number;
  roundPlayerHeal?: number;
  freeRerollsPerRound?: number;
  bonusMaxInterest?: number;
  bonusPopulation?: number;
  shopOddsLevelOffset?: number;
  freeRerollChance?: number;
  bonusXpPerBuy?: number;
  passiveXpPerRound?: number;
  teamOmnivampBonus?: number;
  teamCritChanceBonus?: number;
  teamCritMultBonus?: number;
  teamFlatHp?: number;
  teamFlatAd?: number;
  teamFlatAp?: number;
  teamFlatArmorMr?: number;
  teamAsBonus?: number;
  teamStartMana?: number;
  teamDamageAmp?: number;
  cyberHpBonus?: number;
  cyberAdBonus?: number;
  ascensionDamageMult?: number;
  featherweightAsBonus?: number;
  killHealAmount?: number;
  standUnitedPerTrait?: number;
  startShieldAmount?: number;
  pandorasReforge?: boolean;
}

export const AUGMENT_DEFINITIONS: Record<AugmentId, AugmentDef> = {
  // === SILVER TIER (白银星能) ===
  afk_windfall: {
    id: 'afk_windfall',
    name: '意外之财',
    tier: 'silver',
    icon: '💰',
    category: 'economy',
    description: '立即获得 14 金币，快速拉升利息或抢人口节奏。',
    immediateGold: 14,
  },
  component_grab_bag: {
    id: 'component_grab_bag',
    name: '散件百宝袋',
    tier: 'silver',
    icon: '🎒',
    category: 'items',
    description: '立即获得 2 件随机基础散件装备与 2 金币。',
    immediateComponents: 2,
    immediateGold: 2,
  },
  pandoras_items: {
    id: 'pandoras_items',
    name: '星变百宝匣',
    tier: 'silver',
    icon: '🎲',
    category: 'items',
    description: '立即获得 1 件随机散件；每回合备战开始时，装备栏中的散件、星穹铸铲/星穹秘釜、成装、三冠冕、星锻神器、光明武器与转职纹章均会同阶随机变化为另一件装备！',
    immediateComponents: 1,
    pandorasReforge: true,
  },
  featherweights: {
    id: 'featherweights',
    name: '轻骑迅风',
    tier: 'silver',
    icon: '🪶',
    category: 'combat',
    description: '你的 1 费与 2 费低费英雄获得 +32% 攻击速度加成。',
    featherweightAsBonus: 0.32,
  },
  cybernetic_implants: {
    id: 'cybernetic_implants',
    name: '星能义体植入',
    tier: 'silver',
    icon: '🦾',
    category: 'combat',
    description: '所有携带至少 1 件装备的己方英雄获得 +220 最大生命值与 +24 攻击力。',
    cyberHpBonus: 220,
    cyberAdBonus: 24,
  },
  thrill_of_the_hunt: {
    id: 'thrill_of_the_hunt',
    name: '猎魂生息',
    tier: 'silver',
    icon: '🩸',
    category: 'combat',
    description: '己方英雄每参与击杀一名敌人，立即回复 320 点生命值。',
    killHealAmount: 320,
  },
  hustler_xp: {
    id: 'hustler_xp',
    name: '快速成长',
    tier: 'silver',
    icon: '📈',
    category: 'economy',
    description: '立即获得 8 点经验值与 4 金币，抢占高费卡先机。',
    immediateXp: 8,
    immediateGold: 4,
  },

  // === GOLD TIER (黄金星能) ===
  rich_get_richer: {
    id: 'rich_get_richer',
    name: '复利星库',
    tier: 'gold',
    icon: '🏦',
    category: 'economy',
    description: '立即获得 12 金币，且你的最大利息上限提升至 7 金币（存 70 金吃满息）！',
    immediateGold: 12,
    bonusMaxInterest: 2,
  },
  completed_anvil: {
    id: 'completed_anvil',
    name: '星锻便携神炉',
    tier: 'gold',
    icon: '🔨',
    category: 'items',
    description: '立即开启星穹神炉，获得 1 件强力【星锻神器】并附赠 4 金币！',
    immediateArtifacts: 1,
    immediateGold: 4,
  },
  buried_treasures: {
    id: 'buried_treasures',
    name: '地下宝藏',
    tier: 'gold',
    icon: '💎',
    category: 'items',
    description: '立即获得 3 件随机基础散件装备，轻松合出核心三神装！',
    immediateComponents: 3,
  },
  celestial_blessing: {
    id: 'celestial_blessing',
    name: '星界赐福',
    tier: 'gold',
    icon: '🌟',
    category: 'combat',
    description: '己方全体英雄获得 +18% 全能吸血，续航拉满！',
    teamOmnivampBonus: 0.18,
  },
  jeweled_lotus: {
    id: 'jeweled_lotus',
    name: '璀璨星莲',
    tier: 'gold',
    icon: '💠',
    category: 'combat',
    description: '己方全体英雄获得 +30% 暴击几率与 +25% 暴击伤害！',
    teamCritChanceBonus: 0.3,
    teamCritMultBonus: 0.25,
  },
  ascension: {
    id: 'ascension',
    name: '星穹决战',
    tier: 'gold',
    icon: '☀️',
    category: 'combat',
    description: '战斗进行 10 秒后，己方全体存活英雄造成的所有伤害提升 +45%！',
    ascensionDamageMult: 0.45,
  },
  stand_united: {
    id: 'stand_united',
    name: '星阵共鸣',
    tier: 'gold',
    icon: '🤝',
    category: 'combat',
    description: '每激活 1 个羁绊，己方全体英雄额外获得 +18 攻击力与 +18% 法术强度！',
    standUnitedPerTrait: 18,
  },
  harmacist_shield: {
    id: 'harmacist_shield',
    name: '开局圣盾',
    tier: 'gold',
    icon: '🛡️',
    category: 'combat',
    description: '每场战斗开始时，己方全体英雄获得 320 点开局护盾！',
    startShieldAmount: 320,
  },

  // === PRISMATIC TIER (炫彩棱彩星能) ===
  new_recruit: {
    id: 'new_recruit',
    name: '新人入队',
    tier: 'prismatic',
    icon: '👑',
    category: 'special',
    description: '你的最大可上阵人口永久 +1（可突破当前等级上限多上 1 位英雄），并附赠 6 金币！',
    bonusPopulation: 1,
    immediateGold: 6,
  },
  level_up: {
    id: 'level_up',
    name: '速升殿堂',
    tier: 'prismatic',
    icon: '🚀',
    category: 'economy',
    description: '立即获得 12 点经验值；此后每次购买经验值额外多获得 +3 XP！',
    immediateXp: 12,
    bonusXpPerBuy: 3,
  },
  high_end_shopping: {
    id: 'high_end_shopping',
    name: '高阶星市',
    tier: 'prismatic',
    icon: '✨',
    category: 'economy',
    description: '你的商店始终按照「当前等级 +1」的概率刷新高费英雄（提前嫖 4/5 费卡），并赠 8 金！',
    shopOddsLevelOffset: 1,
    immediateGold: 8,
  },
  golden_ticket: {
    id: 'golden_ticket',
    name: '流金刷新券',
    tier: 'prismatic',
    icon: '🎫',
    category: 'economy',
    description: '每次刷新商店有 40% 几率免费返还刷新费用！追三星神技！',
    freeRerollChance: 0.4,
    immediateGold: 4,
  },
  thieves_guild: {
    id: 'thieves_guild',
    name: '神装宝库',
    tier: 'prismatic',
    icon: '⚔️',
    category: 'items',
    description: '立即获得 2 件随机成品大件装备 + 1 件基础散件！战力瞬间起飞！',
    immediateCompletedItems: 2,
    immediateComponents: 1,
  },
  march_of_progress: {
    id: 'march_of_progress',
    name: '星途疾行',
    tier: 'prismatic',
    icon: '🌠',
    category: 'special',
    description: '立即获得 8 经验与 6 金币；此后每回合额外自动获得 +3 经验值！',
    immediateXp: 8,
    immediateGold: 6,
    passiveXpPerRound: 3,
  },
  trade_sector: {
    id: 'trade_sector',
    name: '特惠刷牌区',
    tier: 'silver',
    icon: '🔄',
    category: 'economy',
    description: '立即获得 4 金币；此后每回合备战阶段获得 1 次免费刷新商店机会！',
    immediateGold: 4,
    freeRerollsPerRound: 1,
  },
  tiny_titans: {
    id: 'tiny_titans',
    name: '星灵大庇护',
    tier: 'silver',
    icon: '💖',
    category: 'special',
    description: '你的小小英雄立即回复 +30 点生命值（可突破 100 上限）并附赠 4 金币！',
    immediatePlayerHp: 30,
    immediateGold: 4,
  },
  first_aid_kit: {
    id: 'first_aid_kit',
    name: '圣泉急救箱',
    tier: 'silver',
    icon: '💚',
    category: 'combat',
    description: '己方全体英雄获得 +10% 全能吸血与 +140 开局护盾！',
    teamOmnivampBonus: 0.1,
    startShieldAmount: 140,
  },
  metabolic_accelerator: {
    id: 'metabolic_accelerator',
    name: '生机加速核',
    tier: 'gold',
    icon: '⚡',
    category: 'special',
    description: '你的小小英雄立即回复 +10 血，且此后每回合结束额外回复 +2 点生命值！',
    immediatePlayerHp: 10,
    roundPlayerHeal: 2,
  },
  tons_of_stats: {
    id: 'tons_of_stats',
    name: '全能星穹赐福',
    tier: 'gold',
    icon: '💫',
    category: 'combat',
    description: '己方全体英雄获得：+90生命、+10攻击、+10法强、+10%攻速、+10双抗与 +10初始法力！',
    teamFlatHp: 90,
    teamFlatAd: 10,
    teamFlatAp: 10,
    teamAsBonus: 0.1,
    teamFlatArmorMr: 10,
    teamStartMana: 10,
  },
  tacticians_crown_aug: {
    id: 'tacticians_crown_aug',
    name: '星穹铸铲冠冕',
    tier: 'prismatic',
    icon: '🏆',
    category: 'special',
    description: '立即获得 1 件传说【星穹铸铲冠冕】放入装备栏（最大可上阵人口 +1，且战斗胜利有 10% 几率掉落 1 金币），并附赠 2 件基础散件与 8 金币！',
    immediateItems: ['tacticians_crown'],
    immediateComponents: 2,
    immediateGold: 8,
  },
  prismatic_ticket: {
    id: 'prismatic_ticket',
    name: '棱彩刷新券',
    tier: 'prismatic',
    icon: '🎟️',
    category: 'economy',
    description: '每次刷新商店有 55% 几率返还全部刷新费，并立即获得 10 金币，疯狂追三星五费！',
    freeRerollChance: 0.55,
    immediateGold: 10,
  },
  radiant_relics: {
    id: 'radiant_relics',
    name: '光明武器库',
    tier: 'prismatic',
    icon: '🔆',
    category: 'items',
    description: '立即获得 1 件顶级【光明武器】与 1 件【星锻神器】，且己方全体伤害永久提升 +12%！',
    immediateRadiants: 1,
    immediateArtifacts: 1,
    teamDamageAmp: 0.12,
  },
  golden_egg: {
    id: 'golden_egg',
    name: '星穹金卵',
    tier: 'prismatic',
    icon: '🥚',
    category: 'economy',
    description: '立即破壳获得 24 金币 + 1 件【光明武器】 + 1 件随机散件，一举奠定经济霸权！',
    immediateGold: 24,
    immediateRadiants: 1,
    immediateComponents: 1,
  },
  tome_of_traits: {
    id: 'tome_of_traits',
    name: '纹章之书',
    tier: 'gold',
    icon: '📖',
    category: 'items',
    description: '立即开启 1 本【阵营纹章之书】（4选1自选阵营转职纹章，优先匹配当前已激活羁绊）并附赠 4 金币！',
    immediateEmblemTomes: 1,
    immediateGold: 4,
  },
  duplicator_cache: {
    id: 'duplicator_cache',
    name: '复制器宝库',
    tier: 'gold',
    icon: '🧬',
    category: 'items',
    description: '立即获得 1 枚【英雄复制器】（任意 1–5 费英雄均可克隆 1 张 1★ 拷贝）与 1 枚【次级英雄复制器】+ 4 金币，三星四费/五费的起飞门票！',
    immediateDuplicators: 1,
    immediateLesserDuplicators: 1,
    immediateGold: 4,
  },
  prismatic_emblem_crown: {
    id: 'prismatic_emblem_crown',
    name: '羁绊之冕·双纹章',
    tier: 'prismatic',
    icon: '👑',
    category: 'special',
    description: '冲击 9/10 人口棱彩大羁绊！立即获得 1 个随机活跃阵营纹章 + 开启 1 本【阵营纹章之书】+ 人口上限 +1！',
    immediateEmblemTomes: 2,
    bonusPopulation: 1,
    immediateGold: 6,
  },
};

export const ALL_AUGMENTS: AugmentDef[] = Object.values(AUGMENT_DEFINITIONS);

/**
 * Stages where Hextech Augments trigger in 《星穹弈境 / 星穹弈境》:
 * - Round index 3 = 2-1 (Silver/Gold)
 * - Round index 11 = 3-2 (Gold/Prismatic)
 * - Round index 18 = 4-2 (Gold/Prismatic)
 * When `matchSeed` is provided, ALL 8 players in the same lobby receive the EXACT SAME fair tier!
 */
export function getAugmentTierForRound(roundIndex: number, matchSeed?: number): AugmentTier | null {
  const sample =
    typeof matchSeed === 'number'
      ? (Math.imul(matchSeed ^ (roundIndex * 2654435761), 2246822519) >>> 0) / 4294967296
      : Math.random();
  if (roundIndex === 3) return sample < 0.55 ? 'silver' : 'gold'; // 2-1
  if (roundIndex === 11) return sample < 0.6 ? 'gold' : 'prismatic'; // 3-2
  if (roundIndex === 18) return sample < 0.45 ? 'gold' : 'prismatic'; // 4-2
  return null;
}

export function rollAugmentChoices(
  tier: AugmentTier,
  alreadyOwned: AugmentId[],
  excludeIds: AugmentId[] = [],
  count = 3,
): AugmentDef[] {
  const blocked = new Set<AugmentId>([...alreadyOwned, ...excludeIds]);
  const primaryPool = ALL_AUGMENTS.filter((a) => a.tier === tier && !blocked.has(a.id));
  const fallbackPool = ALL_AUGMENTS.filter((a) => !blocked.has(a.id));
  const pool = primaryPool.length >= count ? [...primaryPool] : [...fallbackPool];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export interface AugmentModifiers {
  bonusMaxInterest: number;
  bonusPopulation: number;
  shopOddsLevelOffset: number;
  freeRerollChance: number;
  freeRerollsPerRound: number;
  roundPlayerHeal: number;
  bonusXpPerBuy: number;
  passiveXpPerRound: number;
  teamOmnivampBonus: number;
  teamCritChanceBonus: number;
  teamCritMultBonus: number;
  teamFlatHp: number;
  teamFlatAd: number;
  teamFlatAp: number;
  teamFlatArmorMr: number;
  teamAsBonus: number;
  teamStartMana: number;
  teamDamageAmp: number;
  cyberHpBonus: number;
  cyberAdBonus: number;
  ascensionDamageMult: number;
  featherweightAsBonus: number;
  killHealAmount: number;
  standUnitedPerTrait: number;
  startShieldAmount: number;
  pandorasReforge: boolean;
}

export function aggregateAugmentModifiers(ownedIds: AugmentId[]): AugmentModifiers {
  const mod: AugmentModifiers = {
    bonusMaxInterest: 0,
    bonusPopulation: 0,
    shopOddsLevelOffset: 0,
    freeRerollChance: 0,
    freeRerollsPerRound: 0,
    roundPlayerHeal: 0,
    bonusXpPerBuy: 0,
    passiveXpPerRound: 0,
    teamOmnivampBonus: 0,
    teamCritChanceBonus: 0,
    teamCritMultBonus: 0,
    teamFlatHp: 0,
    teamFlatAd: 0,
    teamFlatAp: 0,
    teamFlatArmorMr: 0,
    teamAsBonus: 0,
    teamStartMana: 0,
    teamDamageAmp: 0,
    cyberHpBonus: 0,
    cyberAdBonus: 0,
    ascensionDamageMult: 0,
    featherweightAsBonus: 0,
    killHealAmount: 0,
    standUnitedPerTrait: 0,
    startShieldAmount: 0,
    pandorasReforge: false,
  };
  for (const id of ownedIds) {
    const def = AUGMENT_DEFINITIONS[id];
    if (!def) continue;
    mod.bonusMaxInterest += def.bonusMaxInterest ?? 0;
    mod.bonusPopulation += def.bonusPopulation ?? 0;
    mod.shopOddsLevelOffset += def.shopOddsLevelOffset ?? 0;
    mod.freeRerollChance = Math.min(0.85, mod.freeRerollChance + (def.freeRerollChance ?? 0));
    mod.freeRerollsPerRound += def.freeRerollsPerRound ?? 0;
    mod.roundPlayerHeal += def.roundPlayerHeal ?? 0;
    mod.bonusXpPerBuy += def.bonusXpPerBuy ?? 0;
    mod.passiveXpPerRound += def.passiveXpPerRound ?? 0;
    mod.teamOmnivampBonus += def.teamOmnivampBonus ?? 0;
    mod.teamCritChanceBonus += def.teamCritChanceBonus ?? 0;
    mod.teamCritMultBonus += def.teamCritMultBonus ?? 0;
    mod.teamFlatHp += def.teamFlatHp ?? 0;
    mod.teamFlatAd += def.teamFlatAd ?? 0;
    mod.teamFlatAp += def.teamFlatAp ?? 0;
    mod.teamFlatArmorMr += def.teamFlatArmorMr ?? 0;
    mod.teamAsBonus += def.teamAsBonus ?? 0;
    mod.teamStartMana += def.teamStartMana ?? 0;
    mod.teamDamageAmp += def.teamDamageAmp ?? 0;
    mod.cyberHpBonus += def.cyberHpBonus ?? 0;
    mod.cyberAdBonus += def.cyberAdBonus ?? 0;
    mod.ascensionDamageMult += def.ascensionDamageMult ?? 0;
    mod.featherweightAsBonus += def.featherweightAsBonus ?? 0;
    mod.killHealAmount += def.killHealAmount ?? 0;
    mod.standUnitedPerTrait += def.standUnitedPerTrait ?? 0;
    mod.startShieldAmount += def.startShieldAmount ?? 0;
    if (def.pandorasReforge) mod.pandorasReforge = true;
  }
  return mod;
}

export type PandoraItemTier =
  | 'component'
  | 'special_component'
  | 'combined'
  | 'tactician'
  | 'artifact'
  | 'radiant'
  | 'emblem';

/**
 * Authentic TFT / 《星穹弈境》 Pandora's Items (星变百宝匣的装备):
 * Reforges ALL items on the item bench (Components, Spatula↔Frying Pan, Combined, Tactician's Crowns,
 * Starforge Artifacts, Radiant Weapons & Trait Emblems) into a DIFFERENT random item of the EXACT SAME tier every prep round!
 */
export function reforgeItemsForPandora(
  inventory: ItemId[],
  getTierFn: (id: ItemId) => PandoraItemTier | null,
  rollByTierFn: (tier: PandoraItemTier) => ItemId,
): number {
  let count = 0;
  for (let i = 0; i < inventory.length; i++) {
    const prev = inventory[i];
    const tier = getTierFn(prev);
    if (!tier) continue;
    let next = rollByTierFn(tier);
    for (let attempt = 0; attempt < 8 && next === prev; attempt++) {
      next = rollByTierFn(tier);
    }
    inventory[i] = next;
    count++;
  }
  return count;
}

export function reforgeComponentsForPandora(
  inventory: ItemId[],
  isComponentFn: (id: ItemId) => boolean,
  randomComponentFn: () => ItemId,
): number {
  return reforgeItemsForPandora(
    inventory,
    (id) => (isComponentFn(id) ? 'component' : null),
    () => randomComponentFn(),
  );
}
