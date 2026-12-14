import type { ItemId } from '../shared/data/items';
import type { ActiveSynergy, TraitId } from '../shared/data/synergies';
import type { AugmentId, AugmentTier } from '../shared/data/augments';
import type { LittleLegendSpeciesId } from '../shared/data/littleLegends';
import type { BotDifficulty } from '../shared/core/botBrain';

export type Team = 'player' | 'enemy';

export type GamePhase = 'prep' | 'combat' | 'victory' | 'defeat';

export type UnitAnimState = 'idle' | 'move' | 'attack' | 'cast' | 'spin' | 'death' | 'victory';

export type QualityPreset = 'high' | 'medium';

export type ModelKey = string;

export type HeroRole = 'marksman' | 'tank' | 'warrior' | 'mage' | 'assassin' | 'support' | 'creep';

export type SkillBehavior =
  | 'volley' // Ashe: 万箭齐发
  | 'glacial_fissure' // Braum: 冰川裂隙
  | 'ragnarok' // Olaf: 诸神黄昏
  | 'final_spark' // Lux: 终极闪光
  | 'death_mark' // Zed: 禁奥义·瞬狱影杀阵
  | 'wish_heal' // Soraka: 祈愿 (全队治疗)
  | 'wild_growth' // Lulu: 狂野生长 (护盾+治疗+震飞周围敌军)
  | 'frozen_tomb' // Lissandra: 冰封陵墓 (冰冻+范围冰爆)
  | 'mega_rocket' // Jinx: 超究极死神飞弹 (全图巨型火箭AOE斩杀)
  | 'unstoppable_force' // Malphite: 势不可挡
  | 'noxian_guillotine' // Darius: 诺克萨斯断头台
  | 'pyroclasm' // Brand: 烈焰风暴
  | 'chain_of_corruption' // Varus: 腐败锁链
  | 'death_lotus' // Katarina: 死亡莲华
  | 'crescendo' // Sona: 狂舞终乐章
  | 'rocket_grab' // Blitzcrank: 机械飞爪+静电力场
  | 'tibbers_drop' // Annie: 提伯斯之怒
  | 'world_ender' // Aatrox: 大灭
  // === 18 NEW BESPOKE CHAMPION SIGNATURE SKILLS (Total = 36 Unique Skills!) ===
  | 'demacian_spin' // Garen: 审判旋风斩+大宝剑落雷真伤
  | 'orb_of_deception' // Ahri: 欺诈宝珠穿透往返双段魔伤+真伤
  | 'last_breath' // Yasuo: 狂风绝息斩龙卷击飞+多段剑斩
  | 'trueshot_barrage' // Ezreal / Kayle / Riven: 精准弹幕/圣焰剑气穿透光波
  | 'silver_bolts' // Vayne / Jhin: 圣银弩箭/完美谢幕高额真实/暴击狙击
  | 'star_surge' // Aurelion Sol: 星河骤雨全图陨石轰炸
  | 'emperors_divide' // Azir: 禁军之墙砂兵齐射+群体击退
  | 'chronobreak' // Ekko: 时空断裂回溯回复+范围时间爆破
  | 'keepers_verdict' // Poppy / Shen / Mordekaiser: 圣盾震击护盾+重锤眩晕
  | 'explosive_charge' // Tristana / Teemo: 爆炸火花/剧毒蘑菇延迟爆破AOE
  | 'icathian_rain' // Kaisa / Syndra: 艾卡西亚暴雨/能量倾泻多发追踪法球齐射
  | 'haymaker' // Sett / Vi: 蓄意轰拳/强能冲拳高额护盾+真实伤害锥形重拳
  | 'demonic_ascension' // Swain / Nasus: 恶魔升华/死神降临巨大化+群体吸魂回血
  | 'inferno_trigger' // Samira / Belveth: 炼狱扳机/无限盛宴高频范围扫射连斩
  | 'soul_shackles' // Morgana / Ryze: 灵魂镣铐/符文涌动多目标链锁法阵+眩晕
  | 'cataclysm' // Jarvan / Sejuani: 天崩地裂/极冰寒狱大范围跳砸团控
  | 'perfect_execution' // Akali / Irelia / Pyke: 表里杀缭乱/利刃冲击多段穿梭斩杀
  | 'tentacle_smash' // Illaoi / Warwick / Nunu: 触手猛击/血猎狂袭重砸+巨额生命汲取
  | 'furyhorn_storm' // Veigar (Hidden 5-cost Yordle): 怒火风暴 — 10秒全屏陨石雨 (1★20/2★30/3★99颗)
  | 'chum_the_waters'; // Fizz (Hidden 5-cost Yordle): 巨鲨强袭 — 2秒蓄势浮现全屏巨鲨破土击飞吞噬

