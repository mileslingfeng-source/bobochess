/**
 * Authentic 《星穹弈境 / 星穹弈境》 High-Impact Origins (阵营) & Classes (职业) Synergies!
 * Features transformative chase mechanics:
 * - 星灵秘族 (Yordle): Free Yordle summon every round + 5-piece endgame 5-cost summon (3★ 5-cost dream!)
 * - 圣穹光庭 (Demacia): Grants temporary Radiant Weapons (光明武器) to strongest Demacia Elites!
 * - 极霜北境 (Freljord): Battlefield-wide Frost Storm true damage & armor/MR shred at 5s!
 * - 机巧城邦 (Piltover): Hextech T-Hex gold printing + loss-streak comeback Artifact cashout!
 * - 鎏金沙海 (Shurima): Sun Disc Ascension mid-combat heal + massive amp!
 * - 虚空 (Void): Bonus True Damage shredding tanks!
 * - 幽冥古境 / 斗士 / 刺客 / 法师 / 挑战者 / 裁决使 etc. all deliver real game-changing power spikes!
 */

export type TraitId =
  // 12 Origins (阵营)
  | 'freljord'
  | 'demacia'
  | 'noxus'
  | 'ionia'
  | 'targon'
  | 'zaun'
  | 'yordle'
  | 'darkin'
  | 'piltover'
  | 'shadow_isles'
  | 'void'
  | 'shurima'
  // 11 Classes (职业)
  | 'warden'
  | 'berserker'
  | 'marksman'
  | 'sorcerer'
  | 'assassin'
  | 'mystic'
  | 'gunner'
  | 'brawler'
  | 'invoker'
  | 'slayer'
  | 'challenger';

export type SynergyTierStyle = 'inactive' | 'bronze' | 'silver' | 'gold' | 'prismatic';

export interface SynergyBonus {
  flatHp?: number;
  hpPercent?: number; // e.g. 0.3 => +30% Max HP
  flatAd?: number;
  flatAp?: number; // percentage points, e.g. 25 => +25 AP
  asPercent?: number; // e.g. 0.25 => +25% attack speed
  flatArmor?: number;
  flatMr?: number;
  critChance?: number;
  critDamage?: number;
  omnivamp?: number;
  damageAmp?: number; // e.g. 0.2 => +20% damage amp
  durability?: number; // e.g. 0.12 => 12% damage reduction
  startMana?: number;
  manaReduction?: number; // e.g. 0.25 => -25% max mana
  spellCrit?: boolean; // enables skill crits!
  startShieldPercent?: number; // e.g. 0.25 => 25% maxHp shield at combat start
  roundFreeYordle?: number; // Yordle: summon N free Yordles every prep!
  yordleAscended5Cost?: boolean; // Yordle 5: summons 5-cost legendary when a 3★ Yordle is owned!
  demaciaRadiantCount?: number; // Demacia: grants N Elites a combat Radiant Weapon!
  freljordStormPercent?: number; // Freljord: 5s frost storm dealing % maxHp true damage!
  shurimaAscendBonus?: number; // Shurima: 6s Sun Disc heal & damage amp!
  piltoverGoldPerRound?: number; // Piltover: passive hextech gold income + cashout!
  piltoverThexTier?: 1 | 2 | 3; // Piltover (2/4/6): Persistent equipable 3D Mech T-Hex (1★ -> 2★ -> 3★ Apex!)
  voidTrueDamageRatio?: number; // Void: bonus true damage % on hits/skills!
  voidBossTier?: 1 | 2 | 3 | 4; // Void (2/4/6/8): Combat-triggered 4-stage evolving Void Boss (Remora -> Herald -> Baron -> Overlord Baron!)
  teamWide?: boolean;
}

export interface SynergyBreakpoint {
  minUnits: number;
  style: SynergyTierStyle;
  summary: string;
  bonus: SynergyBonus;
}

export interface TraitDefinition {
  id: TraitId;
  name: string;
  category: 'origin' | 'class';
  icon: string;
  description: string;
  breakpoints: SynergyBreakpoint[];
}

