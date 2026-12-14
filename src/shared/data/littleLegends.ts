export type LittleLegendRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface LittleLegendRarityMeta {
  id: LittleLegendRarity;
  label: string;
  badge: string;
  color: string;
  glow: string;
  craftShards: number;
  duplicateShards: number;
  pullWeight: number; // Relative weight when a full Little Legend drops
  shardDropMin: number;
  shardDropMax: number;
}

export const LITTLE_LEGEND_RARITY_META: Record<LittleLegendRarity, LittleLegendRarityMeta> = {
  common: {
    id: 'common',
    label: '普通',
    badge: '普通',
    color: '#e2e8f0',
    glow: 'rgba(226, 232, 240, 0.35)',
    craftShards: 20,
    duplicateShards: 10,
    pullWeight: 48,
    shardDropMin: 4,
    shardDropMax: 10,
  },
  uncommon: {
    id: 'uncommon',
    label: '精良',
    badge: '精良',
    color: '#4ade80',
    glow: 'rgba(74, 222, 128, 0.42)',
    craftShards: 40,
    duplicateShards: 20,
    pullWeight: 28,
    shardDropMin: 5,
    shardDropMax: 12,
  },
  rare: {
    id: 'rare',
    label: '稀有',
    badge: '稀有',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.48)',
    craftShards: 80,
    duplicateShards: 40,
    pullWeight: 15,
    shardDropMin: 6,
    shardDropMax: 15,
  },
  epic: {
    id: 'epic',
    label: '史诗',
    badge: '史诗',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.56)',
    craftShards: 150,
    duplicateShards: 75,
    pullWeight: 7.2,
    shardDropMin: 8,
    shardDropMax: 18,
  },
  legendary: {
    id: 'legendary',
    label: '传说',
    badge: '传说',
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.68)',
    craftShards: 300,
    duplicateShards: 150,
    pullWeight: 1.8,
    shardDropMin: 12,
    shardDropMax: 24,
  },
};

export const LITTLE_LEGEND_RARITY_ORDER: LittleLegendRarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
];

export type LittleLegendArchetype =
  | 'jiuweihu'
  | 'qinglong'
  | 'baihu'
  | 'zhuque'
  | 'qilin'
  | 'taotie'
  | 'kunpeng'
  | 'baize';

export type LittleLegendSpeciesId =
  // 8 Common (白·普通)
  | 'yuntuan'
  | 'qingzhu'
  | 'xingchen'
  | 'chier_fox'
  | 'shuangtang'
  | 'xiangguo'
  | 'shanhu'
  | 'nuanlu'
  // 7 Uncommon (绿·精良)
  | 'cuiyu'
  | 'fengling'
  | 'hupo_gui'
  | 'shuangyue'
  | 'chiyan_shi'
  | 'qingci_li'
  | 'senling_lu'
  // 6 Rare (蓝·稀有)
  | 'jiuweihu'
  | 'baihu'
  | 'taotie'
  | 'baize'
  | 'xingyuan_jelly'
  | 'leiming_wolf'
  // 4 Epic (紫·史诗)
  | 'qinglong'
  | 'zhuque'
  | 'qilin'
  | 'youming_feng'
  // 3 Legendary (金·传说)
  | 'kunpeng'
  | 'xingqiong_long'
  | 'jiutian_huang';

export interface LittleLegendConfig {
  id: LittleLegendSpeciesId;
  name: string;
  title: string;
  rarity: LittleLegendRarity;
  archetype: LittleLegendArchetype;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  auraHex: string;
  glowHex: string;
  eyeHex: string;
  badge: string;
  origin: string;
  poseLabel: string;
  emoteLabel: string;
  lore: string;
  starTitles: [string, string, string];
  isStarter?: boolean;
}

export const STARTER_LITTLE_LEGEND_ID: LittleLegendSpeciesId = 'yuntuan';
export const NEW_ACCOUNT_FREE_PACKS = 3;
export const PACK_ITEMS_COUNT = 5;

