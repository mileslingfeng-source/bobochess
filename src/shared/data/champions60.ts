import type { HeroRole, SkillBehavior, UnitConfig } from '../../game/types';
import type { CharacterModelSpec } from '../../game/modelManifest';
import type { TraitId } from './synergies';

type SkeletonArchetype = 'knight' | 'barbarian' | 'mage' | 'rogue' | 'archer';

interface CompactChampionDef {
  id: string;
  name: string;
  title: string;
  roleLabel: string;
  role: HeroRole;
  cost: 1 | 2 | 3 | 4 | 5;
  traits: TraitId[];
  archetype: SkeletonArchetype;
  tint: [number, number, number];
  emissive: [number, number, number];
  weapon?: CharacterModelSpec['attachWeapon'];
  scale?: number;
  range: number;
  hp: number;
  ad: number;
  as: number;
  armor: number;
  mr: number;
  mana: number;
  skillName: string;
  behavior: SkillBehavior;
  damageType: 'physical' | 'magic' | 'true' | 'utility';
  shieldAmount?: number;
  healAmount?: number;
  skillDesc: string;
  voiceLine: string;
  pitch: number;
  rate: number;
  female: boolean;
  jumps?: boolean;
}

/**
 * 42 Additional Iconic BoboChess / 《星穹弈境》 Champions
 * Combined with our 18 core champions = FULL 60-CHAMPION SEASON ROSTER with 36 Distinct Signature Skills!
 */