export interface HexCoord {
  col: number; // 0..6 (7 columns, matching TFT / 金铲铲之战)
  row: number; // 0..7 (0..3 enemy half, 4..7 player half)
}

export interface UnitStats {
  maxHp: number;
  maxMana: number;
  startMana: number;
  attackDamage: number;
  attackSpeed: number; // attacks per second
  attackRange: number; // in hexes (1 = melee, 3..4 = ranged)
  moveSpeed: number; // world units per second
  armor: number;
  magicResist: number;
  manaPerAttack: number;
  critChance: number;
  critMultiplier: number;
}

export interface SkillDefinition {
  id: string;
  name: string;
  behavior: SkillBehavior;
  damageType?: 'physical' | 'magic' | 'true' | 'utility';
  description: string;
  manaCost: number;
  windupSeconds: number;
  recoverySeconds: number;
  damageMultiplier: number;
  bonusDamage: number;
  arrowCount?: number;
  aoeRadius?: number;
  shieldAmount?: number;
  healAmount?: number;
  slowPercent?: number;
  slowDuration?: number;
}

export interface UnitConfig {
  id: string;
  name: string;
  title: string;
  roleLabel: string;
  role: HeroRole;
  traits: TraitId[];
  team: Team;
  star: 1 | 2 | 3;
  cost: 0 | 1 | 2 | 3 | 4 | 5;
  modelKey: ModelKey;
  jumpsToBackline?: boolean;
  stats: UnitStats;
  skill?: SkillDefinition;
}

export interface JumpArcState {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  elapsed: number;
  duration: number;
  height: number;
  targetHex: HexCoord;
}

export interface DeathMarkState {
  casterUid: string;
  timer: number;
  storedDamage: number;
  basePopDamage: number;
}

export interface KnockupState {
  elapsed: number;
  duration: number;
  height: number;
  stunAfter: number;
}

export interface CastWindupState {
  elapsed: number;
  duration: number;
  targetUid: string;
  skillName: string;
}

export interface HexMoveStep {
  fromHex: HexCoord;
  toHex: HexCoord;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  elapsed: number;
  duration: number;
}