export const LITTLE_LEGENDS: LittleLegendConfig[] = (
  [
  // ==================== 8 Common (白色·普通) ====================
  {
    id: 'yuntuan',
    name: '云团河灵',
    title: '初生星河小灵',
    rarity: 'common',
    archetype: 'baize',
    primaryHex: '#e2f2ff',
    secondaryHex: '#9ad0ff',
    accentHex: '#60a5fa',
    auraHex: '#bae6fd',
    eyeHex: '#1e3a5f',
    emoteLabel: '云朵扑腾',
    lore: '每位新晋弈士的初始伙伴，软糯通透，会在胜利时鼓起云团欢呼。',
    starTitles: ['幼灵云团', '星露云团', '碧霄圣灵'],
    isStarter: true,
  },
  {
    id: 'qingzhu',
    name: '青竹团子',
    title: '竹林小糯团',
    rarity: 'common',
    archetype: 'taotie',
    primaryHex: '#ecfdf5',
    secondaryHex: '#6ee7b7',
    accentHex: '#10b981',
    auraHex: '#a7f3d0',
    eyeHex: '#14532d',
    emoteLabel: '啃竹卖萌',
    lore: '圆滚滚的竹林小精怪，抱着嫩竹笋在棋盘边悠闲散步。',
    starTitles: ['竹芽团子', '翠影团子', '青鸾竹仙'],
  },
  {
    id: 'xingchen',
    name: '星尘布偶',
    title: '微光星屑猫',
    rarity: 'common',
    archetype: 'baihu',
    primaryHex: '#f1f5f9',
    secondaryHex: '#cbd5e1',
    accentHex: '#93c5fd',
    auraHex: '#dbeafe',
    eyeHex: '#2563eb',
    emoteLabel: '星尘喵舞',
    lore: '浑身沾满星屑的毛绒小猫，奔跑时会撒下淡淡银光。',
    starTitles: ['星屑幼猫', '月冠布偶', '星河灵猫'],
  },
  {
    id: 'chier_fox',
    name: '赤耳小狐',
    title: '林间红耳仔',
    rarity: 'common',
    archetype: 'jiuweihu',
    primaryHex: '#fff1e6',
    secondaryHex: '#fdba74',
    accentHex: '#f97316',
    auraHex: '#fed7aa',
    eyeHex: '#7c2d12',
    emoteLabel: '摇尾蹦跳',
    lore: '活泼好动的赤耳幼狐，最喜欢在选秀圈里抢先起跑。',
    starTitles: ['赤耳幼狐', '枫影灵狐', '赤霞天狐'],
  },
  {
    id: 'shuangtang',
    name: '霜糖企鹅',
    title: '雪原小冰球',
    rarity: 'common',
    archetype: 'zhuque',
    primaryHex: '#f0f9ff',
    secondaryHex: '#7dd3fc',
    accentHex: '#38bdf8',
    auraHex: '#bae6fd',
    eyeHex: '#0c4a6e',
    emoteLabel: '滑冰转圈',
    lore: '戴着冰霜绒毛的小企鹅，扑扇着短翅在战场边滑行。',
    starTitles: ['霜糖小企', '冰冠企鹅', '极光雪皇'],
  },
  {
    id: 'xiangguo',
    name: '橡果松鼠',
    title: '森林拾穗者',
    rarity: 'common',
    archetype: 'jiuweihu',
    primaryHex: '#fef3c7',
    secondaryHex: '#d97706',
    accentHex: '#b45309',
    auraHex: '#fde68a',
    eyeHex: '#451a03',
    emoteLabel: '捧果欢跳',
    lore: '蓬松大尾巴藏满金橡果，每次连胜都会兴奋地抛起橡果。',
    starTitles: ['橡果幼鼠', '金穗松鼠', '森罗栗仙'],
  },
  {
    id: 'shanhu',
    name: '珊瑚海兔',
    title: '潮汐软糖灵',
    rarity: 'common',
    archetype: 'kunpeng',
    primaryHex: '#fff1f2',
    secondaryHex: '#fda4af',
    accentHex: '#fb7185',
    auraHex: '#fecdd3',
    eyeHex: '#881337',
    emoteLabel: '泡泡翻滚',
    lore: '栖息在浅海珊瑚礁的粉色小海兔，游动时会吐出星光泡泡。',
    starTitles: ['珊瑚幼兔', '潮汐海兔', '沧海霓兔'],
  },
  {
    id: 'nuanlu',
    name: '暖炉柴犬',
    title: '冬日元气柴',
    rarity: 'common',
    archetype: 'baihu',
    primaryHex: '#fff7ed',
    secondaryHex: '#fb923c',
    accentHex: '#ea580c',
    auraHex: '#fed7aa',
    eyeHex: '#431407',
    emoteLabel: '柴犬打滚',
    lore: '自带暖洋洋气场的元气小柴，永远微笑着为棋子加油打气。',
    starTitles: ['元气小柴', '赤巾柴将', '炎阳神柴'],
  },

  // ==================== 7 Uncommon (绿色·精良) ====================
  {
    id: 'cuiyu',
    name: '翠羽小鹦',
    title: '青林歌咏灵',
    rarity: 'uncommon',
    archetype: 'zhuque',
    primaryHex: '#dcfce7',
    secondaryHex: '#4ade80',
    accentHex: '#16a34a',
    auraHex: '#86efac',
    eyeHex: '#14532d',
    emoteLabel: '翠翼盘旋',
    lore: '羽翼闪耀翡翠微光的灵鸟，每次胜利都会振翅鸣唱凯歌。',
    starTitles: ['翠羽雏鸟', '青岚灵鹦', '碧落风凰'],
  },
  {
    id: 'fengling',
    name: '风铃灵猫',
    title: '青风祈愿猫',
    rarity: 'uncommon',
    archetype: 'baihu',
    primaryHex: '#ecfeff',
    secondaryHex: '#2dd4bf',
    accentHex: '#0d9488',
    auraHex: '#99f6e4',
    eyeHex: '#134e4a',
    emoteLabel: '摇铃赐福',
    lore: '颈挂青玉风铃的灵猫，铃声清脆能带来好运连抽。',
    starTitles: ['风铃幼猫', '翠铃灵猫', '御风仙猫'],
  },
  {
    id: 'hupo_gui',
    name: '琥珀石龟',
    title: '稳健玄甲灵',
    rarity: 'uncommon',
    archetype: 'taotie',
    primaryHex: '#fef9c3',
    secondaryHex: '#ca8a04',
    accentHex: '#65a30d',
    auraHex: '#bef264',
    eyeHex: '#3f6212',
    emoteLabel: '玄甲震地',
    lore: '背负琥珀晶甲的稳重小龟，最擅长连败吃利息后期翻盘。',
    starTitles: ['琥珀小龟', '翠玉灵龟', '玄武镇岳'],
  },
  {
    id: 'shuangyue',
    name: '霜月雪貂',
    title: '银雪敏捷兽',
    rarity: 'uncommon',
    archetype: 'jiuweihu',
    primaryHex: '#f8fafc',
    secondaryHex: '#a5f3fc',
    accentHex: '#06b6d4',
    auraHex: '#cffafe',
    eyeHex: '#164e63',
    emoteLabel: '雪影疾冲',
    lore: '身姿轻盈如雪花，穿梭于棋盘之间灵动非凡。',
    starTitles: ['雪原幼貂', '霜月灵貂', '寒星圣貂'],
  },
  {
    id: 'chiyan_shi',
    name: '赤焰幼狮',
    title: '烈火小霸主',
    rarity: 'uncommon',
    archetype: 'baihu',
    primaryHex: '#fef2f2',
    secondaryHex: '#f87171',
    accentHex: '#ef4444',
    auraHex: '#fca5a5',
    eyeHex: '#7f1d1d',
    emoteLabel: '烈焰怒吼',
    lore: '鬃毛跳动着炽热火苗的幼狮，面对强敌毫不退缩。',
    starTitles: ['赤焰幼狮', '炎鬃战狮', '焚天圣狮'],
  },
  {
    id: 'qingci_li',
    name: '青瓷鲤鱼',
    title: '跃门祥瑞锦',
    rarity: 'uncommon',
    archetype: 'kunpeng',
    primaryHex: '#e0f2fe',
    secondaryHex: '#38bdf8',
    accentHex: '#0284c7',
    auraHex: '#7dd3fc',
    eyeHex: '#0c4a6e',
    emoteLabel: '锦鲤跃波',
    lore: '青花瓷纹的悬浮锦鲤，据说带着它上场发牌员格外眷顾。',
    starTitles: ['青瓷幼鲤', '碧波灵鲤', '化龙神鲤'],
  },
  {
    id: 'senling_lu',
    name: '森灵鹿仔',
    title: '翠冠林间鹿',
    rarity: 'uncommon',
    archetype: 'qilin',
    primaryHex: '#f0fdf4',
    secondaryHex: '#86efac',
    accentHex: '#22c55e',
    auraHex: '#bbf7d0',
    eyeHex: '#14532d',
    emoteLabel: '踏叶生花',
    lore: '鹿角绽放嫩绿星芽的林间灵兽，脚步所至皆生春意。',
    starTitles: ['森芽幼鹿', '翠冠灵鹿', '神木鹿皇'],
  },

  // ==================== 6 Rare (蓝色·稀有) ====================
  {
    id: 'jiuweihu',
    name: '青丘九尾狐',
    title: '九尾灵光仙兽',
    rarity: 'rare',
    archetype: 'jiuweihu',
    primaryHex: '#fff5fa',
    secondaryHex: '#ff7ec4',
    accentHex: '#ffd86b',
    auraHex: '#ff8ad6',
    eyeHex: '#2b132b',
    emoteLabel: '九尾旋舞',
    lore: '生于青丘云海的灵狐幼尊，九条尾羽随连胜燃起星穹灵焰。',
    starTitles: ['青丘灵狐', '九尾妖姬', '星穹狐尊'],
  },
  {
    id: 'baihu',
    name: '监兵小白虎',
    title: '西岳煞星萌虎',
    rarity: 'rare',
    archetype: 'baihu',
    primaryHex: '#f6fbff',
    secondaryHex: '#7ed4ff',
    accentHex: '#3b82f6',
    auraHex: '#7fd7ff',
    eyeHex: '#103452',
    emoteLabel: '萌虎扑击',
    lore: '额顶王字雷纹、嘴角露出小虎牙的西岳圣兽幼崽。',
    starTitles: ['西岳幼虎', '霜雷白虎', '监兵圣虎'],
  },
  {
    id: 'taotie',
    name: '饕餮小凶兽',
    title: '吞天萌系奇兽',
    rarity: 'rare',
    archetype: 'taotie',
    primaryHex: '#9d72ff',
    secondaryHex: '#f5b841',
    accentHex: '#ff4e7a',
    auraHex: '#b47cff',
    eyeHex: '#ffe45e',
    emoteLabel: '张口吞星',
    lore: '圆滚滚紫金身躯配弯弯牛角，最爱一口吞掉场上掉落的金币法球。',
    starTitles: ['饕餮幼兽', '紫金凶兽', '吞天魔尊'],
  },
  {
    id: 'baize',
    name: '聆音白泽兽',
    title: '知万物之灵兽',
    rarity: 'rare',
    archetype: 'baize',
    primaryHex: '#f7f8ff',
    secondaryHex: '#7ef3d6',
    accentHex: '#ffe066',
    auraHex: '#7ff3dc',
    eyeHex: '#1c4452',
    emoteLabel: '慧眼耀光',
    lore: '额生天眼通晓羁绊奥义，蓬松云鬃与金铃自带祥瑞仙气。',
    starTitles: ['聆音幼泽', '通灵白泽', '圣慧天泽'],
  },
  {
    id: 'xingyuan_jelly',
    name: '星渊水母',
    title: '深海幽蓝灵伞',
    rarity: 'rare',
    archetype: 'kunpeng',
    primaryHex: '#dbeafe',
    secondaryHex: '#60a5fa',
    accentHex: '#818cf8',
    auraHex: '#60a5fa',
    eyeHex: '#1e1b4b',
    emoteLabel: '星伞律动',
    lore: '悬浮于深空星海的透明水母，触须垂落璀璨蓝光。',
    starTitles: ['幽蓝幼母', '星潮水母', '星渊海皇'],
  },
  {
    id: 'leiming_wolf',
    name: '雷鸣银狼',
    title: '苍雷疾风狼灵',
    rarity: 'rare',
    archetype: 'baihu',
    primaryHex: '#e2e8f0',
    secondaryHex: '#38bdf8',
    accentHex: '#6366f1',
    auraHex: '#38bdf8',
    eyeHex: '#0ea5e9',
    emoteLabel: '苍雷啸月',
    lore: '披覆银白雷毛的疾风狼灵，每步踏地皆迸发细密电弧。',
    starTitles: ['银雷幼狼', '奔雷战狼', '苍穹雷皇'],
  },

  // ==================== 4 Epic (紫色·史诗) ====================
  {
    id: 'qinglong',
    name: '沧溟小青龙',
    title: '东海御珠龙尊',
    rarity: 'epic',
    archetype: 'qinglong',
    primaryHex: '#38e8b8',
    secondaryHex: '#1399b8',
    accentHex: '#ffe066',
    auraHex: '#43f3cb',
    eyeHex: '#ffe866',
    emoteLabel: '龙珠环舞',
    lore: '头生金角、颔飘龙须，周身环绕御雷金珠的东海幼龙。',
    starTitles: ['东海幼龙', '沧溟蛟龙', '苍穹青龙尊'],
  },
  {
    id: 'zhuque',
    name: '丹穴小朱雀',
    title: '南明离火神鸟',
    rarity: 'epic',
    archetype: 'zhuque',
    primaryHex: '#ff5247',
    secondaryHex: '#ffb038',
    accentHex: '#fff08a',
    auraHex: '#ff7043',
    eyeHex: '#fff4a3',
    emoteLabel: '浴火振翅',
    lore: '烈焰双翼与三支火羽冠冕，振翅时撒落炽金凤凰星火。',
    starTitles: ['离火雏雀', '赤焰朱雀', '南明圣凰'],
  },
  {
    id: 'qilin',
    name: '瑞兆玉麒麟',
    title: '踏云呈祥圣兽',
    rarity: 'epic',
    archetype: 'qilin',
    primaryHex: '#ffd76b',
    secondaryHex: '#5eead4',
    accentHex: '#ff9642',
    auraHex: '#ffe17a',
    eyeHex: '#1a423c',
    emoteLabel: '踏云起舞',
    lore: '独角闪耀祥金、足踏悬浮祥云，为弈士带来天胡发牌好运。',
    starTitles: ['瑞兆幼麒', '祥云玉麟', '天佑圣麒麟'],
  },
  {
    id: 'youming_feng',
    name: '幽冥紫凤',
    title: '星夜幻羽神禽',
    rarity: 'epic',
    archetype: 'zhuque',
    primaryHex: '#a855f7',
    secondaryHex: '#ec4899',
    accentHex: '#e879f9',
    auraHex: '#c084fc',
    eyeHex: '#fdf4ff',
    emoteLabel: '幻羽星爆',
    lore: '沐浴暗星紫焰重生的幻羽凤凰，尾羽拖曳极光星尘。',
    starTitles: ['紫焰幼凤', '幽冥幻凤', '暗星紫皇'],
  },

  // ==================== 3 Legendary (金色·传说) ====================
  {
    id: 'kunpeng',
    name: '逍遥小鲲鹏',
    title: '北冥星海鲲尊',
    rarity: 'legendary',
    archetype: 'kunpeng',
    primaryHex: '#3d7eff',
    secondaryHex: '#9d7bff',
    accentHex: '#66f3ff',
    auraHex: '#73b3ff',
    eyeHex: '#ffffff',
    emoteLabel: '扶摇跃海',
    lore: '化鲲为鹏的星海传说神兽，宽阔星翼轻拍即卷起漫天银河浪潮。',
    starTitles: ['北冥灵鲲', '星海玄鹏', '逍遥宇内尊'],
  },
  {
    id: 'xingqiong_long',
    name: '星穹圣龙',
    title: '铸星神明幼体',
    rarity: 'legendary',
    archetype: 'qinglong',
    primaryHex: '#fbbf24',
    secondaryHex: '#6366f1',
    accentHex: '#fef08a',
    auraHex: '#fbbf24',
    eyeHex: '#ffffff',
    emoteLabel: '星核绕日',
    lore: '执掌银河星核的至高圣龙幼体，周身悬浮三重鎏金星轨，万界臣服。',
    starTitles: ['铸星幼龙', '银河金龙', '星穹创世龙'],
  },
  {
    id: 'jiutian_huang',
    name: '九天玄凰',
    title: '涅槃创世神凰',
    rarity: 'legendary',
    archetype: 'zhuque',
    primaryHex: '#fde047',
    secondaryHex: '#f97316',
    accentHex: '#ffffff',
    auraHex: '#fcd34d',
    eyeHex: '#fffbeb',
    emoteLabel: '九天涅槃',
    lore: '凌驾九天之上的金焰玄凰，3★形态绽放神圣金轮与漫天星羽。',
    starTitles: ['玄金雏凰', '炽阳神凰', '九天圣母凰'],
  },
] as Array<Omit<LittleLegendConfig, 'glowHex' | 'badge' | 'origin' | 'poseLabel'>>
).map((item) => ({
  ...item,
  glowHex: item.auraHex,
  badge: LITTLE_LEGEND_RARITY_META[item.rarity].label,
  origin: LITTLE_LEGEND_RARITY_META[item.rarity].badge,
  poseLabel: item.emoteLabel,
}));