const EXTRA_42_DEFS: CompactChampionDef[] = [
  // === 1-COST (+9 => total 13) ===
  {
    id: 'garen', name: '圣剑·加伦', title: '圣穹光庭之力', roleLabel: '重装护卫', role: 'tank', cost: 1,
    traits: ['demacia', 'warden'], archetype: 'knight', tint: [0.35, 0.62, 0.96], emissive: [0.04, 0.08, 0.16],
    range: 1, hp: 940, ad: 58, as: 0.68, armor: 52, mr: 42, mana: 65,
    skillName: '审判·圣穹光庭旋风', behavior: 'demacian_spin', damageType: 'physical', shieldAmount: 240,
    skillDesc: '获得护盾并持续旋转大剑 2.4 秒（共 6 段），对周围敌军造成持续物理伤害并削弱 30% 护甲！',
    voiceLine: '人在塔在！圣穹光庭正义！', pitch: 0.72, rate: 1.0, female: false,
  },
  {
    id: 'poppy', name: '星锤·波妮', title: '圣锤之毅', roleLabel: '星灵护卫', role: 'tank', cost: 1,
    traits: ['yordle', 'demacia', 'warden'], archetype: 'knight', tint: [0.95, 0.84, 0.45], emissive: [0.08, 0.06, 0.02], scale: 0.92,
    range: 1, hp: 920, ad: 50, as: 0.66, armor: 56, mr: 45, mana: 65,
    skillName: '钢铁大使·圣锤猛击', behavior: 'keepers_verdict', damageType: 'magic', shieldAmount: 300,
    skillDesc: '获得圣光护盾，并挥舞圣锤猛击当前单体目标造成魔法伤害与 0.8 秒眩晕。',
    voiceLine: '锤子砸下去啦！', pitch: 1.48, rate: 1.15, female: true,
  },
  {
    id: 'tristana', name: '星炮·翠丝', title: '麦林炮手', roleLabel: '星灵枪手', role: 'marksman', cost: 1,
    traits: ['yordle', 'gunner'], archetype: 'archer', tint: [0.55, 0.75, 1.0], emissive: [0.06, 0.08, 0.14], scale: 0.9,
    range: 4, hp: 620, ad: 60, as: 0.88, armor: 22, mr: 22, mana: 55,
    skillName: '爆炸火花', behavior: 'explosive_charge', damageType: 'physical',
    skillDesc: '向目标发射高爆定时炸弹，引爆后对周围所有敌军造成巨额物理爆破伤害！',
    voiceLine: '砰！全部炸飞！', pitch: 1.54, rate: 1.24, female: true,
  },
  {
    id: 'kayle', name: '炽翼·凯琳', title: '正义天使', roleLabel: '圣光裁决', role: 'marksman', cost: 1,
    traits: ['demacia', 'slayer'], archetype: 'mage', tint: [1.0, 0.92, 0.56], emissive: [0.16, 0.12, 0.02], weapon: 'arcane_staff',
    range: 4, hp: 640, ad: 58, as: 0.9, armor: 24, mr: 26, mana: 55,
    skillName: '星火符刃', behavior: 'trueshot_barrage', damageType: 'magic',
    skillDesc: '向目标挥出金色圣焰剑波，对目标及 1.5 格内最多 2 名邻近敌军造成魔法伤害，并提升自身 25% 攻速持续 3 秒。',
    voiceLine: '接受正义的审判吧！', pitch: 1.26, rate: 1.06, female: true,
  },
  {
    id: 'warwick', name: '幽狼·沃克', title: '深渊炼城怒兽', roleLabel: '深渊炼城斗士', role: 'warrior', cost: 1,
    traits: ['zaun', 'brawler', 'challenger'], archetype: 'barbarian', tint: [0.42, 0.85, 0.52], emissive: [0.04, 0.14, 0.06],
    range: 1, hp: 880, ad: 64, as: 0.86, armor: 36, mr: 32, mana: 60,
    skillName: '无尽束缚', behavior: 'tentacle_smash', damageType: 'magic', healAmount: 260,
    skillDesc: '狂暴扑咬压制目标造成魔法伤害并眩晕，同时汲取回复大量生命值！',
    voiceLine: '血的味道！狩猎开始！', pitch: 0.64, rate: 1.12, female: false,
  },
  {
    id: 'kassadin', name: '裂隙·卡萨', title: '虚空行者', roleLabel: '虚空斗士', role: 'warrior', cost: 1,
    traits: ['void', 'brawler'], archetype: 'knight', tint: [0.58, 0.32, 0.88], emissive: [0.1, 0.03, 0.18],
    range: 1, hp: 860, ad: 56, as: 0.76, armor: 38, mr: 44, mana: 60,
    skillName: '虚空能量脉冲', behavior: 'soul_shackles', damageType: 'magic', shieldAmount: 260,
    skillDesc: '展开虚空护盾并对周围多名敌军释放虚空能量链锁，造成魔法伤害与减速！',
    voiceLine: '虚空将吞噬一切！', pitch: 0.66, rate: 0.96, female: false,
  },
  {
    id: 'illaoi', name: '潮祭·洛伊', title: '海兽祭司', roleLabel: '重装斗士', role: 'tank', cost: 1,
    traits: ['shadow_isles', 'brawler'], archetype: 'barbarian', tint: [0.24, 0.78, 0.68], emissive: [0.02, 0.12, 0.1], scale: 1.18,
    range: 1, hp: 960, ad: 56, as: 0.65, armor: 46, mr: 44, mana: 65,
    skillName: '触手猛击', behavior: 'tentacle_smash', damageType: 'magic', healAmount: 300,
    skillDesc: '召唤深海触手猛砸敌阵造成范围魔法伤害，并按法强回复巨额生命值！',
    voiceLine: '动起来！接受神明考验！', pitch: 0.88, rate: 1.0, female: true,
  },
  {
    id: 'irelia', name: '舞刃·瑞娅', title: '刀锋舞者', roleLabel: '艾欧挑战', role: 'warrior', cost: 1,
    traits: ['ionia', 'challenger'], archetype: 'rogue', tint: [0.85, 0.42, 0.72], emissive: [0.1, 0.03, 0.08],
    range: 1, hp: 840, ad: 66, as: 0.88, armor: 36, mr: 34, mana: 55,
    skillName: '利刃冲击', behavior: 'perfect_execution', damageType: 'physical',
    skillDesc: '御剑连续穿梭斩击多名敌军造成高额物理伤害，斩杀目标时返还法力！',
    voiceLine: '绯樱灵域，昂扬不灭！', pitch: 1.24, rate: 1.12, female: true,
  },
  {
    id: 'samira', name: '沙玫·弥拉', title: '沙漠玫瑰', roleLabel: '诺克挑战', role: 'marksman', cost: 1,
    traits: ['noxus', 'challenger'], archetype: 'archer', tint: [0.88, 0.32, 0.36], emissive: [0.12, 0.02, 0.03], weapon: 'darkin_bow',
    range: 3, hp: 660, ad: 66, as: 0.9, armor: 24, mr: 24, mana: 50,
    skillName: '狂野之枪', behavior: 'inferno_trigger', damageType: 'physical',
    skillDesc: '向当前目标射出高威力穿甲弹，造成高额物理伤害并削弱目标 30% 护甲持续 4 秒。',
    voiceLine: '华丽退场吧！', pitch: 1.18, rate: 1.18, female: true,
  },

  // === 2-COST (+9 => total 13) ===
  {
    id: 'kled', name: '狂骑·克雷', title: '暴怒骑士', roleLabel: '星灵裁决', role: 'warrior', cost: 2,
    traits: ['noxus', 'yordle', 'slayer'], archetype: 'barbarian', tint: [0.92, 0.48, 0.25], emissive: [0.12, 0.04, 0.01], scale: 0.95,
    range: 1, hp: 900, ad: 70, as: 0.86, armor: 38, mr: 34, mana: 55,
    skillName: '冲啊！狂暴重击', behavior: 'haymaker', damageType: 'physical', shieldAmount: 280,
    skillDesc: '斯嘎尔护盾加身并向前轰出毁灭性冲锋重击，对前方敌军造成高额物理与真实伤害！',
    voiceLine: '这片地盘归我啦！冲啊！', pitch: 1.06, rate: 1.26, female: false,
  },
  {
    id: 'kaisa', name: '星狩·卡汐', title: '虚空之女', roleLabel: '虚空射手', role: 'marksman', cost: 2,
    traits: ['void', 'challenger'], archetype: 'archer', tint: [0.64, 0.36, 0.96], emissive: [0.12, 0.04, 0.2], weapon: 'darkin_bow',
    range: 4, hp: 700, ad: 66, as: 0.94, armor: 24, mr: 26, mana: 60,
    skillName: '艾卡西亚暴雨', behavior: 'icathian_rain', damageType: 'magic',
    skillDesc: '向敌阵分弹发射 6 枚追踪虚空飞弹，每枚造成高额魔法伤害！',
    voiceLine: '艾卡西亚暴雨倾泻！', pitch: 1.28, rate: 1.14, female: true,
  },
  {
    id: 'shen', name: '暮刃·玄慎', title: '暮光之眼', roleLabel: '艾欧护卫', role: 'tank', cost: 2,
    traits: ['ionia', 'warden', 'invoker'], archetype: 'knight', tint: [0.36, 0.44, 0.82], emissive: [0.05, 0.06, 0.16],
    range: 1, hp: 1040, ad: 54, as: 0.68, armor: 55, mr: 50, mana: 65,
    skillName: '奥义！魂佑', behavior: 'keepers_verdict', damageType: 'magic', shieldAmount: 420,
    skillDesc: '展开灵魂护盾并嘲讽震击周围邻近敌军，造成范围魔法伤害。',
    voiceLine: '均衡存乎万物之间！', pitch: 0.74, rate: 0.95, female: false,
  },
  {
    id: 'sett', name: '霸拳·瑟顿', title: '腕豪', roleLabel: '艾欧斗士', role: 'tank', cost: 2,
    traits: ['ionia', 'brawler'], archetype: 'barbarian', tint: [0.95, 0.66, 0.42], emissive: [0.12, 0.06, 0.02], scale: 1.18,
    range: 1, hp: 1060, ad: 68, as: 0.74, armor: 46, mr: 42, mana: 65,
    skillName: '蓄意轰拳', behavior: 'haymaker', damageType: 'true', shieldAmount: 380,
    skillDesc: '蓄满豪意获得巨额护盾，随后轰出无视双抗的真实伤害冲击波！',
    voiceLine: '谁是老大？蓄意轰拳！', pitch: 0.78, rate: 1.06, female: false,
  },
  {
    id: 'syndra', name: '暗球·辛拉', title: '暗黑元首', roleLabel: '虚空法神', role: 'mage', cost: 2,
    traits: ['void', 'ionia', 'invoker'], archetype: 'mage', tint: [0.62, 0.28, 0.92], emissive: [0.12, 0.03, 0.2], weapon: 'void_staff',
    range: 4, hp: 680, ad: 52, as: 0.82, armor: 22, mr: 32, mana: 55,
    skillName: '能量倾泻', behavior: 'icathian_rain', damageType: 'magic',
    skillDesc: '召唤 6 颗暗黑能量法球齐射轰击敌方高威胁目标，造成巨额魔法爆发！',
    voiceLine: '无穷无尽的能量！', pitch: 1.16, rate: 1.05, female: true,
  },
  {
    id: 'vi', name: '机拳·薇拉', title: '皮城执法官', roleLabel: '皮城斗士', role: 'tank', cost: 2,
    traits: ['piltover', 'brawler'], archetype: 'knight', tint: [0.92, 0.36, 0.56], emissive: [0.12, 0.03, 0.06],
    range: 1, hp: 1000, ad: 64, as: 0.74, armor: 48, mr: 40, mana: 60,
    skillName: '强能破甲冲拳', behavior: 'haymaker', damageType: 'physical', shieldAmount: 320,
    skillDesc: '开启爆裂护盾并挥出强能冲拳，造成高额物理伤害并撕裂敌军 30% 护甲！',
    voiceLine: '先打一拳再问话！', pitch: 1.12, rate: 1.14, female: true,
  },
  {
    id: 'teemo', name: '灵斥·提米', title: '迅捷斥候', roleLabel: '星灵法师', role: 'mage', cost: 2,
    traits: ['yordle', 'sorcerer'], archetype: 'mage', tint: [0.55, 0.86, 0.42], emissive: [0.06, 0.14, 0.04], scale: 0.86, weapon: 'arcane_staff',
    range: 4, hp: 640, ad: 52, as: 0.88, armor: 22, mr: 28, mana: 50,
    skillName: '剧毒爆裂蘑菇', behavior: 'explosive_charge', damageType: 'magic',
    skillDesc: '向敌阵投掷剧毒爆裂蘑菇，引爆大范围毒性法术伤害并减速敌军！',
    voiceLine: '灵斥·提米队长正在待命！', pitch: 1.58, rate: 1.24, female: true,
  },
  {
    id: 'swain', name: '鸦王·斯维', title: '赤铁帝国统领', roleLabel: '诺克法坦', role: 'tank', cost: 2,
    traits: ['noxus', 'sorcerer'], archetype: 'mage', tint: [0.68, 0.18, 0.26], emissive: [0.16, 0.02, 0.04], scale: 1.12, weapon: 'flame_staff',
    range: 2, hp: 980, ad: 56, as: 0.72, armor: 46, mr: 46, mana: 65,
    skillName: '恶魔升华', behavior: 'demonic_ascension', damageType: 'magic', healAmount: 340,
    skillDesc: '化身暗红恶魔统领持续吸取周围所有敌人的灵魂，造成范围魔伤并大幅回血！',
    voiceLine: '帝国高于一切！', pitch: 0.62, rate: 0.92, female: false,
  },
  {
    id: 'pyke', name: '潜渊·派洛', title: '血港鬼影', roleLabel: '暗影刺客', role: 'assassin', cost: 2,
    traits: ['shadow_isles', 'assassin'], archetype: 'rogue', tint: [0.22, 0.72, 0.68], emissive: [0.03, 0.16, 0.14],
    range: 1, hp: 760, ad: 74, as: 0.96, armor: 28, mr: 28, mana: 55, jumps: true,
    skillName: '涌泉之恨', behavior: 'perfect_execution', damageType: 'physical',
    skillDesc: '【开局跃迁】直切后排！X型暗影穿刺眩晕并处决残血目标！',
    voiceLine: '你的名字在我的名单上！', pitch: 0.66, rate: 1.0, female: false,
  },

  // === 3-COST (+9 => total 13) ===
  {
    id: 'vayne', name: '银弩·薇妮', title: '暗夜猎手', roleLabel: '德玛射手', role: 'marksman', cost: 3,
    traits: ['demacia', 'marksman', 'slayer'], archetype: 'archer', tint: [0.48, 0.34, 0.68], emissive: [0.08, 0.04, 0.14], weapon: 'darkin_bow',
    range: 4, hp: 740, ad: 76, as: 0.98, armor: 24, mr: 24, mana: 45,
    skillName: '圣银弩箭', behavior: 'silver_bolts', damageType: 'true',
    skillDesc: '射出一支贯穿重甲的圣银重弩，造成无视护甲与魔抗的巨额真实伤害！',
    voiceLine: '让我们来猎杀黑暗中的人吧！', pitch: 1.15, rate: 1.1, female: true,
  },
  {
    id: 'yasuo', name: '疾风·凌羽', title: '疾风剑豪', roleLabel: '艾欧裁决', role: 'warrior', cost: 3,
    traits: ['ionia', 'challenger'], archetype: 'rogue', tint: [0.42, 0.72, 0.94], emissive: [0.04, 0.1, 0.16],
    range: 1, hp: 940, ad: 84, as: 0.96, armor: 38, mr: 36, mana: 55,
    skillName: '狂风绝息斩', behavior: 'last_breath', damageType: 'physical', shieldAmount: 280,
    skillDesc: '卷起疾风龙卷高高击飞敌军并在空中连斩三剑，落地造成爆发物理伤害与眩晕！',
    voiceLine: '面对疾风吧！哈撒给！', pitch: 0.86, rate: 1.16, female: false,
  },
  {
    id: 'morgana', name: '堕羽·莫娜', title: '堕落天使', roleLabel: '暗影秘术', role: 'mage', cost: 3,
    traits: ['shadow_isles', 'mystic', 'invoker'], archetype: 'mage', tint: [0.54, 0.24, 0.78], emissive: [0.12, 0.03, 0.18], weapon: 'void_staff',
    range: 3, hp: 840, ad: 56, as: 0.78, armor: 30, mr: 42, mana: 60,
    skillName: '灵魂镣铐', behavior: 'soul_shackles', damageType: 'magic',
    skillDesc: '展开黑暗灵魂锁链束缚周围最多 3 名敌军，造成持续魔法伤害并眩晕 1.5 秒！',
    voiceLine: '感受我的痛苦吧！', pitch: 1.08, rate: 0.96, female: true,
  },
  {
    id: 'nunu', name: '雪骑·诺诺', title: '雪原双子', roleLabel: '极地斗士', role: 'tank', cost: 3,
    traits: ['freljord', 'brawler'], archetype: 'barbarian', tint: [0.78, 0.94, 1.0], emissive: [0.06, 0.12, 0.18], scale: 1.2,
    range: 1, hp: 1140, ad: 64, as: 0.68, armor: 48, mr: 44, mana: 65,
    skillName: '吞噬·巨雪球', behavior: 'tentacle_smash', damageType: 'true', healAmount: 420,
    skillDesc: '威朗普张口吞噬目标造成高额魔法/真实伤害并回复自身巨额生命！',
    voiceLine: '大雪球滚过来啦！', pitch: 1.44, rate: 1.18, female: true,
  },
  {
    id: 'jayce', name: '机锤·杰克', title: '未来守护者', roleLabel: '皮城枪手', role: 'marksman', cost: 3,
    traits: ['piltover', 'gunner'], archetype: 'archer', tint: [0.95, 0.8, 0.42], emissive: [0.12, 0.08, 0.02], weapon: 'frost_bow',
    range: 4, hp: 800, ad: 78, as: 0.92, armor: 30, mr: 28, mana: 55,
    skillName: '电能震荡炮', behavior: 'trueshot_barrage', damageType: 'physical',
    skillDesc: '发射高能海克斯电磁炮弹，命中目标后在 2 格范围内引发雷霆爆破物理伤害。',
    voiceLine: '为了更美好的明天！', pitch: 0.84, rate: 1.06, female: false,
  },
  {
    id: 'ekko', name: '时影·艾伦', title: '时间刺客', roleLabel: '皮城刺客', role: 'assassin', cost: 3,
    traits: ['piltover', 'zaun', 'assassin'], archetype: 'rogue', tint: [0.35, 0.96, 0.88], emissive: [0.04, 0.18, 0.16],
    range: 1, hp: 840, ad: 78, as: 1.0, armor: 32, mr: 32, mana: 55, jumps: true,
    skillName: '时空断裂', behavior: 'chronobreak', damageType: 'magic', healAmount: 360,
    skillDesc: '【开局跃迁】回溯时间回复大量生命值，并在原地引爆青色时空冲击波重创周围敌军！',
    voiceLine: '时间不在于你拥有多少！', pitch: 1.02, rate: 1.16, female: false,
  },
  {
    id: 'jarvan', name: '光枪·嘉文', title: '圣穹光庭皇子', roleLabel: '德玛重装', role: 'tank', cost: 3,
    traits: ['demacia', 'warden'], archetype: 'knight', tint: [0.98, 0.82, 0.34], emissive: [0.14, 0.1, 0.02], scale: 1.16,
    range: 1, hp: 1100, ad: 66, as: 0.72, armor: 56, mr: 46, mana: 65,
    skillName: '天崩地裂', behavior: 'cataclysm', damageType: 'magic', shieldAmount: 340,
    skillDesc: '高跃砸向敌阵最密集区域引发天崩地裂，大范围击飞并眩晕 1.7 秒！',
    voiceLine: '圣穹光庭，永世长存！天崩地裂！', pitch: 0.72, rate: 1.02, female: false,
  },
  {
    id: 'ryze', name: '符师·瑞恩', title: '符文法师', roleLabel: '神谕法师', role: 'mage', cost: 3,
    traits: ['shurima', 'invoker', 'sorcerer'], archetype: 'mage', tint: [0.34, 0.56, 1.0], emissive: [0.06, 0.12, 0.24], weapon: 'arcane_staff',
    range: 4, hp: 780, ad: 58, as: 0.84, armor: 26, mr: 36, mana: 50,
    skillName: '符文涌动', behavior: 'soul_shackles', damageType: 'magic',
    skillDesc: '释放奥术符文链同时轰击多名敌军造成高额法强魔法伤害！',
    voiceLine: '符文之力，听我号令！', pitch: 0.76, rate: 1.12, female: false,
  },
  {
    id: 'xinzhao', name: '龙枪·云信', title: '德邦总管', roleLabel: '德玛挑战', role: 'warrior', cost: 3,
    traits: ['demacia', 'challenger'], archetype: 'knight', tint: [0.38, 0.68, 0.96], emissive: [0.06, 0.1, 0.18],
    range: 1, hp: 980, ad: 76, as: 0.9, armor: 46, mr: 40, mana: 60,
    skillName: '新月护卫', behavior: 'demacian_spin', damageType: 'physical', shieldAmount: 320,
    skillDesc: '长枪横扫新月风暴击退并重创周围所有敌军，同时获得高额护盾！',
    voiceLine: '一点寒芒先到，随后枪出如龙！', pitch: 0.82, rate: 1.1, female: false,
  },

  // === 4-COST (+8 => total 12) ===
  {
    id: 'jhin', name: '戏命·玄烬', title: '戏命师', roleLabel: '艾欧神射', role: 'marksman', cost: 4,
    traits: ['ionia', 'marksman'], archetype: 'archer', tint: [0.96, 0.88, 0.76], emissive: [0.14, 0.04, 0.08], weapon: 'darkin_bow',
    range: 4, hp: 840, ad: 98, as: 0.8, armor: 26, mr: 26, mana: 55,
    skillName: '完美谢幕·第四发', behavior: 'silver_bolts', damageType: 'physical',
    skillDesc: '架起超级狙击射出必定暴击的第四发致命狙击子弹，斩杀残血目标！',
    voiceLine: '一、二、三、四！完美谢幕！', pitch: 0.76, rate: 0.94, female: false,
  },
  {
    id: 'ahri', name: '九尾·灵狐', title: '九尾妖狐', roleLabel: '艾欧大法', role: 'mage', cost: 4,
    traits: ['ionia', 'sorcerer'], archetype: 'mage', tint: [1.0, 0.56, 0.84], emissive: [0.18, 0.06, 0.14], weapon: 'arcane_staff',
    range: 4, hp: 820, ad: 64, as: 0.86, armor: 26, mr: 36, mana: 55,
    skillName: '欺诈宝珠', behavior: 'orb_of_deception', damageType: 'magic',
    skillDesc: '掷出粉色灵魄宝珠穿透敌阵造成魔法伤害，回程造成无视魔抗的真实伤害！',
    voiceLine: '我们去找点乐子吧！', pitch: 1.38, rate: 1.12, female: true,
  },
  {
    id: 'sejuani', name: '霜骑·塞妮', title: '北地之怒', roleLabel: '极地重装', role: 'tank', cost: 4,
    traits: ['freljord', 'brawler', 'warden'], archetype: 'knight', tint: [0.46, 0.84, 1.0], emissive: [0.06, 0.16, 0.24], scale: 1.24,
    range: 1, hp: 1280, ad: 68, as: 0.68, armor: 64, mr: 54, mana: 70,
    skillName: '极冰寒狱', behavior: 'cataclysm', damageType: 'magic', shieldAmount: 420,
    skillDesc: '投掷极冰套索冻结大片敌军 1.8 秒并引爆冰川寒潮造成魔法伤害！',
    voiceLine: '凛冬之怒，无人可挡！', pitch: 1.02, rate: 1.04, female: true,
  },
  {
    id: 'riven', name: '断剑·瑞雯', title: '放逐之刃', roleLabel: '诺克裁决', role: 'warrior', cost: 4,
    traits: ['noxus', 'slayer'], archetype: 'barbarian', tint: [0.56, 0.96, 0.76], emissive: [0.05, 0.16, 0.1],
    range: 1, hp: 1100, ad: 88, as: 0.94, armor: 46, mr: 40, mana: 55,
    skillName: '疾风斩', behavior: 'trueshot_barrage', damageType: 'physical', shieldAmount: 380,
    skillDesc: '重铸符文断剑获得高额护盾，随后向正前方扇形区域斩出翡翠疾风剑气造成物理伤害。',
    voiceLine: '断剑重铸之日，骑士归来之时！', pitch: 1.16, rate: 1.1, female: true,
  },
  {
    id: 'aphelios', name: '月器·斐斯', title: '残月之肃', roleLabel: '巨神神射', role: 'marksman', cost: 4,
    traits: ['targon', 'marksman', 'gunner'], archetype: 'archer', tint: [0.48, 0.78, 1.0], emissive: [0.08, 0.14, 0.24], weapon: 'frost_bow',
    range: 4, hp: 840, ad: 88, as: 0.98, armor: 26, mr: 28, mana: 60,
    skillName: '清辉夜凝', behavior: 'icathian_rain', damageType: 'physical',
    skillDesc: '召唤 6 道月光追踪弹幕齐射敌方核心输出，造成巨额物理爆发！',
    voiceLine: '清辉夜凝，月光裁决！', pitch: 0.92, rate: 1.02, female: false,
  },
  {
    id: 'akali', name: '离影·卡莉', title: '离群之刺', roleLabel: '艾欧刺客', role: 'assassin', cost: 4,
    traits: ['ionia', 'assassin', 'slayer'], archetype: 'rogue', tint: [0.28, 0.86, 0.62], emissive: [0.04, 0.16, 0.1],
    range: 1, hp: 900, ad: 92, as: 1.12, armor: 32, mr: 32, mana: 45, jumps: true,
    skillName: '表里杀缭乱', behavior: 'perfect_execution', damageType: 'physical',
    skillDesc: '【开局跃迁】瞬闪穿梭敌方后排连续斩杀低血目标，伤害随已损生命大幅飙升！',
    voiceLine: '暗影之中，一击毙命！', pitch: 1.24, rate: 1.2, female: true,
  },
  {
    id: 'nasus', name: '沙尊·瑟斯', title: '沙漠死神', roleLabel: '鎏金沙海重装', role: 'tank', cost: 4,
    traits: ['shurima', 'brawler'], archetype: 'barbarian', tint: [0.95, 0.78, 0.34], emissive: [0.14, 0.1, 0.02], scale: 1.24,
    range: 1, hp: 1260, ad: 84, as: 0.74, armor: 56, mr: 50, mana: 65,
    skillName: '死神降临', behavior: 'demonic_ascension', damageType: 'magic', healAmount: 480,
    skillDesc: '飞升变大召唤金色沙暴汲取周围所有敌军生命，回复巨额最大生命值！',
    voiceLine: '生与死，轮回不止！', pitch: 0.56, rate: 0.88, female: false,
  },
  {
    id: 'azir', name: '沙皇·阿泽', title: '沙漠皇帝', roleLabel: '鎏金沙海神谕', role: 'mage', cost: 4,
    traits: ['shurima', 'invoker'], archetype: 'mage', tint: [1.0, 0.84, 0.32], emissive: [0.18, 0.12, 0.02], weapon: 'arcane_staff',
    range: 4, hp: 860, ad: 68, as: 0.96, armor: 28, mr: 36, mana: 60,
    skillName: '沙兵现身·禁军之墙', behavior: 'emperors_divide', damageType: 'magic',
    skillDesc: '召唤鎏金沙海黄金沙兵协同作战（最多同时存在 4 名），并号令全场沙兵同步戳刺造成魔法伤害与击飞！',
    voiceLine: '鎏金沙海，你们的皇帝回来了！', pitch: 0.72, rate: 0.98, female: false,
  },

  // === 5-COST LEGENDARIES (+7 => total 9) ===
  {
    id: 'aurelion_sol', name: '星龙·奥瑞', title: '铸星龙王', roleLabel: '5费星界龙神', role: 'mage', cost: 5,
    traits: ['targon', 'invoker', 'sorcerer'], archetype: 'mage', tint: [0.46, 0.68, 1.0], emissive: [0.14, 0.2, 0.34], scale: 1.22, weapon: 'arcane_staff',
    range: 4, hp: 1040, ad: 74, as: 0.88, armor: 34, mr: 44, mana: 65,
    skillName: '星天落瀑', behavior: 'star_surge', damageType: 'magic',
    skillDesc: '召唤 5 颗巨型星辰陨石覆盖敌阵轰炸，造成毁天灭地魔法伤害与全屏震荡！',
    voiceLine: '星辰陨落，众生俯首！', pitch: 0.64, rate: 0.9, female: false,
  },
  {
    id: 'mordekaiser', name: '冥铠·凯撒', title: '铁铠冥魂', roleLabel: '5费冥界霸主', role: 'tank', cost: 5,
    traits: ['shadow_isles', 'noxus', 'slayer'], archetype: 'knight', tint: [0.22, 0.88, 0.68], emissive: [0.04, 0.22, 0.16], scale: 1.28,
    range: 1, hp: 1400, ad: 96, as: 0.78, armor: 64, mr: 56, mana: 65,
    skillName: '破灭之锤·轮回绝境', behavior: 'keepers_verdict', damageType: 'magic', shieldAmount: 650,
    skillDesc: '展开冥界护盾并挥舞夜陨重锤砸裂大地，对范围敌军造成毁灭魔法伤害与眩晕！',
    voiceLine: '铁血无情，万物终归冥界！', pitch: 0.52, rate: 0.86, female: false,
  },
  {
    id: 'leesin', name: '武僧·青风', title: '盲僧', roleLabel: '5费神龙尊者', role: 'warrior', cost: 5,
    traits: ['ionia', 'challenger'], archetype: 'barbarian', tint: [1.0, 0.76, 0.32], emissive: [0.18, 0.1, 0.02], scale: 1.14,
    range: 1, hp: 1200, ad: 98, as: 1.02, armor: 48, mr: 44, mana: 50,
    skillName: '神龙摆尾', behavior: 'cataclysm', damageType: 'physical', shieldAmount: 420,
    skillDesc: '神龙护体并踢出撼天回旋踢，击飞大片敌军造成恐怖物理爆发与 1.6 秒眩晕！',
    voiceLine: '一库！猛龙摆尾！', pitch: 0.86, rate: 1.2, female: false,
  },
  {
    id: 'urgot', name: '机蝎·加特', title: '无畏战车', roleLabel: '5费深渊炼城巨炮', role: 'marksman', cost: 5,
    traits: ['zaun', 'gunner', 'warden'], archetype: 'knight', tint: [0.42, 0.92, 0.45], emissive: [0.06, 0.18, 0.06], scale: 1.24,
    range: 3, hp: 1300, ad: 94, as: 0.96, armor: 58, mr: 48, mana: 65,
    skillName: '超越死亡的恐惧', behavior: 'inferno_trigger', damageType: 'physical',
    skillDesc: '启动海克斯炼金巨炮疯狂扫射前方所有敌军，并直接处决低血目标！',
    voiceLine: '感受恐惧与蜕变吧！', pitch: 0.54, rate: 0.88, female: false,
  },
  {
    id: 'kayn', name: '镰影·凯恩', title: '影流之镰', roleLabel: '5费星蚀古神刺客', role: 'assassin', cost: 5,
    traits: ['darkin', 'assassin', 'slayer'], archetype: 'rogue', tint: [0.84, 0.2, 0.34], emissive: [0.2, 0.03, 0.08], scale: 1.12,
    range: 1, hp: 1100, ad: 104, as: 1.14, armor: 40, mr: 38, mana: 45, jumps: true,
    skillName: '星蚀古神裂舍影', behavior: 'perfect_execution', damageType: 'physical', healAmount: 360,
    skillDesc: '【开局跃迁】化身星蚀古神死神穿梭敌阵高速收割后排，并汲取巨额生命！',
    voiceLine: '暗影与杀戮，合二为一！', pitch: 0.72, rate: 1.14, female: false,
  },
  {
    id: 'sylas', name: '锁链·塞拉', title: '解脱者', roleLabel: '5费法术战神', role: 'warrior', cost: 5,
    traits: ['demacia', 'brawler', 'sorcerer'], archetype: 'barbarian', tint: [0.56, 0.46, 0.98], emissive: [0.1, 0.06, 0.22], scale: 1.18,
    range: 1, hp: 1260, ad: 86, as: 0.88, armor: 50, mr: 52, mana: 55,
    skillName: '弑君突刺·其人之道', behavior: 'demonic_ascension', damageType: 'magic', healAmount: 520,
    skillDesc: '挥舞禁魔锁链爆发毁灭性魔法震爆，同时回复巨额生命值！',
    voiceLine: '打破枷锁！革命降临！', pitch: 0.76, rate: 1.08, female: false,
  },
  {
    id: 'belveth', name: '蚀后·维斯', title: '虚空女皇', roleLabel: '5费虚空主宰', role: 'warrior', cost: 5,
    traits: ['void', 'challenger', 'slayer'], archetype: 'rogue', tint: [0.84, 0.34, 1.0], emissive: [0.18, 0.04, 0.24], scale: 1.18,
    range: 1, hp: 1120, ad: 88, as: 1.05, armor: 42, mr: 40, mana: 60,
    skillName: '无限盛宴', behavior: 'inferno_trigger', damageType: 'true',
    skillDesc: '化身虚空女皇倾泻虚空连斩并召唤 1 只虚空灵虫；3★ 觉醒释放全屏真伤风暴！',
    voiceLine: '跪拜在虚空女皇脚下吧！', pitch: 1.12, rate: 1.02, female: true,
  },
];