export const TRAIT_DEFINITIONS: Record<TraitId, TraitDefinition> = {
  yordle: {
    id: 'yordle',
    name: '星灵秘族',
    category: 'origin',
    icon: '🍄',
    description:
      '【经典追三神羁绊 · 双隐藏5费限定】星灵秘族享有攻速与减蓝耗；激活(3/5/7)每回合免费召唤未满3★的商店星灵秘族；当商店星灵全员3★后，不再产出普通5费卡，而是限定产出隐藏5费弈子：(3/5)星灵每回合召唤 1 张【潮汐海灵·潮灵·菲泽】，达成【7星灵】额外激活第二张隐藏5费【星灵大王·星魔·维格】！',
    breakpoints: [
      {
        minUnits: 3,
        style: 'silver',
        summary: '每回合召1名未满3★星灵（全员3★后每回合限定召 1 张隐藏5费【潮灵·菲泽】） · -10%蓝耗 +28%攻速',
        bonus: { asPercent: 0.28, startMana: 10, manaReduction: 0.1, roundFreeYordle: 1, teamWide: false },
      },
      {
        minUnits: 5,
        style: 'gold',
        summary: '每回合召2名未满3★星灵（全员3★后每回合限定召 1 张隐藏5费【潮灵·菲泽】） · -22%蓝耗 +52%攻速 +28%增伤',
        bonus: {
          asPercent: 0.52,
          flatAp: 30,
          manaReduction: 0.22,
          damageAmp: 0.28,
          roundFreeYordle: 2,
          yordleAscended5Cost: true,
          teamWide: false,
        },
      },
      {
        minUnits: 7,
        style: 'prismatic',
        summary: '【棱彩·7星灵狂欢】全队-30%蓝耗 +80%攻速 +65法强 +45%增伤 · 激活第二张隐藏5费【星灵大王·星魔·维格】（全员3★后每回合随机限定召 1 张未满3★的【潮灵·菲泽】或【星魔·维格】！）',
        bonus: {
          asPercent: 0.8,
          flatAp: 65,
          startMana: 35,
          manaReduction: 0.3,
          damageAmp: 0.45,
          roundFreeYordle: 2,
          yordleAscended5Cost: true,
          teamWide: true,
        },
      },
    ],
  },
  demacia: {
    id: 'demacia',
    name: '圣穹光庭',
    category: 'origin',
    icon: '⚜️',
    description:
      '【9人口棱彩大羁绊 · 全员光明神装】全队获高额双抗，最强圣穹光庭精锐开战免费获赐顶级【光明武器】！凑齐【9圣穹光庭】6名精锐同披光明神装，全队铜墙铁壁！',
    breakpoints: [
      {
        minUnits: 3,
        style: 'bronze',
        summary: '全队+22双抗 +12法强 · 1名精锐获赐光明神装',
        bonus: { flatArmor: 22, flatMr: 22, flatAp: 12, demaciaRadiantCount: 1, teamWide: true },
      },
      {
        minUnits: 5,
        style: 'silver',
        summary: '全队+45双抗 +24法强 +8%减伤 · 2名精锐获赐光明神装',
        bonus: { flatArmor: 45, flatMr: 45, flatAp: 24, durability: 0.08, demaciaRadiantCount: 2, teamWide: true },
      },
      {
        minUnits: 7,
        style: 'gold',
        summary: '全队+75双抗 +42法强 +15%减伤 · 4名精锐获赐光明神装',
        bonus: { flatArmor: 75, flatMr: 75, flatAp: 42, durability: 0.15, demaciaRadiantCount: 4, teamWide: true },
      },
      {
        minUnits: 9,
        style: 'prismatic',
        summary: '【棱彩·9圣穹光庭】全队+115双抗 +70法强 +24%减伤 +30%增伤 · 6名精锐全披光明神装！',
        bonus: {
          flatArmor: 115,
          flatMr: 115,
          flatAp: 70,
          damageAmp: 0.3,
          durability: 0.24,
          demaciaRadiantCount: 6,
          teamWide: true,
        },
      },
    ],
  },
  freljord: {
    id: 'freljord',
    name: '极霜北境',
    category: 'origin',
    icon: '❄️',
    description:
      '【极寒灭世风暴 · 8极霜北境棱彩】开战 5 秒降下全屏极寒风暴造成百分比最大生命真伤并破甲；借助纹章达成【8极霜北境】全队化身极寒战神，冰瀑瞬间撕裂敌阵！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+220血 +22双抗 · 5秒降下8%真伤极寒风暴',
        bonus: { flatHp: 220, flatArmor: 22, flatMr: 22, freljordStormPercent: 0.08, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'silver',
        summary: '+520血 +48双抗 +28法强 · 15%真伤风暴+破抗',
        bonus: { flatHp: 520, flatArmor: 48, flatMr: 48, flatAp: 28, durability: 0.08, freljordStormPercent: 0.15, teamWide: false },
      },
      {
        minUnits: 6,
        style: 'gold',
        summary: '全队+780血 +72双抗 +48法强 +14%减伤 · 22%真伤风暴+冰冻',
        bonus: { flatHp: 780, flatArmor: 72, flatMr: 72, flatAp: 48, durability: 0.14, freljordStormPercent: 0.22, teamWide: true },
      },
      {
        minUnits: 8,
        style: 'prismatic',
        summary: '【棱彩·8极霜北境】全队+1250血 +110双抗 +80法强 +22%减伤 · 30%最大生命极寒灭世风暴！',
        bonus: {
          flatHp: 1250,
          flatArmor: 110,
          flatMr: 110,
          flatAp: 80,
          damageAmp: 0.28,
          durability: 0.22,
          freljordStormPercent: 0.3,
          teamWide: true,
        },
      },
    ],
  },
  noxus: {
    id: 'noxus',
    name: '赤铁帝国',
    category: 'origin',
    icon: '🩸',
    description:
      '【9人口棱彩大羁绊 · 赤铁帝国帝国征服】获得巨额生命、双攻、吸血与伤害增幅；凑齐【9赤铁帝国】全员化身帝国征服之神，战力与收割能力傲视全场！',
    breakpoints: [
      {
        minUnits: 3,
        style: 'bronze',
        summary: '+260生命 +26物攻 +26法强 +10%增伤',
        bonus: { flatHp: 260, flatAd: 26, flatAp: 26, damageAmp: 0.1, teamWide: false },
      },
      {
        minUnits: 5,
        style: 'silver',
        summary: '+600生命 +55物攻 +55法强 +22%增伤 +14%吸血',
        bonus: { flatHp: 600, flatAd: 55, flatAp: 55, damageAmp: 0.22, omnivamp: 0.14, teamWide: false },
      },
      {
        minUnits: 7,
        style: 'gold',
        summary: '+980生命 +88物攻 +88法强 +36%增伤 +22%吸血',
        bonus: { flatHp: 980, flatAd: 88, flatAp: 88, damageAmp: 0.36, omnivamp: 0.22, teamWide: false },
      },
      {
        minUnits: 9,
        style: 'prismatic',
        summary: '【棱彩·9赤铁帝国】全队+1550生命 +125双攻 +56%增伤 +32%吸血 +16%减伤！',
        bonus: {
          flatHp: 1550,
          flatAd: 125,
          flatAp: 125,
          damageAmp: 0.56,
          omnivamp: 0.32,
          durability: 0.16,
          teamWide: true,
        },
      },
    ],
  },
  ionia: {
    id: 'ionia',
    name: '绯樱灵域',
    category: 'origin',
    icon: '🌸',
    description:
      '【10人口终极棱彩大羁绊 · 十绯樱灵域灵体飞升】拥有极高攻速、初始蓝、法强与吸血；10人口凑齐全部【10绯樱灵域】触发终极灵魄觉醒，全员攻速法强拉满毁天灭地！',
    breakpoints: [
      {
        minUnits: 3,
        style: 'bronze',
        summary: '+28%攻速 +20初始蓝 +10%增伤',
        bonus: { asPercent: 0.28, startMana: 20, damageAmp: 0.1, teamWide: false },
      },
      {
        minUnits: 6,
        style: 'silver',
        summary: '+64%攻速 +35初始蓝 +35法强 +24%增伤 +14%吸血',
        bonus: { asPercent: 0.64, startMana: 35, flatAp: 35, damageAmp: 0.24, omnivamp: 0.14, teamWide: false },
      },
      {
        minUnits: 9,
        style: 'gold',
        summary: '+105%攻速 +50初始蓝 +62法强 +40%增伤 +24%吸血',
        bonus: { asPercent: 1.05, startMana: 50, flatAp: 62, damageAmp: 0.4, omnivamp: 0.24, teamWide: false },
      },
      {
        minUnits: 10,
        style: 'prismatic',
        summary: '【10人口棱彩·十绯樱灵域】全队灵体飞升：+150%攻速 +95法强 +65初始蓝 +60%增伤 +34%吸血！',
        bonus: {
          asPercent: 1.5,
          startMana: 65,
          flatAp: 95,
          damageAmp: 0.6,
          omnivamp: 0.34,
          durability: 0.15,
          teamWide: true,
        },
      },
    ],
  },
  targon: {
    id: 'targon',
    name: '星陨圣峰',
    category: 'origin',
    icon: '🌟',
    description:
      '【星灵赐福 · 6星陨圣峰棱彩】全队获得高额全能吸血、法强、开局护盾与减伤；借助纹章达成【6星陨圣峰】全队永生星辉庇护！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '全队+16%吸血 +22法强 +10%减伤',
        bonus: { omnivamp: 0.16, flatAp: 22, durability: 0.1, teamWide: true },
      },
      {
        minUnits: 3,
        style: 'silver',
        summary: '全队+26%吸血 +40法强 +16%减伤 +15%护盾',
        bonus: { omnivamp: 0.26, flatAp: 40, durability: 0.16, startShieldPercent: 0.15, teamWide: true },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '全队+38%吸血 +65法强 +24%减伤 +28%护盾',
        bonus: { omnivamp: 0.38, flatAp: 65, durability: 0.24, startShieldPercent: 0.28, teamWide: true },
      },
      {
        minUnits: 6,
        style: 'prismatic',
        summary: '【棱彩·6星陨圣峰星界神谕】全队+56%吸血 +105法强 +34%减伤 +46%开局护盾 +30%增伤！',
        bonus: {
          omnivamp: 0.56,
          flatAp: 105,
          durability: 0.34,
          startShieldPercent: 0.46,
          damageAmp: 0.3,
          teamWide: true,
        },
      },
    ],
  },
  zaun: {
    id: 'zaun',
    name: '深渊炼城',
    category: 'origin',
    icon: '⚗️',
    description:
      '【炼金微光改件 · 7深渊炼城棱彩】深渊炼城英雄注射微光血清获得巨额生命、极速与吸血；5名原生深渊炼城即可达成黄金阶，搭配 2 枚深渊炼城纹章达成【7深渊炼城】全队微光超载狂暴！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+300生命 +32%攻速 +14%吸血',
        bonus: { flatHp: 300, asPercent: 0.32, omnivamp: 0.14, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'silver',
        summary: '+660生命 +65%攻速 +26%吸血 +20%增伤',
        bonus: { flatHp: 660, asPercent: 0.65, omnivamp: 0.26, damageAmp: 0.2, teamWide: false },
      },
      {
        minUnits: 5,
        style: 'gold',
        summary: '+1080生命 +102%攻速 +38%吸血 +36%增伤 +14%减伤',
        bonus: { flatHp: 1080, asPercent: 1.02, omnivamp: 0.38, damageAmp: 0.36, durability: 0.14, teamWide: false },
      },
      {
        minUnits: 7,
        style: 'prismatic',
        summary: '【棱彩·7深渊炼城微光超载】全队+1600生命 +145%攻速 +48%吸血 +52%增伤 +22%减伤！',
        bonus: {
          flatHp: 1600,
          asPercent: 1.45,
          omnivamp: 0.48,
          damageAmp: 0.52,
          durability: 0.22,
          teamWide: true,
        },
      },
    ],
  },
  darkin: {
    id: 'darkin',
    name: '星蚀古神',
    category: 'origin',
    icon: '😈',
    description:
      '【星蚀古神魔剑 · 5星蚀古神棱彩】星蚀古神武器赋予恐怖物攻、吸血与增减伤；借助纹章达成【5星蚀古神】全队血魔降世！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'silver',
        summary: '+44物攻 +26%全能吸血 +18%增伤 +12%减伤',
        bonus: { flatAd: 44, omnivamp: 0.26, damageAmp: 0.18, durability: 0.12, teamWide: false },
      },
      {
        minUnits: 3,
        style: 'gold',
        summary: '全队星蚀古神共鸣：+78物攻 +36%吸血 +32%增伤 +18%减伤',
        bonus: { flatAd: 78, omnivamp: 0.36, damageAmp: 0.32, durability: 0.18, teamWide: true },
      },
      {
        minUnits: 5,
        style: 'prismatic',
        summary: '【棱彩·5星蚀古神血魔天启】全队+135物攻 +50%全能吸血 +52%增伤 +26%减伤！',
        bonus: {
          flatAd: 135,
          omnivamp: 0.5,
          damageAmp: 0.52,
          durability: 0.26,
          teamWide: true,
        },
      },
    ],
  },
  piltover: {
    id: 'piltover',
    name: '机巧城邦',
    category: 'origin',
    icon: '🦖',
    description:
      '【常驻召唤·海克斯机械霸王龙 T-Hex · 5皮城棱彩】激活即召唤可穿装 0 人口机巧星穹巨龙！(2) 1★霸王龙 → (3) 2★终极战甲（3原生即可成型） → 【5机巧城邦】进化 3★灭世机甲霸王龙，每回合狂印 8 金+神器收菜！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'silver',
        summary: '常驻召唤 1★机巧星穹巨龙(可穿装备·0人口) · +26双攻 · 每回合+2金',
        bonus: { flatAd: 26, flatAp: 26, critChance: 0.2, piltoverGoldPerRound: 2, piltoverThexTier: 1, teamWide: false },
      },
      {
        minUnits: 3,
        style: 'gold',
        summary: '进化 2★终极机巧星穹巨龙 · +58双攻 +24%增伤 · 每回合+4金+神器收菜',
        bonus: { flatAd: 58, flatAp: 58, critChance: 0.35, damageAmp: 0.24, piltoverGoldPerRound: 4, piltoverThexTier: 2, teamWide: false },
      },
      {
        minUnits: 5,
        style: 'prismatic',
        summary: '【棱彩·5机巧城邦】进化 3★灭世机甲霸王龙！全队+95双攻 +45%暴击 +45%增伤 · 每回合+8金！',
        bonus: {
          flatAd: 95,
          flatAp: 95,
          critChance: 0.45,
          damageAmp: 0.45,
          durability: 0.16,
          piltoverGoldPerRound: 8,
          piltoverThexTier: 3,
          teamWide: true,
        },
      },
    ],
  },
  shadow_isles: {
    id: 'shadow_isles',
    name: '幽冥古境',
    category: 'origin',
    icon: '👻',
    description: '【幽魂护盾 · 6幽冥古境棱彩】开战即获巨额最大生命护盾、高初始蓝与全能吸血；达成【6幽冥古境】全队获得冥界不死护盾！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '开局25%生命护盾 +25初始蓝 +18%吸血',
        bonus: { startShieldPercent: 0.25, startMana: 25, omnivamp: 0.18, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '开局55%生命护盾 +45蓝 +35%吸血 +28%增伤 +320血',
        bonus: { startShieldPercent: 0.55, startMana: 45, omnivamp: 0.35, damageAmp: 0.28, flatHp: 320, teamWide: false },
      },
      {
        minUnits: 6,
        style: 'prismatic',
        summary: '【棱彩·6幽冥古境冥界降临】全队开局78%生命护盾 +65初始蓝 +48%吸血 +48%增伤 +750血！',
        bonus: {
          startShieldPercent: 0.78,
          startMana: 65,
          omnivamp: 0.48,
          damageAmp: 0.48,
          flatHp: 750,
          teamWide: true,
        },
      },
    ],
  },
  void: {
    id: 'void',
    name: '虚空',
    category: 'origin',
    icon: '🟣',
    description:
      '【经典 S9 6裂隙星蚀巨兽】战斗中撕裂虚空召唤专属 3D 虚空魔王：(2) 虚空巨虫 → (3) 裂隙冲锋巨兽 → (4) 至尊星蚀巨兽（4原生虚空即可召唤！）→ 【6虚空·棱彩】（4原生+2转职）灭世超进化星蚀巨兽降临，全队 45% 真实伤害！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '战斗降临 1阶【虚空巨虫】· +22法强 +18%攻速 · 14%真伤',
        bonus: { flatAp: 22, asPercent: 0.18, voidTrueDamageRatio: 0.14, voidBossTier: 1, teamWide: false },
      },
      {
        minUnits: 3,
        style: 'silver',
        summary: '进化降临 2阶【裂隙冲锋巨兽】(群体击飞) · +48法强 +38%攻速 · 22%真伤',
        bonus: { flatAp: 48, asPercent: 0.38, damageAmp: 0.14, voidTrueDamageRatio: 0.22, voidBossTier: 2, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '终极降临 3阶【至尊星蚀巨兽】· +82法强 +65%攻速 +26%增伤 · 32%真伤',
        bonus: { flatAp: 82, asPercent: 0.65, damageAmp: 0.26, voidTrueDamageRatio: 0.32, voidBossTier: 3, teamWide: false },
      },
      {
        minUnits: 6,
        style: 'prismatic',
        summary: '【棱彩·6虚空】超进化【灭世星蚀巨兽】降临！全队+120法强 +95%攻速 +46%增伤 · 45%真伤！',
        bonus: {
          flatAp: 120,
          asPercent: 0.95,
          damageAmp: 0.46,
          voidTrueDamageRatio: 0.45,
          voidBossTier: 4,
          teamWide: true,
        },
      },
    ],
  },
  shurima: {
    id: 'shurima',
    name: '鎏金沙海',
    category: 'origin',
    icon: '☀️',
    description:
      '【太阳圆盘飞升 · 5鎏金沙海棱彩】开战 6 秒触发太阳圆盘飞升回复巨额生命并增伤；3原生即可全队黄金飞升，搭配 2 枚鎏金沙海纹章达成【5鎏金沙海】终极太阳神域！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+360生命 +32%攻速 +20法强 · 6秒太阳圆盘飞升回35%血',
        bonus: { flatHp: 360, asPercent: 0.32, flatAp: 20, shurimaAscendBonus: 0.35, teamWide: false },
      },
      {
        minUnits: 3,
        style: 'gold',
        summary: '全队+860血 +68%攻速 +52法强 +30%增伤 · 飞升回52%血',
        bonus: { flatHp: 860, asPercent: 0.68, flatAp: 52, damageAmp: 0.3, shurimaAscendBonus: 0.52, teamWide: true },
      },
      {
        minUnits: 5,
        style: 'prismatic',
        summary: '【棱彩·5鎏金沙海太阳神域】全队+1550血 +120%攻速 +95法强 +54%增伤 +20%减伤 · 飞升回75%血！',
        bonus: {
          flatHp: 1550,
          asPercent: 1.2,
          flatAp: 95,
          damageAmp: 0.54,
          durability: 0.2,
          shurimaAscendBonus: 0.75,
          teamWide: true,
        },
      },
    ],
  },

  // === 11 CLASS SYNERGIES (职业) ===
  warden: {
    id: 'warden',
    name: '重装护卫',
    category: 'class',
    icon: '🛡️',
    description: '重装护卫获得巨额护甲、魔抗、生命值与伤害减免，开局获得护卫护盾！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+280血 +40甲 +30魔抗 +8%减伤',
        bonus: { flatHp: 280, flatArmor: 40, flatMr: 30, durability: 0.08, startShieldPercent: 0.15, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '+680血 +85甲 +60魔抗 +18%减伤 +25%护盾',
        bonus: { flatHp: 680, flatArmor: 85, flatMr: 60, durability: 0.18, startShieldPercent: 0.25, teamWide: false },
      },
      {
        minUnits: 6,
        style: 'prismatic',
        summary: '+1300血 +145甲 +105魔抗 +30%减伤 +40%护盾',
        bonus: { flatHp: 1300, flatArmor: 145, flatMr: 105, durability: 0.3, startShieldPercent: 0.4, teamWide: false },
      },
    ],
  },
  berserker: {
    id: 'berserker',
    name: '狂战士',
    category: 'class',
    icon: '🪓',
    description: '狂战士获得额外物攻、攻速、全能吸血与伤害增幅。',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+24物攻 +22%攻速 +15%吸血 +10%增伤',
        bonus: { flatAd: 24, asPercent: 0.22, omnivamp: 0.15, damageAmp: 0.1, teamWide: false },
      },
      {
        minUnits: 3,
        style: 'gold',
        summary: '+52物攻 +45%攻速 +28%吸血 +24%增伤',
        bonus: { flatAd: 52, asPercent: 0.45, omnivamp: 0.28, damageAmp: 0.24, teamWide: false },
      },
    ],
  },
  marksman: {
    id: 'marksman',
    name: '神射手',
    category: 'class',
    icon: '🏹',
    description: '神射手获得极速攻击、暴击几率与远程穿透增伤！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+32%攻速 +18%暴击 +10%伤害增幅',
        bonus: { asPercent: 0.32, critChance: 0.18, damageAmp: 0.1, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '+72%攻速 +35%暴击 +28%伤害增幅',
        bonus: { asPercent: 0.72, critChance: 0.35, damageAmp: 0.28, teamWide: false },
      },
    ],
  },
  gunner: {
    id: 'gunner',
    name: '枪手',
    category: 'class',
    icon: '🚀',
    description: '枪手火力全开，获得高额物理攻击力、暴击伤害与伤害增幅！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'silver',
        summary: '+38物攻 +28%暴伤 +14%伤害增幅',
        bonus: { flatAd: 38, critDamage: 0.28, damageAmp: 0.14, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'prismatic',
        summary: '+85物攻 +55%暴伤 +35%伤害增幅',
        bonus: { flatAd: 85, critDamage: 0.55, damageAmp: 0.35, teamWide: false },
      },
    ],
  },
  sorcerer: {
    id: 'sorcerer',
    name: '法师',
    category: 'class',
    icon: '✨',
    description: '全队获得强力法术强度，高阶法师大幅降低蓝耗并附带技能增幅！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '全队+26法强',
        bonus: { flatAp: 26, teamWide: true },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '全队+65法强 +20初始蓝 -15%蓝耗',
        bonus: { flatAp: 65, startMana: 20, manaReduction: 0.15, damageAmp: 0.15, teamWide: true },
      },
      {
        minUnits: 6,
        style: 'prismatic',
        summary: '全队+125法强 +35蓝 -25%蓝耗 +32%增伤',
        bonus: { flatAp: 125, startMana: 35, manaReduction: 0.25, damageAmp: 0.32, teamWide: true },
      },
    ],
  },
  assassin: {
    id: 'assassin',
    name: '刺客',
    category: 'class',
    icon: '🗡️',
    description: '开局跃迁至敌方后排，获得超高暴击率与暴伤，且刺客技能天生可以触发暴击！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'silver',
        summary: '技能可暴击 · +25%暴击率 +35%暴伤',
        bonus: { critChance: 0.25, critDamage: 0.35, spellCrit: true, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'prismatic',
        summary: '技能可暴击 · +55%暴击率 +75%暴伤 +22%增伤',
        bonus: { critChance: 0.55, critDamage: 0.75, damageAmp: 0.22, spellCrit: true, teamWide: false },
      },
    ],
  },
  mystic: {
    id: 'mystic',
    name: '秘术师',
    category: 'class',
    icon: '💚',
    description: '全队获得高额魔法抗性、初始法力与伤害减免。',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '全队+40魔抗 +15初始蓝 +6%减伤',
        bonus: { flatMr: 40, startMana: 15, durability: 0.06, teamWide: true },
      },
      {
        minUnits: 3,
        style: 'gold',
        summary: '全队+90魔抗 +30初始蓝 +15%减伤',
        bonus: { flatMr: 90, startMana: 30, durability: 0.15, teamWide: true },
      },
    ],
  },
  brawler: {
    id: 'brawler',
    name: '斗士',
    category: 'class',
    icon: '💪',
    description: '斗士获得百分比巨额最大生命值加成，越到高星血量越恐怖！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+25%最大生命 (+260基础血)',
        bonus: { flatHp: 260, hpPercent: 0.25, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'silver',
        summary: '+55%最大生命 (+520基础血)',
        bonus: { flatHp: 520, hpPercent: 0.55, teamWide: false },
      },
      {
        minUnits: 6,
        style: 'prismatic',
        summary: '+95%最大生命 (+950基础血) +15%减伤',
        bonus: { flatHp: 950, hpPercent: 0.95, durability: 0.15, teamWide: false },
      },
    ],
  },
  invoker: {
    id: 'invoker',
    name: '神谕者',
    category: 'class',
    icon: '🔮',
    description: '全队获得高额初始法力、法强与蓝耗削减，全员高频倾泻大招！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '全队+18初始蓝 +18法强 -10%蓝耗',
        bonus: { startMana: 18, flatAp: 18, manaReduction: 0.1, teamWide: true },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '全队+38初始蓝 +48法强 -22%蓝耗',
        bonus: { startMana: 38, flatAp: 48, manaReduction: 0.22, teamWide: true },
      },
    ],
  },
  slayer: {
    id: 'slayer',
    name: '裁决使',
    category: 'class',
    icon: '⚔️',
    description: '裁决使获得高额暴击、全能吸血与斩杀伤害增幅，且技能可暴击！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+22%暴击 +18%吸血 +15%增伤',
        bonus: { critChance: 0.22, omnivamp: 0.18, damageAmp: 0.15, spellCrit: true, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'gold',
        summary: '+45%暴击 +40%暴伤 +32%吸血 +35%增伤',
        bonus: { critChance: 0.45, critDamage: 0.4, omnivamp: 0.32, damageAmp: 0.35, spellCrit: true, teamWide: false },
      },
    ],
  },
  challenger: {
    id: 'challenger',
    name: '挑战者',
    category: 'class',
    icon: '⚡',
    description: '挑战者获得极致攻击速度与伤害增幅，瞬间撕碎防线！',
    breakpoints: [
      {
        minUnits: 2,
        style: 'bronze',
        summary: '+35%攻击速度 +10%增伤',
        bonus: { asPercent: 0.35, damageAmp: 0.1, teamWide: false },
      },
      {
        minUnits: 4,
        style: 'silver',
        summary: '+75%攻击速度 +22%增伤',
        bonus: { asPercent: 0.75, damageAmp: 0.22, teamWide: false },
      },
      {
        minUnits: 6,
        style: 'prismatic',
        summary: '+135%攻击速度 +42%增伤',
        bonus: { asPercent: 1.35, damageAmp: 0.42, teamWide: false },
      },
    ],
  },
};