export const LITTLE_LEGEND_SPECIES: LittleLegendConfig[] = LITTLE_LEGENDS;

const LITTLE_LEGEND_STORAGE_KEY = 'jinbubu_little_legend_v2';

export function loadSavedLittleLegendId(): LittleLegendSpeciesId {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(LITTLE_LEGEND_STORAGE_KEY) : null;
    if (raw && isValidLittleLegendId(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return STARTER_LITTLE_LEGEND_ID;
}

export function saveLittleLegendId(id: LittleLegendSpeciesId): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LITTLE_LEGEND_STORAGE_KEY, id);
    }
  } catch {
    // ignore storage errors
  }
}

export const LITTLE_LEGEND_MAP: Record<LittleLegendSpeciesId, LittleLegendConfig> = Object.fromEntries(
  LITTLE_LEGENDS.map((item) => [item.id, item]),
) as Record<LittleLegendSpeciesId, LittleLegendConfig>;

export function isValidLittleLegendId(id: string): id is LittleLegendSpeciesId {
  return Object.prototype.hasOwnProperty.call(LITTLE_LEGEND_MAP, id);
}

/**
 * Owned Little Legend inventory entry (per species):
 * - star: 1 | 2 | 3 (highest star unlocked)
 * - copies: extra 1★ copies waiting for 3-into-1 merge (3 copies of 1★ -> 2★, 3 of 2★ (= 9 total 1★) -> 3★)
 * Total 1★-equivalent copies needed:
 *   1★ = 1 copy
 *   2★ = 3 copies (i.e. +2 extra after unlocking 1★)
 *   3★ = 9 copies (i.e. +6 extra after 2★)
 */