const ARCHETYPE_FALLBACK: Record<SkeletonArchetype, { glb: string; anims: CharacterModelSpec['animationKeywords'] }> = {
  knight: {
    glb: '/models/kaykit/Knight.glb',
    anims: {
      idle: ['1h_melee_idle', 'idle'],
      move: ['running_a', 'walking_a'],
      attack: ['1h_melee_attack_chop', '1h_melee_attack_slice_diagonal'],
      cast: ['block_attack', '1h_melee_attack_stab'],
      death: ['death_a', 'death_b'],
      victory: ['cheer', 'jump_full_short'],
    },
  },
  barbarian: {
    glb: '/models/kaykit/Barbarian.glb',
    anims: {
      idle: ['2h_melee_idle', 'idle'],
      move: ['running_a', 'walking_a'],
      attack: ['2h_melee_attack_chop', '2h_melee_attack_slice'],
      cast: ['2h_melee_attack_spin', '2h_melee_attack_chop'],
      death: ['death_a', 'death_b'],
      victory: ['2h_melee_attack_spinning', 'cheer'],
    },
  },
  mage: {
    glb: '/models/kaykit/Mage.glb',
    anims: {
      idle: ['idle', 'stand'],
      move: ['walking_a', 'running_a'],
      attack: ['spellcast_shoot', 'spellcasting'],
      cast: ['spellcast_raise', 'spellcast_long'],
      death: ['death_a', 'death_b'],
      victory: ['cheer', 'jump_full_short'],
    },
  },
  rogue: {
    glb: '/models/kaykit/Rogue.glb',
    anims: {
      idle: ['idle', 'stand'],
      move: ['running_b', 'running_a'],
      attack: ['dualwield_melee_attack_chop', 'dualwield_melee_attack_slice', '1h_melee_attack_stab'],
      cast: ['2h_melee_attack_spin', 'dualwield_melee_attack_stab'],
      death: ['death_a', 'death_b'],
      victory: ['sit_floor_idle', 'cheer'],
    },
  },
  archer: {
    glb: '/models/kaykit/Rogue_Hooded.glb',
    anims: {
      idle: ['idle', 'stand'],
      move: ['running_a', 'walking_a'],
      attack: ['2h_ranged_shoot', '1h_ranged_shoot'],
      cast: ['spellcast_shoot', '2h_ranged_shoot'],
      death: ['death_a', 'death_b'],
      victory: ['jump_full_short', 'cheer'],
    },
  },
};

