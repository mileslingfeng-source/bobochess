export interface DailyQuestDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardGems: number;
  rewardGold: number;
  icon: string;
}

export interface StarlightShopItem {
  id: string;
  name: string;
  category: 'frame' | 'little_legend' | 'arena_theme';
  currency: 'gems' | 'goldCoins';
  price: number;
  rarity: 'rare' | 'epic' | 'legendary';
  previewColor: string;
  icon: string;
  description: string;
}

export interface RecommendedCompDef {
  id: string;
  name: string;
  tier: 'S+' | 'S' | 'A';
  difficulty: '新手推荐' | '进阶运营' | '高难九五';
  coreTrait: string;
  description: string;
  championIds: string[];
}

export interface StarlightPortalDef {
  id: string;
  name: string;
  region: string;
  icon: string;
  rarity: 'silver' | 'gold' | 'prismatic';
  description: string;
  effectSummary: string;
}

export const DAILY_QUESTS: DailyQuestDef[] = [
  {
    id: 'play_1_match',
    title: '星穹初战',
    description: '完成 1 场 8 人排位或匹配对局',
    target: 1,
    rewardGems: 150,
    rewardGold: 600,
    icon: '⚔️',
  },
  {
    id: 'top4_finish',
    title: '稳健吃分',
    description: '在 8 人对局中取得前四名（Top 4）',
    target: 1,
    rewardGems: 260,
    rewardGold: 1000,
    icon: '🏅',
  },
  {
    id: 'win_champion',
    title: '星穹登顶吃鸡',
    description: '夺得任意一场 8 人排位赛第 1 名',
    target: 1,
    rewardGems: 500,
    rewardGold: 2000,
    icon: '👑',
  },
  {
    id: 'reach_3_star',
    title: '三星传说',
    description: '在任意对局中成功合成 1 个 3★ 英雄',
    target: 1,
    rewardGems: 220,
    rewardGold: 800,
    icon: '🌟',
  },
  {
    id: 'craft_3_items',
    title: '神装锻造师',
    description: '累计合成或装备 3 件完整神装',
    target: 3,
    rewardGems: 180,
    rewardGold: 750,
    icon: '🔨',
  },
  {
    id: 'play_3_matches',
    title: '弈境常客',
    description: '累计完成 3 场星穹排位对局',
    target: 3,
    rewardGems: 420,
    rewardGold: 1800,
    icon: '🔥',
  },
];

export const SHOP_CATALOG: StarlightShopItem[] = [
  {
    id: 'frame_starlight_gold',
    name: '星穹帝皇金框',
    category: 'frame',
    currency: 'gems',
    price: 480,
    rarity: 'legendary',
    previewColor: '#ffd866',
    icon: '👑',
    description: '璀璨星穹镀金头像框，彰显王者弈士尊贵身份。',
  },
  {
    id: 'frame_void_prism',
    name: '虚空棱彩光框',
    category: 'frame',
    currency: 'gems',
    price: 360,
    rarity: 'epic',
    previewColor: '#c77dff',
    icon: '🟣',
    description: '散发幽紫虚空裂隙能量的炫彩头像框。',
  },
  {
    id: 'frame_freljord_ice',
    name: '极寒臻冰徽框',
    category: 'frame',
    currency: 'goldCoins',
    price: 2400,
    rarity: 'rare',
    previewColor: '#5ee8ff',
    icon: '❄️',
    description: '极霜北境永恒寒冰雕琢的纯净冰晶头像框。',
  },
  {
    id: 'll_golden_qilin_skin',
    name: '天命金鳞·麒麟礼装',
    category: 'little_legend',
    currency: 'gems',
    price: 880,
    rarity: 'legendary',
    previewColor: '#ffbe3d',
    icon: '🦌',
    description: '解锁瑞兽麒麟专属星穹典藏徽章与对局特效加持！',
  },
  {
    id: 'll_celestial_fox_skin',
    name: '月华仙狐·九尾礼装',
    category: 'little_legend',
    currency: 'gems',
    price: 680,
    rarity: 'epic',
    previewColor: '#ff70c8',
    icon: '🦊',
    description: '青丘九尾狐典藏幻彩礼装，大厅与选秀万众瞩目。',
  },
  {
    id: 'arena_hextech_aurora',
    name: '极光圣殿·棋盘典藏',
    category: 'arena_theme',
    currency: 'goldCoins',
    price: 4500,
    rarity: 'epic',
    previewColor: '#4ee6a8',
    icon: '🌌',
    description: '星穹极光圣殿主题收藏凭证，永久点亮专属荣誉展示。',
  },
];

