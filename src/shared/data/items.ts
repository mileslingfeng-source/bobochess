import type { TraitId } from './synergies';

/**
 * Authentic 《星穹弈境 / 星穹弈境》 Full Equipment Arsenal:
 * - 8 Base Components (基础散件)
 * - 2 Special Crafting Components (星穹铸铲 + 星穹秘釜 — 转职/人口冠冕核心组件!)
 * - 36 Combined Complete Items (常规成装)
 * - 3 Tactician's Items (星穹铸铲冠冕 / 星穹秘釜冠冕 / 星穹双釜冠冕 — +1 最大可上阵人口 + 爆金币被动 + 三冠冕无限金币彩蛋!)
 * - 12 Starforge Artifacts (星锻神器)
 * - 12 Radiant Weapons (光明武器)
 * - 16 Craftable Trait Emblems (12阵营 + 4职业转职纹章 — 100% 由星穹铸铲/星穹秘釜 + 基础散件合成!)
 * Total = 89 richly-statted items with real combat passives, 55 symmetric crafting recipes & trait conversions!
 */

export type BaseItemId =
  | 'bf_sword' // 暴风大剑
  | 'recurve_bow' // 反曲之弓
  | 'rod' // 无用大棒
  | 'tear' // 女神之泪
  | 'vest' // 锁子甲
  | 'cloak' // 负极斗篷
  | 'belt' // 巨人腰带
  | 'gloves'; // 拳套

export type SpecialComponentItemId =
  | 'spatula' // 星穹铸铲
  | 'frying_pan'; // 星穹秘釜

export type CraftComponentId = BaseItemId | SpecialComponentItemId;

export type TacticianItemId =
  | 'tacticians_crown' // 星穹铸铲冠冕 (星穹铸铲 + 星穹铸铲)
  | 'tacticians_cape' // 星穹秘釜冠冕 (星穹铸铲 + 星穹秘釜)
  | 'tacticians_shield'; // 星穹双釜冠冕 (星穹秘釜 + 星穹秘釜)

export type CombinedItemId =
  | 'deathblade'
  | 'giant_slayer'
  | 'hextech_gunblade'
  | 'spear_of_shojin'
  | 'edge_of_night'
  | 'bloodthirster'
  | 'steraks_gage'
  | 'infinity_edge'
  | 'red_buff'
  | 'guinsoos_rageblade'
  | 'statikk_shiv'
  | 'titans_resolve'
  | 'runaans_hurricane'
  | 'nashors_tooth'
  | 'last_whisper'
  | 'rabadons_deathcap'
  | 'archangels_staff'
  | 'crownguard'
  | 'ionic_spark'
  | 'morellonomicon'
  | 'jeweled_gauntlet'
  | 'blue_buff'
  | 'protectors_vow'
  | 'adaptive_helm'
  | 'redemption'
  | 'hand_of_justice'
  | 'bramble_vest'
  | 'gargoyle_stoneplate'
  | 'sunfire_cape'
  | 'steadfast_heart'
  | 'dragons_claw'
  | 'evenshroud'
  | 'quicksilver'
  | 'warmogs_armor'
  | 'guardbreaker'
  | 'thiefs_gloves';

export type ArtifactItemId =
  | 'zhonyas_paradox' // 时停沙漏
  | 'deaths_defiance' // 死亡之蔑
  | 'manazane' // 魔蕴
  | 'infinity_force' // 三相之力
  | 'hullcrusher' // 破舰者
  | 'snipers_focus' // 狙击手的专注
  | 'gold_collector' // 收集者
  | 'eternal_winter' // 凛冬之临
  | 'black_cleaver' // 黑色切割者
  | 'anima_visage' // 振奋盔甲
  | 'tricksters_glass' // 欺诈师之镜
  | 'wits_end'; // 智慧末刃

export type RadiantItemId =
  | 'radiant_infinity_edge' // 天顶锋刃 (光明无尽)
  | 'radiant_rabadon' // 圣穹大魔导帽 (光明大帽)
  | 'radiant_guinsoo' // 圣辉狂暴之刃 (光明狂刃)
  | 'radiant_bloodthirster' // 圣洁嗜血魔剑 (光明饮血)
  | 'radiant_warmogs' // 生机巨铠之傲 (光明生机巨铠)
  | 'radiant_shojin' // 圣辉星矛 (光明星矛)
  | 'radiant_jeweled_gauntlet' // 神圣璀璨魔爆手 (光明魔爆)
  | 'radiant_bramble' // 瑰刺背心 (光明反甲)
  | 'radiant_dragons_claw' // 巨龙意志 (光明龙牙)
  | 'radiant_blue_buff' // 圣蓝祝福 (光明蓝霸符)
  | 'radiant_titans' // 泰坦的誓言 (光明泰坦)
  | 'radiant_giant_slayer'; // 恶魔杀手 (光明巨杀)

export type EmblemItemId =
  | 'emblem_demacia'
  | 'emblem_ionia'
  | 'emblem_noxus'
  | 'emblem_freljord'
  | 'emblem_void'
  | 'emblem_shurima'
  | 'emblem_yordle'
  | 'emblem_zaun'
  | 'emblem_shadow_isles'
  | 'emblem_targon'
  | 'emblem_piltover'
  | 'emblem_darkin'
  | 'emblem_sorcerer'
  | 'emblem_warden'
  | 'emblem_mystic'
  | 'emblem_assassin';

export type ItemId =
  | BaseItemId
  | SpecialComponentItemId
  | CombinedItemId
  | TacticianItemId
  | ArtifactItemId
  | RadiantItemId
  | EmblemItemId;
export type ItemCategory =
  | 'component'
  | 'special_component'
  | 'combined'
  | 'tactician'
  | 'artifact'
  | 'radiant'
  | 'emblem';

export interface ItemStats {
  ad?: number;
  ap?: number;
  asPercent?: number;
  hp?: number;
  hpPercent?: number; // e.g. 0.08 => +8% Max HP (Warmog's / Dragon's Claw / Radiant Warmog's)
  armor?: number;
  mr?: number;
  startMana?: number;
  critChance?: number;
  critDamage?: number;
  omnivamp?: number;
  damageAmp?: number; // e.g. 0.15 => +15% total damage amp
  durability?: number; // e.g. 0.12 => 12% damage reduction
  attackRange?: number; // bonus hex range (e.g. +1)
}