export const EXTRA_42_CHAMPIONS: UnitConfig[] = EXTRA_42_DEFS.map((d) => ({
  id: d.id,
  name: d.name,
  title: d.title,
  roleLabel: d.roleLabel,
  role: d.role,
  traits: d.traits,
  team: 'player',
  star: 1,
  cost: d.cost,
  modelKey: d.id,
  jumpsToBackline: d.jumps,
  stats: {
    maxHp: d.hp,
    maxMana: d.mana,
    startMana: 20,
    attackDamage: d.ad,
    attackSpeed: d.as,
    attackRange: d.range,
    moveSpeed: d.range <= 1 ? 3.5 : 3.4,
    armor: d.armor,
    magicResist: d.mr,
    manaPerAttack: d.role === 'mage' || d.role === 'support' ? 16 : 14,
    critChance: d.role === 'assassin' ? 0.38 : d.role === 'marksman' ? 0.25 : 0.15,
    critMultiplier: d.role === 'assassin' ? 1.55 : 1.42,
  },
  skill: {
    id: `${d.id}_ult`,
    name: d.skillName,
    behavior: d.behavior,
    damageType: d.damageType,
    description: d.skillDesc,
    manaCost: d.mana,
    windupSeconds: d.cost >= 4 ? 0.42 : 0.32,
    recoverySeconds: 0.26,
    damageMultiplier: d.damageType === 'magic' ? 0.5 : 1.65 + d.cost * 0.16,
    bonusDamage: d.damageType === 'magic' ? 165 + d.cost * 48 : 85 + d.cost * 24,
    arrowCount: d.behavior === 'icathian_rain' ? 6 : d.behavior === 'star_surge' ? 5 : undefined,
    aoeRadius: d.behavior === 'cataclysm' || d.behavior === 'star_surge' ? 3.0 : 2.5,
    shieldAmount: d.shieldAmount,
    healAmount: d.healAmount,
    slowPercent: 0.35,
    slowDuration: 2.5,
  },
}));