export const RECOMMENDED_COMPS: RecommendedCompDef[] = [
  {
    id: 'comp_yordle_5cost',
    name: '星灵追三五费梦之队',
    tier: 'S+',
    difficulty: '新手推荐',
    coreTrait: '5 星灵秘族 · 枪手',
    description: '前期凑 3 星灵每回合白嫖免费英雄追三星，5 星灵出三星后传送门直接刷 5 费传说！',
    championIds: ['poppy', 'tristana', 'teemo', 'kled', 'lulu', 'jinx', 'aurelion_sol', 'urgot'],
  },
  {
    id: 'comp_demacia_radiant',
    name: '圣穹光庭光明九五',
    tier: 'S+',
    difficulty: '新手推荐',
    coreTrait: '6 圣穹光庭 · 重装护卫',
    description: '精锐免费获赐光明武器！圣剑·加伦/嘉文顶前排，辉光·莱丝/炽翼·凯琳/银弩·薇妮后排毁天灭地。',
    championIds: ['garen', 'poppy', 'kayle', 'vayne', 'jarvan', 'xinzhao', 'mage', 'sylas'],
  },
  {
    id: 'comp_void_truedmg',
    name: '虚空真伤女皇流',
    tier: 'S+',
    difficulty: '进阶运营',
    coreTrait: '4/6 虚空 · 挑战者',
    description: '全员附带高额无视双抗真实伤害，星狩·卡汐+蚀后·维斯瞬间融化一切重装三星前排！',
    championIds: ['kassadin', 'kaisa', 'belveth', 'yasuo', 'irelia', 'warwick', 'aatrox', 'nasus'],
  },
  {
    id: 'comp_freljord_frost',
    name: '极寒风暴神射护卫',
    tier: 'S',
    difficulty: '新手推荐',
    coreTrait: '4 极霜北境 · 重装护卫',
    description: '开战 5 秒降下全屏极寒风暴造成 22% 真实伤害与破抗，霜盾·博格+霜骑·塞妮铁壁控场！',
    championIds: ['tank', 'ashe', 'lissandra', 'nunu', 'sejuani', 'aphelios', 'jhin', 'soraka'],
  },
  {
    id: 'comp_ionia_assassin',
    name: '绯樱灵域影流切后排',
    tier: 'S',
    difficulty: '进阶运营',
    coreTrait: '6 绯樱灵域 · 刺客',
    description: '劫/离影·卡莉/镰影·凯恩开局集体跃迁敌方后排，刺客技能天生暴击秒杀主C！',
    championIds: ['irelia', 'shen', 'sett', 'yasuo', 'ahri', 'akali', 'assassin', 'kayn', 'leesin'],
  },
  {
    id: 'comp_shurima_ascend',
    name: '鎏金沙海太阳圆盘飞升',
    tier: 'A',
    difficulty: '高难九五',
    coreTrait: '3 鎏金沙海 · 4 神谕者',
    description: '开战 6 秒太阳圆盘飞升回复 45% 生命并暴增伤害，沙皇·阿泽+沙尊·瑟斯+星龙·奥瑞统治大后期！',
    championIds: ['azir', 'nasus', 'ryze', 'aurelion_sol', 'shen', 'morgana', 'soraka', 'syndra'],
  },
];