export type ItemPassiveTag =
  | 'shojin_mana'
  | 'guinsoo_stack'
  | 'blue_buff'
  | 'quicksilver_cc'
  | 'bloodthirster_shield'
  | 'giant_slayer_amp'
  | 'spell_crit'
  | 'zhonyas_stasis'
  | 'deaths_defiance_bleed'
  | 'gold_collector_exec'
  | 'manazane_surge'
  | 'hullcrusher_isolated'
  | 'anima_regen'
  | 'eternal_winter_chill'
  | 'sniper_distance_amp'
  | 'tricksters_clone'
  | 'wits_end_onhit'
  | 'shred_sunder'
  | 'edge_of_night_stealth'
  | 'burn_wound'
  | 'sunfire_aura'
  | 'gunblade_ally_heal'
  | 'dragons_claw_regen'
  | 'redemption_aura'
  | 'bramble_thorns'
  | 'steraks_shield'
  | 'archangels_ap'
  | 'titans_stack'
  | 'gargoyle_resist'
  | 'crownguard_shield'
  | 'protectors_vow_trigger'
  | 'adaptive_helm_stance'
  | 'hand_of_justice_roll'
  | 'steadfast_heart_dr'
  | 'statikk_chain'
  | 'runaans_bolt'
  | 'nashors_burst'
  | 'ionic_spark_zap'
  | 'evenshroud_aura'
  | 'guardbreaker_amp'
  | 'tactician_crown_gold'
  | 'tactician_cape_gold'
  | 'tactician_shield_gold';

export interface ItemDefinition {
  id: ItemId;
  name: string;
  shortName: string;
  icon: string;
  category: ItemCategory;
  isComponent: boolean;
  recipe?: [CraftComponentId, CraftComponentId];
  grantsTrait?: TraitId;
  grantsTeamSize?: number;
  stats: ItemStats;
  passive?: ItemPassiveTag;
  description: string;
}

export const EMBLEM_ITEMS: EmblemItemId[] = [
  'emblem_demacia',
  'emblem_ionia',
  'emblem_noxus',
  'emblem_freljord',
  'emblem_void',
  'emblem_shurima',
  'emblem_yordle',
  'emblem_zaun',
  'emblem_shadow_isles',
  'emblem_targon',
  'emblem_piltover',
  'emblem_darkin',
  'emblem_sorcerer',
  'emblem_warden',
  'emblem_mystic',
  'emblem_assassin',
];

export const BASE_ITEMS: BaseItemId[] = [
  'bf_sword',
  'recurve_bow',
  'rod',
  'tear',
  'vest',
  'cloak',
  'belt',
  'gloves',
];

export const SPECIAL_COMPONENT_ITEMS: SpecialComponentItemId[] = ['spatula', 'frying_pan'];

export const ALL_CRAFT_COMPONENTS: CraftComponentId[] = [
  ...BASE_ITEMS,
  ...SPECIAL_COMPONENT_ITEMS,
];

export const TACTICIAN_ITEMS: TacticianItemId[] = [
  'tacticians_crown',
  'tacticians_cape',
  'tacticians_shield',
];

export const ARTIFACT_ITEMS: ArtifactItemId[] = [
  'zhonyas_paradox',
  'deaths_defiance',
  'manazane',
  'infinity_force',
  'hullcrusher',
  'snipers_focus',
  'gold_collector',
  'eternal_winter',
  'black_cleaver',
  'anima_visage',
  'tricksters_glass',
  'wits_end',
];

export const RADIANT_ITEMS: RadiantItemId[] = [
  'radiant_infinity_edge',
  'radiant_rabadon',
  'radiant_guinsoo',
  'radiant_bloodthirster',
  'radiant_warmogs',
  'radiant_shojin',
  'radiant_jeweled_gauntlet',
  'radiant_bramble',
  'radiant_dragons_claw',
  'radiant_blue_buff',
  'radiant_titans',
  'radiant_giant_slayer',
];