export interface UnitRuntimeState {
  uid: string;
  config: UnitConfig;
  team: Team;
  star: 1 | 2 | 3;
  items: ItemId[];
  temporaryItems: ItemId[];
  benchSlot: number | null; // 0..8 if on bench, null if on board
  hex: HexCoord;
  moveStep: HexMoveStep | null;
  worldX: number;
  worldZ: number;
  rotationY: number;
  hp: number;
  maxHp: number;
  shield: number;
  /** Timed shield instances (authentic TFT 4s–10s duration, prevents infinite stacking) */
  shieldEntries?: Array<{ amount: number; remaining: number; source: string }>;
  /** UID of the caster who summoned this unit (enforces unique summon per caster) */
  summonOwnerUid?: string;
  mana: number;
  maxMana: number;
  // Computed combat stats (base * star + items + synergies)
  computedAd: number;
  computedAp: number; // 100 = 1.0x skill power
  computedAs: number;
  computedArmor: number;
  computedMr: number;
  computedRange: number;
  computedCritChance: number;
  computedCritMult: number;
  computedOmnivamp: number;
  computedDamageAmp: number;
  computedDurability: number;
  computedSkillCanCrit: boolean;
  zhonyasTriggered: boolean;
  zhonyasStasisTimer?: number; // Zhonya's Paradox 3.0s Golden Stasis (untargetable, invulnerable, cannot attack/move/cast)
  edgeOfNightTriggered: boolean;
  edgeOfNightInvulnTimer: number;
  steraksTriggered: boolean;
  manazaneTriggered: boolean;
  shredTimer: number;
  /** MR Shred (破魔 -30% MR) */
  mrShredTimer?: number;
  burnTimer: number;
  burnTickAccum: number;
  /** Poison (中毒: continuous magic DoT + -18% AS) */
  poisonTimer?: number;
  poisonDps?: number;
  poisonTickAccum?: number;
  /** Bleed (流血: continuous physical DoT) */
  bleedTimer?: number;
  bleedDps?: number;
  bleedTickAccum?: number;
  /** Mana Reave (破法: -35% mana generation while active) */
  manaReaveTimer?: number;
  staggerBleedPool?: number;
  staggerBleedAccum?: number;
  eternalWinterHits?: Record<string, number>;
  brambleCooldown: number;
  sunfireAccum?: number;
  redemptionAccum: number;
  archangelAccum: number;
  guinsooStacks: number;
  titansStacks?: number;
  titansMaxed?: boolean;
  crownguardTimer?: number;
  crownguardConverted?: boolean;
  protectorsVowTriggered?: boolean;
  adaptiveMode?: 'front' | 'back' | null;
  adaptiveManaAccum?: number;
  hojMode?: 'power' | 'vamp' | null;
  statikkAttackCount?: number;
  nashorsTimer?: number;
  guardbreakerTimer?: number;
  evenshroudBonusTimer?: number;
  gargoyleTargetCount?: number;
  gunnerStacks?: number;
  challengerFrenzyTimer?: number;
  shadowIslesHits?: number;
  shadowIslesTriggered?: boolean;
  shadowIslesTimer?: number;
  zaunOverdriveTriggered?: boolean;
  darkinBlessed?: boolean;
  blueBuffAmpTimer?: number;
  dragonClawAccum?: number;
  ioniaSpiritTimer?: number;
  marksmanStacks?: number;
  marksmanAccum?: number;
  assassinAmbushTimer?: number;
  btShieldTriggered: boolean;
  qssTimer: number;
  alive: boolean;
  deadElapsed?: number;
  animState: UnitAnimState;
  attackCooldown: number;
  castLockTimer: number;
  manaLockTimer: number;
  castWindup: CastWindupState | null;
  slowTimer: number;
  slowFactor: number;
  stunTimer: number;
  knockup: KnockupState | null;
  timeFrozenTimer?: number; // 3★ 5-Cost Time-Stop Hunt freeze (all frozen while hunter executes 1-by-1!)
  mindControlled?: boolean; // 3★ 5-Cost Sylas temporary round betrayal (fights for caster until lone boss dies!)
  originalTeam?: Team;
  ragnarokTimer: number; // Olaf: enlarged + +85% AS + unstoppable + lifesteal
  untargetableTimer: number; // Zed during Death Mark shadow dash
  deathMark: DeathMarkState | null; // Zed Death Mark ticking on victim
  deathLotusTimer: number; // Katarina spinning dagger AoE channel
  deathLotusTickTimer: number;
  targetUid: string | null;
  damageDealt: number;
  physDamageDealt: number;
  magicDamageDealt: number;
  trueDamageDealt: number;
  damageTaken: number;
  healingDone: number;
  kills: number;
  summonKind?: 'spell_temp' | 'trait_persistent' | 'trait_combat_boss';
  summonExpiresTimer?: number;
  cannotEquipItems?: boolean;
  cannotSell?: boolean;
  jumping: JumpArcState | null;
  hasPerformedOpeningJump: boolean;
}

export interface DamageNumberEvent {
  id: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  amount: number;
  kind: 'physical' | 'magic' | 'crit' | 'skill' | 'heal' | 'shield';
  label?: string;
}