export const STARLIGHT_PORTALS: StarlightPortalDef[] = [
  {
    id: 'ornn_forge_portal',
    name: '奥恩的星穹锻炉',
    region: '极霜北境',
    icon: '🔨',
    rarity: 'gold',
    description: '开局所有弈士立即获赠 1 座【星锻神器三选一铁砧】，自由打造专属神器！',
    effectSummary: '开局获得 1 次星锻神器三选一',
  },
  {
    id: 'duplicator_blessing',
    name: '班德尔复制奇遇',
    region: '班德尔城',
    icon: '🧬',
    rarity: 'gold',
    description: '开局立即获赠 1 个【英雄复制器】与 1 个【装备重铸器】，轻松追出核心三星！',
    effectSummary: '开局 +1 英雄复制器 +1 重铸器',
  },
  {
    id: 'golden_windfall',
    name: '星穹淘金热潮',
    region: '机巧城邦',
    icon: '💰',
    rarity: 'silver',
    description: '所有弈士开局额外获得 +10 金币与 1 件随机散件，极速启动连胜或利息滚雪球！',
    effectSummary: '开局 +10 金币 +1 散件',
  },
  {
    id: 'radiant_blessing',
    name: '圣穹光庭光明圣坛',
    region: '圣穹光庭',
    icon: '✨',
    rarity: 'prismatic',
    description: '圣光降临！开局立即开启 1 座【光明武器三选一铁砧】，开局即握终极光明神装！',
    effectSummary: '开局获得 1 次光明武器三选一',
  },
  {
    id: 'scuttle_puddle',
    name: '迅捷蟹宝藏水潭',
    region: '绯樱灵域',
    icon: '🦀',
    rarity: 'gold',
    description: '开局直接获得 2 件随机基础散件与 +6 金币，装备极其充裕的爽局体验！',
    effectSummary: '开局 +2 散件 +6 金币',
  },
  {
    id: 'tactician_vitality',
    name: '星陨圣峰星灵庇护',
    region: '星陨圣峰',
    icon: '💖',
    rarity: 'silver',
    description: '所有小小英雄初始生命值提升至 115 点，并附赠 1 个【磁性拆卸器】！',
    effectSummary: '初始血量 115 +1 拆卸器',
  },
  {
    id: 'emblem_feast',
    name: '符文大陆纹章盛宴',
    region: '鎏金沙海',
    icon: '📖',
    rarity: 'prismatic',
    description: '开局立即开启 1 本【阵营纹章之书】（4选1转职纹章）并获赠 +6 金币，尽情追逐 9/10 人口棱彩大羁绊！',
    effectSummary: '开局自选阵营纹章 +6 金币',
  },
];


export interface DailySignInReward {
  day: number; // 1..7
  label: string;
  rewardGems: number;
  rewardGold: number;
  rewardTitleId?: string;
  icon: string;
}

export interface PlayerTitleDef {
  id: string;
  name: string;
  color: string;
  icon: string;
  condition: string;
}

export const SIGN_IN_REWARDS: DailySignInReward[] = [
  { day: 1, label: '第 1 日见面礼', rewardGems: 80, rewardGold: 500, icon: '🎁' },
  { day: 2, label: '第 2 日弈士补给', rewardGems: 100, rewardGold: 800, icon: '🪙' },
  { day: 3, label: '第 3 日星穹星钻', rewardGems: 150, rewardGold: 1000, icon: '💎' },
  { day: 4, label: '第 4 日锻造基金', rewardGems: 160, rewardGold: 1200, icon: '🔨' },
  { day: 5, label: '第 5 日排位冲刺', rewardGems: 200, rewardGold: 1500, icon: '⚔️' },
  { day: 6, label: '第 6 日星灵厚礼', rewardGems: 260, rewardGold: 2000, icon: '✨' },
  {
    day: 7,
    label: '第 7 日限定称号+豪礼',
    rewardGems: 500,
    rewardGold: 3600,
    rewardTitleId: 'title_seven_day',
    icon: '👑',
  },
];