export const ITEM_DEFINITIONS: Record<ItemId, ItemDefinition> = {
  // === 8 Base Components ===
  bf_sword: { id: 'bf_sword', name: '星铁大剑', shortName: '大剑', icon: '⚔️', category: 'component', isComponent: true, stats: { ad: 12 }, description: '+12 物理攻击力' },
  recurve_bow: { id: 'recurve_bow', name: '反曲之弓', shortName: '攻速弓', icon: '🏹', category: 'component', isComponent: true, stats: { asPercent: 0.12 }, description: '+12% 攻击速度' },
  rod: { id: 'rod', name: '奥术魔棒', shortName: '大棒', icon: '🪄', category: 'component', isComponent: true, stats: { ap: 12 }, description: '+12 法术强度' },
  tear: { id: 'tear', name: '星泉之泪', shortName: '眼泪', icon: '💧', category: 'component', isComponent: true, stats: { startMana: 15 }, description: '+15 初始法力值' },
  vest: { id: 'vest', name: '锁子甲', shortName: '护甲', icon: '🛡️', category: 'component', isComponent: true, stats: { armor: 20 }, description: '+20 护甲' },
  cloak: { id: 'cloak', name: '抗魔斗篷', shortName: '斗篷', icon: '🧣', category: 'component', isComponent: true, stats: { mr: 20 }, description: '+20 魔法抗性' },
  belt: { id: 'belt', name: '巨岩腰带', shortName: '腰带', icon: '🥋', category: 'component', isComponent: true, stats: { hp: 180 }, description: '+180 最大生命值' },
  gloves: { id: 'gloves', name: '拳套', shortName: '拳套', icon: '🥊', category: 'component', isComponent: true, stats: { critChance: 0.2 }, description: '+20% 暴击几率' },

  // === 2 Special Emblem-Crafting Components (星穹铸铲 + 星穹秘釜) ===
  spatula: { id: 'spatula', name: '星穹铸铲', shortName: '星穹铸铲', icon: '🍳', category: 'special_component', isComponent: true, stats: {}, description: '【转职散件】必须做点什么……与任意基础散件合成阵营转职纹章；与星穹铸铲/星穹秘釜合成 +1 最大可上阵人口的冠冕！选秀与野怪法球有几率掉落。' },
  frying_pan: { id: 'frying_pan', name: '星穹秘釜', shortName: '星穹秘釜', icon: '🥘', category: 'special_component', isComponent: true, stats: {}, description: '【转职散件】与任意基础散件合成阵营或职业转职纹章；与星穹铸铲/星穹秘釜合成 +1 最大可上阵人口的冠冕！选秀与野怪法球有几率掉落。' },

  // === 3 Tactician's +1 Max Team Size Items (星穹铸铲冠冕 / 星穹秘釜冠冕 / 星穹双釜冠冕) ===
  tacticians_crown: { id: 'tacticians_crown', name: '星穹铸铲冠冕', shortName: '铲冕', icon: '👑', category: 'tactician', isComponent: false, recipe: ['spatula', 'spatula'], grantsTeamSize: 1, passive: 'tactician_crown_gold', stats: { hp: 100 }, description: '【人口冠冕】你的队伍最大可上阵人口 +1（在装备栏或弈子身上均生效）；携带者所在队伍赢下玩家对战时有 10% 几率掉落 +1 金币！集齐三冠冕可触发无限金币彩蛋！' },
  tacticians_cape: { id: 'tacticians_cape', name: '星穹秘釜冠冕', shortName: '锅铲冕', icon: '🧥', category: 'tactician', isComponent: false, recipe: ['spatula', 'frying_pan'], grantsTeamSize: 1, passive: 'tactician_cape_gold', stats: { hp: 100 }, description: '【人口冠冕】你的队伍最大可上阵人口 +1（在装备栏或弈子身上均生效）；战斗持续 10 秒且携带者存活时有 10% 几率掉落 +1 金币！集齐三冠冕可触发无限金币彩蛋！' },
  tacticians_shield: { id: 'tacticians_shield', name: '星穹双釜冠冕', shortName: '锅冕', icon: '🛡️', category: 'tactician', isComponent: false, recipe: ['frying_pan', 'frying_pan'], grantsTeamSize: 1, passive: 'tactician_shield_gold', stats: { hp: 100 }, description: '【人口冠冕】你的队伍最大可上阵人口 +1（在装备栏或弈子身上均生效）；携带者在玩家对战中阵亡时有 10% 几率掉落 +1 金币！集齐三冠冕可触发无限金币彩蛋！' },

  // === 36 Complete Combined Items ===
  deathblade: { id: 'deathblade', name: '锐利之刃', shortName: '杀人剑', icon: '🗡️', category: 'combined', isComponent: false, recipe: ['bf_sword', 'bf_sword'], stats: { ad: 55, damageAmp: 0.1 }, description: '+55物攻 +10%伤害增幅，极致物理输出。' },
  giant_slayer: { id: 'giant_slayer', name: '巨人杀手', shortName: '巨杀', icon: '🔱', category: 'combined', isComponent: false, recipe: ['bf_sword', 'recurve_bow'], stats: { ad: 25, ap: 25, asPercent: 0.15, damageAmp: 0.08 }, passive: 'giant_slayer_amp', description: '双攻+25、+15%攻速；对高生命坦克额外造成25%伤害增幅。' },
  hextech_gunblade: { id: 'hextech_gunblade', name: '机巧虹吸枪刃', shortName: '科技枪', icon: '🔫', category: 'combined', isComponent: false, recipe: ['bf_sword', 'rod'], stats: { ad: 22, ap: 28, omnivamp: 0.22 }, passive: 'gunblade_ally_heal', description: '+22物攻 +28法强 +22%全能吸血；造成伤害的 25% 还会同步治疗血量百分比最低的己方友军！' },
  spear_of_shojin: { id: 'spear_of_shojin', name: '星极之矛', shortName: '星矛', icon: '🐉', category: 'combined', isComponent: false, recipe: ['bf_sword', 'tear'], stats: { ad: 20, ap: 22, startMana: 15 }, passive: 'shojin_mana', description: '普攻额外回复 +6 点法力值，极速连发技能！' },
  edge_of_night: { id: 'edge_of_night', name: '夜之锋刃', shortName: '夜刃', icon: '🌙', category: 'combined', isComponent: false, recipe: ['bf_sword', 'vest'], stats: { ad: 22, armor: 28, asPercent: 0.15 }, passive: 'edge_of_night_stealth', description: '每场战斗一次：生命值首次降至 60% 以下时立即清除全部负面控制、脱离敌方仇恨并进入 2.2 秒无敌隐身不可选中状态，随后获得 +25% 攻速！' },
  bloodthirster: { id: 'bloodthirster', name: '嗜血魔剑', shortName: '嗜血', icon: '🩸', category: 'combined', isComponent: false, recipe: ['bf_sword', 'cloak'], stats: { ad: 24, ap: 15, mr: 25, omnivamp: 0.26 }, passive: 'bloodthirster_shield', description: '+26%全能吸血，生命低于40%时获得高额护盾！' },
  steraks_gage: { id: 'steraks_gage', name: '泰坦挑战护手', shortName: '血手', icon: '✊', category: 'combined', isComponent: false, recipe: ['bf_sword', 'belt'], stats: { ad: 32, hp: 340, durability: 0.06 }, passive: 'steraks_shield', description: '生命首次降至60%以下时获得30%最大生命护盾，且攻击力永久提升+25%！' },
  infinity_edge: { id: 'infinity_edge', name: '极锋破刃', shortName: '极锋', icon: '💥', category: 'combined', isComponent: false, recipe: ['bf_sword', 'gloves'], stats: { ad: 38, critChance: 0.35, critDamage: 0.35 }, passive: 'spell_crit', description: '+38物攻 +35%暴击 +35%暴伤，且物理技能可以暴击！' },

  red_buff: { id: 'red_buff', name: '赤炎印记', shortName: '赤炎印', icon: '🔥', category: 'combined', isComponent: false, recipe: ['recurve_bow', 'recurve_bow'], stats: { asPercent: 0.42, damageAmp: 0.08 }, passive: 'burn_wound', description: '+42%攻速 +8%增伤，攻击施加5秒重伤(-33%治疗)与每秒灼烧真伤！' },
  guinsoos_rageblade: { id: 'guinsoos_rageblade', name: '星穹狂暴之刃', shortName: '狂刃', icon: '⚡', category: 'combined', isComponent: false, recipe: ['recurve_bow', 'rod'], stats: { ap: 15, asPercent: 0.2 }, passive: 'guinsoo_stack', description: '每次普攻永久叠加 +6% 攻速，越打越快！' },
  statikk_shiv: { id: 'statikk_shiv', name: '星弧电刃', shortName: '电刀', icon: '🌩️', category: 'combined', isComponent: false, recipe: ['recurve_bow', 'tear'], stats: { asPercent: 0.22, ap: 20, startMana: 15 }, passive: 'statikk_chain', description: '+22%攻速 +20法强 +15蓝；每第 3 次普攻释放 4 目标连锁闪电，造成魔法伤害并施加 30% 魔抗击碎！' },
  titans_resolve: { id: 'titans_resolve', name: '泰坦的坚决', shortName: '泰坦', icon: '⚙️', category: 'combined', isComponent: false, recipe: ['recurve_bow', 'vest'], stats: { armor: 20, asPercent: 0.15 }, passive: 'titans_stack', description: '攻击或受击叠加 +2% 攻击力与 +2 法强（最高 25 层），体型随层数增大；叠满 25 层额外获得 +20 双抗、+15% 最大生命值、巨型体型并免疫控制！' },
  runaans_hurricane: { id: 'runaans_hurricane', name: '星风连弩', shortName: '飓风', icon: '🌪️', category: 'combined', isComponent: false, recipe: ['recurve_bow', 'cloak'], stats: { ad: 25, asPercent: 0.15, mr: 20 }, passive: 'runaans_bolt', description: '+25物攻 +15%攻速 +20魔抗；每次普攻向附近另一名敌人额外发射 55% 攻击力的分裂箭矢！' },
  nashors_tooth: { id: 'nashors_tooth', name: '星蚀之牙', shortName: '星牙', icon: '🦷', category: 'combined', isComponent: false, recipe: ['recurve_bow', 'belt'], stats: { ap: 25, asPercent: 0.15, hp: 180 }, passive: 'nashors_burst', description: '+25法强 +15%攻速 +180生命；每次施放技能后获得 5 秒 +40% 攻击速度爆发！' },
  last_whisper: { id: 'last_whisper', name: '破甲轻语', shortName: '轻语', icon: '🎯', category: 'combined', isComponent: false, recipe: ['recurve_bow', 'gloves'], stats: { ad: 26, asPercent: 0.24, critChance: 0.22 }, passive: 'shred_sunder', description: '+26物攻 +24%攻速 +22%暴击，攻击撕裂30%护甲！' },

  rabadons_deathcap: { id: 'rabadons_deathcap', name: '星穹大魔导帽', shortName: '大帽', icon: '🎩', category: 'combined', isComponent: false, recipe: ['rod', 'rod'], stats: { ap: 68, damageAmp: 0.15 }, description: '+68 巨额法术强度 +15%伤害增幅，法师核弹装！' },
  archangels_staff: { id: 'archangels_staff', name: '圣穹法杖', shortName: '圣杖', icon: '👼', category: 'combined', isComponent: false, recipe: ['rod', 'tear'], stats: { ap: 48, startMana: 20 }, passive: 'archangels_ap', description: '+48法强 +20初始蓝，战斗中每 5 秒永久叠加 +30 法术强度！' },
  crownguard: { id: 'crownguard', name: '冕卫', shortName: '冕卫', icon: '👑', category: 'combined', isComponent: false, recipe: ['rod', 'vest'], stats: { ap: 20, armor: 20, hp: 180 }, passive: 'crownguard_shield', description: '开局获得 25% 最大生命值的 8 秒护盾；护盾消散或破碎后转化为 +25 永久法强！' },
  ionic_spark: { id: 'ionic_spark', name: '雷弧火花', shortName: '离子', icon: '💫', category: 'combined', isComponent: false, recipe: ['rod', 'cloak'], stats: { ap: 20, mr: 25, hp: 200 }, passive: 'ionic_spark_zap', description: '削减 2 格内敌人 30% 魔抗；附近敌人施法时降下 160% 最大蓝量的魔法雷击！' },
  morellonomicon: { id: 'morellonomicon', name: '烬炎秘典', shortName: '烬典', icon: '📕', category: 'combined', isComponent: false, recipe: ['rod', 'belt'], stats: { ap: 34, hp: 240, asPercent: 0.12, damageAmp: 0.08 }, passive: 'burn_wound', description: '攻击与技能施加5秒重伤(-33%治疗)与每秒百分比真伤灼烧！' },
  jeweled_gauntlet: { id: 'jeweled_gauntlet', name: '璀璨魔爆手', shortName: '魔爆', icon: '💎', category: 'combined', isComponent: false, recipe: ['rod', 'gloves'], stats: { ap: 40, critChance: 0.35, critDamage: 0.32 }, passive: 'spell_crit', description: '+40法强 +35%暴击 +32%暴伤，且技能可以触发暴击！' },

  blue_buff: { id: 'blue_buff', name: '星蓝印记', shortName: '星蓝印', icon: '🔵', category: 'combined', isComponent: false, recipe: ['tear', 'tear'], stats: { ad: 18, ap: 24, startMana: 35, damageAmp: 0.08 }, passive: 'blue_buff', description: '-10最大蓝量、+35初始蓝，施法后立刻回复15蓝量；参与击杀后获得8秒+8%额外伤害增幅！' },
  protectors_vow: { id: 'protectors_vow', name: '星盾誓约', shortName: '冰甲', icon: '💠', category: 'combined', isComponent: false, recipe: ['tear', 'vest'], stats: { armor: 20, startMana: 30 }, passive: 'protectors_vow_trigger', description: '+30初始蓝；生命首次降至 40% 以下时获得 25% 最大生命护盾、+20 双抗并立刻回复 +20 蓝！' },
  adaptive_helm: { id: 'adaptive_helm', name: '适应性头盔', shortName: '头盔', icon: '🪖', category: 'combined', isComponent: false, recipe: ['tear', 'cloak'], stats: { mr: 20, startMana: 15 }, passive: 'adaptive_helm_stance', description: '前 2 排激活【磐石】(+40双抗，受击+1蓝)；后 2 排激活【秘术】(+15法强，每3秒+10蓝)！' },
  redemption: { id: 'redemption', name: '救赎', shortName: '救赎', icon: '💚', category: 'combined', isComponent: false, recipe: ['tear', 'belt'], stats: { hp: 250, startMana: 15, durability: 0.1 }, passive: 'redemption_aura', description: '每 5 秒释放群体治疗波，为 2 格内友军回复 15% 已损生命值（独立计时，不与日炎冲突）！' },
  hand_of_justice: { id: 'hand_of_justice', name: '正义之手', shortName: '正义', icon: '⚖️', category: 'combined', isComponent: false, recipe: ['tear', 'gloves'], stats: { ad: 15, ap: 15, critChance: 0.2, startMana: 15, omnivamp: 0.15 }, passive: 'hand_of_justice_roll', description: '开战随机翻倍强化一项：【暴怒】额外 +15 双攻 或【嗜血】额外 +15% 全能吸血！' },

  bramble_vest: { id: 'bramble_vest', name: '荆棘铁甲', shortName: '反甲', icon: '🦔', category: 'combined', isComponent: false, recipe: ['vest', 'vest'], stats: { armor: 70, hp: 200, durability: 0.1 }, passive: 'bramble_thorns', description: '+70护甲，暴击伤害减半且每 2 秒受击爆发周围荆棘反伤！' },
  gargoyle_stoneplate: { id: 'gargoyle_stoneplate', name: '磐石重板甲', shortName: '板甲', icon: '🗿', category: 'combined', isComponent: false, recipe: ['vest', 'cloak'], stats: { armor: 30, mr: 30, hp: 150 }, passive: 'gargoyle_resist', description: '+30双抗 +150生命；每有 1 名敌方单位以携带者为目标，动态额外获得 +10 护甲与 +10 魔抗！' },
  sunfire_cape: { id: 'sunfire_cape', name: '炽阳战披', shortName: '炽披', icon: '☀️', category: 'combined', isComponent: false, recipe: ['vest', 'belt'], stats: { armor: 32, hp: 420, durability: 0.06 }, passive: 'sunfire_aura', description: '+32护甲 +420生命，每 2 秒自动灼烧 2 格内敌军并施加 5 秒重伤(-33%治疗)！' },
  steadfast_heart: { id: 'steadfast_heart', name: '坚定之心', shortName: '坚心', icon: '❤️‍🔥', category: 'combined', isComponent: false, recipe: ['vest', 'gloves'], stats: { armor: 25, hp: 250, critChance: 0.2 }, passive: 'steadfast_heart_dr', description: '生命高于 50% 时享 15% 高额伤害减免，低于等于 50% 时享 8% 伤害减免！' },

  dragons_claw: { id: 'dragons_claw', name: '星龙魔抗爪', shortName: '龙爪', icon: '🐲', category: 'combined', isComponent: false, recipe: ['cloak', 'cloak'], stats: { mr: 75, hp: 240, hpPercent: 0.09, durability: 0.1 }, passive: 'dragons_claw_regen', description: '+75魔抗 +9%最大生命值；每 2 秒自动回复 5% 最大生命值，法系克星！' },
  evenshroud: { id: 'evenshroud', name: '暮影破甲袍', shortName: '薄暮', icon: '🌌', category: 'combined', isComponent: false, recipe: ['cloak', 'belt'], stats: { mr: 25, hp: 250 }, passive: 'evenshroud_aura', description: '削减 2 格内敌人 30% 护甲；且战斗前 10 秒额外获得 +25 护甲与 +25 魔抗！' },
  quicksilver: { id: 'quicksilver', name: '水银', shortName: '水银', icon: '💨', category: 'combined', isComponent: false, recipe: ['cloak', 'gloves'], stats: { mr: 28, asPercent: 0.34, critChance: 0.22 }, passive: 'quicksilver_cc', description: '开局14秒霸体免疫控制，并+34%攻速！' },

  warmogs_armor: { id: 'warmogs_armor', name: '生机巨铠', shortName: '巨铠', icon: '💚', category: 'combined', isComponent: false, recipe: ['belt', 'belt'], stats: { hp: 780, hpPercent: 0.08, durability: 0.06 }, description: '+780 基础生命 +8% 最大生命值 +6%减伤，前排血牛核心！' },
  guardbreaker: { id: 'guardbreaker', name: '破防者', shortName: '破防', icon: '🔨', category: 'combined', isComponent: false, recipe: ['belt', 'gloves'], stats: { ad: 18, ap: 18, hp: 200, critChance: 0.2 }, passive: 'guardbreaker_amp', description: '攻击或技能命中带护盾目标后，立即获得 3 秒 +25% 伤害增幅！' },
  thiefs_gloves: { id: 'thiefs_gloves', name: '百变巧手套', shortName: '窃贼', icon: '🧤', category: 'combined', isComponent: false, recipe: ['gloves', 'gloves'], stats: { hp: 150, critChance: 0.2 }, description: '【占用全部3格】穿戴后立即且每回合开局为携带者偷取 2 件随机临时成装（品质随玩家等级提升），无法再穿戴其他装备' },

  // === 12 Authentic 《星穹弈境》 Starforge Artifacts (星锻神器) ===
  zhonyas_paradox: { id: 'zhonyas_paradox', name: '时停沙漏', shortName: '时停', icon: '⏳', category: 'artifact', isComponent: false, stats: { ap: 45, armor: 30, mr: 30 }, passive: 'zhonyas_stasis', description: '【星锻神器】+45法强 +30护甲 +30魔抗；生命首次降至40%以下时锁血凝滞进入3秒金身无敌不可选中状态，清除负面控制并脱离仇恨！' },
  deaths_defiance: { id: 'deaths_defiance', name: '冥誓利刃', shortName: '冥誓', icon: '⚔️', category: 'artifact', isComponent: false, stats: { ad: 50, asPercent: 0.25, armor: 30, omnivamp: 0.25 }, passive: 'deaths_defiance_bleed', description: '【星锻神器】+50物攻 +25%攻速 +30护甲 +25%全能吸血；所受伤害的 50% 转化为 4 秒内的非致命持续流血！' },
  manazane: { id: 'manazane', name: '魔蕴', shortName: '魔蕴', icon: '🔮', category: 'artifact', isComponent: false, stats: { ad: 15, ap: 15, asPercent: 0.15, startMana: 15 }, passive: 'manazane_surge', description: '【星锻神器】+15双攻 +15%攻速 +15初始法力；每场战斗首次施放技能后额外回复 120 点法力值！' },
  infinity_force: { id: 'infinity_force', name: '三芒星耀', shortName: '三芒', icon: '🔺', category: 'artifact', isComponent: false, stats: { hp: 250, ad: 25, ap: 25, asPercent: 0.25, armor: 25, mr: 25, startMana: 25, critChance: 0.25 }, description: '【星锻神器】全能极品：+250生命 +25双攻 +25%攻速 +25双抗 +25初始蓝 +25%暴击几率！' },
  hullcrusher: { id: 'hullcrusher', name: '裂舟巨锤', shortName: '破舰', icon: '⚓', category: 'artifact', isComponent: false, stats: { armor: 35, mr: 35, asPercent: 0.3 }, passive: 'hullcrusher_isolated', description: '【星锻神器】+35护甲 +35魔抗 +30%攻速；战斗开始时若相邻 1 格内没有己方友军，额外获得 +600 最大生命值！' },
  snipers_focus: { id: 'snipers_focus', name: '鹰眼狙击镜', shortName: '狙击镜', icon: '🔭', category: 'artifact', isComponent: false, stats: { ad: 15, ap: 15, asPercent: 0.15, attackRange: 1 }, passive: 'sniper_distance_amp', description: '【星锻神器】+15双攻 +15%攻速 +1 攻击距离；携带者与目标之间每相隔 1 格，伤害永久提升 +9%！' },
  gold_collector: { id: 'gold_collector', name: '赏金收割枪', shortName: '赏金收割枪', icon: '🪙', category: 'artifact', isComponent: false, stats: { ad: 30, critChance: 0.2 }, passive: 'gold_collector_exec', description: '【星锻神器】+30物攻 +20%暴击；处决生命低于 12% 的敌军（不穿透夜刃/时停无敌），玩家对战中每次处决掉落 +1 金币！' },
  eternal_winter: { id: 'eternal_winter', name: '霜寒永冬甲', shortName: '凛冬', icon: '🧊', category: 'artifact', isComponent: false, stats: { hp: 200, armor: 20 }, passive: 'eternal_winter_chill', description: '【星锻神器】+200生命 +20护甲；对携带者造成伤害的敌军攻速降低 20% 持续 2 秒，累计受击 7 次后直接冰冻目标 1.5 秒！' },
  black_cleaver: { id: 'black_cleaver', name: '暗铁破甲斧', shortName: '破甲斧', icon: '🪓', category: 'artifact', isComponent: false, stats: { hp: 250, ad: 25 }, passive: 'shred_sunder', description: '【星锻神器】+250生命 +25物攻；伤害敌军时施加 30% 护甲击碎与 30% 魔抗击碎，持续 5 秒！' },
  anima_visage: { id: 'anima_visage', name: '灵泉疗愈甲', shortName: '振奋', icon: '🌿', category: 'artifact', isComponent: false, stats: { hp: 450, mr: 25 }, passive: 'anima_regen', description: '【星锻神器】+450生命 +25魔抗；每秒回复 2.5% 最大生命值，且自身受到的治疗效果提升 20%！' },
  tricksters_glass: { id: 'tricksters_glass', name: '幻影双生镜', shortName: '镜子', icon: '🪞', category: 'artifact', isComponent: false, stats: { armor: 15, mr: 15, asPercent: 0.15, critChance: 0.15 }, passive: 'tricksters_clone', description: '【星锻神器】+15双抗 +15%攻速 +15%暴击；战斗开始时召唤一个 70% 最大生命、+30% 最大蓝量的携带者真实 3D 镜像分身！' },
  wits_end: { id: 'wits_end', name: '灵智雷鸣刃', shortName: '智慧', icon: '⚡', category: 'artifact', isComponent: false, stats: { asPercent: 0.3, mr: 30 }, passive: 'wits_end_onhit', description: '【星锻神器】+30%攻速 +30魔抗；普攻附带 42~80（随阶段成长）额外魔法伤害，并按造成魔法伤害的 35% 回复生命！' },

  // === 12 Iconic Radiant Weapons (光明武器) ===
  radiant_infinity_edge: { id: 'radiant_infinity_edge', name: '天顶锋刃', shortName: '圣极锋', icon: '✨', category: 'radiant', isComponent: false, stats: { ad: 72, critChance: 0.75, critDamage: 0.55, damageAmp: 0.16 }, passive: 'spell_crit', description: '【光明武器】+72物攻 +75%暴击 +55%暴伤 +16%增伤，技能必可暴击！' },
  radiant_rabadon: { id: 'radiant_rabadon', name: '圣穹大魔导帽', shortName: '光大帽', icon: '👑', category: 'radiant', isComponent: false, stats: { ap: 125, damageAmp: 0.32 }, description: '【光明武器】+125 毁天灭地法术强度 +32%伤害增幅，一发清屏！' },
  radiant_guinsoo: { id: 'radiant_guinsoo', name: '圣辉狂暴之刃', shortName: '圣狂刃', icon: '🌟', category: 'radiant', isComponent: false, stats: { ap: 30, asPercent: 0.45, damageAmp: 0.14 }, passive: 'guinsoo_stack', description: '【光明武器】初始+45%攻速，每次普攻叠加 +10% 攻速（最高30层），瞬间拉满 5.0 攻速上限！' },
  radiant_bloodthirster: { id: 'radiant_bloodthirster', name: '圣洁嗜血魔剑', shortName: '圣嗜血', icon: '💖', category: 'radiant', isComponent: false, stats: { ad: 52, ap: 35, mr: 45, omnivamp: 0.45, durability: 0.12 }, passive: 'bloodthirster_shield', description: '【光明武器】+45%恐怖全能吸血，生命低于40%触发 40% 最大生命圣光巨盾！' },
  radiant_warmogs: { id: 'radiant_warmogs', name: '圣辉生机铠', shortName: '圣巨铠', icon: '💚', category: 'radiant', isComponent: false, stats: { hp: 1450, hpPercent: 0.15, durability: 0.16 }, passive: 'anima_regen', description: '【光明武器】+1450生命 +15%最大生命值 +16%减伤，且每秒持续回血！' },
  radiant_shojin: { id: 'radiant_shojin', name: '圣辉星矛', shortName: '圣星矛', icon: '🌠', category: 'radiant', isComponent: false, stats: { ad: 42, ap: 45, startMana: 30, damageAmp: 0.15 }, passive: 'shojin_mana', description: '【光明武器】双攻+45、+30初始蓝，每次普攻额外回复 +10 点法力！' },
  radiant_jeweled_gauntlet: { id: 'radiant_jeweled_gauntlet', name: '圣辉魔爆手', shortName: '圣魔爆', icon: '💎', category: 'radiant', isComponent: false, stats: { ap: 78, critChance: 0.75, critDamage: 0.55, damageAmp: 0.15 }, passive: 'spell_crit', description: '【光明武器】+78法强 +75%暴击 +55%暴伤，技能暴击毁灭打击！' },
  radiant_bramble: { id: 'radiant_bramble', name: '瑰刺背心', shortName: '光反甲', icon: '🛡️', category: 'radiant', isComponent: false, stats: { armor: 125, hp: 520, durability: 0.2 }, passive: 'bramble_thorns', description: '【光明武器】+125护甲 +520生命 +20%减伤，暴击减半并爆发高额荆棘反伤！' },
  radiant_dragons_claw: { id: 'radiant_dragons_claw', name: '巨龙意志', shortName: '圣龙爪', icon: '🐉', category: 'radiant', isComponent: false, stats: { mr: 130, hp: 520, hpPercent: 0.15, durability: 0.2 }, passive: 'dragons_claw_regen', description: '【光明武器】+130魔抗 +15%最大生命 +20%减伤，每 2 秒回复 8% 最大生命！' },
  radiant_blue_buff: { id: 'radiant_blue_buff', name: '圣蓝祝福', shortName: '圣蓝印', icon: '💠', category: 'radiant', isComponent: false, stats: { ad: 38, ap: 52, startMana: 50, damageAmp: 0.22 }, passive: 'blue_buff', description: '【光明武器】+50初始蓝、-10蓝耗 +22%增伤，施法回25蓝，参与击杀获得8秒+20%爆发增伤！' },
  radiant_titans: { id: 'radiant_titans', name: '泰坦的誓言', shortName: '光泰坦', icon: '⚡', category: 'radiant', isComponent: false, stats: { armor: 40, asPercent: 0.3, durability: 0.1 }, passive: 'titans_stack', description: '【光明武器】攻击或受击叠加 +3 双攻（最高 25 层）；叠满额外 +40 双抗与永久霸体免控！' },
  radiant_giant_slayer: { id: 'radiant_giant_slayer', name: '恶魔杀手', shortName: '光巨杀', icon: '🔥', category: 'radiant', isComponent: false, stats: { ad: 48, ap: 48, asPercent: 0.3, damageAmp: 0.32 }, passive: 'giant_slayer_amp', description: '【光明武器】双攻+48 +30%攻速 +32%增伤，对高血坦克额外造成 +50% 毁灭增伤！' },

  // === 16 Craftable Trait Emblems (12阵营 + 4经典职业 — 100% 由星穹铸铲 / 星穹秘釜 + 8大散件合成!) ===
  // Spatula (星穹铸铲) × 8 Base Components
  emblem_noxus: { id: 'emblem_noxus', name: '赤铁帝国纹章', shortName: '赤铁转', icon: '🩸', category: 'emblem', isComponent: false, recipe: ['spatula', 'bf_sword'], grantsTrait: 'noxus', stats: { hp: 220, ad: 18, ap: 18 }, description: '【转职纹章 · 星穹铸铲+大剑】携带者获得【赤铁帝国】阵营羁绊，+220生命 +18双攻！助力冲击 9赤铁帝国。' },
  emblem_ionia: { id: 'emblem_ionia', name: '绯樱灵域纹章', shortName: '绯樱转', icon: '🌸', category: 'emblem', isComponent: false, recipe: ['spatula', 'recurve_bow'], grantsTrait: 'ionia', stats: { hp: 180, asPercent: 0.2, ap: 15 }, description: '【转职纹章 · 星穹铸铲+反曲弓】携带者获得【绯樱灵域】阵营羁绊，+180生命 +20%攻速 +15法强！助力冲击 10绯樱灵域。' },
  emblem_void: { id: 'emblem_void', name: '虚空纹章', shortName: '虚空转', icon: '🟣', category: 'emblem', isComponent: false, recipe: ['spatula', 'rod'], grantsTrait: 'void', stats: { hp: 180, ap: 22, asPercent: 0.16 }, description: '【转职纹章 · 星穹铸铲+大棒】携带者获得【虚空】阵营羁绊，+180生命 +22法强 +16%攻速！助力冲击 6虚空棱彩灭世星蚀巨兽。' },
  emblem_yordle: { id: 'emblem_yordle', name: '星灵秘族纹章', shortName: '星灵转', icon: '🍄', category: 'emblem', isComponent: false, recipe: ['spatula', 'tear'], grantsTrait: 'yordle', stats: { hp: 160, asPercent: 0.22, startMana: 15 }, description: '【转职纹章 · 星穹铸铲+眼泪】携带者获得【星灵秘族】阵营羁绊，+160生命 +22%攻速 +15初始蓝！助力冲击 7星灵。' },
  emblem_demacia: { id: 'emblem_demacia', name: '圣穹光庭纹章', shortName: '光庭转', icon: '⚜️', category: 'emblem', isComponent: false, recipe: ['spatula', 'vest'], grantsTrait: 'demacia', stats: { hp: 200, armor: 20, mr: 20 }, description: '【转职纹章 · 星穹铸铲+锁子甲】携带者获得【圣穹光庭】阵营羁绊，+200生命 +20双抗！助力凑齐 9圣穹光庭棱彩大羁绊。' },
  emblem_targon: { id: 'emblem_targon', name: '星陨圣峰纹章', shortName: '圣峰转', icon: '🌟', category: 'emblem', isComponent: false, recipe: ['spatula', 'cloak'], grantsTrait: 'targon', stats: { hp: 200, ap: 22, durability: 0.08 }, description: '【转职纹章 · 星穹铸铲+斗篷】携带者获得【星陨圣峰】阵营羁绊，+200生命 +22法强 +8%减伤！助力冲击 6星陨圣峰。' },
  emblem_freljord: { id: 'emblem_freljord', name: '极霜北境纹章', shortName: '极地转', icon: '❄️', category: 'emblem', isComponent: false, recipe: ['spatula', 'belt'], grantsTrait: 'freljord', stats: { hp: 240, armor: 18, mr: 18 }, description: '【转职纹章 · 星穹铸铲+腰带】携带者获得【极霜北境】阵营羁绊，+240生命 +18双抗！助力冲击 8极霜北境。' },
  emblem_piltover: { id: 'emblem_piltover', name: '机巧城邦纹章', shortName: '机巧转', icon: '🦖', category: 'emblem', isComponent: false, recipe: ['spatula', 'gloves'], grantsTrait: 'piltover', stats: { hp: 200, ad: 18, ap: 18, critChance: 0.15 }, description: '【转职纹章 · 星穹铸铲+拳套】携带者获得【机巧城邦】阵营羁绊，+200生命 +18双攻 +15%暴击！助力冲击 5机巧城邦灭世霸王龙。' },

  // Frying Pan (星穹秘釜) × 8 Base Components
  emblem_darkin: { id: 'emblem_darkin', name: '星蚀古神纹章', shortName: '星蚀古神转', icon: '😈', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'bf_sword'], grantsTrait: 'darkin', stats: { hp: 200, ad: 24, omnivamp: 0.14 }, description: '【转职纹章 · 星穹秘釜+大剑】携带者获得【星蚀古神】阵营羁绊，+200生命 +24物攻 +14%吸血！助力冲击 5星蚀古神。' },
  emblem_shurima: { id: 'emblem_shurima', name: '鎏金沙海纹章', shortName: '沙海转', icon: '☀️', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'recurve_bow'], grantsTrait: 'shurima', stats: { hp: 220, asPercent: 0.18, ap: 18 }, description: '【转职纹章 · 星穹秘釜+反曲弓】携带者获得【鎏金沙海】阵营羁绊，+220生命 +18%攻速 +18法强！助力冲击 5鎏金沙海棱彩。' },
  emblem_sorcerer: { id: 'emblem_sorcerer', name: '法师纹章', shortName: '法师转', icon: '🔮', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'rod'], grantsTrait: 'sorcerer', stats: { ap: 22, startMana: 15 }, description: '【转职纹章 · 星穹秘釜+大棒】携带者获得【法师】职业羁绊，+22法强 +15初始蓝！法系核爆核心。' },
  emblem_shadow_isles: { id: 'emblem_shadow_isles', name: '幽冥古境纹章', shortName: '暗影转', icon: '👻', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'tear'], grantsTrait: 'shadow_isles', stats: { hp: 200, startMana: 20, omnivamp: 0.12 }, description: '【转职纹章 · 星穹秘釜+眼泪】携带者获得【幽冥古境】阵营羁绊，+200生命 +20蓝 +12%吸血！助力冲击 6幽冥古境。' },
  emblem_warden: { id: 'emblem_warden', name: '重装护卫纹章', shortName: '重装转', icon: '🛡️', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'vest'], grantsTrait: 'warden', stats: { hp: 200, armor: 28, durability: 0.06 }, description: '【转职纹章 · 星穹秘釜+锁子甲】携带者获得【重装护卫】职业羁绊，+200生命 +28护甲 +6%减伤！铜墙铁壁前排。' },
  emblem_mystic: { id: 'emblem_mystic', name: '秘术师纹章', shortName: '秘术转', icon: '💠', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'cloak'], grantsTrait: 'mystic', stats: { hp: 180, mr: 32, startMana: 15 }, description: '【转职纹章 · 星穹秘釜+斗篷】携带者获得【秘术师】职业羁绊，+180生命 +32魔抗 +15初始蓝！全队法抗与解控。' },
  emblem_zaun: { id: 'emblem_zaun', name: '深渊炼城纹章', shortName: '深渊炼城转', icon: '⚗️', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'belt'], grantsTrait: 'zaun', stats: { hp: 220, asPercent: 0.2, omnivamp: 0.1 }, description: '【转职纹章 · 星穹秘釜+腰带】携带者获得【深渊炼城】阵营羁绊，+220生命 +20%攻速 +10%吸血！助力冲击 7深渊炼城棱彩。' },
  emblem_assassin: { id: 'emblem_assassin', name: '刺客纹章', shortName: '刺客转', icon: '🗡️', category: 'emblem', isComponent: false, recipe: ['frying_pan', 'gloves'], grantsTrait: 'assassin', stats: { ad: 18, critChance: 0.22, critDamage: 0.2 }, description: '【转职纹章 · 星穹秘釜+拳套】携带者获得【刺客】职业羁绊，开战跃袭敌方后排，+18物攻 +22%暴击 +20%暴伤！' },
};