export interface UnitHudSnapshot {
  uid: string;
  configId: string;
  name: string;
  title: string;
  roleLabel: string;
  role: HeroRole;
  traits: TraitId[];
  team: Team;
  star: 1 | 2 | 3;
  cost: number;
  items: ItemId[];
  temporaryItems: ItemId[];
  onBench: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  /** Timed shield instances (authentic TFT 4s–10s duration, prevents infinite stacking) */
  shieldEntries?: Array<{ amount: number; remaining: number; source: string }>;
  /** UID of the caster who summoned this unit (enforces unique summon per caster) */
  summonOwnerUid?: string;
  mana: number;
  maxMana: number;
  ad: number;
  ap: number;
  as: number;
  armor: number;
  mr: number;
  attackRange: number;
  critChance: number;
  critMult: number;
  omnivamp: number;
  damageAmp: number;
  durability: number;
  alive: boolean;
  isBoss?: boolean;
  bossTitle?: string;
  slowed: boolean;
  stunned: boolean;
  unstoppable: boolean;
  invulnerable: boolean;
  zhonyasStasis?: boolean;
  burning: boolean;
  shredded: boolean;
  guinsooStacks: number;
  titansStacks?: number;
  gargoyleTargetCount?: number;
  nashorsActive?: boolean;
  adaptiveMode?: 'front' | 'back' | null;
  hojMode?: 'power' | 'vamp' | null;
  gunnerStacks?: number;
  challengerFrenzy?: boolean;
  shadowIslesActive?: boolean;
  zaunOverdrive?: boolean;
  darkinBlessed?: boolean;
  blueBuffAmp?: boolean;
  ioniaSpirit?: boolean;
  marksmanStacks?: number;
  assassinAmbush?: boolean;
  effectiveAs?: number;
  deathMarked: boolean;
  jumping: boolean;
  castingLabel: string | null;
  castingProgress: number; // 0..1
  screenX: number;
  screenY: number;
  visible: boolean;
  damageDealt: number;
  physDamageDealt?: number;
  magicDamageDealt?: number;
  trueDamageDealt?: number;
  damageTaken: number;
  healingDone: number;
  kills: number;
  summonKind?: 'spell_temp' | 'trait_persistent' | 'trait_combat_boss';
  cannotEquipItems?: boolean;
  cannotSell?: boolean;
}

export interface ShopSlotSnapshot {
  slotIndex: number;
  configId: string;
  name: string;
  title: string;
  roleLabel: string;
  cost: 1 | 2 | 3 | 4 | 5;
  traits: TraitId[];
  purchased: boolean;
  ownedCopies: number; // 1 = pair, >=2 = ready to merge!
  willUpgradeTo: 2 | 3 | null;
  contestedCount?: number;
  poolRemaining?: number;
  poolMax?: number;
}

export interface LobbyPlayerSummary {
  id: string;
  name: string;
  isHuman: boolean;
  isRemoteHuman?: boolean;
  connected?: boolean;
  botDifficulty?: BotDifficulty;
  avatarColor: string;
  hp: number;
  level: number;
  gold: number;
  streak: number;
  alive: boolean;
  placement: number; // 1..8
  isCurrentOpponent: boolean;
  elo: number;
  boardPreview: Array<{ configId?: string; name: string; star: 1 | 2 | 3; cost: number; items: ItemId[]; hex?: HexCoord }>;
}

export interface StageTrackerHudNode {
  roundIndex: number;
  label: string;
  kind: 'pve' | 'pvp' | 'carousel';
  status: 'done_win' | 'done_loss' | 'done_neutral' | 'current' | 'upcoming';
}