export const PLAYER_TITLES: PlayerTitleDef[] = [
  { id: 'title_rookie', name: '星穹新锐', color: '#7ee3ff', icon: '✦', condition: '初始默认称号' },
  { id: 'title_top4_master', name: '稳健上分王', color: '#58f2b8', icon: '🛡️', condition: '累计获得 3 次前四名' },
  { id: 'title_chicken_king', name: '星穹登顶食鸡王', color: '#ffd866', icon: '👑', condition: '任意一局成功登顶第 1 名' },
  { id: 'title_three_star', name: '三星传说缔造者', color: '#ffb84d', icon: '★', condition: '单局成功合成任意 3★ 英雄' },
  { id: 'title_forge_master', name: '奥恩神装锻造师', color: '#c97bff', icon: '🔨', condition: '累计合成 3 件成品大件' },
  { id: 'title_veteran', name: '星穹百战宗师', color: '#63b3ff', icon: '⚔️', condition: '累计完成 5 场完整排位对局' },
  { id: 'title_seven_day', name: '七日星穹先锋', color: '#ff85d0', icon: '🌸', condition: '完成 7 日签到全部打卡' },
  { id: 'title_ladder_king', name: '最强星穹弈圣', color: '#fff099', icon: '🏆', condition: '排位 Elo 达到 1600 分以上' },
  { id: 'title_star_guide', name: '星穹引路人', color: '#58f2ff', icon: '✦', condition: '成功邀请 5 位新弈士加入星穹弈境' },
  { id: 'title_viral_legend', name: '星穹传奇推手', color: '#ffcf5c', icon: '👑', condition: '成功邀请 10 位新弈士加入星穹弈境' },
];

export interface ReferralMilestoneDef {
  targetCount: number;
  label: string;
  rewardGems: number;
  rewardGold: number;
  rewardTitleId?: string;
}

export const REFERRAL_NEWBIE_REWARD = { gems: 200, gold: 800 } as const;
export const REFERRAL_INVITER_PER_JOIN_REWARD = { gems: 100, gold: 400 } as const;

export const REFERRAL_MILESTONES: ReferralMilestoneDef[] = [
  { targetCount: 1, label: '初遇同行 · 邀 1 名新弈士', rewardGems: 200, rewardGold: 600 },
  { targetCount: 3, label: '星穹车队 · 邀 3 名新弈士', rewardGems: 500, rewardGold: 1500 },
  {
    targetCount: 5,
    label: '星穹引路人 · 邀 5 名新弈士',
    rewardGems: 1000,
    rewardGold: 3000,
    rewardTitleId: 'title_star_guide',
  },
  {
    targetCount: 10,
    label: '传奇推手 · 邀 10 名新弈士',
    rewardGems: 2500,
    rewardGold: 6000,
    rewardTitleId: 'title_viral_legend',
  },
];

// ==================== VIP / SVIP Monthly Cards ====================
export type VipTierId = 'vip' | 'svip';

export interface VipPlanDef {
  id: VipTierId;
  name: string;
  badge: string;
  priceRmb: number;
  priceVouchers: number; // Cost in 星券 to activate 30 days
  durationDays: number;
  instantVouchers: number; // Instant 星券 rebate on activation
  dailyVouchers: number;   // Daily login claim (forfeited if not logged in)
  dailyBonusShards: number;
  matchGoldBonusPct: number;
  weeklyBonusPacks: number;
  color: string;
  perks: string[];
}

export const VIP_PLANS: Record<VipTierId, VipPlanDef> = {
  vip: {
    id: 'vip',
    name: '星耀 VIP 月卡',
    badge: 'VIP',
    priceRmb: 30,
    priceVouchers: 300,
    durationDays: 30,
    instantVouchers: 300,
    dailyVouchers: 10,
    dailyBonusShards: 0,
    matchGoldBonusPct: 15,
    weeklyBonusPacks: 0,
    color: '#fbbf24',
    perks: [
      '开通立返 300 星券（100% 等值立返）',
      '每日登录领取 10 星券（30天满领 +300，当日未登不补）',
      '解锁每日双轨签到右侧「月卡尊享轨」高额碎片与召唤包',
      '专属「星耀 VIP」金边名牌 + 对局星币产出 +15%',
    ],
  },
  svip: {
    id: 'svip',
    name: '至尊 SVIP 月卡',
    badge: 'SVIP',
    priceRmb: 60,
    priceVouchers: 600,
    durationDays: 30,
    instantVouchers: 450,
    dailyVouchers: 15,
    dailyBonusShards: 2,
    matchGoldBonusPct: 30,
    weeklyBonusPacks: 1,
    color: '#c084fc',
    perks: [
      '开通立返 450 星券（VIP 权益 ×1.5 倍升级）',
      '每日登录领取 15 星券 + 2 星灵碎片（30天满领 +450 星券，当日未登不补）',
      '解锁双轨签到「月卡尊享轨」且可与 VIP 月卡同时叠加生效（合计 25 星券/天）',
      '专属「至尊 SVIP」紫金流光名牌 + 对局星币 +30% + 开通赠 1 个小小英雄召唤包',
    ],
  },
};