const RECIPE_MAP = new Map<string, ItemId>();
for (const def of Object.values(ITEM_DEFINITIONS)) {
  if (!def.isComponent && def.recipe) {
    const [a, b] = def.recipe;
    RECIPE_MAP.set(`${a}+${b}`, def.id);
    RECIPE_MAP.set(`${b}+${a}`, def.id);
  }
}

export function combineComponents(a: ItemId, b: ItemId): ItemId | null {
  return RECIPE_MAP.get(`${a}+${b}`) ?? null;
}

export function randomBaseComponent(): BaseItemId {
  return BASE_ITEMS[Math.floor(Math.random() * BASE_ITEMS.length)];
}

export function randomSpecialComponent(rng: () => number = Math.random): SpecialComponentItemId {
  return SPECIAL_COMPONENT_ITEMS[Math.floor(rng() * SPECIAL_COMPONENT_ITEMS.length) % SPECIAL_COMPONENT_ITEMS.length];
}

export function randomTacticianItem(rng: () => number = Math.random): TacticianItemId {
  return TACTICIAN_ITEMS[Math.floor(rng() * TACTICIAN_ITEMS.length) % TACTICIAN_ITEMS.length];
}

/**
 * Authentic 《星穹弈境 / 星穹弈境》 Fair Component Drop Bag (散件公平袋防保底机制):
 * Starts with 1 copy of each of the 8 Base Components (shuffled). Draws without replacement
 * until empty, then refills — preventing extreme RNG streaks like 5 Giant's Belts in a row!
 */