export interface OwnedLegendEntry {
  speciesId: LittleLegendSpeciesId;
  star: 1 | 2 | 3;
  copies: number; // extra unmerged copies toward next star (0..2 for 1★->2★, 0..5 for 2★->3★)
}

export function getCopiesNeededForNextStar(star: 1 | 2 | 3): number {
  if (star === 1) return 2; // 1 base + 2 more = 3 identical 1★ -> 2★
  if (star === 2) return 6; // 3 identical 2★ = 9 total (3 already used + 6 more) -> 3★
  return 0;
}

export interface GachaConfig {
  fullLegendRate: number; // Default 0.35 (35% chance for slot 1 to be a full Little Legend)
  smallPityPacks: number; // Default 5 (guaranteed full legend within 5 packs)
  epicPityPacks: number;  // Default 15 (guaranteed Epic+ legend within 15 packs)
  legendaryPityPacks: number; // Default 50 (guaranteed Legendary legend within 50 packs)
  rarityWeights: Record<LittleLegendRarity, number>;
}

export const DEFAULT_GACHA_CONFIG: GachaConfig = {
  fullLegendRate: 0.35,
  smallPityPacks: 5,
  epicPityPacks: 15,
  legendaryPityPacks: 50,
  rarityWeights: {
    common: 48,
    uncommon: 28,
    rare: 15,
    epic: 7.2,
    legendary: 1.8,
  },
};