// ==================== Summon Pack Shop Bundles (Batch Buy) ====================
export interface SummonPackBundleDef {
  id: string;
  name: string;
  packCount: number;
  priceVouchers: number;
  originalPriceVouchers: number;
  badge?: string;
  description: string;
}

export const SUMMON_PACK_BUNDLES: SummonPackBundleDef[] = [
  {
    id: 'pack_x1',
    name: '星穹召唤包 ×1',
    packCount: 1,
    priceVouchers: 60,
    originalPriceVouchers: 60,
    description: '每包固定 5 件战利品（至多 1 只完整小小英雄 + 4~5 份星灵碎片），计入三重保底。',
  },
  {
    id: 'pack_x5',
    name: '星穹五连召唤包 ×5',
    packCount: 5,
    priceVouchers: 285,
    originalPriceVouchers: 300,
    badge: '95折 · 必出整卡',
    description: '五连开启直接触发小保底，必得至少 1 只完整小小英雄与海量碎片！',
  },
  {
    id: 'pack_x10',
    name: '星穹十连召唤包 ×10',
    packCount: 10,
    priceVouchers: 540,
    originalPriceVouchers: 600,
    badge: '9折推荐 · 必出2只+',
    description: '十连尊享 9 折优惠，保底至少 2 只完整小小英雄，直冲史诗/传说大保底！',
  },
];

// ==================== Dual-Track Daily Sign-In (Free vs Monthly Card) ====================
export interface DualSignInDayDef {
  day: number; // 1..7
  label: string;
  freeGold: number;
  freeShards: number;
  freePacks: number;
  freeTitleId?: string;
  vipExtraShards: number;
  vipExtraVouchers: number;
  vipExtraPacks: number;
  vipHighlight: string;
  icon: string;
}