export const EXTRA_42_MODELS: Record<string, CharacterModelSpec> = Object.fromEntries(
  EXTRA_42_DEFS.map((d) => {
    const arch = ARCHETYPE_FALLBACK[d.archetype];
    // Harmonized champion scale range [0.92, 1.06] so all 60 1★ champions share cohesive TFT proportions!
    const rawScale = d.scale ?? (d.cost === 5 ? 1.05 : 1.0);
    const normalizedScale = Number(Math.max(0.92, Math.min(1.06, 1 + (rawScale - 1) * 0.32)).toFixed(2));
    const spec: CharacterModelSpec = {
      id: d.id,
      displayName: `${d.title}·${d.name}`,
      customPath: `/models/custom/${d.id}.glb`,
      fallbackPath: arch.glb,
      scale: normalizedScale,
      rotationOffsetY: 0,
      tintAlbedo: d.tint,
      tintEmissive: d.emissive,
      hideSubmeshKeywords: d.archetype === 'archer' ? ['knife', 'crossbow', 'dagger'] : d.archetype === 'rogue' ? ['crossbow'] : undefined,
      attachWeapon: d.weapon ?? (d.archetype === 'archer' ? 'frost_bow' : 'none'),
      animationKeywords: arch.anims,
    };
    return [d.id, spec];
  }),
);

export const EXTRA_42_VOICES: Record<string, { line: string; pitch: number; rate: number; preferFemale: boolean }> =
  Object.fromEntries(
    EXTRA_42_DEFS.map((d) => [
      d.id,
      { line: d.voiceLine, pitch: d.pitch, rate: d.rate, preferFemale: d.female },
    ]),
  );