export interface GachaPityState {
  packsSinceLegend: number;
  packsSinceEpic: number;
  packsSinceLegendary: number;
  totalPacksOpened: number;
}

export interface PackDropItem {
  kind: 'legend' | 'shards';
  rarity: LittleLegendRarity;
  speciesId?: LittleLegendSpeciesId;
  speciesName?: string;
  shardAmount?: number;
  convertedToShards?: number; // If player already has 3★ max, auto-converts to shards!
  autoStarredUpTo?: 2 | 3;
  isNew?: boolean;
}

function pickWeightedRarity(
  weights: Record<LittleLegendRarity, number>,
  minRarity: LittleLegendRarity = 'common',
  rng: () => number = Math.random,
): LittleLegendRarity {
  const minIdx = LITTLE_LEGEND_RARITY_ORDER.indexOf(minRarity);
  const eligible = LITTLE_LEGEND_RARITY_ORDER.slice(minIdx);
  const total = eligible.reduce((sum, r) => sum + Math.max(0.01, weights[r] ?? 1), 0);
  let roll = rng() * total;
  for (const r of eligible) {
    roll -= Math.max(0.01, weights[r] ?? 1);
    if (roll <= 0) return r;
  }
  return eligible[eligible.length - 1];
}

function pickSpeciesByRarity(rarity: LittleLegendRarity, rng: () => number = Math.random): LittleLegendConfig {
  const pool = LITTLE_LEGENDS.filter((l) => l.rarity === rarity);
  if (pool.length === 0) return LITTLE_LEGENDS[0];
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * Pure, deterministic-testable 5-item Summon Pack roller:
 * - ALWAYS yields exactly 5 items.
 * - Slot 1: 0 or 1 full Little Legend (NEVER more than 1 full Little Legend per pack!).
 * - Slots 2-5: ALWAYS Star Shards (random rarity-scaled amounts).
 * - Enforces 5-pack Small Pity, 15-pack Epic+ Pity, and 50-pack Legendary Pity.
 */
export function rollSingleSummonPack(
  pity: GachaPityState,
  config: GachaConfig = DEFAULT_GACHA_CONFIG,
  rng: () => number = Math.random,
): { items: PackDropItem[]; nextPity: GachaPityState } {
  const nextPity: GachaPityState = {
    packsSinceLegend: pity.packsSinceLegend + 1,
    packsSinceEpic: pity.packsSinceEpic + 1,
    packsSinceLegendary: pity.packsSinceLegendary + 1,
    totalPacksOpened: pity.totalPacksOpened + 1,
  };

  const items: PackDropItem[] = [];

  // Slot 1: Decide whether a full Little Legend drops (max 1 per pack!)
  const hitLegendaryPity = nextPity.packsSinceLegendary >= config.legendaryPityPacks;
  const hitEpicPity = nextPity.packsSinceEpic >= config.epicPityPacks;
  const hitSmallPity = nextPity.packsSinceLegend >= config.smallPityPacks;
  const dropsFullLegend = hitLegendaryPity || hitEpicPity || hitSmallPity || rng() < config.fullLegendRate;

  if (dropsFullLegend) {
    const minRarity: LittleLegendRarity = hitLegendaryPity
      ? 'legendary'
      : hitEpicPity
        ? 'epic'
        : 'common';
    const rarity = pickWeightedRarity(config.rarityWeights, minRarity, rng);
    const chosen = pickSpeciesByRarity(rarity, rng);

    nextPity.packsSinceLegend = 0;
    if (rarity === 'epic' || rarity === 'legendary') nextPity.packsSinceEpic = 0;
    if (rarity === 'legendary') nextPity.packsSinceLegendary = 0;

    items.push({
      kind: 'legend',
      rarity,
      speciesId: chosen.id,
      speciesName: chosen.name,
    });
  } else {
    // No full legend in this pack -> Slot 1 gives a bonus shard pile
    const bonusRarity = pickWeightedRarity(config.rarityWeights, 'uncommon', rng);
    const meta = LITTLE_LEGEND_RARITY_META[bonusRarity];
    const amount = meta.shardDropMin + Math.floor(rng() * (meta.shardDropMax - meta.shardDropMin + 1)) + 4;
    items.push({
      kind: 'shards',
      rarity: bonusRarity,
      shardAmount: amount,
    });
  }

  // Slots 2..5: Guaranteed 4 shard drops (so total is ALWAYS 5 items, <= 1 full legend)
  for (let i = 1; i < PACK_ITEMS_COUNT; i++) {
    const shardRarity = pickWeightedRarity(config.rarityWeights, 'common', rng);
    const meta = LITTLE_LEGEND_RARITY_META[shardRarity];
    const amount = meta.shardDropMin + Math.floor(rng() * (meta.shardDropMax - meta.shardDropMin + 1));
    items.push({
      kind: 'shards',
      rarity: shardRarity,
      shardAmount: amount,
    });
  }

  return { items, nextPity };
}