export class FairComponentBag {
  private bag: BaseItemId[] = [];
  private rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    this.refill();
  }

  private refill(): void {
    this.bag = [...BASE_ITEMS];
    for (let i = this.bag.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
    }
  }

  public draw(): BaseItemId {
    if (this.bag.length === 0) this.refill();
    return this.bag.pop() ?? randomBaseComponent();
  }

  public reset(): void {
    this.bag = [];
    this.refill();
  }
}

export function randomCombinedItem(): CombinedItemId {
  const combined = Object.values(ITEM_DEFINITIONS).filter((i) => i.category === 'combined');
  return combined[Math.floor(Math.random() * combined.length)].id as CombinedItemId;
}

export function randomArtifactItem(): ArtifactItemId {
  return ARTIFACT_ITEMS[Math.floor(Math.random() * ARTIFACT_ITEMS.length)];
}

export function randomRadiantItem(): RadiantItemId {
  return RADIANT_ITEMS[Math.floor(Math.random() * RADIANT_ITEMS.length)];
}

export function randomEmblemItem(preferredTraits?: TraitId[]): EmblemItemId {
  if (preferredTraits && preferredTraits.length > 0) {
    const matching = EMBLEM_ITEMS.filter((id) => {
      const gt = ITEM_DEFINITIONS[id].grantsTrait;
      return gt && preferredTraits.includes(gt);
    });
    if (matching.length > 0) {
      return matching[Math.floor(Math.random() * matching.length)];
    }
  }
  return EMBLEM_ITEMS[Math.floor(Math.random() * EMBLEM_ITEMS.length)];
}

/**
 * Computes a champion's effective traits = native traits + any equipped Origin Trait Emblems (deduplicated!).
 */
export function getUnitEffectiveTraits(baseTraits: TraitId[], items: ItemId[]): TraitId[] {
  let extra: TraitId[] | null = null;
  for (const itemId of items) {
    const gt = ITEM_DEFINITIONS[itemId]?.grantsTrait;
    if (gt && !baseTraits.includes(gt)) {
      if (!extra) extra = [...baseTraits];
      if (!extra.includes(gt)) extra.push(gt);
    }
  }
  return extra ?? baseTraits;
}