export interface TftPlayerHudState {
  enabled: boolean;
  hp: number;
  maxHp: number;
  gold: number;
  interest: number;
  streak: number;
  level: number;
  xp: number;
  xpToNext: number;
  boardCount: number;
  maxBoardCount: number;
  benchCount: number;
  shopLocked: boolean;
  freeRerollsRemaining: number;
  shopOdds: [number, number, number, number, number];
  shop: ShopSlotSnapshot[];
  itemInventory: ItemId[];
  selectedItemIndex: number | null;
  synergies: ActiveSynergy[];
  roundIndex: number;
  roundTitle: string;
  roundKind: 'pve' | 'pvp' | 'carousel';
  phaseMaxSeconds: number;
  overtimeActive: boolean;
  scheduledOpponentName: string | null;
  scheduledOpponentIsGhost: boolean;
  stageTracker: StageTrackerHudNode[];
  startingHeroName: string | null;
  draggingSell: {
    uid: string;
    name: string;
    star: 1 | 2 | 3;
    refundGold: number;
    itemCount: number;
    overZone: boolean;
  } | null;
  ownedAugments: AugmentId[];
  pendingAugmentTier: AugmentTier | null;
  pendingAugmentChoices: Array<{ id: AugmentId; rerolled: boolean }> | null;
  magneticRemovers: number;
  magneticRemoverArmed: boolean;
  itemReforgers: number;
  championDuplicators: number;
  lesserDuplicators: number;
  armedConsumable: 'remover' | 'reforger' | 'duplicator' | 'lesser_duplicator' | null;
  pendingAnvil: { kind: 'completed' | 'artifact' | 'radiant' | 'emblem'; options: ItemId[] } | null;
  doubleJoyMode?: boolean;
  noxusConquestStacks?: number;
  matchMvp?: { configId: string; name: string; totalDamage: number } | null;
  maxInterestCap?: number;
  effectiveShopLevel?: number;
  teamGoldValue?: number;
  teamCombatPower?: number;
  maxStreakAchieved?: number;
  pendingPortals: string[] | null;
  activePortalId: string | null;
  threeStarBanner: { heroName: string; cost: number; uid: string } | null;
  lastRoundReport: Array<{
    uid: string;
    name: string;
    team: Team;
    star?: 1 | 2 | 3;
    kills?: number;
    damageDealt: number;
    physDamageDealt?: number;
    magicDamageDealt?: number;
    trueDamageDealt?: number;
    damageTaken: number;
    healingDone: number;
  }>;
  possibleNextOpponents: string[];
  itemBenchCap: number;
  scoutedSynergies: ActiveSynergy[] | null;
  scoutedAugments: AugmentId[] | null;
  legendEmoteBubble: { text: string; screenX: number; screenY: number; visible: boolean } | null;
  opponentEmoteBubble: { text: string; screenX: number; screenY: number; visible: boolean } | null;
  pendingPortalVotes?: Record<string, string>;
  damageBreakdown: { physical: number; magic: number; trueDmg: number };
  ascensionTriggered: boolean;
  roundBanner: { kind: 'victory' | 'defeat' | 'streak'; title: string; subtitle: string } | null;
  matchResult: 'playing' | 'champion' | 'eliminated';
  finalPlacement: number | null;
  eloDelta: number | null;
  uncollectedOrbs: number;
  uncollectedChampionOrbs: number;
  tacticianHitFlash: boolean;
  webglContextLost: boolean;
  onlineStageSyncWaiting: string | null;
  multiHumanLockstep: boolean;
  spectating: boolean;
  spectatedPlayerId: string | null;
  spectatedPlayerName: string | null;
  spectatorCount: number;
  opponentLegendHud: {
    name: string;
    hp: number;
    level: number;
    isHuman: boolean;
    screenX: number;
    screenY: number;
    visible: boolean;
  } | null;
  carouselActive: boolean;
  carouselViewingHome?: boolean;
  carouselReleased: boolean;
  carouselReleaseCountdown: number;
  carouselRemaining: number;
  carouselSlots: Array<{
    slotIndex: number;
    heroName: string;
    cost: number;
    itemId: ItemId;
    extraItemId?: ItemId;
    itemIcon: string;
    itemName: string;
    extraItemName?: string;
    screenX: number;
    screenY: number;
  }>;
  lobbyPlayers: LobbyPlayerSummary[];
}

export interface HudSnapshot {
  phase: GamePhase;
  stageLabel: string;
  timerSeconds: number;
  speedMultiplier: 1 | 2;
  quality: QualityPreset;
  fps: number;
  cameraRadius: number;
  cameraFovDeg: number;
  cameraSpanWidth: number;
  littleLegendId: LittleLegendSpeciesId;
  units: UnitHudSnapshot[];
  selectedUnitUid: string | null;
  combatLog: string[];
  modelSources: Record<string, string>;
  tft: TftPlayerHudState;
}