export interface ActiveSynergy {
  traitId: TraitId;
  name: string;
  icon: string;
  count: number;
  nextBreakpoint: number | null;
  style: SynergyTierStyle;
  activeSummary: string;
  bonus: SynergyBonus | null;
}

export function evaluateSynergies(
  boardUnitTraits: Array<{ configId: string; traits: TraitId[]; emblemTraits?: TraitId[] }>,
): ActiveSynergy[] {
  const uniqueByConfig = new Map<string, Set<TraitId>>();
  for (const u of boardUnitTraits) {
    let traitSet = uniqueByConfig.get(u.configId);
    if (!traitSet) {
      traitSet = new Set<TraitId>(u.traits);
      uniqueByConfig.set(u.configId, traitSet);
    }
    if (u.emblemTraits) {
      for (const et of u.emblemTraits) {
        traitSet.add(et);
      }
    }
  }

  const counts = new Map<TraitId, number>();
  for (const traits of uniqueByConfig.values()) {
    for (const t of traits) {
      counts.set(t, (counts.get(t) ?? 0) + 1);
    }
  }

  const list: ActiveSynergy[] = [];
  for (const [traitId, count] of counts.entries()) {
    const def = TRAIT_DEFINITIONS[traitId];
    if (!def) continue;
    let activeBp: SynergyBreakpoint | null = null;
    let nextBp: number | null = null;
    for (const bp of def.breakpoints) {
      if (count >= bp.minUnits) {
        activeBp = bp;
      } else if (nextBp === null) {
        nextBp = bp.minUnits;
      }
    }
    list.push({
      traitId,
      name: def.name,
      icon: def.icon,
      count,
      nextBreakpoint: nextBp,
      style: activeBp ? activeBp.style : 'inactive',
      activeSummary: activeBp ? activeBp.summary : `需 ${def.breakpoints[0].minUnits} 人激活`,
      bonus: activeBp ? activeBp.bonus : null,
    });
  }

  const tierRank: Record<SynergyTierStyle, number> = {
    prismatic: 4,
    gold: 3,
    silver: 2,
    bronze: 1,
    inactive: 0,
  };

  return list.sort((a, b) => {
    if (tierRank[b.style] !== tierRank[a.style]) return tierRank[b.style] - tierRank[a.style];
    return b.count - a.count;
  });
}