export const DUAL_SIGN_IN_REWARDS: DualSignInDayDef[] = [
  {
    day: 1,
    label: '第 1 天',
    freeGold: 120,
    freeShards: 2,
    freePacks: 0,
    vipExtraShards: 10,
    vipExtraVouchers: 0,
    vipExtraPacks: 0,
    vipHighlight: '+10 星灵碎片',
    icon: '🎁',
  },
  {
    day: 2,
    label: '第 2 天',
    freeGold: 160,
    freeShards: 3,
    freePacks: 0,
    vipExtraShards: 15,
    vipExtraVouchers: 0,
    vipExtraPacks: 0,
    vipHighlight: '+15 星灵碎片',
    icon: '🪙',
  },
  {
    day: 3,
    label: '第 3 天',
    freeGold: 200,
    freeShards: 5,
    freePacks: 0,
    vipExtraShards: 0,
    vipExtraVouchers: 0,
    vipExtraPacks: 1,
    vipHighlight: '+1 小小英雄召唤包',
    icon: '📦',
  },
  {
    day: 4,
    label: '第 4 天',
    freeGold: 240,
    freeShards: 6,
    freePacks: 0,
    vipExtraShards: 20,
    vipExtraVouchers: 0,
    vipExtraPacks: 0,
    vipHighlight: '+20 星灵碎片',
    icon: '✨',
  },
  {
    day: 5,
    label: '第 5 天',
    freeGold: 300,
    freeShards: 10,
    freePacks: 0,
    vipExtraShards: 0,
    vipExtraVouchers: 25,
    vipExtraPacks: 0,
    vipHighlight: '+25 星券',
    icon: '💎',
  },
  {
    day: 6,
    label: '第 6 天',
    freeGold: 360,
    freeShards: 12,
    freePacks: 0,
    vipExtraShards: 30,
    vipExtraVouchers: 0,
    vipExtraPacks: 0,
    vipHighlight: '+30 星灵碎片',
    icon: '🌟',
  },
  {
    day: 7,
    label: '第 7 天 · 七日大奖',
    freeGold: 500,
    freeShards: 15,
    freePacks: 1,
    freeTitleId: 'title_seven_day',
    vipExtraShards: 30,
    vipExtraVouchers: 30,
    vipExtraPacks: 2,
    vipHighlight: '+2 盲盒 + 30 碎片 + 30 星券',
    icon: '👑',
  },
  // Days 8..31 Continuous Monthly Sign-In Calendar (Weekly milestones at 14, 21, 28, and Grand Finale Day 31!)
  ...Array.from({ length: 24 }, (_, i): DualSignInDayDef => {
    const day = i + 8;
    const isGrandFinale = day === 31;
    const isWeeklyMilestone = day === 14 || day === 21 || day === 28;
    const isMidWeekPack = day % 7 === 3;
    const isMidWeekVoucher = day % 7 === 5;
    if (isGrandFinale) {
      return {
        day,
        label: '第 31 天 · 满月终极礼',
        freeGold: 1200,
        freeShards: 30,
        freePacks: 2,
        vipExtraShards: 60,
        vipExtraVouchers: 60,
        vipExtraPacks: 3,
        vipHighlight: '+3 盲盒 + 60 碎片 + 60 星券',
        icon: '👑',
      };
    }
    if (isWeeklyMilestone) {
      return {
        day,
        label: `第 ${day} 天 · 周度豪礼`,
        freeGold: 600,
        freeShards: 18,
        freePacks: 1,
        vipExtraShards: 35,
        vipExtraVouchers: 30,
        vipExtraPacks: 2,
        vipHighlight: '+2 盲盒 + 35 碎片 + 30 星券',
        icon: '🏆',
      };
    }
    if (isMidWeekPack) {
      return {
        day,
        label: `第 ${day} 天`,
        freeGold: 240,
        freeShards: 6,
        freePacks: 0,
        vipExtraShards: 0,
        vipExtraVouchers: 0,
        vipExtraPacks: 1,
        vipHighlight: '+1 小小英雄盲盒',
        icon: '📦',
      };
    }
    if (isMidWeekVoucher) {
      return {
        day,
        label: `第 ${day} 天`,
        freeGold: 300,
        freeShards: 10,
        freePacks: 0,
        vipExtraShards: 0,
        vipExtraVouchers: 25,
        vipExtraPacks: 0,
        vipHighlight: '+25 星券',
        icon: '💎',
      };
    }
    return {
      day,
      label: `第 ${day} 天`,
      freeGold: 180 + (day % 7) * 35,
      freeShards: 4 + (day % 7) * 2,
      freePacks: 0,
      vipExtraShards: 12 + (day % 7) * 3,
      vipExtraVouchers: 0,
      vipExtraPacks: 0,
      vipHighlight: `+${12 + (day % 7) * 3} 星灵碎片`,
      icon: '✨',
    };
  }),
];

// ==================== TRC20 USDT Recharge Tiers ====================
export interface RechargeTierDef {
  id: string;
  usdtAmount: number;
  bonusVouchers: number; // Extra bonus on top of usdtAmount * rate
  badge?: string;
  recommended?: boolean;
}

export const DEFAULT_USDT_TO_VOUCHERS_RATE = 70; // 1 USDT = 70 星券 (approx 1 RMB = 10 星券)

export const RECHARGE_TIERS: RechargeTierDef[] = [
  { id: 'usdt_5', usdtAmount: 5, bonusVouchers: 0, badge: '可开VIP月卡' },
  { id: 'usdt_10', usdtAmount: 10, bonusVouchers: 30, badge: '可开SVIP · 赠30', recommended: true },
  { id: 'usdt_20', usdtAmount: 20, bonusVouchers: 100, badge: '多赠100星券' },
  { id: 'usdt_50', usdtAmount: 50, bonusVouchers: 350, badge: '尊享+10%' },
  { id: 'usdt_100', usdtAmount: 100, bonusVouchers: 1000, badge: '土豪+14%' },
];

export const FIRST_TOPUP_BONUS = {
  bonusPacks: 3,
  bonusLegendId: 'jiuweihu' as const,
  bonusFrameId: 'frame_starlight_gold',
  description: '首次任意金额充值即送：首充双倍星券 + 稀有【青丘九尾狐 1★】+ 3 个小小英雄召唤包！',
};