/**
 * Authentic Targon (星陨圣峰) Healing & Shielding Amplification Multiplier:
 * (2): +20% | (3): +35% | (4): +55% | (6): +80% team-wide healing & shielding!
 */
export function getTargonHealShieldMult(activeSynergies: ActiveSynergy[]): number {
  const targon = activeSynergies.find((s) => s.traitId === 'targon' && s.style !== 'inactive');
  if (!targon) return 1.0;
  if (targon.count >= 6) return 1.8;
  if (targon.count >= 4) return 1.55;
  if (targon.count >= 3) return 1.35;
  return 1.2;
}

/**
 * Computes which synergies gain +1 count or activate a NEW breakpoint if a benched hero is deployed!
 */
export function computeBenchDeploySynergyDiff(
  boardUnits: Array<{ configId: string; traits: TraitId[]; emblemTraits?: TraitId[] }>,
  candidate: { configId: string; traits: TraitId[]; emblemTraits?: TraitId[] },
): Array<{
  traitId: TraitId;
  name: string;
  icon: string;
  prevCount: number;
  nextCount: number;
  activatesBreakpoint: boolean;
  style: SynergyTierStyle;
}> {
  const before = evaluateSynergies(boardUnits);
  const after = evaluateSynergies([...boardUnits, candidate]);
  const beforeMap = new Map(before.map((s) => [s.traitId, s]));
  const diffs: Array<{
    traitId: TraitId;
    name: string;
    icon: string;
    prevCount: number;
    nextCount: number;
    activatesBreakpoint: boolean;
    style: SynergyTierStyle;
  }> = [];
  for (const s of after) {
    const prev = beforeMap.get(s.traitId);
    const prevCount = prev?.count ?? 0;
    if (s.count > prevCount) {
      const activatesBreakpoint = (prev?.style ?? 'inactive') !== s.style && s.style !== 'inactive';
      diffs.push({
        traitId: s.traitId,
        name: s.name,
        icon: s.icon,
        prevCount,
        nextCount: s.count,
        activatesBreakpoint,
        style: s.style,
      });
    }
  }
  return diffs.sort((a, b) => Number(b.activatesBreakpoint) - Number(a.activatesBreakpoint) || b.nextCount - a.nextCount);
}

/**
 * Determines how many Yordle Portal summons trigger per round for active Yordle tier (3->1, 5->2, 7->3),
 * and picks either an unmaxed Yordle or (once all native Yordles are 3★) an unmaxed 5-cost Legendary for EACH slot!
 */
export function pickNextYordlePortalCandidate<T extends { id: string }>(
  allYordles: T[],
  hiddenYordlePool: T[],
  currentThreeStarIds: Set<string>,
  rand: () => number = Math.random,
  alreadyGrantedHiddenIds?: Set<string>,
): { chosen: T; isLegendary: boolean } | null {
  const unmaxedYordles = allYordles.filter((c) => !currentThreeStarIds.has(c.id));
  if (unmaxedYordles.length > 0) {
    const chosen = unmaxedYordles[Math.floor(rand() * unmaxedYordles.length)] ?? unmaxedYordles[0];
    return chosen ? { chosen, isLegendary: false } : null;
  }
  // Once all buyable Yordles are 3★, ONLY summon eligible hidden 5-cost Yordles (Fizz at 3/5, random Fizz or Veigar at 7),
  // strictly capped to 1 hidden 5-cost per round, and never any non-Yordle 5-cost!
  const eligibleHidden = hiddenYordlePool.filter(
    (c) => !currentThreeStarIds.has(c.id) && !(alreadyGrantedHiddenIds?.has(c.id)),
  );
  if (eligibleHidden.length === 0) return null;
  const chosen = eligibleHidden[Math.floor(rand() * eligibleHidden.length)] ?? eligibleHidden[0];
  return chosen ? { chosen, isLegendary: true } : null;
}
