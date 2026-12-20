import {
  ArcRotateCamera,
  Color3,
  Color4,
  DefaultRenderingPipeline,
  Engine,
  ImageProcessingConfiguration,
  Matrix,
  PointerEventTypes,
  Scene,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { buildTftArena, type ArenaBuildResult, type ArenaThemeId } from './ArenaBuilder';
import { loadCharacterView, preloadAllCharacterAssets, type LoadedCharacterView } from './CharacterView';
import {
  BENCH_SLOTS,
  BOARD_COLS,
  BOARD_ROWS,
  HEX_GAP,
  HEX_RADIUS,
  getBenchSlotWorld,
  getEnemyBenchSlotWorld,
  getHexNeighbors,
  hexDistance,
  hexKey,
  hexToWorld,
  isPlayerHex,
  worldToNearestBenchSlot,
  worldToNearestHex,
} from './hexGrid';
import {
  AATROX_CONFIG,
  ANNIE_CONFIG,
  ASHE_CONFIG,
  ASSASSIN_CONFIG,
  BLITZCRANK_CONFIG,
  BRAND_CONFIG,
  BUYABLE_CHAMPIONS,
  DARIUS_CONFIG,
  JINX_CONFIG,
  KATARINA_CONFIG,
  LISSANDRA_CONFIG,
  LULU_CONFIG,
  MAGE_CONFIG,
  MALPHITE_CONFIG,
  MELEE_CREEP_CONFIG,
  RANGED_CREEP_CONFIG,
  SONA_CONFIG,
  SORAKA_CONFIG,
  TANK_CONFIG,
  UNIT_CONFIG_MAP,
  VARUS_CONFIG,
  WARRIOR_CONFIG,
} from './units';
import { SoundSystem } from './SoundSystem';
import { VfxSystem } from './VfxSystem';
import { LittleLegendView } from './LittleLegendView';
import {
  LITTLE_LEGEND_MAP,
  LITTLE_LEGEND_SPECIES,
  loadSavedLittleLegendId,
  saveLittleLegendId,
  type LittleLegendSpeciesId,
} from '../shared/data/littleLegends';
import {
  onlineClient,
  type LiveMatchBattleReportDto,
  type LiveMatchBenchUnitDto,
  type LiveMatchBoardUnitDto,
  type LiveMatchCombatResultDto,
  type LiveMatchCombatSnapshotDto,
  type LiveMatchCombatUnitDto,
  type LiveMatchSyncResponseDto,
} from '../services/onlineClient';
import { createSeededRng, hashStringToSeed } from '../shared/core/deterministicRng';
import { LobbySanctuary } from './LobbySanctuary';
import { LootOrbManager, type OrbTier } from './LootOrbView';
import { CarouselController } from './CarouselSystem';
import {
  createInitialBots,
  estimateBotCombatPower,
  receiveBotCarouselDraft,
  runBotPrepTurn,
  scheduleFairPvpPairings,
  settleBotRound,
  type BotDifficulty,
  type BotPlayerState,
  type CustomBotSpec,
  type ScheduledPvpPairing,
} from '../shared/core/botBrain';
import { calculatePlacementEloDelta } from '../shared/core/rankSystem';
import { predictPossibleNextOpponents } from '../shared/core/pvpMatchmaking';
import {
  computePlayerRoundDamage,
  getInterestGold,
  getSellValue,
  getStreakBonusGold,
  POOL_BAG_SIZES,
  REROLL_COST,
  SHOP_ODDS_BY_LEVEL,
  STARTING_PLAYER_HP,
  XP_TO_NEXT_LEVEL,
} from '../shared/data/shopOdds';
import {
  evaluateSynergies,
  getTargonHealShieldMult,
  pickNextYordlePortalCandidate,
  type ActiveSynergy,
} from '../shared/data/synergies';
import {
  ARTIFACT_ITEMS,
  BASE_ITEMS,
  combineComponents,
  EMBLEM_ITEMS,
  FairComponentBag,
  getUnitEffectiveTraits,
  ITEM_DEFINITIONS,
  RADIANT_ITEMS,
  randomArtifactItem,
  randomBaseComponent,
  randomCombinedItem,
  randomEmblemItem,
  randomRadiantItem,
  randomSpecialComponent,
  randomTacticianItem,
  SPECIAL_COMPONENT_ITEMS,
  TACTICIAN_ITEMS,
  type ItemId,
  type ItemPassiveTag,
} from '../shared/data/items';
import { STARLIGHT_PORTALS } from '../shared/data/liveOpsCatalog';
import type { AudioSettingsState } from './SoundSystem';
import {
  aggregateAugmentModifiers,
  AUGMENT_DEFINITIONS,
  getAugmentTierForRound,
  reforgeItemsForPandora,
  rollAugmentChoices,
  type AugmentId,
  type AugmentModifiers,
  type AugmentTier,
} from '../shared/data/augments';
import { getStageRoundDef, getStageTrackerNodes } from '../shared/data/stages';
import { computeLiveSkillNumbers, computeUnitStats } from '../shared/core/statCalculator';
import { findNextStarMerge, SharedChampionPool, type ShopOffer } from '../shared/core/shopSystem';
import {
  applyCombatEndWinAndStreak,
  buyXp,
  settlePrepStartIncome,
  type PlayerEconomyState,
} from '../shared/core/economySystem';
import { equipItemOnUnit, rollThiefsGlovesItems } from '../shared/core/itemSystem';
import type {
  DamageNumberEvent,
  GamePhase,
  HexCoord,
  HudSnapshot,
  QualityPreset,
  ShopSlotSnapshot,
  UnitAnimState,
  UnitConfig,
  UnitHudSnapshot,
  UnitRuntimeState,
} from './types';

export type BattleMode = 'tftMatch' | 'heroes9v9' | 'heroes5v5';

interface UnitEntity {
  state: UnitRuntimeState;
  view: LoadedCharacterView;
  initialHex: HexCoord;
  initialBenchSlot: number | null;
  passives: Set<ItemPassiveTag>;
  hitFlashTimer: number;
  deadTimer?: number;
  recentDashUntil?: number;
  demonFormTimer?: number;
  enragedBearTimer?: number;
  skyDropTimer?: number;
  currentAnim?: UnitAnimState;
  isBoss?: boolean;
  bossScale?: number;
  bossTitle?: string;
  isCanonicalClone?: boolean;
  /** Real prep unit UID mirrored by a Red-side canonical PvP clone (so mid-combat item equips NEVER get lost!). */
  sourceUnitUid?: string;
}

interface MirroredRemoteUnitSlot {
  entity: UnitEntity;
  targetX: number;
  targetZ: number;
  targetRotY: number;
  lastHp: number;
  lastMana: number;
}

interface PendingCombatHit {
  timer: number;
  casterUid: string;
  execute: () => void;
}

export interface MatchTelemetryHeroReport {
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

export interface MatchTelemetryReport {
  matchId: string;
  playedAt: string;
  mode: 'ranked' | 'normal' | 'double_joy';
  botDifficulty: string;
  durationSec: number;
  totalRounds: number;
  finalStage: string;
  portalId: string | null;
  participants: Array<{
    playerId: string;
    playerName: string;
    isHuman: boolean;
    placement: number;
    finalHp: number;
    finalLevel: number;
    totalGoldEarned: number;
    maxWinStreak: number;
    combatPower: number;
    units: MatchTelemetryHeroReport[];
    synergies: Array<{ traitId: string; name: string; style: 'bronze' | 'silver' | 'gold' | 'prismatic'; count: number }>;
    augments: string[];
  }>;
}

export interface CombatEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onDamageNumber: (evt: DamageNumberEvent & { screenX: number; screenY: number }) => void;
  onSkillBanner: (text: string) => void;
  onQuestEvent?: (questId: string, delta?: number) => void;
  onMatchTelemetry?: (report: MatchTelemetryReport) => void;
}

export class CombatEngine {
  private canvas: HTMLCanvasElement;
  private engine: Engine;
  private scene: Scene;
  private camera: ArcRotateCamera;
  private pipeline: DefaultRenderingPipeline;
  private arena: ArenaBuildResult;
  private vfx: VfxSystem;
  private scoutVfx: VfxSystem;
  private sound: SoundSystem;
  private littleLegend: LittleLegendView;
  private opponentLittleLegend: LittleLegendView;
  private scoutLegend: LittleLegendView;
  private lobbySanctuary: LobbySanctuary;
  private lootOrbs: LootOrbManager;
  private scoutLootOrbs: LootOrbManager;
  private remoteGroundOrbs = new Map<string, Array<{ tier: OrbTier; x: number; z: number }>>();
  private carousel: CarouselController;
  private callbacks: CombatEngineCallbacks;

  private units: UnitEntity[] = [];
  private phase: GamePhase = 'prep';
  private timerSeconds = 25;
  private speedMultiplier: 1 | 2 = 1;
  private quality: QualityPreset = 'high';
  private battleMode: BattleMode = 'tftMatch';
  private cameraPreset: 'low' | 'high' = 'low';
  private allowBoardCameraOrbit = false;
  private keepCombatCorpses = false;
  private loadGeneration = 0;

  // === M1-M4 Full Scheduled TFT Match State ===
  private lobbyShowcaseActive = true;
  private roomModeActive = false;
  private roomSelfNextRoamAt = 0;
  private roomSpeechBubbles = new Map<
    string,
    { el: HTMLDivElement; isSelf: boolean; accountId: string; expiresAt: number }
  >();
  private roomCompanionLegends = new Map<
    string,
    {
      view: LittleLegendView;
      species: LittleLegendSpeciesId;
      nextRoamAt: number;
      anchorX: number;
      anchorZ: number;
    }
  >();
  private matchClockPaused = false;
  private pool: SharedChampionPool = new SharedChampionPool(BUYABLE_CHAMPIONS);
  private economy: PlayerEconomyState = { gold: 3, level: 1, xp: 0, streak: 0 };
  private playerHp = STARTING_PLAYER_HP;
  private roundIndex = 0;
  private phaseMaxSeconds = 15;
  private overtimeActive = false;
  private lastCountdownBeep = -1;
  private carouselAutoAdvance = false;
  private carouselCameraAlpha = -Math.PI / 2;
  private carouselOriginStartedAt = 0;
  private carouselSyncAccum = 0;
  private combatIntroTimer = 0;
  private combatIntroDuration = 1.15;
  private combatIsAway = false;
  private combatDeparturePlayed = false;
  private activeOverlayUidSet = new Set<string>();
  private lastHoverPickAtMs = 0;
  private adaptiveScaleStep = 0;
  private shopOffers: ShopOffer[] = [];
  private shopLocked = false;
  private itemInventory: ItemId[] = [];
  private selectedItemIndex: number | null = null;
  private activeSynergies: ActiveSynergy[] = [];
  private matchResult: 'playing' | 'champion' | 'eliminated' = 'playing';
  private finalPlacement: number | null = null;
  private eloDelta: number | null = null;
  private playerName = '召唤师';
  private playerElo = 1200;
  private localAccountId = 'human';
  private onlineMatchId: string | null = null;
  private onlineSyncTimer: number | null = null;
  private realtimeSyncDebounceTimer: number | null = null;
  private onlineSyncBusy = false;
  private onlineSyncStartedAt = 0;
  private consecutiveSyncFailures = 0;
  private weakNetSkipToggle = false;
  private lastWeakNetBannerAt = 0;
  private remoteHumanPairings: Record<string, string> = {};
  private lastSeenRemoteEmoteSeq = 0;
  private serverAuthoritativeClock = false;
  private serverClockPhase: 'loading' | 'prep' | 'combat' | 'transition' = 'prep';
  private serverWaitingOthersText: string | null = null;
  private localCombatFinishedRound = -1;
  private serverAuthoritativeHpAppliedRound = -1;
  private activeServerCarouselSlots: Array<{
    slotIndex: number;
    configId: string;
    itemId: ItemId;
    extraItemId?: ItemId;
    claimedBy: string | null;
  }> | null = null;
  private pendingCarouselClaimSlot: number | null = null;
  private localReadyForOnlineMatch = false;
  private pendingBattleReport: LiveMatchBattleReportDto | null = null;
  private pendingPortalBonusHp = 0;
  private pendingHealDelta = 0;
  private remoteLittleLegendSpecies = new Map<string, LittleLegendSpeciesId>();
  private remoteLittleLegendPos = new Map<string, { x: number; z: number }>();
  private remoteViewingBoard = new Map<string, string>();
  private visitorLegends = new Map<string, LittleLegendView>();
  private lastShownOpponentLegendId: string | null = null;
  private opponentLegendTagEl: HTMLDivElement | null = null;
  // === NTP-Calibrated Network Clock Anchors (All Countdowns Driven by Server Network Time!) ===
  private authoritativePhaseStartedAt = 0;
  private authoritativePhaseEndsAt = 0;
  private localPhaseEndsAtServerMs = 0;
  // === Live 3D Board Scouting, Live 60FPS Bot Combat Sim & Friend Spectate Mode ===
  private scoutTargetId: string | null = null;
  private scoutUnits: UnitEntity[] = [];
  private enemyBenchUnits: UnitEntity[] = [];
  private lastEnemyBenchSig = '';
  private scoutCombatMap = new Map<string, MirroredRemoteUnitSlot>();
  private scoutBenchMap = new Map<string, UnitEntity>();
  private scoutSimActive = false;
  private scoutSimRound = -1;
  private scoutSimTargetId: string | null = null;
  private scoutSimRand: () => number = Math.random;
  private scoutSimAccum = 0;
  private lastScoutHudEmitAt = 0;
  private lastScoutBoardSig = '';
  private scoutRefreshBusy = false;
  private scoutGeneration = 0;
  private spectatorMode = false;
  private spectateMatchId: string | null = null;
  private spectatePollTimer: number | null = null;
  private spectatePollBusy = false;
  private spectatorCount = 0;
  private lastSpectateServerTime = 0;
  private scoutLiveStreamRound = -1;
  private scoutLiveStreamTargetId: string | null = null;
  private scoutLiveDeadUids = new Set<string>();
  // === Deterministic Fixed-Timestep 60 FPS PvP Simulation (ZERO Network Stutter!) ===
  private static readonly COMBAT_FIXED_DT = 1 / 30;
  private readonly boardFlipShiftX = 0.5 * Math.sqrt(3) * (HEX_RADIUS + HEX_GAP * 0.5);
  private combatFlipNode!: TransformNode;
  private combatFixedAccum = 0;
  private combatRand: () => number = Math.random;
  private matchSeed = 1337;
  private activeCombatSnapshot: LiveMatchCombatSnapshotDto | null = null;
  private pvpCanonicalFlip = false;
  private savedRedUnitsForPrep: UnitEntity[] | null = null;
  private pvpRedStarting = false;
  private remoteBenchUnits = new Map<string, LiveMatchBenchUnitDto[]>();
  private remotePlacements = new Map<string, number>();
  private remoteLiveCombat = new Map<
    string,
    { roundIndex: number; units: LiveMatchCombatUnitDto[]; result?: LiveMatchCombatResultDto }
  >();
  private pvpMirrorHostId: string | null = null;
  private pvpMirrorStartedAt = 0;
  private pvpMirrorReceivedFrame = false;
  private pvpMirrorApplyBusy = false;
  private pvpMirrorMap = new Map<string, MirroredRemoteUnitSlot>();
  private localLastCombatResult: LiveMatchCombatResultDto | null = null;
  // === PC & Mobile Universal Little Legend Movement + Drag-vs-Tap Separation ===
  private pointerDownUnit: UnitEntity | null = null;
  private pointerDownScreenX = 0;
  private pointerDownScreenY = 0;
  private pointerDownCanDrag = false;
  private dragGrabOffsetX = 0;
  private dragGrabOffsetZ = 0;
  private steeringLittleLegend = false;
  private lastSteerSyncAt = 0;
  private heldArrowKeys = new Set<string>();
  private bots: BotPlayerState[] = [];
  private customRoomBots?: CustomBotSpec[];
  private currentOpponentBotId: string | null = null;
  private currentOpponentIsGhost = false;
  private currentPairings: ScheduledPvpPairing[] = [];
  private recentOpponents: Record<string, string[]> = {};
  private roundOutcomeHistory: Record<number, 'win' | 'loss' | 'neutral'> = {};
  private startingHeroName: string | null = null;
  private ownedAugments: AugmentId[] = [];
  private augmentMod: AugmentModifiers = aggregateAugmentModifiers([]);
  private pendingAugmentTier: AugmentTier | null = null;
  private pendingAugmentChoices: Array<{ id: AugmentId; rerolled: boolean }> | null = null;
  private seenAugmentIdsThisOffer = new Set<AugmentId>();
  private magneticRemovers = 0;
  private magneticRemoverArmed = false;
  private itemReforgers = 0;
  private championDuplicators = 0;
  private lesserDuplicators = 0;
  private armedConsumable: 'remover' | 'reforger' | 'duplicator' | 'lesser_duplicator' | null = null;
  private pendingAnvil: { kind: 'completed' | 'artifact' | 'radiant' | 'emblem'; options: ItemId[] } | null = null;
  private pendingAnvilQueue: Array<'completed' | 'artifact' | 'radiant' | 'emblem'> = [];
  private componentBag = new FairComponentBag();
  private doubleJoyMode = false;
  private pendingPortals: string[] | null = null;
  private activePortalId: string | null = null;
  private threeStarBanner: { heroName: string; cost: number; uid: string } | null = null;
  private threeStarBannerTimer = 0;
  private lastRoundReport: Array<{
    uid: string;
    name: string;
    team: 'player' | 'enemy';
    star?: 1 | 2 | 3;
    kills?: number;
    damageDealt: number;
    damageTaken: number;
    healingDone: number;
  }> = [];
  /** Official 《星穹弈境》 / TFT S13+ 20-slot Item Bench Cap (2 vertical columns × 10 slots) */
  private static readonly ITEM_BENCH_CAP = 20;
  private possibleNextOpponents: string[] = [];
  private serverGhostPairings: Record<string, boolean> = {};
  private remoteOwnedAugments = new Map<string, AugmentId[]>();
  private localEmoteBubble: { text: string; expiresAt: number } | null = null;
  private opponentEmoteBubble: { text: string; expiresAt: number } | null = null;
  private pendingPortalVotes: Record<string, string> = {};
  private localVotedPortalId: string | null = null;
  private freeRerollsRemaining = 0;
  private combatElapsedSeconds = 0;
  private ascensionTriggered = false;
  private freljordStormTriggered = false;
  private shurimaAscendTriggered = false;
  private voidBossSummonedPlayer = false;
  private voidBossSummonedEnemy = false;
  private thexSyncBusy = false;
  private animaRegenAccum = 0;
  private invokerManaAccum = 0;
  private ioniaSpiritAccum = 0;
  private mysticCleanseTriggered = false;
  private tacticianCapeTriggered = false;
  private tacticianEasterEggTimer = 0;
  private tacticianEasterEggAnnounced = false;
  private piltoverLossStacks = 0;
  private noxusConqueredIds = new Set<string>();
  private shurimaPvpRounds = 0;
  private heroPermanentGrowth = new Map<string, { hp: number; ad: number; ap: number }>();
  private roundBanner: { kind: 'victory' | 'defeat' | 'streak'; title: string; subtitle: string } | null = null;
  private autoCollectOrbs = false;
  private tacticianHitFlashTimer = 0;
  private botLegendWanderTimer = 2.4;
  private cameraShakeTimer = 0;
  private cameraShakeBaseTarget: Vector3 | null = null;
  private webglContextLost = false;
  private lowFpsAccum = 0;
  private carouselViewingHome = false;
  private tabHiddenAt = 0;
  private tabHiddenSkipNextFrame = false;
  private matchStartTimeMs = Date.now();
  private matchTotalGoldEarned = 0;
  private matchMaxWinStreak = 0;
  private heroCumulativeStats = new Map<string, { damageDealt: number; damageTaken: number; healingDone: number }>();
  private nextUidCounter = 1;
  private roundSettled = false;
  private pendingRoundIncome: { stageIndex: number; won: boolean; isPvp: boolean } | null = null;
  private advancingRound = false;

  private selectedUnitUid: string | null = null;
  private hoveredUnitUid: string | null = null;
  private draggingUnit: UnitEntity | null = null;
  private draggingOverSellZone = false;
  private pendingHits: PendingCombatHit[] = [];
  private unitBarElements = new Map<string, HTMLDivElement>();
  private carouselTagElements = new Map<number, HTMLDivElement>();
  private devTelemetryEl: HTMLDivElement | null = null;
  private littleLegendSpeciesId: LittleLegendSpeciesId = loadSavedLittleLegendId();
  private combatLog: string[] = ['欢迎来到《金卜卜 · 星穹弈境》！从 1-2 野怪起步：买卡、合3星、凑羁绊、合大件、升人口吃鸡！'];
  private damageEventId = 1;
  private hudThrottleAccum = 0;
  private modelSources: Record<string, string> = {};
  private disposed = false;
  private pendingResyncRequested = false;
  private isMobileDevice = false;
  private lastRenderPerfMs = 0;
  private emaRenderMs = 10;
  private thermalDowngraded = false;
  private pinchActive = false;
  private pinchStartDist = 0;
  private pinchStartRadius = 33;
  private userPinchRadius: number | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: CombatEngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    const isMobileViewport =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 1024 ||
        window.innerHeight <= 560 ||
        window.matchMedia?.('(pointer: coarse)').matches);
    this.isMobileDevice = isMobileViewport;

    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: false,
      stencil: false,
      antialias: true,
      powerPreference: isMobileViewport ? 'default' : 'high-performance',
    });
    // Crisp high-DPI rendering on mobile & desktop (never pixelated!)
    const maxDpr = isMobileViewport ? 1.75 : 1.85;
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, maxDpr));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => this.handleResize(), 250);
      window.setTimeout(() => this.handleResize(), 900);
    }

    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.025, 0.055, 0.115, 1);
    // Reduce per-frame Babylon CPU overhead on meshes/picking during late-game 18-unit fights
    this.scene.skipPointerMovePicking = false;

    // Wider, pulled-back 3/4 combat angle so the larger arena feels spacious while keeping hero faces readable
    this.camera = new ArcRotateCamera(
      'tftCamera',
      -Math.PI / 2,
      1.03,
      isMobileViewport ? 32.5 : 35.5,
      new Vector3(0, 0.55, 0.35),
      this.scene,
    );
    this.camera.fov = 0.56;
    this.camera.minZ = 0.5;
    this.camera.maxZ = 240;
    this.camera.lowerBetaLimit = 0.58;
    this.camera.upperBetaLimit = 1.24;
    this.camera.lowerAlphaLimit = -Math.PI / 2 - 0.45;
    this.camera.upperAlphaLimit = -Math.PI / 2 + 0.45;
    this.camera.lowerRadiusLimit = isMobileViewport ? 18 : 14;
    this.camera.upperRadiusLimit = isMobileViewport ? 46 : 48;
    this.camera.wheelDeltaPercentage = 0.02;
    this.camera.pinchDeltaPercentage = 0.015;
    this.camera.attachControl(canvas, true);
    this.applyCameraOrbitConstraint();

    this.arena = buildTftArena(this.scene, isMobileViewport);

    // Disable 16-bit HDR float FBO & FXAA/Sharpen on mobile to slash GPU bandwidth & prevent overheating!
    this.pipeline = new DefaultRenderingPipeline(
      'tftPipeline',
      !isMobileViewport,
      this.scene,
      [this.camera],
    );
    this.pipeline.fxaaEnabled = !isMobileViewport;
    this.pipeline.imageProcessingEnabled = true;
    this.pipeline.imageProcessing.toneMappingEnabled = true;
    this.pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    this.pipeline.imageProcessing.exposure = 0.98;
    this.pipeline.imageProcessing.contrast = 1.24;
    this.pipeline.imageProcessing.vignetteEnabled = true;
    this.pipeline.imageProcessing.vignetteWeight = 0.72;
    this.pipeline.imageProcessing.vignetteStretch = 0.55;
    this.pipeline.sharpenEnabled = !isMobileViewport;
    this.pipeline.sharpen.edgeAmount = 0.34;
    this.pipeline.sharpen.colorAmount = 1.0;

    // Mobile WebGL stability: gracefully handle iOS Safari / Android Chrome context loss & restoration!
    canvas.addEventListener('webglcontextlost', this.handleWebglContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleWebglContextRestored, false);

    this.vfx = new VfxSystem(this.scene);
    this.scoutVfx = new VfxSystem(this.scene);
    this.combatFlipNode = new TransformNode('pvpCanonicalFlipRoot', this.scene);
    this.sound = new SoundSystem();
    this.littleLegend = new LittleLegendView(
      this.scene,
      this.arena.shadowGenerator,
      'player',
      this.littleLegendSpeciesId,
      new Vector3(-8.55, 0.08, -7.15),
    );
    this.opponentLittleLegend = new LittleLegendView(
      this.scene,
      this.arena.shadowGenerator,
      'opponent',
      'qinglong',
      new Vector3(8.55, 0.08, 7.15),
    );
    this.opponentLittleLegend.setVisible(false);
    this.scoutLegend = new LittleLegendView(
      this.scene,
      this.arena.shadowGenerator,
      'scout_host',
      'baihu',
      new Vector3(-8.55, 0.08, -7.15),
    );
    this.scoutLegend.setVisible(false);
    this.lobbySanctuary = new LobbySanctuary(this.scene, this.arena.shadowGenerator);
    this.lootOrbs = new LootOrbManager(this.scene);
    this.scoutLootOrbs = new LootOrbManager(this.scene);
    this.scoutLootOrbs.setVisible(false);
    this.carousel = new CarouselController(this.scene, this.arena.shadowGenerator);

    // Disable browser context menu on canvas so Right-Click moves the Little Legend smoothly!
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    // Native 2-finger pinch-to-zoom camera gesture (matches native photo pinch in/out on iOS & Android!)
    canvas.addEventListener('touchstart', this.handlePinchTouchStart, { passive: false });
    canvas.addEventListener('touchmove', this.handlePinchTouchMove, { passive: false });
    canvas.addEventListener('touchend', this.handlePinchTouchEnd, { passive: true });
    canvas.addEventListener('touchcancel', this.handlePinchTouchEnd, { passive: true });

    this.setupPointerInteractions();
    this.updateResponsiveCamera();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('focus', this.handleWindowFocus);

    this.engine.runRenderLoop(() => {
      if (this.disposed) return;
      if (document.hidden) return;
      // Smart FPS Thermal Cap: prevents 120Hz/144Hz screens from overheating phones & laptops!
      // Mobile: ~36 FPS in combat / ~30 FPS in prep & lobby; Desktop: 60 FPS cap.
      const nowPerf = performance.now();
      const targetFrameMs = this.isMobileDevice
        ? this.phase === 'combat'
          ? 26
          : 32
        : 15.5;
      const elapsedSinceLast = nowPerf - this.lastRenderPerfMs;
      if (this.lastRenderPerfMs > 0 && elapsedSinceLast < targetFrameMs) {
        return;
      }
      this.lastRenderPerfMs = nowPerf;

      if (this.tabHiddenSkipNextFrame) {
        this.tabHiddenSkipNextFrame = false;
        this.scene.render();
        return;
      }
      const rawDt = Math.min(Math.max(0.008, elapsedSinceLast > 0 ? elapsedSinceLast / 1000 : this.engine.getDeltaTime() / 1000), 0.05);
      const t0 = performance.now();
      this.tick(rawDt);
      this.enforceLockedCameraFrame();
      this.scene.render();
      // GPU-composited DOM sync for HP bars (runs at our capped render rate, zero wasted 120Hz reflows!)
      this.syncOverlayDomPositions();
      const frameCostMs = performance.now() - t0;
      this.emaRenderMs = this.emaRenderMs * 0.92 + frameCostMs * 0.08;
      // Automatic Late-Game Thermal Governor: if heavy late-game teamfights exceed 22ms/frame, drop heavy passes!
      if (!this.thermalDowngraded && this.emaRenderMs > 22) {
        this.thermalDowngraded = true;
        this.arena.setGlowEnabled(false);
        this.pipeline.sharpenEnabled = false;
        const sm = this.arena.shadowGenerator.getShadowMap();
        if (sm) sm.refreshRate = this.isMobileDevice ? 4 : 3;
      }
    });
  }

  public registerUnitBarElement(uid: string, el: HTMLDivElement | null): void {
    if (el) {
      this.unitBarElements.set(uid, el);
    } else {
      this.unitBarElements.delete(uid);
    }
  }

  public registerCarouselTagElement(slotIndex: number, el: HTMLDivElement | null): void {
    if (el) {
      this.carouselTagElements.set(slotIndex, el);
    } else {
      this.carouselTagElements.delete(slotIndex);
    }
  }

  public registerOpponentLegendTagElement(el: HTMLDivElement | null): void {
    this.opponentLegendTagEl = el;
  }

  public registerDevTelemetryElement(el: HTMLDivElement | null): void {
    this.devTelemetryEl = el;
  }

  private equippedSkins: Record<string, string> = {};

  public setEquippedSkins(skins: Record<string, string> | undefined): void {
    this.equippedSkins = skins ? { ...skins } : {};
  }

  public setLittleLegendSpecies(speciesId: LittleLegendSpeciesId, silent = false, starLevel?: 1 | 2 | 3): void {
    if (!LITTLE_LEGEND_MAP[speciesId]) return;
    this.littleLegendSpeciesId = speciesId;
    saveLittleLegendId(speciesId);
    this.littleLegend.setSpecies(speciesId, !silent, starLevel);
    if (!silent) {
      this.vfx.spawnCastBurst(this.littleLegend.getPosition(), 'gold');
      this.sound.playCoinClink(3);
    }
    this.emitHudSnapshot();
  }

  private computeCameraTelemetry(): { radius: number; fovDeg: number; spanWidth: number } {
    const radius = Number(this.camera.radius.toFixed(1));
    const fovRad = this.camera.fov;
    const fovDeg = Number(((fovRad * 180) / Math.PI).toFixed(1));
    const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight());
    const spanWidth = Number((2 * this.camera.radius * Math.tan(fovRad * 0.5) * aspect).toFixed(1));
    return { radius, fovDeg, spanWidth };
  }

  private syncOverlayDomPositions(): void {
    if (this.devTelemetryEl) {
      const fps = Math.round(this.engine.getFps());
      const cam = this.computeCameraTelemetry();
      this.devTelemetryEl.textContent = `FPS ${fps}  |  视距 ${cam.radius.toFixed(1)}  |  视野广度 ${cam.spanWidth.toFixed(1)}m (FOV ${cam.fovDeg.toFixed(0)}°)`;
    }
    if (this.unitBarElements.size > 0) {
      const hideAllUnits = this.carousel.isActive() || this.lobbyShowcaseActive;
      const activeList = this.getActiveDisplayUnits();
      this.activeOverlayUidSet.clear();
      for (let i = 0; i < activeList.length; i++) {
        this.activeOverlayUidSet.add(activeList[i].state.uid);
      }
      for (const [uid, el] of this.unitBarElements.entries()) {
        if (!this.activeOverlayUidSet.has(uid) && el.style.opacity !== '0') {
          el.style.opacity = '0';
        }
      }
      for (let i = 0; i < activeList.length; i++) {
        const u = activeList[i];
        const el = this.unitBarElements.get(u.state.uid);
        if (!el) continue;
        const hiddenEnemyInPrep =
          !this.scoutTargetId && this.battleMode === 'tftMatch' && this.phase === 'prep' && u.state.team === 'enemy';
        // Strict TFT rule: bench units NEVER show combat HP/Mana bars, and disposed views NEVER show ghost bars!
        if (
          hideAllUnits ||
          u.state.benchSlot !== null ||
          !u.state.alive ||
          u.state.hp <= 0 ||
          hiddenEnemyInPrep ||
          !u.view.root.isEnabled() ||
          u.view.root.isDisposed()
        ) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }
        const proj = this.projectToScreen(u.view.getHeadWorldPosition());
        if (!proj.visible) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
        } else {
          if (el.style.opacity !== '1') el.style.opacity = '1';
          const rx = Math.round(proj.x * 2) * 0.5;
          const ry = Math.round(proj.y * 2) * 0.5;
          const nextTf = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -100%)`;
          if (el.dataset.lastTf !== nextTf) {
            el.dataset.lastTf = nextTf;
            el.style.transform = nextTf;
          }
        }
      }
    }

    if (this.carousel.isActive() && this.carouselTagElements.size > 0) {
      for (const s of this.carousel.getSlotsForProjection()) {
        const el = this.carouselTagElements.get(s.slotIndex);
        if (!el) continue;
        const wp = s.pedestal.getAbsolutePosition().add(new Vector3(0, 2.3, 0));
        const proj = this.projectToScreen(wp);
        if (!proj.visible) {
          el.style.opacity = '0';
        } else {
          el.style.opacity = '1';
          el.style.transform = `translate3d(${proj.x.toFixed(1)}px, ${proj.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    }

    if (this.opponentLegendTagEl) {
      if (this.opponentLittleLegend.isVisible() && !this.lobbyShowcaseActive && !this.carousel.isActive()) {
        const wp = this.opponentLittleLegend.getPosition().add(new Vector3(0, 2.35, 0));
        const proj = this.projectToScreen(wp);
        if (proj.visible) {
          this.opponentLegendTagEl.style.opacity = '1';
          this.opponentLegendTagEl.style.transform = `translate3d(${proj.x.toFixed(1)}px, ${proj.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        } else {
          this.opponentLegendTagEl.style.opacity = '0';
        }
      } else {
        this.opponentLegendTagEl.style.opacity = '0';
      }
    }

    // 3D Overhead Speech Bubbles above Little Legends in the Gathering Room (60 FPS smooth tracking!)
    if (this.roomSpeechBubbles.size > 0) {
      const nowMs = performance.now();
      for (const [key, b] of this.roomSpeechBubbles.entries()) {
        const remaining = b.expiresAt - nowMs;
        if (!this.lobbyShowcaseActive || !this.roomModeActive || remaining <= 0) {
          b.el.remove();
          this.roomSpeechBubbles.delete(key);
          continue;
        }
        const legend = b.isSelf ? this.littleLegend : this.roomCompanionLegends.get(b.accountId)?.view;
        if (!legend) {
          b.el.style.opacity = '0';
          continue;
        }
        const wp = legend.getPosition().add(new Vector3(0, 2.45, 0));
        const proj = this.projectToScreen(wp);
        if (!proj.visible) {
          b.el.style.opacity = '0';
        } else {
          const fade = remaining < 650 ? Math.max(0, remaining / 650) : 1;
          b.el.style.opacity = fade.toFixed(2);
          b.el.style.transform = `translate3d(${proj.x.toFixed(1)}px, ${proj.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    }
  }

  public async initUnits(): Promise<void> {
    // Default landing experience: 3D Little Legend standing in the Lobby Island!
    this.enterLobbyShowcase();
  }

  /**
   * Lobby Showcase Mode: hides the combat chessboard completely and places the 3D Little Legend
   * on the dedicated floating Fantasy Starlight Sanctuary Pedestal in front of the Hextech Citadel!
   */
  public clearRoomLegends(): void {
    for (const comp of this.roomCompanionLegends.values()) {
      comp.view.dispose();
    }
    this.roomCompanionLegends.clear();
    for (const b of this.roomSpeechBubbles.values()) {
      b.el.remove();
    }
    this.roomSpeechBubbles.clear();
  }

  public showRoomSpeechBubble(accountId: string, isSelf: boolean, rawText: string): void {
    if (!this.lobbyShowcaseActive || !this.roomModeActive) return;
    const host = this.canvas.parentElement;
    if (!host) return;
    // Map animated sticker tokens cleanly to readable Chinese text
    const stickerMap: Record<string, string> = {
      '[stk:fire]': '冲分吃鸡！',
      '[stk:star]': '三星五费！',
      '[stk:crown]': '房主快开！',
      '[stk:luck]': '欧皇附体！',
      '[stk:laugh]': '哈哈笑死！',
      '[stk:gg]': '精彩对决！',
      '[stk:bolt]': '准备好了！',
      '[stk:boom]': '必吃鸡！',
    };
    const cleaned = (stickerMap[rawText.trim()] ?? rawText.trim()).slice(0, 32);
    if (!cleaned) return;
    const key = isSelf ? '__self__' : accountId;
    const existing = this.roomSpeechBubbles.get(key);
    if (existing) {
      existing.el.textContent = cleaned;
      existing.expiresAt = performance.now() + 4500;
      existing.el.classList.remove('is-pop');
      void existing.el.offsetWidth;
      existing.el.classList.add('is-pop');
      return;
    }
    const el = document.createElement('div');
    el.className = `room-ll-speech-bubble is-pop ${isSelf ? 'is-self' : ''}`;
    el.textContent = cleaned;
    host.appendChild(el);
    this.roomSpeechBubbles.set(key, {
      el,
      isSelf,
      accountId,
      expiresAt: performance.now() + 4500,
    });
  }

  /**
   * Strictly clamps any 3D position (x, z) inside the marble floor area of room_gathering_hall.jpg
   * BELOW the wall/stairs baseboard line and strictly LEFT of the right chat overlay.
   * Prevents Little Legends from ever stepping onto the stairs/walls or floating in mid-air!
   */
  private clampRoomFloorPoint(rawX: number, rawZ: number): [number, number] {
    // Near foreground floor edge (bottom of screen)
    const minZ = -4.2;
    // Initial X clamp to keep within left column & strictly left of the right chat panel
    const approxZ = Math.max(minZ, Math.min(3.4, rawZ));
    const approxDepth = approxZ + 18.5;
    const x = Math.max(-0.43 * approxDepth, Math.min(0.19 * approxDepth, rawX));

    // Exact perspective baseboard horizon (wall-meets-floor line):
    // - Center/left (x in [-5.5, -0.8]): stops right at the bottom of the marble steps (z <= +3.2)
    // - Right wing (x > -0.8): right wooden wall angles closer toward camera, sloping zMax down to +0.15
    // - Far-left pillar (x < -5.5): left column plinth nudges zMax down smoothly to +1.9
    let maxZ = 3.2;
    if (x > -0.8) {
      maxZ = Math.max(-0.2, 3.2 - (x + 0.8) * 0.62);
    } else if (x < -5.5) {
      maxZ = Math.max(1.6, 3.2 - (-5.5 - x) * 0.34);
    }
    const z = Math.max(minZ, Math.min(maxZ, rawZ));
    // Re-clamp X cleanly at the final clamped Z so corners never drift behind chat or off-screen
    const finalDepth = z + 18.5;
    const clampedX = Math.max(-0.43 * finalDepth, Math.min(0.19 * finalDepth, x));
    return [clampedX, z];
  }

  public syncRoomLegends(
    members: Array<{ id: string; species: LittleLegendSpeciesId; isSelf: boolean }>,
    inRoom = false,
  ): void {
    const enteringRoom = inRoom && !this.roomModeActive;
    const leavingRoom = !inRoom && this.roomModeActive;
    this.roomModeActive = inRoom;
    this.lobbySanctuary.setRoomMode(inRoom);
    if (enteringRoom && this.lobbyShowcaseActive) {
      // Align 3D camera to room_gathering_hall.jpg marble floor horizon (lower 38% of screen, true 3D depth!)
      this.camera.radius = 18.0;
      this.camera.target.set(0, 2.75, 0);
      this.applyCameraOrbitConstraint();
      // Place player's Little Legend on the foreground-left golden compass ring
      this.littleLegend.teleportTo(-1.8, -0.6, Math.PI * 0.9);
      this.roomSelfNextRoamAt = performance.now() + 2600 + Math.random() * 2400;
    } else if (leavingRoom && this.lobbyShowcaseActive) {
      // Restore exact Lobby Sanctuary pedestal camera & position
      this.camera.radius = 20.4;
      this.camera.target.set(0, 0.55, -1.6);
      this.applyCameraOrbitConstraint();
      this.littleLegend.teleportTo(0, -1.6, Math.PI);
    }
    const others = members.filter((m) => !m.isSelf);
    const keepIds = new Set(others.map((m) => m.id));
    for (const [id, comp] of this.roomCompanionLegends.entries()) {
      if (!keepIds.has(id)) {
        comp.view.dispose();
        this.roomCompanionLegends.delete(id);
      }
    }
    if (!this.lobbyShowcaseActive || others.length === 0) return;

    // Perspective-aligned 3D marble floor gathering spots strictly inside baseboard & left of chat
    const roomSpots: Array<[number, number]> = [
      [-4.6, -1.8],
      [1.0, -2.0],
      [-6.2, 0.8],
      [1.6, -0.2],
      [-4.8, 2.5],
      [-1.4, 2.7],
      [-2.8, 1.0],
    ];
    const nowMs = performance.now();
    others.forEach((m, idx) => {
      const existing = this.roomCompanionLegends.get(m.id);
      if (existing) {
        if (existing.species !== m.species) {
          existing.view.setSpecies(m.species);
          existing.species = m.species;
        }
        return;
      }
      const [rawAx, rawAz] = roomSpots[idx % roomSpots.length];
      const [ax, az] = this.clampRoomFloorPoint(rawAx, rawAz);
      const view = new LittleLegendView(
        this.scene,
        this.arena.shadowGenerator,
        `roomll_${m.id}_${idx}`,
        m.species,
        new Vector3(ax, 0.04, az),
      );
      view.root.scaling.setAll(0.95);
      view.teleportTo(ax, az, Math.atan2(-1.8 - ax, -0.6 - az));
      this.roomCompanionLegends.set(m.id, {
        view,
        species: m.species,
        nextRoamAt: nowMs + 2400 + idx * 950 + Math.random() * 2800,
        anchorX: ax,
        anchorZ: az,
      });
    });
  }

  public enterLobbyShowcase(): void {
    this.clearRoomLegends();
    this.roomModeActive = false;
    this.lobbySanctuary.setRoomMode(false);
    this.sound.setBgmScene('lobby');
    this.loadGeneration++;
    this.lobbyShowcaseActive = true;
    this.carouselAutoAdvance = false;
    this.carouselCameraAlpha = -Math.PI / 2;
    this.carousel.stopAndCleanup();
    this.cleanupCanonicalRedPvp();
    this.arena.setArenaVisible(false);
    this.arena.setSkyVisible(false);
    this.lobbySanctuary.setVisible(true);
    this.lootOrbs.clearAll();
    // Automatically fly any remaining uncollected ground gold coins into the Little Legend on entering Prep (orbs remain!)
    this.lootOrbs.magnetizeAllGroundCoins();
    this.vfx.clearAll();
    this.draggingUnit = null;
    for (const u of this.units) {
      u.view.dispose();
    }
    this.units = [];
    this.littleLegend.setVisible(true);
    this.littleLegend.clearKnockout();
    this.littleLegend.setStreakLevel(0);
    this.littleLegend.root.scaling.setAll(1.0);
    this.littleLegend.teleportTo(0, -1.6, Math.PI);
    this.littleLegend.triggerEmote();

    // Harmonious Lobby Sanctuary framing matching user's exact target (radius 20.4, span ~21.8m, FOV 32°)!
    this.camera.alpha = -Math.PI / 2;
    this.camera.beta = 1.14;
    this.stopOnlineMatchSync();
    this.stopSpectateLoop(false);
    this.cleanupCanonicalRedPvp();
    this.clearEnemyBenchUnits();
    this.clearScoutUnits();
    this.scoutTargetId = null;
    this.spectatorMode = false;
    this.doubleJoyMode = false;
    this.scoutLegend.setVisible(false);
    this.opponentLittleLegend.setVisible(false);
    this.updateVisitorLittleLegends();
    this.lastShownOpponentLegendId = null;
    this.camera.fov = 0.56;
    this.camera.radius = 20.4;
    this.camera.target.set(0, 0.55, -1.6);
    this.applyCameraOrbitConstraint();
    this.emitHudSnapshot();
  }

  private stopOnlineMatchSync(): void {
    onlineClient.unsubscribeMatchPush();
    if (this.onlineSyncTimer) {
      window.clearInterval(this.onlineSyncTimer);
      this.onlineSyncTimer = null;
    }
    if (this.realtimeSyncDebounceTimer) {
      window.clearTimeout(this.realtimeSyncDebounceTimer);
      this.realtimeSyncDebounceTimer = null;
    }
    this.onlineSyncBusy = false;
  }

  public scheduleRealtimeSync(): void {
    if (!this.onlineMatchId || !this.serverAuthoritativeClock || this.disposed) return;
    if (this.realtimeSyncDebounceTimer) return;
    this.realtimeSyncDebounceTimer = window.setTimeout(() => {
      this.realtimeSyncDebounceTimer = null;
      void this.syncOnlineMatchState();
    }, 150);
  }

  // === LIVE 3D ARENA SCOUTING, FULL FRIEND SPECTATE & SINGLE-SIMULATION PVP MIRROR ===

  private isCurrentRoundPve(): boolean {
    return this.battleMode === 'tftMatch' && getStageRoundDef(this.roundIndex).kind === 'pve';
  }

  private getDisplayTeam(simTeam: 'player' | 'enemy'): 'player' | 'enemy' {
    if (!this.pvpCanonicalFlip) return simTeam;
    return simTeam === 'player' ? 'enemy' : 'player';
  }

  private clearScoutUnits(): void {
    this.scoutSimActive = false;
    this.scoutSimRound = -1;
    this.scoutSimTargetId = null;
    this.scoutSimAccum = 0;
    for (const u of this.scoutUnits) {
      this.unitBarElements.delete(u.state.uid);
      u.view.dispose();
    }
    this.scoutUnits = [];
    this.scoutCombatMap.clear();
    this.scoutBenchMap.clear();
    this.lastScoutBoardSig = '';
    this.scoutVfx.clearAll();
    this.scoutLootOrbs.clearAll();
    this.scoutLootOrbs.setVisible(false);
  }

  private clearPvpMirrorUnits(): void {
    for (const slot of this.pvpMirrorMap.values()) {
      this.unitBarElements.delete(slot.entity.state.uid);
      slot.entity.view.dispose();
    }
    this.pvpMirrorMap.clear();
    this.pvpMirrorHostId = null;
    this.pvpMirrorReceivedFrame = false;
  }

  private rebuildScoutUnitsArray(): void {
    const list: UnitEntity[] = [];
    for (const b of this.scoutBenchMap.values()) list.push(b);
    for (const c of this.scoutCombatMap.values()) list.push(c.entity);
    this.scoutUnits = list;
  }

  private getActiveDisplayUnits(): UnitEntity[] {
    if (this.scoutTargetId) return this.scoutUnits;
    if (this.pvpMirrorHostId && this.pvpMirrorMap.size > 0) {
      const benchOnly = this.units.filter((u) => u.state.team === 'player' && u.state.benchSlot !== null);
      const mirrored: UnitEntity[] = [...benchOnly];
      for (const s of this.pvpMirrorMap.values()) mirrored.push(s.entity);
      return mirrored;
    }
    return this.units;
  }

  private setOwnArenaVisibility(visible: boolean): void {
    const mirrorActive = Boolean(this.pvpMirrorHostId && this.pvpMirrorMap.size > 0);
    for (const u of this.units) {
      if (!visible) {
        u.view.root.setEnabled(false);
      } else if (mirrorActive && u.state.benchSlot === null) {
        // When PvP Mirror is active, local on-board units stay hidden while mirrored canonical units render!
        u.view.root.setEnabled(false);
      } else {
        const hideEnemy = this.battleMode === 'tftMatch' && this.phase === 'prep' && u.state.team === 'enemy';
        u.view.root.setEnabled(!hideEnemy && u.state.alive);
      }
    }
    for (const slot of this.pvpMirrorMap.values()) {
      slot.entity.view.root.setEnabled(visible && slot.entity.state.alive);
    }
    for (const eb of this.enemyBenchUnits) {
      eb.view.root.setEnabled(visible && !this.spectatorMode);
    }
    const showOwnEnemyBench =
      visible &&
      !this.spectatorMode &&
      this.battleMode === 'tftMatch' &&
      this.phase !== 'prep' &&
      Boolean(this.currentOpponentBotId);
    this.arena.setEnemyBenchVisible(showOwnEnemyBench);
    // Authentic TFT / 星穹铸铲 rule: YOUR Little Legend follows you onto whichever board you are viewing!
    // Never hidden when scouting — it physically travels into the scouted board (and vanishes from your home board for others)!
    this.littleLegend.setVisible(!this.spectatorMode);
    // Strict 3D board isolation: hide own-board VFX & ground Loot Orbs while scouting another player's board!
    this.vfx.setVisible(visible && !this.spectatorMode);
    this.lootOrbs.setVisible(visible && !this.spectatorMode);
    if (visible && !this.spectatorMode) {
      this.scoutVfx.clearAll();
      this.updateOpponentLittleLegendForCurrentRound();
    }
    this.updateVisitorLittleLegends();
  }

  /**
   * Renders other real players' Little Legends who are currently visiting the board we are looking at,
   * strictly enforcing 1 unique Little Legend per player across the entire 8-player match (ZERO cloning!).
   */
  private updateVisitorLittleLegends(): void {
    const activeBoardId = this.scoutTargetId ?? this.localAccountId;
    const hideAll = this.lobbyShowcaseActive || this.carousel.isActive();
    const wantedIds = new Set<string>();

    if (!hideAll && this.battleMode === 'tftMatch') {
      const curRound = getStageRoundDef(this.roundIndex);
      const boardOppId =
        curRound.kind === 'pvp'
          ? this.scoutTargetId
            ? this.remoteHumanPairings[this.scoutTargetId]
            : this.currentOpponentBotId
          : null;

      for (const bot of this.bots) {
        if (!bot.isRemoteHuman || !bot.alive) continue;
        // Skip the board owner (rendered by scoutLegend / littleLegend) and the active PvP opponent (rendered by opponentLittleLegend)
        if (bot.id === activeBoardId || bot.id === boardOppId) continue;
        const theirView = this.remoteViewingBoard.get(bot.id);
        if (theirView !== activeBoardId) continue;
        wantedIds.add(bot.id);

        let view = this.visitorLegends.get(bot.id);
        const species = this.resolveOpponentSpeciesId(bot.id);
        if (!view) {
          view = new LittleLegendView(
            this.scene,
            this.arena.shadowGenerator,
            `visitor_${bot.id}`,
            species,
            new Vector3(-7.0, 0.08, -5.6),
          );
          view.root.scaling.setAll(0.76);
          this.visitorLegends.set(bot.id, view);
        } else {
          view.setSpecies(species, false);
        }
        view.setStreakLevel(bot.economy.streak);
        const pos = this.remoteLittleLegendPos.get(bot.id);
        if (pos) {
          const cur = view.getPosition();
          if (Math.hypot(cur.x - pos.x, cur.z - pos.z) > 0.35) {
            view.moveTo(pos.x, pos.z);
          }
        }
        view.setVisible(true);
      }
    }

    for (const [id, view] of [...this.visitorLegends.entries()]) {
      if (!wantedIds.has(id)) {
        view.setVisible(false);
        view.dispose();
        this.visitorLegends.delete(id);
      }
    }
  }

  /**
   * Enter ANY other player's live 3D battlefield (or pass null / own id to snap right back to your own board!).
   * Your Little Legend travels WITH you into the scouted arena (and leaves your home board for other viewers!).
   */
  public async setScoutTarget(targetId: string | null): Promise<void> {
    if (this.disposed || this.lobbyShowcaseActive || this.carousel.isActive()) return;
    const isSelf = !targetId || targetId === 'human' || targetId === this.localAccountId;
    if (isSelf && !this.spectatorMode) {
      const wasAway = this.scoutTargetId !== null;
      this.scoutGeneration++;
      this.scoutTargetId = null;
      this.clearScoutUnits();
      this.scoutLegend.setVisible(false);
      this.setOwnArenaVisibility(true);
      this.arena.applyArenaTheme(this.playerArenaTheme);
      this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
      if (wasAway) {
        // Only warp Little Legend back home if we were actually away on another board!
        this.littleLegend.teleportTo(-8.55, -7.15, Math.PI * 0.25);
        this.vfx.spawnCastBurst(this.littleLegend.getPosition(), 'frost');
        this.scheduleRealtimeSync();
      }
      this.emitHudSnapshot();
      return;
    }

    const resolvedId = targetId && this.bots.some((b) => b.id === targetId) ? targetId : this.bots[0]?.id ?? null;
    if (!resolvedId) return;

    const changedTarget = this.scoutTargetId !== resolvedId;
    if (changedTarget) {
      this.scoutGeneration++;
      this.clearScoutUnits();
      if (!this.spectatorMode) {
        // Your Little Legend visibly portals into the scouted board (to the left of bench, never overlapping units)!
        this.littleLegend.teleportTo(-9.35, -5.6, Math.PI * 0.25);
        this.scoutVfx.spawnCastBurst(this.littleLegend.getPosition(), 'gold');
      }
    }
    this.scoutTargetId = resolvedId;
    this.setOwnArenaVisibility(false);
    this.arena.applyArenaTheme(this.resolveArenaThemeForPlayer(resolvedId));
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    await this.refreshScouted3DArena(changedTarget);
    if (changedTarget && !this.spectatorMode) {
      this.scheduleRealtimeSync();
    }
    this.emitHudSnapshot();
  }

  public cycleScoutTarget(dir: 1 | -1 = 1): void {
    const order = this.spectatorMode
      ? this.bots.map((b) => b.id)
      : ['human', ...this.bots.map((b) => b.id)];
    if (order.length <= 1) return;
    const cur = this.scoutTargetId ?? 'human';
    const idx = Math.max(0, order.indexOf(cur));
    const next = order[(idx + dir + order.length) % order.length];
    void this.setScoutTarget(next === 'human' ? null : next);
  }

  private resolveCanonicalCombatStreamFor(
    targetId: string,
  ): { units: LiveMatchCombatUnitDto[]; flip: boolean } | null {
    // 1. If target is paired against ANOTHER human (or us!) in a PvP round, check canonical bluePlayer host!
    const curRound = getStageRoundDef(this.roundIndex);
    if (curRound.kind === 'pvp') {
      const oppId = this.remoteHumanPairings[targetId];
      if (oppId) {
        const oppIsSelf = oppId === this.localAccountId;
        const oppIsRemoteHuman = Boolean(this.bots.find((b) => b.id === oppId)?.isRemoteHuman);
        if (oppIsSelf || oppIsRemoteHuman) {
          const blueHost = [targetId, oppId].sort()[0];
          if (blueHost === this.localAccountId && (this.phase === 'combat' || this.phase === 'victory' || this.phase === 'defeat')) {
            return { units: this.serializeLocalLiveCombatUnitsForSync(), flip: true };
          }
          if (blueHost !== targetId) {
            const hostStream = this.remoteLiveCombat.get(blueHost);
            if (hostStream && hostStream.roundIndex === this.roundIndex && hostStream.units.length > 0) {
              return { units: hostStream.units, flip: true };
            }
          }
        }
      }
    }
    const ownStream = this.remoteLiveCombat.get(targetId);
    if (ownStream && ownStream.roundIndex === this.roundIndex && ownStream.units.length > 0) {
      return { units: ownStream.units, flip: false };
    }
    return null;
  }

  private async refreshScouted3DArena(force = false): Promise<void> {
    if (!this.scoutTargetId || this.disposed || this.scoutRefreshBusy) return;
    const target = this.bots.find((b) => b.id === this.scoutTargetId);
    if (!target) return;

    // 1. Position the scouted player's REAL 3D Little Legend on the TOP half (enemy side, +Z)!
    const targetView = this.remoteViewingBoard.get(target.id);
    const targetIsHome = !target.isRemoteHuman || !targetView || targetView === target.id;
    const targetSpecies = this.resolveOpponentSpeciesId(target.id);
    this.scoutLegend.setSpecies(targetSpecies, false);
    this.scoutLegend.setStreakLevel(target.economy.streak);
    const livePos = this.remoteLittleLegendPos.get(target.id);
    if (livePos) {
      const mx = Math.max(-10, Math.min(10, -livePos.x));
      const mz = Math.max(2.5, Math.min(10.5, -livePos.z));
      const cur = this.scoutLegend.getPosition();
      if (force) {
        this.scoutLegend.teleportTo(mx, mz, Math.PI);
      } else if (Math.hypot(cur.x - mx, cur.z - mz) > 0.3) {
        this.scoutLegend.moveTo(mx, mz);
      }
    } else if (force) {
      this.scoutLegend.teleportTo(8.55, 7.15, Math.PI);
    }
    this.scoutLegend.setVisible(targetIsHome);
    // Sync & display the scouted player's REAL ground 3D Loot Orbs mirrored onto their TOP half!
    const targetOrbs = (this.remoteGroundOrbs.get(target.id) ?? []).map((o) => ({
      ...o,
      x: -o.x,
      z: -o.z,
    }));
    this.scoutLootOrbs.syncMirroredOrbs(targetOrbs);

    // 2. If scouted player has a PvP opponent this round (Combat), show THEIR opponent on the BOTTOM half (-Z)!
    const curRound = getStageRoundDef(this.roundIndex);
    const isScoutCombatPhase =
      this.phase === 'combat' ||
      (this.serverAuthoritativeClock && this.serverClockPhase === 'combat') ||
      (this.spectatorMode && this.phase !== 'prep');
    const targetOppId = curRound.kind === 'pvp' ? this.remoteHumanPairings[target.id] : undefined;
    let resolvedOppBot =
      targetOppId && targetOppId !== this.localAccountId
        ? this.bots.find((b) => b.id === targetOppId)
        : undefined;
    let resolvedOppIsHuman = targetOppId === this.localAccountId;
    if (!resolvedOppBot && !resolvedOppIsHuman && curRound.kind === 'pvp') {
      const localPair = this.currentPairings.find((p) => p.playerA === target.id || p.playerB === target.id);
      const oppIdLocal = localPair
        ? localPair.playerA === target.id
          ? localPair.playerB
          : localPair.playerA
        : null;
      if (oppIdLocal === 'human') resolvedOppIsHuman = true;
      else if (oppIdLocal) resolvedOppBot = this.bots.find((b) => b.id === oppIdLocal);
    }
    if (isScoutCombatPhase && resolvedOppIsHuman && !this.spectatorMode) {
      // WE are the opponent on the bottom half — our own Little Legend is already on the bottom half!
      this.opponentLittleLegend.setVisible(false);
    } else if (isScoutCombatPhase && resolvedOppBot) {
      const oppView = this.remoteViewingBoard.get(resolvedOppBot.id);
      const oppAway =
        resolvedOppBot.isRemoteHuman && oppView && oppView !== resolvedOppBot.id && oppView !== target.id;
      if (oppAway) {
        this.opponentLittleLegend.setVisible(false);
      } else {
        this.opponentLittleLegend.setSpecies(this.resolveOpponentSpeciesId(resolvedOppBot.id), false);
        const oppLivePos = this.remoteLittleLegendPos.get(resolvedOppBot.id);
        if (oppLivePos) {
          const ox = Math.max(-10, Math.min(10, oppLivePos.x));
          const oz = Math.max(-10.5, Math.min(-2.5, oppLivePos.z));
          if (force) this.opponentLittleLegend.teleportTo(ox, oz, 0);
          else this.opponentLittleLegend.moveTo(ox, oz);
        } else if (force) {
          this.opponentLittleLegend.teleportTo(-8.55, -7.15, 0);
        }
        this.opponentLittleLegend.setVisible(true);
      }
    } else {
      this.opponentLittleLegend.setVisible(false);
    }
    const targetOpp = resolvedOppBot;
    this.updateVisitorLittleLegends();

    this.scoutRefreshBusy = true;
    const gen = this.scoutGeneration;
    try {
      // Enforce strict own-board isolation (matching pokemonAutoChess playerIdSpectated gate)
      this.setOwnArenaVisibility(false);
      // 3. Diff-sync scouted player's REAL Bench Heroes onto TOP BENCH (getEnemyBenchSlotWorld)
      //    AND during combat, sync their current opponent's Bench Heroes onto BOTTOM BENCH (getBenchSlotWorld)!
      const remoteBench = this.remoteBenchUnits.get(target.id) ?? [];
      const wantedBenchKeys = new Set<string>();
      const benchSpawnPromises: Array<Promise<{ key: string; ent: UnitEntity | null; side: 'top' | 'bottom'; benchSlot: number }>> = [];
      for (const bu of remoteBench) {
        const key = `sb_top_${target.id}_${bu.benchSlot}_${bu.configId}_${bu.star}`;
        wantedBenchKeys.add(key);
        if (!this.scoutBenchMap.has(key)) {
          const cfg = UNIT_CONFIG_MAP[bu.configId];
          if (cfg) {
            benchSpawnPromises.push(
              this.spawnUnit(key, cfg, { col: 0, row: 0 }, {
                team: 'enemy',
                star: bu.star,
                items: (bu.items as ItemId[]) ?? [],
                benchSlot: bu.benchSlot,
              }).then((ent) => ({ key, ent, side: 'top' as const, benchSlot: bu.benchSlot })),
            );
          }
        } else {
          const existing = this.scoutBenchMap.get(key)!;
          existing.state.items = (bu.items as ItemId[]) ?? [];
        }
      }
      // During combat scouting, show the bottom-half opponent's bench on the bottom bench too!
      if (isScoutCombatPhase && curRound.kind === 'pvp') {
        const bottomBench = resolvedOppIsHuman
          ? this.units
              .filter((u) => u.state.team === 'player' && u.state.benchSlot !== undefined)
              .map((u) => ({
                benchSlot: u.state.benchSlot ?? 0,
                configId: u.state.config.id,
                star: u.state.star,
                items: [...u.state.items],
              }))
          : resolvedOppBot
            ? (this.remoteBenchUnits.get(resolvedOppBot.id) ?? [])
            : [];
        const bottomOwnerId = resolvedOppIsHuman ? 'human' : resolvedOppBot?.id ?? 'opp';
        for (const bu of bottomBench) {
          const key = `sb_bot_${bottomOwnerId}_${bu.benchSlot}_${bu.configId}_${bu.star}`;
          wantedBenchKeys.add(key);
          if (!this.scoutBenchMap.has(key)) {
            const cfg = UNIT_CONFIG_MAP[bu.configId];
            if (cfg) {
              benchSpawnPromises.push(
                this.spawnUnit(key, cfg, { col: 0, row: 7 }, {
                  team: 'player',
                  star: bu.star,
                  items: (bu.items as ItemId[]) ?? [],
                  benchSlot: bu.benchSlot,
                }).then((ent) => ({ key, ent, side: 'bottom' as const, benchSlot: bu.benchSlot })),
              );
            }
          } else {
            const existing = this.scoutBenchMap.get(key)!;
            existing.state.items = (bu.items as ItemId[]) ?? [];
          }
        }
      }
      if (benchSpawnPromises.length > 0) {
        const spawnedBench = await Promise.all(benchSpawnPromises);
        for (const { key, ent, side, benchSlot } of spawnedBench) {
          if (ent && !this.disposed && gen === this.scoutGeneration && this.scoutTargetId === target.id) {
            if (side === 'top') {
              const pos = getEnemyBenchSlotWorld(benchSlot);
              ent.state.worldX = pos.x;
              ent.state.worldZ = pos.z;
              ent.state.rotationY = Math.PI;
              ent.view.root.position.set(pos.x, 0.06, pos.z);
              ent.view.root.rotation.y = Math.PI;
            }
            ent.view.root.setEnabled(true);
            this.scoutBenchMap.set(key, ent);
          } else {
            ent?.view.dispose();
          }
        }
        if (this.disposed || gen !== this.scoutGeneration || this.scoutTargetId !== target.id) {
          return;
        }
      }
      for (const [k, ent] of [...this.scoutBenchMap.entries()]) {
        if (!wantedBenchKeys.has(k)) {
          this.unitBarElements.delete(ent.state.uid);
          ent.view.dispose();
          this.scoutBenchMap.delete(k);
        }
      }

      // 4. Live Combat Stream:
      const liveStream = this.resolveCanonicalCombatStreamFor(target.id);
      const useStaticLiveStreamResult = Boolean(
        liveStream && liveStream.units.length > 0 && !isScoutCombatPhase,
      );
      if (useStaticLiveStreamResult && liveStream) {
        if (this.scoutLiveStreamRound !== this.roundIndex || this.scoutLiveStreamTargetId !== target.id) {
          this.scoutLiveDeadUids.clear();
          this.scoutLiveStreamRound = this.roundIndex;
          this.scoutLiveStreamTargetId = target.id;
        }
        this.scoutSimActive = false;
        const seenKeys = new Set<string>();
        // Keep scouted player on TOP half (enemy side) and their opponent on BOTTOM half (player side)
        const effectiveFlip = !liveStream.flip;
        for (const ru of liveStream.units) {
          const key = `sc_${target.id}_${ru.uid}`;
          seenKeys.add(key);
          const x = effectiveFlip ? -ru.x : ru.x;
          const z = effectiveFlip ? -ru.z : ru.z;
          const rotY = effectiveFlip ? ru.rotY + Math.PI : ru.rotY;
          const team: 'player' | 'enemy' = effectiveFlip
            ? ru.team === 'player'
              ? 'enemy'
              : 'player'
            : ru.team;
          if (!ru.alive) {
            this.scoutLiveDeadUids.add(key);
          }
          // Monotonic same-round death lock: NEVER resurrect a dead unit from a stale out-of-order frame!
          const effectiveAlive = ru.alive && !this.scoutLiveDeadUids.has(key);

          let slot = this.scoutCombatMap.get(key);
          if (!slot) {
            const cfg = UNIT_CONFIG_MAP[ru.configId];
            if (!cfg) continue;
            const ent = await this.spawnUnit(key, cfg, { col: 3, row: team === 'player' ? 5 : 2 }, {
              team,
              star: ru.star,
              items: (ru.items as ItemId[]) ?? [],
              isBoss: ru.isBoss,
              bossScale: ru.bossScale,
              bossTitle: ru.bossTitle,
            });
            if (!ent || this.disposed || this.scoutTargetId !== target.id) {
              ent?.view.dispose();
              continue;
            }
            ent.state.worldX = x;
            ent.state.worldZ = z;
            ent.state.rotationY = rotY;
            ent.view.root.position.set(x, 0.06, z);
            ent.view.root.rotation.y = rotY;
            ent.state.hp = effectiveAlive ? ru.hp : 0;
            ent.state.maxHp = ru.maxHp;
            ent.state.shield = effectiveAlive ? ru.shield : 0;
            ent.state.mana = effectiveAlive ? ru.mana : 0;
            ent.state.maxMana = ru.maxMana;
            ent.state.alive = effectiveAlive;
            ent.view.setDeadVisual(!effectiveAlive);
            ent.view.root.setEnabled(effectiveAlive);
            slot = {
              entity: ent,
              targetX: x,
              targetZ: z,
              targetRotY: rotY,
              lastHp: ent.state.hp,
              lastMana: ent.state.mana,
            };
            this.scoutCombatMap.set(key, slot);
          } else {
            const ent = slot.entity;
            const prevHp = slot.lastHp;
            const prevMana = slot.lastMana;
            slot.targetX = x;
            slot.targetZ = z;
            slot.targetRotY = rotY;
            ent.state.hp = effectiveAlive ? ru.hp : 0;
            ent.state.maxHp = ru.maxHp;
            ent.state.shield = effectiveAlive ? ru.shield : 0;
            ent.state.mana = effectiveAlive ? ru.mana : 0;
            ent.state.maxMana = ru.maxMana;
            ent.state.alive = effectiveAlive;
            ent.state.items = (ru.items as ItemId[]) ?? [];
            ent.view.setDeadVisual(!effectiveAlive);
            ent.view.root.setEnabled(effectiveAlive);
            if (effectiveAlive) {
              const nextAnim = (ru.anim as UnitAnimState) || 'idle';
              if (ent.currentAnim !== nextAnim) {
                ent.currentAnim = nextAnim;
                ent.view.playAnim(nextAnim);
              }
            }
            // Visual feedback ONLY on the scouted arena via isolated scoutVfx!
            if (prevHp - ent.state.hp >= 15) {
              ent.hitFlashTimer = 0.14;
              ent.view.setHitFlash(true);
              this.scoutVfx.spawnMeleeHit(new Vector3(ent.state.worldX, 1.1, ent.state.worldZ));
              this.emitScoutFloatingPopup(ent, prevHp - ent.state.hp, 'physical');
            } else if (effectiveAlive && ent.state.hp - prevHp >= 25) {
              this.scoutVfx.spawnHealWave(new Vector3(ent.state.worldX, 0.4, ent.state.worldZ));
              this.emitScoutFloatingPopup(ent, ent.state.hp - prevHp, 'heal');
            }
            if (prevMana >= ru.maxMana * 0.72 && ent.state.mana < prevMana * 0.45 && effectiveAlive) {
              this.scoutVfx.spawnCastBurst(new Vector3(ent.state.worldX, 0.4, ent.state.worldZ), 'arcane');
            }
            slot.lastHp = ent.state.hp;
            slot.lastMana = ent.state.mana;
          }
        }
        for (const [k, slot] of [...this.scoutCombatMap.entries()]) {
          if (!seenKeys.has(k)) {
            this.unitBarElements.delete(slot.entity.state.uid);
            slot.entity.view.dispose();
            this.scoutCombatMap.delete(k);
          }
        }
        this.lastScoutBoardSig = '';
        this.rebuildScoutUnitsArray();
        return;
      }

      // Anti-Rewind Guard: if we were ALREADY watching this target's finished live combat stream for THIS round
      // and the stream momentarily drops during transition, DO NOT reset back to t=0!
      if (
        !force &&
        isScoutCombatPhase &&
        this.scoutLiveStreamRound === this.roundIndex &&
        this.scoutLiveStreamTargetId === target.id &&
        this.scoutCombatMap.size > 0
      ) {
        this.rebuildScoutUnitsArray();
        return;
      }

      // 5. Static Prep Board OR LIVE 60 FPS Bot Combat Simulation (fixes frozen Bot units during Combat!)
      // If a live Bot combat simulation is already running for THIS target & round, DO NOT reset it on sync polls!
      if (
        !force &&
        isScoutCombatPhase &&
        this.scoutSimActive &&
        this.scoutSimTargetId === target.id &&
        this.scoutSimRound === this.roundIndex &&
        this.scoutCombatMap.size > 0
      ) {
        this.rebuildScoutUnitsArray();
        return;
      }

      // Scouted player's board is ALWAYS rendered on the TOP half (enemy side, rows 0..3)!
      const targetUnitsSpec = target.board.map((u) => ({
        configId: u.configId,
        star: u.star,
        hex: {
          col: Math.max(0, Math.min(BOARD_COLS - 1, u.hex.col)),
          row: Math.max(0, Math.min(3, u.hex.row)),
        },
        items: u.items,
      }));
      let oppUnitsSpec: Array<{
        configId: string;
        star: 1 | 2 | 3;
        hex: { col: number; row: number };
        items: ItemId[];
        isBoss?: boolean;
        bossScale?: number;
        bossTitle?: string;
      }> = [];
      // During combat scouting, the scouted player's current opponent is rendered on the BOTTOM half (rows 4..7)!
      if (isScoutCombatPhase) {
        if (curRound.kind === 'pve') {
          oppUnitsSpec = curRound.enemies.map((e) => ({
            configId: e.configId,
            star: e.star,
            hex: {
              col: Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - e.hex.col)),
              row: Math.max(4, Math.min(BOARD_ROWS - 1, BOARD_ROWS - 1 - e.hex.row)),
            },
            items: (e.items as ItemId[]) ?? [],
            isBoss: e.isBoss,
            bossScale: e.bossScale,
            bossTitle: e.bossTitle,
          }));
        } else {
          let pairedOpp = targetOpp;
          if (resolvedOppIsHuman) {
            // Scouted player is fighting US: our units already sit on rows 4..7 (bottom half)!
            oppUnitsSpec = this.getPlayerBoardUnits().map((u) => ({
              configId: u.state.config.id,
              star: u.state.star,
              hex: {
                col: Math.max(0, Math.min(BOARD_COLS - 1, u.state.hex.col)),
                row: Math.max(4, Math.min(BOARD_ROWS - 1, u.state.hex.row)),
              },
              items: [...u.state.items],
            }));
          }
          if (!pairedOpp && oppUnitsSpec.length === 0) {
            pairedOpp = this.bots.find((b) => b.id !== target.id && b.alive && b.board.length > 0);
          }
          if (pairedOpp && oppUnitsSpec.length === 0) {
            oppUnitsSpec = pairedOpp.board.map((u) => ({
              configId: u.configId,
              star: u.star,
              hex: {
                col: Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - u.hex.col)),
                row: Math.max(4, Math.min(BOARD_ROWS - 1, BOARD_ROWS - 1 - u.hex.row)),
              },
              items: u.items,
            }));
          }
        }
      }

      const sig = `${target.id}|${isScoutCombatPhase ? `sim:${this.roundIndex}` : 'prep'}|${targetUnitsSpec
        .map((u) => `${u.configId}:${u.star}:${u.hex.col},${u.hex.row}:${u.items.join('.')}`)
        .sort()
        .join('|')}||${oppUnitsSpec
        .map((u) => `${u.configId}:${u.star}:${u.hex.col},${u.hex.row}:${u.items.join('.')}`)
        .sort()
        .join('|')}`;
      if (!force && sig === this.lastScoutBoardSig) {
        this.rebuildScoutUnitsArray();
        return;
      }

      for (const slot of this.scoutCombatMap.values()) {
        this.unitBarElements.delete(slot.entity.state.uid);
        slot.entity.view.dispose();
      }
      this.scoutCombatMap.clear();
      this.scoutSimActive = false;
      this.lastScoutBoardSig = sig;

      const promises: Array<Promise<{ key: string; ent: UnitEntity | null }>> = [];
      targetUnitsSpec.forEach((bu, idx) => {
        const cfg = UNIT_CONFIG_MAP[bu.configId];
        if (!cfg) return;
        const key = `scout_t_${target.id}_${idx}_${this.nextUidCounter++}`;
        promises.push(
          this.spawnUnit(key, cfg, bu.hex, {
            team: 'enemy',
            star: bu.star,
            items: bu.items,
          }).then((ent) => ({ key, ent })),
        );
      });
      oppUnitsSpec.forEach((bu, idx) => {
        const cfg = UNIT_CONFIG_MAP[bu.configId];
        if (!cfg) return;
        const key = `scout_o_${targetOpp?.id ?? 'opp'}_${idx}_${this.nextUidCounter++}`;
        promises.push(
          this.spawnUnit(key, cfg, bu.hex, {
            team: 'player',
            star: bu.star,
            items: bu.items,
            isBoss: bu.isBoss,
            bossScale: bu.bossScale,
            bossTitle: bu.bossTitle,
          }).then((ent) => ({ key, ent })),
        );
      });
      const spawned = await Promise.all(promises);
      if (this.disposed || this.scoutTargetId !== target.id) {
        for (const s of spawned) s.ent?.view.dispose();
        return;
      }
      for (const s of spawned) {
        if (s.ent) {
          s.ent.view.root.setEnabled(true);
          this.scoutCombatMap.set(s.key, {
            entity: s.ent,
            targetX: s.ent.state.worldX,
            targetZ: s.ent.state.worldZ,
            targetRotY: s.ent.state.rotationY,
            lastHp: s.ent.state.hp,
            lastMana: s.ent.state.mana,
          });
        }
      }
      this.rebuildScoutUnitsArray();

      // Activate live 60 FPS deterministic Bot Combat simulation during combat so Bot arenas NEVER freeze!
      if (isScoutCombatPhase && targetUnitsSpec.length > 0 && oppUnitsSpec.length > 0) {
        this.scoutSimActive = true;
        this.scoutSimRound = this.roundIndex;
        this.scoutSimTargetId = target.id;
        this.scoutSimAccum = 0;
        const simSeed = hashStringToSeed(`${this.matchSeed}:${this.roundIndex}:scout:${target.id}`);
        this.scoutSimRand = createSeededRng(simSeed);
        // Fast-forward silently to current combat elapsed time so scouting mid-fight matches live progress!
        const elapsedSec =
          this.authoritativePhaseStartedAt > 0
            ? Math.max(0, Math.min(18, (onlineClient.getServerNow() - this.authoritativePhaseStartedAt) / 1000))
            : Math.max(0, Math.min(18, this.combatElapsedSeconds));
        const catchupSteps = Math.min(180, Math.floor(elapsedSec / 0.1));
        for (let k = 0; k < catchupSteps; k++) {
          this.stepScoutBotCombat(0.1, true);
        }
      }
    } finally {
      this.scoutRefreshBusy = false;
    }
  }

  /**
   * Lightweight 60 FPS deterministic autonomous combat simulator for scouted AI Bot battlefields.
   * Ensures clicking any Bot's avatar during combat shows real live walking, attacks, projectiles,
   * spell casts, floating damage numbers, and deaths — NEVER frozen statues!
   */
  private stepScoutBotCombat(dt: number, silent = false): void {
    if (!this.scoutSimActive || this.scoutCombatMap.size === 0) return;
    // Strict pokemonAutoChess board isolation invariant: while scouting another board,
    // NEVER allow any newly spawned own unit or combat summon (Tibbers/Sand Soldier/Voidling) to bleed through!
    if (this.scoutTargetId !== null) {
      for (const u of this.units) {
        if (u.view.root.isEnabled()) u.view.root.setEnabled(false);
      }
    }
    const allUnits = [...this.scoutCombatMap.values()].map((s) => s.entity);
    // ALWAYS tick corpse topple & auto-hide on scouted Bot arenas BEFORE combat-end early return!
    for (const slot of this.scoutCombatMap.values()) {
      const ent = slot.entity;
      if (!ent.state.alive && ent.view.root.isEnabled()) {
        if (!silent) ent.view.updateVisualEffects(dt);
        ent.deadTimer = (ent.deadTimer ?? 0) + dt;
        if (!this.keepCombatCorpses) {
          if (ent.deadTimer >= 1.2) {
            ent.view.setCorpseFade?.(0);
            ent.view.root.setEnabled(false);
          } else if (ent.deadTimer >= 0.3) {
            const fadeAlpha = Math.max(0, 0.62 * (1 - (ent.deadTimer - 0.3) / 0.9));
            ent.view.setCorpseFade?.(fadeAlpha);
          }
        }
      }
    }
    const allies = allUnits.filter((u) => u.state.team === 'player' && u.state.alive);
    const enemies = allUnits.filter((u) => u.state.team === 'enemy' && u.state.alive);
    if (allies.length === 0 || enemies.length === 0) {
      // Combat finished on scouted bot board -> surviving winners celebrate!
      const winners = allies.length > 0 ? allies : enemies;
      for (const w of winners) {
        w.view.playAnim('victory', 1.0);
        if (!silent) w.view.updateVisualEffects(dt);
      }
      return;
    }

    for (const unit of allUnits) {
      const s = unit.state;
      if (!s.alive) continue;
      if (unit.hitFlashTimer > 0) {
        unit.hitFlashTimer = Math.max(0, unit.hitFlashTimer - dt);
        if (unit.hitFlashTimer === 0) unit.view.setHitFlash(false);
      }
      const foes = s.team === 'player' ? enemies : allies;
      if (foes.length === 0) continue;

      let target = foes.find((f) => f.state.uid === s.targetUid && f.state.alive) ?? null;
      if (!target) {
        let bestD = Infinity;
        for (const f of foes) {
          const d = Math.hypot(f.state.worldX - s.worldX, f.state.worldZ - s.worldZ);
          if (d < bestD) {
            bestD = d;
            target = f;
          }
        }
        s.targetUid = target?.state.uid ?? null;
      }
      if (!target) continue;

      const dx = target.state.worldX - s.worldX;
      const dz = target.state.worldZ - s.worldZ;
      const dist = Math.hypot(dx, dz);
      const attackDist = Math.max(1.85, s.computedRange * 1.9);

      if (dist > 0.05) {
        s.rotationY = Math.atan2(dx, dz);
        unit.view.root.rotation.y = s.rotationY;
      }

      if (s.attackCooldown > 0) {
        s.attackCooldown = Math.max(0, s.attackCooldown - dt);
      }

      if (dist > attackDist) {
        const moveSpd = 2.65;
        const step = Math.min(dist - attackDist * 0.9, moveSpd * dt);
        s.worldX += (dx / dist) * step;
        s.worldZ += (dz / dist) * step;
        unit.view.root.position.set(s.worldX, 0.06, s.worldZ);
        if (!silent) {
          unit.view.playAnim('move', 1.15);
          unit.view.updateVisualEffects(dt);
        }
      } else {
        if (!silent) {
          unit.view.updateVisualEffects(dt);
        }
        if (s.attackCooldown <= 0) {
          const isSkillCast = s.mana >= s.maxMana;
          s.attackCooldown = Math.max(0.32, 1 / Math.max(0.5, s.computedAs));
          let dmg = isSkillCast
            ? Math.round(s.computedAd * 1.45 + s.computedAp * 1.6 + 65)
            : Math.round(s.computedAd * (this.scoutSimRand() < s.computedCritChance ? s.computedCritMult : 1.0));
          const armor = isSkillCast ? target.state.computedMr : target.state.computedArmor;
          dmg = Math.max(12, Math.round(dmg * (100 / (100 + Math.max(0, armor)))));

          if (isSkillCast) {
            s.mana = 0;
            const casterPos = new Vector3(s.worldX, 0.45, s.worldZ);
            const targetPos = new Vector3(target.state.worldX, 0.55, target.state.worldZ);
            const beh = s.config.skill?.behavior ?? '';
            if (!silent) {
              unit.view.playAnim('cast', 1.15, true);
              this.scoutVfx.spawnCastBurst(casterPos, s.team === 'player' ? 'gold' : 'crimson');
              if (beh.includes('laser') || beh.includes('lux') || beh.includes('beam')) {
                const len = Math.max(0.01, Math.hypot(dx, dz));
                this.scoutVfx.spawnFinalSparkBeam(new Vector3(s.worldX, 1.15, s.worldZ), dx / len, dz / len, () => {});
              } else if (beh.includes('shark') || beh.includes('fizz')) {
                this.scoutVfx.spawnColossalSharkEruption(targetPos, s.star >= 3 ? 3 : 1, () => {});
              } else if (beh.includes('meteor') || beh.includes('veigar') || beh.includes('star')) {
                this.scoutVfx.spawnGiantFallingMeteor(targetPos, s.star >= 3 ? 'gold' : 'void', 0.55, () => {});
                this.scoutVfx.spawnArcaneExplosion(targetPos, true);
              } else if (beh.includes('fire') || beh.includes('annie') || beh.includes('brand') || beh.includes('rocket')) {
                this.scoutVfx.spawnFireExplosion(targetPos, true);
              } else if (beh.includes('ice') || beh.includes('frost') || beh.includes('glacial') || beh.includes('tomb')) {
                this.scoutVfx.spawnFrozenTomb(targetPos);
                this.scoutVfx.spawnFrostImpact(targetPos, true);
              } else if (beh.includes('heal') || beh.includes('soraka') || beh.includes('sona') || beh.includes('lulu')) {
                this.scoutVfx.spawnHealWave(casterPos);
                const healAmt = Math.round(s.maxHp * 0.16);
                s.hp = Math.min(s.maxHp, s.hp + healAmt);
                s.healingDone += healAmt;
              } else if (beh.includes('shadow') || beh.includes('zed') || beh.includes('mark')) {
                this.scoutVfx.spawnDeathMarkCross(targetPos);
                this.scoutVfx.spawnShadowEffect(targetPos, true);
              } else if (beh.includes('slam') || beh.includes('malphite') || beh.includes('earth')) {
                this.scoutVfx.spawnMalphiteSlam(targetPos);
              } else if (beh.includes('spin') || beh.includes('whirl') || beh.includes('cleave') || beh.includes('darius')) {
                this.scoutVfx.spawnWhirlwindCleave(casterPos);
              } else if (beh.includes('shield') || s.config.role === 'tank') {
                this.scoutVfx.spawnShieldSlam(casterPos);
              } else if (beh.includes('void') || beh.includes('vortex')) {
                this.scoutVfx.spawnGravityVortex(targetPos, 1.4, 'void');
                this.scoutVfx.spawnVoidImpact(targetPos);
              } else if (s.config.role === 'mage' || s.config.role === 'support') {
                this.scoutVfx.spawnArcaneExplosion(targetPos, true);
              } else {
                this.scoutVfx.spawnWhirlwindCleave(targetPos);
              }
            }
            // AoE splash damage to nearby enemies on skill casts so spectated teamfights look & feel authentic
            for (const other of foes) {
              if (other === target || !other.state.alive) continue;
              const od = Math.hypot(other.state.worldX - target.state.worldX, other.state.worldZ - target.state.worldZ);
              if (od <= 2.4) {
                const splash = Math.max(10, Math.round(dmg * 0.45));
                other.state.hp = Math.max(0, other.state.hp - splash);
                s.damageDealt += splash;
                s.magicDamageDealt += splash;
                other.state.damageTaken += splash;
                if (!silent) {
                  other.hitFlashTimer = 0.1;
                  other.view.setHitFlash(true);
                  this.emitScoutFloatingPopup(other, splash, 'magic');
                }
                if (other.state.hp <= 0) {
                  other.state.alive = false;
                  other.deadTimer = 0;
                  s.kills = (s.kills ?? 0) + 1;
                  other.view.setDeadVisual(true);
                }
              }
            }
          } else {
            s.mana = Math.min(s.maxMana, s.mana + 18);
            if (!silent) {
              unit.view.playAnim('attack', 1.15, true);
            }
          }

          if (!silent && s.computedRange >= 2) {
            this.scoutVfx.spawnProjectile({
              kind: isSkillCast ? 'arcane' : 'frost',
              startPos: new Vector3(s.worldX, 1.25, s.worldZ),
              targetPos: new Vector3(target.state.worldX, 1.1, target.state.worldZ),
              speed: 19,
              arcHeight: 0.25,
              onArrive: () => {},
            });
          } else if (!silent && !isSkillCast) {
            this.scoutVfx.spawnMeleeHit(new Vector3(target.state.worldX, 1.1, target.state.worldZ));
          }

          target.state.hp = Math.max(0, target.state.hp - dmg);
          s.damageDealt += dmg;
          if (isSkillCast) s.magicDamageDealt += dmg;
          else s.physDamageDealt += dmg;
          target.state.damageTaken += dmg;
          target.state.mana = Math.min(target.state.maxMana, target.state.mana + Math.max(5, Math.round(dmg * 0.08)));
          if (!silent) {
            target.hitFlashTimer = 0.12;
            target.view.setHitFlash(true);
            this.emitScoutFloatingPopup(target, dmg, isSkillCast ? 'magic' : 'physical');
          }
          if (target.state.hp <= 0) {
            target.state.alive = false;
            target.deadTimer = 0;
            s.kills = (s.kills ?? 0) + 1;
            this.sound.playUnitKill();
            target.view.setDeadVisual(true);
            target.view.playAnim('death', 1.0, true);
          }
        }
      }
    }

    for (const slot of this.scoutCombatMap.values()) {
      const ent = slot.entity;
      slot.targetX = ent.state.worldX;
      slot.targetZ = ent.state.worldZ;
      slot.targetRotY = ent.state.rotationY;
    }
    if (!silent) {
      const nowMs = performance.now();
      if (nowMs - this.lastScoutHudEmitAt >= 260) {
        this.lastScoutHudEmitAt = nowMs;
        this.emitHudSnapshot();
      }
    }
  }

  /**
   * True Single-Simulation Authoritative PvP Mirror Playback (Modeled after pokemonAutoChess `battle-manager.ts` flip!):
   * When WE are `redPlayer` in a Human-vs-Human PvP round, we mirror `bluePlayer`'s single authoritative combat
   * stream 180° around the board center so BOTH players see the EXACT SAME movement, skills, HP drops & outcome!
   */
  private async applyPvpMirrorFrame(
    hostUnits: LiveMatchCombatUnitDto[],
    hostResult?: LiveMatchCombatResultDto,
  ): Promise<void> {
    if (!this.pvpMirrorHostId || this.disposed || this.pvpMirrorApplyBusy) return;
    if (this.phase !== 'combat' && this.phase !== 'victory' && this.phase !== 'defeat') return;
    this.pvpMirrorApplyBusy = true;
    try {
      if (hostUnits.length > 0) {
        this.pvpMirrorReceivedFrame = true;
        // Hide local static on-board units now that canonical mirrored units are live!
        for (const u of this.units) {
          if (u.state.benchSlot === null) {
            u.view.root.setEnabled(false);
          }
        }
        const seenKeys = new Set<string>();
        const ownBoardVisible = this.scoutTargetId === null;
        for (const ru of hostUnits) {
          const key = `pm_${ru.uid}`;
          seenKeys.add(key);
          // 180° point-reflection (exact pokemonAutoChess `flip = true`!)
          const mx = -ru.x;
          const mz = -ru.z;
          const mRotY = ru.rotY + Math.PI;
          const mTeam: 'player' | 'enemy' = ru.team === 'player' ? 'enemy' : 'player';

          let slot = this.pvpMirrorMap.get(key);
          if (!slot) {
            const cfg = UNIT_CONFIG_MAP[ru.configId];
            if (!cfg) continue;
            const ent = await this.spawnUnit(key, cfg, { col: 3, row: mTeam === 'player' ? 5 : 2 }, {
              team: mTeam,
              star: ru.star,
              items: (ru.items as ItemId[]) ?? [],
              isBoss: ru.isBoss,
              bossScale: ru.bossScale,
              bossTitle: ru.bossTitle,
            });
            if (!ent || this.disposed || !this.pvpMirrorHostId) {
              ent?.view.dispose();
              continue;
            }
            ent.state.worldX = mx;
            ent.state.worldZ = mz;
            ent.state.rotationY = mRotY;
            ent.view.root.position.set(mx, 0.06, mz);
            ent.view.root.rotation.y = mRotY;
            ent.state.hp = ru.hp;
            ent.state.maxHp = ru.maxHp;
            ent.state.shield = ru.shield;
            ent.state.mana = ru.mana;
            ent.state.maxMana = ru.maxMana;
            ent.state.alive = ru.alive;
            ent.view.setDeadVisual(!ru.alive);
            ent.view.root.setEnabled(ownBoardVisible && ru.alive);
            slot = {
              entity: ent,
              targetX: mx,
              targetZ: mz,
              targetRotY: mRotY,
              lastHp: ru.hp,
              lastMana: ru.mana,
            };
            this.pvpMirrorMap.set(key, slot);
          } else {
            const ent = slot.entity;
            const prevHp = slot.lastHp;
            const prevMana = slot.lastMana;
            slot.targetX = mx;
            slot.targetZ = mz;
            slot.targetRotY = mRotY;
            ent.state.hp = ru.hp;
            ent.state.maxHp = ru.maxHp;
            ent.state.shield = ru.shield;
            ent.state.mana = ru.mana;
            ent.state.maxMana = ru.maxMana;
            ent.state.alive = ru.alive;
            ent.view.setDeadVisual(!ru.alive);
            ent.view.root.setEnabled(ownBoardVisible && ru.alive);
            if (ru.alive) {
              ent.view.playAnim((ru.anim as UnitAnimState) || 'idle');
            }
            if (ownBoardVisible) {
              if (prevHp - ru.hp >= 15) {
                ent.hitFlashTimer = 0.14;
                ent.view.setHitFlash(true);
                this.vfx.spawnMeleeHit(new Vector3(ent.state.worldX, 1.1, ent.state.worldZ));
                this.emitFloatingPopup(ent, prevHp - ru.hp, 'physical');
              } else if (ru.hp - prevHp >= 25) {
                this.vfx.spawnHealWave(new Vector3(ent.state.worldX, 0.4, ent.state.worldZ));
                this.emitFloatingPopup(ent, ru.hp - prevHp, 'heal');
              }
              if (prevMana >= ru.maxMana * 0.72 && ru.mana < prevMana * 0.45 && ru.alive) {
                this.vfx.spawnCastBurst(new Vector3(ent.state.worldX, 0.4, ent.state.worldZ), 'arcane');
              }
            }
            slot.lastHp = ru.hp;
            slot.lastMana = ru.mana;
          }
        }
        for (const [k, slot] of [...this.pvpMirrorMap.entries()]) {
          if (!seenKeys.has(k)) {
            this.unitBarElements.delete(slot.entity.state.uid);
            slot.entity.view.dispose();
            this.pvpMirrorMap.delete(k);
          }
        }
      }

      // Canonical PvP Result arrived from blueHost -> settle at the EXACT SAME moment with EXACT SAME winner & HP damage!
      if (hostResult && hostResult.roundIndex === this.roundIndex && !this.roundSettled && this.phase === 'combat') {
        // From blueHost's perspective, winnerTeam === 'enemy' means WE (redPlayer) WON!
        const weWon = hostResult.winnerTeam === 'enemy';
        this.phase = weWon ? 'victory' : 'defeat';
        this.sound.playVictoryFanfare(weWon);
        const survivingEnemiesForUs = weWon ? 0 : Math.max(1, hostResult.survivingAllies);
        this.settleTftRoundOutcome(weWon, survivingEnemiesForUs, hostResult.damageToLoser);
        this.emitHudSnapshot();
      }
    } finally {
      this.pvpMirrorApplyBusy = false;
    }
  }

  private interpolateRemoteSlots(map: Map<string, MirroredRemoteUnitSlot>, rawDt: number): void {
    // Exponential smoothing tuned to ~400-550ms remote frame cadence so units glide continuously
    // at 60 FPS instead of lunging 95% in 120ms and freezing for the rest of the poll interval!
    const alpha = Math.min(1, 1 - Math.exp(-5.4 * rawDt));
    for (const slot of map.values()) {
      const ent = slot.entity;
      if (ent.hitFlashTimer > 0) {
        ent.hitFlashTimer -= rawDt;
        if (ent.hitFlashTimer <= 0) ent.view.setHitFlash(false);
      }
      if (!ent.state.alive) continue;
      ent.state.worldX += (slot.targetX - ent.state.worldX) * alpha;
      ent.state.worldZ += (slot.targetZ - ent.state.worldZ) * alpha;
      // Shortest-angle yaw interpolation
      let dRot = slot.targetRotY - ent.state.rotationY;
      while (dRot > Math.PI) dRot -= Math.PI * 2;
      while (dRot < -Math.PI) dRot += Math.PI * 2;
      ent.state.rotationY += dRot * alpha;
      ent.view.root.position.set(ent.state.worldX, 0.06, ent.state.worldZ);
      ent.view.root.rotation.y = ent.state.rotationY;
      ent.view.updateVisualEffects(rawDt);
    }
  }

  private stopSpectateLoop(notifyServer = true): void {
    if (this.spectatePollTimer) {
      window.clearInterval(this.spectatePollTimer);
      this.spectatePollTimer = null;
    }
    if (notifyServer && this.spectateMatchId) {
      void onlineClient.leaveSpectate(this.spectateMatchId);
    }
    this.spectateMatchId = null;
    this.spectatePollBusy = false;
  }

  /**
   * Full Read-Only Live 3D Friend Spectate Mode (Modeled after pokemonAutoChess & 星穹铸铲观战):
   * Connects read-only to any active match, displays all 8 real-time battlefields, Little Legends,
   * HP ladder, stage timer & live synergies, and lets the spectator switch between all 8 players freely!
   */
  public async startSpectateMatch(
    matchId: string,
    focusAccountId?: string | null,
    preserveMatchResult = false,
  ): Promise<boolean> {
    this.stopOnlineMatchSync();
    this.stopSpectateLoop(true);
    this.cleanupCanonicalRedPvp();
    this.clearScoutUnits();
    this.clearPvpMirrorUnits();
    this.scoutVfx.clearAll();

    const firstSnap = await onlineClient.fetchSpectateSnapshot(matchId);
    if (!firstSnap || this.disposed) return false;

    this.spectatorMode = true;
    this.spectateMatchId = matchId;
    this.battleMode = 'tftMatch';
    this.clearRoomLegends();
    this.lobbyShowcaseActive = false;
    this.sound.setBgmScene('match');
    this.matchClockPaused = true;
    if (!preserveMatchResult) {
      this.matchResult = 'playing';
    }
    this.overtimeActive = false;
    this.roundBanner = null;
    this.serverWaitingOthersText = null;
    this.selectedUnitUid = null;
    this.carousel.stopAndCleanup();
    this.lobbySanctuary.setVisible(false);
    this.arena.setSkyVisible(true);
    this.arena.setArenaVisible(true);
    this.setCameraPreset(this.cameraPreset);
    for (const u of this.units) u.view.dispose();
    this.units = [];
    this.littleLegend.setVisible(false);

    await preloadAllCharacterAssets(this.scene);
    if (this.disposed || this.spectateMatchId !== matchId) return false;

    this.lastSpectateServerTime = 0;
    this.scoutLiveDeadUids.clear();
    this.scoutLiveStreamRound = -1;
    this.scoutLiveStreamTargetId = null;

    await this.applySpectateSnapshot(firstSnap, focusAccountId ?? undefined);

    let lastPollAt = performance.now();
    this.spectatePollTimer = window.setInterval(() => {
      if (this.disposed || !this.spectatorMode || !this.spectateMatchId || this.spectatePollBusy) return;
      // Adaptive cadence: fast 400ms when streaming live human combat, relaxed 1100ms during local 60 FPS Bot sim / prep!
      const minIntervalMs = !this.scoutSimActive && this.phase === 'combat' ? 400 : 1100;
      const nowMs = performance.now();
      if (nowMs - lastPollAt < minIntervalMs) return;
      lastPollAt = nowMs;
      this.spectatePollBusy = true;
      void onlineClient
        .fetchSpectateSnapshot(this.spectateMatchId)
        .then(async (snap) => {
          if (!snap || this.disposed || !this.spectatorMode) return;
          await this.applySpectateSnapshot(snap);
        })
        .finally(() => {
          this.spectatePollBusy = false;
        });
    }, 200);

    return true;
  }

  private async applySpectateSnapshot(
    snap: NonNullable<Awaited<ReturnType<typeof onlineClient.fetchSpectateSnapshot>>>,
    preferredFocusId?: string,
  ): Promise<void> {
    // Strict Monotonic Server-Time Guard: NEVER let a delayed out-of-order HTTP response rewind spectated combat!
    const snapTs = typeof snap.serverTime === 'number' ? snap.serverTime : 0;
    if (!preferredFocusId && snapTs > 0 && snapTs < this.lastSpectateServerTime) {
      return;
    }
    if (snapTs > this.lastSpectateServerTime) {
      this.lastSpectateServerTime = snapTs;
    }

    this.spectatorCount = snap.spectatorCount ?? 1;
    if (typeof snap.matchSeed === 'number') this.matchSeed = snap.matchSeed;
    this.remoteHumanPairings = snap.pairings || {};
    // Always clear stale local match banners & waiting pills in Spectate Mode (#2)!
    this.roundBanner = null;
    this.serverWaitingOthersText = null;
    if (snap.clock) {
      const prevRound = this.roundIndex;
      this.roundIndex = snap.clock.roundIndex;
      if (this.roundIndex !== prevRound) {
        this.scoutLiveDeadUids.clear();
        this.scoutLiveStreamRound = -1;
      }
      // Keep 'transition' in 'combat' visual state so finished fights NEVER snap back to full-HP prep units prematurely!
      this.phase = snap.clock.phase === 'prep' ? 'prep' : 'combat';
      if (snap.clock.phaseStartedAt) this.authoritativePhaseStartedAt = snap.clock.phaseStartedAt;
      if (snap.clock.phaseEndsAt) this.authoritativePhaseEndsAt = snap.clock.phaseEndsAt;
      this.timerSeconds =
        snap.clock.phaseEndsAt > 0
          ? Math.max(0, (snap.clock.phaseEndsAt - onlineClient.getServerNow()) / 1000)
          : Math.max(0, snap.clock.phaseRemainingMs / 1000);
      this.phaseMaxSeconds = Math.max(1, snap.clock.phaseMaxSeconds);
      const rDef = getStageRoundDef(this.roundIndex);
      // NEVER show fake Overtime during Prep/Transition or after all Bot fights already finished (#2)!
      const canShowOvertime =
        snap.clock.phase === 'combat' &&
        rDef.overtimeSeconds > 0 &&
        snap.clock.phaseMaxSeconds > rDef.combatSeconds &&
        this.timerSeconds > 0 &&
        this.timerSeconds <= rDef.overtimeSeconds &&
        (this.scoutSimActive || (snap.clock.totalAliveHumans ?? 0) > 0);
      this.overtimeActive = canShowOvertime;
    } else {
      this.overtimeActive = false;
    }

    // Hydrate all 8 players into this.bots for unified ladder + 3D arena rendering
    this.remotePlacements.clear();
    this.bots = snap.players.map((pl) => {
      if (typeof pl.placement === 'number' && pl.placement >= 1) {
        this.remotePlacements.set(pl.accountId, pl.placement);
      }
      if (pl.littleLegendId && LITTLE_LEGEND_MAP[pl.littleLegendId as LittleLegendSpeciesId]) {
        this.remoteLittleLegendSpecies.set(pl.accountId, pl.littleLegendId as LittleLegendSpeciesId);
      }
      if (pl.littleLegendPos) {
        this.remoteLittleLegendPos.set(pl.accountId, pl.littleLegendPos);
      }
      if (Array.isArray(pl.groundOrbs)) {
        this.remoteGroundOrbs.set(pl.accountId, [...pl.groundOrbs]);
      } else {
        this.remoteGroundOrbs.delete(pl.accountId);
      }
      if (Array.isArray(pl.bench)) {
        this.remoteBenchUnits.set(pl.accountId, pl.bench);
      }
      if (Array.isArray(pl.liveCombatUnits) && pl.liveCombatUnits.length > 0 && typeof pl.liveCombatRound === 'number') {
        this.remoteLiveCombat.set(pl.accountId, {
          roundIndex: pl.liveCombatRound,
          units: pl.liveCombatUnits,
          result: pl.liveCombatResult,
        });
      } else if (snap.clock?.phase === 'prep') {
        this.remoteLiveCombat.delete(pl.accountId);
      }
      return {
        id: pl.accountId,
        name: pl.name,
        styleTag: pl.isHuman ? '真人玩家' : 'AI',
        difficulty: (pl.botDifficulty ?? 'novice') as BotDifficulty,
        isBot: true,
        isRemoteHuman: pl.isHuman,
        connected: pl.connected,
        avatarColor: pl.avatarColor || '#4ce6ff',
        elo: pl.elo,
        hp: pl.hp,
        alive: pl.alive,
        eliminatedRound: pl.alive ? null : this.roundIndex,
        economy: { gold: pl.gold, level: pl.level, xp: 0, streak: pl.streak },
        preferredTraits: [],
        greedGoldFloor: 30,
        board: (pl.board ?? []).map((bu, idx) => ({
          uid: `sp_${pl.accountId}_${idx}`,
          configId: bu.configId,
          star: bu.star,
          hex: pl.isHuman
            ? {
                col: Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - bu.hex.col)),
                row: Math.max(0, Math.min(3, BOARD_ROWS - 1 - bu.hex.row)),
              }
            : {
                col: Math.max(0, Math.min(BOARD_COLS - 1, bu.hex.col)),
                row: Math.max(0, Math.min(3, bu.hex.row)),
              },
          items: (bu.items as ItemId[]) ?? [],
        })),
        bench: [],
        itemInventory: [],
      };
    });

    if (preferredFocusId && this.bots.some((b) => b.id === preferredFocusId)) {
      this.scoutTargetId = preferredFocusId;
    } else if (!this.scoutTargetId || !this.bots.some((b) => b.id === this.scoutTargetId)) {
      this.scoutTargetId = this.bots.find((b) => b.isRemoteHuman && b.alive)?.id ?? this.bots[0]?.id ?? null;
    }

    await this.refreshScouted3DArena(Boolean(preferredFocusId));
    this.emitHudSnapshot();
  }

  public stopSpectateAndReturnToLobby(): void {
    this.stopSpectateLoop(true);
    this.spectatorMode = false;
    this.enterLobbyShowcase();
  }

  /**
   * Exits post-elimination spectating cleanly back to the Match Summary modal
   * without resetting matchResult / finalPlacement or kicking to Lobby!
   */
  public exitPostEliminationSpectateToSummary(): void {
    this.stopSpectateLoop(true);
    this.spectatorMode = false;
    this.scoutTargetId = null;
    this.emitHudSnapshot();
  }

  /**
   * Lets an eliminated player stay in their live multiplayer match as a 3D spectator
   * watching the remaining alive players fight for 1st place (just like 星穹弈境 / 星穹弈境).
   */
  public async enterPostEliminationSpectate(): Promise<boolean> {
    const matchId = this.onlineMatchId;
    if (!matchId) return false;
    const focusId =
      this.bots.find((b) => b.isRemoteHuman && b.alive)?.id ??
      this.bots.find((b) => b.alive)?.id ??
      null;
    return this.startSpectateMatch(matchId, focusId, true);
  }

  private resolveOpponentSpeciesId(oppId: string): LittleLegendSpeciesId {
    const remote = this.remoteLittleLegendSpecies.get(oppId);
    if (remote && LITTLE_LEGEND_MAP[remote]) return remote;
    // Guarantee every AI Bot in the lobby gets a distinct Mythical Beast Little Legend!
    const botIdx = this.bots.findIndex((b) => b.id === oppId);
    if (botIdx >= 0) {
      const otherBeasts = LITTLE_LEGEND_SPECIES.filter((s) => s.id !== this.littleLegendSpeciesId);
      const pool = otherBeasts.length > 0 ? otherBeasts : LITTLE_LEGEND_SPECIES;
      return pool[botIdx % pool.length]?.id ?? 'qinglong';
    }
    let hash = 0;
    for (let i = 0; i < oppId.length; i++) hash = (hash * 31 + oppId.charCodeAt(i)) >>> 0;
    return LITTLE_LEGEND_SPECIES[hash % LITTLE_LEGEND_SPECIES.length]?.id ?? 'qinglong';
  }

  private clearEnemyBenchUnits(): void {
    for (const eb of this.enemyBenchUnits) {
      eb.view.dispose();
    }
    this.enemyBenchUnits = [];
    this.lastEnemyBenchSig = '';
    this.arena.setEnemyBenchVisible(false);
  }

  /**
   * Spawns the paired PvP opponent's REAL bench heroes onto the far/top 9-slot enemy bench pedestals
   * during PvP combat (matching 《星穹弈境 / 星穹弈境》 & pokemonAutoChess — zero HP bars, non-combatant!).
   */
  private async refreshEnemyBenchForCurrentOpponent(): Promise<void> {
    if (this.disposed || this.battleMode !== 'tftMatch' || !this.currentOpponentBotId) {
      this.clearEnemyBenchUnits();
      return;
    }
    const roundDef = getStageRoundDef(this.roundIndex);
    if (roundDef.kind !== 'pvp') {
      this.clearEnemyBenchUnits();
      return;
    }
    const oppId = this.currentOpponentBotId;
    const oppBot = this.bots.find((b) => b.id === oppId);
    const remoteBench = this.remoteBenchUnits.get(oppId);
    const benchSpecs: Array<{ configId: string; star: 1 | 2 | 3; benchSlot: number; items: ItemId[] }> =
      remoteBench && remoteBench.length > 0
        ? remoteBench.slice(0, BENCH_SLOTS).map((b) => ({
            configId: b.configId,
            star: b.star,
            benchSlot: b.benchSlot,
            items: (b.items as ItemId[]) ?? [],
          }))
        : (oppBot?.bench ?? []).slice(0, BENCH_SLOTS).map((b, idx) => ({
            configId: b.configId,
            star: b.star,
            benchSlot: idx,
            items: [...(b.items ?? [])],
          }));

    const showNow = !this.scoutTargetId && !this.spectatorMode && !this.carousel.isActive() && !this.lobbyShowcaseActive;
    this.arena.setEnemyBenchVisible(showNow);

    const sig = `${oppId}|${benchSpecs
      .map((b) => `${b.benchSlot}:${b.configId}:${b.star}:${b.items.join('.')}`)
      .join('|')}`;
    if (sig === this.lastEnemyBenchSig) {
      for (const eb of this.enemyBenchUnits) eb.view.root.setEnabled(showNow);
      return;
    }

    for (const eb of this.enemyBenchUnits) eb.view.dispose();
    this.enemyBenchUnits = [];
    this.lastEnemyBenchSig = sig;

    // Safari / iPad WebGL Guard (fixed real crash from telemetry: "Unable to create index buffer" / WebGLContextLost):
    // Cap & sequentially spawn enemy bench 3D models inside try/catch so GPU never exhausts index buffers mid-combat!
    const isSafariOrMobile =
      this.isMobileDevice ||
      (typeof navigator !== 'undefined' && /Safari/i.test(navigator.userAgent) && !/Chrome|Edg/i.test(navigator.userAgent));
    const cappedSpecs = isSafariOrMobile ? benchSpecs.slice(0, 4) : benchSpecs;
    const spawned: Array<UnitEntity | null> = [];
    for (let idx = 0; idx < cappedSpecs.length; idx++) {
      const b = cappedSpecs[idx];
      const cfg = UNIT_CONFIG_MAP[b.configId];
      if (!cfg || this.disposed || this.currentOpponentBotId !== oppId || this.phase === 'prep') break;
      try {
        const ent = await this.spawnUnit(`eb_${oppId}_${b.benchSlot}_${idx}`, cfg, { col: 0, row: 0 }, {
          team: 'enemy',
          star: b.star,
          items: b.items,
          benchSlot: b.benchSlot,
        });
        if (!ent) continue;
        const pos = getEnemyBenchSlotWorld(b.benchSlot);
        ent.state.worldX = pos.x;
        ent.state.worldZ = pos.z;
        ent.state.rotationY = Math.PI;
        ent.view.root.position.set(pos.x, 0.06, pos.z);
        ent.view.root.rotation.y = Math.PI;
        ent.view.root.setEnabled(showNow);
        spawned.push(ent);
      } catch {
        // Gracefully skip enemy bench model if GPU buffer limit reached on Safari/iPad
        break;
      }
    }
    if (this.disposed || this.currentOpponentBotId !== oppId || this.phase === 'prep') {
      for (const s of spawned) s?.view.dispose();
      return;
    }
    this.enemyBenchUnits = spawned.filter((s): s is UnitEntity => Boolean(s));
  }

  private updateOpponentLittleLegendForCurrentRound(): void {
    // NEVER show enemy/bot Little Legend on the player's own board during prep before combat begins!
    const showOpp =
      this.battleMode === 'tftMatch' &&
      !this.lobbyShowcaseActive &&
      !this.carousel.isActive() &&
      this.phase !== 'prep' &&
      Boolean(this.currentOpponentBotId);

    if (!showOpp || !this.currentOpponentBotId) {
      this.opponentLittleLegend.setVisible(false);
      this.lastShownOpponentLegendId = null;
      return;
    }

    const opp = this.bots.find((b) => b.id === this.currentOpponentBotId);
    if (!opp) {
      this.opponentLittleLegend.setVisible(false);
      return;
    }

    // Strict Unique Little Legend Rule: if real human opponent is currently away scouting some 3rd board, hide them here!
    const oppView = this.remoteViewingBoard.get(opp.id);
    const oppAwayOnThirdBoard = Boolean(
      opp.isRemoteHuman && oppView && oppView !== opp.id && oppView !== this.localAccountId,
    );
    if (oppAwayOnThirdBoard) {
      this.opponentLittleLegend.setVisible(false);
      return;
    }

    const species = this.resolveOpponentSpeciesId(opp.id);
    this.opponentLittleLegend.setSpecies(species, false);
    this.opponentLittleLegend.setStreakLevel(opp.economy.streak);
    if (this.lastShownOpponentLegendId !== opp.id) {
      this.lastShownOpponentLegendId = opp.id;
      this.opponentLittleLegend.clearKnockout();
      this.opponentLittleLegend.teleportTo(8.55, 7.15, Math.PI);
    }
    this.opponentLittleLegend.setVisible(true);
  }

  private startOnlineMatchSync(): void {
    this.stopOnlineMatchSync();
    if (!this.onlineMatchId) return;
    // Calibrate NTP network clock offset & subscribe to instant <1 RTT SSE match pushes!
    void onlineClient.syncServerClock(3);
    onlineClient.subscribeMatchPush(
      this.onlineMatchId,
      () => {
        if (!this.disposed && this.battleMode === 'tftMatch' && !this.lobbyShowcaseActive) {
          this.scheduleRealtimeSync();
        }
      },
      (carouselFrame) => {
        if (this.disposed || !this.carousel.isActive() || carouselFrame.roundIndex !== this.roundIndex) return;
        this.activeServerCarouselSlots = carouselFrame.slots.map((s) => ({
          slotIndex: s.slotIndex,
          configId: s.configId,
          itemId: s.itemId as ItemId,
          extraItemId: s.extraItemId ? (s.extraItemId as ItemId) : undefined,
          claimedBy: s.claimedBy,
        }));
        const remotes = carouselFrame.participants
          .filter((p) => p.id !== this.localAccountId)
          .map((p) => ({
            id: p.id,
            x: p.x,
            z: p.z,
            released: p.released,
            littleLegendId:
              p.littleLegendId && LITTLE_LEGEND_MAP[p.littleLegendId as LittleLegendSpeciesId]
                ? (p.littleLegendId as LittleLegendSpeciesId)
                : undefined,
          }));
        this.carousel.syncRemoteParticipants(remotes, carouselFrame.slots, this.localAccountId);
      },
    );
    // Because PvP now runs 100% deterministically at 60 FPS locally + SSE pushes instant phase/scout events,
    // 550ms sync cadence keeps scouting & state fresh with ~60% lower bandwidth and ZERO HTTP congestion!
    const intervalMs = this.serverAuthoritativeClock ? 550 : 1400;
    void this.syncOnlineMatchState();
    this.onlineSyncTimer = window.setInterval(() => {
      if (this.disposed || this.battleMode !== 'tftMatch' || this.lobbyShowcaseActive) {
        this.stopOnlineMatchSync();
        return;
      }
      // While the browser tab is hidden/minimized, do NOT send stale paused client state to the server;
      // the server advances the live online match autonomously on wall-clock time, and we catch up instantly on return!
      if (document.hidden) return;
      void this.syncOnlineMatchState();
    }, intervalMs);
  }

  private serializeLocalBoardForSync(): LiveMatchBoardUnitDto[] {
    // CRITICAL (#1, #5 & #6):
    // - NEVER serialize combat-only summons (Voidlings / Void Bosses / Sand Soldiers / Tibbers)
    // - ALWAYS use TRUE ownership `(originalTeam ?? team) === 'player'` & prep `homeHex` during combat
    //   so 3★ Sylas mind-controlled player units NEVER vanish from server board sync,
    //   and mind-controlled enemy units NEVER leak into the player's permanent board!
    return this.units
      .filter(
        (u) =>
          (u.state.originalTeam ?? u.state.team) === 'player' &&
          u.state.benchSlot === null &&
          !u.isCanonicalClone &&
          (!u.state.summonKind || u.state.summonKind === 'trait_persistent'),
      )
      .map((u) => {
        const h = this.phase === 'prep' ? u.state.hex : (u.initialHex ?? u.state.hex);
        return {
          configId: u.state.config.id,
          star: u.state.star,
          hex: { col: h.col, row: h.row },
          items: [...u.state.items],
        };
      });
  }

  private serializeLocalBenchForSync(): LiveMatchBenchUnitDto[] {
    return this.units
      .filter((u) => u.state.team === 'player' && u.state.benchSlot !== null)
      .map((u) => ({
        configId: u.state.config.id,
        star: u.state.star,
        benchSlot: u.state.benchSlot!,
        items: [...u.state.items],
      }));
  }

  private serializeLocalLiveCombatUnitsForSync(): LiveMatchCombatUnitDto[] {
    return this.units
      .filter((u) => u.state.benchSlot === null)
      .map((u) => ({
        uid: u.state.uid,
        configId: u.state.config.id,
        team: u.state.team,
        star: u.state.star,
        x: Number(u.state.worldX.toFixed(2)),
        z: Number(u.state.worldZ.toFixed(2)),
        rotY: Number(u.state.rotationY.toFixed(2)),
        hp: Math.max(0, Math.round(u.state.hp)),
        maxHp: Math.max(1, Math.round(u.state.maxHp)),
        shield: Math.max(0, Math.round(u.state.shield)),
        mana: Math.max(0, Math.round(u.state.mana)),
        maxMana: Math.max(1, Math.round(u.state.maxMana)),
        alive: u.state.alive,
        anim: u.currentAnim ?? 'idle',
        items: [...u.state.items],
        isBoss: u.isBoss ? true : undefined,
        bossScale: u.bossScale,
        bossTitle: u.bossTitle,
      }));
  }

  public async syncOnlineMatchState(emote?: string): Promise<void> {
    if (!this.onlineMatchId || this.disposed) return;
    if (this.onlineSyncBusy) {
      // Hung-Socket Watchdog: if a dead OS TCP socket holds onlineSyncBusy > 6.5s, force-release it!
      if (Date.now() - this.onlineSyncStartedAt > 6500) {
        this.onlineSyncBusy = false;
      } else {
        // Never drop urgent syncs (such as combat-end battleReport HP deduction!): queue immediate follow-up!
        this.pendingResyncRequested = true;
        return;
      }
    }
    // Extreme Poor-Network Backoff: when >= 3 consecutive syncs fail, halve poll frequency to avoid clogging congested links!
    if (this.consecutiveSyncFailures >= 3 && !emote) {
      this.weakNetSkipToggle = !this.weakNetSkipToggle;
      if (this.weakNetSkipToggle) return;
    }
    this.onlineSyncBusy = true;
    this.onlineSyncStartedAt = Date.now();
    try {
      const liveAccountId = onlineClient.account.id || this.localAccountId;
      if (liveAccountId) this.localAccountId = liveAccountId;

      const llPos = this.littleLegend.getPosition();
      const reportToSend = this.pendingBattleReport;
      const carouselClaimToSend = this.pendingCarouselClaimSlot;
      const portalBonusToSend = this.pendingPortalBonusHp > 0 ? this.pendingPortalBonusHp : undefined;
      const healToSend = this.pendingHealDelta > 0 ? this.pendingHealDelta : undefined;
      const shouldStreamCombat =
        !this.pvpMirrorHostId &&
        !this.pvpCanonicalFlip &&
        (this.phase === 'combat' || this.phase === 'victory' || this.phase === 'defeat');

      const res = await onlineClient.syncLiveMatch(this.onlineMatchId, {
        hp: this.playerHp,
        level: this.economy.level,
        xp: this.economy.xp,
        gold: this.economy.gold,
        streak: this.economy.streak,
        alive: this.playerHp > 0 && this.matchResult === 'playing',
        roundIndex: this.roundIndex,
        board: this.pvpCanonicalFlip ? undefined : this.serializeLocalBoardForSync(),
        bench: this.serializeLocalBenchForSync(),
        itemInventory: [...this.itemInventory],
        ownedAugments: [...this.ownedAugments],
        magneticRemovers: this.scoutTargetId ? 0 : this.magneticRemovers,
        itemReforgers: this.itemReforgers,
        championDuplicators: this.championDuplicators,
        lesserDuplicators: this.lesserDuplicators,
        liveCombatUnits: shouldStreamCombat ? this.serializeLocalLiveCombatUnitsForSync() : [],
        liveCombatRound: shouldStreamCombat ? this.roundIndex : -1,
        liveCombatResult:
          shouldStreamCombat && this.localLastCombatResult?.roundIndex === this.roundIndex
            ? this.localLastCombatResult
            : undefined,
        emote,
        littleLegendId: this.littleLegendSpeciesId,
        littleLegendPos: { x: Number(llPos.x.toFixed(2)), z: Number(llPos.z.toFixed(2)) },
        viewingBoardId: this.scoutTargetId ?? this.localAccountId,
        groundOrbs: this.lootOrbs.exportOrbSnapshots(),
        portalBonusHp: portalBonusToSend,
        healDelta: healToSend,
        battleReport: reportToSend ?? undefined,
        readyForMatch: this.localReadyForOnlineMatch,
        loadProgress: this.localReadyForOnlineMatch ? 100 : 85,
        combatFinishedRound: this.localCombatFinishedRound,
        chosenPortalId: this.localVotedPortalId ?? this.activePortalId ?? undefined,
        carouselClaimSlot: carouselClaimToSend ?? undefined,
      });
      if (!res || this.disposed) {
        if (!this.disposed) {
          this.consecutiveSyncFailures++;
          const nowMs = Date.now();
          if (this.consecutiveSyncFailures === 2 && nowMs - this.lastWeakNetBannerAt > 20_000) {
            this.lastWeakNetBannerAt = nowMs;
            this.callbacks.onSkillBanner(
              '🌐 当前网络波动较重，已启用弱网保护模式（本地 60 FPS 流畅运行，后台自动重连同步中…）',
            );
          }
        }
        return;
      }
      if (this.consecutiveSyncFailures >= 2) {
        this.callbacks.onSkillBanner('✅ 网络已恢复连接，已与服务器无缝对齐最新战局！');
        void onlineClient.syncServerClock(2);
      }
      this.consecutiveSyncFailures = 0;
      if (res.matchEnded) {
        if (this.battleMode === 'tftMatch' && this.matchResult === 'playing') {
          this.stopOnlineMatchSync();
          this.callbacks.onSkillBanner('🌐 离开时间过长，本局线上对局已在服务器自然结束！');
          this.pushLog('🌐 该局线上比赛已在服务器结束，已自动结算本局战绩');
          this.finalizeRankedMatch(this.finalPlacement ?? 8);
        }
        return;
      }
      if (carouselClaimToSend !== null && this.pendingCarouselClaimSlot === carouselClaimToSend) {
        this.pendingCarouselClaimSlot = null;
      }
      if (Array.isArray(res.carouselSlots) && res.carouselSlots.length > 0) {
        this.activeServerCarouselSlots = res.carouselSlots.map((s) => ({
          slotIndex: s.slotIndex,
          configId: s.configId,
          itemId: s.itemId as ItemId,
          extraItemId: s.extraItemId ? (s.extraItemId as ItemId) : undefined,
          claimedBy: s.claimedBy,
        }));
      } else if (res.clock?.phase !== 'prep' && res.clock?.phase !== 'transition') {
        this.activeServerCarouselSlots = null;
      }
      if (typeof res.matchSeed === 'number') {
        this.matchSeed = res.matchSeed;
      }
      if (res.poolRemaining && Object.keys(res.poolRemaining).length > 0) {
        this.pool.syncFromServerCounts(res.poolRemaining);
      }
      this.serverGhostPairings = res.ghostPairings ?? {};
      if (Array.isArray(res.possibleOpponents)) {
        this.possibleNextOpponents = [...res.possibleOpponents];
      }
      this.pendingPortalVotes = res.portalVotes ?? {};
      if (res.combatSnapshot && res.combatSnapshot.roundIndex === (res.clock?.roundIndex ?? this.roundIndex)) {
        this.activeCombatSnapshot = res.combatSnapshot;
      } else if (res.clock?.phase === 'prep') {
        this.activeCombatSnapshot = null;
      }

      let changed = false;

      // Apply shared opening portal chosen on server so all real players ALWAYS play under the EXACT SAME portal!
      if (res.portalId && this.battleMode === 'tftMatch') {
        if (!this.activePortalId) {
          this.localVotedPortalId = null;
          this.pickStarlightPortal(res.portalId, true);
        } else if (this.activePortalId !== res.portalId) {
          this.activePortalId = res.portalId;
          this.pendingPortals = null;
          this.localVotedPortalId = null;
          changed = true;
        }
      }

      // Clear one-shot deltas once server acknowledged them
      if (reportToSend && this.pendingBattleReport === reportToSend) {
        this.pendingBattleReport = null;
      }
      if (portalBonusToSend) this.pendingPortalBonusHp = 0;
      if (healToSend) this.pendingHealDelta = 0;

      this.remoteHumanPairings = res.pairings || {};
      this.spectatorCount = res.spectatorCount ?? 0;
      const isAuthMulti = Boolean(res.clock?.authoritative);

      // Dynamic Rival Hydration (#3 anti-desync): if this is an authoritative multi-human match and our local
      // `this.bots` roster is missing any real server participant (e.g. mobile race on match entry), hydrate them immediately!
      if (isAuthMulti) {
        const serverRivals = res.players.filter((rp) => rp.accountId !== this.localAccountId);
        const missingAny = serverRivals.some((rp) => !this.bots.some((b) => b.id === rp.accountId));
        if (missingAny && serverRivals.length > 0) {
          this.bots = serverRivals.map((rp) => {
            const existing = this.bots.find((b) => b.id === rp.accountId);
            if (existing) return existing;
            return {
              id: rp.accountId,
              name: rp.name,
              styleTag: rp.isHuman ? '真人对手' : 'AI',
              difficulty: (rp.botDifficulty ?? 'novice') as BotDifficulty,
              isBot: true,
              isRemoteHuman: rp.isHuman,
              connected: rp.connected,
              avatarColor: rp.avatarColor || '#4ce6ff',
              elo: rp.elo,
              hp: rp.hp,
              alive: rp.alive,
              eliminatedRound: rp.alive ? null : this.roundIndex,
              economy: { gold: rp.gold, level: rp.level, xp: 0, streak: rp.streak },
              preferredTraits: [],
              greedGoldFloor: 30,
              board: [],
              bench: [],
              itemInventory: [],
            };
          });
          changed = true;
        }
      }

      // Sync ALL 7 rivals (real humans AND server-simulated AI bots in authoritative multi-human matches!)
      for (const remote of res.players) {
        if (typeof remote.placement === 'number' && remote.placement >= 1) {
          this.remotePlacements.set(remote.accountId, remote.placement);
        }
        if (remote.accountId === this.localAccountId) {
          // Keep Double Joy (2-to-merge) mode authoritatively synced from server match metadata
          if (res.mode) {
            const srvDoubleJoy = res.mode === 'double_joy';
            if (srvDoubleJoy !== this.doubleJoyMode) {
              this.doubleJoyMode = srvDoubleJoy;
              if (this.phase === 'prep') {
                this.resolveStarMerges();
                this.recomputeAllUnitStats();
              }
              changed = true;
            }
          }
          // Authoritative Single-Source-of-Truth HP Reconciliation (#2 anti-double-deduction & anti-phantom-hurt!):
          if (isAuthMulti && this.matchResult === 'playing') {
            const serverSettledThisRound = res.myOutcome?.roundIndex === this.roundIndex;
            const localAlreadySettledLoss =
              this.roundSettled && this.roundOutcomeHistory[this.roundIndex] === 'loss';
            // If we have an un-acknowledged local heal/portal-bonus in flight, do NOT treat an older
            // server HP snapshot as taking damage (fixes Tiny Titans / Targon Portal phantom hurt & HP rollback!).
            const hasPendingLocalHeal =
              this.pendingHealDelta > 0 ||
              this.pendingPortalBonusHp > 0 ||
              Boolean(healToSend) ||
              Boolean(portalBonusToSend);
            if (remote.hp < this.playerHp && !hasPendingLocalHeal) {
              const dmgTaken = this.playerHp - remote.hp;
              this.playerHp = remote.hp;
              this.serverAuthoritativeHpAppliedRound = this.roundIndex;
              const isFatal = this.playerHp <= 0 || !remote.alive;
              // Only play damage sequence if a real defeat occurred (never during opening prep before any fight!)
              const isGenuineDamage =
                isFatal ||
                serverSettledThisRound ||
                this.roundIndex > 0 ||
                this.phase !== 'prep';
              if (!localAlreadySettledLoss && isGenuineDamage) {
                this.pushLog(`💔 权威对局结算：扣除小小英雄 ${dmgTaken} 点血量（剩余 ${this.playerHp} HP）`);
                this.triggerTacticianDamageSequence(dmgTaken, isFatal);
              }
              if (isFatal) {
                window.setTimeout(() => {
                  if (!this.disposed && this.matchResult === 'playing') {
                    this.finalizeRankedMatch(remote.placement);
                  }
                }, 900);
              }
              changed = true;
            } else if (!remote.alive && this.matchResult === 'playing') {
              this.playerHp = 0;
              this.finalizeRankedMatch(remote.placement);
              return;
            } else if (remote.hp > this.playerHp && !hasPendingLocalHeal) {
              // Sync authoritative heals / portal bonus HP / over-estimated loss corrections cleanly!
              this.playerHp = remote.hp;
              if (serverSettledThisRound) {
                this.serverAuthoritativeHpAppliedRound = this.roundIndex;
              }
              changed = true;
            }
          }
          continue;
        }

        if (!remote.isHuman && !isAuthMulti) continue;
        const slot = this.bots.find((b) => b.id === remote.accountId);
        if (!slot) continue;

        slot.isRemoteHuman = remote.isHuman;
        slot.connected = remote.connected;
        slot.name = remote.name;
        slot.hp = remote.hp;
        slot.alive = remote.alive;
        slot.economy.level = remote.level;
        slot.economy.gold = remote.gold;
        slot.economy.streak = remote.streak;

        if (remote.littleLegendId && LITTLE_LEGEND_MAP[remote.littleLegendId as LittleLegendSpeciesId]) {
          this.remoteLittleLegendSpecies.set(remote.accountId, remote.littleLegendId as LittleLegendSpeciesId);
        }
        if (remote.littleLegendPos) {
          this.remoteLittleLegendPos.set(remote.accountId, remote.littleLegendPos);
        }
        if (typeof remote.viewingBoardId === 'string' && remote.viewingBoardId) {
          this.remoteViewingBoard.set(remote.accountId, remote.viewingBoardId);
        }
        if (Array.isArray(remote.groundOrbs)) {
          this.remoteGroundOrbs.set(remote.accountId, [...remote.groundOrbs]);
        }
        if (Array.isArray(remote.bench)) {
          this.remoteBenchUnits.set(remote.accountId, remote.bench);
        }
        if (Array.isArray(remote.itemInventory)) {
          slot.itemInventory = [...remote.itemInventory] as ItemId[];
        }
        if (Array.isArray(remote.ownedAugments)) {
          this.remoteOwnedAugments.set(remote.accountId, [...remote.ownedAugments] as AugmentId[]);
        }
        if (
          Array.isArray(remote.liveCombatUnits) &&
          remote.liveCombatUnits.length > 0 &&
          typeof remote.liveCombatRound === 'number'
        ) {
          this.remoteLiveCombat.set(remote.accountId, {
            roundIndex: remote.liveCombatRound,
            units: remote.liveCombatUnits,
            result: remote.liveCombatResult,
          });
        } else if (res.clock?.phase === 'prep') {
          this.remoteLiveCombat.delete(remote.accountId);
        }

        // Convert board into enemy-side hex coordinates:
        // Real humans report player-side rows (4..7) -> mirror into enemy rows (0..3)!
        // Server AI bots already store enemy-side rows (0..3) -> keep as-is!
        if (remote.board && remote.board.length > 0) {
          slot.board = remote.board.map((bu, idx) => ({
            uid: `rh_${remote.accountId}_${idx}`,
            configId: bu.configId,
            star: bu.star,
            hex: remote.isHuman
              ? {
                  col: Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - bu.hex.col)),
                  row: Math.max(0, Math.min(3, BOARD_ROWS - 1 - bu.hex.row)),
                }
              : {
                  col: Math.max(0, Math.min(BOARD_COLS - 1, bu.hex.col)),
                  row: Math.max(0, Math.min(3, bu.hex.row)),
                },
            items: (bu.items as ItemId[]) ?? [],
          }));
        }

        // Real-time mirrored opponent 3D Little Legend movement, win-streak flame & emotes on the SAME arena!
        if (remote.accountId === this.currentOpponentBotId && this.opponentLittleLegend.isVisible()) {
          if (remote.littleLegendId && LITTLE_LEGEND_MAP[remote.littleLegendId as LittleLegendSpeciesId]) {
            this.opponentLittleLegend.setSpecies(remote.littleLegendId as LittleLegendSpeciesId, false);
          }
          this.opponentLittleLegend.setStreakLevel(remote.streak);
          if (remote.isHuman && remote.littleLegendPos) {
            const mx = Math.max(-10, Math.min(10, -remote.littleLegendPos.x));
            const mz = Math.max(2.5, Math.min(10.5, -remote.littleLegendPos.z));
            const curOppPos = this.opponentLittleLegend.getPosition();
            if (Math.hypot(curOppPos.x - mx, curOppPos.z - mz) > 0.35) {
              this.opponentLittleLegend.moveTo(mx, mz);
            }
          }
          if (!remote.alive) {
            this.opponentLittleLegend.triggerHurt(10, true);
          }
        }

        changed = true;

        if (remote.lastEmote && remote.lastEmote.seq > this.lastSeenRemoteEmoteSeq) {
          this.lastSeenRemoteEmoteSeq = remote.lastEmote.seq;
          this.callbacks.onSkillBanner(`✨ 真人玩家 ${remote.name}：${remote.lastEmote.text}`);
          if (remote.accountId === this.currentOpponentBotId && this.opponentLittleLegend.isVisible()) {
            this.opponentLittleLegend.triggerEmote();
            this.vfx.spawnHealWave(this.opponentLittleLegend.getPosition());
            this.opponentEmoteBubble = {
              text: remote.lastEmote.text,
              expiresAt: performance.now() + 4600,
            };
          }
        }
      }

      // Check 1st-place victory when all 7 server rivals are eliminated!
      if (isAuthMulti && this.matchResult === 'playing' && this.playerHp > 0 && this.bots.length > 0 && this.bots.every((b) => !b.alive)) {
        this.finalizeRankedMatch(1);
        return;
      }

      // === SERVER-AUTHORITATIVE MULTI-HUMAN LOCKSTEP STAGE CLOCK ===
      // Keeps ALL 2..8 real players locked to the EXACT SAME Stage, Phase, and Countdown!
      if (res.clock?.authoritative && this.battleMode === 'tftMatch' && this.matchResult === 'playing') {
        if (!this.serverAuthoritativeClock) {
          this.serverAuthoritativeClock = true;
          this.speedMultiplier = 1;
          // Restart sync loop at tight 500ms real-time cadence
          this.startOnlineMatchSync();
        }
        this.speedMultiplier = 1;
        this.phaseMaxSeconds = Math.max(1, res.clock.phaseMaxSeconds);
        if (typeof res.clock.phaseStartedAt === 'number' && res.clock.phaseStartedAt > 0) {
          this.authoritativePhaseStartedAt = res.clock.phaseStartedAt;
        }
        if (typeof res.clock.phaseEndsAt === 'number' && res.clock.phaseEndsAt > 0) {
          this.authoritativePhaseEndsAt = res.clock.phaseEndsAt;
        }
        // Always derive displayed countdown from NTP-calibrated server network time!
        const srvRemSec =
          this.authoritativePhaseEndsAt > 0
            ? Math.max(0, (this.authoritativePhaseEndsAt - onlineClient.getServerNow()) / 1000)
            : Math.max(0, res.clock.phaseRemainingMs / 1000);

        if (res.clock.phase === 'loading') {
          this.matchClockPaused = true;
          this.timerSeconds = srvRemSec;
          this.serverWaitingOthersText =
            res.clock.humanCount > 1
              ? '⏳ 等待其他真人玩家加载完成，全员即将同步开局…'
              : '🌐 正在连接服务器同步开局时钟…';
          changed = true;
        } else if (res.clock.roundIndex !== this.roundIndex) {
          // Bidirectional Server-Authoritative Round Snap (#3): handles BOTH behind (<) AND ahead (>)!
          // Also cleanly catches up multi-round jumps when player returns from minimizing/covering the browser!
          const wasBehind = res.clock.roundIndex > this.roundIndex;
          const skippedRounds = res.clock.roundIndex - this.roundIndex;
          const selfRemote = res.players.find((p) => p.accountId === this.localAccountId);
          this.matchClockPaused = false;
          this.serverWaitingOthersText = null;
          if (this.carousel.isActive()) {
            // Carousel finished synchronously on server -> grant drafted hero & restore chessboard cleanly!
            const drafted = this.carousel.forceAutoDraftIfUnclaimed();
            await this.finishCarouselAndRestore(drafted);
          }
          // ALWAYS ensure the 3D chessboard is visible when leaving Carousel or stepping to a new round!
          this.arena.setArenaVisible(true);
          if (this.scoutTargetId === null) {
            for (const u of this.units) {
              if (u.state.team === 'player') u.view.root.setEnabled(true);
            }
          }
          if (wasBehind && skippedRounds >= 2 && selfRemote) {
            // Player was minimized/occluded across multiple rounds -> sync authoritative server passive economy
            // instead of running stale local combat settlement for old rounds already settled on the server!
            this.economy.gold = selfRemote.gold;
            this.economy.level = Math.max(1, Math.min(10, selfRemote.level));
            this.economy.xp = Math.max(0, selfRemote.xp ?? this.economy.xp);
            this.economy.streak = selfRemote.streak;
            this.littleLegend.setStreakLevel(this.economy.streak);
            this.pendingRoundIncome = null;
            this.roundSettled = true;
            const targetLabel = getStageRoundDef(res.clock.roundIndex).label;
            this.callbacks.onSkillBanner(
              `🌐 切出窗口期间服务器已持续推进至阶段 ${targetLabel}，已同步最新血量（${this.playerHp} HP）与经济！`,
            );
            this.pushLog(
              `🌐 服务器实时同步：已跳过 ${skippedRounds} 个回合至阶段 ${targetLabel}（Lv.${this.economy.level} · ${this.economy.gold} 金 · ${this.playerHp} HP）`,
            );
          } else if (wasBehind && this.phase === 'combat' && !this.roundSettled) {
            if (selfRemote && this.localCombatFinishedRound < this.roundIndex) {
              // Server already timed out & settled this round while tab was hidden -> adopt server economy!
              this.economy.gold = selfRemote.gold;
              this.economy.level = Math.max(1, Math.min(10, selfRemote.level));
              this.economy.xp = Math.max(0, selfRemote.xp ?? this.economy.xp);
              this.economy.streak = selfRemote.streak;
              this.littleLegend.setStreakLevel(this.economy.streak);
              this.pendingRoundIncome = null;
              this.roundSettled = true;
            } else {
              const aliveP = this.getPlayerBoardUnits().filter((u) => u.state.alive && !u.state.summonKind).length;
              const aliveE = this.units.filter(
                (u) => u.state.team === 'enemy' && u.state.benchSlot === null && u.state.alive && !u.state.summonKind,
              ).length;
              if (aliveP > 0 && aliveE > 0) {
                const survEnemies = this.pvpCanonicalFlip ? aliveP : aliveE;
                this.phase = 'defeat';
                this.settleTftRoundOutcome(false, survEnemies, undefined, true);
              } else {
                const won = this.pvpCanonicalFlip ? aliveE > aliveP : aliveP > aliveE;
                const survEnemies = this.pvpCanonicalFlip ? aliveP : aliveE;
                this.phase = won ? 'victory' : 'defeat';
                this.settleTftRoundOutcome(won, survEnemies);
              }
            }
          }
          await this.advanceToNextRound(res.clock.roundIndex, true);
          if (this.disposed) return;
          this.serverClockPhase = res.clock.phase;
          this.timerSeconds = srvRemSec;
          if (typeof res.clock.phaseMaxSeconds === 'number' && res.clock.phaseMaxSeconds > 0) {
            this.phaseMaxSeconds = res.clock.phaseMaxSeconds;
          }
          if (typeof res.clock.phaseEndsAt === 'number' && res.clock.phaseEndsAt > 0) {
            this.localPhaseEndsAtServerMs = res.clock.phaseEndsAt;
          }
          if (res.clock.phase === 'combat' && this.phase === 'prep' && !this.carousel.isActive()) {
            await this.prepareLatestOpponentBoardBeforeCombat();
            this.startCombat();
          }
          changed = true;
        } else if (res.clock.roundIndex === this.roundIndex) {
          this.serverClockPhase = res.clock.phase;
          if (this.localReadyForOnlineMatch) {
            this.matchClockPaused = false;
          }
          this.timerSeconds = srvRemSec;
          if (typeof res.clock.phaseMaxSeconds === 'number' && res.clock.phaseMaxSeconds > 0) {
            this.phaseMaxSeconds = res.clock.phaseMaxSeconds;
          }
          if (typeof res.clock.phaseEndsAt === 'number' && res.clock.phaseEndsAt > 0) {
            this.localPhaseEndsAtServerMs = res.clock.phaseEndsAt;
          }

          if (res.clock.phase === 'prep') {
            if ((this.phase === 'victory' || this.phase === 'defeat') && !this.carousel.isActive()) {
              this.phase = 'prep';
              this.roundSettled = false;
            }
            if (this.carousel.isActive() && this.carousel.hasPlayerClaimed()) {
              this.serverWaitingOthersText = `🎡 已选定选秀英雄！等待其他弈士完成选秀 (${res.clock.finishedHumansCount}/${res.clock.totalAliveHumans})…`;
            } else {
              this.serverWaitingOthersText = null;
            }
            const pairedOppId = this.remoteHumanPairings[this.localAccountId];
            const curRoundDef = getStageRoundDef(this.roundIndex);
            if (curRoundDef.kind === 'pvp' && pairedOppId && this.bots.some((b) => b.id === pairedOppId && b.alive)) {
              if (this.currentOpponentBotId !== pairedOppId) {
                this.currentOpponentBotId = pairedOppId;
              }
              this.currentOpponentIsGhost = Boolean(this.serverGhostPairings[this.localAccountId]);
              this.updateOpponentLittleLegendForCurrentRound();
            }
          } else if (res.clock.phase === 'combat') {
            if (this.phase === 'prep' && !this.carousel.isActive()) {
              const pairedOppId = this.remoteHumanPairings[this.localAccountId];
              const curRoundDef = getStageRoundDef(this.roundIndex);
              if (curRoundDef.kind === 'pvp' && pairedOppId && this.bots.some((b) => b.id === pairedOppId && b.alive)) {
                this.currentOpponentBotId = pairedOppId;
                this.currentOpponentIsGhost = Boolean(this.serverGhostPairings[this.localAccountId]);
              }
              this.updateOpponentLittleLegendForCurrentRound();
              this.serverWaitingOthersText = null;
              await this.prepareLatestOpponentBoardBeforeCombat();
              if (!this.disposed && this.phase === 'prep') {
                this.startCombat();
              }
            } else if (this.phase === 'victory' || this.phase === 'defeat') {
              this.serverWaitingOthersText =
                '⏳ 本轮战斗已结束 · 等待其余棋盘决出胜负 · 点击右侧头像可观战';
            } else {
              this.serverWaitingOthersText = null;
            }
          } else if (res.clock.phase === 'transition') {
            // Point #2: During Carousel `transition`, STAY on the Carousel island so NOBODY returns to the chessboard early!
            // ALL players warp back together simultaneously on `res.clock.roundIndex > this.roundIndex`!
            if (this.carousel.isActive()) {
              this.carousel.forceAutoDraftIfUnclaimed();
              this.serverWaitingOthersText = `✨ 全员选秀完成！${Math.max(1, Math.ceil(srvRemSec))}s 后全员同步返回棋盘…`;
            } else {
              if (this.phase === 'combat' && !this.roundSettled) {
                const aliveP = this.getPlayerBoardUnits().filter((u) => u.state.alive && !u.state.summonKind).length;
                const aliveE = this.units.filter(
                  (u) => u.state.team === 'enemy' && u.state.benchSlot === null && u.state.alive && !u.state.summonKind,
                ).length;
                if (aliveP > 0 && aliveE > 0) {
                  // Timer expired with BOTH sides alive -> Overtime Draw (BOTH players take damage!)
                  const survEnemies = this.pvpCanonicalFlip ? aliveP : aliveE;
                  this.phase = 'defeat';
                  this.settleTftRoundOutcome(false, survEnemies, undefined, true);
                } else {
                  const won = this.pvpCanonicalFlip ? aliveE > aliveP : aliveP > aliveE;
                  const survEnemies = this.pvpCanonicalFlip ? aliveP : aliveE;
                  this.phase = won ? 'victory' : 'defeat';
                  this.settleTftRoundOutcome(won, survEnemies);
                }
              }
              this.serverWaitingOthersText = '✨ 全员本轮结束 · 即将同步进入下一阶段…';
            }
          }
          changed = true;
        }
      }

      this.updateVisitorLittleLegends();
      if (!this.scoutTargetId) {
        this.updateOpponentLittleLegendForCurrentRound();
        if (this.phase === 'combat' && this.currentOpponentBotId) {
          void this.refreshEnemyBenchForCurrentOpponent();
        }
      }

      // Single-Simulation PvP Mirror Playback: if WE are redPlayer, mirror bluePlayer's exact canonical live battle!
      if (this.pvpMirrorHostId) {
        const hostStream = this.remoteLiveCombat.get(this.pvpMirrorHostId);
        if (hostStream && hostStream.roundIndex === this.roundIndex) {
          void this.applyPvpMirrorFrame(hostStream.units, hostStream.result);
        }
      }

      // Real-time Shared Carousel Synchronization (ALL 7 rivals: BOTH real humans AND server AI bots!):
      if (this.carousel.isActive() && isAuthMulti) {
        const elapsedCarouselSec =
          this.carouselOriginStartedAt > 0
            ? Math.max(0, (onlineClient.getServerNow() - this.carouselOriginStartedAt) / 1000)
            : 0;
        const aliveListForCarousel = res.players.filter((rp) => rp.alive);
        const remotesForCarousel = res.players
          .filter((rp) => rp.accountId !== this.localAccountId && rp.littleLegendPos)
          .map((rp) => {
            const lowerHp = aliveListForCarousel.filter((other) => other.hp < rp.hp).length;
            const releaseSec = 3.0 + Math.floor(lowerHp / 2) * 2.0;
            return {
              id: rp.accountId,
              x: rp.littleLegendPos!.x,
              z: rp.littleLegendPos!.z,
              released: elapsedCarouselSec >= releaseSec,
              littleLegendId:
                rp.littleLegendId && LITTLE_LEGEND_MAP[rp.littleLegendId as LittleLegendSpeciesId]
                  ? (rp.littleLegendId as LittleLegendSpeciesId)
                  : undefined,
            };
          });
        this.carousel.syncRemoteParticipants(
          remotesForCarousel,
          this.activeServerCarouselSlots ?? undefined,
          this.localAccountId,
        );
      }

      if (this.scoutTargetId && !this.spectatorMode) {
        void this.refreshScouted3DArena(false);
      }

      if (changed) {
        this.emitHudSnapshot();
      }
    } finally {
      this.onlineSyncBusy = false;
      if (this.pendingResyncRequested && !this.disposed && this.onlineMatchId) {
        this.pendingResyncRequested = false;
        void this.syncOnlineMatchState();
      }
    }
  }

  /**
   * Synchronously rebuilds the enemy side from the paired opponent's LATEST live server board
   * right before combat starts, guaranteeing you ALWAYS fight the real human's ACTUAL live board!
   */
  private async prepareLatestOpponentBoardBeforeCombat(): Promise<void> {
    const curRound = getStageRoundDef(this.roundIndex);
    if (curRound.kind !== 'pvp' || !this.currentOpponentBotId) return;
    const opp = this.bots.find((b) => b.id === this.currentOpponentBotId);
    if (!opp || opp.board.length === 0) return;
    await this.rebuildEnemyUnitsFromRoster(opp, false);
  }

  public sendOnlineEmote(text: string): void {
    this.sound.unlock();
    this.localEmoteBubble = { text, expiresAt: performance.now() + 4600 };
    this.littleLegend.triggerEmote();
    this.vfx.spawnHealWave(this.littleLegend.getPosition());
    this.sound.playFrostHit(false);
    if (this.onlineMatchId) {
      void this.syncOnlineMatchState(text);
    }
    this.emitHudSnapshot();
  }

  /**
   * 1-Click Manual Network Clock Re-Calibration & Live Match Resync (#30).
   */
  public async forceNetworkResync(): Promise<void> {
    this.callbacks.onSkillBanner('📡 正在重新校准服务器网络时钟并强制同步棋盘状态…');
    try {
      await onlineClient.syncServerClock(3);
      if (this.onlineMatchId) {
        this.onlineSyncBusy = false;
        await this.syncOnlineMatchState();
      }
      this.callbacks.onSkillBanner(
        `✅ 同步完成！当前网络延迟 ${onlineClient.getLastRttMs()}ms（已校准服务器权威时钟）`,
      );
      this.pushLog(`📡 手动同步校准完成（RTT ${onlineClient.getLastRttMs()}ms）`);
      this.emitHudSnapshot();
    } catch {
      this.callbacks.onSkillBanner('⚠️ 网络同步校准失败，请检查网络连接');
    }
  }

  /**
   * Starts a full scheduled 8-Player 《星穹弈境》 Match after Room Ready & Loading Screen!
   */
  public async startScheduledTftMatch(
    roomBots?: CustomBotSpec[],
    pauseClockUntilReveal = false,
    onlineMatchId?: string | null,
  ): Promise<void> {
    this.stopOnlineMatchSync();
    this.customRoomBots = roomBots;
    this.onlineMatchId = onlineMatchId ?? null;
    this.remoteHumanPairings = {};
    this.remotePlacements.clear();
    this.lastSeenRemoteEmoteSeq = 0;
    this.serverAuthoritativeClock = Boolean(onlineMatchId);
    const hasRemoteHumans = Boolean((roomBots ?? []).some((b) => b.isRemoteHuman));
    this.serverWaitingOthersText = this.serverAuthoritativeClock
      ? hasRemoteHumans
        ? '⏳ 正在同步全部真人玩家进度…'
        : '🌐 正在连接服务器同步战局时钟…'
      : null;
    this.localCombatFinishedRound = -1;
    this.serverAuthoritativeHpAppliedRound = -1;
    this.localReadyForOnlineMatch = !pauseClockUntilReveal;
    this.pendingBattleReport = null;
    this.pendingPortalBonusHp = 0;
    this.pendingHealDelta = 0;
    this.lastShownOpponentLegendId = null;
    this.opponentLittleLegend.setVisible(false);
    if (this.serverAuthoritativeClock) {
      this.speedMultiplier = 1;
    }
    this.clearRoomLegends();
    this.lobbyShowcaseActive = false;
    this.sound.setBgmScene('match');
    this.matchClockPaused = pauseClockUntilReveal || this.serverAuthoritativeClock;
    this.littleLegend.clearKnockout();
    this.tacticianHitFlashTimer = 0;
    this.cameraShakeTimer = 0;
    this.matchStartTimeMs = Date.now();
    this.matchTotalGoldEarned = 3;
    this.matchMaxWinStreak = 0;
    this.heroCumulativeStats.clear();
    // Preload ALL 3D GLB/GLTF models into Babylon AssetContainers once during the Loading Screen!
    await preloadAllCharacterAssets(this.scene);
    this.setCameraPreset(this.cameraPreset);
    await this.rebuildBoardUnits('tftMatch');
    // Engine & 3D board are now 100% ready — mark ready immediately so syncOnlineMatchState never regresses loadProgress to 85%!
    this.localReadyForOnlineMatch = true;
    if (this.onlineMatchId) {
      // Await the FIRST authoritative sync immediately so `serverAuthoritativeClock` is truth-locked
      // directly from server `res.clock.authoritative` BEFORE the match clock can ever run!
      await this.syncOnlineMatchState();
      this.startOnlineMatchSync();
    }
  }

  public resumeMatchClock(): void {
    this.localReadyForOnlineMatch = true;
    if (!this.serverAuthoritativeClock) {
      this.matchClockPaused = false;
    } else if (this.onlineMatchId) {
      void this.syncOnlineMatchState();
    }
    this.emitHudSnapshot();
  }

  /**
   * Authoritative Post-Refresh / Reconnect Recovery (对标《星穹弈境 / 星穹弈境》重连机制):
   * Automatically restores an account straight into its TRUE LIVE ongoing match at the exact
   * current server stage, phase, timer, HP, gold, level, XP, items, augments, board & bench!
   */
  public async reconnectToLiveMatch(snap: LiveMatchSyncResponseDto): Promise<void> {
    const gen = ++this.loadGeneration;
    this.stopOnlineMatchSync();
    this.stopSpectateLoop(true);
    this.cleanupCanonicalRedPvp();
    this.clearScoutUnits();
    this.clearPvpMirrorUnits();
    if (typeof snap.matchSeed === 'number') this.matchSeed = snap.matchSeed;
    if (snap.clock?.phaseStartedAt) this.authoritativePhaseStartedAt = snap.clock.phaseStartedAt;
    if (snap.clock?.phaseEndsAt) this.authoritativePhaseEndsAt = snap.clock.phaseEndsAt;
    this.carousel.stopAndCleanup();
    this.lootOrbs.clearAll();
    // Automatically fly any remaining uncollected ground gold coins into the Little Legend on entering Prep (orbs remain!)
    this.lootOrbs.magnetizeAllGroundCoins();
    this.vfx.clearAll();
    this.pendingHits = [];
    for (const u of this.units) u.view.dispose();
    this.units = [];

    const liveMyId = onlineClient.account.id || this.localAccountId;
    if (liveMyId) this.localAccountId = liveMyId;
    const me = snap.players.find((p) => p.accountId === liveMyId);
    if (!me) return;

    this.onlineMatchId = snap.matchId;
    this.localReadyForOnlineMatch = true;
    this.doubleJoyMode = snap.mode === 'double_joy';
    this.battleMode = 'tftMatch';
    this.spectatorMode = false;
    this.clearRoomLegends();
    this.lobbyShowcaseActive = false;
    this.sound.setBgmScene('match');
    this.lobbySanctuary.setVisible(false);
    this.arena.setSkyVisible(true);
    this.arena.setArenaVisible(true);
    this.littleLegend.root.scaling.setAll(0.8);
    this.littleLegend.clearKnockout();
    this.littleLegend.setVisible(true);
    this.setCameraPreset(this.cameraPreset);

    this.pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    this.playerHp = Math.max(1, me.hp);
    this.economy = {
      gold: me.gold,
      level: Math.max(1, Math.min(10, me.level)),
      xp: me.xp ?? 0,
      streak: me.streak,
    };
    this.itemInventory = Array.isArray(me.itemInventory) ? ([...me.itemInventory] as ItemId[]) : [];
    this.ownedAugments = Array.isArray(me.ownedAugments) ? ([...me.ownedAugments] as AugmentId[]) : [];
    this.augmentMod = aggregateAugmentModifiers(this.ownedAugments);
    this.magneticRemovers = me.magneticRemovers ?? 1;
    this.itemReforgers = me.itemReforgers ?? 1;
    this.championDuplicators = me.championDuplicators ?? 0;
    this.lesserDuplicators = (me as unknown as { lesserDuplicators?: number }).lesserDuplicators ?? 1;
    this.activePortalId = snap.portalId ?? null;
    this.pendingPortals = null;
    this.pendingAugmentTier = null;
    this.pendingAugmentChoices = null;
    this.pendingAnvil = null;
    this.pendingAnvilQueue = [];
    this.matchResult = 'playing';
    this.finalPlacement = null;
    this.eloDelta = null;
    this.roundSettled = false;
    this.pendingRoundIncome = null;
    this.overtimeActive = false;
    this.localLastCombatResult = null;
    this.pendingBattleReport = null;
    this.roundIndex = snap.clock?.roundIndex ?? me.roundIndex ?? 0;
    this.localCombatFinishedRound = this.roundIndex - 1;
    this.serverAuthoritativeClock = Boolean(snap.clock?.authoritative);
    if (this.serverAuthoritativeClock) this.speedMultiplier = 1;
    this.localReadyForOnlineMatch = true;
    this.matchClockPaused = snap.clock?.phase === 'loading';
    this.remoteHumanPairings = snap.pairings || {};
    this.spectatorCount = snap.spectatorCount ?? 0;
    this.matchStartTimeMs = Date.now();

    // Hydrate all 7 rivals cleanly from live server snapshot
    this.remotePlacements.clear();
    for (const pl of snap.players) {
      if (typeof pl.placement === 'number' && pl.placement >= 1) {
        this.remotePlacements.set(pl.accountId, pl.placement);
      }
    }
    this.bots = snap.players
      .filter((p) => p.accountId !== liveMyId)
      .map((pl) => {
        if (pl.littleLegendId && LITTLE_LEGEND_MAP[pl.littleLegendId as LittleLegendSpeciesId]) {
          this.remoteLittleLegendSpecies.set(pl.accountId, pl.littleLegendId as LittleLegendSpeciesId);
        }
        if (pl.littleLegendPos) {
          this.remoteLittleLegendPos.set(pl.accountId, pl.littleLegendPos);
        }
        if (Array.isArray(pl.bench)) {
          this.remoteBenchUnits.set(pl.accountId, pl.bench);
        }
        if (Array.isArray(pl.liveCombatUnits) && pl.liveCombatUnits.length > 0 && typeof pl.liveCombatRound === 'number') {
          this.remoteLiveCombat.set(pl.accountId, {
            roundIndex: pl.liveCombatRound,
            units: pl.liveCombatUnits,
            result: pl.liveCombatResult,
          });
        }
        return {
          id: pl.accountId,
          name: pl.name,
          styleTag: pl.isHuman ? '真人对手' : 'AI',
          difficulty: (pl.botDifficulty ?? 'novice') as BotDifficulty,
          isBot: true,
          isRemoteHuman: pl.isHuman,
          connected: pl.connected,
          avatarColor: pl.avatarColor || '#4ce6ff',
          elo: pl.elo,
          hp: pl.hp,
          alive: pl.alive,
          eliminatedRound: pl.alive ? null : this.roundIndex,
          economy: { gold: pl.gold, level: pl.level, xp: 0, streak: pl.streak },
          preferredTraits: [],
          greedGoldFloor: 30,
          board: (pl.board ?? []).map((bu, idx) => ({
            uid: `rc_${pl.accountId}_${idx}`,
            configId: bu.configId,
            star: bu.star,
            hex: pl.isHuman
              ? {
                  col: Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - bu.hex.col)),
                  row: Math.max(0, Math.min(3, BOARD_ROWS - 1 - bu.hex.row)),
                }
              : {
                  col: Math.max(0, Math.min(BOARD_COLS - 1, bu.hex.col)),
                  row: Math.max(0, Math.min(3, bu.hex.row)),
                },
            items: (bu.items as ItemId[]) ?? [],
          })),
          bench: [],
          itemInventory: [],
        };
      });

    if (me.littleLegendPos) {
      this.littleLegend.teleportTo(me.littleLegendPos.x, me.littleLegendPos.z, 0);
    } else {
      this.littleLegend.teleportTo(-8.55, -7.15, 0.45);
    }
    this.littleLegend.setStreakLevel(this.economy.streak);
    if (Math.abs(this.economy.streak) >= 3) {
      this.sound.playStreakFanfare(this.economy.streak);
    }

    await preloadAllCharacterAssets(this.scene);
    if (this.disposed || gen !== this.loadGeneration) return;

    // Restore player's REAL on-board AND bench heroes from server snapshot!
    const spawnPromises: Array<Promise<UnitEntity | null>> = [];
    const starCopies = (star: 1 | 2 | 3) =>
      this.doubleJoyMode ? (star === 3 ? 4 : star === 2 ? 2 : 1) : star === 3 ? 9 : star === 2 ? 3 : 1;
    for (const bu of me.board ?? []) {
      const cfg = UNIT_CONFIG_MAP[bu.configId];
      if (!cfg) continue;
      this.pool.take(cfg.id, starCopies(bu.star));
      spawnPromises.push(
        this.spawnUnit(`p_${this.nextUidCounter++}`, cfg, bu.hex, {
          team: 'player',
          star: bu.star,
          items: (bu.items as ItemId[]) ?? [],
          benchSlot: null,
        }),
      );
    }
    for (const ben of me.bench ?? []) {
      const cfg = UNIT_CONFIG_MAP[ben.configId];
      if (!cfg) continue;
      this.pool.take(cfg.id, starCopies(ben.star));
      spawnPromises.push(
        this.spawnUnit(`p_${this.nextUidCounter++}`, cfg, { col: 0, row: 7 }, {
          team: 'player',
          star: ben.star,
          items: (ben.items as ItemId[]) ?? [],
          benchSlot: ben.benchSlot,
        }),
      );
    }
    // Safety fallback if player refreshed at second 0 before starter hero synced
    if (spawnPromises.length === 0) {
      const oneCost = BUYABLE_CHAMPIONS.filter((c) => c.cost === 1);
      const starter = oneCost[0] ?? TANK_CONFIG;
      this.pool.take(starter.id, 1);
      spawnPromises.push(
        this.spawnUnit(`p_${this.nextUidCounter++}`, starter, { col: 3, row: 5 }, {
          team: 'player',
          star: 1,
        }),
      );
    }

    const round = getStageRoundDef(this.roundIndex);
    const pairedOppId = round.kind === 'pvp' ? this.remoteHumanPairings[liveMyId] : undefined;
    const oppBot = pairedOppId ? this.bots.find((b) => b.id === pairedOppId) : undefined;
    this.currentOpponentBotId = oppBot?.id ?? null;
    this.currentOpponentIsGhost = false;

    if (round.kind === 'pve') {
      for (const e of round.enemies) {
        const cfg = UNIT_CONFIG_MAP[e.configId];
        if (!cfg) continue;
        spawnPromises.push(
          this.spawnUnit(`e_${this.nextUidCounter++}`, cfg, e.hex, {
            team: 'enemy',
            star: e.star,
            items: (e.items as ItemId[]) ?? [],
            isBoss: e.isBoss,
            bossScale: e.bossScale,
            bossTitle: e.bossTitle,
          }),
        );
      }
    } else if (oppBot) {
      for (const eb of oppBot.board) {
        const cfg = UNIT_CONFIG_MAP[eb.configId];
        if (!cfg) continue;
        spawnPromises.push(
          this.spawnUnit(`e_${this.nextUidCounter++}`, cfg, eb.hex, {
            team: 'enemy',
            star: eb.star,
            items: eb.items,
          }),
        );
      }
    }

    const spawned = await Promise.all(spawnPromises);
    if (this.disposed || gen !== this.loadGeneration) {
      for (const u of spawned) u?.view.dispose();
      return;
    }
    this.units = spawned.filter((u): u is UnitEntity => Boolean(u));
    if (snap.poolRemaining && Object.keys(snap.poolRemaining).length > 0) {
      this.pool.syncFromServerCounts(snap.poolRemaining);
    }
    this.serverGhostPairings = snap.ghostPairings ?? {};
    this.currentOpponentIsGhost = Boolean(this.serverGhostPairings[liveMyId]);
    this.possibleNextOpponents = Array.isArray(snap.possibleOpponents) ? [...snap.possibleOpponents] : [];
    for (const remote of snap.players) {
      if (Array.isArray(remote.ownedAugments)) {
        this.remoteOwnedAugments.set(remote.accountId, [...remote.ownedAugments] as AugmentId[]);
      }
    }
    if (!this.tryRestoreShopState()) {
      this.shopOffers = this.pool.rollShop(this.economy.level, Math.random, this.getPlayerThreeStarIds());
      this.persistShopState();
    }
    this.phase = 'prep';
    this.resolveStarMerges();
    this.recomputeAllUnitStats();
    this.updateOpponentLittleLegendForCurrentRound();

    // Reconnect Augment Recovery (#29): if player missed picking an Augment due to refresh, restore it cleanly!
    const expectedAugCount = this.roundIndex >= 18 ? 3 : this.roundIndex >= 11 ? 2 : this.roundIndex >= 3 ? 1 : 0;
    if (this.ownedAugments.length < expectedAugCount) {
      const augRound = this.ownedAugments.length === 0 ? 3 : this.ownedAugments.length === 1 ? 11 : 18;
      const tier = getAugmentTierForRound(augRound, this.matchSeed) ?? 'gold';
      this.offerAugmentsForTier(tier);
    }

    this.phase = 'prep';
    this.phaseMaxSeconds = snap.clock?.phaseMaxSeconds ?? round.prepSeconds;
    this.timerSeconds = snap.clock ? Math.max(0.5, snap.clock.phaseRemainingMs / 1000) : round.prepSeconds;

    if (snap.clock?.phase === 'combat') {
      this.startCombat();
      this.timerSeconds = Math.max(0.5, snap.clock.phaseRemainingMs / 1000);
    } else if (snap.clock?.phase === 'transition') {
      this.phase = 'victory';
      this.roundSettled = true;
      this.serverWaitingOthersText = '✨ 已重连成功 · 即将全员同步进入下一阶段…';
    } else {
      for (const u of this.units) {
        if (u.state.team === 'enemy') u.view.root.setEnabled(false);
      }
      this.arena.setHexVisibilityForPhase('prep');
    }

    this.startOnlineMatchSync();
    this.callbacks.onSkillBanner(`🔄 断线重连成功！已同步至实时阶段 ${round.label}（❤️${this.playerHp} · 💰${this.economy.gold}）`);
    this.pushLog(`🔄 断线重连成功！已自动恢复至实时对局进度（阶段 ${round.label}）`);
    this.emitHudSnapshot();
  }

  /**
   * Bench units (未上场的备战席棋子) MUST face the player camera (Math.PI) so the player can
   * clearly see their faces and recognize every champion! Board allies face enemies (0).
   */
  /**
   * Authentic TFT / pokemonAutoChess Prep-Phase Facing:
   * During 'prep', ALL player & bench champions face the player camera (Math.PI = toward -Z).
   * They only turn to face the enemy (0 = toward +Z) once combat officially begins in startCombat()!
   */
  private getUnitPrepRotationY(_team: 'player' | 'enemy', _benchSlot: number | null): number {
    return Math.PI;
  }

  private async spawnUnit(
    uid: string,
    config: UnitConfig,
    hex: HexCoord,
    opts?: {
      team?: 'player' | 'enemy';
      visualTeam?: 'player' | 'enemy';
      star?: 1 | 2 | 3;
      items?: ItemId[];
      benchSlot?: number | null;
      isBoss?: boolean;
      bossScale?: number;
      bossTitle?: string;
    },
  ): Promise<UnitEntity | null> {
    if (this.disposed || this.scene.isDisposed) return null;
    const team = opts?.team ?? config.team;
    const visualTeam = opts?.visualTeam ?? team;
    const star = opts?.star ?? config.star;
    const items: ItemId[] = opts?.items ? [...opts.items] : [];
    const benchSlot = opts?.benchSlot ?? null;
    const isBoss = Boolean(opts?.isBoss);
    const bossScale = opts?.bossScale ?? (isBoss ? 2.3 : 1.0);
    const bossTitle = opts?.bossTitle;

    const skinId = team === 'player' ? this.equippedSkins[config.id] : undefined;
    const view = await loadCharacterView(
      this.scene,
      config.modelKey,
      uid,
      visualTeam,
      this.arena.shadowGenerator,
      skinId,
    );
    if (this.disposed || this.scene.isDisposed) {
      view.dispose();
      return null;
    }

    this.modelSources[config.name] = view.sourceLabel;
    view.setStarVisual(star, config.role, config.cost);
    if (isBoss && bossScale > 1.15) {
      view.setBossVisual(bossScale);
    }

    const pos = benchSlot !== null ? getBenchSlotWorld(benchSlot) : hexToWorld(hex.col, hex.row);
    const rotY = this.getUnitPrepRotationY(team, benchSlot);
    view.root.position.set(pos.x, 0.06, pos.z);
    view.root.rotation.y = rotY;

    const temporaryItems: ItemId[] = items.includes('thiefs_gloves')
      ? rollThiefsGlovesItems(team === 'player' ? this.economy.level : Math.max(4, this.economy.level), config.role)
      : [];
    const computed = computeUnitStats(config, star, [...items, ...temporaryItems], []);
    const bossHpMult = isBoss ? 1.45 : 1.0;

    const state: UnitRuntimeState = {
      uid,
      config,
      team,
      star,
      items,
      temporaryItems,
      benchSlot,
      hex: { ...hex },
      moveStep: null,
      worldX: pos.x,
      worldZ: pos.z,
      rotationY: rotY,
      hp: Math.round(computed.maxHp * bossHpMult),
      maxHp: Math.round(computed.maxHp * bossHpMult),
      shield: 0,
      mana: computed.startMana,
      maxMana: computed.maxMana,
      computedAd: computed.ad,
      computedAp: computed.ap,
      computedAs: computed.as,
      computedArmor: computed.armor,
      computedMr: computed.mr,
      computedRange: computed.attackRange,
      computedCritChance: computed.critChance,
      computedCritMult: computed.critMultiplier,
      computedOmnivamp: computed.omnivamp,
      computedDamageAmp: computed.damageAmp,
      computedDurability: computed.durability,
      computedSkillCanCrit: computed.skillCanCrit,
      zhonyasTriggered: false,
      zhonyasStasisTimer: 0,
      edgeOfNightTriggered: false,
      edgeOfNightInvulnTimer: 0,
      steraksTriggered: false,
      manazaneTriggered: false,
      shredTimer: 0,
      burnTimer: 0,
      burnTickAccum: 0,
      brambleCooldown: 0,
      redemptionAccum: 0,
      archangelAccum: 0,
      guinsooStacks: 0,
      btShieldTriggered: false,
      qssTimer: computed.passives.has('quicksilver_cc') ? 14 : 0,
      alive: true,
      animState: 'idle',
      attackCooldown: 0.25,
      castLockTimer: 0,
      manaLockTimer: 0,
      castWindup: null,
      slowTimer: 0,
      slowFactor: 0,
      stunTimer: 0,
      knockup: null,
      ragnarokTimer: 0,
      untargetableTimer: 0,
      deathMark: null,
      deathLotusTimer: 0,
      deathLotusTickTimer: 0,
      targetUid: null,
      damageDealt: 0,
      physDamageDealt: 0,
      magicDamageDealt: 0,
      trueDamageDealt: 0,
      damageTaken: 0,
      healingDone: 0,
      kills: 0,
      jumping: null,
      hasPerformedOpeningJump: false,
    };

    const entity: UnitEntity = {
      state,
      view,
      initialHex: { ...hex },
      initialBenchSlot: benchSlot,
      passives: computed.passives,
      hitFlashTimer: 0,
      currentAnim: 'idle',
      isBoss,
      bossScale,
      bossTitle,
    };
    const origPlayAnim = view.playAnim.bind(view);
    view.playAnim = (animState, speedRatio, forceRestart) => {
      entity.currentAnim = animState;
      origPlayAnim(animState, speedRatio, forceRestart);
    };
    return entity;
  }

  private getPlayerBoardUnits(): UnitEntity[] {
    return this.units.filter((u) => u.state.team === 'player' && u.state.benchSlot === null);
  }

  /** Board units that consume population slots (excludes 0-pop Trait Persistent Summons like Piltover T-Hex!) */
  private getPlayerPopulationUnits(): UnitEntity[] {
    return this.units.filter(
      (u) =>
        u.state.team === 'player' &&
        u.state.benchSlot === null &&
        u.state.summonKind !== 'trait_persistent' &&
        u.state.summonKind !== 'spell_temp' &&
        u.state.summonKind !== 'trait_combat_boss',
    );
  }

  private getFirstFreeBenchSlot(): number | null {
    const used = new Set(
      this.units
        .filter((u) => u.state.team === 'player' && u.state.benchSlot !== null)
        .map((u) => u.state.benchSlot as number),
    );
    for (let i = 0; i < BENCH_SLOTS; i++) {
      if (!used.has(i)) return i;
    }
    return null;
  }

  private getTacticianItemBonusTeamSize(): number {
    let bonus = 0;
    for (const id of this.itemInventory) {
      bonus += ITEM_DEFINITIONS[id]?.grantsTeamSize ?? 0;
    }
    for (const u of this.units) {
      if (u.state.team !== 'player' || u.state.summonKind) continue;
      for (const id of u.state.items) {
        bonus += ITEM_DEFINITIONS[id]?.grantsTeamSize ?? 0;
      }
    }
    return bonus;
  }

  private getMaxPlayerBoardCount(): number {
    return Math.min(
      13,
      this.economy.level + this.augmentMod.bonusPopulation + this.getTacticianItemBonusTeamSize(),
    );
  }

  private getEffectiveShopLevel(): number {
    return Math.min(10, Math.max(1, this.economy.level + this.augmentMod.shopOddsLevelOffset));
  }

  private getPlayerInterestGold(): number {
    const cap = 5 + this.augmentMod.bonusMaxInterest;
    return Math.min(cap, Math.max(0, Math.floor(this.economy.gold / 10)));
  }

  private addPlayerBonusXp(amount: number): boolean {
    if (amount <= 0) return false;
    let leveledUp = false;
    this.economy.xp += amount;
    while (this.economy.level < 10) {
      const req = XP_TO_NEXT_LEVEL[this.economy.level] ?? 0;
      if (req <= 0 || this.economy.xp < req) break;
      this.economy.xp -= req;
      this.economy.level++;
      leveledUp = true;
    }
    return leveledUp;
  }

  private recomputeAllUnitStats(): void {
    const playerBoard = this.getPlayerBoardUnits();
    const enemyBoard = this.units.filter((u) => u.state.team === 'enemy' && u.state.benchSlot === null);

    const extractEmblemTraits = (items: ItemId[]) =>
      items
        .map((id) => ITEM_DEFINITIONS[id]?.grantsTrait)
        .filter((t): t is import('../shared/data/synergies').TraitId => Boolean(t));

    this.activeSynergies = evaluateSynergies(
      playerBoard.map((u) => ({
        configId: u.state.config.id,
        traits: u.state.config.traits,
        emblemTraits: extractEmblemTraits(u.state.items),
      })),
    );
    const enemySynergies = evaluateSynergies(
      enemyBoard.map((u) => ({
        configId: u.state.config.id,
        traits: u.state.config.traits,
        emblemTraits: extractEmblemTraits(u.state.items),
      })),
    );

    const activePlayerTraitCount = this.activeSynergies.filter((s) => s.style !== 'inactive').length;
    const mod = this.augmentMod;

    for (const u of this.units) {
      // Strict Thief's Gloves Exclusivity Invariant: a hero wearing Thief's Gloves can NEVER hold any other permanent item!
      if (u.state.items.includes('thiefs_gloves') && u.state.items.length > 1) {
        const extras = u.state.items.filter((id) => id !== 'thiefs_gloves');
        u.state.items = ['thiefs_gloves'];
        if (this.isLocalOwnedUnit(u)) {
          for (const ex of extras) {
            this.addItemToInventory(ex);
          }
        }
      }
      if (!u.state.items.includes('thiefs_gloves') && u.state.temporaryItems.length > 0) {
        u.state.temporaryItems = [];
      } else if (u.state.temporaryItems.includes('thiefs_gloves')) {
        u.state.temporaryItems = u.state.temporaryItems.filter((id) => id !== 'thiefs_gloves');
      }
      const syn = u.state.team === 'player' ? this.activeSynergies : enemySynergies;
      const effectiveItems =
        u.state.temporaryItems.length > 0
          ? [...u.state.items, ...u.state.temporaryItems]
          : u.state.items;
      const c = computeUnitStats(u.state.config, u.state.star, effectiveItems, syn);

      let maxHp = u.isBoss ? Math.round(c.maxHp * 1.45) : c.maxHp;
      let ad = c.ad;
      let ap = c.ap;
      let as = c.as;
      let critChance = c.critChance;
      let critMult = c.critMultiplier;
      let omnivamp = c.omnivamp;
      let damageAmp = c.damageAmp;
      let armor = c.armor;
      let mr = c.mr;

      // Apply Player Hextech Augment Stat Modifiers (respecting canonical Red PvP flip!)
      const localTeam: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
      if (u.state.team === localTeam) {
        if (mod.teamFlatHp > 0) maxHp += mod.teamFlatHp;
        if (mod.teamFlatAd > 0) ad += mod.teamFlatAd;
        if (mod.teamFlatAp > 0) ap += mod.teamFlatAp;
        if (mod.teamFlatArmorMr > 0) {
          armor += mod.teamFlatArmorMr;
          mr += mod.teamFlatArmorMr;
        }
        if (mod.teamAsBonus > 0) as = Number((as * (1 + mod.teamAsBonus)).toFixed(2));
        if (mod.teamDamageAmp > 0) damageAmp += mod.teamDamageAmp;
        if (mod.cyberHpBonus > 0 && u.state.items.length > 0) {
          maxHp += mod.cyberHpBonus;
          ad += mod.cyberAdBonus;
        }
        if (mod.featherweightAsBonus > 0 && u.state.config.cost <= 2) {
          as = Number((as * (1 + mod.featherweightAsBonus)).toFixed(2));
        }
        if (mod.standUnitedPerTrait > 0 && activePlayerTraitCount > 0) {
          ad += activePlayerTraitCount * mod.standUnitedPerTrait;
          ap += activePlayerTraitCount * mod.standUnitedPerTrait;
        }
        omnivamp += mod.teamOmnivampBonus;
        critChance = Math.min(1.0, critChance + mod.teamCritChanceBonus);
        critMult += mod.teamCritMultBonus;
        // Authentic Noxus Conquest Scaling: each unique defeated PvP rival boosts Noxus HP & AD/AP by +10% (up to +70%)!
        const noxusSyn = this.activeSynergies.find((s) => s.traitId === 'noxus' && s.style !== 'inactive');
        if (
          noxusSyn &&
          this.noxusConqueredIds.size > 0 &&
          getUnitEffectiveTraits(u.state.config.traits, u.state.items).includes('noxus')
        ) {
          const conqStacks = Math.min(7, this.noxusConqueredIds.size);
          maxHp = Math.round(maxHp * (1 + conqStacks * 0.1));
          ad = Math.round(ad * (1 + conqStacks * 0.1));
          ap += conqStacks * 10;
        }
        // Permanent Shurima Round-Growth Scaling: +35 HP & +3% AS per PvP round (capped at 12 stacks = +420 HP / +36% AS)
        const shurimaSyn = this.activeSynergies.find((s) => s.traitId === 'shurima' && s.style !== 'inactive');
        if (
          shurimaSyn &&
          this.shurimaPvpRounds > 0 &&
          getUnitEffectiveTraits(u.state.config.traits, u.state.items).includes('shurima')
        ) {
          const sStacks = Math.min(12, this.shurimaPvpRounds);
          maxHp += sStacks * 35;
          as = Math.min(5.0, Number((as * (1 + sStacks * 0.03)).toFixed(2)));
        }
        // Permanent Champion Kill-Growth Scaling (Nasus +18HP/+3AD, Veigar +3AP, Aatrox/Darius/Kaisa/Kayn +10HP/+2AD, strictly capped!)
        const growth = this.heroPermanentGrowth.get(u.state.config.id);
        if (growth) {
          maxHp += growth.hp;
          ad += growth.ad;
          ap += growth.ap;
        }
      }

      u.state.maxHp = maxHp;
      if (this.phase === 'prep') {
        u.state.hp = maxHp;
        u.state.mana = Math.min(
          c.maxMana,
          c.startMana + (u.state.team === localTeam ? mod.teamStartMana : 0),
        );
      } else {
        u.state.hp = Math.min(u.state.hp, maxHp);
      }
      u.state.maxMana = c.maxMana;
      u.state.computedAd = ad;
      u.state.computedAp = ap;
      u.state.computedAs = as;
      u.state.computedArmor = armor;
      u.state.computedMr = mr;
      u.state.computedRange = c.attackRange;
      u.state.computedCritChance = critChance;
      u.state.computedCritMult = critMult;
      u.state.computedOmnivamp = omnivamp;
      u.state.computedDamageAmp = damageAmp;
      u.state.computedDurability = c.durability;
      u.state.computedSkillCanCrit =
        c.skillCanCrit || (u.state.team === localTeam && mod.teamCritChanceBonus >= 0.25);
      u.passives = c.passives;
      u.view.setStarVisual(u.state.star, u.state.config.role, u.state.config.cost);
    }

    if (this.battleMode === 'tftMatch') {
      this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
      // Authentic TFT Trait Persistent Equipable Summon (#7 Archetype 2):
      // Piltover (2/3) spawns/evolves the 0-population Hextech Mech T-Hex on board,
      // and cleanly despawns it + returns all equipped items if Piltover drops below 2!
      if (this.phase === 'prep' && !this.spectatorMode) {
        void this.syncPiltoverTHexSummon();
      }
    }
    // Push board AND bench changes immediately during BOTH Prep & Combat so scouting players see newly bought bench heroes in <200ms!
    if (this.onlineMatchId) {
      this.scheduleRealtimeSync();
    }
  }

  private async syncPiltoverTHexSummon(): Promise<void> {
    if (this.disposed || this.thexSyncBusy || this.phase !== 'prep') return;
    const piltoverSyn = this.activeSynergies.find((s) => s.traitId === 'piltover' && s.bonus?.piltoverThexTier);
    const desiredTier = piltoverSyn?.bonus?.piltoverThexTier ?? 0;
    const existing = this.units.find(
      (u) => u.state.team === 'player' && u.state.summonKind === 'trait_persistent' && u.state.config.id === 'summon_thex',
    );

    if (desiredTier === 0) {
      if (!existing) return;
      const idx = this.units.indexOf(existing);
      if (idx !== -1) this.units.splice(idx, 1);
      const returnedItems = existing.state.items.length;
      for (const it of existing.state.items) {
        this.addItemToInventory(it);
      }
      this.unitBarElements.delete(existing.state.uid);
      existing.view.dispose();
      this.callbacks.onSkillBanner(
        `🦖 机巧城邦羁绊失效，机巧星穹巨龙已自动退场${returnedItems > 0 ? `（${returnedItems}件装备已无损退回装备栏）` : ''}！`,
      );
      this.pushLog(`🦖 机巧城邦羁绊取消，机巧星穹巨龙退场并归还 ${returnedItems} 件装备`);
      this.emitHudSnapshot();
      return;
    }

    const targetStar: 1 | 2 | 3 =
      desiredTier >= 3 || (desiredTier === 2 && this.piltoverLossStacks >= 2) ? 3 : desiredTier === 2 ? 2 : 1;

    if (existing) {
      if (existing.state.star !== targetStar) {
        existing.state.star = targetStar;
        existing.view.setStarVisual(targetStar, 'tank');
        this.vfx.spawnShieldSlam(existing.view.root.position);
        this.sound.playVictoryFanfare(true);
        this.callbacks.onSkillBanner(`🦖 【机巧城邦】机巧星穹巨龙进化至 ${targetStar}★ 终极战甲形态！`);
        this.recomputeAllUnitStats();
        this.emitHudSnapshot();
      }
      return;
    }

    const cfg = UNIT_CONFIG_MAP['summon_thex'];
    if (!cfg) return;
    this.thexSyncBusy = true;
    try {
      const freeHex = this.findNearestFreeHex({ col: 3, row: 4 }, undefined, 4);
      const spawned = await this.spawnUnit(`sum_thex_${this.nextUidCounter++}`, cfg, freeHex, {
        team: 'player',
        star: targetStar,
        benchSlot: null,
      });
      if (!spawned || this.disposed || this.phase !== 'prep') {
        spawned?.view.dispose();
        return;
      }
      spawned.state.summonKind = 'trait_persistent';
      spawned.state.cannotSell = true;
      spawned.state.cannotEquipItems = false;
      this.units.push(spawned);
      this.vfx.spawnShieldSlam(spawned.view.root.position);
      this.sound.playVictoryFanfare(true);
      this.callbacks.onSkillBanner(
        `🦖 【机巧城邦】常驻召唤 ${targetStar}★【机巧星穹巨龙 T-Hex】（0人口·可穿装备·不可出售）！`,
      );
      this.pushLog(`🦖 激活机巧城邦羁绊，常驻召唤 ${targetStar}★ 机巧星穹巨龙入驻棋盘（不占人口且可穿戴装备）！`);
      this.recomputeAllUnitStats();
      this.scheduleRealtimeSync();
      this.emitHudSnapshot();
    } finally {
      this.thexSyncBusy = false;
    }
  }

  /**
   * Cleanly despawns existing temporary summons owned by a specific caster (or matching configId on team)
   * BEFORE spawning a replacement, ensuring unique summons (e.g., Annie's Tibbers, Voidling, Sand Soldiers).
   */
  private despawnExistingSummons(team: 'player' | 'enemy', configId: string, ownerUid?: string): void {
    const toRemove = this.units.filter(
      (u) =>
        u.state.team === team &&
        u.state.config.id === configId &&
        (ownerUid ? u.state.summonOwnerUid === ownerUid : u.state.summonKind === 'spell_temp' || u.state.summonKind === 'trait_combat_boss'),
    );
    if (toRemove.length === 0) return;
    for (const old of toRemove) {
      if (old.state.alive) {
        this.vfx.spawnCastBurst(old.view.root.position, 'frost');
      }
      old.state.alive = false;
      old.state.hp = 0;
      old.view.dispose();
    }
    const removeSet = new Set(toRemove);
    this.units = this.units.filter((u) => !removeSet.has(u));
  }

  /**
   * Spawns a Spell Temporary Summon (形态一: Tibbers / Voidling / Sand Soldier) or Combat Trait Boss
   * (形态三: 2/3/4 Void Evolving Bosses) mid-combat onto a free nearby hex!
   * Enforces uniqueness: if `replaceExisting` is true (default for spell_temp), any previous summon
   * of the same caster/config disappears cleanly BEFORE the new one appears.
   */
  private spawnMidCombatSummon(
    team: 'player' | 'enemy',
    configId: string,
    nearHex: HexCoord,
    star: 1 | 2 | 3,
    kind: 'spell_temp' | 'trait_combat_boss',
    durationSeconds?: number,
    onArrived?: (u: UnitEntity) => void,
    ownerUid?: string,
    replaceExisting = true,
  ): void {
    const cfg = UNIT_CONFIG_MAP[configId];
    if (!cfg || this.phase !== 'combat' || this.disposed) return;

    // Unique summon rule: despawn old summon of this caster/config BEFORE spawning the new one!
    if (replaceExisting) {
      this.despawnExistingSummons(team, configId, ownerUid);
    }

    const existingTempCount = this.units.filter(
      (u) => u.state.team === team && u.state.alive && u.state.summonKind === 'spell_temp',
    ).length;
    const tempCap = configId === 'summon_sand_soldier' ? 6 : 3;
    if (kind === 'spell_temp' && existingTempCount >= tempCap) return;

    const freeHex = this.findNearestFreeHex(nearHex);
    void this.spawnUnit(`sum_${kind}_${this.nextUidCounter++}`, cfg, freeHex, {
      team,
      star,
      benchSlot: null,
      isBoss: kind === 'trait_combat_boss' && star >= 2,
      bossScale: kind === 'trait_combat_boss' ? (star === 3 ? 1.25 : star === 2 ? 1.1 : 1.0) : 1.0,
    }).then((ent) => {
      if (!ent || this.disposed || this.phase !== 'combat') {
        ent?.view.dispose();
        return;
      }
      // Double-check uniqueness in case two async spawns raced
      if (replaceExisting && ownerUid) {
        this.despawnExistingSummons(team, configId, ownerUid);
      }
      ent.state.summonKind = kind;
      ent.state.summonOwnerUid = ownerUid;
      ent.state.cannotEquipItems = true;
      ent.state.cannotSell = true;
      if (kind === 'spell_temp') {
        // Skip dynamic shadow-casting on short-lived spell summons to boost late-game teamfight FPS (#2)!
        for (const m of ent.view.modelRoot.getChildMeshes(false)) {
          this.arena.shadowGenerator.removeShadowCaster(m);
        }
      }
      if (durationSeconds && durationSeconds > 0) {
        ent.state.summonExpiresTimer = durationSeconds;
      }
      this.units.push(ent);
      this.vfx.spawnCastBurst(ent.view.root.position, kind === 'trait_combat_boss' ? 'crimson' : 'gold');
      onArrived?.(ent);
      this.emitHudSnapshot();
    });
  }

  public async rebuildBoardUnits(mode: BattleMode): Promise<void> {
    const gen = ++this.loadGeneration;
    this.clearRoomLegends();
    this.lobbyShowcaseActive = false;
    this.sound.setBgmScene('match');
    this.battleMode = mode;
    this.carousel.stopAndCleanup();
    this.lobbySanctuary.setVisible(false);
    this.arena.setSkyVisible(true);
    this.arena.setArenaVisible(true);
    this.littleLegend.root.scaling.setAll(0.8);
    this.setCameraPreset(this.cameraPreset);
    // Automatically fly any remaining uncollected ground gold coins into the Little Legend on entering Prep (orbs remain!)
    this.lootOrbs.magnetizeAllGroundCoins();
    this.vfx.clearAll();
    this.pendingHits = [];
    this.draggingUnit = null;
    this.draggingOverSellZone = false;
    this.selectedItemIndex = null;
    for (const u of this.units) {
      u.view.dispose();
    }
    this.units = [];
    this.emitHudSnapshot();

    if (mode === 'tftMatch') {
      // Fresh full 8-Player 《星穹弈境》 Match (1 Human + 7 Smart Bots, Lv.1 random 1-cost starter!)
      // Guarantee the 3D arena chessboard & player heroes are ALWAYS visible entering any non-carousel round!
      this.carousel.stopAndCleanup();
      this.arena.setArenaVisible(true);
      this.setCameraPreset(this.cameraPreset);
      for (const u of this.units) {
        if (u.state.team === 'player') u.view.root.setEnabled(true);
      }
      this.carouselAutoAdvance = false;
      this.lootOrbs.clearAll();
      this.autoCollectOrbs = false;
      this.pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
      this.economy = { gold: 3, level: 1, xp: 0, streak: 0 };
      this.playerHp = STARTING_PLAYER_HP;
      this.roundIndex = 0;
      this.piltoverLossStacks = 0;
      this.noxusConqueredIds.clear();
      this.shurimaPvpRounds = 0;
      this.heroPermanentGrowth.clear();
      this.componentBag.reset();
      this.overtimeActive = false;
      this.lastCountdownBeep = -1;
      this.shopLocked = false;
      this.matchResult = 'playing';
      this.finalPlacement = null;
      this.eloDelta = null;
      this.roundSettled = false;
      this.itemInventory = [];
      this.ownedAugments = [];
      this.augmentMod = aggregateAugmentModifiers([]);
      this.pendingAugmentTier = null;
      this.pendingAugmentChoices = null;
      this.magneticRemovers = 1; // Start with 1 Magnetic Remover just like modern 星穹铸铲!
      this.magneticRemoverArmed = false;
      this.itemReforgers = 1; // Start with 1 Item Reforger (重铸器)!
      this.championDuplicators = 0;
      this.lesserDuplicators = 1; // Start with 1 Lesser Champion Duplicator (次级英雄复制器 · 1-3费)!
      this.armedConsumable = null;
      this.pendingAnvil = null;
    this.pendingAnvilQueue = [];
      this.pendingPortals = null;
      this.activePortalId = null;
      this.threeStarBanner = null;
      this.threeStarBannerTimer = 0;
      this.lastRoundReport = [];
      this.littleLegend.setStreakLevel(0);
      this.combatElapsedSeconds = 0;
      this.ascensionTriggered = false;
      this.roundBanner = null;
      this.currentPairings = [];
      this.recentOpponents = {};
      this.roundOutcomeHistory = {};
      this.bots = createInitialBots(this.pool, this.customRoomBots);
      this.currentOpponentBotId = null;
      this.currentOpponentIsGhost = false;
      this.littleLegend.setVisible(true);
      // Authentic TFT/《星穹弈境》 bottom-left corner starting stance beside Bench Slot 0 (matching Figure 3!)
      this.littleLegend.teleportTo(-8.55, -7.15, 0.45);
      this.arena.setInterestOrbs(0, 0);

      // Authentic 《星穹弈境》 start: randomly grant 1 random 1-cost hero to the player!
      const oneCostPool = BUYABLE_CHAMPIONS.filter((c) => c.cost === 1);
      const starterHero =
        oneCostPool[Math.floor(Math.random() * oneCostPool.length)] ?? TANK_CONFIG;
      this.pool.take(starterHero.id, 1);
      this.startingHeroName = starterHero.name;
      if (!this.tryRestoreShopState()) {
      this.shopOffers = this.pool.rollShop(this.economy.level, Math.random, this.getPlayerThreeStarIds());
      this.persistShopState();
    }

      const starterFrontline = starterHero.stats.attackRange <= 1 && !starterHero.jumpsToBackline;
      const starterHex: HexCoord = starterFrontline ? { col: 3, row: 4 } : { col: 3, row: 7 };

      const round = getStageRoundDef(0);
      const spawnPromises: Array<Promise<UnitEntity | null>> = [
        this.spawnUnit(`p_${this.nextUidCounter++}`, starterHero, starterHex, { team: 'player', star: 1 }),
      ];
      for (const e of round.enemies) {
        const cfg = UNIT_CONFIG_MAP[e.configId];
        if (cfg) {
          spawnPromises.push(
            this.spawnUnit(`e_${this.nextUidCounter++}`, cfg, e.hex, {
              team: 'enemy',
              star: e.star,
              items: (e.items as ItemId[]) ?? [],
            }),
          );
        }
      }

      const loaded = await Promise.all(spawnPromises);
      if (this.disposed || gen !== this.loadGeneration) {
        for (const u of loaded) u?.view.dispose();
        return;
      }
      for (const u of loaded) {
        if (u) {
          // Authentic TFT: Hide enemy units during Prep phase; teleport them onto board on Combat Start!
          if (u.state.team === 'enemy') {
            u.view.root.setEnabled(false);
          }
          this.units.push(u);
        }
      }

      this.phase = 'prep';
      this.timerSeconds = round.prepSeconds;
      this.phaseMaxSeconds = round.prepSeconds;
      this.localPhaseEndsAtServerMs = onlineClient.getServerNow() + round.prepSeconds * 1000;
      this.offerOpeningPortals();
      this.arena.setHexVisibilityForPhase('prep');
      this.updateOpponentLittleLegendForCurrentRound();
      // Now back in non-combat Prep Phase: resolve any 3-of-a-kind star merges deferred during combat!
      this.resolveStarMerges();
      this.recomputeAllUnitStats();

      // Trigger Authentic Prep-Start Chase Synergies (Yordle Portal Free Summons & Piltover Hextech Income!)
      await this.triggerPrepRoundSynergies();
      // Never auto-select a hero at match start so ground rings stay hidden until manually selected (#6)!
      this.selectedUnitUid = null;
      this.callbacks.onSkillBanner(
        `🎲 开局随机获得【1★ ${starterHero.name}】！进入 1-2 野怪热身（3轮野怪后开启正式决斗）`,
      );
      this.pushLog(
        `🎲 全员加载完毕！你随机获得初始英雄【1★ ${starterHero.name}】（Lv.1），阶段 ${round.label} 倒计时 ${round.prepSeconds}s 自动开战！`,
      );
      this.emitHudSnapshot();
      return;
    }

    // Quick Sandbox Modes (9v9 / 5v5)
    const specs: Array<{ uid: string; config: UnitConfig; hex: HexCoord; team: 'player' | 'enemy'; star: 1 | 2 | 3 }> =
      mode === 'heroes9v9'
        ? [
            { uid: 'tank_1', config: TANK_CONFIG, hex: { col: 1, row: 4 }, team: 'player', star: 2 },
            { uid: 'warrior_1', config: WARRIOR_CONFIG, hex: { col: 3, row: 4 }, team: 'player', star: 2 },
            { uid: 'lissandra_1', config: LISSANDRA_CONFIG, hex: { col: 5, row: 4 }, team: 'player', star: 2 },
            { uid: 'soraka_1', config: SORAKA_CONFIG, hex: { col: 2, row: 6 }, team: 'player', star: 2 },
            { uid: 'lulu_1', config: LULU_CONFIG, hex: { col: 4, row: 6 }, team: 'player', star: 2 },
            { uid: 'ashe_1', config: ASHE_CONFIG, hex: { col: 0, row: 7 }, team: 'player', star: 2 },
            { uid: 'assassin_1', config: ASSASSIN_CONFIG, hex: { col: 3, row: 7 }, team: 'player', star: 2 },
            { uid: 'jinx_1', config: JINX_CONFIG, hex: { col: 5, row: 7 }, team: 'player', star: 2 },
            { uid: 'mage_1', config: MAGE_CONFIG, hex: { col: 6, row: 7 }, team: 'player', star: 2 },
            { uid: 'enemy_malphite', config: MALPHITE_CONFIG, hex: { col: 1, row: 3 }, team: 'enemy', star: 2 },
            { uid: 'enemy_blitz', config: BLITZCRANK_CONFIG, hex: { col: 2, row: 3 }, team: 'enemy', star: 2 },
            { uid: 'enemy_aatrox', config: AATROX_CONFIG, hex: { col: 4, row: 3 }, team: 'enemy', star: 2 },
            { uid: 'enemy_darius', config: DARIUS_CONFIG, hex: { col: 5, row: 3 }, team: 'enemy', star: 2 },
            { uid: 'enemy_annie', config: ANNIE_CONFIG, hex: { col: 2, row: 1 }, team: 'enemy', star: 2 },
            { uid: 'enemy_sona', config: SONA_CONFIG, hex: { col: 4, row: 1 }, team: 'enemy', star: 2 },
            { uid: 'enemy_varus', config: VARUS_CONFIG, hex: { col: 0, row: 0 }, team: 'enemy', star: 2 },
            { uid: 'enemy_katarina', config: KATARINA_CONFIG, hex: { col: 3, row: 0 }, team: 'enemy', star: 2 },
            { uid: 'enemy_brand', config: BRAND_CONFIG, hex: { col: 6, row: 0 }, team: 'enemy', star: 2 },
          ]
        : [
            { uid: 'tank_1', config: TANK_CONFIG, hex: { col: 2, row: 4 }, team: 'player', star: 2 },
            { uid: 'warrior_1', config: WARRIOR_CONFIG, hex: { col: 4, row: 4 }, team: 'player', star: 2 },
            { uid: 'ashe_1', config: ASHE_CONFIG, hex: { col: 1, row: 7 }, team: 'player', star: 2 },
            { uid: 'assassin_1', config: ASSASSIN_CONFIG, hex: { col: 3, row: 7 }, team: 'player', star: 2 },
            { uid: 'mage_1', config: MAGE_CONFIG, hex: { col: 5, row: 7 }, team: 'player', star: 2 },
            { uid: 'enemy_malphite', config: MALPHITE_CONFIG, hex: { col: 2, row: 3 }, team: 'enemy', star: 2 },
            { uid: 'enemy_darius', config: DARIUS_CONFIG, hex: { col: 4, row: 3 }, team: 'enemy', star: 2 },
            { uid: 'enemy_varus', config: VARUS_CONFIG, hex: { col: 1, row: 0 }, team: 'enemy', star: 2 },
            { uid: 'enemy_katarina', config: KATARINA_CONFIG, hex: { col: 3, row: 0 }, team: 'enemy', star: 2 },
            { uid: 'enemy_brand', config: BRAND_CONFIG, hex: { col: 5, row: 0 }, team: 'enemy', star: 2 },
          ];

    const loaded = await Promise.all(
      specs.map((s) => this.spawnUnit(s.uid, s.config, s.hex, { team: s.team, star: s.star })),
    );
    if (this.disposed || gen !== this.loadGeneration) {
      for (const u of loaded) u?.view.dispose();
      return;
    }

    for (const u of loaded) {
      if (u) this.units.push(u);
    }

    const defaultSel = this.units.find((u) => u.state.uid === 'assassin_1') ?? this.units[0];
    if (defaultSel) {
      this.selectedUnitUid = defaultSel.state.uid;
      defaultSel.view.setSelected(true);
    }

    this.phase = 'prep';
    this.timerSeconds = 30;
    this.arena.setHexVisibilityForPhase('prep');
    this.recomputeAllUnitStats();
    this.pushLog(
      mode === 'heroes9v9'
        ? '⚔️ 9v9（18英雄满人口沙盒）：全职业齐聚自由演示！'
        : '⚔️ 5v5 全英雄沙盒对决已就绪！',
    );
    this.emitHudSnapshot();
  }

  // === M1 TFT Shop, Economy, Merge, Item & Stage Actions ===

  public async buyShopSlot(slotIndex: number): Promise<void> {
    this.sound.unlock();
    if (this.battleMode !== 'tftMatch' || this.matchResult !== 'playing') return;
    const offer = this.shopOffers[slotIndex];
    if (!offer || offer.purchased) return;
    if (this.economy.gold < offer.cost) {
      this.pushLog(`💰 金币不足！购买需要 ${offer.cost} 金币`);
      this.emitHudSnapshot();
      return;
    }

    const config = UNIT_CONFIG_MAP[offer.configId];
    if (!config) return;

    const inCombat = this.phase === 'combat';
    const reqCopies = this.getMergeRequiredCopies();
    const needBeforeBuy = Math.max(1, reqCopies - 1);
    // Authentic TFT + Double Joy rule:
    // - In Prep: full bench (9/9) still allows buying if player owns >= (reqCopies - 1) 1★ copies anywhere for instant merge!
    // - In Combat: full bench still allows buying if player owns >= (reqCopies - 1) 1★ copies ON BENCH!
    const owned1Star = this.units.filter(
      (u) => u.state.team === 'player' && u.state.config.id === config.id && u.state.star === 1,
    );
    const ownedBench1Star = owned1Star.filter((u) => u.state.benchSlot !== null);
    const freeBench = this.getFirstFreeBenchSlot();
    const canInstantMerge = inCombat ? ownedBench1Star.length >= needBeforeBuy : owned1Star.length >= needBeforeBuy;
    if (freeBench === null && !canInstantMerge) {
      this.pushLog(
        inCombat
          ? `⚔️ 备战席已满（9/9）且备战席不足 ${needBeforeBuy} 张同英雄，无法战斗中备战区直接升星！`
          : '📦 备战席已满（9/9）！请先出售英雄或上阵后再购买',
      );
      this.emitHudSnapshot();
      return;
    }

    this.economy.gold -= offer.cost;
    offer.purchased = true;
    this.persistShopState();
    this.pool.take(config.id, 1);

    const slot = freeBench ?? 0;
    const newUnit = await this.spawnUnit(`p_${this.nextUidCounter++}`, config, { col: 0, row: 7 }, {
      team: 'player',
      star: 1,
      benchSlot: slot,
    });
    if (!newUnit || this.disposed) return;

    this.units.push(newUnit);
    this.sound.playFrostHit(false);
    this.pushLog(`🛒 购买了 1★ ${config.name}（-${offer.cost}金）`);
    this.resolveStarMerges();
    this.recomputeAllUnitStats();
    if (inCombat && owned1Star.length >= 2 && ownedBench1Star.length < 2) {
      this.pushLog(`⏳ 场上英雄正参战，${config.name} 已暂存备战席，回合结束后自动完成升星！`);
    }
    this.scheduleRealtimeSync();
    this.emitHudSnapshot();
  }

  private getPlayerThreeStarIds(): Set<string> {
    const ids = new Set<string>();
    for (const u of this.units) {
      if (u.state.team === 'player' && u.state.star === 3) {
        ids.add(u.state.config.id);
      }
    }
    return ids;
  }

  private pruneThreeStarFromCurrentShop(): void {
    const threeStarIds = this.getPlayerThreeStarIds();
    if (threeStarIds.size === 0 || this.shopOffers.length === 0) return;
    const needReplace = this.shopOffers.some((o) => !o.purchased && threeStarIds.has(o.configId));
    if (!needReplace) return;
    const replacementOffers = this.pool.rollShop(this.getEffectiveShopLevel(), Math.random, threeStarIds);
    this.shopOffers = this.shopOffers.map((offer, idx) => {
      if (!offer.purchased && threeStarIds.has(offer.configId)) {
        const rep = replacementOffers[idx] ?? replacementOffers[0];
        if (rep) {
          return { ...rep, slotIndex: offer.slotIndex, purchased: false };
        }
      }
      return offer;
    });
  }

  private refreshThiefsGlovesForAllUnits(onlyIfEmpty = false): void {
    const logs: string[] = [];
    for (const u of this.units) {
      if (!u.state.items.includes('thiefs_gloves')) {
        u.state.temporaryItems = [];
        continue;
      }
      if (onlyIfEmpty && u.state.temporaryItems.length >= 2) continue;
      const lvl = u.state.team === 'player' ? this.economy.level : Math.max(4, this.economy.level);
      const stolen = rollThiefsGlovesItems(lvl, u.state.config.role);
      u.state.temporaryItems = [...stolen];
      if (u.state.team === 'player') {
        const n1 = ITEM_DEFINITIONS[stolen[0]]?.name ?? stolen[0];
        const n2 = ITEM_DEFINITIONS[stolen[1]]?.name ?? stolen[1];
        logs.push(`${u.state.config.name}（${n1} + ${n2}）`);
        this.vfx.spawnCastBurst(u.view.root.position, 'gold');
      }
    }
    if (logs.length > 0) {
      this.recomputeAllUnitStats();
      this.pushLog(`🧤 【窃贼手套】本回合偷取双成装：${logs.join('；')}！`);
    }
  }

  public setDoubleJoyMode(enabled: boolean): void {
    this.doubleJoyMode = enabled;
    this.emitHudSnapshot();
  }

  private getMergeRequiredCopies(): 2 | 3 {
    return this.doubleJoyMode ? 2 : 3;
  }

  private getShopPersistenceKey(): string {
    return `jinbubu_shop_state_v1_${this.localAccountId || 'guest'}`;
  }

  private persistShopState(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      if (this.battleMode !== 'tftMatch' || this.matchResult !== 'playing') return;
      const matchKey = this.onlineMatchId || `local_${this.matchSeed}`;
      const payload = {
        matchKey,
        roundIndex: this.roundIndex,
        locked: this.shopLocked,
        offers: this.shopOffers.map((o) => ({
          configId: o.configId,
          purchased: o.purchased,
        })),
        savedAt: Date.now(),
      };
      window.localStorage.setItem(this.getShopPersistenceKey(), JSON.stringify(payload));
    } catch {
      // ignore quota/private-mode errors
    }
  }

  private tryRestoreShopState(): boolean {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      const raw = window.localStorage.getItem(this.getShopPersistenceKey());
      if (!raw) return false;
      const parsed = JSON.parse(raw) as {
        matchKey?: string;
        roundIndex?: number;
        locked?: boolean;
        offers?: Array<{ configId: string; purchased: boolean }>;
      };
      const matchKey = this.onlineMatchId || `local_${this.matchSeed}`;
      if (
        parsed.matchKey !== matchKey ||
        parsed.roundIndex !== this.roundIndex ||
        !Array.isArray(parsed.offers) ||
        parsed.offers.length === 0
      ) {
        return false;
      }
      const restored: ShopOffer[] = [];
      for (let idx = 0; idx < parsed.offers.length; idx++) {
        const o = parsed.offers[idx];
        const cfg = UNIT_CONFIG_MAP[o.configId];
        if (!cfg || cfg.cost < 1) return false;
        restored.push({
          slotIndex: idx,
          configId: o.configId,
          cost: cfg.cost as 1 | 2 | 3 | 4 | 5,
          purchased: Boolean(o.purchased),
        });
      }
      this.shopOffers = restored;
      this.shopLocked = Boolean(parsed.locked);
      return true;
    } catch {
      return false;
    }
  }

  private resolveStarMerges(): void {
    // Authentic TFT rule (#6): During combat/transition or while Red-side canonical clones are active,
    // ONLY pure-bench merges execute immediately (never disturbing active board combatants or canonical clones!).
    // Outside combat (in Prep), full board+bench merges execute across ALL real player units!
    const benchOnly = this.phase !== 'prep' || this.pvpCanonicalFlip;
    const requiredCopies = this.getMergeRequiredCopies();
    while (true) {
      const playerUnits = this.units.filter((u) => u.state.team === 'player' && !u.isCanonicalClone);
      const merge = findNextStarMerge(
        playerUnits.map((u) => ({
          uid: u.state.uid,
          configId: u.state.config.id,
          star: u.state.star,
          onBench: u.state.benchSlot !== null,
          items: u.state.items,
        })),
        benchOnly,
        requiredCopies,
      );
      if (!merge) break;

      const survivor = this.units.find((u) => u.state.uid === merge.survivorUid);
      if (!survivor) break;
      const survivorPos = survivor.view.root.position.clone().add(new Vector3(0, 1.15, 0));

      for (const cid of merge.consumedUids) {
        const idx = this.units.findIndex((u) => u.state.uid === cid);
        if (idx !== -1) {
          // Converging golden fusion light-beam VFX from each consumed copy into survivor (#32)!
          const fromPos = this.units[idx].view.root.position.clone().add(new Vector3(0, 1.1, 0));
          this.vfx.spawnProjectile({
            kind: 'arcane',
            startPos: fromPos,
            targetPos: survivorPos,
            speed: 22,
            arcHeight: 1.35,
            onArrive: (hitPos) => {
              this.vfx.spawnCastBurst(hitPos, 'gold');
            },
          });
          this.unitBarElements.delete(cid);
          this.units[idx].view.dispose();
          this.units.splice(idx, 1);
        }
      }

      survivor.state.star = merge.newStar;
      survivor.state.items = merge.mergedItems as ItemId[];
      for (const overflow of merge.overflowItems) {
        this.addItemToInventory(overflow as ItemId);
      }
      survivor.view.setStarVisual(merge.newStar, survivor.state.config.role, survivor.state.config.cost);
      this.vfx.spawnShieldSlam(survivor.view.root.position);
      this.sound.playVictoryFanfare(true);
      if (merge.newStar === 3) {
        this.threeStarBanner = {
          heroName: survivor.state.config.name,
          cost: survivor.state.config.cost,
          uid: survivor.state.uid,
        };
        this.threeStarBannerTimer = 4.2;
        this.sound.speakHeroUlt(survivor.state.config.modelKey, { force: true, variant: 1, volume: 1.15 });
        this.callbacks.onQuestEvent?.('reach_3_star', 1);
        this.pruneThreeStarFromCurrentShop();
      } else {
        // Play champion voice strictly on synthesis/star-up (2★ & 3★), NEVER during combat!
        this.sound.speakHeroUlt(survivor.state.config.modelKey, { force: true, variant: 2, volume: 0.96 });
      }
      if (survivor.state.items.includes('thiefs_gloves') && survivor.state.temporaryItems.length < 2) {
        survivor.state.temporaryItems = [
          ...rollThiefsGlovesItems(this.economy.level, survivor.state.config.role),
        ];
      }
      this.callbacks.onSkillBanner(
        merge.newStar === 3
          ? `👑 终极进阶！${survivor.state.config.name} 飞升 ★★★ 传说形态！`
          : `⭐ 合成成功！${survivor.state.config.name} 升至 ${'★'.repeat(merge.newStar)}！`,
      );
      this.pushLog(
        merge.newStar === 3
          ? `👑 3星传说进阶！${survivor.state.config.name} 解锁专属进阶造型与黄金圣光！`
          : `⭐ 3合1升星！${survivor.state.config.name} 晋升为 ${merge.newStar}★！`,
      );
    }
  }

  public rerollShop(): void {
    this.sound.unlock();
    if (this.battleMode !== 'tftMatch' || this.matchResult !== 'playing') return;
    const usedFree = this.freeRerollsRemaining > 0;
    if (!usedFree && this.economy.gold < REROLL_COST) {
      this.pushLog('💰 金币不足 2 金，无法刷新商店');
      this.emitHudSnapshot();
      return;
    }
    if (usedFree) {
      this.freeRerollsRemaining--;
      this.pushLog(`🔄 消耗 1 次免费刷新（剩余免费 ${this.freeRerollsRemaining} 次）！`);
    } else {
      this.economy.gold -= REROLL_COST;
    }
    // Authentic TFT Shop Bad-Luck Protection (#3): unbought cards from the previous shop will not
    // immediately reappear on the very next active reroll (unless pool has no other valid candidates).
    const unboughtIds = new Set(
      this.shopOffers.filter((o) => !o.purchased).map((o) => o.configId),
    );
    this.shopLocked = false;
    this.shopOffers = this.pool.rollShop(
      this.getEffectiveShopLevel(),
      Math.random,
      this.getPlayerThreeStarIds(),
      unboughtIds,
    );
    this.persistShopState();
    // Authentic Golden Ticket / Prismatic Ticket: on EVERY reroll, chance to grant +1 visible Free Reroll!
    if (this.augmentMod.freeRerollChance > 0 && Math.random() < this.augmentMod.freeRerollChance) {
      this.freeRerollsRemaining += 1;
      this.callbacks.onSkillBanner(
        `🎟️【门票】触发！下一次刷新免费（当前免费 ×${this.freeRerollsRemaining}）！`,
      );
      this.pushLog(`🎟️【黄金/炫彩门票】触发！获得 +1 次免费刷新（当前免费 ${this.freeRerollsRemaining} 次）`);
    }
    this.sound.playArrowShoot(true);
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    this.emitHudSnapshot();
  }

  /**
   * One-click Bench Organizer (备战席一键整理):
   * Sorts all bench heroes cleanly left-to-right by Star DESC -> Cost DESC -> Champion ID ASC!
   */
  public sortPlayerBench(): void {
    if (this.battleMode !== 'tftMatch' || this.spectatorMode || this.scoutTargetId) return;
    const benchUnits = this.units
      .filter((u) => u.state.team === 'player' && u.state.benchSlot !== null)
      .sort(
        (a, b) =>
          b.state.star - a.state.star ||
          b.state.config.cost - a.state.config.cost ||
          a.state.config.id.localeCompare(b.state.config.id),
      );
    if (benchUnits.length <= 1) return;
    benchUnits.forEach((u, idx) => {
      u.state.benchSlot = idx;
      u.initialBenchSlot = idx;
      const worldPos = getBenchSlotWorld(idx);
      u.state.worldX = worldPos.x;
      u.state.worldZ = worldPos.z;
      u.view.root.position.set(worldPos.x, 0.06, worldPos.z);
    });
    this.sound.playArrowShoot(true);
    this.pushLog('🗂️ 已一键整理备战席（按星级/费用从左到右排列）！');
    if (this.onlineMatchId) {
      this.scheduleRealtimeSync();
    }
    this.emitHudSnapshot();
  }

  public toggleShopLock(): void {
    this.shopLocked = !this.shopLocked;
    this.persistShopState();
    this.emitHudSnapshot();
  }

  /**
   * Shift+F Fast Level-Up: repeatedly buys 4-gold XP packets until either leveled up once or out of gold!
   */
  public buyXpToNextLevel(): void {
    this.sound.unlock();
    if (this.battleMode !== 'tftMatch' || this.matchResult !== 'playing') return;
    const startLevel = this.economy.level;
    if (startLevel >= 10) return;
    let boughtAny = false;
    let leveled = false;
    while (this.economy.level === startLevel && this.economy.gold >= 4) {
      const res = buyXp(this.economy);
      if (!res.ok) break;
      boughtAny = true;
      const extraLvl = this.augmentMod.bonusXpPerBuy > 0 ? this.addPlayerBonusXp(this.augmentMod.bonusXpPerBuy) : false;
      if (res.leveledUp || extraLvl) {
        leveled = true;
        break;
      }
    }
    if (!boughtAny) {
      this.pushLog('💰 金币不足 4 金，无法快速升级');
      this.emitHudSnapshot();
      return;
    }
    if (leveled) {
      this.sound.playVictoryFanfare(true);
      this.callbacks.onSkillBanner(
        `🚀 极速升级成功！当前 Lv.${this.economy.level}（可上阵 ${this.getMaxPlayerBoardCount()} 人）`,
      );
      this.pushLog(`🚀 Shift+F 一键升级至 Lv.${this.economy.level}！可上阵人口提升至 ${this.getMaxPlayerBoardCount()}`);
    } else {
      this.sound.playFrostHit(false);
    }
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    this.emitHudSnapshot();
  }

  public buyPlayerXp(): void {
    this.sound.unlock();
    if (this.battleMode !== 'tftMatch' || this.matchResult !== 'playing') return;
    const res = buyXp(this.economy);
    if (!res.ok) {
      this.pushLog('💰 金币不足 4 金或已满 10 级');
      this.emitHudSnapshot();
      return;
    }
    const extraLvl = this.augmentMod.bonusXpPerBuy > 0 ? this.addPlayerBonusXp(this.augmentMod.bonusXpPerBuy) : false;
    if (res.leveledUp || extraLvl) {
      this.sound.playVictoryFanfare(true);
      this.callbacks.onSkillBanner(
        `⬆️ 升级成功！当前 Lv.${this.economy.level}（可上阵 ${this.getMaxPlayerBoardCount()} 人）`,
      );
      this.pushLog(`⬆️ 升级至 Lv.${this.economy.level}！可上阵人口提升至 ${this.getMaxPlayerBoardCount()}`);
    } else {
      this.sound.playFrostHit(false);
    }
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    this.emitHudSnapshot();
  }

  // === Hextech Augments (星穹秘仪符文 2-1 / 3-2 / 4-2) ===

  private offerAugmentsForTier(tier: AugmentTier): void {
    const picks = rollAugmentChoices(tier, this.ownedAugments, [], 3);
    this.pendingAugmentTier = tier;
    this.pendingAugmentChoices = picks.map((p) => ({ id: p.id, rerolled: false }));
    this.seenAugmentIdsThisOffer = new Set(picks.map((p) => p.id));
    this.sound.playVictoryFanfare(true);
    this.callbacks.onSkillBanner(
      tier === 'prismatic'
        ? '✨ 炫彩棱彩星穹秘仪降临！请三选一！'
        : tier === 'gold'
          ? '🌟 黄金星穹秘仪降临！请三选一！'
          : '🔷 白银星穹秘仪降临！请三选一！',
    );
    this.emitHudSnapshot();
  }

  public rerollAugmentSlot(slotIndex: number): void {
    if (!this.pendingAugmentChoices || !this.pendingAugmentTier) return;
    const cur = this.pendingAugmentChoices[slotIndex];
    if (!cur || cur.rerolled) return;

    // Exclude ALL augments already seen or rerolled away during this augment offer so rejected augments NEVER reappear!
    const currentIds = this.pendingAugmentChoices.map((c) => c.id);
    for (const cid of currentIds) this.seenAugmentIdsThisOffer.add(cid);
    let [replacement] = rollAugmentChoices(
      this.pendingAugmentTier,
      this.ownedAugments,
      [...this.seenAugmentIdsThisOffer],
      1,
    );
    if (!replacement) {
      [replacement] = rollAugmentChoices(this.pendingAugmentTier, this.ownedAugments, currentIds, 1);
    }
    if (!replacement) return;

    this.seenAugmentIdsThisOffer.add(replacement.id);
    this.pendingAugmentChoices[slotIndex] = { id: replacement.id, rerolled: true };
    this.sound.playArrowShoot(true);
    this.emitHudSnapshot();
  }

  public pickAugment(slotIndex: number): void {
    if (!this.pendingAugmentChoices) return;
    const chosen = this.pendingAugmentChoices[slotIndex];
    if (!chosen) return;
    const def = AUGMENT_DEFINITIONS[chosen.id];
    if (!def) return;

    this.ownedAugments.push(def.id);
    this.augmentMod = aggregateAugmentModifiers(this.ownedAugments);
    this.pendingAugmentChoices = null;
    this.pendingAugmentTier = null;
    this.seenAugmentIdsThisOffer.clear();

    const grantSummaries: string[] = [];
    if (def.immediateGold) {
      this.economy.gold += def.immediateGold;
      grantSummaries.push(`+${def.immediateGold} 金币`);
    }
    if (def.immediateXp) {
      this.addPlayerBonusXp(def.immediateXp);
      grantSummaries.push(`+${def.immediateXp} 经验`);
    }
    if (def.immediatePlayerHp) {
      this.playerHp += def.immediatePlayerHp;
      this.pendingHealDelta += def.immediatePlayerHp;
      grantSummaries.push(`+${def.immediatePlayerHp} 生命`);
      this.scheduleRealtimeSync();
    }
    if (def.freeRerollsPerRound) {
      this.freeRerollsRemaining += def.freeRerollsPerRound;
      grantSummaries.push(`+${def.freeRerollsPerRound} 免费刷新`);
    }
    if (def.immediateItems && def.immediateItems.length > 0) {
      for (const it of def.immediateItems) {
        this.addItemToInventory(it);
        grantSummaries.push(`+1 ${ITEM_DEFINITIONS[it]?.name ?? it}`);
      }
    }
    if (def.immediateComponents) {
      for (let i = 0; i < def.immediateComponents; i++) {
        this.addItemToInventory(this.componentBag.draw());
      }
      grantSummaries.push(`+${def.immediateComponents} 散件`);
    }
    if (def.immediateCompletedItems) {
      if (def.immediateCompletedItems === 1) {
        this.offerItemAnvil('completed');
      } else {
        for (let i = 0; i < def.immediateCompletedItems; i++) {
          this.addItemToInventory(randomCombinedItem());
        }
      }
      grantSummaries.push(`+${def.immediateCompletedItems} 成装`);
    }
    if (def.immediateArtifacts) {
      this.offerItemAnvil('artifact');
      for (let i = 1; i < def.immediateArtifacts; i++) {
        this.addItemToInventory(randomArtifactItem());
      }
      grantSummaries.push(`+${def.immediateArtifacts} 星锻神器`);
    }
    if (def.immediateRadiants) {
      this.offerItemAnvil('radiant');
      for (let i = 1; i < def.immediateRadiants; i++) {
        this.addItemToInventory(randomRadiantItem());
      }
      grantSummaries.push(`+${def.immediateRadiants} 光明武器`);
    }
    if (def.immediateEmblemTomes) {
      const activeOrigins = this.activeSynergies
        .filter((s) => s.count >= 1)
        .map((s) => s.traitId);
      for (let i = 1; i < def.immediateEmblemTomes; i++) {
        this.addItemToInventory(randomEmblemItem(activeOrigins));
      }
      this.offerItemAnvil('emblem');
      grantSummaries.push(`+${def.immediateEmblemTomes} 阵营纹章`);
    }
    if (def.immediateDuplicators) {
      this.championDuplicators += def.immediateDuplicators;
      grantSummaries.push(`+${def.immediateDuplicators} 英雄复制器`);
    }
    if (def.immediateLesserDuplicators) {
      this.lesserDuplicators = (this.lesserDuplicators ?? 0) + def.immediateLesserDuplicators;
      grantSummaries.push(`+${def.immediateLesserDuplicators} 次级英雄复制器`);
    }

    this.vfx.spawnShieldSlam(this.littleLegend.getPosition());
    this.sound.playVictoryFanfare(true);
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    this.recomputeAllUnitStats();
    const rewardSuffix = grantSummaries.length > 0 ? `（已立即发放：${grantSummaries.join('、')}）` : '';
    this.callbacks.onSkillBanner(`💠 已选择星穹秘仪：【${def.icon} ${def.name}】${rewardSuffix}`);
    this.pushLog(`💠 获得星穹秘仪【${def.icon}${def.name}】${rewardSuffix}：${def.description}`);
    if (this.onlineMatchId) {
      this.scheduleRealtimeSync();
    }
    this.emitHudSnapshot();
  }

  // === Consumables (装备拆卸器 / 装备重铸器 / 英雄复制器) + 3-Choice Anvils + Opening Portals ===

  public getAudioSettings(): AudioSettingsState {
    return this.sound.getSettings();
  }

  public setMasterVolume(vol: number): void {
    this.sound.setMasterVolume(vol);
  }

  public setBgmEnabled(enabled: boolean): void {
    this.sound.setBgmEnabled(enabled);
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.sound.setVoiceEnabled(enabled);
  }

  public offerOpeningPortals(): void {
    if (this.roundIndex !== 0 || this.activePortalId || this.pendingPortals) return;
    const shuffled = [...STARLIGHT_PORTALS].sort(() => Math.random() - 0.5);
    this.pendingPortals = shuffled.slice(0, 3).map((p) => p.id);
    this.emitHudSnapshot();
  }

  public pickStarlightPortal(portalId: string, fromServer = false): void {
    if (!fromServer && !this.pendingPortals) return;
    if (this.activePortalId) return;
    const portal = STARLIGHT_PORTALS.find((p) => p.id === portalId) ?? STARLIGHT_PORTALS[0];

    // Authentic TFT Multi-Human Weighted Portal Voting (#27):
    // Only defer to server vote aggregation when there are OTHER real humans in the match!
    // When playing solo human + 7 AI bots, apply synchronously in the SAME frame so weapon-granting portals
    // (光明祝福 / 奥恩锻炉 / 纹章盛宴) transition directly into the Weapon Armory WITHOUT closing the modal!
    const hasOtherHumans = this.bots.some((b) => b.isRemoteHuman);
    if (!fromServer && this.serverAuthoritativeClock && this.onlineMatchId && hasOtherHumans) {
      this.localVotedPortalId = portal.id;
      this.pendingPortalVotes[this.localAccountId] = portal.id;
      this.pendingPortals = null;
      this.sound.playFrostHit(false);
      this.callbacks.onSkillBanner(
        `🗳️ 已投票城邦【${portal.icon}${portal.name}】！可先自由买卡布阵，全员投票后同步揭晓…`,
      );
      this.pushLog(`🗳️ 城邦投票：已投给【${portal.icon}${portal.name}】，等待其余真人完成投票`);
      this.scheduleRealtimeSync();
      this.emitHudSnapshot();
      return;
    }

    this.pendingPortals = null;
    this.localVotedPortalId = !fromServer && this.onlineMatchId ? portal.id : null;
    this.activePortalId = portal.id;

    switch (portal.id) {
      case 'ornn_forge_portal':
        this.offerItemAnvil('artifact');
        break;
      case 'duplicator_blessing':
        this.championDuplicators += 1;
        this.itemReforgers += 1;
        break;
      case 'golden_windfall':
        this.economy.gold += 10;
        this.addItemToInventory(this.componentBag.draw());
        break;
      case 'radiant_blessing':
        this.offerItemAnvil('radiant');
        break;
      case 'scuttle_puddle':
        this.addItemToInventory(this.componentBag.draw());
        this.addItemToInventory(this.componentBag.draw());
        this.economy.gold += 6;
        break;
      case 'tactician_vitality':
        this.playerHp = Math.max(this.playerHp, 115);
        this.pendingPortalBonusHp = 15;
        this.magneticRemovers += 1;
        this.scheduleRealtimeSync();
        break;
      case 'emblem_feast':
        this.economy.gold += 6;
        this.offerItemAnvil('emblem');
        break;
    }

    this.vfx.spawnShieldSlam(this.littleLegend.getPosition());
    this.sound.playVictoryFanfare(true);
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    this.callbacks.onSkillBanner(`🌌 星穹奇遇激活：【${portal.icon} ${portal.name}】(${portal.effectSummary})`);
    this.pushLog(`🌌 城邦传送门【${portal.icon}${portal.name}】生效：${portal.effectSummary}`);
    if (!fromServer && this.onlineMatchId) {
      this.scheduleRealtimeSync();
    }
    this.emitHudSnapshot();
  }

  public offerItemAnvil(kind: 'completed' | 'artifact' | 'radiant' | 'emblem'): void {
    // Queue multi-anvil grants (e.g. Radiant Relics = Radiant + Artifact) so NONE are ever lost!
    if (this.pendingAnvil) {
      this.pendingAnvilQueue.push(kind);
      return;
    }
    if (kind === 'emblem') {
      // Smart Tome of Traits (纹章之书): prioritize up to 2 currently active Origins + 2 other random Origin Emblems!
      const activeTraits = new Set(this.activeSynergies.filter((s) => s.count >= 1).map((s) => s.traitId));
      const matching = EMBLEM_ITEMS.filter((id) => {
        const gt = ITEM_DEFINITIONS[id].grantsTrait;
        return gt && activeTraits.has(gt);
      }).sort(() => Math.random() - 0.5);
      const others = EMBLEM_ITEMS.filter((id) => !matching.includes(id)).sort(() => Math.random() - 0.5);
      const options: ItemId[] = [...matching.slice(0, 2), ...others].slice(0, 4);
      this.pendingAnvil = { kind, options };
      this.emitHudSnapshot();
      return;
    }
    const poolIds: ItemId[] =
      kind === 'radiant'
        ? [...RADIANT_ITEMS]
        : kind === 'artifact'
          ? [...ARTIFACT_ITEMS]
          : (Object.keys(ITEM_DEFINITIONS) as ItemId[]).filter(
              (id) => ITEM_DEFINITIONS[id].category === 'combined',
            );
    const shuffled = poolIds.sort(() => Math.random() - 0.5);
    this.pendingAnvil = { kind, options: shuffled.slice(0, 3) };
    this.emitHudSnapshot();
  }

  public pickAnvilOption(optionIndex: number): void {
    if (!this.pendingAnvil) return;
    const chosen = this.pendingAnvil.options[optionIndex] ?? this.pendingAnvil.options[0];
    const kind = this.pendingAnvil.kind;
    this.pendingAnvil = null;
    if (chosen) {
      this.addItemToInventory(chosen);
      const def = ITEM_DEFINITIONS[chosen];
      this.vfx.spawnCastBurst(this.littleLegend.getPosition(), 'gold');
      this.sound.playFrostHit(true);
      const tierTag =
        kind === 'emblem'
          ? '📖纹章之书'
          : kind === 'radiant'
            ? '✨光明武器'
            : kind === 'artifact'
              ? '⚒️星锻神器'
              : '🛡️成装铁砧';
      this.callbacks.onSkillBanner(`${tierTag}锻造完成！获得【${def?.icon ?? ''}${def?.name ?? chosen}】`);
      this.pushLog(`${tierTag}选中【${def?.name ?? chosen}】，已存入装备栏！`);
    }
    // Automatically open next queued Anvil if this Augment granted multiple (e.g., Radiant Relics)!
    if (this.pendingAnvilQueue.length > 0) {
      const nextKind = this.pendingAnvilQueue.shift()!;
      this.offerItemAnvil(nextKind);
      return;
    }
    this.emitHudSnapshot();
  }

  /**
   * Authentic TFT 10-slot Item Bench Cap (#16):
   * Up to 10 items sit in the left item bench; any overflow drops onto the chessboard as a glowing Blue Loot Orb
   * so the player NEVER loses an item!
   */
  private addItemToInventory(item: ItemId): void {
    if (this.itemInventory.length < CombatEngine.ITEM_BENCH_CAP) {
      this.itemInventory.push(item);
      return;
    }
    const llPos = this.littleLegend.getPosition();
    // Spawn a PURE-ITEM overflow orb (0 Gold, exact item) that refuses pickup while item bench is 10/10 full!
    this.lootOrbs.spawnPureItemOrb(item, new Vector3(llPos.x + (Math.random() - 0.5) * 2.4, 1.0, Math.min(4.5, llPos.z + 1.5)));
    const def = ITEM_DEFINITIONS[item];
    this.callbacks.onSkillBanner(
      `📦 装备栏已满（${CombatEngine.ITEM_BENCH_CAP}/${CombatEngine.ITEM_BENCH_CAP}）！溢出的【${def?.shortName ?? item}】已化作装备法球落于棋盘，合装或穿戴后即可拾取！`,
    );
    this.pushLog(`📦 装备栏已满（${CombatEngine.ITEM_BENCH_CAP}/${CombatEngine.ITEM_BENCH_CAP}），溢出装备【${def?.shortName ?? item}】化作纯装备法球落于棋盘！`);
  }

  public toggleConsumable(kind: 'remover' | 'reforger' | 'duplicator' | 'lesser_duplicator'): void {
    const count =
      kind === 'remover'
        ? this.magneticRemovers
        : kind === 'reforger'
          ? this.itemReforgers
          : kind === 'lesser_duplicator'
            ? this.lesserDuplicators
            : this.championDuplicators;
    if (count <= 0) return;
    this.armedConsumable = this.armedConsumable === kind ? null : kind;
    this.magneticRemoverArmed = this.armedConsumable === 'remover';
    if (this.armedConsumable) {
      this.selectedItemIndex = null;
      // Highlight all eligible target ally units on the 3D board & bench (#18)!
      for (const u of this.units) {
        const eligible =
          u.state.team === 'player' &&
          !u.state.summonKind &&
          (this.armedConsumable === 'duplicator'
            ? true
            : this.armedConsumable === 'lesser_duplicator'
              ? u.state.config.cost <= 3
              : u.state.items.length > 0);
        u.view.setSelected(eligible);
      }
    } else {
      for (const u of this.units) {
        u.view.setSelected(u.state.uid === this.selectedUnitUid);
      }
    }
    this.emitHudSnapshot();
  }

  public cancelArmedConsumable(): void {
    if (!this.armedConsumable && !this.magneticRemoverArmed) return;
    this.armedConsumable = null;
    this.magneticRemoverArmed = false;
    for (const u of this.units) {
      u.view.setSelected(u.state.uid === this.selectedUnitUid);
    }
    this.emitHudSnapshot();
  }

  public toggleMagneticRemover(): void {
    this.toggleConsumable('remover');
  }

  public useMagneticRemoverOnUnit(uid: string): boolean {
    if (this.magneticRemovers <= 0) return false;
    const unit = this.units.find((u) => u.state.uid === uid && u.state.team === 'player');
    if (!unit || unit.state.items.length === 0) {
      this.pushLog('⚠️ 该英雄未穿戴装备，无需拆卸');
      this.magneticRemoverArmed = false;
      this.armedConsumable = null;
      this.emitHudSnapshot();
      return false;
    }
    const popped = [...unit.state.items];
    unit.state.items = [];
    unit.state.temporaryItems = [];
    for (const it of popped) this.addItemToInventory(it);
    this.magneticRemovers--;
    this.magneticRemoverArmed = false;
    this.armedConsumable = null;
    this.vfx.spawnCastBurst(unit.view.root.position, 'frost');
    this.sound.playFrostHit(true);
    this.callbacks.onSkillBanner(`🧲 装备拆卸成功！${unit.state.config.name} 的 ${popped.length} 件装备已安全退回装备栏`);
    this.pushLog(`🧲 使用【装备拆卸器】拆下 ${unit.state.config.name} 的 ${popped.length} 件装备`);
    this.recomputeAllUnitStats();
    this.emitHudSnapshot();
    return true;
  }

  public useItemReforgerOnUnit(uid: string): boolean {
    if (this.itemReforgers <= 0) return false;
    const unit = this.units.find((u) => u.state.uid === uid && u.state.team === 'player');
    if (!unit || unit.state.items.length === 0) {
      this.pushLog('⚠️ 该英雄未穿戴装备，无法使用重铸器');
      this.armedConsumable = null;
      this.magneticRemoverArmed = false;
      this.emitHudSnapshot();
      return false;
    }
    const combinedPool = (Object.keys(ITEM_DEFINITIONS) as ItemId[]).filter(
      (id) => ITEM_DEFINITIONS[id].category === 'combined',
    );
    const reforged: ItemId[] = [];
    for (const oldItem of unit.state.items) {
      const cat = ITEM_DEFINITIONS[oldItem]?.category ?? 'component';
      const candidates =
        cat === 'tactician'
          ? TACTICIAN_ITEMS.filter((x) => x !== oldItem)
          : cat === 'special_component'
            ? SPECIAL_COMPONENT_ITEMS.filter((x) => x !== oldItem)
            : cat === 'radiant'
              ? RADIANT_ITEMS.filter((x) => x !== oldItem)
              : cat === 'artifact'
                ? ARTIFACT_ITEMS.filter((x) => x !== oldItem)
                : cat === 'emblem'
                  ? EMBLEM_ITEMS.filter((x) => x !== oldItem)
                  : cat === 'combined'
                    ? combinedPool.filter((x) => x !== oldItem)
                    : BASE_ITEMS.filter((x) => x !== oldItem);
      const nextItem = candidates[Math.floor(Math.random() * candidates.length)] ?? oldItem;
      reforged.push(nextItem);
      this.addItemToInventory(nextItem);
    }
    unit.state.items = [];
    unit.state.temporaryItems = [];
    this.itemReforgers--;
    this.armedConsumable = null;
    this.magneticRemoverArmed = false;
    this.vfx.spawnCastBurst(unit.view.root.position, 'gold');
    this.sound.playVictoryFanfare(true);
    const names = reforged.map((id) => ITEM_DEFINITIONS[id]?.shortName ?? id).join(' / ');
    this.callbacks.onSkillBanner(`🔄 重铸成功！${unit.state.config.name} 的装备已蜕变为【${names}】并入袋！`);
    this.pushLog(`🔄 使用【装备重铸器】将 ${unit.state.config.name} 的装备重铸为：${names}`);
    this.recomputeAllUnitStats();
    this.emitHudSnapshot();
    return true;
  }

  public async useChampionDuplicatorOnUnit(uid: string, isLesser = false): Promise<boolean> {
    if (isLesser ? this.lesserDuplicators <= 0 : this.championDuplicators <= 0) return false;
    const unit = this.units.find((u) => u.state.uid === uid && u.state.team === 'player');
    if (!unit) return false;
    if (unit.state.cannotEquipItems || unit.state.summonKind) {
      this.callbacks.onSkillBanner(`⚠️ 【${unit.state.config.name}】为召唤物，无法使用英雄复制器复制！`);
      this.pushLog(`⚠️ ${unit.state.config.name} 为召唤物，不可复制`);
      this.sound.playStunOrInterrupt();
      this.emitHudSnapshot();
      return false;
    }
    if (isLesser && unit.state.config.cost > 3) {
      this.callbacks.onSkillBanner(`⚠️ 次级英雄复制器仅限 1–3 费英雄！【${unit.state.config.name}】为 ${unit.state.config.cost} 费！`);
      this.pushLog(`⚠️ 次级英雄复制器无法复制 ${unit.state.config.cost} 费英雄 ${unit.state.config.name}（请使用金色英雄复制器）`);
      this.sound.playStunOrInterrupt();
      this.emitHudSnapshot();
      return false;
    }
    const freeBench = this.getFirstFreeBenchSlot();
    const inCombat = this.phase === 'combat';
    const needBeforeCopy = Math.max(1, this.getMergeRequiredCopies() - 1);
    const oneStarCount = this.units.filter(
      (u) =>
        u.state.team === 'player' &&
        u.state.config.id === unit.state.config.id &&
        u.state.star === 1 &&
        (!inCombat || u.state.benchSlot !== null),
    ).length;
    if (freeBench === null && oneStarCount < needBeforeCopy) {
      this.pushLog('📦 备战席已满且无法触发合成升星，无法复制英雄');
      this.cancelArmedConsumable();
      return false;
    }
    // Authentic TFT rule (#19): Champion Duplicator ALWAYS succeeds even if shared pool has 0 copies left!
    if (isLesser) this.lesserDuplicators--;
    else this.championDuplicators--;
    this.armedConsumable = null;
    this.magneticRemoverArmed = false;
    for (const u of this.units) u.view.setSelected(u.state.uid === this.selectedUnitUid);
    const copy = await this.spawnUnit(
      `p_${this.nextUidCounter++}`,
      unit.state.config,
      { col: 0, row: 7 },
      {
        team: 'player',
        star: 1,
        benchSlot: freeBench ?? 0,
      },
    );
    if (copy && !this.disposed) {
      this.units.push(copy);
      this.vfx.spawnCastBurst(unit.view.root.position, isLesser ? 'frost' : 'gold');
      this.sound.playVictoryFanfare(true);
      const dupLabel = isLesser ? '次级英雄复制器' : '英雄复制器';
      this.callbacks.onSkillBanner(`🧬 ${dupLabel}成功！克隆了 1★【${unit.state.config.name}】！`);
      this.pushLog(`🧬 使用【${dupLabel}】复制 1★ ${unit.state.config.name} 到备战席！`);
      this.resolveStarMerges();
      this.recomputeAllUnitStats();
      this.emitHudSnapshot();
      return true;
    }
    return false;
  }

  /**
   * Classic TFT / 《星穹弈境》 'W' Hotkey:
   * Instantly deploys a benched hero onto the board (if population allows) OR recalls a board hero to the bench!
   */
  public toggleDeployHoveredOrSelectedUnit(): void {
    if (this.battleMode !== 'tftMatch' || this.phase !== 'prep' || this.carousel.isActive()) return;
    const candidateUid = this.hoveredUnitUid ?? this.selectedUnitUid;
    if (!candidateUid) return;
    const unit = this.units.find((u) => u.state.uid === candidateUid && u.state.team === 'player');
    if (!unit) return;
    if (unit.state.summonKind) {
      this.callbacks.onSkillBanner('🦖 羁绊召唤物不可撤回备战席（可直接拖拽调整棋盘站位）');
      return;
    }

    if (unit.state.benchSlot !== null) {
      if (this.getPlayerPopulationUnits().length >= this.getMaxPlayerBoardCount()) {
        this.pushLog(`👥 人口已满（${this.getMaxPlayerBoardCount()}/${this.getMaxPlayerBoardCount()}）！无法快捷上阵`);
        this.emitHudSnapshot();
        return;
      }
      const preferRow = unit.state.config.stats.attackRange <= 1 ? 4 : 7;
      const freeHex = this.findNearestFreeHex({ col: 3, row: preferRow }, unit.state.uid, preferRow);
      if (!isPlayerHex(freeHex.row)) return;
      unit.state.benchSlot = null;
      unit.initialBenchSlot = null;
      unit.state.hex = freeHex;
      unit.initialHex = { ...freeHex };
      const pos = hexToWorld(freeHex.col, freeHex.row);
      unit.state.worldX = pos.x;
      unit.state.worldZ = pos.z;
      const prepRot = this.getUnitPrepRotationY(unit.state.team, unit.state.benchSlot);
      unit.state.rotationY = prepRot;
      unit.view.root.position.set(pos.x, 0.06, pos.z);
      unit.view.root.rotation.y = prepRot;
    } else {
      const freeBench = this.getFirstFreeBenchSlot();
      if (freeBench === null) {
        this.pushLog('📦 备战席已满（9/9），无法下场');
        this.emitHudSnapshot();
        return;
      }
      unit.state.benchSlot = freeBench;
      unit.initialBenchSlot = freeBench;
      const pos = getBenchSlotWorld(freeBench);
      unit.state.worldX = pos.x;
      unit.state.worldZ = pos.z;
      unit.state.rotationY = Math.PI;
      unit.view.root.position.set(pos.x, 0.06, pos.z);
      unit.view.root.rotation.y = Math.PI;
    }
    this.sound.playArrowShoot(false);
    this.recomputeAllUnitStats();
    this.emitHudSnapshot();
  }

  /**
   * Smart 1-Click Formation Organizer (📐 一键站位):
   * Places melee/tank units symmetrically across frontline Row 4 and ranged carries/casters on backline Row 7!
   */
  /**
   * Authentic Pro TFT 1-Click Horizontal Board Mirror (#22, Hotkey `M`):
   * Flips all player board heroes horizontally (`col -> 6 - col`) during Prep Phase
   * to counter Assassins / Blitzcrank / Zephyr in a single keystroke!
   */
  public mirrorBoardFormation(): void {
    if (this.battleMode !== 'tftMatch' || this.phase !== 'prep' || this.carousel.isActive() || this.spectatorMode) {
      return;
    }
    const boardUnits = this.getPlayerBoardUnits();
    if (boardUnits.length === 0) return;
    this.sound.unlock();
    for (const u of boardUnits) {
      const mirroredCol = Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - u.state.hex.col));
      u.state.hex = { col: mirroredCol, row: u.state.hex.row };
      u.initialHex = { ...u.state.hex };
      const pos = hexToWorld(mirroredCol, u.state.hex.row);
      u.state.worldX = pos.x;
      u.state.worldZ = pos.z;
      u.view.root.position.set(pos.x, 0.06, pos.z);
      this.vfx.spawnCastBurst(u.view.root.position, 'gold');
    }
    this.sound.playArrowShoot(true);
    this.callbacks.onSkillBanner('🪞 已一键水平镜像全队站位！');
    this.pushLog('🪞 一键左右镜像反转我方棋盘全部英雄站位');
    this.scheduleRealtimeSync();
    this.emitHudSnapshot();
  }

  public autoArrangePlayerBoard(): void {
    if (this.battleMode !== 'tftMatch' || this.phase !== 'prep' || this.carousel.isActive()) return;
    const boardUnits = this.getPlayerBoardUnits();
    if (boardUnits.length === 0) return;

    const frontline = boardUnits
      .filter((u) => u.state.config.stats.attackRange <= 1 && !u.state.config.jumpsToBackline)
      .sort((a, b) => b.state.maxHp - a.state.maxHp);
    const backline = boardUnits
      .filter((u) => u.state.config.stats.attackRange > 1 || u.state.config.jumpsToBackline)
      .sort((a, b) => b.state.star * 10 + b.state.config.cost - (a.state.star * 10 + a.state.config.cost));

    const frontCols = [3, 2, 4, 1, 5, 0, 6];
    const backCols = [0, 6, 1, 5, 2, 4, 3];
    const used = new Set<string>();

    const place = (u: UnitEntity, hex: HexCoord) => {
      used.add(hexKey(hex.col, hex.row));
      u.state.hex = { ...hex };
      u.initialHex = { ...hex };
      const pos = hexToWorld(hex.col, hex.row);
      u.state.worldX = pos.x;
      u.state.worldZ = pos.z;
      const autoRot = this.getUnitPrepRotationY(u.state.team, u.state.benchSlot);
      u.state.rotationY = autoRot;
      u.view.root.position.set(pos.x, 0.06, pos.z);
      u.view.root.rotation.y = autoRot;
    };

    frontline.forEach((u, idx) => {
      const row = idx < 7 ? 4 : 5;
      const col = frontCols[idx % 7];
      place(u, { col, row });
    });

    backline.forEach((u, idx) => {
      const row = idx < 7 ? 7 : 6;
      const col = backCols[idx % 7];
      if (!used.has(hexKey(col, row))) {
        place(u, { col, row });
      } else {
        const free = this.findNearestFreeHex({ col, row: 6 }, u.state.uid, 6);
        place(u, free);
      }
    });

    this.sound.playArrowShoot(true);
    this.callbacks.onSkillBanner('📐 已一键整理黄金阵型（坦克前排承伤 · 核C后排输出）！');
    this.recomputeAllUnitStats();
    this.emitHudSnapshot();
  }

  /**
   * Safely sells unwanted 1★ itemless bench units (NEVER sells 2★/3★, equipped heroes, or planned squad heroes!).
   */
  public sellUnwantedBenchOneStars(protectedConfigIds: string[] = []): number {
    if (this.battleMode !== 'tftMatch' || this.matchResult !== 'playing') return 0;
    const protectSet = new Set(protectedConfigIds);
    const targets = this.units.filter(
      (u) =>
        u.state.team === 'player' &&
        u.state.benchSlot !== null &&
        u.state.star === 1 &&
        u.state.items.length === 0 &&
        !protectSet.has(u.state.config.id),
    );
    if (targets.length === 0) {
      this.pushLog('🧹 备战席没有可安全清理的无装备 1★ 打工卡（已自动保护高星/带装/规划阵容英雄）');
      this.emitHudSnapshot();
      return 0;
    }
    let soldCount = 0;
    for (const t of targets) {
      this.sellUnit(t.state.uid);
      soldCount++;
    }
    this.callbacks.onSkillBanner(`🧹 已安全清理 ${soldCount} 名 1★ 备战席打工卡！`);
    return soldCount;
  }

  public recenterCamera(): void {
    if (this.lobbyShowcaseActive || this.carousel.isActive()) return;
    this.camera.alpha = -Math.PI / 2;
    this.setCameraPreset(this.cameraPreset);
  }

  public sellUnit(uid: string): void {
    if (this.battleMode !== 'tftMatch') return;
    const idx = this.units.findIndex((u) => u.state.uid === uid && u.state.team === 'player');
    if (idx === -1) return;
    const unit = this.units[idx];
    if (unit.state.cannotSell || unit.state.summonKind) {
      this.callbacks.onSkillBanner('🦖 羁绊召唤物不可出售！撤下对应羁绊英雄后将自动退场并无损归还装备');
      this.pushLog(`⚠️ ${unit.state.config.name} 为羁绊召唤物，无法出售（随羁绊失效自动退场）`);
      this.sound.playStunOrInterrupt();
      this.emitHudSnapshot();
      return;
    }
    if (this.phase === 'combat' && unit.state.benchSlot === null) {
      this.pushLog('⚔️ 战斗中无法出售正在参战的场上英雄');
      this.emitHudSnapshot();
      return;
    }

    const mergeCopies = this.getMergeRequiredCopies();
    const refund = getSellValue(unit.state.config.cost, unit.state.star, mergeCopies);
    this.economy.gold += refund;
    this.pool.returnCopies(unit.state.config.id, unit.state.star, mergeCopies);
    const returnedItems = unit.state.items.length;
    for (const item of unit.state.items) {
      this.addItemToInventory(item);
    }
    this.unitBarElements.delete(unit.state.uid);
    unit.view.dispose();
    this.units.splice(idx, 1);
    if (this.selectedUnitUid === uid) {
      this.selectedUnitUid = this.units.find((u) => u.state.team === 'player')?.state.uid ?? null;
    }
    if (this.hoveredUnitUid === uid) {
      this.hoveredUnitUid = null;
    }
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    this.sound.playFrostHit(true);
    this.callbacks.onSkillBanner(
      `💰 出售 ${unit.state.star}★ ${unit.state.config.name}：+${refund} 金币${returnedItems > 0 ? `（${returnedItems}件装备已返还）` : ''}`,
    );
    this.pushLog(
      `💰 出售 ${unit.state.star}★ ${unit.state.config.name}，获得 +${refund} 金币${returnedItems > 0 ? `，返还 ${returnedItems} 件装备` : ''}`,
    );
    this.recomputeAllUnitStats();
    this.emitHudSnapshot();
  }

  /**
   * Authentic TFT / 《星穹弈境》 'E' Hotkey: sells the hovered player unit (or selected player unit).
   */
  private pendingRareSellConfirm: { uid: string; expiresAt: number } | null = null;

  public sellHoveredOrSelectedUnit(): void {
    const candidateUid = this.hoveredUnitUid ?? this.selectedUnitUid;
    if (!candidateUid) return;
    const unit = this.units.find((u) => u.state.uid === candidateUid && u.state.team === 'player');
    if (!unit) return;
    const isHighValueCarry =
      (unit.state.star === 3 && unit.state.config.cost >= 4) ||
      unit.state.items.some((id) => {
        const cat = ITEM_DEFINITIONS[id]?.category;
        return cat === 'tactician' || cat === 'radiant';
      });
    if (isHighValueCarry) {
      const now = performance.now();
      if (
        !this.pendingRareSellConfirm ||
        this.pendingRareSellConfirm.uid !== unit.state.uid ||
        now > this.pendingRareSellConfirm.expiresAt
      ) {
        this.pendingRareSellConfirm = { uid: unit.state.uid, expiresAt: now + 3000 };
        this.sound.playStunOrInterrupt();
        this.callbacks.onSkillBanner(
          `🛡️ 核心主力防误卖保护：3秒内再按一次 E 确认出售【${'★'.repeat(unit.state.star)} ${unit.state.config.name}】！`,
        );
        this.pushLog(
          `🛡️ 触发极品主力防误卖保护（${'★'.repeat(unit.state.star)} ${unit.state.config.name}），3秒内再按一次 E 即可确认出售`,
        );
        this.emitHudSnapshot();
        return;
      }
      this.pendingRareSellConfirm = null;
    }
    this.sellUnit(unit.state.uid);
  }

  /**
   * 1-Click Prep-Phase Recall All Board Units to Bench (for fast late-game comp pivots!).
   */
  public recallAllPlayerBoardUnits(): number {
    if (this.battleMode !== 'tftMatch' || this.phase !== 'prep' || this.carousel.isActive()) return 0;
    const boardUnits = this.units.filter(
      (u) => u.state.team === 'player' && u.state.benchSlot === null && !u.state.summonKind,
    );
    let recalled = 0;
    for (const u of boardUnits) {
      const freeSlot = this.getFirstFreeBenchSlot();
      if (freeSlot === null) break;
      u.state.benchSlot = freeSlot;
      u.initialBenchSlot = freeSlot;
      const pos = getBenchSlotWorld(freeSlot);
      u.state.worldX = pos.x;
      u.state.worldZ = pos.z;
      u.state.rotationY = Math.PI;
      u.view.root.position.set(pos.x, 0.06, pos.z);
      u.view.root.rotation.y = Math.PI;
      recalled++;
    }
    if (recalled > 0) {
      this.recomputeAllUnitStats();
      this.sound.playFrostHit(false);
      this.callbacks.onSkillBanner(`📦 已将 ${recalled} 名场上弈子撤回备战席！`);
      this.emitHudSnapshot();
    } else if (boardUnits.length > 0) {
      this.callbacks.onSkillBanner('⚠️ 备战席已满，无法撤回更多场上弈子！');
    }
    return recalled;
  }

  /**
   * Authentic Bench-to-Bench Item Crafting (不穿戴直接拖拽合成大件！):
   * Combines two base components directly inside `itemInventory` into their Combined Item.
   */
  public combineComponentsById(a: ItemId, b: ItemId): boolean {
    const idxA = this.itemInventory.indexOf(a);
    if (idxA === -1) return false;
    const idxB = a === b ? this.itemInventory.indexOf(b, idxA + 1) : this.itemInventory.indexOf(b);
    if (idxB === -1) return false;
    return this.combineInventoryItems(idxA, idxB);
  }

  public combineInventoryItems(indexA: number, indexB: number): boolean {
    if (indexA === indexB) return false;
    const itemA = this.itemInventory[indexA];
    const itemB = this.itemInventory[indexB];
    if (!itemA || !itemB) return false;

    const crafted = combineComponents(itemA, itemB);
    if (!crafted) {
      this.pushLog('⚠️ 仅基础散件之间可以直接合成大件');
      return false;
    }

    // Replace destination slot with the newly forged Combined Item and remove source slot!
    const high = Math.max(indexA, indexB);
    const low = Math.min(indexA, indexB);
    this.itemInventory[indexB] = crafted;
    this.itemInventory.splice(indexA, 1);
    // Keep index order clean even if indexA < indexB
    if (high !== low) {
      this.selectedItemIndex = null;
    }

    const def = ITEM_DEFINITIONS[crafted];
    this.vfx.spawnCastBurst(this.littleLegend.getPosition(), 'gold');
    this.sound.playVictoryFanfare(true);
    this.callbacks.onQuestEvent?.('craft_3_items', 1);
    if (def.grantsTeamSize) {
      this.callbacks.onSkillBanner(
        `👑 人口冠冕铸成！【${def.icon}${def.name}】最大可上阵人口提升至 ${this.getMaxPlayerBoardCount()}！`,
      );
      this.pushLog(`👑 装备栏合成人口神器【${def.name}】，最大可上阵人口 +${def.grantsTeamSize}（当前上限 ${this.getMaxPlayerBoardCount()}）！`);
    } else if (def.grantsTrait) {
      this.callbacks.onSkillBanner(`📖 转职纹章铸成！【${def.icon}${def.name}】锻造完成！`);
      this.pushLog(`📖 装备栏合成转职纹章：【${def.icon}${def.name}】（${def.description}）`);
    } else {
      this.callbacks.onSkillBanner(`🔨 装备栏直合大件！【${def.icon}${def.name}】锻造完成！`);
      this.pushLog(`🔨 装备栏直接合成大件：【${def.icon}${def.name}】（${def.description}）`);
    }
    this.emitHudSnapshot();
    return true;
  }

  public selectInventoryItem(index: number | null): void {
    // Crafting ONLY happens via drag-to-combine in inventory or dragging/equipping onto a hero (NO click-two-items combine!)
    this.selectedItemIndex = this.selectedItemIndex === index ? null : index;
    this.emitHudSnapshot();
  }

  public equipSelectedItemOnUnit(uid: string): void {
    if (this.selectedItemIndex === null) return;
    this.equipInventoryItemOnUnit(this.selectedItemIndex, uid);
  }

  private isLocalOwnedUnit(u: UnitEntity): boolean {
    if (u.state.team === 'player' && u.state.benchSlot !== null && !u.isCanonicalClone) {
      return true;
    }
    if (this.pvpCanonicalFlip) {
      return Boolean(u.isCanonicalClone && u.state.team === 'enemy');
    }
    return u.state.team === 'player' && !u.isCanonicalClone;
  }

  /**
   * Direct Pointer Drag-and-Drop Item Equipping (从装备栏直接拖动到指定 3D 英雄身上穿戴/合大件!):
   * Fully supports mid-combat equipping on BOTH Blue-side real units AND Red-side canonical PvP clones!
   */
  public equipInventoryItemOnUnit(itemIndex: number, uid: string): boolean {
    const item = this.itemInventory[itemIndex];
    if (!item) return false;
    const unit = this.units.find((u) => u.state.uid === uid && this.isLocalOwnedUnit(u));
    if (!unit) return false;
    if (unit.state.cannotEquipItems) {
      this.callbacks.onSkillBanner(`⚠️ 【${unit.state.config.name}】为战斗召唤物，无法穿戴装备！`);
      this.pushLog(`⚠️ ${unit.state.config.name} 不可穿戴装备`);
      this.sound.playStunOrInterrupt();
      this.emitHudSnapshot();
      return false;
    }

    const result = equipItemOnUnit(unit.state.items, item, unit.state.config.traits);
    if (!result.ok) {
      const msg = result.reason ?? '无法穿戴装备';
      this.callbacks.onSkillBanner(`⚠️ ${msg}`);
      this.pushLog(`⚠️ ${msg}`);
      this.sound.playStunOrInterrupt();
      this.emitHudSnapshot();
      return false;
    }

    this.itemInventory.splice(itemIndex, 1);
    if (result.bouncedToInventory) {
      this.itemInventory.push(result.bouncedToInventory);
    }
    this.selectedItemIndex = null;
    this.vfx.spawnCastBurst(unit.view.root.position, 'gold');
    this.sound.playFrostHit(true);

    const isThiefsGloves = item === 'thiefs_gloves' || result.craftedItem === 'thiefs_gloves';
    if (result.bouncedToInventory) {
      const crafted = ITEM_DEFINITIONS[result.bouncedToInventory];
      this.callbacks.onQuestEvent?.('craft_3_items', 1);
      const bounceReason =
        result.bouncedToInventory === 'thiefs_gloves'
          ? `因 ${unit.state.config.name} 已有其他装备，已自动弹回装备栏！`
          : `因 ${unit.state.config.name} 已拥有该羁绊，已自动弹回装备栏！`;
      this.callbacks.onSkillBanner(`✨ 合成【${crafted.name}】成功！${bounceReason}`);
    } else if (isThiefsGloves) {
      const stolen = rollThiefsGlovesItems(this.economy.level, unit.state.config.role);
      unit.state.temporaryItems = [...stolen];
      const s1 = ITEM_DEFINITIONS[stolen[0]];
      const s2 = ITEM_DEFINITIONS[stolen[1]];
      if (result.craftedItem) {
        this.callbacks.onQuestEvent?.('craft_3_items', 1);
      }
      this.callbacks.onSkillBanner(
        `🧤 窃贼手套生效！${unit.state.config.name} 立即偷得【${s1?.shortName ?? stolen[0]}】+【${s2?.shortName ?? stolen[1]}】！`,
      );
      this.pushLog(
        `🧤 ${unit.state.config.name} 穿戴【窃贼手套】（占用全部3格），立即偷得临时成装：【${s1?.name ?? stolen[0]}】+【${s2?.name ?? stolen[1]}】！`,
      );
    } else if (result.craftedItem) {
      const crafted = ITEM_DEFINITIONS[result.craftedItem];
      this.callbacks.onQuestEvent?.('craft_3_items', 1);
      this.callbacks.onSkillBanner(`🔨 合成大件！${unit.state.config.name} 装备了【${crafted.icon}${crafted.name}】`);
      this.pushLog(`🔨 ${unit.state.config.name} 合成了大件【${crafted.icon}${crafted.name}】！`);
    } else {
      const def = ITEM_DEFINITIONS[item];
      this.callbacks.onSkillBanner(`🎒 ${unit.state.config.name} 穿戴了【${def.icon}${def.name}】`);
      this.pushLog(`🎒 ${unit.state.config.name} 穿戴了【${def.icon}${def.name}】`);
    }

    // CRITICAL (#2 Mid-Combat Item Persistence): When equipping onto a Red-side canonical PvP clone,
    // immediately mirror the updated items back onto the real saved prep unit so cleanupCanonicalRedPvp() NEVER drops them!
    if (unit.isCanonicalClone && unit.sourceUnitUid && this.savedRedUnitsForPrep) {
      const realPrepUnit = this.savedRedUnitsForPrep.find((su) => su.state.uid === unit.sourceUnitUid);
      if (realPrepUnit) {
        realPrepUnit.state.items = [...unit.state.items];
        realPrepUnit.state.temporaryItems = [...unit.state.temporaryItems];
      }
    }

    this.recomputeAllUnitStats();
    this.scheduleRealtimeSync();
    this.emitHudSnapshot();
    return true;
  }

  /**
   * Unified 3D Cone Unit Picker (底部脚盘为圆锥底面，模型头部为圆锥顶点!):
   * Casts pointer ray (in CSS canvas logical pixel coordinates matching `scene.pointerX/Y`)
   * against each candidate unit's exact 3D vertical cone:
   *  - Base center: world-space foot disk `(cx, baseY, cz)` with radius `0.98m` (board) / `0.80m` (bench)
   *  - Apex: model head `(cx, headY, cz)` tapering smoothly down to `0.20m`
   * Eliminates:
   *  1) Mobile/Retina double-scaling misalignment when dragging items onto heroes
   *  2) Tiny foot-only click targets — players can smoothly grab anywhere inside the hero's 3D cone up to the head
   *  3) Bulky upper-body overlap blocking adjacent/behind heroes (cone narrows cleanly toward the head)!
   */
  private pickUnitByCone(
    scenePointerX: number,
    scenePointerY: number,
    candidates: UnitEntity[],
    filter?: (u: UnitEntity) => boolean,
  ): UnitEntity | null {
    const ray = this.scene.createPickingRay(
      scenePointerX,
      scenePointerY,
      Matrix.Identity(),
      this.camera,
    );
    const ox0 = ray.origin.x;
    const oy0 = ray.origin.y;
    const oz0 = ray.origin.z;
    const dx = ray.direction.x;
    const dy = ray.direction.y;
    const dz = ray.direction.z;

    let best: UnitEntity | null = null;
    let bestRayT = Number.POSITIVE_INFINITY;

    for (const u of candidates) {
      if (!u.view.root.isEnabled()) continue;
      if (filter && !filter(u)) continue;

      const absPos = u.view.root.getAbsolutePosition();
      const cx = absPos.x;
      const baseY = absPos.y;
      const cz = absPos.z;
      const headWorldY = u.view.getHeadWorldPosition().y;
      const height = Math.max(1.55, Math.min(3.2, headWorldY - baseY));
      const rBase = u.state.benchSlot !== null ? 0.8 : 0.98;
      const rTop = 0.2;

      const ox = ox0 - cx;
      const oy = oy0 - baseY;
      const oz = oz0 - cz;

      let unitMinT = Number.POSITIVE_INFINITY;

      // 1) Base foot-disk intersection (y_rel = 0)
      if (Math.abs(dy) > 0.0005) {
        const tBase = -oy / dy;
        if (tBase > 0) {
          const bx = ox + dx * tBase;
          const bz = oz + dz * tBase;
          if (bx * bx + bz * bz <= rBase * rBase) {
            unitMinT = Math.min(unitMinT, tBase);
          }
        }
      }

      // 2) Lateral tapered cone surface: r(y_rel) = rBase - k * y_rel, y_rel in [0, height]
      const k = (rBase - rTop) / height;
      const r0 = rBase - k * oy;
      const m = -k * dy;
      const A = dx * dx + dz * dz - m * m;
      const B = 2 * (ox * dx + oz * dz - r0 * m);
      const C = ox * ox + oz * oz - r0 * r0;

      if (Math.abs(A) > 1e-6) {
        const disc = B * B - 4 * A * C;
        if (disc >= 0) {
          const sqrtDisc = Math.sqrt(disc);
          const inv2A = 0.5 / A;
          const t1 = (-B - sqrtDisc) * inv2A;
          const t2 = (-B + sqrtDisc) * inv2A;
          for (const t of [t1, t2]) {
            if (t > 0 && t < unitMinT) {
              const yRel = oy + dy * t;
              if (yRel >= 0 && yRel <= height) {
                unitMinT = t;
              }
            }
          }
        }
      } else if (Math.abs(B) > 1e-6) {
        const t = -C / B;
        if (t > 0 && t < unitMinT) {
          const yRel = oy + dy * t;
          if (yRel >= 0 && yRel <= height) {
            unitMinT = t;
          }
        }
      }

      if (unitMinT < bestRayT) {
        bestRayT = unitMinT;
        best = u;
      }
    }
    return best;
  }

  /**
   * Hit-tests any locally owned unit (Board OR Bench, including Red-side canonical PvP clones)
   * using CSS logical canvas coordinates `(localX, localY)` (fixes Mobile/Retina DPR double-scaling offset!)
   * against each hero's 3D Foot-to-Head Cone!
   */
  public pickPlayerUnitAtClientPos(
    clientX: number,
    clientY: number,
  ): { uid: string; configId: string; name: string; star: 1 | 2 | 3; items: ItemId[]; cannotEquipItems?: boolean } | null {
    if (this.carousel.isActive() || this.lobbyShowcaseActive) return null;
    const rect = this.canvas.getBoundingClientRect();
    const isCssRotated = document.documentElement.classList.contains('force-landscape-rot');
    const localX = isCssRotated ? clientY - rect.top : clientX - rect.left;
    const localY = isCssRotated ? rect.right - clientX : clientY - rect.top;
    const maxW = isCssRotated ? rect.height : rect.width;
    const maxH = isCssRotated ? rect.width : rect.height;
    if (localX < 0 || localY < 0 || localX > maxW || localY > maxH) return null;

    // IMPORTANT: Babylon's `scene.createPickingRay` expects CSS canvas logical coordinates (matching `scene.pointerX/Y`),
    // NOT multiplied by `getRenderWidth() / rect.width` (which caused severe offset on Mobile/iPad Retina DPR!).
    const best = this.pickUnitByCone(
      localX,
      localY,
      this.units,
      (u) => this.isLocalOwnedUnit(u) && (this.phase === 'prep' || u.state.alive || u.state.benchSlot !== null),
    );
    if (!best) return null;
    return {
      uid: best.state.uid,
      configId: best.state.config.id,
      name: best.state.config.name,
      star: best.state.star,
      items: [...best.state.items],
      cannotEquipItems: best.state.cannotEquipItems,
    };
  }

  public highlightDragEquipTarget(uid: string | null): void {
    for (const u of this.units) {
      u.view.setSelected(uid ? u.state.uid === uid : u.state.uid === this.selectedUnitUid);
    }
  }

  private cancelActiveUnitDrag(): void {
    this.pointerDownUnit = null;
    this.pointerDownCanDrag = false;
    this.steeringLittleLegend = false;
    if (!this.draggingUnit) return;
    const dragged = this.draggingUnit;
    this.draggingUnit = null;
    this.draggingOverSellZone = false;
    const finalPos =
      dragged.state.benchSlot !== null
        ? getBenchSlotWorld(dragged.state.benchSlot)
        : hexToWorld(dragged.state.hex.col, dragged.state.hex.row);
    const finalRot = this.getUnitPrepRotationY(dragged.state.team, dragged.state.benchSlot);
    dragged.state.worldX = finalPos.x;
    dragged.state.worldZ = finalPos.z;
    dragged.state.rotationY = finalRot;
    dragged.view.root.position.set(finalPos.x, 0.06, finalPos.z);
    dragged.view.root.rotation.y = finalRot;
    this.arena.highlightHex(null);
    this.arena.highlightBenchSlot(null);
    this.arena.hideAttackRangeRing();
    this.camera.attachControl(this.canvas, true);
    this.applyCameraOrbitConstraint();
  }

  public setPlayerProfile(name: string, elo: number, accountId?: string): void {
    this.playerName = name;
    this.playerElo = elo;
    if (accountId) this.localAccountId = accountId;
    this.emitHudSnapshot();
  }

  public triggerLittleLegendEmote(): void {
    this.sound.unlock();
    this.littleLegend.triggerEmote();
    this.vfx.spawnHealWave(this.littleLegend.getPosition());
    this.sound.playFrostHit(false);
  }

  private canPlayerAcceptChampion(configId: string): boolean {
    if (this.getFirstFreeBenchSlot() !== null) return true;
    const oneStarCopies = this.units.filter(
      (u) => u.state.team === 'player' && u.state.config.id === configId && u.state.star === 1,
    ).length;
    return oneStarCopies >= 2;
  }

  public autoPickupAllOrbs(): void {
    this.sound.unlock();
    if (this.lootOrbs.getOrbCount() === 0) return;
    const target = this.lootOrbs.getNearestOrbPosition(
      this.littleLegend.getPosition(),
      (cid) => this.canPlayerAcceptChampion(cid),
    );
    if (target) {
      this.autoCollectOrbs = true;
      this.littleLegend.moveTo(target.x, target.z);
    } else if (this.lootOrbs.getChampionOrbCount() > 0) {
      this.autoCollectOrbs = false;
      this.sound.playStunOrInterrupt();
      this.callbacks.onSkillBanner('⚠️ 备战区已满！出售或上阵英雄腾出空位后即可拾取英雄法球！');
      this.pushLog('📦 备战区已满（9/9），暂时无法拾取地面英雄战利品法球，腾出空位即可自动拾取。');
      this.emitHudSnapshot();
    }
  }

  public async triggerCarouselDraft(options?: {
    autoAdvanceAfter?: boolean;
    completedItems?: boolean;
    durationSec?: number;
  }): Promise<void> {
    if (this.battleMode !== 'tftMatch' || this.carousel.isActive()) return;
    this.cancelActiveUnitDrag();
    // Flush mid-air flying coins, and HIDE (do NOT destroy!) uncollected Loot Orbs so they remain waiting when returning to chessboard!
    this.lootOrbs.flushPendingCoins();
    this.lootOrbs.setVisible(false);
    this.carouselAutoAdvance = options?.autoAdvanceAfter ?? false;

    // Completely hide the Combat Chessboard, Bench, Interest Orbs, AND all board/bench units!
    this.arena.setArenaVisible(false);
    for (const u of this.units) {
      u.view.root.setEnabled(false);
    }

    // Reverse HP release order: exact match with server `3.0s + floor(lowerHp / 2) * 2.0s`!
    const lowerHpRivals = this.bots.filter((b) => b.alive && b.hp < this.playerHp).length;
    const releaseDelay = 3.0 + Math.floor(lowerHpRivals / 2) * 2.0;

    const maxCost = Math.min(5, Math.max(2, this.economy.level));
    const candidates = BUYABLE_CHAMPIONS.filter((c) => c.cost <= maxCost);
    // Deterministic 8-player perimeter gate assignment so ALL real humans spawn at distinct non-overlapping gates (#3),
    // AND rotate each player's camera directly behind their own gate (alpha = myGateAngle) so EVERY player sees
    // THEMSELVES at the exact bottom-center (6 o'clock) while preserving true shared relative world positions!
    const selfId = this.localAccountId || 'human';
    const gateOrder = [selfId, ...this.bots.map((b) => b.id)].sort();
    const myGateIdx = Math.max(0, gateOrder.indexOf(selfId) % 8);
    const myGateAngle = (Math.PI * 2 * myGateIdx) / 8 - Math.PI / 2;
    const myGx = Math.cos(myGateAngle) * 10.6;
    const myGz = Math.sin(myGateAngle) * 10.6;

    // Frame camera directly behind local player's gate on the standalone Celestial Draft Sanctuary Island!
    this.carouselOriginStartedAt =
      this.serverAuthoritativeClock && this.authoritativePhaseStartedAt > 0
        ? this.authoritativePhaseStartedAt
        : onlineClient.getServerNow();
    this.carouselCameraAlpha = myGateAngle;
    this.camera.alpha = myGateAngle;
    this.camera.beta = 0.90;
    this.camera.fov = 0.56;
    this.camera.radius = 35.6;
    this.camera.lowerRadiusLimit = 35.6;
    this.camera.upperRadiusLimit = 35.6;
    this.camera.target.set(0, 0.4, 0);

    this.littleLegend.setVisible(true);
    this.littleLegend.teleportTo(myGx, myGz, Math.atan2(-myGx, -myGz));
    this.carouselSyncAccum = 0;
    if (this.onlineMatchId) {
      this.scheduleRealtimeSync();
    }
    const curRoundDef = getStageRoundDef(this.roundIndex);
    await this.carousel.startCarousel(
      candidates.length > 0 ? candidates : BUYABLE_CHAMPIONS,
      releaseDelay,
      {
        stageNumber: curRoundDef.stageNumber,
        completedItems: options?.completedItems ?? curRoundDef.carouselCompletedItems ?? false,
        durationSec: options?.durationSec ?? 22,
        playerHp: this.playerHp,
        waitForExternalEnd: this.serverAuthoritativeClock,
        serverAuthoritative: this.serverAuthoritativeClock,
        playerGateIndex: myGateIdx,
        serverSlots: this.serverAuthoritativeClock ? (this.activeServerCarouselSlots ?? undefined) : undefined,
        unitConfigLookup: UNIT_CONFIG_MAP,
        bots: this.bots.map((b) => ({
          id: b.id,
          name: b.name,
          hp: b.hp,
          alive: b.alive,
          isRemoteHuman: Boolean(b.isRemoteHuman),
          littleLegendId: this.remoteLittleLegendSpecies.get(b.id),
          gateIndex: Math.max(0, gateOrder.indexOf(b.id) % 8),
        })),
      },
    );
    this.applyCameraOrbitConstraint();
    this.phaseMaxSeconds = this.carousel.getMaxDuration();
    this.sound.playBattleStart();
    this.sound.preloadHeroVoices(
      this.units.filter((u) => u.state.benchSlot === null).map((u) => u.state.config.modelKey),
    );
    this.callbacks.onSkillBanner(
      curRoundDef.stageNumber >= 6
        ? '🎡 终极共享选秀（全员5费 + 双成品神装）！按血量倒序放行！'
        : curRoundDef.stageNumber === 5
          ? '🎡 决胜共享选秀（高概率5费 + 顶级成装/星锻神器）！按血量倒序放行！'
          : options?.completedItems
            ? '🎡 进入独立选秀圣坛（成品神装）！按血量倒序放行！'
            : '🎡 进入独立共享选秀圣坛！放行后点地控制小小英雄抢夺心仪英雄！',
    );
    this.pushLog('🎡 已传送至独立共享选秀圣坛！按血量倒序解除屏障，触碰旋转英雄即可锁定带回棋盘！');
    this.emitHudSnapshot();
  }

  private async finishCarouselAndRestore(
    drafted?: { config: UnitConfig; itemId: ItemId; extraItemId?: ItemId },
  ): Promise<void> {
    const shouldAutoAdvance = this.carouselAutoAdvance;
    this.carouselAutoAdvance = false;
    this.carouselCameraAlpha = -Math.PI / 2;
    this.carouselOriginStartedAt = 0;
    this.camera.lowerRadiusLimit = 18;
    this.camera.upperRadiusLimit = 46;
    if (!this.serverAuthoritativeClock) {
      for (const autoDraft of this.carousel.collectUnpickedBotAutoDrafts()) {
        const b = this.bots.find((x) => x.id === autoDraft.botId);
        if (b && !b.isRemoteHuman) {
          receiveBotCarouselDraft(
            b,
            autoDraft.configId,
            autoDraft.itemId,
            autoDraft.extraItemId,
            this.getMergeRequiredCopies(),
          );
        }
      }
    }
    this.carousel.stopAndCleanup();
    this.cleanupCanonicalRedPvp();

    // Seamlessly return from standalone Carousel Sanctuary back to the Combat Chessboard!
    this.arena.setArenaVisible(true);
    this.lootOrbs.setVisible(!this.scoutTargetId && !this.spectatorMode);
    this.setCameraPreset(this.cameraPreset);
    for (const u of this.units) {
      if (u.state.team === 'player' || this.phase !== 'prep') {
        u.view.root.setEnabled(true);
      }
    }
    this.littleLegend.teleportTo(-8.55, -7.15, Math.PI * 0.25);

    if (drafted) {
      const freeBench = this.getFirstFreeBenchSlot();
      const canAcceptNow = this.canPlayerAcceptChampion(drafted.config.id);
      const itemDef = ITEM_DEFINITIONS[drafted.itemId];
      const extraDef = drafted.extraItemId ? ITEM_DEFINITIONS[drafted.extraItemId] : null;
      this.pool.take(drafted.config.id, 1);

      // Point #3: Drafted items ALWAYS return straight to the player's Item Inventory (NEVER auto-equipped onto the drafted hero!)
      this.addItemToInventory(drafted.itemId);
      if (drafted.extraItemId) {
        this.addItemToInventory(drafted.extraItemId);
      }
      const itemText = extraDef
        ? `【${itemDef?.shortName ?? ''}】+【${extraDef.shortName}】`
        : `【${itemDef?.shortName ?? ''}】`;

      if (canAcceptNow) {
        const newUnit = await this.spawnUnit(
          `p_${this.nextUidCounter++}`,
          drafted.config,
          { col: 0, row: 7 },
          {
            team: 'player',
            star: 1,
            items: [],
            benchSlot: freeBench ?? 0,
          },
        );
        if (newUnit && !this.disposed) {
          this.units.push(newUnit);
          this.resolveStarMerges();
          this.recomputeAllUnitStats();
        }
        this.sound.playVictoryFanfare(true);
        this.callbacks.onSkillBanner(
          `🎡 选秀归来！【${drafted.config.name}】入驻备战席，装备 ${itemText} 已归入装备栏！`,
        );
        this.pushLog(
          `🎡 选秀收获 1★ ${drafted.config.name}（裸卡入备战席），装备${itemText}已自动卸下归入左侧装备栏！`,
        );
      } else {
        // Bench is FULL (9/9) -> drafted item already placed into Item Inventory; hero drops as collectible Champion Orb!
        this.lootOrbs.spawnChampionOrb(
          {
            configId: drafted.config.id,
            name: drafted.config.name,
            cost: drafted.config.cost,
            itemId: null,
          },
          this.littleLegend.getPosition(),
        );
        this.sound.playFrostHit(true);
        this.callbacks.onSkillBanner(
          `🟣 装备【${itemDef?.shortName ?? ''}】已入装备栏；备战区已满，【${drafted.config.name}】化为英雄法球掉落棋盘！`,
        );
        this.pushLog(
          `🟣 选秀装备【${itemDef?.name ?? drafted.itemId}】已归入装备栏；因备战席已满（9/9），${drafted.config.name} 已转为地面英雄法球！`,
        );
      }
    }

    if (shouldAutoAdvance) {
      this.roundOutcomeHistory[this.roundIndex] = 'neutral';
      if (this.serverAuthoritativeClock) {
        // Strict multi-human barrier: report Carousel done & WAIT for all humans before entering next Prep!
        this.localCombatFinishedRound = Math.max(this.localCombatFinishedRound, this.roundIndex);
        this.serverWaitingOthersText = '⏳ 选秀已完成 · 等待其他真人选秀结束，全员同步返回备战…';
        this.scheduleRealtimeSync();
        this.emitHudSnapshot();
        return;
      }
      await this.advanceToNextRound();
      return;
    }
    this.emitHudSnapshot();
  }

  private async spawnChampionFromOrb(
    champ: { configId: string; name: string; cost: number; itemId?: ItemId | null },
    originPos: Vector3,
  ): Promise<void> {
    const cfg = UNIT_CONFIG_MAP[champ.configId];
    if (!cfg) return;
    const freeBench = this.getFirstFreeBenchSlot();
    if (freeBench === null && !this.canPlayerAcceptChampion(champ.configId)) {
      // Safety net if bench filled concurrently during async spawn -> re-drop orb
      this.lootOrbs.spawnChampionOrb(champ, originPos);
      this.emitHudSnapshot();
      return;
    }
    const newUnit = await this.spawnUnit(
      `p_${this.nextUidCounter++}`,
      cfg,
      { col: 0, row: 7 },
      {
        team: 'player',
        star: 1,
        items: champ.itemId ? [champ.itemId] : [],
        benchSlot: freeBench ?? 0,
      },
    );
    if (newUnit && !this.disposed) {
      this.units.push(newUnit);
      this.vfx.spawnCastBurst(newUnit.view.root.position, 'gold');
      this.resolveStarMerges();
      this.recomputeAllUnitStats();
      this.sound.playVictoryFanfare(true);
      const itemText = champ.itemId ? ` + ${ITEM_DEFINITIONS[champ.itemId]?.shortName ?? champ.itemId}` : '';
      this.callbacks.onSkillBanner(`✨ 拾取英雄法球成功！获得 1★ ${cfg.name}${itemText}`);
      this.emitHudSnapshot();
    }
  }

  private dropGroundGoldCoins(origin: Vector3, totalGold: number, label = '🪙'): void {
    if (totalGold <= 0 || this.disposed) return;
    this.lootOrbs.spawnCoinBurst(origin, totalGold, (coinVal, coinIdx) => {
      if (this.disposed) return;
      this.economy.gold += coinVal;
      this.matchTotalGoldEarned += coinVal;
      this.littleLegend.triggerCoinAbsorbPulse();
      this.sound.playCoinClink(coinIdx);
      const llPos = this.littleLegend.getPosition().clone();
      llPos.y += 1.65;
      this.vfx.spawnCastBurst(this.littleLegend.getPosition(), 'gold');
      const proj = this.projectToScreen(llPos);
      this.callbacks.onDamageNumber({
        id: this.damageEventId++,
        worldX: llPos.x,
        worldY: llPos.y,
        worldZ: llPos.z,
        amount: coinVal,
        kind: 'shield',
        label,
        screenX: proj.x + (Math.random() - 0.5) * 28,
        screenY: proj.y - 26,
      });
      this.arena.setInterestOrbs(getInterestGold(this.economy.gold), this.getActiveEnemyInterestGold());
      this.emitHudSnapshot();
    });
  }

  private collectRewards(
    rewards: ReturnType<LootOrbManager['updateAndCollect']>['collected'],
    immediateGold = false,
  ): void {
    for (const r of rewards) {
      if (r.champion) {
        void this.spawnChampionFromOrb(r.champion, r.originPos);
      }
      if (r.gold > 0) {
        if (immediateGold) {
          this.matchTotalGoldEarned += r.gold;
          this.economy.gold += r.gold;
        } else {
          // Burst spinning 3D gold coins onto the arena floor — Little Legend must walk over to pick them up!
          this.dropGroundGoldCoins(r.originPos, r.gold, '🪙');
        }
      }
      for (const it of r.items) this.addItemToInventory(it);
      if (r.duplicator && r.duplicator > 0) {
        this.championDuplicators += r.duplicator;
        this.callbacks.onSkillBanner(
          `🟡✨ 拾取到【英雄复制器 ×${r.duplicator}】！可在装备栏中拖到任意己方英雄身上直接克隆 1 张 1★ 拷贝！`,
        );
      }
      const rareDropId = r.items.find((id) => {
        const cat = ITEM_DEFINITIONS[id]?.category;
        return cat === 'special_component' || cat === 'tactician' || cat === 'emblem';
      });
      if (rareDropId) {
        const rd = ITEM_DEFINITIONS[rareDropId];
        this.sound.playVictoryFanfare(true);
        this.callbacks.onSkillBanner(
          `✨ 欧皇降临！战利品法球爆出稀有【${rd.icon}${rd.name}】（悬浮装备可直查全套转职配方）！`,
        );
      }
      this.vfx.spawnCastBurst(
        r.originPos ?? this.littleLegend.getPosition(),
        rareDropId || r.tier === 'gold' ? 'gold' : r.tier === 'blue' ? 'frost' : 'emerald',
      );
      this.sound.playOrbPickup(r.tier);
      const itemText = r.items.map((id) => `${ITEM_DEFINITIONS[id]?.icon ?? ''}${ITEM_DEFINITIONS[id]?.shortName ?? id}`).join(' ');
      this.pushLog(`✨ 小小英雄拾取法球：${r.summary}${itemText ? ` (${itemText})` : ''}`);
    }
    if (rewards.length > 0) {
      this.arena.setInterestOrbs(getInterestGold(this.economy.gold), this.getActiveEnemyInterestGold());
      this.emitHudSnapshot();
    }
  }

  public async advanceToNextRound(targetRoundIndex?: number, forceExactRound = false): Promise<void> {
    // Hard anti-"spacetime rift" guard: in multi-human lockstep matches, ONLY the server clock can advance rounds!
    if (
      (this.serverAuthoritativeClock || Boolean(this.onlineMatchId)) &&
      typeof targetRoundIndex !== 'number'
    ) {
      return;
    }
    if (this.advancingRound || this.battleMode !== 'tftMatch' || this.matchResult !== 'playing') return;
    this.advancingRound = true;
    try {
      // Auto-claim any lingering unpicked Portal / Augment / Anvil before advancing to the next round
      this.autoClaimPendingSelections();
      // Point #4: Flush only already-airborne gold coins; KEEP ALL uncollected 3D Loot Orbs glowing on the chessboard in Prep Phase!
      this.lootOrbs.flushPendingCoins();
      this.lootOrbs.setVisible(!this.scoutTargetId && !this.spectatorMode);

      const aliveBots = this.bots.filter((b) => b.alive);
      if (aliveBots.length === 0) {
        this.finalizeRankedMatch(1);
        return;
      }

      const nextIdx =
        typeof targetRoundIndex === 'number'
          ? forceExactRound
            ? Math.max(0, targetRoundIndex)
            : Math.max(this.roundIndex + 1, targetRoundIndex)
          : this.roundIndex + 1;
      this.roundIndex = nextIdx;
      this.roundSettled = false;
      this.overtimeActive = false;
      this.ascensionTriggered = false;
      this.roundBanner = null;
      this.lastCountdownBeep = -1;

      // Authentic 《星穹弈境 / 星穹弈境》 Prep-Start Economy Settlement:
      // Base Round Gold + Interest (computed from LIVE gold right now, incl. any gold orbs or bench sells during the 3s transition!)
      // + Win/Loss Streak Bonus + Passive +2 XP settle the EXACT instant transition ends and the new round begins!
      if (this.pendingRoundIncome) {
        const pending = this.pendingRoundIncome;
        this.pendingRoundIncome = null;
        const inc = settlePrepStartIncome(
          this.economy,
          pending.stageIndex,
          this.augmentMod.bonusMaxInterest,
        );
        this.matchTotalGoldEarned += inc.total;
        if (this.augmentMod.roundPlayerHeal > 0 && this.playerHp > 0) {
          this.playerHp += this.augmentMod.roundPlayerHeal;
          this.pendingHealDelta += this.augmentMod.roundPlayerHeal;
        }
        if (this.augmentMod.freeRerollsPerRound > 0) {
          this.freeRerollsRemaining += this.augmentMod.freeRerollsPerRound;
        }
        const extraXpLvl =
          this.augmentMod.passiveXpPerRound > 0
            ? this.addPlayerBonusXp(this.augmentMod.passiveXpPerRound)
            : false;
        this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
        const streakLabel =
          this.economy.streak >= 2
            ? ` 🔥${this.economy.streak}连胜+${inc.streakBonus}`
            : this.economy.streak <= -2
              ? ` 💧${Math.abs(this.economy.streak)}连败+${inc.streakBonus}`
              : '';
        this.pushLog(
          `💰 备战期回合结算：基础+${inc.base} 利息+${inc.interest}${streakLabel} = +${inc.total}金（+2 XP${inc.leveledUp || extraXpLvl ? ` · 升至Lv.${this.economy.level}!` : ''}）`,
        );
      }
      this.cleanupCanonicalRedPvp();
      this.clearPvpMirrorUnits();
      this.clearEnemyBenchUnits();
      this.localLastCombatResult = null;
      // Point #4 & #6: After combat ends, automatically return away players back to their own Prep chessboard!
      // (If already on own chessboard, do NOT unnecessarily move/teleport their Little Legend!)
      if (!this.spectatorMode && this.scoutTargetId !== null) {
        await this.setScoutTarget(null);
      }
      this.arena.setArenaVisible(true);

      // Grant bonus Magnetic Remover entering Stage 4-1!
      if (nextIdx === 17) {
        this.magneticRemovers++;
        this.pushLog('🧲 进入阶段 4-1，额外获赠 1 个【装备拆卸器】！');
      }

      const round = getStageRoundDef(nextIdx);
      const gen = ++this.loadGeneration;

      // If this scheduled round is a Carousel (2-4 / 3-4 / 4-4 / 5-4...), enter 3D Carousel directly!
      if (round.kind === 'carousel') {
        for (let i = this.units.length - 1; i >= 0; i--) {
          if (this.units[i].state.team === 'enemy') {
            this.unitBarElements.delete(this.units[i].state.uid);
            this.units[i].view.dispose();
            this.units.splice(i, 1);
          }
        }
        this.resetPlayerUnitsToPrepPositions();
        this.currentOpponentBotId = null;
        this.currentOpponentIsGhost = false;
        this.currentPairings = [];
        this.phase = 'prep';
        this.timerSeconds = round.prepSeconds;
        this.phaseMaxSeconds = round.prepSeconds;
        this.pushLog(`🎡 阶段 ${round.label}【${round.title}】开启！倒计时结束自动进入下一小关！`);
        this.emitHudSnapshot();
        await this.triggerCarouselDraft({
          autoAdvanceAfter: !this.serverAuthoritativeClock,
          completedItems: Boolean(round.carouselCompletedItems),
          durationSec: round.prepSeconds,
        });
        return;
      }

      const isPvpRound = round.kind === 'pvp';

      // Run Prep Turn AI ONLY when local (in multi-human lockstep matches, server simulates shared AI bots!)
      if (!this.serverAuthoritativeClock) {
        for (const bot of aliveBots) {
          if (!bot.isRemoteHuman) {
            runBotPrepTurn(bot, this.pool, nextIdx, !isPvpRound, this.getMergeRequiredCopies());
          }
        }
      }
      if (this.onlineMatchId) {
        await this.syncOnlineMatchState();
      }

      // Dispose old enemy units while preserving ALL player board + bench units!
      for (let i = this.units.length - 1; i >= 0; i--) {
        if (this.units[i].state.team === 'enemy') {
          this.unitBarElements.delete(this.units[i].state.uid);
          this.units[i].view.dispose();
          this.units.splice(i, 1);
        }
      }

      this.resetPlayerUnitsToPrepPositions();
      this.resolveStarMerges();
      this.sound.playPrepStartChime();

      if (!this.shopLocked) {
        this.shopOffers = this.pool.rollShop(this.getEffectiveShopLevel(), Math.random, this.getPlayerThreeStarIds());
      }
      this.persistShopState();

      // Authentic Pandora's Items Augment (星变百宝匣的装备): reforge ALL bench items (Components, Spatula↔Frying Pan, Combined, Tactician's Crowns, Ornn Artifacts, Radiant Weapons & Emblems) to another item of the EXACT SAME tier each Prep!
      if (this.augmentMod.pandorasReforge && this.itemInventory.length > 0) {
        const reforged = reforgeItemsForPandora(
          this.itemInventory,
          (id) => {
            const def = ITEM_DEFINITIONS[id];
            if (!def) return null;
            if (def.category === 'special_component') return 'special_component';
            if (def.category === 'tactician') return 'tactician';
            if (def.isComponent) return 'component';
            if (def.category === 'artifact') return 'artifact';
            if (def.category === 'radiant') return 'radiant';
            if (def.category === 'emblem') return 'emblem';
            return 'combined';
          },
          (tier) => {
            if (tier === 'special_component') return randomSpecialComponent();
            if (tier === 'tactician') return randomTacticianItem();
            if (tier === 'component') return randomBaseComponent();
            if (tier === 'artifact') return randomArtifactItem();
            if (tier === 'radiant') return randomRadiantItem();
            if (tier === 'emblem') return randomEmblemItem();
            return randomCombinedItem();
          },
        );
        if (reforged > 0) {
          this.pushLog(`🎲【星变百宝匣的装备】同阶随机重铸了装备栏中的 ${reforged} 件装备（含散件/金铲锅/成装/冠冕/神器/光明/纹章）！`);
        }
      }

      // Schedule deterministic fair 8-player PvP pairings (never back-to-back!) OR PvE wave!
      const enemyPromises: Array<Promise<UnitEntity | null>> = [];
      if (isPvpRound && aliveBots.length > 0) {
        const aliveIds = ['human', ...aliveBots.map((b) => b.id)];
        this.currentPairings = scheduleFairPvpPairings(aliveIds, this.recentOpponents);

        // Prefer authoritative server head-to-head human pairing when available!
        const serverPairedOppId = this.remoteHumanPairings[this.localAccountId];
        const serverOppAlive = serverPairedOppId
          ? aliveBots.find((b) => b.id === serverPairedOppId)
          : undefined;

        const humanPairing = this.currentPairings.find(
          (p) => p.playerA === 'human' || p.playerB === 'human',
        );
        const oppBotId = serverOppAlive
          ? serverOppAlive.id
          : humanPairing
            ? humanPairing.playerA === 'human'
              ? humanPairing.playerB
              : humanPairing.playerA
            : aliveBots[0].id;
        this.currentOpponentBotId = oppBotId;
        this.currentOpponentIsGhost = serverOppAlive
          ? false
          : Boolean(humanPairing?.isGhost && humanPairing.playerA === 'human');

        for (const p of this.currentPairings) {
          if (!this.recentOpponents[p.playerA]) this.recentOpponents[p.playerA] = [];
          this.recentOpponents[p.playerA].push(p.playerB);
          if (!p.isGhost) {
            if (!this.recentOpponents[p.playerB]) this.recentOpponents[p.playerB] = [];
            this.recentOpponents[p.playerB].push(p.playerA);
          }
        }
        if (!this.serverAuthoritativeClock) {
          this.possibleNextOpponents = predictPossibleNextOpponents(
            'human',
            aliveIds,
            this.recentOpponents,
            oppBotId,
          );
        }

        const oppBot = aliveBots.find((b) => b.id === oppBotId) ?? aliveBots[0];
        for (const bu of oppBot.board) {
          const cfg = UNIT_CONFIG_MAP[bu.configId];
          if (!cfg) continue;
          enemyPromises.push(
            this.spawnUnit(`e_${this.nextUidCounter++}`, cfg, bu.hex, {
              team: 'enemy',
              star: bu.star,
              items: bu.items,
            }),
          );
        }
      } else {
        this.currentOpponentBotId = null;
        this.currentOpponentIsGhost = false;
        this.currentPairings = [];
        for (const e of round.enemies) {
          const cfg = UNIT_CONFIG_MAP[e.configId];
          if (!cfg) continue;
          enemyPromises.push(
            this.spawnUnit(`e_${this.nextUidCounter++}`, cfg, e.hex, {
              team: 'enemy',
              star: e.star,
              items: (e.items as ItemId[]) ?? [],
              isBoss: e.isBoss,
              bossScale: e.bossScale,
              bossTitle: e.bossTitle,
            }),
          );
        }
      }

      const spawnedEnemies = await Promise.all(enemyPromises);
      if (this.disposed || gen !== this.loadGeneration) {
        for (const e of spawnedEnemies) e?.view.dispose();
        return;
      }
      for (const e of spawnedEnemies) {
        if (e) {
          // Hide enemies during Prep Phase; reveal them cleanly with portal VFX when Combat begins!
          e.view.root.setEnabled(false);
          this.units.push(e);
        }
      }

      this.phase = 'prep';
      this.timerSeconds = round.prepSeconds;
      this.phaseMaxSeconds = round.prepSeconds;
      this.localPhaseEndsAtServerMs = onlineClient.getServerNow() + round.prepSeconds * 1000;
      this.offerOpeningPortals();
      this.arena.setHexVisibilityForPhase('prep');
      this.updateOpponentLittleLegendForCurrentRound();
      // Now back in non-combat Prep Phase: resolve any 3-of-a-kind star merges deferred during combat!
      this.resolveStarMerges();
      this.recomputeAllUnitStats();

      // Trigger Authentic Prep-Start Chase Synergies (Yordle Portal Free Summons & Piltover Hextech Income!)
      await this.triggerPrepRoundSynergies();

      const oppName = this.bots.find((b) => b.id === this.currentOpponentBotId)?.name;
      this.pushLog(
        oppName
          ? `📣 进入阶段 ${round.label}（PvP 备战 · 对手 ${oppName}${this.currentOpponentIsGhost ? '·幽灵' : ''}）！${round.prepSeconds}s 后开战！`
          : `📣 进入阶段 ${round.label}（${round.title}）！${round.prepSeconds}s 后开战！`,
      );

      // Authentic 《星穹弈境 / 星穹铸铲》 Hextech Augment rounds: 2-1, 3-2, 4-2 (all 8 players share same tier via matchSeed!)
      const augTier = getAugmentTierForRound(nextIdx, this.matchSeed);
      if (augTier) {
        this.offerAugmentsForTier(augTier);
      } else {
        this.emitHudSnapshot();
      }
    } finally {
      this.advancingRound = false;
    }
  }

  /**
   * Authentic TFT / 《星穹弈境》 Prep-Start Chase Synergies:
   * - 星灵秘族 (Yordle 3/5): Free Yordle summon every round from Bandle Portal!
   *   At 5-Yordle with any 3★ Yordle owned (or Stage 4+), summons a FREE 5-COST LEGENDARY (enabling 3★ 5-cost chase)!
   * - 机巧城邦 / 星灵 (2): Passive Hextech round gold income!
   */
  private async triggerPrepRoundSynergies(): Promise<void> {
    if (this.battleMode !== 'tftMatch') return;

    // Every round start: Thief's Gloves refreshes 2 fresh temporary Combined Items for every holder!
    this.refreshThiefsGlovesForAllUnits(false);

    if (this.roundIndex <= 0) return;

    // Passive round gold synergies (Piltover 2/3, Yordle 2)
    let passiveGold = 0;
    for (const syn of this.activeSynergies) {
      if (syn.bonus?.piltoverGoldPerRound) {
        passiveGold += syn.bonus.piltoverGoldPerRound;
      }
    }
    if (passiveGold > 0) {
      this.economy.gold += passiveGold;
      this.matchTotalGoldEarned += passiveGold;
      this.pushLog(`⚙️ 羁绊经济收益：星能/星灵额外产出 +${passiveGold} 金币！`);
    }

    // Balanced Exclusive Yordle Portal Summons:
    // - NEVER spawns general 5-cost legendaries!
    // - Before all buyable Yordles are 3★: summons 1 (at 3-Yordle) or 2 (at 5/7-Yordle) unmaxed buyable Yordles.
    // - Once ALL buyable Yordles are 3★:
    //     * 3/5-Yordle: summons strictly 1× hidden 5-cost 【潮灵·菲泽 (Fizz)】 per round!
    //     * 7-Yordle: activates the 2nd hidden 5-cost 【星魔·维格 (Veigar)】, summoning up to 1× 【潮灵·菲泽】 + 1× 【星魔·维格】 per round!
    const yordleSyn = this.activeSynergies.find((s) => s.traitId === 'yordle' && s.bonus?.roundFreeYordle);
    if (!yordleSyn || !yordleSyn.bonus?.roundFreeYordle) return;

    const allYordles = BUYABLE_CHAMPIONS.filter((c) => c.traits.includes('yordle'));
    const fizzCfg = UNIT_CONFIG_MAP['fizz'];
    const veigarCfg = UNIT_CONFIG_MAP['veigar'];
    const eligibleHiddenPool: UnitConfig[] = [];
    if (fizzCfg) eligibleHiddenPool.push(fizzCfg);
    if (yordleSyn.count >= 7 && veigarCfg) eligibleHiddenPool.push(veigarCfg);
    const summonCount = yordleSyn.bonus.roundFreeYordle;

    const summonedNames: string[] = [];
    let legendarySummonedCount = 0;
    const grantedHiddenThisRound = new Set<string>();

    for (let i = 0; i < summonCount; i++) {
      // Re-check 3★ set EVERY iteration so completing the final 3★ Yordle immediately unlocks hidden Fizz / Veigar!
      const curThreeStars = this.getPlayerThreeStarIds();
      const pick = pickNextYordlePortalCandidate(
        allYordles,
        eligibleHiddenPool,
        curThreeStars,
        Math.random,
        grantedHiddenThisRound,
      );
      if (!pick) break;
      const { chosen, isLegendary } = pick;
      if (isLegendary) {
        legendarySummonedCount++;
        grantedHiddenThisRound.add(chosen.id);
      }

      const freeSlot = this.getFirstFreeBenchSlot();
      if (freeSlot === null && !this.canPlayerAcceptChampion(chosen.id)) {
        // Fan out multiple orbs slightly so 2-3 orbs never stack on the exact same coordinate
        const llPos = this.littleLegend.getPosition();
        const angle = (i - (summonCount - 1) / 2) * 0.7;
        const orbPos = new Vector3(
          llPos.x + Math.sin(angle) * 1.1,
          llPos.y,
          llPos.z + Math.cos(angle) * 0.65,
        );
        this.lootOrbs.spawnChampionOrb(
          { configId: chosen.id, name: chosen.name, cost: chosen.cost },
          orbPos,
        );
        summonedNames.push(isLegendary ? `👑法球·${chosen.name}` : `🟣法球·${chosen.name}`);
        if (isLegendary) break; // Strictly max 1 hidden 5-cost per round (even at 7-Yordle!)
        continue;
      }

      const unit = await this.spawnUnit(`p_${this.nextUidCounter++}`, chosen, { col: 0, row: 7 }, {
        team: 'player',
        star: 1,
        benchSlot: freeSlot ?? 0,
      });
      if (unit) {
        this.units.push(unit);
        this.vfx.spawnCastBurst(unit.view.root.position, isLegendary ? 'gold' : 'frost');
        summonedNames.push(isLegendary ? `${chosen.cost}费·${chosen.name}` : chosen.name);
        this.resolveStarMerges();
      }
      if (isLegendary) break; // Strictly max 1 hidden summon per round (4-cost Fizz at 3/5-Yordle, or Fizz/5-cost Veigar at 7-Yordle!)
    }

    if (summonedNames.length > 0) {
      this.sound.playVictoryFanfare(true);
      this.resolveStarMerges();
      this.recomputeAllUnitStats();
      const tierLabel = yordleSyn.count >= 7 ? '7星灵棱彩狂欢' : yordleSyn.count >= 5 ? '5星灵传送门' : '3星灵传送门';
      this.callbacks.onSkillBanner(
        legendarySummonedCount > 0
          ? `【${tierLabel}】全员三星觉醒，召唤奇兵：${summonedNames.join(' + ')}！`
          : `【${tierLabel}】免费召唤星灵：${summonedNames.join(' + ')}！`,
      );
      this.pushLog(
        legendarySummonedCount > 0
          ? `【${tierLabel}】全员三星觉醒！本回合免费召唤隐藏奇兵：${summonedNames.join('、')}！`
          : `【${tierLabel}】星灵传送门免费召唤未满三星星灵：${summonedNames.join('、')}！`,
      );
    }
  }

  private restoreMindControlledUnits(): void {
    for (const u of this.units) {
      if (u.state.mindControlled || (u.state.originalTeam && u.state.team !== u.state.originalTeam)) {
        u.state.team = u.state.originalTeam ?? 'enemy';
        u.state.mindControlled = false;
        u.state.originalTeam = undefined;
      }
    }
  }

  private resetPlayerUnitsToPrepPositions(): void {
    this.restoreMindControlledUnits();
    this.cleanupCanonicalRedPvp();
    this.voidBossSummonedPlayer = false;
    this.voidBossSummonedEnemy = false;
    // Ensure time-freeze & boss visuals are reset cleanly
    for (const u of this.units) {
      u.state.timeFrozenTimer = 0;
      if (!u.isBoss) {
        u.view.setBossVisual(1.0);
      }
    }
    // Purge all temporary spell summons (Tibbers/Voidlings/Sand Soldiers) and combat-only Trait Bosses (Void Boss)!
    for (let i = this.units.length - 1; i >= 0; i--) {
      const sk = this.units[i].state.summonKind;
      if (sk === 'spell_temp' || sk === 'trait_combat_boss') {
        this.unitBarElements.delete(this.units[i].state.uid);
        this.units[i].view.dispose();
        this.units.splice(i, 1);
      }
    }
    // Accumulate full-match per-hero damage/taken/healing for Big-Data Balance Analytics!
    for (const u of this.units) {
      if (u.state.team !== 'player' || u.state.benchSlot !== null) continue;
      if (u.state.damageDealt <= 0 && u.state.damageTaken <= 0 && u.state.healingDone <= 0) continue;
      const prev = this.heroCumulativeStats.get(u.state.config.id) ?? {
        damageDealt: 0,
        damageTaken: 0,
        healingDone: 0,
      };
      prev.damageDealt += Math.round(u.state.damageDealt);
      prev.damageTaken += Math.round(u.state.damageTaken);
      prev.healingDone += Math.round(u.state.healingDone);
      this.heroCumulativeStats.set(u.state.config.id, prev);
    }
    if (this.economy.streak > this.matchMaxWinStreak) {
      this.matchMaxWinStreak = this.economy.streak;
    }

    // Capture previous round 3-dim combat summary before resetting counters!
    const fought = this.units
      .filter((u) => u.state.benchSlot === null && (u.state.damageDealt > 0 || u.state.damageTaken > 0 || u.state.healingDone > 0))
      .map((u) => ({
        uid: u.state.uid,
        name: u.state.config.name,
        team: u.state.team,
        star: u.state.star,
        kills: u.state.kills,
        damageDealt: Math.round(u.state.damageDealt),
        physDamageDealt: Math.round(u.state.physDamageDealt),
        magicDamageDealt: Math.round(u.state.magicDamageDealt),
        trueDamageDealt: Math.round(u.state.trueDamageDealt),
        damageTaken: Math.round(u.state.damageTaken),
        healingDone: Math.round(u.state.healingDone),
      }));
    if (fought.length > 0) {
      this.lastRoundReport = fought;
    }
    // Automatically fly any remaining uncollected ground gold coins into the Little Legend on entering Prep (orbs remain!)
    this.lootOrbs.magnetizeAllGroundCoins();
    this.vfx.clearAll();
    this.pendingHits = [];
    for (const u of this.units) {
      // Ironclad Prep Invariant: a player's own board unit must NEVER sit on enemy rows (0..3) during prep!
      if (u.state.team === 'player' && u.initialBenchSlot === null && u.initialHex.row < 4) {
        const occupied = new Set(
          this.units
            .filter((o) => o !== u && o.state.team === 'player' && o.initialBenchSlot === null && o.initialHex.row >= 4)
            .map((o) => `${o.initialHex.col},${o.initialHex.row}`),
        );
        let fallbackHex = { col: Math.max(0, Math.min(BOARD_COLS - 1, u.initialHex.col)), row: 4 };
        outer: for (let r = 4; r < BOARD_ROWS; r++) {
          for (let c = 0; c < BOARD_COLS; c++) {
            if (!occupied.has(`${c},${r}`)) {
              fallbackHex = { col: c, row: r };
              break outer;
            }
          }
        }
        u.initialHex = fallbackHex;
      }
      const pos =
        u.initialBenchSlot !== null
          ? getBenchSlotWorld(u.initialBenchSlot)
          : hexToWorld(u.initialHex.col, u.initialHex.row);
      const rotY = this.getUnitPrepRotationY(u.state.team, u.initialBenchSlot);
      u.state.hex = { ...u.initialHex };
      u.state.benchSlot = u.initialBenchSlot;
      u.state.moveStep = null;
      u.state.worldX = pos.x;
      u.state.worldZ = pos.z;
      u.state.rotationY = rotY;
      u.state.hp = u.state.maxHp;
      this.clearUnitShields(u);
      u.state.mana = u.state.config.stats.startMana;
      u.state.guinsooStacks = 0;
      u.state.btShieldTriggered = false;
      u.state.zhonyasTriggered = false;
      u.state.zhonyasStasisTimer = 0;
      u.state.edgeOfNightTriggered = false;
      u.state.edgeOfNightInvulnTimer = 0;
      u.view.setGoldenStasis(false);
      u.view.setUntargetableGhost(false);
      u.state.steraksTriggered = false;
      u.state.manazaneTriggered = false;
      u.state.shredTimer = 0;
      u.state.mrShredTimer = 0;
      u.state.burnTimer = 0;
      u.state.burnTickAccum = 0;
      u.state.poisonTimer = 0;
      u.state.poisonDps = 0;
      u.state.poisonTickAccum = 0;
      u.state.bleedTimer = 0;
      u.state.bleedDps = 0;
      u.state.bleedTickAccum = 0;
      u.state.manaReaveTimer = 0;
      u.state.staggerBleedPool = 0;
      u.state.staggerBleedAccum = 0;
      u.state.eternalWinterHits = {};
      u.state.brambleCooldown = 0;
      u.state.sunfireAccum = 0;
      u.state.redemptionAccum = 0;
      u.state.archangelAccum = 0;
      u.state.titansStacks = 0;
      u.state.titansMaxed = false;
      u.demonFormTimer = 0;
      u.enragedBearTimer = 0;
      u.skyDropTimer = 0;
      u.view.setDemonForm?.(false);
      u.view.setGrowthScale?.(1.0);
      u.state.crownguardTimer = 0;
      u.state.crownguardConverted = false;
      u.state.protectorsVowTriggered = false;
      u.state.adaptiveMode = null;
      u.state.adaptiveManaAccum = 0;
      u.state.hojMode = null;
      u.state.statikkAttackCount = 0;
      u.state.nashorsTimer = 0;
      u.state.guardbreakerTimer = 0;
      u.state.evenshroudBonusTimer = 0;
      u.state.gargoyleTargetCount = 0;
      u.state.gunnerStacks = 0;
      u.state.challengerFrenzyTimer = 0;
      u.state.shadowIslesHits = 0;
      u.state.shadowIslesTriggered = false;
      u.state.shadowIslesTimer = 0;
      u.state.zaunOverdriveTriggered = false;
      u.state.darkinBlessed = false;
      u.state.blueBuffAmpTimer = 0;
      u.state.dragonClawAccum = 0;
      u.state.ioniaSpiritTimer = 0;
      u.state.marksmanStacks = 0;
      u.state.marksmanAccum = 0;
      u.state.assassinAmbushTimer = 0;
      u.state.qssTimer = u.passives.has('quicksilver_cc') ? 14 : 0;
      u.state.alive = true;
      u.state.animState = 'idle';
      u.state.attackCooldown = 0.2;
      u.state.castLockTimer = 0;
      u.state.manaLockTimer = 0;
      u.state.castWindup = null;
      u.state.slowTimer = 0;
      u.state.slowFactor = 0;
      u.state.stunTimer = 0;
      u.state.knockup = null;
      u.state.ragnarokTimer = 0;
      u.state.untargetableTimer = 0;
      u.state.deathMark = null;
      u.state.deathLotusTimer = 0;
      u.state.deathLotusTickTimer = 0;
      u.state.targetUid = null;
      u.state.damageDealt = 0;
      u.state.physDamageDealt = 0;
      u.state.magicDamageDealt = 0;
      u.state.trueDamageDealt = 0;
      u.state.damageTaken = 0;
      u.state.healingDone = 0;
      u.state.kills = 0;
      u.state.jumping = null;
      u.state.hasPerformedOpeningJump = false;

      u.view.root.position.set(pos.x, 0.06, pos.z);
      u.view.root.rotation.y = rotY;
      u.view.setChilled(false);
      u.view.setHitFlash(false);
      u.view.setShielded(false);
      u.view.setRagnarok(false);
      u.view.setDeathMarked(false);
      u.state.deadElapsed = 0;
      u.view.root.position.y = 0.06;
      u.view.root.setEnabled(this.scoutTargetId === null);
      u.view.setStunnedVisual(false);
      u.view.setUntargetableGhost(false);
      u.view.setDeadVisual(false);
      u.view.playAnim('idle', 1.0, true);
    }
  }

  /**
   * Surrender & immediately terminate the current match, settling final placement & ranked LP!
   */
  public surrenderMatch(): void {
    this.sound.unlock();
    if (this.lobbyShowcaseActive) return;
    this.cancelActiveUnitDrag();
    this.carouselAutoAdvance = false;
    this.carousel.stopAndCleanup();
    this.cleanupCanonicalRedPvp();
    this.lootOrbs.flushPendingCoins();
    this.pendingAugmentChoices = null;
    this.pendingAugmentTier = null;
    this.pendingHits = [];

    if (this.battleMode !== 'tftMatch') {
      this.enterLobbyShowcase();
      return;
    }
    if (this.matchResult !== 'playing') return;

    const aliveRivals =
      this.bots.length > 0 ? this.bots.filter((b) => b.alive && b.hp > 0).length : 7;
    const surrenderPlacement = Math.max(2, Math.min(8, aliveRivals + 1));
    this.playerHp = 0;
    this.phase = 'defeat';
    this.roundSettled = true;
    // CRITICAL: Immediately overwrite stale pre-surrender server placement (e.g. #1 at Stage 1-3 with 100 HP)
    // so finalizeRankedMatch NEVER awards 1st place Chicken Dinner to a surrendering player!
    this.remotePlacements.set(this.localAccountId, surrenderPlacement);
    if (this.onlineMatchId) {
      void onlineClient.surrenderOnlineMatch(this.onlineMatchId);
    }
    this.overtimeActive = false;
    this.sound.playVictoryFanfare(false);
    this.finalizeRankedMatch(surrenderPlacement, true);
  }

  private computeUnitCombatPower(cost: number, star: 1 | 2 | 3, itemCount: number): number {
    const starMult = star === 3 ? 2.65 : star === 2 ? 1.65 : 1.0;
    return Math.round(Math.max(1, cost) * 140 * starMult + itemCount * 115);
  }

  private emitBigDataMatchTelemetry(placement: number): void {
    if (!this.callbacks.onMatchTelemetry) return;
    const durationSec = Math.max(8, Math.round((Date.now() - this.matchStartTimeMs) / 1000));
    const curRound = getStageRoundDef(this.roundIndex);
    // Exclude combat-only temporary summons from match history & analytics (#5)!
    const playerBoardUnits = this.units.filter(
      (u) =>
        u.state.team === 'player' &&
        u.state.benchSlot === null &&
        (!u.state.summonKind || u.state.summonKind === 'trait_persistent'),
    );
    const humanUnits: MatchTelemetryHeroReport[] = playerBoardUnits.map((u) => {
      const cum = this.heroCumulativeStats.get(u.state.config.id);
      return {
        configId: u.state.config.id,
        name: u.state.config.name,
        cost: Math.max(1, u.state.config.cost),
        star: u.state.star,
        combatPower: this.computeUnitCombatPower(u.state.config.cost, u.state.star, u.state.items.length),
        damageDealt: (cum?.damageDealt ?? 0) + Math.round(u.state.damageDealt),
        damageTaken: (cum?.damageTaken ?? 0) + Math.round(u.state.damageTaken),
        healingDone: (cum?.healingDone ?? 0) + Math.round(u.state.healingDone),
        items: [...u.state.items],
      };
    });
    const humanSynergies = this.activeSynergies
      .filter((s) => s.style !== 'inactive')
      .map((s) => ({
        traitId: s.traitId,
        name: s.name,
        style: (s.style === 'prismatic' || s.style === 'gold' || s.style === 'silver' ? s.style : 'bronze') as
          | 'bronze'
          | 'silver'
          | 'gold'
          | 'prismatic',
        count: s.count,
      }));
    const humanPower = humanUnits.reduce((s, u) => s + u.combatPower, 0);

    const botEntries = this.bots
      .filter((b) => b.id !== this.localAccountId)
      .map((b, idx) => {
      const bUnits: MatchTelemetryHeroReport[] = b.board.map((bu) => {
        const cfg = UNIT_CONFIG_MAP[bu.configId];
        const cost = Math.max(1, cfg?.cost ?? 1);
        const power = this.computeUnitCombatPower(cost, bu.star, bu.items.length);
        return {
          configId: bu.configId,
          name: cfg?.name ?? bu.configId,
          cost,
          star: bu.star,
          combatPower: power,
          damageDealt: Math.round(power * (1.7 + (idx % 4) * 0.35)),
          damageTaken: Math.round(power * (1.3 + (idx % 3) * 0.3)),
          healingDone: cfg?.role === 'support' || cfg?.role === 'warrior' ? Math.round(power * 0.5) : Math.round(power * 0.1),
          items: [...bu.items],
        };
      });
      const bConfigs = b.board
        .map((bu) => UNIT_CONFIG_MAP[bu.configId])
        .filter((c): c is UnitConfig => Boolean(c))
        .map((c) => ({ configId: c.id, traits: c.traits }));
      const bSyns = evaluateSynergies(bConfigs)
        .filter((s) => s.style !== 'inactive')
        .map((s) => ({
          traitId: s.traitId,
          name: s.name,
          style: (s.style === 'prismatic' || s.style === 'gold' || s.style === 'silver' ? s.style : 'bronze') as
            | 'bronze'
            | 'silver'
            | 'gold'
            | 'prismatic',
          count: s.count,
        }));
      return {
        bot: b,
        units: bUnits,
        synergies: bSyns,
        power: bUnits.reduce((s, u) => s + u.combatPower, 0),
      };
    });

    const sortedBots = [...botEntries].sort((a, b) => {
      if (a.bot.alive !== b.bot.alive) return a.bot.alive ? -1 : 1;
      if (a.bot.hp !== b.bot.hp) return b.bot.hp - a.bot.hp;
      return (b.bot.eliminatedRound ?? 99) - (a.bot.eliminatedRound ?? 99);
    });

    const participants: MatchTelemetryReport['participants'] = [
      {
        playerId: 'human',
        playerName: this.playerName,
        isHuman: true,
        placement,
        finalHp: Math.max(0, this.playerHp),
        finalLevel: this.economy.level,
        totalGoldEarned: Math.max(this.economy.gold, this.matchTotalGoldEarned),
        maxWinStreak: Math.max(this.matchMaxWinStreak, Math.max(0, this.economy.streak)),
        combatPower: humanPower,
        units: humanUnits,
        synergies: humanSynergies,
        augments: [...this.ownedAugments],
      },
    ];

    let rankCursor = 1;
    for (const entry of sortedBots) {
      if (rankCursor === placement) rankCursor++;
      const roundsPlayedByBot = Math.min(
        this.roundIndex + 1,
        entry.bot.eliminatedRound !== null ? entry.bot.eliminatedRound + 1 : this.roundIndex + 1,
      );
      participants.push({
        playerId: entry.bot.id,
        playerName: entry.bot.name,
        isHuman: false,
        placement: Math.min(8, rankCursor++),
        finalHp: Math.max(0, entry.bot.hp),
        finalLevel: entry.bot.economy.level,
        totalGoldEarned: entry.bot.economy.gold + roundsPlayedByBot * 7,
        maxWinStreak: Math.max(entry.bot.maxWinStreak ?? 0, Math.max(0, entry.bot.economy.streak)),
        combatPower: entry.power,
        units: entry.units,
        synergies: entry.synergies,
        augments: [],
      });
    }

    this.callbacks.onMatchTelemetry({
      matchId: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      playedAt: new Date().toISOString(),
      mode: this.doubleJoyMode ? 'double_joy' : 'ranked',
      botDifficulty: this.bots[0]?.difficulty ?? 'novice',
      durationSec,
      totalRounds: this.roundIndex + 1,
      finalStage: curRound.label,
      portalId: this.activePortalId,
      participants,
    });
  }

  private finalizeRankedMatch(placement: number, isSurrender = false): void {
    // CRITICAL (#5): If eliminated as red-side player during canonical PvP flip, restore OUR OWN board FIRST
    // so match history & analytics NEVER record the opponent's board as ours!
    this.cleanupCanonicalRedPvp();
    const srvPlace = this.serverAuthoritativeClock ? this.remotePlacements.get(this.localAccountId) : undefined;
    let resolvedPlacement =
      typeof srvPlace === 'number' && srvPlace >= 1 && srvPlace <= 8 ? srvPlace : placement;
    if (isSurrender) {
      // Surrendering can NEVER grant 1st place or a better rank than aliveRivals + 1!
      resolvedPlacement = Math.max(2, Math.min(8, Math.max(placement, resolvedPlacement)));
    }
    const avgElo =
      this.bots.length > 0
        ? Math.round(this.bots.reduce((s, b) => s + b.elo, this.playerElo) / (this.bots.length + 1))
        : 1250;
    const delta = calculatePlacementEloDelta(resolvedPlacement, this.playerElo, avgElo);
    this.finalPlacement = resolvedPlacement;
    this.eloDelta = delta;
    this.matchResult = resolvedPlacement === 1 ? 'champion' : 'eliminated';
    void this.syncOnlineMatchState();
    this.stopOnlineMatchSync();
    this.emitBigDataMatchTelemetry(resolvedPlacement);
    this.callbacks.onSkillBanner(
      resolvedPlacement === 1
        ? `👑 第 1 名吃鸡！排位胜点 ${delta >= 0 ? `+${delta}` : delta} LP！`
        : `🏁 第 ${resolvedPlacement} 名结算！排位胜点 ${delta >= 0 ? `+${delta}` : delta} LP`,
    );
    this.emitHudSnapshot();
  }

  private settleTftRoundOutcome(
    won: boolean,
    survivingEnemies: number,
    canonicalDamageOverride?: number,
    isOvertimeDraw = false,
  ): void {
    if (this.battleMode !== 'tftMatch' || this.roundSettled) return;
    this.roundSettled = true;
    this.overtimeActive = false;
    this.localCombatFinishedRound = Math.max(this.localCombatFinishedRound, this.roundIndex);

    const round = getStageRoundDef(this.roundIndex);
    const isPvp = round.kind === 'pvp' && this.currentOpponentBotId !== null;
    this.roundOutcomeHistory[this.roundIndex] = won ? 'win' : 'loss';

    // Fast 3-second post-round transition countdown once combat finishes (Item #6)!
    const fastTransitionSec = Math.min(3, round.transitionSeconds);
    this.timerSeconds = fastTransitionSec;
    this.phaseMaxSeconds = fastTransitionSec;
    this.localPhaseEndsAtServerMs = onlineClient.getServerNow() + fastTransitionSec * 1000;

    // Authentic 《星穹弈境 / 星穹弈境》 Two-Stage Round Income Timing:
    // 1) Right at combat end: update PvP streak & grant +1 Win Bonus Gold IMMEDIATELY (PvP wins only!).
    // 2) Defer Base Income + Interest + Streak Bonus + Passive +2 XP until the transition countdown finishes
    //    and the next Prep Phase starts, so players can pick up gold orbs or sell bench units during transition to hit 10/20/30/40/50 interest!
    const combatEndEco = applyCombatEndWinAndStreak(this.economy, won, isPvp, isOvertimeDraw);
    if (combatEndEco.winBonus > 0) {
      this.matchTotalGoldEarned += combatEndEco.winBonus;
    }
    this.pendingRoundIncome = { stageIndex: this.roundIndex, won, isPvp };

    // Authentic Noxus Conquest Tracking & Shurima Permanent PvP Round Growth!
    if (isPvp) {
      const hasShurima = this.activeSynergies.some((s) => s.traitId === 'shurima' && s.style !== 'inactive');
      if (hasShurima && this.shurimaPvpRounds < 12) {
        this.shurimaPvpRounds++;
        this.pushLog(`☀️ 【鎏金沙海·永久成长】太阳圣典第 ${this.shurimaPvpRounds}/12 层！沙海全员永久 +${this.shurimaPvpRounds * 35} 生命 / +${this.shurimaPvpRounds * 3}% 攻速！`);
      }
    }
    if (won && isPvp && this.currentOpponentBotId) {
      const hasNoxus = this.activeSynergies.some((s) => s.traitId === 'noxus' && s.style !== 'inactive');
      if (hasNoxus && !this.noxusConqueredIds.has(this.currentOpponentBotId)) {
        this.noxusConqueredIds.add(this.currentOpponentBotId);
        this.pushLog(`🩸 【赤铁帝国征服】首次击败对手！赤铁帝国全队永久获得 +${this.noxusConqueredIds.size * 10}% 生命与双攻！`);
      }
    }

    // Piltover Hextech T-Hex Loss-Streak Comeback Cashout + Boss PvE Ornn Artifact / Radiant Drop!
    const piltoverSyn = this.activeSynergies.find((s) => s.traitId === 'piltover' && s.bonus);
    if (piltoverSyn && piltoverSyn.count >= 3 && isPvp) {
      if (!won) {
        this.piltoverLossStacks++;
        this.pushLog(`⚙️ 【机巧城邦】星能充能 +1（当前 ${this.piltoverLossStacks} 层，赢下回合即爆收菜大奖！）`);
      } else if (this.piltoverLossStacks > 0) {
        const cashGold = Math.min(35, 6 + this.piltoverLossStacks * 5);
        this.economy.gold += cashGold;
        const rewardItem = this.piltoverLossStacks >= 3 ? randomRadiantItem() : randomArtifactItem();
        this.addItemToInventory(rewardItem);
        const itemDef = ITEM_DEFINITIONS[rewardItem];
        this.callbacks.onSkillBanner(`⚙️ 皮城星能收菜！+${cashGold}金 + 【${itemDef?.name}】！`);
        this.pushLog(`⚙️ 【机巧城邦收菜成功】消耗 ${this.piltoverLossStacks} 层充能，爆出 +${cashGold} 金币与【${itemDef?.name}】！`);
        this.piltoverLossStacks = 0;
      }
    }

    // Stage 2-7 / 3-7 / 4-7 Boss PvE Victory opens an authentic 3-Choice Ornn Artifact / Radiant Weapon Anvil!
    if (won && !isPvp && round.enemies.some((e) => e.isBoss)) {
      // Stage 2-7 -> Artifact Anvil; Stage 3-7 -> Tome of Traits (Origin Emblem 4-pick!); Stage 4-7+ -> Radiant Anvil!
      const anvilKind = round.stageNumber >= 4 ? 'radiant' : round.stageNumber === 3 ? 'emblem' : 'artifact';
      this.offerItemAnvil(anvilKind);
      if (round.stageNumber === 2) {
        this.lesserDuplicators++;
      } else if (round.stageNumber === 3 || round.stageNumber === 4) {
        this.championDuplicators++;
      }
      const anvilTitle =
        anvilKind === 'radiant'
          ? '光明武器三选一铁砧'
          : anvilKind === 'emblem'
            ? '阵营纹章之书（4选1）'
            : '星锻神器三选一铁砧';
      this.callbacks.onSkillBanner(`👑 击败史诗首领！开启【${anvilTitle}】！`);
      this.pushLog(`👑 击败阶段 ${round.label} 首领，开启 ${anvilTitle}！`);
    }
    this.littleLegend.setStreakLevel(this.economy.streak);
    if (Math.abs(this.economy.streak) >= 3) {
      this.sound.playStreakFanfare(this.economy.streak);
    }
    this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    const curInterestPreview = this.getPlayerInterestGold();
    const curStreakPreview = getStreakBonusGold(Math.abs(this.economy.streak));
    if (combatEndEco.winBonus > 0) {
      this.pushLog(
        `🪙 玩家对战胜利即时奖励 +1 金币！（当前可吃 ${curInterestPreview} 利息 · 倒计时结束进入备战时结算）`,
      );
    } else if (isPvp && !won && curStreakPreview > 0) {
      this.pushLog(
        `💧 当前 ${Math.abs(this.economy.streak)} 连败（进入备战时将结算 +${curStreakPreview} 连败补偿与 ${curInterestPreview} 利息）`,
      );
    }

    // Authentic TFT / 《星穹弈境》 Player Damage Calculation (#3):
    // - Separate real champions (`!summonKind`) vs trait summons (`trait_persistent`/`trait_combat_boss` = +1 each; `spell_temp` = 0)
    // - PvE rounds use `isPve: true` (stageBase = 0, never inflicts PvP stage-base tax!)
    // - Overtime Draw (`isOvertimeDraw = true`): BOTH sides take stage-base + opponent surviving units damage!
    const survivingAllies = this.getPlayerBoardUnits().filter((u) => u.state.alive);
    const survivingEnemyUnits = this.units.filter(
      (u) => u.state.team === 'enemy' && u.state.benchSlot === null && u.state.alive,
    );
    const countRealUnits = (arr: UnitEntity[]) => arr.filter((u) => !u.state.summonKind).length;
    const countTraitSummons = (arr: UnitEntity[]) =>
      arr.filter(
        (u) => u.state.summonKind === 'trait_persistent' || u.state.summonKind === 'trait_combat_boss',
      ).length;

    const allyRealCount = countRealUnits(survivingAllies);
    const allyTraitSummons = countTraitSummons(survivingAllies);
    const enemyRealCount =
      survivingEnemyUnits.length > 0 ? countRealUnits(survivingEnemyUnits) : Math.max(0, survivingEnemies);
    const enemyTraitSummons = countTraitSummons(survivingEnemyUnits);

    // Strict pokemonAutoChess (`!pokemon.isSpawn`) & Official TFT Rule: ALL summons deal 0 player HP damage!
    const dmgToOpponent =
      isPvp && (won || isOvertimeDraw)
        ? canonicalDamageOverride ??
          computePlayerRoundDamage(
            round.stageNumber,
            allyRealCount > 0 ? allyRealCount : 1,
            { isPve: false, traitSummonUnits: 0 },
          )
        : 0;
    const dmgToSelf = !won
      ? canonicalDamageOverride ??
        computePlayerRoundDamage(
          round.stageNumber,
          enemyRealCount > 0 ? enemyRealCount : Math.max(1, survivingEnemies),
          { isPve: !isPvp, traitSummonUnits: 0 },
        )
      : 0;

    if (won && survivingAllies.length > 0) {
      const oppLegendVisible = isPvp && this.opponentLittleLegend.isVisible();
      const targetPos = oppLegendVisible
        ? this.opponentLittleLegend.getPosition().add(new Vector3(0, 1.15, 0))
        : new Vector3(0, 1.4, 8.2);
      const oppBefore = this.bots.find((b) => b.id === this.currentOpponentBotId);
      const oppFatal = Boolean(oppBefore && oppBefore.hp - dmgToOpponent <= 0);
      let oppHitTriggered = false;

      for (const w of survivingAllies) {
        this.vfx.spawnProjectile({
          kind: 'arcane',
          startPos: new Vector3(w.state.worldX, 1.4, w.state.worldZ),
          targetPos,
          speed: 22,
          arcHeight: 1.5,
          onArrive: (hp) => {
            this.vfx.spawnArcaneExplosion(hp, false);
            if (oppLegendVisible && !oppHitTriggered) {
              oppHitTriggered = true;
              this.opponentLittleLegend.triggerHurt(dmgToOpponent, oppFatal);
              this.sound.playMeleeHit(true);
              const proj = this.projectToScreen(targetPos.add(new Vector3(0, 1.1, 0)));
              if (proj.visible) {
                this.callbacks.onDamageNumber({
                  id: this.damageEventId++,
                  worldX: targetPos.x,
                  worldY: targetPos.y + 1.1,
                  worldZ: targetPos.z,
                  amount: dmgToOpponent,
                  kind: 'skill',
                  label: `-${dmgToOpponent} ❤️`,
                  screenX: proj.x,
                  screenY: proj.y,
                });
              }
            }
          },
        });
      }
      this.roundBanner =
        this.economy.streak >= 3
          ? {
              kind: 'streak',
              title: `🔥 ${this.economy.streak} 连胜势不可挡！`,
              subtitle:
                dmgToOpponent > 0
                  ? `重创对手 -${dmgToOpponent} HP · 胜场 +1 金（进入备战时结算 ${curInterestPreview} 利息 + ${curStreakPreview} 连胜金）`
                  : `进入备战时结算利息 + 连胜赏金 +${curStreakPreview}`,
            }
          : {
              kind: 'victory',
              title: dmgToOpponent > 0 ? `🏆 回合胜利 · 重创对手 -${dmgToOpponent} HP！` : '🏆 回合胜利！',
              subtitle: combatEndEco.winBonus
                ? `胜场即时 +1 金 · 进入备战时结算 ${curInterestPreview} 利息（过渡期卖卡/拾球可卡利息）`
                : `倒计时结束进入备战时结算 ${curInterestPreview} 利息与回合金币`,
            };
    } else if (!won) {
      const dmgPreview = dmgToSelf;
      const llPos = this.littleLegend.getPosition().add(new Vector3(0, 1.1, 0));
      for (const e of survivingEnemyUnits) {
        this.vfx.spawnProjectile({
          kind: 'fireball',
          startPos: new Vector3(e.state.worldX, 1.4, e.state.worldZ),
          targetPos: llPos,
          speed: 20,
          arcHeight: 1.4,
          onArrive: (hp) => {
            this.vfx.spawnFireExplosion(hp, false);
            this.sound.playMeleeHit(true);
          },
        });
      }
      this.roundBanner = {
        kind: 'defeat',
        title:
          this.economy.streak <= -3
            ? `💧 ${Math.abs(this.economy.streak)} 连败积蓄 · -${dmgPreview} HP`
            : `💔 回合惜败 · -${dmgPreview} HP`,
        subtitle: `剩余血量 ${Math.max(0, this.playerHp - dmgPreview)} · 进入备战结算 ${curInterestPreview} 利息${curStreakPreview > 0 ? ` + ${curStreakPreview} 连败金` : ''}`,
      };
    }

    // Queue authoritative battle result report so server IMMEDIATELY deducts real HP from the losing human or bot!
    if (this.onlineMatchId) {
      if (!this.pvpMirrorHostId) {
        this.localLastCombatResult = {
          roundIndex: this.roundIndex,
          winnerTeam: won ? 'player' : 'enemy',
          damageToLoser: won ? dmgToOpponent : dmgToSelf,
          survivingAllies: survivingAllies.length,
          survivingEnemies,
        };
      }
      this.pendingBattleReport = {
        roundIndex: this.roundIndex,
        opponentId: isPvp ? this.currentOpponentBotId : null,
        won: won && !isOvertimeDraw,
        survivingAllies: survivingAllies.filter((u) => !u.state.mindControlled && !u.state.summonKind).length || 1,
        survivingEnemies: Math.max(1, survivingEnemies),
        damageDealtToOpponent: dmgToOpponent,
        damageTakenBySelf: dmgToSelf,
        isDraw: isOvertimeDraw || undefined,
      };
      // Instant visual HP & streak update on Bot opponent (server idempotently confirms exact same values ~80ms later!)
      if (isPvp && !this.currentOpponentIsGhost && this.currentOpponentBotId) {
        const oppBot = this.bots.find((b) => b.id === this.currentOpponentBotId);
        if (oppBot && oppBot.alive && !oppBot.isRemoteHuman) {
          if ((won || isOvertimeDraw) && dmgToOpponent > 0) {
            oppBot.hp = Math.max(0, oppBot.hp - dmgToOpponent);
            if (oppBot.hp <= 0) oppBot.alive = false;
          }
          if (isOvertimeDraw) {
            oppBot.economy.streak = 0;
          } else if (won) {
            oppBot.economy.streak = oppBot.economy.streak <= 0 ? oppBot.economy.streak - 1 : -1;
          } else {
            oppBot.economy.streak = oppBot.economy.streak >= 0 ? oppBot.economy.streak + 1 : 1;
          }
          this.opponentLittleLegend.setStreakLevel(oppBot.economy.streak);
        }
      }
      // Fire immediate unthrottled sync so server applies battleReport right away!
      void this.syncOnlineMatchState();
    }

    // Physical 3D White / Blue / Gold Loot Orbs drop onto the arena floor on PvE victory!
    if (won && !isPvp && round.orbDrops) {
      // 中后期野怪 Boss（3 阶段起，越靠后越高）传奇金色法球有几率附带【英雄复制器】
      const pveStage = round.stageNumber ?? 1;
      const dupChance =
        pveStage >= 6 ? 0.34 : pveStage === 5 ? 0.26 : pveStage === 4 ? 0.18 : pveStage === 3 ? 0.09 : 0;
      const goldOrbIdx = round.orbDrops.indexOf('gold');
      const grantDuplicator = goldOrbIdx >= 0 && dupChance > 0 && Math.random() < dupChance ? 1 : 0;
      round.orbDrops.forEach((tier, orbIdx) => {
        this.lootOrbs.spawnOrb(
          tier,
          new Vector3((Math.random() - 0.5) * 4, 1.0, (Math.random() - 0.5) * 2),
          orbIdx === goldOrbIdx && grantDuplicator > 0 ? 1 : undefined,
        );
      });
      this.pushLog(`🎁 野怪爆出 ${round.orbDrops.length} 颗发光 3D 法球！进入备战期将继续保留在棋盘上，操控小小英雄走近即可拾取！`);
      if (grantDuplicator > 0) {
        this.callbacks.onSkillBanner('🟡✨ 传奇法球中闪光一闪——里面还封着一枚【英雄复制器】！');
        this.pushLog('🟡✨ 本回合野怪 Boss 的传奇法球额外附带 1 枚【英雄复制器】，走近金色法球即可拾取！');
      }
    }

    // In solo mode, simulate local Bot HP; in multi-human lockstep mode, SERVER owns ALL 8 players' HP & Bot battles!
    if (!this.serverAuthoritativeClock) {
      if (isPvp) {
        if (this.currentOpponentBotId && !this.currentOpponentIsGhost) {
          const oppBot = this.bots.find((b) => b.id === this.currentOpponentBotId);
          if (oppBot && oppBot.alive && !oppBot.isRemoteHuman) {
            settleBotRound(oppBot, this.roundIndex, !won, dmgToOpponent, true);
            if (!oppBot.alive) {
              // Authentic TFT Pool Return (#1): eliminated player's heroes return to shared champion pool!
              for (const bu of oppBot.board) {
                this.pool.returnCopies(bu.configId, bu.star);
              }
              this.pushLog(`☠️ ${oppBot.name} 血量归零被淘汰出局！其所持英雄已全部归还公共卡池！`);
            }
          }
        }

        for (const pair of this.currentPairings) {
          if (pair.playerA === 'human' || pair.playerB === 'human') continue;
          const a = this.bots.find((b) => b.id === pair.playerA);
          const b = this.bots.find((b) => b.id === pair.playerB);
          if (!a || !b || !a.alive) continue;
          if (a.isRemoteHuman && b.isRemoteHuman) continue;
          const pa = estimateBotCombatPower(a) * (0.85 + Math.random() * 0.3);
          const pb = estimateBotCombatPower(b) * (0.85 + Math.random() * 0.3);
          const aWon = pa >= pb;
          const dmg = computePlayerRoundDamage(round.stageNumber, 2 + Math.floor(Math.random() * 3));
          if (!a.isRemoteHuman) {
            const wasAliveA = a.alive;
            settleBotRound(a, this.roundIndex, aWon, aWon ? 0 : dmg, true);
            if (wasAliveA && !a.alive) {
              for (const bu of a.board) this.pool.returnCopies(bu.configId, bu.star);
            }
          }
          if (!pair.isGhost && b.alive && !b.isRemoteHuman) {
            const wasAliveB = b.alive;
            settleBotRound(b, this.roundIndex, !aWon, aWon ? dmg : 0, true);
            if (wasAliveB && !b.alive) {
              for (const bu of b.board) this.pool.returnCopies(bu.configId, bu.star);
            }
          }
        }
      } else {
        for (const bot of this.bots) {
          if (bot.alive && !bot.isRemoteHuman) {
            settleBotRound(bot, this.roundIndex, true, 0, false);
          }
        }
      }
    }

    // Settle human HP if lost -> launch Tactician Damage Bolts & play authentic Little Legend hurt animation!
    // Hard anti-double-deduction guard (#2): if server canonical outcome ALREADY deducted our HP for this round,
    // NEVER subtract `dmg` a second time locally!
    if (!won) {
      const dmg = dmgToSelf;
      if (this.serverAuthoritativeHpAppliedRound !== this.roundIndex) {
        this.playerHp = Math.max(0, this.playerHp - dmg);
        const isFatal = this.playerHp <= 0;
        this.pushLog(`💔 战败扣除小小英雄 ${dmg} 点血量（剩余 ${this.playerHp} HP）`);
        this.triggerTacticianDamageSequence(dmg, isFatal);
        void this.syncOnlineMatchState();
        if (isFatal) {
          const aliveRivals = this.bots.filter((b) => b.alive).length;
          window.setTimeout(() => {
            if (!this.disposed && this.matchResult === 'playing') {
              this.finalizeRankedMatch(aliveRivals + 1);
            }
          }, 900);
          return;
        }
      } else {
        void this.syncOnlineMatchState();
      }
    } else {
      // Tactician's Crown (星穹铸铲冠冕) authentic passive: 10% chance to drop +1 Gold per equipped board bearer on PvP victory!
      if (isPvp) {
        let crownGold = 0;
        for (const u of this.getPlayerBoardUnits()) {
          for (const it of u.state.items) {
            if (it === 'tacticians_crown' && Math.random() < 0.1) {
              crownGold += 1;
            }
          }
        }
        if (crownGold > 0) {
          this.economy.gold += crownGold;
          this.matchTotalGoldEarned += crownGold;
          this.pushLog(`👑【星穹铸铲冠冕】胜利赏金触发，掉落 +${crownGold} 金币！`);
          this.vfx.spawnCastBurst(this.littleLegend.getPosition(), 'gold');
        }
      }
      // Point #1: Winning a PvP round launches Tactician Damage Energy Bolts straight into the Opponent's Little Legend!
      if (isPvp && dmgToOpponent > 0) {
        const oppBot = this.currentOpponentBotId
          ? this.bots.find((b) => b.id === this.currentOpponentBotId)
          : undefined;
        const isOppFatal = Boolean(oppBot && oppBot.hp - dmgToOpponent <= 0);
        this.triggerOpponentTacticianDamageSequence(dmgToOpponent, isOppFatal);
      }
      void this.syncOnlineMatchState();
    }

    // Check if player is the last one standing -> 1st Place Chicken Dinner!
    if (this.bots.filter((b) => b.alive).length === 0) {
      this.finalizeRankedMatch(1);
    }
  }

  /**
   * Fires glowing crimson/arcane Tactician Damage Bolts from surviving enemy units straight
   * into the player's Little Legend, triggering hurt stagger animation, dizzy stars, red hit flash,
   * camera micro-shake, floating `-X ❤️` number, and heavy impact SFX!
   */
  private triggerTacticianDamageSequence(dmg: number, isFatal: boolean): void {
    const survivors = this.units
      .filter((u) => u.state.team === 'enemy' && u.state.alive && u.state.benchSlot === null && !u.state.summonKind)
      .slice(0, 5);
    const origins =
      survivors.length > 0
        ? survivors.map((u) => u.view.root.position.clone().add(new Vector3(0, 1.35, 0)))
        : [new Vector3(0, 1.6, 2.2)];

    let impactApplied = false;
    const applyImpact = () => {
      if (this.disposed) return;
      const llPos = this.littleLegend.getPosition().clone();
      this.littleLegend.triggerHurt(dmg, isFatal);
      this.vfx.spawnFireExplosion(llPos, dmg >= 10 || isFatal);
      this.vfx.spawnCastBurst(llPos, 'crimson');
      this.sound.playFireExplosion(dmg >= 10 || isFatal);

      if (!impactApplied) {
        impactApplied = true;
        this.tacticianHitFlashTimer = isFatal ? 0.9 : 0.55;
        this.cameraShakeTimer = isFatal ? 0.52 : 0.32;
        this.cameraShakeBaseTarget = this.camera.target.clone();

        const popPos = llPos.clone();
        popPos.y += 2.15;
        const proj = this.projectToScreen(popPos);
        this.callbacks.onDamageNumber({
          id: this.damageEventId++,
          worldX: popPos.x,
          worldY: popPos.y,
          worldZ: popPos.z,
          amount: dmg,
          kind: 'crit',
          label: isFatal ? '💀 致命打击' : '💔 小小英雄',
          screenX: proj.x,
          screenY: proj.y,
        });
        this.emitHudSnapshot();
      }
    };

    origins.forEach((orig, idx) => {
      this.vfx.spawnProjectile({
        kind: idx % 2 === 0 ? 'fireball' : 'void',
        startPos: orig,
        targetPos: this.littleLegend.getPosition().clone().add(new Vector3(0, 0.9, 0)),
        getDynamicTargetPos: () => this.littleLegend.getPosition().clone().add(new Vector3(0, 0.9, 0)),
        speed: 22 - idx * 1.4,
        arcHeight: 1.85 + idx * 0.25,
        onArrive: () => applyImpact(),
      });
    });
  }

  /**
   * Fires glowing azure/gold Tactician Damage Energy Bolts from our surviving champions straight
   * into the OPPONENT'S 3D Little Legend on PvP victory, triggering hurt stagger, dizzy stars,
   * explosion VFX, SFX, and floating `-X 💔` damage popup!
   */
  private triggerOpponentTacticianDamageSequence(dmg: number, isFatal: boolean): void {
    if (!this.opponentLittleLegend.isVisible() || this.scoutTargetId !== null) return;
    const ourTeam: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
    const survivors = this.units
      .filter((u) => u.state.team === ourTeam && u.state.alive && u.state.benchSlot === null && !u.state.summonKind)
      .slice(0, 5);
    const origins =
      survivors.length > 0
        ? survivors.map((u) => u.view.root.getAbsolutePosition().clone().add(new Vector3(0, 1.35, 0)))
        : [new Vector3(0, 1.6, -2.2)];

    let impactApplied = false;
    const applyImpact = () => {
      if (this.disposed) return;
      const oppPos = this.opponentLittleLegend.getPosition().clone();
      this.opponentLittleLegend.triggerHurt(dmg, isFatal);
      // Temporarily use raw world space (bypass canonical board flip for Little Legend world coords!)
      this.vfx.setBoardFlip(false, 0);
      this.vfx.spawnFireExplosion(oppPos, dmg >= 10 || isFatal);
      this.vfx.spawnCastBurst(oppPos, 'gold');
      if (this.pvpCanonicalFlip) {
        this.vfx.setBoardFlip(true, this.boardFlipShiftX);
      }
      this.sound.playFireExplosion(dmg >= 10 || isFatal);

      if (!impactApplied) {
        impactApplied = true;
        const popPos = oppPos.clone();
        popPos.y += 2.15;
        const proj = this.projectToScreen(popPos);
        if (proj.visible) {
          this.callbacks.onDamageNumber({
            id: this.damageEventId++,
            worldX: popPos.x,
            worldY: popPos.y,
            worldZ: popPos.z,
            amount: dmg,
            kind: 'crit',
            label: isFatal ? '💀 淘汰对手！' : '💥 命中敌方',
            screenX: proj.x,
            screenY: proj.y,
          });
        }
        this.emitHudSnapshot();
      }
    };

    // Temporarily spawn projectiles in raw world coordinates so they fly straight to opponentLittleLegend!
    const wasFlipped = this.pvpCanonicalFlip;
    if (wasFlipped) this.vfx.setBoardFlip(false, 0);
    origins.forEach((orig, idx) => {
      this.vfx.spawnProjectile({
        kind: idx % 2 === 0 ? 'arcane' : 'frost',
        startPos: orig,
        targetPos: this.opponentLittleLegend.getPosition().clone().add(new Vector3(0, 0.9, 0)),
        getDynamicTargetPos: () => this.opponentLittleLegend.getPosition().clone().add(new Vector3(0, 0.9, 0)),
        speed: 22 - idx * 1.3,
        arcHeight: 1.9 + idx * 0.22,
        onArrive: () => applyImpact(),
      });
    });
    if (wasFlipped) this.vfx.setBoardFlip(true, this.boardFlipShiftX);
  }

  private cleanupCanonicalRedPvp(): void {
    this.pvpRedStarting = false;
    if (!this.pvpCanonicalFlip && !this.savedRedUnitsForPrep) return;
    // Keep ALL live non-clone units (especially bench units bought/sold during Red-side combat!)
    // and dispose ONLY temporary canonical PvP combat clones (prevents disposed zombie bench units!).
    const liveKept: UnitEntity[] = [];
    for (const u of this.units) {
      if (u.isCanonicalClone) {
        this.unitBarElements.delete(u.state.uid);
        u.view.dispose();
      } else if (!u.view.root.isDisposed()) {
        liveKept.push(u);
      }
    }
    const keptSet = new Set(liveKept);
    if (this.savedRedUnitsForPrep) {
      for (const boardUnit of this.savedRedUnitsForPrep) {
        if (!keptSet.has(boardUnit) && !boardUnit.view.root.isDisposed()) {
          liveKept.push(boardUnit);
        }
      }
      this.savedRedUnitsForPrep = null;
    }
    this.units = liveKept;
    this.pvpCanonicalFlip = false;
    this.combatFlipNode.position.set(0, 0, 0);
    this.combatFlipNode.rotation.y = 0;
    this.vfx.setBoardFlip(false, 0);
    for (const u of this.units) {
      u.view.root.parent = null;
    }
    if (!this.scoutTargetId && !this.carousel.isActive() && !this.lobbyShowcaseActive) {
      this.setOwnArenaVisibility(true);
    }
  }

  /**
   * Canonical Deterministic 60 FPS Red-Side PvP Simulation (Replaces stuttery 250ms HTTP coordinate mirroring!):
   * Runs the EXACT SAME seeded fixed-timestep combat simulation as Blue Host locally at full 60 FPS,
   * rotated 180° around the exact 7×8 hex grid center via `combatFlipNode` + `vfx.setBoardFlip`!
   * Zero network jitter, 100% single-player smoothness, and identical movement/skills/outcome on both screens!
   */
  private async startCanonicalRedPvpSimulation(
    remoteOpp: BotPlayerState,
    blueHostId: string,
    seed: number,
  ): Promise<void> {
    if (this.disposed || this.pvpRedStarting) return;
    this.pvpRedStarting = true;
    const roundAtStart = this.roundIndex;
    try {
      const snap =
        this.activeCombatSnapshot &&
        this.activeCombatSnapshot.roundIndex === roundAtStart &&
        this.activeCombatSnapshot.blueId === blueHostId
          ? this.activeCombatSnapshot
          : null;

      // Save ONLY our on-board units untouched (keep live bench units directly in `this.units`
      // so buying/selling on bench during combat NEVER deletes buys or resurrects sold units!)
      const benchOnly = this.units.filter((u) => u.state.team === 'player' && u.state.benchSlot !== null);
      this.savedRedUnitsForPrep = this.units.filter((u) => u.state.benchSlot === null);
      for (const u of this.savedRedUnitsForPrep) {
        u.view.root.setEnabled(false);
      }

      // Build Blue's canonical bottom-half units (rows 4..7, visual enemy crimson rings)
      const blueSpecs =
        snap && snap.blueBoard.length > 0
          ? snap.blueBoard.map((bu) => ({
              configId: bu.configId,
              star: bu.star,
              hex: {
                col: Math.max(0, Math.min(BOARD_COLS - 1, bu.hex.col)),
                row: Math.max(4, Math.min(BOARD_ROWS - 1, bu.hex.row)),
              },
              items: (bu.items as ItemId[]) ?? [],
            }))
          : remoteOpp.board.map((bu) => ({
              configId: bu.configId,
              star: bu.star,
              hex: {
                col: Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - bu.hex.col)),
                row: Math.max(4, Math.min(BOARD_ROWS - 1, BOARD_ROWS - 1 - bu.hex.row)),
              },
              items: [...bu.items],
            }));

      // Build Red's (OUR) canonical top-half mirrored units (rows 0..3, visual ally emerald rings)
      // Track each clone's real prep `sourceUnitUid` so mid-combat item equips NEVER get lost on restore!
      const savedRedPool = (this.savedRedUnitsForPrep ?? []).filter(
        (u) => u.state.team === 'player' && u.state.benchSlot === null,
      );
      const claimedSavedUids = new Set<string>();
      const matchSavedUid = (configId: string, star: number, hex: HexCoord): string | undefined => {
        const exact = savedRedPool.find(
          (su) =>
            !claimedSavedUids.has(su.state.uid) &&
            su.state.config.id === configId &&
            su.state.star === star &&
            su.state.hex.col === hex.col &&
            su.state.hex.row === hex.row,
        );
        const fallback =
          exact ??
          savedRedPool.find(
            (su) => !claimedSavedUids.has(su.state.uid) && su.state.config.id === configId && su.state.star === star,
          ) ??
          savedRedPool.find((su) => !claimedSavedUids.has(su.state.uid) && su.state.config.id === configId);
        if (fallback) {
          claimedSavedUids.add(fallback.state.uid);
          return fallback.state.uid;
        }
        return undefined;
      };

      const redSourceBoard =
        snap && snap.redBoard.length > 0
          ? snap.redBoard.map((bu) => ({
              configId: bu.configId,
              star: bu.star,
              hex: { col: bu.hex.col, row: bu.hex.row },
              items: (bu.items as ItemId[]) ?? [],
              sourceUnitUid: matchSavedUid(bu.configId, bu.star, bu.hex),
            }))
          : savedRedPool.map((u) => ({
              configId: u.state.config.id,
              star: u.state.star,
              hex: { col: u.state.hex.col, row: u.state.hex.row },
              items: [...u.state.items],
              sourceUnitUid: u.state.uid,
            }));
      const redSpecs = redSourceBoard.map((bu) => ({
        configId: bu.configId,
        star: bu.star,
        hex: {
          col: Math.max(0, Math.min(BOARD_COLS - 1, BOARD_COLS - 1 - bu.hex.col)),
          row: Math.max(0, Math.min(3, BOARD_ROWS - 1 - bu.hex.row)),
        },
        items: bu.items,
        sourceUnitUid: bu.sourceUnitUid,
      }));

      blueSpecs.sort((a, b) => a.hex.row - b.hex.row || a.hex.col - b.hex.col || a.configId.localeCompare(b.configId));
      redSpecs.sort((a, b) => a.hex.row - b.hex.row || a.hex.col - b.hex.col || a.configId.localeCompare(b.configId));

      const spawnPromises: Array<Promise<UnitEntity | null>> = [];
      blueSpecs.forEach((bu, idx) => {
        const cfg = UNIT_CONFIG_MAP[bu.configId];
        if (!cfg) return;
        spawnPromises.push(
          this.spawnUnit(`canon_b_${roundAtStart}_${idx}`, cfg, bu.hex, {
            team: 'player',
            visualTeam: 'enemy',
            star: bu.star,
            items: bu.items,
          }),
        );
      });
      redSpecs.forEach((bu, idx) => {
        const cfg = UNIT_CONFIG_MAP[bu.configId];
        if (!cfg) return;
        spawnPromises.push(
          this.spawnUnit(`canon_r_${roundAtStart}_${idx}`, cfg, bu.hex, {
            team: 'enemy',
            visualTeam: 'player',
            star: bu.star,
            items: bu.items,
          }).then((ent) => {
            if (ent && bu.sourceUnitUid) {
              ent.sourceUnitUid = bu.sourceUnitUid;
            }
            return ent;
          }),
        );
      });

      const spawned = (await Promise.all(spawnPromises)).filter((u): u is UnitEntity => Boolean(u));
      if (this.disposed || this.phase !== 'combat' || this.roundIndex !== roundAtStart) {
        for (const u of spawned) u.view.dispose();
        this.cleanupCanonicalRedPvp();
        return;
      }

      const ownBoardVisible = this.scoutTargetId === null;
      this.combatFlipNode.position.set(this.boardFlipShiftX, 0, 0);
      this.combatFlipNode.rotation.y = Math.PI;
      this.vfx.setBoardFlip(true, this.boardFlipShiftX);
      for (const u of spawned) {
        u.isCanonicalClone = true;
        u.view.root.parent = this.combatFlipNode;
        u.view.root.setEnabled(ownBoardVisible);
      }

      // Preserve any bench heroes bought while awaiting spawn!
      const latestBench = this.units.filter((u) => u.state.team === 'player' && u.state.benchSlot !== null && !u.isCanonicalClone);
      this.pvpCanonicalFlip = true;
      this.units = [...(latestBench.length > 0 ? latestBench : benchOnly), ...spawned];
      this.combatRand = createSeededRng(seed);
      this.combatFixedAccum = 0;

      // Exact network-time fast-forward catchup so Red starts on the EXACT SAME 33ms tick as Blue!
      const startedAt = snap?.startedAt || this.authoritativePhaseStartedAt;
      if (startedAt > 0) {
        const catchupSec = Math.max(0, Math.min(2.4, (onlineClient.getServerNow() - startedAt) / 1000));
        const steps = Math.floor(catchupSec / CombatEngine.COMBAT_FIXED_DT);
        for (let k = 0; k < steps && this.phase === 'combat'; k++) {
          this.updateCombat(CombatEngine.COMBAT_FIXED_DT);
        }
      }
      this.emitHudSnapshot();
    } finally {
      this.pvpRedStarting = false;
    }
  }

  /**
   * Auto-claims any unpicked Opening Portal, Hextech Augment, or Artifact/Radiant/Emblem Anvil
   * when prep countdown expires so NO player ever enters combat missing a portal/augment/anvil!
   */
  private autoClaimPendingSelections(): void {
    if (this.pendingPortals && this.pendingPortals.length > 0) {
      const autoPortal = this.pendingPortals[0];
      this.pickStarlightPortal(autoPortal);
    }
    if (this.pendingAugmentChoices && this.pendingAugmentChoices.length > 0) {
      const firstId = this.pendingAugmentChoices[0]?.id;
      const autoAugName = (firstId && AUGMENT_DEFINITIONS[firstId]?.name) || '星穹秘仪';
      this.pickAugment(0);
      this.pushLog(`⚡ 备战倒计时结束，已自动为你选择【${autoAugName}】！`);
    }
    let anvilGuard = 0;
    while (this.pendingAnvil && anvilGuard < 8) {
      this.pickAnvilOption(0);
      anvilGuard++;
    }
  }

  public startCombat(): void {
    this.sound.unlock();
    this.cancelActiveUnitDrag();
    this.clearUnitSelection();
    if (this.phase === 'combat') return;
    if (this.battleMode === 'tftMatch') {
      if (this.matchResult !== 'playing') return;
      // Auto-pick Opening Portal / Augment / Anvil (+ queue) cleanly if combat starts while open!
      this.autoClaimPendingSelections();
      if (this.phase === 'victory' || this.phase === 'defeat') {
        if (!this.serverAuthoritativeClock) {
          void this.advanceToNextRound();
        }
        return;
      }
      // Authentic TFT smart auto-deploy: prioritize highest-star/cost/equipped bench hero onto front/back optimal hex!
      const boardUnits = this.getPlayerPopulationUnits();
      const benchUnits = this.units
        .filter((u) => u.state.team === 'player' && u.state.benchSlot !== null)
        .sort(
          (a, b) =>
            b.state.star * 30 +
            b.state.config.cost * 6 +
            b.state.items.length * 10 -
            (a.state.star * 30 + a.state.config.cost * 6 + a.state.items.length * 10),
        );
      let slotsToFill = Math.max(0, this.getMaxPlayerBoardCount() - boardUnits.length);
      for (const bu of benchUnits) {
        if (slotsToFill <= 0) break;
        const isFrontliner = bu.state.config.stats.attackRange <= 1 && !bu.state.config.jumpsToBackline;
        const freeHex = this.findNearestFreeHex({ col: 3, row: isFrontliner ? 4 : 7 }, bu.state.uid, 5);
        if (isPlayerHex(freeHex.row)) {
          bu.state.benchSlot = null;
          bu.initialBenchSlot = null;
          bu.state.hex = freeHex;
          bu.initialHex = { ...freeHex };
          const pos = hexToWorld(freeHex.col, freeHex.row);
          bu.state.worldX = pos.x;
          bu.state.worldZ = pos.z;
          bu.state.rotationY = 0;
          bu.view.root.position.set(pos.x, 0.06, pos.z);
          bu.view.root.rotation.y = 0;
          this.pushLog(`⚡ 备战结束仍有空余人口，已自动上阵最强备战弈子【${'★'.repeat(bu.state.star)}${bu.state.config.name}】！`);
          slotsToFill--;
        }
      }
      // Final safety star-merge sweep while still in Prep so no unmerged pairs (2-to-merge) or triples enter combat!
      this.resolveStarMerges();
      this.recomputeAllUnitStats();
    } else if (this.phase === 'victory' || this.phase === 'defeat') {
      this.resetToPrep();
    }

    const roundDef = getStageRoundDef(this.roundIndex);
    this.arena.hideAttackRangeRing();
    this.voidBossSummonedPlayer = false;
    this.voidBossSummonedEnemy = false;
    this.phase = 'combat';
    this.overtimeActive = false;
    this.combatElapsedSeconds = 0;
    this.ascensionTriggered = false;
    this.freljordStormTriggered = false;
    this.shurimaAscendTriggered = false;
    this.animaRegenAccum = 0;
    this.invokerManaAccum = 0;
    this.ioniaSpiritAccum = 0;
    this.mysticCleanseTriggered = false;
    this.tacticianCapeTriggered = false;
    this.tacticianEasterEggTimer = 0;
    this.tacticianEasterEggAnnounced = false;
    this.roundBanner = null;
    this.magneticRemoverArmed = false;
    this.armedConsumable = null;
    this.lastCountdownBeep = -1;
    this.timerSeconds =
      this.battleMode === 'tftMatch'
        ? roundDef.combatSeconds + (roundDef.overtimeSeconds ?? 0)
        : 45;
    this.phaseMaxSeconds = this.timerSeconds;
    this.arena.setArenaVisible(true);
    this.arena.setHexVisibilityForPhase('combat');
    this.arena.highlightHex(null);
    this.arena.highlightBenchSlot(null);
    this.cleanupCanonicalRedPvp();
    this.clearPvpMirrorUnits();
    this.localLastCombatResult = null;
    this.combatFixedAccum = 0;
    this.localPhaseEndsAtServerMs = onlineClient.getServerNow() + this.timerSeconds * 1000;
    this.sound.playBattleStart();
    this.sound.preloadHeroVoices(
      this.units.filter((u) => u.state.benchSlot === null).map((u) => u.state.config.modelKey),
    );
    this.refreshThiefsGlovesForAllUnits(true);

    // Deterministic Fixed-Timestep 60 FPS Human-vs-Human PvP (Zero Network Stutter & Identical Outcomes!):
    // Both Blue & Red run the EXACT SAME seeded fixed-timestep combat simulation locally at 60 FPS;
    // Red renders the identical canonical battlefield flipped 180° around the exact hex board center!
    const remoteOpp = this.currentOpponentBotId
      ? this.bots.find((b) => b.id === this.currentOpponentBotId && b.isRemoteHuman)
      : undefined;
    if (this.serverAuthoritativeClock && remoteOpp && remoteOpp.connected && roundDef.kind === 'pvp') {
      const [blueHostId, redGuestId] = [this.localAccountId, remoteOpp.id].sort();
      const seed =
        this.activeCombatSnapshot && this.activeCombatSnapshot.roundIndex === this.roundIndex
          ? this.activeCombatSnapshot.seed
          : hashStringToSeed(`${this.matchSeed}:${this.roundIndex}:${blueHostId}:${redGuestId}`);
      this.combatRand = createSeededRng(seed);

      if (this.localAccountId !== blueHostId) {
        void this.startCanonicalRedPvpSimulation(remoteOpp, blueHostId, seed);
        this.pushLog(`⚔️ 同步 60FPS 同场决斗：与真人对手【${remoteOpp.name}】开启零卡顿镜像实战！`);
      } else {
        // Canonical deterministic sort order on Blue Host matching Red 100%!
        this.units.sort((a, b) => {
          const aBench = a.state.benchSlot !== null ? 0 : 1;
          const bBench = b.state.benchSlot !== null ? 0 : 1;
          if (aBench !== bBench) return aBench - bBench;
          if (a.state.team !== b.state.team) return a.state.team === 'player' ? -1 : 1;
          return (
            a.state.hex.row - b.state.hex.row ||
            a.state.hex.col - b.state.hex.col ||
            a.state.config.id.localeCompare(b.state.config.id)
          );
        });
        this.pushLog(`⚔️ 战斗开始！与真人对手【${remoteOpp.name}】展开 60FPS 同步同场决斗！`);
      }
    } else {
      const soloSeed = hashStringToSeed(`${this.matchSeed}:${this.roundIndex}:${this.localAccountId}`);
      this.combatRand = createSeededRng(soloSeed);
      if (remoteOpp && remoteOpp.board.length > 0 && roundDef.kind === 'pvp') {
        void this.refreshEnemyUnitsFromRemoteHuman(remoteOpp);
      }
      this.pushLog('⚔️ 战斗开始！敌方军团传送降临，双方展开交锋！');
    }
    if (roundDef.kind === 'pvp' && this.currentOpponentBotId) {
      void this.refreshEnemyBenchForCurrentOpponent();
    } else {
      this.clearEnemyBenchUnits();
    }
    if (this.onlineMatchId) {
      void this.syncOnlineMatchState();
    }

    // Opening Shield Hextech Augment (开局圣盾) + Synergy % Shields (幽冥古境 / 重装护卫)
    for (const unit of this.getPlayerBoardUnits()) {
      let openShield = this.augmentMod.startShieldAmount;
      for (const syn of this.activeSynergies) {
        if (!syn.bonus?.startShieldPercent) continue;
        if (syn.bonus.teamWide || unit.state.config.traits.includes(syn.traitId)) {
          openShield += Math.round(unit.state.maxHp * syn.bonus.startShieldPercent);
        }
      }
      if (openShield > 0) {
        this.addTimedShield(unit, openShield, 8.0, 'trait_open_shield');
        this.emitFloatingPopup(unit, openShield, 'shield');
      }
    }

    // Demacia Synergy: Grant Radiant Elite Combat Blessing (+42 AD, +48 AP, +35 Armor/MR, +16% Damage Amp) — Emblem & Red-flip safe!
    const demaciaSyn = this.activeSynergies.find((s) => s.traitId === 'demacia' && s.bonus?.demaciaRadiantCount);
    if (demaciaSyn && demaciaSyn.bonus?.demaciaRadiantCount) {
      const localTeam: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
      const demacians = this.units
        .filter(
          (u) =>
            u.state.alive &&
            u.state.benchSlot === null &&
            u.state.team === localTeam &&
            getUnitEffectiveTraits(u.state.config.traits, u.state.items).includes('demacia'),
        )
        .sort((a, b) => b.state.star * 10 + b.state.config.cost - (a.state.star * 10 + a.state.config.cost))
        .slice(0, demaciaSyn.bonus.demaciaRadiantCount);
      for (const elite of demacians) {
        elite.state.computedAd += 42;
        elite.state.computedAp += 48;
        elite.state.computedArmor += 35;
        elite.state.computedMr += 35;
        elite.state.computedDamageAmp += 0.16;
        this.vfx.spawnCastBurst(elite.view.root.position, 'gold');
      }
      if (demacians.length > 0) {
        this.pushLog(`⚜️ 【圣穹光庭光明赐福】${demacians.map((d) => d.state.config.name).join('、')} 获得临时光明神装加持！`);
      }
    }

    // Authentic 《星穹弈境》 Home vs Away (主场 vs 客场) Starlight Portal Entrance Animation (1.15s intro before combat ticks!)
    const curOppBot = this.currentOpponentBotId
      ? this.bots.find((b) => b.id === this.currentOpponentBotId)
      : undefined;
    this.combatIsAway =
      roundDef.kind === 'pvp' &&
      (this.pvpCanonicalFlip ||
        (!this.serverAuthoritativeClock && this.roundIndex % 2 === 1 && Boolean(curOppBot)));
    this.combatIntroTimer = this.battleMode === 'tftMatch' ? this.combatIntroDuration : 0;
    this.combatDeparturePlayed = false;

    if (this.battleMode === 'tftMatch') {
      const oppLabel = curOppBot?.name ?? '敌方军团';
      if (roundDef.kind === 'pvp') {
        this.callbacks.onSkillBanner(
          this.combatIsAway
            ? `🌀 客场远征 · 传送至【${oppLabel}】棋盘！`
            : `🏠 主场迎战 · 【${oppLabel}】军团传送降临！`,
        );
      } else {
        this.callbacks.onSkillBanner(`⚔️ ${roundDef.label} ${roundDef.title} — 野怪军团降临！`);
      }
    }

    // Reveal all hidden enemy units onto the board & initialize Starlight Portal Warp-In animation!
    const arrivingTeam: 'player' | 'enemy' = this.combatIsAway ? 'player' : 'enemy';
    for (const unit of this.units) {
      if (unit.state.team === 'enemy' && !unit.view.root.isEnabled() && this.scoutTargetId === null) {
        unit.view.root.setEnabled(true);
      }
      // Combat officially starts -> on-board player units turn to face the enemy (0), enemies face player (Math.PI)!
      if (unit.state.benchSlot === null && unit.state.alive) {
        const combatRot = unit.state.team === 'player' ? 0 : Math.PI;
        unit.state.rotationY = combatRot;
        unit.view.root.rotation.y = combatRot;
      }
      if (
        this.combatIntroTimer > 0 &&
        unit.state.benchSlot === null &&
        unit.state.alive &&
        unit.state.team === arrivingTeam
      ) {
        unit.view.root.position.y = 2.6;
        unit.view.root.scaling.set(0.22, 0.22, 0.22);
        this.vfx.spawnCastBurst(
          new Vector3(unit.state.worldX, 0.25, unit.state.worldZ),
          this.combatIsAway ? 'gold' : 'arcane',
        );
      }
    }

    // Authentic TFT Home vs Away Little Legend Positioning:
    // On AWAY rounds (客场), teleport Little Legend to bottom-left starting corner (-8.55, -7.15);
    // on HOME rounds (主场), keep Little Legend right where the player positioned it!
    if (this.combatIsAway && this.scoutTargetId === null) {
      this.littleLegend.teleportTo(-8.55, -7.15, Math.PI * 0.25);
    }

    // Authentic 《星穹弈境》 3★ 5-Cost Legendary Passive: Permanent CC Immunity (Unstoppable) + Golden Aura!
    for (const unit of this.units) {
      if (unit.state.alive && unit.state.benchSlot === null && unit.state.config.cost === 5 && unit.state.star === 3) {
        unit.state.ragnarokTimer = Math.max(unit.state.ragnarokTimer, 35);
        unit.state.qssTimer = Math.max(unit.state.qssTimer, 35);
        unit.view.setRagnarok(true);
        this.vfx.spawnCastBurst(unit.view.root.position, 'gold');
        this.emitFloatingPopup(unit, 0, 'shield', '👑三星五费霸体');
      }
    }

    // Authentic Ornn Artifact: Hullcrusher (破舰者 — isolated from adjacent allies => +600 Max HP!)
    const activeBoardUnits = this.units.filter((u) => u.state.alive && u.state.benchSlot === null);
    for (const unit of activeBoardUnits) {
      if (!unit.passives.has('hullcrusher_isolated')) continue;
      const hasAdjacentAlly = activeBoardUnits.some(
        (other) =>
          other.state.uid !== unit.state.uid &&
          other.state.team === unit.state.team &&
          hexDistance(unit.state.hex, other.state.hex) === 1,
      );
      if (!hasAdjacentAlly) {
        unit.state.maxHp += 600;
        unit.state.hp += 600;
        this.vfx.spawnCastBurst(unit.view.root.position, 'gold');
        this.emitFloatingPopup(unit, 600, 'shield', '⚓破舰 +600HP');
      }
    }

    // Authentic TFT Combat-Start Item Passives (Quicksilver 14s CC Immunity / Crownguard / Adaptive Helm / Hand of Justice / Evenshroud)!
    for (const unit of activeBoardUnits) {
      if (unit.passives.has('quicksilver_cc')) {
        unit.state.qssTimer = Math.max(unit.state.qssTimer, 14);
        unit.state.stunTimer = 0;
        unit.state.knockup = null;
        this.vfx.spawnCastBurst(unit.view.root.position, 'frost');
        this.emitFloatingPopup(unit, 0, 'shield', '🛡️水银免控 14s');
      }
      if (unit.passives.has('crownguard_shield')) {
        const cgShield = Math.round(unit.state.maxHp * 0.25);
        this.addTimedShield(unit, cgShield, 8.0, 'item_crownguard');
        unit.state.crownguardTimer = 8.0;
        unit.state.crownguardConverted = false;
        unit.view.setShielded(true);
        this.emitFloatingPopup(unit, cgShield, 'shield', '👑冕卫盾');
      }
      if (unit.passives.has('adaptive_helm_stance')) {
        const isFront2Rows = unit.state.team === 'player' ? unit.state.hex.row <= 5 : unit.state.hex.row >= 2;
        if (isFront2Rows) {
          unit.state.adaptiveMode = 'front';
          unit.state.computedArmor += 40;
          unit.state.computedMr += 40;
          this.emitFloatingPopup(unit, 40, 'shield', '🪖磐石+40双抗');
        } else {
          unit.state.adaptiveMode = 'back';
          unit.state.computedAp += 15;
          this.emitFloatingPopup(unit, 15, 'shield', '🪖秘术回蓝');
        }
      }
      if (unit.passives.has('hand_of_justice_roll')) {
        if (this.combatRand() < 0.5) {
          unit.state.hojMode = 'power';
          unit.state.computedAd += 15;
          unit.state.computedAp += 15;
          this.emitFloatingPopup(unit, 15, 'shield', '⚖️正义·暴怒');
        } else {
          unit.state.hojMode = 'vamp';
          unit.state.computedOmnivamp = Math.min(0.85, unit.state.computedOmnivamp + 0.15);
          this.emitFloatingPopup(unit, 15, 'heal', '⚖️正义·嗜血');
        }
      }
      if (unit.passives.has('evenshroud_aura')) {
        unit.state.evenshroudBonusTimer = 10.0;
        unit.state.computedArmor += 25;
        unit.state.computedMr += 25;
      }
    }

    // Authentic Ornn Artifact: Trickster's Glass (欺诈师之镜 — spawns a real 70% HP 3D Mirror Clone!)
    // Allow cloning BOTH normal champions AND persistent trait summons (e.g., Piltover T-Hex); only exclude spell_temp clones!
    for (const unit of activeBoardUnits) {
      if (!unit.passives.has('tricksters_clone') || unit.state.summonKind === 'spell_temp') continue;
      const cloneHex = this.findNearestFreeHex(unit.state.hex, unit.state.uid, 3);
      void this.spawnUnit(`clone_${this.nextUidCounter++}`, unit.state.config, cloneHex, {
        team: unit.state.team,
        star: unit.state.star,
        items: [],
        benchSlot: null,
      }).then((cloneUnit) => {
        if (!cloneUnit || this.disposed || this.phase !== 'combat') {
          cloneUnit?.view.dispose();
          return;
        }
        cloneUnit.state.summonKind = 'spell_temp';
        cloneUnit.state.cannotEquipItems = true;
        cloneUnit.state.cannotSell = true;
        if (unit.state.config.id === 'summon_thex') {
          cloneUnit.view.setBossVisual(unit.state.star === 3 ? 1.75 : unit.state.star === 2 ? 1.45 : 1.22);
        }
        cloneUnit.state.maxHp = Math.max(100, Math.round(unit.state.maxHp * 0.7));
        cloneUnit.state.hp = cloneUnit.state.maxHp;
        cloneUnit.state.maxMana = Math.round(unit.state.maxMana * 1.3);
        cloneUnit.state.computedAd = unit.state.computedAd;
        cloneUnit.state.computedAp = unit.state.computedAp;
        cloneUnit.state.computedAs = unit.state.computedAs;
        cloneUnit.state.computedArmor = unit.state.computedArmor;
        cloneUnit.state.computedMr = unit.state.computedMr;
        cloneUnit.state.computedRange = unit.state.computedRange;
        cloneUnit.state.computedCritChance = unit.state.computedCritChance;
        cloneUnit.state.computedCritMult = unit.state.computedCritMult;
        this.units.push(cloneUnit);
        this.vfx.spawnShadowEffect(cloneUnit.view.root.position, true);
        this.emitFloatingPopup(cloneUnit, 0, 'shield', '🪞镜像分身');
      });
    }

    // Trigger opening backline jump ONLY for board units (never bench units!)
    for (const unit of this.units) {
      if (
        unit.state.alive &&
        unit.state.benchSlot === null &&
        unit.state.config.jumpsToBackline &&
        !unit.state.hasPerformedOpeningJump
      ) {
        this.initiateBacklineJump(unit);
      }
    }

    this.emitHudSnapshot();
  }

  private async rebuildEnemyUnitsFromRoster(opp: BotPlayerState, revealImmediately = true): Promise<void> {
    if (this.disposed) return;
    const desiredSig = opp.board
      .map((u) => `${u.configId}:${u.star}:${u.hex.col},${u.hex.row}:${u.items.join('.')}`)
      .sort()
      .join('|');
    const currentSig = this.units
      .filter((u) => u.state.team === 'enemy' && u.state.benchSlot === null)
      .map((u) => `${u.state.config.id}:${u.state.star}:${u.state.hex.col},${u.state.hex.row}:${u.state.items.join('.')}`)
      .sort()
      .join('|');
    if (desiredSig === currentSig && currentSig.length > 0) return;

    for (let i = this.units.length - 1; i >= 0; i--) {
      if (this.units[i].state.team === 'enemy') {
        this.unitBarElements.delete(this.units[i].state.uid);
        this.units[i].view.dispose();
        this.units.splice(i, 1);
      }
    }
    const spawned = await Promise.all(
      opp.board.map((bu) => {
        const cfg = UNIT_CONFIG_MAP[bu.configId];
        if (!cfg) return Promise.resolve(null);
        return this.spawnUnit(`e_${this.nextUidCounter++}`, cfg, bu.hex, {
          team: 'enemy',
          star: bu.star,
          items: bu.items,
        });
      }),
    );
    if (this.disposed) {
      for (const e of spawned) e?.view.dispose();
      return;
    }
    const shouldShowEnemy =
      revealImmediately &&
      this.phase !== 'prep' &&
      !this.scoutTargetId &&
      !this.spectatorMode &&
      !this.carousel.isActive();
    for (const e of spawned) {
      if (e) {
        e.view.root.setEnabled(shouldShowEnemy);
        if (shouldShowEnemy) {
          this.vfx.spawnShadowEffect(e.view.root.position, false);
        }
        this.units.push(e);
      }
    }
    this.recomputeAllUnitStats();
  }

  private async refreshEnemyUnitsFromRemoteHuman(remoteOpp: BotPlayerState): Promise<void> {
    if (this.phase !== 'combat') return;
    await this.rebuildEnemyUnitsFromRoster(remoteOpp, true);
  }

  /**
   * Authentic TFT / 《星穹弈境》 Assassin Opening Jump:
   * Leaps directly to the mirror column on the enemy's backline row (col, backlineRow),
   * or the nearest unoccupied hex if taken — then acquires the nearest enemy ONLY after landing!
   */
  private initiateBacklineJump(assassin: UnitEntity): void {
    const backlineRow = assassin.state.team === 'player' ? 0 : BOARD_ROWS - 1;
    const mirrorCol = Math.min(BOARD_COLS - 1, Math.max(0, assassin.state.hex.col));
    const desiredHex: HexCoord = { col: mirrorCol, row: backlineRow };

    // Exclude other units that are currently jumping away from their starting hexes
    const occupied = new Set(
      this.units
        .filter(
          (u) =>
            u.state.alive &&
            u.state.uid !== assassin.state.uid &&
            !u.state.jumping &&
            !(u.state.config.jumpsToBackline && !u.state.hasPerformedOpeningJump),
        )
        .map((u) => hexKey(u.state.hex.col, u.state.hex.row)),
    );

    let landingHex: HexCoord = desiredHex;
    if (occupied.has(hexKey(desiredHex.col, desiredHex.row))) {
      // BFS outward from mirror backline hex, prioritizing backline row first
      const visited = new Set<string>([hexKey(desiredHex.col, desiredHex.row)]);
      const queue: HexCoord[] = [desiredHex];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        const neighbors = getHexNeighbors(cur).sort(
          (a, b) => Math.abs(a.row - backlineRow) - Math.abs(b.row - backlineRow),
        );
        for (const n of neighbors) {
          const nk = hexKey(n.col, n.row);
          if (visited.has(nk)) continue;
          visited.add(nk);
          if (!occupied.has(nk)) {
            landingHex = n;
            queue.length = 0;
            break;
          }
          queue.push(n);
        }
      }
    }

    const destWorld = hexToWorld(landingHex.col, landingHex.row);
    assassin.state.hasPerformedOpeningJump = true;
    assassin.state.targetUid = null; // Will acquire nearest enemy AFTER landing!
    assassin.state.jumping = {
      startX: assassin.state.worldX,
      startZ: assassin.state.worldZ,
      endX: destWorld.x,
      endZ: destWorld.z,
      elapsed: 0,
      duration: 0.62,
      height: 4.5,
      targetHex: landingHex,
    };

    const dx = destWorld.x - assassin.state.worldX;
    const dz = destWorld.z - assassin.state.worldZ;
    assassin.state.rotationY = Math.atan2(dx, dz);
    assassin.view.root.rotation.y = assassin.state.rotationY;
    assassin.view.playAnim('move', 1.5, true);
    this.vfx.spawnShadowEffect(new Vector3(assassin.state.worldX, 0.3, assassin.state.worldZ), false);
    this.sound.playAssassinJump();
    this.callbacks.onSkillBanner(`🗡️ ${assassin.state.config.name} · 对位跃迁至敌方后排！`);
  }

  public resetToPrep(): void {
    if (this.battleMode === 'tftMatch') {
      void this.rebuildBoardUnits('tftMatch');
      return;
    }
    this.phase = 'prep';
    this.timerSeconds = 30;
    this.arena.setHexVisibilityForPhase('prep');
    this.resetPlayerUnitsToPrepPositions();
    this.recomputeAllUnitStats();
    this.pushLog('🔄 棋盘已重置，可拖动己方英雄自由布阵');
    this.emitHudSnapshot();
  }

  public triggerAllUltimatesTest(): void {
    if (this.phase === 'prep') {
      this.startCombat();
    }
    for (const u of this.units) {
      if (u.state.alive && u.state.config.skill) {
        u.state.mana = u.state.maxMana;
        u.state.attackCooldown = Math.min(u.state.attackCooldown, 0.08);
      }
    }
    this.pushLog('⚡ 全场满蓝充能！双方全英雄即将同时释放终极技能！');
  }

  public selectUnitByUid(uid: string): void {
    this.selectUnit(uid);
  }

  public setSpeedMultiplier(_speed: 1 | 2): void {
    this.speedMultiplier = 1;
    this.emitHudSnapshot();
  }

  public setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
  }

  public setBoardCameraOrbitAllowed(allowed: boolean): void {
    this.allowBoardCameraOrbit = Boolean(allowed);
    this.applyCameraOrbitConstraint();
  }

  public setKeepCombatCorpses(keep: boolean): void {
    this.keepCombatCorpses = Boolean(keep);
  }

  private getLockedCameraAlpha(): number {
    if (this.carousel?.isActive()) return this.carouselCameraAlpha;
    return -Math.PI / 2;
  }

  private getLockedCameraBeta(): number {
    if (this.lobbyShowcaseActive) return this.roomModeActive ? 1.38 : 1.14;
    if (this.carousel?.isActive()) return 0.78;
    // Higher top-down TFT Mobile pitch (0.56 rad ≈ 58° elevation) so back-row (row 7) & bench units NEVER visually overlap!
    return this.cameraPreset === 'low' ? 0.78 : 0.56;
  }

  private enforceLockedCameraFrame(): void {
    if (this.allowBoardCameraOrbit) return;
    const lockedAlpha = this.getLockedCameraAlpha();
    const lockedBeta = this.getLockedCameraBeta();
    this.camera.inertialAlphaOffset = 0;
    this.camera.inertialBetaOffset = 0;
    this.camera.inertialPanningX = 0;
    this.camera.inertialPanningY = 0;
    this.camera.alpha = lockedAlpha;
    this.camera.beta = lockedBeta;
  }

  private applyCameraOrbitConstraint(): void {
    const lockedAlpha = this.getLockedCameraAlpha();
    const lockedBeta = this.getLockedCameraBeta();
    const pointers = this.camera.inputs?.attached?.pointers as
      | {
          buttons?: number[];
          multiTouchPanning?: boolean;
          multiTouchPanAndZoom?: boolean;
        }
      | undefined;
    const kb = this.camera.inputs?.attached?.keyboard as
      | {
          keysLeft?: number[];
          keysRight?: number[];
          keysUp?: number[];
          keysDown?: number[];
        }
      | undefined;

    if (!this.allowBoardCameraOrbit) {
      this.camera.inertialAlphaOffset = 0;
      this.camera.inertialBetaOffset = 0;
      this.camera.inertialPanningX = 0;
      this.camera.inertialPanningY = 0;
      this.camera.alpha = lockedAlpha;
      this.camera.beta = lockedBeta;
      this.camera.lowerAlphaLimit = lockedAlpha;
      this.camera.upperAlphaLimit = lockedAlpha;
      this.camera.lowerBetaLimit = lockedBeta;
      this.camera.upperBetaLimit = lockedBeta;
      // Disable 3D rotation & horizontal panning completely at the Babylon input driver level;
      // ONLY mouse wheel zoom & two-finger pinch zoom remain active!
      this.camera.panningSensibility = 0;
      this.camera.angularSensibilityX = 1_000_000;
      this.camera.angularSensibilityY = 1_000_000;
      if (pointers) {
        pointers.buttons = [];
        pointers.multiTouchPanning = false;
        pointers.multiTouchPanAndZoom = false;
      }
      if (kb) {
        kb.keysLeft = [];
        kb.keysRight = [];
        kb.keysUp = [];
        kb.keysDown = [];
      }
    } else {
      this.camera.lowerAlphaLimit = lockedAlpha - 0.45;
      this.camera.upperAlphaLimit = lockedAlpha + 0.45;
      this.camera.lowerBetaLimit = 0.44;
      this.camera.upperBetaLimit = 1.15;
      this.camera.panningSensibility = 1200;
      this.camera.angularSensibilityX = 1000;
      this.camera.angularSensibilityY = 1000;
      if (pointers) {
        pointers.buttons = [0, 1, 2];
        pointers.multiTouchPanning = true;
        pointers.multiTouchPanAndZoom = true;
      }
      if (kb) {
        kb.keysLeft = [37];
        kb.keysRight = [39];
        kb.keysUp = [38];
        kb.keysDown = [40];
      }
    }
  }

  public toggleCarouselHomeView(): void {
    if (!this.carousel.isActive()) return;
    this.carouselViewingHome = !this.carouselViewingHome;
    if (this.carouselViewingHome) {
      this.carousel.setIslandVisible(false);
      this.arena.setArenaVisible(true);
      this.setOwnArenaVisibility(true);
    } else {
      this.setOwnArenaVisibility(false);
      this.arena.setArenaVisible(false);
      this.carousel.setIslandVisible(true);
    }
    this.emitHudSnapshot();
  }

  private isPointerInSellZone(pointerY: number, pointerX = -1): boolean {
    if (pointerX < 0 || pointerY < 0) return false;
    const w = this.canvas.clientWidth || 844;
    const h = this.canvas.clientHeight || 390;
    const isMobileViewport = w <= 960 || h <= 540;
    if (!isMobileViewport) {
      // PC & Pad: normal bottom shop tray drop-to-sell zone (NO corner fan zones!)
      const shopEl = document.querySelector('.tft-shop-tray') as HTMLElement | null;
      if (shopEl) {
        const rect = shopEl.getBoundingClientRect();
        if (rect.width > 40 && rect.height > 40) {
          const canvasRect = this.canvas.getBoundingClientRect();
          const cx = canvasRect.left + pointerX;
          const cy = canvasRect.top + pointerY;
          return cx >= rect.left - 18 && cx <= rect.right + 18 && cy >= rect.top - 16 && cy <= rect.bottom + 18;
        }
      }
      return pointerY >= h - 190 && pointerX >= w * 0.14 && pointerX <= w * 0.86;
    }
    // Mobile ONLY: Strict Quarter-Circle Corner Fan Hit-Test (bottom-left AND bottom-right corners!)
    const radius = Math.min(118, Math.max(86, Math.round(Math.min(w, h) * 0.28)));
    const dy = h - pointerY;
    if (dy < 0 || dy > radius) return false;
    const inLeftFan = pointerX <= radius && pointerX * pointerX + dy * dy <= radius * radius;
    const dxRight = w - pointerX;
    const inRightFan = dxRight >= 0 && dxRight <= radius && dxRight * dxRight + dy * dy <= radius * radius;
    return inLeftFan || inRightFan;
  }

  public setCameraPreset(preset: 'low' | 'high'): void {
    this.cameraPreset = preset;
    if (preset === 'low') {
      this.camera.beta = 0.78;
      this.camera.fov = 0.56;
      this.camera.target.set(0, 0.5, -1.0);
    } else {
      this.camera.beta = 0.56;
      this.camera.fov = 0.58;
      this.camera.target.set(0, 0.15, -1.25);
    }
    this.applyCameraOrbitConstraint();
    this.updateResponsiveCamera();
  }

  private playerArenaTheme: ArenaThemeId = 'starlight';

  private getActiveEnemyInterestGold(): number {
    if (this.scoutTargetId) {
      const scouted = this.bots.find((b) => b.id === this.scoutTargetId);
      return scouted ? getInterestGold(scouted.economy.gold) : 0;
    }
    if (this.phase === 'combat' && this.currentOpponentBotId) {
      const opp = this.bots.find((b) => b.id === this.currentOpponentBotId);
      return opp ? getInterestGold(opp.economy.gold) : 0;
    }
    return 0;
  }

  private resolveArenaThemeForPlayer(playerId: string): ArenaThemeId {
    if (!playerId || playerId === 'player') {
      return this.playerArenaTheme;
    }
    const mythicPool: ArenaThemeId[] = [
      'starlight',
      'starlight',
      'starlight',
      'volcano',
      'sakura',
      'cyber',
      'emerald',
      'atlantis',
      'pirate',
      'spaceship',
      'celestial',
      'skycity',
      'undead',
      'castle',
    ];
    let h = 0;
    for (let i = 0; i < playerId.length; i++) h = (h * 31 + playerId.charCodeAt(i)) | 0;
    return mythicPool[Math.abs(h) % mythicPool.length];
  }

  public setArenaTheme(theme: ArenaThemeId): void {
    this.playerArenaTheme = theme || 'starlight';
    if (!this.scene || !this.arena) return;
    if (this.scoutTargetId === null) {
      this.arena.applyArenaTheme(this.playerArenaTheme);
      this.arena.setInterestOrbs(this.getPlayerInterestGold(), this.getActiveEnemyInterestGold());
    }
  }

  public setQuality(preset: QualityPreset): void {
    this.quality = preset;
    if (preset === 'high') {
      const maxDpr = this.isMobileDevice ? 1.15 : 1.5;
      this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, maxDpr));
      this.arena.setGlowEnabled(!this.isMobileDevice && !this.thermalDowngraded);
      this.pipeline.fxaaEnabled = !this.isMobileDevice;
      this.pipeline.sharpenEnabled = !this.isMobileDevice && !this.thermalDowngraded;
    } else {
      this.engine.setHardwareScalingLevel(this.isMobileDevice ? 1.15 : 1.0);
      this.arena.setGlowEnabled(false);
      this.pipeline.fxaaEnabled = false;
      this.pipeline.sharpenEnabled = false;
    }
    this.emitHudSnapshot();
  }

  private moveLittleLegendToPointer(): void {
    if (this.spectatorMode) return;
    if (this.carousel.isActive() && !this.carousel.isPlayerReleased()) return;
    const ray = this.scene.createPickingRay(
      this.scene.pointerX,
      this.scene.pointerY,
      Matrix.Identity(),
      this.camera,
    );
    if (Math.abs(ray.direction.y) <= 0.001) return;
    const t = -ray.origin.y / ray.direction.y;
    if (t <= 0) return;
    const hitX = ray.origin.x + ray.direction.x * t;
    const hitZ = ray.origin.z + ray.direction.z * t;
    this.autoCollectOrbs = false;
    if (this.lobbyShowcaseActive) {
      if (this.roomModeActive) {
        // Room Mode: strictly clamp to marble floor below baseboard & left of right chat!
        const [tx, tz] = this.clampRoomFloorPoint(hitX, hitZ);
        this.littleLegend.moveTo(tx, tz, 18.0);
        // Pause auto-roam briefly so the player stays in full manual control
        this.roomSelfNextRoamAt = performance.now() + 9000;
      } else {
        // Lobby Mode: stay cleanly on the floating golden Sanctuary Pedestal
        const dx = hitX;
        const dz = hitZ - -1.6;
        const d = Math.hypot(dx, dz);
        const maxR = 2.55;
        const tx = d > maxR ? (dx / d) * maxR : hitX;
        const tz = d > maxR ? -1.6 + (dz / d) * maxR : hitZ;
        this.littleLegend.moveTo(tx, tz, 6.0);
      }
    } else {
      const tx = Math.max(-10.8, Math.min(10.8, hitX));
      const tz = Math.max(-10.4, Math.min(10.4, hitZ));
      this.littleLegend.moveTo(tx, tz);
      const now = performance.now();
      if (now - this.lastSteerSyncAt >= 150) {
        this.lastSteerSyncAt = now;
        this.scheduleRealtimeSync();
      }
    }
  }

  private setupPointerInteractions(): void {
    window.addEventListener('keydown', this.handleArrowKeyDown);
    window.addEventListener('keyup', this.handleArrowKeyUp);

    this.scene.onPointerObservable.add((pointerInfo) => {
      if (this.pinchActive) return;
      if (document.documentElement.classList.contains('force-landscape-rot') && pointerInfo.event) {
        const pe = pointerInfo.event as PointerEvent;
        const rect = this.canvas.getBoundingClientRect();
        this.scene.pointerX = pe.clientY - rect.top;
        this.scene.pointerY = rect.right - pe.clientX;
      }
      if (pointerInfo.type === PointerEventTypes.POINTERDOWN) {
        this.sound.unlock();
        const evt = pointerInfo.event as PointerEvent;
        const isRightClick = evt.button === 2;
        const isTouchPointer = evt.pointerType === 'touch';
        // Unified 3D Cone Picking (Base = Foot Disk, Apex = Model Head): smooth hero drag & item targeting!
        const activeCandidates = this.spectatorMode || this.scoutTargetId ? this.getActiveDisplayUnits() : this.units;
        const pickedUnit = this.pickUnitByCone(
          this.scene.pointerX,
          this.scene.pointerY,
          activeCandidates,
        );
        const clickedUid = pickedUnit?.state.uid ?? null;

        // 1a. Pure Dead/Friend Spectate Mode: read-only Hero Inspector only (no Little Legend movement!)
        if (this.spectatorMode) {
          if (clickedUid) {
            const inspected = this.getActiveDisplayUnits().find((u) => u.state.uid === clickedUid);
            if (inspected) {
              if (this.selectedUnitUid === clickedUid) {
                this.clearUnitSelection();
              } else {
                this.selectUnit(clickedUid);
              }
              return;
            }
          }
          if (this.selectedUnitUid !== null) {
            this.clearUnitSelection();
          }
          return;
        }

        // 1b. Live Scouting Another Player's 3D Board (Item #5):
        // - Left-clicking a champion opens read-only Hero Inspector
        // - PC Right-Click (or mobile touch tap) moves OUR visiting Little Legend smoothly across their board!
        if (this.scoutTargetId) {
          if (!isRightClick && clickedUid) {
            const inspected = this.getActiveDisplayUnits().find((u) => u.state.uid === clickedUid);
            if (inspected) {
              if (this.selectedUnitUid === clickedUid) {
                this.clearUnitSelection();
              } else {
                this.selectUnit(clickedUid);
              }
              return;
            }
          }
          if (this.selectedUnitUid !== null) {
            this.clearUnitSelection();
          }
          if (isRightClick || isTouchPointer) {
            this.moveLittleLegendToPointer();
            this.steeringLittleLegend = isRightClick;
          }
          return;
        }

        // 1. Little Legend Movement Control:
        //    - PC Mouse: Strictly RIGHT-CLICK (button === 2) moves/steers Little Legend so missed Left-Click hero drags NEVER walk the Little Legend!
        //    - Mobile Touch: Tap in Carousel / Lobby moves Little Legend cleanly.
        if (isRightClick) {
          this.moveLittleLegendToPointer();
          this.steeringLittleLegend = true;
          return;
        }
        if (this.lobbyShowcaseActive || this.carousel.isActive()) {
          this.moveLittleLegendToPointer();
          this.steeringLittleLegend = this.carousel.isActive();
          return;
        }

        // 2. Clicked/Tapped a 3D Champion Unit (strictly via its Ground Foot Disk!)
        if (clickedUid && pickedUnit) {
          const unit = pickedUnit;
          const isOwned = this.isLocalOwnedUnit(unit);
          if (this.armedConsumable && isOwned) {
            if (this.armedConsumable === 'remover') {
              this.useMagneticRemoverOnUnit(clickedUid);
            } else if (this.armedConsumable === 'reforger') {
              this.useItemReforgerOnUnit(clickedUid);
            } else if (this.armedConsumable === 'duplicator') {
              void this.useChampionDuplicatorOnUnit(clickedUid, false);
            } else if (this.armedConsumable === 'lesser_duplicator') {
              void this.useChampionDuplicatorOnUnit(clickedUid, true);
            }
            return;
          }
          if (this.magneticRemoverArmed && isOwned) {
            this.useMagneticRemoverOnUnit(clickedUid);
            return;
          }
          if (this.selectedItemIndex !== null && isOwned) {
            this.equipSelectedItemOnUnit(clickedUid);
            return;
          }

          // Authentic 《星穹弈境》 Mobile & PC UX:
          // DO NOT open Hero Inspector on POINTERDOWN! Wait to see whether this is a DRAG (> 9px) or a clean TAP!
          const canDrag =
            unit.state.team === 'player' &&
            !unit.isCanonicalClone &&
            (this.phase === 'prep' || unit.state.benchSlot !== null);
          this.pointerDownUnit = unit;
          this.pointerDownScreenX = this.scene.pointerX;
          this.pointerDownScreenY = this.scene.pointerY;
          this.pointerDownCanDrag = canDrag;
          this.dragGrabOffsetX = 0;
          this.dragGrabOffsetZ = 0;
          if (canDrag) {
            // Preserve exact grab offset on the ground plane so grabbing anywhere inside the hero's 3D cone
            // (foot, torso, or head) NEVER causes the hero to jump backwards when drag starts!
            const downRay = this.scene.createPickingRay(
              this.scene.pointerX,
              this.scene.pointerY,
              Matrix.Identity(),
              this.camera,
            );
            if (Math.abs(downRay.direction.y) > 0.001) {
              const downT = -downRay.origin.y / downRay.direction.y;
              const downX = downRay.origin.x + downRay.direction.x * downT;
              const downZ = downRay.origin.z + downRay.direction.z * downT;
              this.dragGrabOffsetX = unit.view.root.position.x - downX;
              this.dragGrabOffsetZ = unit.view.root.position.z - downZ;
            }
            // Detach camera immediately so touch drag never zooms/pans the arena
            this.camera.detachControl();
          }
          return;
        }

        // 3. Clicked/Tapped EMPTY Arena Ground:
        //    - Dismiss any open Hero Inspector.
        //    - PC Left-Click / Left-Hold NEVER moves Little Legend (prevents accidental movement when missing a champion hitbox!).
        //    - Mobile Touch tap still lets touch players walk to pick up loot orbs cleanly (no hold-to-steer).
        if (this.selectedUnitUid !== null) {
          this.clearUnitSelection();
        }
        if (isTouchPointer) {
          this.moveLittleLegendToPointer();
        }
      } else if (pointerInfo.type === PointerEventTypes.POINTERMOVE) {
        // Promote stationary pointer-down on draggable ally into active drag once pointer moves >= 9px
        if (this.pointerDownUnit && !this.draggingUnit && this.pointerDownCanDrag) {
          const moveDist = Math.hypot(
            this.scene.pointerX - this.pointerDownScreenX,
            this.scene.pointerY - this.pointerDownScreenY,
          );
          if (moveDist >= 9) {
            this.draggingUnit = this.pointerDownUnit;
            this.draggingOverSellZone = false;
            // Immediately close any open Hero Inspector so dragging on mobile is 100% unobstructed!
            if (this.selectedUnitUid !== null) {
              this.clearUnitSelection();
            }
            this.emitHudSnapshot();
          }
        }

        if (this.draggingUnit) {
          const overSell =
            this.battleMode === 'tftMatch' &&
            this.isPointerInSellZone(this.scene.pointerY, this.scene.pointerX);
          if (overSell !== this.draggingOverSellZone) {
            this.draggingOverSellZone = overSell;
            this.emitHudSnapshot();
          }

          const ray = this.scene.createPickingRay(
            this.scene.pointerX,
            this.scene.pointerY,
            Matrix.Identity(),
            this.camera,
          );
          if (Math.abs(ray.direction.y) > 0.001) {
            const t = -ray.origin.y / ray.direction.y;
            const hitX = ray.origin.x + ray.direction.x * t + this.dragGrabOffsetX;
            const hitZ = ray.origin.z + ray.direction.z * t + this.dragGrabOffsetZ;
            this.draggingUnit.view.root.position.set(hitX, 0.45, hitZ);

            if (overSell) {
              this.arena.highlightBenchSlot(null);
              this.arena.highlightHex(null);
            } else {
              const benchIdx = worldToNearestBenchSlot(hitX, hitZ);
              if (benchIdx !== null) {
                this.arena.highlightBenchSlot(benchIdx);
                this.arena.highlightHex(null);
              } else {
                this.arena.highlightBenchSlot(null);
                const nearest = this.phase === 'prep' ? worldToNearestHex(hitX, hitZ) : null;
                if (nearest && isPlayerHex(nearest.row)) {
                  this.arena.highlightHex(nearest);
                  const hpWorld = hexToWorld(nearest.col, nearest.row);
                  this.arena.showAttackRangeRing(hpWorld.x, hpWorld.z, this.draggingUnit.state.computedRange);
                } else {
                  this.arena.highlightHex(null);
                  this.arena.hideAttackRangeRing();
                }
              }
            }
          }
        } else if (this.steeringLittleLegend) {
          // Continuous steering while PC Right-Click held, OR Left-Click/Touch held during Carousel!
          const moveEvt = pointerInfo.event as PointerEvent;
          const rightHeld = (moveEvt.buttons & 2) !== 0;
          const carouselHeld = this.carousel.isActive() && ((moveEvt.buttons & 1) !== 0 || moveEvt.pointerType === 'touch');
          if (rightHeld || carouselHeld) {
            this.moveLittleLegendToPointer();
          } else {
            this.steeringLittleLegend = false;
          }
        } else if (!this.lobbyShowcaseActive) {
          // Throttled analytical 3D cone hover pick (~18Hz, ZERO scene triangle raycasts!)
          const nowMs = performance.now();
          if (nowMs - this.lastHoverPickAtMs >= 55) {
            this.lastHoverPickAtMs = nowMs;
            const hoverUnit = this.pickUnitByCone(
              this.scene.pointerX,
              this.scene.pointerY,
              this.getActiveDisplayUnits(),
            );
            this.hoveredUnitUid = hoverUnit ? hoverUnit.state.uid : null;
          }
        }
      } else if (pointerInfo.type === PointerEventTypes.POINTERUP) {
        this.steeringLittleLegend = false;
        const tappedUnit = this.pointerDownUnit;
        const wasCanDrag = this.pointerDownCanDrag;
        this.pointerDownUnit = null;
        this.pointerDownCanDrag = false;

        if (this.draggingUnit) {
          const dragged = this.draggingUnit;
          const totalDragDist = Math.hypot(
            this.scene.pointerX - this.pointerDownScreenX,
            this.scene.pointerY - this.pointerDownScreenY,
          );
          const droppedInSellZone =
            this.battleMode === 'tftMatch' &&
            totalDragDist >= 24 &&
            this.isPointerInSellZone(this.scene.pointerY, this.scene.pointerX);
          this.draggingUnit = null;
          this.draggingOverSellZone = false;
          this.arena.highlightHex(null);
          this.arena.highlightBenchSlot(null);
          this.arena.hideAttackRangeRing();
          this.camera.attachControl(this.canvas, true);
          this.applyCameraOrbitConstraint();

          if (droppedInSellZone) {
            this.sellUnit(dragged.state.uid);
            return;
          }

          const pos = dragged.view.root.position;
          const benchIdx = worldToNearestBenchSlot(pos.x, pos.z);
          const nearestHex = this.phase === 'prep' ? worldToNearestHex(pos.x, pos.z) : null;

          if (benchIdx !== null) {
            if (dragged.state.summonKind === 'trait_persistent') {
              this.callbacks.onSkillBanner('🦖 羁绊召唤物【机巧星穹巨龙】仅可停留在棋盘布阵，不可收入备战席！');
              this.sound.playStunOrInterrupt();
            } else {
            // Dropped onto Bench Slot
            const occupant = this.units.find(
              (u) => u !== dragged && u.state.team === 'player' && u.state.benchSlot === benchIdx,
            );
            if (occupant) {
              if (dragged.state.benchSlot !== null) {
                occupant.state.benchSlot = dragged.state.benchSlot;
                occupant.initialBenchSlot = dragged.state.benchSlot;
              } else {
                occupant.state.benchSlot = null;
                occupant.initialBenchSlot = null;
                occupant.state.hex = { ...dragged.initialHex };
                occupant.initialHex = { ...dragged.initialHex };
              }
              const occPos =
                occupant.state.benchSlot !== null
                  ? getBenchSlotWorld(occupant.state.benchSlot)
                  : hexToWorld(occupant.state.hex.col, occupant.state.hex.row);
              const occRot = this.getUnitPrepRotationY(occupant.state.team, occupant.state.benchSlot);
              occupant.state.worldX = occPos.x;
              occupant.state.worldZ = occPos.z;
              occupant.state.rotationY = occRot;
              occupant.view.root.position.set(occPos.x, 0.06, occPos.z);
              occupant.view.root.rotation.y = occRot;
            }
            dragged.state.benchSlot = benchIdx;
            dragged.initialBenchSlot = benchIdx;
            }
          } else if (nearestHex && isPlayerHex(nearestHex.row)) {
            // Dropped onto Player Board Hex
            const occupant = this.units.find(
              (u) =>
                u !== dragged &&
                u.state.team === 'player' &&
                u.state.benchSlot === null &&
                u.state.hex.col === nearestHex.col &&
                u.state.hex.row === nearestHex.row,
            );
            const movingFromBenchToEmpty = dragged.state.benchSlot !== null && !occupant;
            const overCap =
              this.battleMode === 'tftMatch' &&
              movingFromBenchToEmpty &&
              this.getPlayerPopulationUnits().length >= this.getMaxPlayerBoardCount();

            if (overCap) {
              this.pushLog(
                `👥 人口已满（${this.getMaxPlayerBoardCount()}/${this.getMaxPlayerBoardCount()}）！请先购买经验升级或与场上英雄互换`,
              );
            } else {
              if (occupant) {
                if (dragged.state.benchSlot !== null) {
                  occupant.state.benchSlot = dragged.state.benchSlot;
                  occupant.initialBenchSlot = dragged.state.benchSlot;
                } else {
                  occupant.state.benchSlot = null;
                  occupant.initialBenchSlot = null;
                  occupant.state.hex = { ...dragged.initialHex };
                  occupant.initialHex = { ...dragged.initialHex };
                }
                const occPos =
                  occupant.state.benchSlot !== null
                    ? getBenchSlotWorld(occupant.state.benchSlot)
                    : hexToWorld(occupant.state.hex.col, occupant.state.hex.row);
                const occRot = this.getUnitPrepRotationY(occupant.state.team, occupant.state.benchSlot);
                occupant.state.worldX = occPos.x;
                occupant.state.worldZ = occPos.z;
                occupant.state.rotationY = occRot;
                occupant.view.root.position.set(occPos.x, 0.06, occPos.z);
                occupant.view.root.rotation.y = occRot;
              }
              dragged.state.benchSlot = null;
              dragged.initialBenchSlot = null;
              dragged.initialHex = { ...nearestHex };
              dragged.state.hex = { ...nearestHex };
            }
          }

          const finalPos =
            dragged.state.benchSlot !== null
              ? getBenchSlotWorld(dragged.state.benchSlot)
              : hexToWorld(dragged.state.hex.col, dragged.state.hex.row);
          const finalRot = this.getUnitPrepRotationY(dragged.state.team, dragged.state.benchSlot);
          dragged.state.worldX = finalPos.x;
          dragged.state.worldZ = finalPos.z;
          dragged.state.rotationY = finalRot;
          dragged.view.root.position.set(finalPos.x, 0.06, finalPos.z);
          dragged.view.root.rotation.y = finalRot;
          this.recomputeAllUnitStats();
          this.emitHudSnapshot();
        } else if (tappedUnit) {
          // Clean stationary TAP (< 9px drag) -> re-attach camera & toggle Hero Inspector!
          if (wasCanDrag) {
            this.camera.attachControl(this.canvas, true);
            this.applyCameraOrbitConstraint();
          }
          if (this.selectedUnitUid === tappedUnit.state.uid) {
            this.clearUnitSelection();
          } else {
            this.selectUnit(tappedUnit.state.uid);
          }
        }
      }
    });
  }

  private handleArrowKeyDown = (e: KeyboardEvent): void => {
    if (
      e.key !== 'ArrowUp' &&
      e.key !== 'ArrowDown' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight'
    ) {
      return;
    }
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (this.spectatorMode) return;
    e.preventDefault();
    this.heldArrowKeys.add(e.key);
  };

  private handleArrowKeyUp = (e: KeyboardEvent): void => {
    this.heldArrowKeys.delete(e.key);
  };

  private clearUnitSelection(): void {
    this.selectedUnitUid = null;
    this.arena.hideAttackRangeRing();
    for (const u of this.units) {
      u.view.setSelected(false);
    }
    this.emitHudSnapshot();
  }

  private selectUnit(uid: string): void {
    this.selectedUnitUid = uid;
    let selectedEntity: UnitEntity | null = null;
    for (const u of this.units) {
      const match = u.state.uid === uid;
      u.view.setSelected(match);
      if (match) selectedEntity = u;
    }
    if (
      selectedEntity &&
      this.phase === 'prep' &&
      selectedEntity.state.team === 'player' &&
      selectedEntity.state.benchSlot === null &&
      !this.scoutTargetId &&
      !this.spectatorMode
    ) {
      this.arena.showAttackRangeRing(
        selectedEntity.state.worldX,
        selectedEntity.state.worldZ,
        selectedEntity.state.computedRange,
      );
    } else {
      this.arena.hideAttackRangeRing();
    }
    this.emitHudSnapshot();
  }

  private tick(rawDt: number): void {
    const dt = rawDt * (this.phase === 'combat' ? this.speedMultiplier : 1);

    // Continuous 3D Chessboard visibility safeguard: NEVER allow chessboard to stay hidden outside Carousel/Lobby!
    if (!this.carousel.isActive() && !this.lobbyShowcaseActive) {
      if (this.carouselViewingHome) this.carouselViewingHome = false;
      this.arena.setArenaVisible(true);
    }

    this.vfx.update(dt);
    this.scoutVfx.update(rawDt);
    this.scoutLootOrbs.updateVisualsOnly(rawDt);
    if (this.scoutTargetId && this.scoutSimActive) {
      this.stepScoutBotCombat(rawDt, false);
    } else if (this.scoutCombatMap.size > 0) {
      this.interpolateRemoteSlots(this.scoutCombatMap, rawDt);
    }
    if (this.pvpMirrorMap.size > 0) {
      this.interpolateRemoteSlots(this.pvpMirrorMap, rawDt);
    }
    // Smooth PC Arrow-key Little Legend steering (works on BOTH home board & scouted boards!)
    if (
      this.heldArrowKeys.size > 0 &&
      !this.spectatorMode &&
      (!this.carousel.isActive() || this.carousel.isPlayerReleased())
    ) {
      let dx = 0;
      let dz = 0;
      if (this.heldArrowKeys.has('ArrowLeft')) dx -= 1;
      if (this.heldArrowKeys.has('ArrowRight')) dx += 1;
      if (this.heldArrowKeys.has('ArrowUp')) dz += 1;
      if (this.heldArrowKeys.has('ArrowDown')) dz -= 1;
      if (dx !== 0 || dz !== 0) {
        const len = Math.hypot(dx, dz);
        const rightIn = dx / len;
        const fwdIn = dz / len;
        const camAlpha = this.getLockedCameraAlpha();
        const worldDx = rightIn * -Math.sin(camAlpha) + fwdIn * -Math.cos(camAlpha);
        const worldDz = rightIn * Math.cos(camAlpha) + fwdIn * -Math.sin(camAlpha);
        const cur = this.littleLegend.getPosition();
        const step = 2.6;
        const nx = cur.x + worldDx * step;
        const nz = cur.z + worldDz * step;
        if (this.lobbyShowcaseActive) {
          if (this.roomModeActive) {
            const [tx, tz] = this.clampRoomFloorPoint(nx, nz);
            this.littleLegend.moveTo(tx, tz, 18.0);
            this.roomSelfNextRoamAt = performance.now() + 9000;
          } else {
            const rx = nx;
            const rz = nz - -1.6;
            const d = Math.hypot(rx, rz);
            const maxR = 2.55;
            this.littleLegend.moveTo(
              d > maxR ? (rx / d) * maxR : nx,
              d > maxR ? -1.6 + (rz / d) * maxR : nz,
              6.0,
            );
          }
        } else {
          this.littleLegend.moveTo(
            Math.max(-10.8, Math.min(10.8, nx)),
            Math.max(-10.4, Math.min(10.4, nz)),
          );
          const now = performance.now();
          if (now - this.lastSteerSyncAt >= 180) {
            this.lastSteerSyncAt = now;
            this.scheduleRealtimeSync();
          }
        }
      }
    }
    this.littleLegend.update(rawDt);
    if (this.lobbyShowcaseActive && this.roomModeActive) {
      const nowMs = performance.now();
      // Sample a random point strictly inside the marble floor below the wall/stairs baseboard!
      const pickRoomFloorPoint = (): [number, number] => {
        const rawZ = -3.8 + Math.random() * 6.9;
        const approxDepth = rawZ + 18.5;
        const rawX = (-0.40 + Math.random() * 0.57) * approxDepth;
        return this.clampRoomFloorPoint(rawX, rawZ);
      };
      if (nowMs >= this.roomSelfNextRoamAt) {
        this.roomSelfNextRoamAt = nowMs + 3800 + Math.random() * 4400;
        const [tx, tz] = pickRoomFloorPoint();
        this.littleLegend.moveTo(tx, tz, 16.0);
      }
      for (const comp of this.roomCompanionLegends.values()) {
        comp.view.update(rawDt);
        if (nowMs >= comp.nextRoamAt) {
          comp.nextRoamAt = nowMs + 3600 + Math.random() * 4400;
          const [tx, tz] = pickRoomFloorPoint();
          comp.view.moveTo(tx, tz, 16.0);
        }
      }
    }
    this.opponentLittleLegend.update(rawDt);
    // Rare, irregular, non-robotic Little Legend movement for Bot opponents (only during combat/scouting, NEVER in prep!):
    // Most bots stay calmly stationary; occasionally a random bot takes 1 organic step after a long unpredictable pause.
    if (
      this.battleMode === 'tftMatch' &&
      !this.carousel.isActive() &&
      this.phase !== 'prep' &&
      this.opponentLittleLegend.isVisible() &&
      this.currentOpponentBotId
    ) {
      const oppBot = this.bots.find((b) => b.id === this.currentOpponentBotId);
      const isBotOpp = Boolean(oppBot && !oppBot.isRemoteHuman);
      if (isBotOpp) {
        this.botLegendWanderTimer -= rawDt;
        if (this.botLegendWanderTimer <= 0) {
          this.botLegendWanderTimer = 14 + Math.random() * 20;
          if (Math.random() < 0.28) {
            const waypoints: Array<[number, number]> = [
              [8.4, 7.1],
              [6.2, 8.1],
              [2.4, 8.4],
              [-2.6, 8.3],
              [-6.4, 7.9],
              [-8.4, 6.8],
            ];
            const [wx, wz] = waypoints[Math.floor(Math.random() * waypoints.length)];
            this.opponentLittleLegend.moveTo(wx + (Math.random() - 0.5) * 0.9, wz + (Math.random() - 0.5) * 0.6);
          }
          if (Math.random() < 0.14 && (this.phase === 'defeat' || (oppBot?.economy.streak ?? 0) >= 4)) {
            this.opponentLittleLegend.triggerEmote();
          }
        }
      }
    }
    this.scoutLegend.update(rawDt);
    for (const vl of this.visitorLegends.values()) {
      vl.update(rawDt);
    }
    this.lobbySanctuary.update(rawDt);
    this.arena.update(rawDt);

    if (this.threeStarBannerTimer > 0) {
      this.threeStarBannerTimer -= rawDt;
      if (this.threeStarBannerTimer <= 0) {
        this.threeStarBannerTimer = 0;
        this.threeStarBanner = null;
        this.emitHudSnapshot();
      }
    }

    // Tactician red-vignette hit flash & camera micro-shake decay
    if (this.tacticianHitFlashTimer > 0) {
      this.tacticianHitFlashTimer = Math.max(0, this.tacticianHitFlashTimer - rawDt);
      if (this.tacticianHitFlashTimer === 0) {
        this.emitHudSnapshot();
      }
    }
    if (this.cameraShakeTimer > 0 && this.cameraShakeBaseTarget) {
      this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - rawDt);
      if (this.cameraShakeTimer > 0) {
        const mag = this.cameraShakeTimer * 0.45;
        this.camera.target.set(
          this.cameraShakeBaseTarget.x + (Math.random() - 0.5) * mag,
          this.cameraShakeBaseTarget.y + (Math.random() - 0.5) * mag * 0.6,
          this.cameraShakeBaseTarget.z + (Math.random() - 0.5) * mag,
        );
      } else {
        this.camera.target.copyFrom(this.cameraShakeBaseTarget);
        this.cameraShakeBaseTarget = null;
      }
    }

    // Proactive Auto-FPS Adaptive Stabilizer (gentle guard — NEVER degrades into blurry pixel soup!)
    if (!this.lobbyShowcaseActive && this.phase === 'combat') {
      const curFps = this.engine.getFps();
      if (curFps > 2 && curFps < 30) {
        this.lowFpsAccum += rawDt;
        if (this.lowFpsAccum >= 3.5) {
          this.lowFpsAccum = 0;
          if (this.quality === 'high') {
            this.setQuality('medium');
          } else if (this.adaptiveScaleStep < 1) {
            this.adaptiveScaleStep++;
            const curScale = this.engine.getHardwareScalingLevel();
            this.engine.setHardwareScalingLevel(Math.min(1.05, Number((curScale + 0.12).toFixed(2))));
          }
        }
      } else {
        this.lowFpsAccum = Math.max(0, this.lowFpsAccum - rawDt * 0.6);
      }
    }

    // Physical 3D Loot Orb magnetic pickup & airborne flying gold coins
    // Hard anti-exploit guard (#4): ONLY alive players in active match standing on their own board can collect orbs,
    // AND item-bearing orbs refuse pickup when item bench is 10/10 full (eliminating infinite gold/orb loops forever!).
    this.lootOrbs.updateFlyingCoins(rawDt, this.littleLegend.getPosition());
    if (
      this.lootOrbs.getOrbCount() > 0 &&
      this.matchResult === 'playing' &&
      this.playerHp > 0 &&
      !this.carousel.isActive() &&
      !this.lobbyShowcaseActive &&
      !this.scoutTargetId &&
      !this.spectatorMode
    ) {
      const canAcceptItem = () => this.itemInventory.length < CombatEngine.ITEM_BENCH_CAP;
      const { collected, blockedChampions, blockedItems } = this.lootOrbs.updateAndCollect(
        rawDt,
        this.littleLegend.getPosition(),
        2.15,
        (cid) => this.canPlayerAcceptChampion(cid),
        canAcceptItem,
      );
      if (collected.length > 0) {
        this.collectRewards(collected);
      }
      if (blockedItems.length > 0) {
        this.autoCollectOrbs = false;
        const first = blockedItems[0];
        this.sound.playStunOrInterrupt();
        this.vfx.spawnCastBurst(first.pos, 'frost');
        this.callbacks.onSkillBanner(
          `📦 装备栏已满（${CombatEngine.ITEM_BENCH_CAP}/${CombatEngine.ITEM_BENCH_CAP}），请先合成或穿戴装备再拾取地面法球！`,
        );
      }
      if (blockedChampions.length > 0) {
        this.autoCollectOrbs = false;
        const first = blockedChampions[0];
        this.sound.playStunOrInterrupt();
        this.vfx.spawnCastBurst(first.pos, 'gold');
        const popPos = first.pos.clone();
        popPos.y += 1.65;
        const proj = this.projectToScreen(popPos);
        this.callbacks.onDamageNumber({
          id: this.damageEventId++,
          worldX: popPos.x,
          worldY: popPos.y,
          worldZ: popPos.z,
          amount: 0,
          kind: 'shield',
          label: `📦 备战区已满 · ${first.name}`,
          screenX: proj.x,
          screenY: proj.y,
        });
        this.callbacks.onSkillBanner(
          `⚠️ 备战区已满，无法拾取【${first.name}】英雄法球（出售或上阵英雄后即可拾取）`,
        );
        this.pushLog(`📦 备战席已满（9/9），暂时无法拾取地面【${first.name}】英雄法球！`);
      }
      if (this.autoCollectOrbs && this.lootOrbs.getOrbCount() > 0) {
        const nextPos = this.lootOrbs.getNearestOrbPosition(
          this.littleLegend.getPosition(),
          (cid) => this.canPlayerAcceptChampion(cid),
          canAcceptItem,
        );
        if (nextPos) this.littleLegend.moveTo(nextPos.x, nextPos.z);
        else this.autoCollectOrbs = false;
      } else if (this.lootOrbs.getOrbCount() === 0) {
        this.autoCollectOrbs = false;
      }
    }

    // 3D Shared Carousel wheel update & 8-player Little Legend collision draft (Strictly Monotonic Network-Time Synced!)
    if (this.carousel.isActive()) {
      // Ultra-lightweight (<60B) 110ms Carousel fast lane so ALL real humans glide smoothly & never block `/sync`!
      if (this.onlineMatchId && !document.hidden) {
        this.carouselSyncAccum += rawDt;
        if (this.carouselSyncAccum >= 0.11) {
          this.carouselSyncAccum = 0;
          const pos = this.littleLegend.getPosition();
          void onlineClient
            .sendCarouselInput(this.onlineMatchId, {
              x: Number(pos.x.toFixed(2)),
              z: Number(pos.z.toFixed(2)),
            })
            .then((frame) => {
              if (!frame || this.disposed || !this.carousel.isActive() || frame.roundIndex !== this.roundIndex) return;
              this.activeServerCarouselSlots = frame.slots.map((s) => ({
                slotIndex: s.slotIndex,
                configId: s.configId,
                itemId: s.itemId as ItemId,
                extraItemId: s.extraItemId ? (s.extraItemId as ItemId) : undefined,
                claimedBy: s.claimedBy,
              }));
              const remotes = frame.participants
                .filter((p) => p.id !== this.localAccountId)
                .map((p) => ({
                  id: p.id,
                  x: p.x,
                  z: p.z,
                  released: p.released,
                  littleLegendId:
                    p.littleLegendId && LITTLE_LEGEND_MAP[p.littleLegendId as LittleLegendSpeciesId]
                      ? (p.littleLegendId as LittleLegendSpeciesId)
                      : undefined,
                }));
              this.carousel.syncRemoteParticipants(remotes, frame.slots, this.localAccountId);
            });
        }
      }
      const netElapsedSec =
        this.serverAuthoritativeClock && this.carouselOriginStartedAt > 0
          ? Math.max(0, (onlineClient.getServerNow() - this.carouselOriginStartedAt) / 1000)
          : undefined;
      const cRes = this.carousel.update(rawDt, this.littleLegend.getPosition(), netElapsedSec);
      if (this.serverAuthoritativeClock && this.authoritativePhaseEndsAt > 0) {
        this.timerSeconds = Math.max(0, (this.authoritativePhaseEndsAt - onlineClient.getServerNow()) / 1000);
      }
      if (cRes.playerJustPicked) {
        this.littleLegend.triggerEmote();
        this.vfx.spawnCastBurst(this.littleLegend.getPosition(), 'gold');
        this.sound.playVictoryFanfare(true);
        // Report pick & claimed slot index immediately via fast lane AND sync fallback!
        this.pendingCarouselClaimSlot = cRes.playerJustPicked.slotIndex;
        this.localCombatFinishedRound = Math.max(this.localCombatFinishedRound, this.roundIndex);
        if (this.onlineMatchId) {
          const pos = this.littleLegend.getPosition();
          void onlineClient.sendCarouselInput(this.onlineMatchId, {
            x: Number(pos.x.toFixed(2)),
            z: Number(pos.z.toFixed(2)),
            claimSlot: cRes.playerJustPicked.slotIndex,
          });
        }
        this.scheduleRealtimeSync();
      }
      if (cRes.botDrafted) {
        const draftedBot = this.bots.find((b) => b.id === cRes.botDrafted!.botId);
        if (draftedBot && !draftedBot.isRemoteHuman) {
          receiveBotCarouselDraft(
            draftedBot,
            cRes.botDrafted.configId,
            cRes.botDrafted.itemId,
            cRes.botDrafted.extraItemId,
            this.getMergeRequiredCopies(),
          );
        }
        this.pushLog(`🎡 ${cRes.botDrafted.botName} 的小小英雄领走了 ${cRes.botDrafted.heroName}（${cRes.botDrafted.itemName}）`);
      }
      if (cRes.finished) {
        for (const autoDraft of this.carousel.collectUnpickedBotAutoDrafts()) {
          const b = this.bots.find((x) => x.id === autoDraft.botId);
          if (b && !b.isRemoteHuman) {
            receiveBotCarouselDraft(
              b,
              autoDraft.configId,
              autoDraft.itemId,
              autoDraft.extraItemId,
              this.getMergeRequiredCopies(),
            );
          }
        }
        void this.finishCarouselAndRestore(cRes.playerDrafted);
      }
    }

    const enforceHidePrepEnemies =
      this.phase === 'prep' && !this.scoutTargetId && !this.spectatorMode && !this.carousel.isActive();
    for (const u of this.units) {
      if (enforceHidePrepEnemies && u.state.team === 'enemy') {
        if (u.view.root.isEnabled()) u.view.root.setEnabled(false);
        continue;
      }
      if (u.state.alive) {
        u.view.setStunnedVisual(u.state.stunTimer > 0 || Boolean(u.state.knockup));
        u.view.updateVisualEffects(rawDt);
      } else {
        // CRITICAL (#5): Keep driving updateVisualEffects for dead units so ALL heroes, PvE minions,
        // jungle monsters, and summons smoothly topple flat onto the ground instead of dying upright!
        if (u.view.root.isEnabled()) {
          u.view.updateVisualEffects(rawDt);
        }
        if (u.view.root.position.y > 0.06) {
          // Gravity drop for heroes killed mid-knockup so corpses never float in mid-air!
          u.view.root.position.y = Math.max(0.06, u.view.root.position.y - 16 * rawDt);
        }
      }
      if (u.hitFlashTimer > 0) {
        u.hitFlashTimer -= rawDt;
        if (u.hitFlashTimer <= 0) {
          u.view.setHitFlash(false);
        }
      }
    }

    // In Lobby Showcase mode, let the Little Legend roam freely without running match timers!
    if (this.lobbyShowcaseActive) {
      this.hudThrottleAccum += rawDt;
      if (this.hudThrottleAccum >= 0.12) {
        this.hudThrottleAccum = 0;
        this.emitHudSnapshot();
      }
      return;
    }

    // Authentic 《星穹弈境》 Network-Clock Driven Countdown Progression (NTP-calibrated server time!)
    if (
      !this.matchClockPaused &&
      this.battleMode === 'tftMatch' &&
      this.matchResult === 'playing' &&
      !this.carousel.isActive()
    ) {
      const serverNow = onlineClient.getServerNow();
      const lockedToServer = this.serverAuthoritativeClock || Boolean(this.onlineMatchId);
      if (this.phase === 'prep') {
        if (lockedToServer && this.authoritativePhaseEndsAt > 0) {
          this.timerSeconds = Math.max(0, (this.authoritativePhaseEndsAt - serverNow) / 1000);
        } else if (this.localPhaseEndsAtServerMs > 0) {
          this.timerSeconds = Math.max(0, (this.localPhaseEndsAtServerMs - serverNow) / 1000);
        } else {
          this.timerSeconds = Math.max(0, this.timerSeconds - rawDt);
        }
        const secCeil = Math.ceil(this.timerSeconds);
        if (secCeil > 0 && secCeil <= 5 && secCeil !== this.lastCountdownBeep) {
          this.lastCountdownBeep = secCeil;
          if (secCeil <= 3) {
            this.sound.playClockBellToll(secCeil);
          } else {
            this.sound.playCountdownTick(secCeil);
          }
        }
        // In multi-human lockstep matches, ONLY the server clock starts combat simultaneously for all humans!
        if (this.timerSeconds <= 0 && !lockedToServer) {
          this.startCombat();
        }
      } else if (this.phase === 'victory' || this.phase === 'defeat') {
        // Post-combat celebration: keep ticking down buffs/shields/status/corpse fade (ZERO HP damage!) so effects never freeze!
        for (const u of this.units) {
          if (u.state.benchSlot !== null) continue;
          if (!u.state.alive) {
            u.deadTimer = (u.deadTimer ?? 0) + rawDt;
            if (!this.keepCombatCorpses && u.view.root.isEnabled()) {
              if (u.deadTimer >= 1.5) {
                u.view.setCorpseFade?.(0);
                u.view.root.setEnabled(false);
              } else if (u.deadTimer >= 0.45) {
                u.view.setCorpseFade?.(Math.max(0, 0.6 * (1 - (u.deadTimer - 0.45) / 1.05)));
              }
            }
            continue;
          }
          const entries = u.state.shieldEntries;
          if (entries && entries.length > 0) {
            for (let si = entries.length - 1; si >= 0; si--) {
              entries[si].remaining -= rawDt;
              if (entries[si].remaining <= 0) {
                entries.splice(si, 1);
              }
            }
            u.state.shield = entries.reduce((s, e) => s + Math.max(0, e.amount), 0);
            u.view.setShielded(u.state.shield > 0);
          }
          if (u.state.stunTimer > 0) {
            u.state.stunTimer = Math.max(0, u.state.stunTimer - rawDt);
            if (u.state.stunTimer === 0) u.view.setStunnedVisual?.(false);
          }
          if (u.state.burnTimer > 0) u.state.burnTimer = Math.max(0, u.state.burnTimer - rawDt);
          if ((u.state.poisonTimer ?? 0) > 0) u.state.poisonTimer = Math.max(0, (u.state.poisonTimer ?? 0) - rawDt);
          if ((u.state.bleedTimer ?? 0) > 0) u.state.bleedTimer = Math.max(0, (u.state.bleedTimer ?? 0) - rawDt);
          if ((u.state.zhonyasStasisTimer ?? 0) > 0) {
            u.state.zhonyasStasisTimer = Math.max(0, (u.state.zhonyasStasisTimer ?? 0) - rawDt);
            if (u.state.zhonyasStasisTimer === 0) u.view.setGoldenStasis(false);
          }
          if (u.state.edgeOfNightInvulnTimer > 0) {
            u.state.edgeOfNightInvulnTimer = Math.max(0, u.state.edgeOfNightInvulnTimer - rawDt);
            if (u.state.edgeOfNightInvulnTimer === 0) u.view.setUntargetableGhost(false);
          }
          if (u.state.ragnarokTimer > 0) {
            u.state.ragnarokTimer = Math.max(0, u.state.ragnarokTimer - rawDt);
            if (u.state.ragnarokTimer === 0) u.view.setRagnarok(false);
          }
          if ((u.demonFormTimer ?? 0) > 0) {
            u.demonFormTimer = Math.max(0, (u.demonFormTimer ?? 0) - rawDt);
            if (u.demonFormTimer === 0) u.view.setDemonForm?.(false);
          }
          if ((u.enragedBearTimer ?? 0) > 0) {
            u.enragedBearTimer = Math.max(0, (u.enragedBearTimer ?? 0) - rawDt);
            if (u.enragedBearTimer === 0) {
              u.view.setRagnarok(false);
              u.view.setGrowthScale?.(1.0);
            }
          }
        }
        if (!this.advancingRound) {
          if (lockedToServer && this.authoritativePhaseEndsAt > 0) {
            this.timerSeconds = Math.max(0, (this.authoritativePhaseEndsAt - serverNow) / 1000);
          } else if (this.localPhaseEndsAtServerMs > 0) {
            this.timerSeconds = Math.max(0, (this.localPhaseEndsAtServerMs - serverNow) / 1000);
          } else {
            this.timerSeconds = Math.max(0, this.timerSeconds - rawDt);
          }
          // Authentic Post-Combat Departure Warp-Out flash (~0.75s before returning to Prep)
          if (!this.combatDeparturePlayed && this.timerSeconds > 0 && this.timerSeconds <= 0.75) {
            this.combatDeparturePlayed = true;
            const departingTeam: 'player' | 'enemy' = this.combatIsAway ? 'player' : 'enemy';
            for (const u of this.units) {
              if (u.state.benchSlot === null && u.state.alive && u.state.team === departingTeam) {
                this.vfx.spawnCastBurst(
                  new Vector3(u.state.worldX, 0.35, u.state.worldZ),
                  this.combatIsAway ? 'gold' : 'arcane',
                );
              }
            }
          }
          // In multi-human lockstep matches, ONLY the server clock advances ALL players to the next stage together!
          if (this.timerSeconds <= 0 && !lockedToServer) {
            void this.advanceToNextRound();
          }
        }
      }
    }

    if (this.phase === 'combat') {
      if (this.serverAuthoritativeClock && this.authoritativePhaseEndsAt > 0) {
        this.timerSeconds = Math.max(0, (this.authoritativePhaseEndsAt - onlineClient.getServerNow()) / 1000);
      } else if (this.speedMultiplier === 1 && this.localPhaseEndsAtServerMs > 0) {
        this.timerSeconds = Math.max(0, (this.localPhaseEndsAtServerMs - onlineClient.getServerNow()) / 1000);
      } else {
        this.timerSeconds = Math.max(0, this.timerSeconds - dt);
      }
      // Home vs Away Starlight Portal Entrance choreography: animate arriving units descending from portal before combat ticks!
      if (this.combatIntroTimer > 0) {
        this.combatIntroTimer = Math.max(0, this.combatIntroTimer - rawDt);
        const progress = Math.min(1, 1 - this.combatIntroTimer / Math.max(0.1, this.combatIntroDuration));
        // Smooth ease-out landing over the first 62% of the intro, then 0.4s battle-ready stance
        const landT = Math.min(1, progress / 0.62);
        const eased = 1 - Math.pow(1 - landT, 3);
        const arrivingTeam: 'player' | 'enemy' = this.combatIsAway ? 'player' : 'enemy';
        for (const u of this.units) {
          if (u.state.benchSlot === null && u.state.alive && u.state.team === arrivingTeam) {
            u.view.root.position.y = 0.06 + (1 - eased) * 2.54;
            const sc = 0.22 + eased * 0.78;
            u.view.root.scaling.set(sc, sc, sc);
          }
        }
        if (this.combatIntroTimer <= 0) {
          for (const u of this.units) {
            if (u.state.benchSlot === null && u.state.alive) {
              u.view.root.position.y = 0.06;
              u.view.root.scaling.set(1, 1, 1);
            }
          }
        }
      }
      const roundDef = getStageRoundDef(this.roundIndex);
      if (
        !this.spectatorMode &&
        this.battleMode === 'tftMatch' &&
        !this.overtimeActive &&
        roundDef.overtimeSeconds > 0 &&
        this.timerSeconds > 0 &&
        this.timerSeconds <= roundDef.overtimeSeconds
      ) {
        this.overtimeActive = true;
        this.sound.playOvertimeHorn();
        this.sound.preloadHeroVoices(
          this.units.filter((u) => u.state.benchSlot === null).map((u) => u.state.config.modelKey),
        );
        this.callbacks.onSkillBanner('🔥 加时赛（OVERTIME）！移速+80%、回蓝+100%、攻速+120%、伤害+60%、控场减半！');
        this.pushLog('🔥 触发加时赛！全场移速/攻速/回蓝狂暴提升，控制减半，快速分出胜负！');
      }
      // Fixed-Timestep Deterministic Combat Accumulator (30Hz logical steps rendered smoothly at 60 FPS!)
      if (!this.pvpRedStarting && this.combatIntroTimer <= 0) {
        this.combatFixedAccum = Math.min(0.2, this.combatFixedAccum + dt);
        let steps = 0;
        while (
          this.combatFixedAccum >= CombatEngine.COMBAT_FIXED_DT &&
          this.phase === 'combat' &&
          steps < 6
        ) {
          this.combatFixedAccum -= CombatEngine.COMBAT_FIXED_DT;
          this.updateCombat(CombatEngine.COMBAT_FIXED_DT);
          steps++;
        }
      }
    }

    // Adaptive Late-Game Performance Throttle (#2):
    // Direct 3D HP bars already update smoothly at 60 FPS via CSS transform without React!
    // Throttling full React HUD snapshot emission to ~5.5Hz during chaotic 20-unit teamfights eliminates late-game lag!
    this.hudThrottleAccum += rawDt;
    const hudInterval = this.phase === 'combat' ? 0.22 : 0.12;
    if (this.hudThrottleAccum >= hudInterval) {
      this.hudThrottleAccum = 0;
      const sm = this.arena.shadowGenerator.getShadowMap();
      if (sm) {
        const activeCount = this.phase === 'combat' ? this.units.length : 0;
        if (this.isMobileDevice) {
          sm.refreshRate = activeCount >= 10 ? 4 : activeCount > 0 ? 3 : 2;
        } else {
          sm.refreshRate = activeCount >= 12 ? 3 : activeCount >= 6 ? 2 : 1;
        }
      }
      this.emitHudSnapshot();
    }
  }

  /**
   * Returns all hex keys currently occupied or reserved by any living unit (excluding `ignoreUid`).
   * Enforces 《星穹弈境》's strict 1-unit-per-hex rule!
   */
  private getOccupiedHexSet(ignoreUid?: string): Set<string> {
    const occupied = new Set<string>();
    for (const u of this.units) {
      if (!u.state.alive || u.state.benchSlot !== null || u.state.uid === ignoreUid) continue;
      if (u.state.jumping) {
        occupied.add(hexKey(u.state.jumping.targetHex.col, u.state.jumping.targetHex.row));
      } else {
        occupied.add(hexKey(u.state.hex.col, u.state.hex.row));
        if (u.state.moveStep) {
          occupied.add(hexKey(u.state.moveStep.toHex.col, u.state.moveStep.toHex.row));
        }
      }
    }
    return occupied;
  }

  /**
   * BFS outward from `origin` to find the nearest unoccupied hex (strict 1-unit-per-hex).
   */
  private findNearestFreeHex(origin: HexCoord, ignoreUid?: string, preferRow?: number): HexCoord {
    const occupied = this.getOccupiedHexSet(ignoreUid);
    if (!occupied.has(hexKey(origin.col, origin.row))) return { ...origin };

    const visited = new Set<string>([hexKey(origin.col, origin.row)]);
    const queue: HexCoord[] = [{ ...origin }];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      const neighbors = getHexNeighbors(cur);
      if (preferRow !== undefined) {
        neighbors.sort((a, b) => Math.abs(a.row - preferRow) - Math.abs(b.row - preferRow));
      }
      for (const n of neighbors) {
        const nk = hexKey(n.col, n.row);
        if (visited.has(nk)) continue;
        visited.add(nk);
        if (!occupied.has(nk)) return n;
        queue.push(n);
      }
    }
    return { ...origin };
  }

  /**
   * BFS next-step hex pathfinder toward `targetHex` avoiding all occupied/reserved hexes.
   */
  private findNextStepHex(unit: UnitEntity, targetHex: HexCoord): HexCoord | null {
    const occupied = this.getOccupiedHexSet(unit.state.uid);
    const startKey = hexKey(unit.state.hex.col, unit.state.hex.row);
    const targetKey = hexKey(targetHex.col, targetHex.row);

    const visited = new Set<string>([startKey]);
    const parent = new Map<string, HexCoord>();
    const queue: HexCoord[] = [unit.state.hex];
    let bestFallback: HexCoord | null = null;
    let bestFallbackDist = hexDistance(unit.state.hex, targetHex);

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const neighbors = getHexNeighbors(cur).sort(
        (a, b) => hexDistance(a, targetHex) - hexDistance(b, targetHex),
      );
      for (const n of neighbors) {
        const nk = hexKey(n.col, n.row);
        if (nk === targetKey) {
          // Reconstruct first step from start
          let step = cur;
          while (step && hexKey(step.col, step.row) !== startKey) {
            const p = parent.get(hexKey(step.col, step.row));
            if (!p || hexKey(p.col, p.row) === startKey) return step;
            step = p;
          }
          return null;
        }
        if (visited.has(nk) || occupied.has(nk)) continue;
        visited.add(nk);
        parent.set(nk, cur);
        queue.push(n);

        // Track best adjacent free neighbor in case full path is temporarily blocked
        if (hexKey(cur.col, cur.row) === startKey) {
          const d = hexDistance(n, targetHex);
          if (d < bestFallbackDist) {
            bestFallbackDist = d;
            bestFallback = n;
          }
        }
      }
    }
    return bestFallback;
  }

  private scheduleCombatHit(delaySeconds: number, casterUid: string, execute: () => void): void {
    this.pendingHits.push({
      timer: Math.max(0.04, delaySeconds),
      casterUid,
      execute,
    });
  }

  private updateCombat(dt: number): void {
    this.combatElapsedSeconds += dt;
    // In Single-Simulation PvP Mirror mode (redPlayer), DO NOT run a second divergent local combat AI!
    // Unit positions, HP, skills, and battle outcome are driven 100% by blueHost's canonical battle stream!
    if (this.pvpMirrorHostId) {
      const hostBot = this.bots.find((b) => b.id === this.pvpMirrorHostId);
      const hostDisconnected = Boolean(hostBot && !hostBot.connected);
      const waitedTooLong = !this.pvpMirrorReceivedFrame && performance.now() - this.pvpMirrorStartedAt > 4500;
      if (hostDisconnected || waitedTooLong) {
        // Automatic disconnect fail-safe: gracefully fall back to local simulation if host dropped!
        this.clearPvpMirrorUnits();
        this.setOwnArenaVisibility(this.scoutTargetId === null);
      } else {
        return;
      }
    }
    if (
      this.battleMode === 'tftMatch' &&
      !this.ascensionTriggered &&
      this.augmentMod.ascensionDamageMult > 0 &&
      this.combatElapsedSeconds >= 10
    ) {
      this.ascensionTriggered = true;
      this.sound.playVictoryFanfare(true);
      this.callbacks.onSkillBanner('☀️【飞升】触发！我方全体伤害提升 +45%！');
      for (const u of this.getPlayerBoardUnits()) {
        if (u.state.alive) this.vfx.spawnCastBurst(u.view.root.position, 'gold');
      }
    }

    // Authentic TFT Tactician's Cape (星穹秘釜冠冕): 10% chance to drop +1 Gold at 10s of PvP combat while alive!
    if (
      this.battleMode === 'tftMatch' &&
      !this.tacticianCapeTriggered &&
      this.combatElapsedSeconds >= 10 &&
      !this.isCurrentRoundPve()
    ) {
      this.tacticianCapeTriggered = true;
      for (const u of this.getPlayerBoardUnits()) {
        if (!u.state.alive) continue;
        for (const it of u.state.items) {
          if (it === 'tacticians_cape' && Math.random() < 0.1) {
            this.dropGroundGoldCoins(u.view.root.position.clone(), 1, '🧥锅铲冕');
            this.emitFloatingPopup(u, 1, 'shield', '🧥掉金币!');
            this.pushLog(`🧥 ${u.state.config.name} 的【星穹秘釜冠冕】触发，爆出 1 枚地面金币！`);
            this.vfx.spawnCastBurst(u.view.root.position, 'gold');
          }
        }
      }
    }

    // Authentic TFT 3-Tactician's Easter Egg (👑🍳 锅铲大满贯):
    // A single living board champion holding Crown + Cape + Shield continuously showers +1 Gold every 1.2s!
    if (this.battleMode === 'tftMatch' && !this.isCurrentRoundPve()) {
      const tripleBearer = this.getPlayerBoardUnits().find(
        (u) =>
          u.state.alive &&
          u.state.items.includes('tacticians_crown') &&
          u.state.items.includes('tacticians_cape') &&
          u.state.items.includes('tacticians_shield'),
      );
      if (tripleBearer) {
        if (!this.tacticianEasterEggAnnounced) {
          this.tacticianEasterEggAnnounced = true;
          this.sound.playVictoryFanfare(true);
          this.callbacks.onSkillBanner(
            `👑🍳 传说彩蛋【锅铲大满贯】触发！${tripleBearer.state.config.name} 集齐三冠冕源源不断爆金币！`,
          );
          this.pushLog(`👑🍳 传说彩蛋触发！${tripleBearer.state.config.name} 同时持有三件冠冕，持续喷射金币！`);
        }
        this.tacticianEasterEggTimer += dt;
        if (this.tacticianEasterEggTimer >= 1.2) {
          this.tacticianEasterEggTimer -= 1.2;
          this.dropGroundGoldCoins(tripleBearer.view.root.position.clone(), 1, '👑三冠冕');
          this.vfx.spawnCastBurst(tripleBearer.view.root.position, 'gold');
        }
      }
    }

    // Authentic TFT Trait Combat-Triggered Evolving Boss Summon (#7 Archetype 3: 2/3/4 Void Boss!)
    // Triggers at 3.2s or when team loses 30% HP — drops from Void Rift, knocks up nearby enemies, CANNOT equip items!
    if (this.battleMode === 'tftMatch' && !this.voidBossSummonedPlayer) {
      const voidSyn = this.activeSynergies.find((s) => s.traitId === 'void' && s.bonus?.voidBossTier);
      const tier = voidSyn?.bonus?.voidBossTier;
      if (tier) {
        const pUnits = this.getPlayerPopulationUnits();
        const totalMax = pUnits.reduce((s, u) => s + u.state.maxHp, 0);
        const totalCur = pUnits.reduce((s, u) => s + (u.state.alive ? u.state.hp : 0), 0);
        const damagedEnough = totalMax > 0 && totalCur <= totalMax * 0.72;
        if (this.combatElapsedSeconds >= 3.2 || damagedEnough) {
          this.voidBossSummonedPlayer = true;
          const bossConfigId =
            tier >= 3 ? 'summon_void_baron' : tier === 2 ? 'summon_rift_herald' : 'summon_void_remora';
          const totalVoidStars = pUnits
            .filter(
              (u) =>
                u.state.config.traits.includes('void') ||
                u.state.items.some((it) => ITEM_DEFINITIONS[it]?.grantsTrait === 'void'),
            )
            .reduce((sum, u) => sum + u.state.star, 0);
          // Balanced Void summon scaling (2 Void -> Remora, 4 Void -> Winged Rift Drake, 7 Void -> Supreme Baron)
          const hpScale = Math.min(1.55, 1 + Math.max(0, totalVoidStars - 2) * 0.07);
          const adScale = Math.min(1.38, 1 + Math.max(0, totalVoidStars - 2) * 0.05);
          const enemiesNow = this.units.filter((u) => u.state.team === 'enemy' && u.state.alive && u.state.benchSlot === null);
          const anchorHex = enemiesNow[0]?.state.hex ?? { col: 3, row: 3 };
          this.sound.playMalphiteSlam();
          this.pushLog(
            tier >= 3
              ? `👑 【棱彩·7虚空】至尊星蚀大龙降临战场（虚空总星级 ${totalVoidStars}★）！`
              : tier === 2
                ? `🐉 【4虚空进化】双翼【裂隙元素小龙】振翼降临战场（虚空总星级 ${totalVoidStars}★）！`
                : '🟣 【2虚空降临】1阶【虚空巨虫】加入战斗！',
          );
          this.spawnMidCombatSummon('player', bossConfigId, anchorHex, 1, 'trait_combat_boss', undefined, (boss) => {
            boss.state.maxHp = Math.round(boss.state.maxHp * hpScale);
            boss.state.hp = boss.state.maxHp;
            boss.state.computedAd = Math.round(boss.state.computedAd * adScale);
            // 7-Void Baron is Unstoppable (CC-immune) with fair durability
            if (bossConfigId === 'summon_void_baron') {
              boss.state.qssTimer = 35;
              boss.state.ragnarokTimer = 35;
              boss.state.computedDurability = Math.max(boss.state.computedDurability, 0.12);
            }
            boss.view.setBossVisual(tier >= 3 ? 1.48 : tier === 2 ? 1.24 : 1.04);
            this.vfx.spawnMalphiteSlam(boss.view.root.position);
            if (tier >= 2) {
              const rad = tier >= 3 ? 3.8 : 2.6;
              for (const en of this.units) {
                if (!en.state.alive || en.state.team === 'player' || en.state.benchSlot !== null) continue;
                if (Math.hypot(en.state.worldX - boss.state.worldX, en.state.worldZ - boss.state.worldZ) <= rad) {
                  this.applyDamage(boss, en, tier >= 3 ? 210 : 115, 'magic', '虚空降临');
                  if (en.state.alive) {
                    this.applyCrowdControl(en, 0, {
                      duration: 0.65,
                      height: 1.4,
                      stunAfter: tier >= 4 ? 1.5 : tier === 3 ? 1.0 : 0.7,
                    });
                  }
                }
              }
            }
          });
        }
      }
    }

    // Expire Spell Temporary Summons (形态一: Tibbers / Voidlings / Sand Soldiers) cleanly when timer runs out!
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.state.summonKind === 'spell_temp' && typeof u.state.summonExpiresTimer === 'number') {
        u.state.summonExpiresTimer -= dt;
        if (u.state.summonExpiresTimer <= 0) {
          this.vfx.spawnCastBurst(u.view.root.position, 'frost');
          this.unitBarElements.delete(u.state.uid);
          u.view.dispose();
          this.units.splice(i, 1);
        }
      }
    }

    const localTeamTick: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
    const enemyTeamTick: 'player' | 'enemy' = localTeamTick === 'player' ? 'enemy' : 'player';

    // Freljord Synergy (5s Frost Storm): Battlefield-wide % Max HP True Damage + Armor/MR Shred + Chill (Red-flip safe!)
    if (this.battleMode === 'tftMatch' && !this.freljordStormTriggered && this.combatElapsedSeconds >= 5) {
      const frel = this.activeSynergies.find((s) => s.traitId === 'freljord' && s.bonus?.freljordStormPercent);
      if (frel && frel.bonus?.freljordStormPercent) {
        this.freljordStormTriggered = true;
        const pct = frel.bonus.freljordStormPercent;
        const caster = this.units.find((u) => u.state.team === localTeamTick && u.state.alive && u.state.benchSlot === null) ?? this.units[0];
        const enemies = this.units.filter((u) => u.state.team === enemyTeamTick && u.state.alive && u.state.benchSlot === null);
        this.sound.playBraumGlacialFissure();
        this.callbacks.onSkillBanner(`❄️ 【极霜北境极寒风暴】降临！造成 ${Math.round(pct * 100)}% 真实伤害与破抗！`);
        for (const en of enemies) {
          this.vfx.spawnFrostImpact(en.view.root.position.add(new Vector3(0, 1.0, 0)), true);
          en.state.shredTimer = Math.max(en.state.shredTimer, 6);
          this.applyChill(en, 0.35, 3.5);
          if (caster) {
            this.applyDamage(caster, en, Math.round(en.state.maxHp * pct), 'skill', '极寒');
          }
        }
      }
    }

    // Shurima Synergy (6s Sun Disc Ascension): Heal 30%/45% Max HP + Massive Damage Amp (Emblem & Red-flip safe!)
    if (this.battleMode === 'tftMatch' && !this.shurimaAscendTriggered && this.combatElapsedSeconds >= 6) {
      const shu = this.activeSynergies.find((s) => s.traitId === 'shurima' && s.bonus?.shurimaAscendBonus);
      if (shu && shu.bonus?.shurimaAscendBonus) {
        this.shurimaAscendTriggered = true;
        const healPct = shu.bonus.shurimaAscendBonus;
        this.sound.playVictoryFanfare(true);
        this.callbacks.onSkillBanner(`☀️ 【鎏金沙海太阳圆盘飞升】回复 ${Math.round(healPct * 100)}% 生命并大幅增伤！`);
        for (const u of this.units) {
          if (
            u.state.alive &&
            u.state.benchSlot === null &&
            u.state.team === localTeamTick &&
            getUnitEffectiveTraits(u.state.config.traits, u.state.items).includes('shurima')
          ) {
            const heal = Math.round(u.state.maxHp * healPct * (this.overtimeActive ? 0.34 : 1.0));
            u.state.hp = Math.min(u.state.maxHp, u.state.hp + heal);
            u.state.healingDone += heal;
            u.state.computedDamageAmp += 0.3;
            this.vfx.spawnCastBurst(u.view.root.position, 'gold');
            this.emitFloatingPopup(u, heal, 'heal');
          }
        }
      }
    }

    // Authentic Invoker Synergy (神谕者): every 3s restore +5 / +10 / +18 Mana to all living team units!
    const invokerSyn = this.activeSynergies.find((s) => s.traitId === 'invoker' && s.style !== 'inactive');
    if (invokerSyn) {
      this.invokerManaAccum += dt;
      if (this.invokerManaAccum >= 3.0) {
        this.invokerManaAccum -= 3.0;
        const invMana = invokerSyn.count >= 6 ? 18 : invokerSyn.count >= 4 ? 10 : 5;
        for (const u of this.units) {
          if (
            u.state.alive &&
            u.state.benchSlot === null &&
            u.state.team === localTeamTick &&
            u.state.manaLockTimer <= 0 &&
            !u.state.castWindup
          ) {
            u.state.mana = Math.min(u.state.maxMana, u.state.mana + invMana);
          }
        }
      }
    }

    // Authentic Ionia Synergy (绯樱灵域 灵体形态): every 4s strongest living Ionian ascends for 4s (+20 Mana & +25% AS)!
    const ioniaSyn = this.activeSynergies.find((s) => s.traitId === 'ionia' && s.style !== 'inactive');
    if (ioniaSyn) {
      this.ioniaSpiritAccum += dt;
      if (this.ioniaSpiritAccum >= 4.0) {
        this.ioniaSpiritAccum -= 4.0;
        const ionians = this.units
          .filter(
            (u) =>
              u.state.alive &&
              u.state.benchSlot === null &&
              u.state.team === localTeamTick &&
              getUnitEffectiveTraits(u.state.config.traits, u.state.items).includes('ionia'),
          )
          .sort((a, b) => b.state.star * 10 + b.state.config.cost - (a.state.star * 10 + a.state.config.cost));
        const spiritCount = ioniaSyn.count >= 9 ? 3 : ioniaSyn.count >= 6 ? 2 : 1;
        for (const chosen of ionians.slice(0, spiritCount)) {
          chosen.state.ioniaSpiritTimer = 4.0;
          if (chosen.state.manaLockTimer <= 0 && !chosen.state.castWindup) {
            chosen.state.mana = Math.min(chosen.state.maxMana, chosen.state.mana + 20);
          }
          this.vfx.spawnCastBurst(chosen.view.root.position, 'gold');
          this.emitFloatingPopup(chosen, 20, 'shield', '🌸灵体+20蓝');
        }
      }
    }

    // Authentic Mystic Synergy (秘术师 6s 全队群体净化 + 12% 秘术护盾)!
    if (!this.mysticCleanseTriggered && this.combatElapsedSeconds >= 6.0) {
      const mysticSyn = this.activeSynergies.find((s) => s.traitId === 'mystic' && s.count >= 3);
      if (mysticSyn) {
        this.mysticCleanseTriggered = true;
        for (const u of this.units) {
          if (u.state.alive && u.state.benchSlot === null && u.state.team === localTeamTick) {
            u.state.stunTimer = 0;
            u.state.slowTimer = 0;
            u.state.slowFactor = 0;
            u.view.setChilled(false);
            this.applySkillShield(u, u.state.maxHp * 0.12, '💚秘术净化');
          }
        }
        this.pushLog('💚 秘术师(3+) 触发全队群体净化，解除控制并赋予 12% 秘术护盾！');
      }
    }

    // Anima Visage / Radiant Warmogs / Radiant Dragon's Claw 1s Regeneration Tick + Shred Timer Decay
    this.animaRegenAccum += dt;
    const triggerRegen = this.animaRegenAccum >= 1.0;
    if (triggerRegen) this.animaRegenAccum -= 1.0;
    for (const u of this.units) {
      if (!u.state.alive || u.state.benchSlot !== null) continue;
      if (u.state.shredTimer > 0) u.state.shredTimer = Math.max(0, u.state.shredTimer - dt);
      if ((u.state.blueBuffAmpTimer ?? 0) > 0) {
        u.state.blueBuffAmpTimer = Math.max(0, (u.state.blueBuffAmpTimer ?? 0) - dt);
      }
      if (u.passives.has('dragons_claw_regen') && u.state.hp < u.state.maxHp) {
        u.state.dragonClawAccum = (u.state.dragonClawAccum ?? 0) + dt;
        if (u.state.dragonClawAccum >= 2.0) {
          u.state.dragonClawAccum -= 2.0;
          const isRadDc =
            u.state.items.includes('radiant_dragons_claw') || u.state.temporaryItems.includes('radiant_dragons_claw');
          const woundMult = u.state.burnTimer > 0 ? 0.67 : 1.0;
          const otMult = this.overtimeActive ? 0.34 : 1.0;
          const animaMult =
            u.state.items.includes('anima_visage') || u.state.temporaryItems.includes('anima_visage') ? 1.2 : 1.0;
          const dcHeal = Math.round(u.state.maxHp * (isRadDc ? 0.08 : 0.05) * woundMult * otMult * animaMult);
          if (dcHeal > 0) {
            u.state.hp = Math.min(u.state.maxHp, u.state.hp + dcHeal);
            u.state.healingDone += dcHeal;
            this.emitFloatingPopup(u, dcHeal, 'heal', isRadDc ? '🐉光龙牙' : '🐲龙牙');
          }
        }
      }
      if (triggerRegen && u.passives.has('anima_regen') && u.state.hp < u.state.maxHp) {
        const isAnimaVisage = u.state.items.includes('anima_visage') || u.state.temporaryItems.includes('anima_visage');
        const rate = isAnimaVisage ? 0.025 : 0.05;
        const healBoost = isAnimaVisage ? 1.2 : 1.0;
        const heal = Math.round(u.state.maxHp * rate * healBoost);
        u.state.hp = Math.min(u.state.maxHp, u.state.hp + heal);
        u.state.healingDone += heal;
        this.emitFloatingPopup(u, heal, 'heal');
      }
      // Ornn Artifact: Death's Defiance (死亡之蔑) non-lethal 4s stagger bleed tick!
      if ((u.state.staggerBleedPool ?? 0) > 0) {
        u.state.staggerBleedAccum = (u.state.staggerBleedAccum ?? 0) + dt;
        if (u.state.staggerBleedAccum >= 1.0) {
          u.state.staggerBleedAccum -= 1.0;
          const pool = u.state.staggerBleedPool ?? 0;
          const tick = Math.min(pool, Math.max(10, Math.round(pool * 0.25)));
          u.state.staggerBleedPool = Math.max(0, pool - tick);
          if (!this.isUnitInvulnerableOrStasis(u) && u.state.hp > 1) {
            u.state.hp = Math.max(1, u.state.hp - tick);
            u.state.damageTaken += tick;
          }
        }
      }
    }

    // Tick impact-synchronized melee strikes & delayed skill hit frames!
    for (let i = this.pendingHits.length - 1; i >= 0; i--) {
      const hit = this.pendingHits[i];
      hit.timer -= dt;
      if (hit.timer <= 0) {
        this.pendingHits.splice(i, 1);
        const caster = this.units.find((u) => u.state.uid === hit.casterUid);
        if (caster && caster.state.alive && this.phase === 'combat') {
          hit.execute();
        }
      }
    }

    const alivePlayers = this.units.filter(
      (u) => u.state.team === 'player' && u.state.benchSlot === null && u.state.alive,
    );
    const aliveEnemies = this.units.filter(
      (u) => u.state.team === 'enemy' && u.state.benchSlot === null && u.state.alive,
    );

    if (alivePlayers.length === 0 || aliveEnemies.length === 0) {
      const blueWon = aliveEnemies.length === 0;
      const weWon = this.pvpCanonicalFlip ? !blueWon : blueWon;
      const winners = blueWon ? alivePlayers : aliveEnemies;
      // Authentic TFT Rule: Summons (Tibbers / Sand Soldiers / Voidlings / Void Bosses / T-Hex) NEVER count as Tactician HP damage units!
      const nonSummonPlayers = alivePlayers.filter((u) => !u.state.summonKind);
      const nonSummonEnemies = aliveEnemies.filter((u) => !u.state.summonKind);
      const enemySurvivors = this.pvpCanonicalFlip ? nonSummonPlayers.length : nonSummonEnemies.length;
      this.phase = weWon ? 'victory' : 'defeat';
      this.triggerVictoryCelebration(winners);
      this.sound.playVictoryFanfare(weWon);
      this.settleTftRoundOutcome(weWon, weWon ? 0 : enemySurvivors);
      this.pushLog(
        weWon
          ? '🏆 回合胜利！我方英雄正在欢呼庆祝，倒计时结束后自动推进！'
          : '💀 战斗失败！敌方英雄正在嘲讽庆祝，倒计时结束后自动进入下一小关！',
      );
      this.emitHudSnapshot();
      return;
    }
    // Authentic 《星穹弈境 / 星穹弈境》 Overtime Timeout Rule (#3):
    // If BOTH sides still have units alive when Overtime expires (0s), it is a DRAW — BOTH players take damage & break win streaks!
    if (this.timerSeconds <= 0) {
      const nonSummonPlayers = alivePlayers.filter((u) => !u.state.summonKind);
      const nonSummonEnemies = aliveEnemies.filter((u) => !u.state.summonKind);
      const enemySurvivors = this.pvpCanonicalFlip ? nonSummonPlayers.length : nonSummonEnemies.length;
      const ourSurvivors = this.pvpCanonicalFlip ? nonSummonEnemies.length : nonSummonPlayers.length;
      this.phase = 'defeat';
      this.sound.playVictoryFanfare(false);
      this.settleTftRoundOutcome(false, Math.max(0, enemySurvivors), undefined, true);
      this.pushLog(
        `⏱️ 加时赛超时平局（我方存活 ${ourSurvivors} vs 敌方 ${enemySurvivors}）：按官方规则双方均受到扣除血量伤害并中断连胜！`,
      );
      this.emitHudSnapshot();
      return;
    }

    for (const unit of this.units) {
      const s = unit.state;
      if (s.benchSlot !== null) continue;
      if (!s.alive) {
        if (unit.view.root.isEnabled()) {
          s.deadElapsed = (s.deadElapsed ?? 0) + dt;
          if (!this.keepCombatCorpses) {
            // Default (keepCombatCorpses = false): topple & smoothly fade out over 1.0s, then disappear completely!
            if (s.deadElapsed >= 1.0) {
              unit.view.setCorpseFade?.(0);
              unit.view.root.setEnabled(false);
            } else {
              const fadeAlpha = Math.max(0, 0.72 * (1 - s.deadElapsed / 1.0));
              unit.view.setCorpseFade?.(fadeAlpha);
            }
          } else {
            // keepCombatCorpses = true: keep fallen corpse semi-transparent without disappearing!
            unit.view.setCorpseFade?.(0.42);
          }
        }
        continue;
      }

      // Animate Annie's Tibbers sky-drop meteor crash & tick Swain Demon Form / Enraged Giant Bear (+200% AS!)
      if ((unit.skyDropTimer ?? 0) > 0) {
        unit.skyDropTimer = Math.max(0, (unit.skyDropTimer ?? 0) - dt);
        const dropT = 1 - (unit.skyDropTimer ?? 0) / 0.34;
        unit.view.root.position.y = Math.max(0.06, 8.5 * (1 - dropT * dropT));
      }
      if ((unit.demonFormTimer ?? 0) > 0) {
        unit.demonFormTimer = Math.max(0, (unit.demonFormTimer ?? 0) - dt);
        if (unit.demonFormTimer === 0) unit.view.setDemonForm?.(false);
      }
      if ((unit.enragedBearTimer ?? 0) > 0) {
        unit.enragedBearTimer = Math.max(0, (unit.enragedBearTimer ?? 0) - dt);
        if (unit.enragedBearTimer === 0) {
          unit.view.setRagnarok(false);
          unit.view.setGrowthScale?.(1.0);
        }
      }

      // Authentic Zhonya's Paradox 3.0s Golden Stasis: completely frozen golden statue — CANNOT move, attack, cast, or take DoT!
      if ((s.zhonyasStasisTimer ?? 0) > 0) {
        s.zhonyasStasisTimer = Math.max(0, (s.zhonyasStasisTimer ?? 0) - dt);
        if (s.zhonyasStasisTimer <= 0) {
          s.zhonyasStasisTimer = 0;
          unit.view.setGoldenStasis(false);
        }
        continue;
      }

      // 3★ 5-Cost Time-Stop Hunt Freeze (Bel'Veth / Kayn): unit is frozen in chronosphere stasis while hunter executes 1-by-1!
      if ((s.timeFrozenTimer ?? 0) > 0) {
        s.timeFrozenTimer = Math.max(0, (s.timeFrozenTimer ?? 0) - dt);
        if (s.timeFrozenTimer <= 0) {
          s.timeFrozenTimer = 0;
          unit.view.setGoldenStasis(false);
        }
        continue;
      }

      if (s.qssTimer > 0) s.qssTimer = Math.max(0, s.qssTimer - dt);
      this.tickUnitShields(unit, dt);
      if (s.shredTimer > 0) s.shredTimer = Math.max(0, s.shredTimer - dt);
      if ((s.mrShredTimer ?? 0) > 0) s.mrShredTimer = Math.max(0, (s.mrShredTimer ?? 0) - dt);
      if ((s.manaReaveTimer ?? 0) > 0) s.manaReaveTimer = Math.max(0, (s.manaReaveTimer ?? 0) - dt);
      if (s.brambleCooldown > 0) s.brambleCooldown = Math.max(0, s.brambleCooldown - dt);
      if (s.manaLockTimer > 0) s.manaLockTimer = Math.max(0, s.manaLockTimer - dt);

      // Poison (中毒 — 灵斥·提米/机蝎·加特/纳什酸液): continuous magic DoT every 0.75s + -18% AS!
      if ((s.poisonTimer ?? 0) > 0) {
        s.poisonTimer = Math.max(0, (s.poisonTimer ?? 0) - dt);
        s.poisonTickAccum = (s.poisonTickAccum ?? 0) + dt;
        if (s.poisonTickAccum >= 0.75) {
          s.poisonTickAccum -= 0.75;
          if (!this.isUnitInvulnerableOrStasis(unit)) {
            const pDmg = Math.max(18, Math.round((s.poisonDps ?? 45) * 0.75));
            s.hp = Math.max(1, s.hp - pDmg);
            this.emitFloatingPopup(unit, pDmg, 'skill', '☠️中毒');
          }
        }
      }

      // Bleed (流血 — 铁斧·达伦/幽狼·沃克/潜渊·派洛/镰影·凯恩): continuous physical bleed DoT every 0.75s!
      if ((s.bleedTimer ?? 0) > 0) {
        s.bleedTimer = Math.max(0, (s.bleedTimer ?? 0) - dt);
        s.bleedTickAccum = (s.bleedTickAccum ?? 0) + dt;
        if (s.bleedTickAccum >= 0.75) {
          s.bleedTickAccum -= 0.75;
          if (!this.isUnitInvulnerableOrStasis(unit)) {
            const bDmg = Math.max(20, Math.round((s.bleedDps ?? 52) * 0.75));
            s.hp = Math.max(1, s.hp - bDmg);
            this.emitFloatingPopup(unit, bDmg, 'physical', '🩸流血');
          }
        }
      }

      // Burn & Grievous Wounds (日炎 / 鬼书 / 红Buff): 1.5% maxHp true damage per second!
      if (s.burnTimer > 0) {
        s.burnTimer = Math.max(0, s.burnTimer - dt);
        s.burnTickAccum += dt;
        if (s.burnTickAccum >= 1.0) {
          s.burnTickAccum -= 1.0;
          if (!this.isUnitInvulnerableOrStasis(unit)) {
            const burnDmg = Math.max(12, Math.round(s.maxHp * 0.015));
            s.hp = Math.max(1, s.hp - burnDmg);
            s.damageTaken += burnDmg;
            this.emitFloatingPopup(unit, burnDmg, 'magic', '🔥灼烧');
          }
        }
      }

      // Sunfire Cape Aura (INDEPENDENT timer so it NEVER blocks Redemption!): every 2s ignite enemy within 2 hexes!
      if (s.items.includes('sunfire_cape') || s.temporaryItems.includes('sunfire_cape')) {
        s.sunfireAccum = (s.sunfireAccum ?? 0) + dt;
        if (s.sunfireAccum >= 2.0) {
          s.sunfireAccum -= 2.0;
          const nearbyEnemy = this.units.find(
            (e) =>
              e.state.alive &&
              e.state.benchSlot === null &&
              e.state.team !== s.team &&
              hexDistance(s.hex, e.state.hex) <= 2 &&
              e.state.burnTimer <= 0.5,
          );
          if (nearbyEnemy) {
            nearbyEnemy.state.burnTimer = 5.0;
            this.emitFloatingPopup(nearbyEnemy, 0, 'magic', '☀️日炎重伤');
          }
        }
      }

      // Redemption Aura (救赎): every 5s heal allies within 2 hexes for 15% missing HP (respecting Wound/Overtime/Anima)!
      if (unit.passives.has('redemption_aura')) {
        s.redemptionAccum += dt;
        if (s.redemptionAccum >= 5.0) {
          s.redemptionAccum -= 5.0;
          const allies = this.units.filter(
            (a) =>
              a.state.alive &&
              a.state.benchSlot === null &&
              a.state.team === s.team &&
              hexDistance(s.hex, a.state.hex) <= 2,
          );
          for (const ally of allies) {
            const missing = Math.max(0, ally.state.maxHp - ally.state.hp);
            if (missing > 20) {
              const woundMult = ally.state.burnTimer > 0 ? 0.67 : 1.0;
              const otMult = this.overtimeActive ? 0.34 : 1.0;
              const animaMult =
                ally.state.items.includes('anima_visage') || ally.state.temporaryItems.includes('anima_visage')
                  ? 1.2
                  : 1.0;
              const healAmt = Math.round(missing * 0.15 * woundMult * otMult * animaMult);
              if (healAmt > 0) {
                ally.state.hp = Math.min(ally.state.maxHp, ally.state.hp + healAmt);
                unit.state.healingDone += healAmt;
                this.emitFloatingPopup(ally, healAmt, 'heal', '💚救赎');
              }
            }
          }
          this.vfx.spawnHealWave(unit.view.root.position);
        }
      }

      // Archangel's Staff (大天使之杖): every 5s permanently gain +30 AP!
      if (unit.passives.has('archangels_ap')) {
        const allItems = [...s.items, ...s.temporaryItems];
        const archCount = Math.max(1, allItems.filter((id) => id === 'archangels_staff').length);
        const radArchCount = allItems.filter((id) => (id as string) === 'radiant_archangel').length;
        const intervalSec = radArchCount > 0 ? 4.0 : 5.0;
        s.archangelAccum += dt;
        if (s.archangelAccum >= intervalSec) {
          s.archangelAccum -= intervalSec;
          const apGain = archCount * 30 + radArchCount * 40;
          s.computedAp += apGain;
          this.emitFloatingPopup(unit, apGain, 'shield', `👼+${apGain}法强`);
        }
      }

      // Crownguard (冕卫): when 8s opening shield expires or breaks, convert into +25 permanent AP!
      if (unit.passives.has('crownguard_shield') && !s.crownguardConverted) {
        s.crownguardTimer = Math.max(0, (s.crownguardTimer ?? 0) - dt);
        if (s.crownguardTimer <= 0 || s.shield <= 0) {
          s.crownguardConverted = true;
          s.computedAp += 25;
          this.emitFloatingPopup(unit, 25, 'shield', '👑冕卫+25法强');
        }
      }

      // Adaptive Helm Backline (适应性头盔·秘术): gain +10 Mana every 3s!
      if (s.adaptiveMode === 'back') {
        s.adaptiveManaAccum = (s.adaptiveManaAccum ?? 0) + dt;
        if (s.adaptiveManaAccum >= 3.0) {
          s.adaptiveManaAccum -= 3.0;
          if (s.manaLockTimer <= 0 && !s.castWindup && s.deathLotusTimer <= 0) {
            s.mana = Math.min(s.maxMana, s.mana + Math.round(10 * (this.overtimeActive ? 2 : 1)));
          }
        }
      }

      // Gargoyle Stoneplate (石像鬼石板甲): count living enemies currently targeting this unit!
      if (unit.passives.has('gargoyle_resist')) {
        let targetingMe = 0;
        for (const en of this.units) {
          if (en.state.alive && en.state.benchSlot === null && en.state.team !== s.team && en.state.targetUid === s.uid) {
            targetingMe++;
          }
        }
        s.gargoyleTargetCount = targetingMe;
      }

      // Ionic Spark / Evenshroud 2-hex Shred & Sunder Aura!
      if (unit.passives.has('ionic_spark_zap') || unit.passives.has('evenshroud_aura')) {
        for (const en of this.units) {
          if (
            en.state.alive &&
            en.state.benchSlot === null &&
            en.state.team !== s.team &&
            hexDistance(s.hex, en.state.hex) <= 2
          ) {
            en.state.shredTimer = Math.max(en.state.shredTimer, 1.5);
          }
        }
      }
      if ((s.evenshroudBonusTimer ?? 0) > 0) {
        s.evenshroudBonusTimer = Math.max(0, (s.evenshroudBonusTimer ?? 0) - dt);
        if (s.evenshroudBonusTimer === 0) {
          s.computedArmor = Math.max(0, s.computedArmor - 25);
          s.computedMr = Math.max(0, s.computedMr - 25);
        }
      }
      if ((s.nashorsTimer ?? 0) > 0) {
        s.nashorsTimer = Math.max(0, (s.nashorsTimer ?? 0) - dt);
      }
      if ((s.guardbreakerTimer ?? 0) > 0) {
        s.guardbreakerTimer = Math.max(0, (s.guardbreakerTimer ?? 0) - dt);
      }
      if ((s.challengerFrenzyTimer ?? 0) > 0) {
        s.challengerFrenzyTimer = Math.max(0, (s.challengerFrenzyTimer ?? 0) - dt);
      }
      if ((s.ioniaSpiritTimer ?? 0) > 0) {
        s.ioniaSpiritTimer = Math.max(0, (s.ioniaSpiritTimer ?? 0) - dt);
      }
      if ((s.assassinAmbushTimer ?? 0) > 0) {
        s.assassinAmbushTimer = Math.max(0, (s.assassinAmbushTimer ?? 0) - dt);
      }
      // Authentic Marksman Synergy (射手 专注递增): every 2.5s gain +1 stack (+8% AD, max 6 stacks)!
      if (
        s.team === localTeamTick &&
        getUnitEffectiveTraits(s.config.traits, s.items).includes('marksman') &&
        this.activeSynergies.some((sy) => sy.traitId === 'marksman' && sy.style !== 'inactive')
      ) {
        const curStacks = s.marksmanStacks ?? 0;
        if (curStacks < 6) {
          s.marksmanAccum = (s.marksmanAccum ?? 0) + dt;
          if (s.marksmanAccum >= 2.5) {
            s.marksmanAccum -= 2.5;
            s.marksmanStacks = curStacks + 1;
            s.computedAd = Math.round(s.computedAd * 1.08);
          }
        }
      }
      // Shadow Isles (幽冥古境): while spectral form active, restore +10 Mana/s!
      if ((s.shadowIslesTimer ?? 0) > 0) {
        s.shadowIslesTimer = Math.max(0, (s.shadowIslesTimer ?? 0) - dt);
        if (triggerRegen && s.manaLockTimer <= 0 && !s.castWindup) {
          s.mana = Math.min(s.maxMana, s.mana + 10);
        }
      }

      // Handle Assassin parabolic backline jump
      if (s.jumping) {
        s.jumping.elapsed += dt;
        const t = Math.min(1, s.jumping.elapsed / s.jumping.duration);
        const curX = s.jumping.startX + (s.jumping.endX - s.jumping.startX) * t;
        const curZ = s.jumping.startZ + (s.jumping.endZ - s.jumping.startZ) * t;
        const curY = 0.06 + Math.sin(t * Math.PI) * s.jumping.height;
        s.worldX = curX;
        s.worldZ = curZ;
        unit.view.root.position.set(curX, curY, curZ);

        if (t >= 1) {
          s.hex = { ...s.jumping.targetHex };
          s.jumping = null;
          unit.view.root.position.set(s.worldX, 0.06, s.worldZ);
          this.vfx.spawnShadowEffect(new Vector3(s.worldX, 0.25, s.worldZ), true);
          // Authentic Assassin Ambush Burst (刺客落地伏击): 3s +20% Crit & +25% AS!
          s.assassinAmbushTimer = 3.0;
          this.emitFloatingPopup(unit, 20, 'shield', '🗡️刺客伏击');
          this.pushLog(`🗡️ ${s.config.name} 落地切入敌方后排，触发 3 秒刺客伏击！`);
        }
        continue;
      }

      // Olaf Ragnarok timer (enlarged + unstoppable + +85% AS + lifesteal)
      if (s.ragnarokTimer > 0) {
        s.ragnarokTimer -= dt;
        if (s.ragnarokTimer <= 0) {
          s.ragnarokTimer = 0;
          unit.view.setRagnarok(false);
        }
      }

      // Edge of Night (夜之锋刃) 2.2s full invulnerability & stealth timer
      if (s.edgeOfNightInvulnTimer > 0) {
        s.edgeOfNightInvulnTimer -= dt;
        if (s.edgeOfNightInvulnTimer <= 0) {
          s.edgeOfNightInvulnTimer = 0;
          if (s.untargetableTimer <= 0) {
            unit.view.setUntargetableGhost(false);
          }
        }
      }

      // Zed untargetable shadow dash timer
      if (s.untargetableTimer > 0) {
        s.untargetableTimer -= dt;
        if (s.untargetableTimer <= 0) {
          s.untargetableTimer = 0;
          if (s.edgeOfNightInvulnTimer <= 0) {
            unit.view.setUntargetableGhost(false);
          }
        }
        continue;
      }

      // Zed Death Mark ticking on victim -> detonate after 2.5s (honors computedArmor, Shred & Edge of Night)!
      if (s.deathMark) {
        s.deathMark.timer -= dt;
        if (s.deathMark.timer <= 0) {
          const mark = s.deathMark;
          s.deathMark = null;
          unit.view.setDeathMarked(false);
          const caster = this.units.find((u) => u.state.uid === mark.casterUid);
          if (this.isUnitInvulnerableOrStasis(unit)) {
            this.emitFloatingPopup(unit, 0, 'shield', (s.zhonyasStasisTimer ?? 0) > 0 ? '⏳金身凝滞' : '🌙夜幕免疫');
          } else {
            const popDmg = Math.round(mark.basePopDamage + mark.storedDamage * 0.45);
            const shredFactor = s.shredTimer > 0 ? 0.7 : 1.0;
            const mitigated = Math.round(popDmg * (100 / (100 + s.computedArmor * shredFactor)));
            this.vfx.spawnDeathMarkCross(new Vector3(s.worldX, 1.1, s.worldZ));
            this.sound.playZedDeathMark(true);
            if (caster) {
              this.applyDamage(caster, unit, mitigated, 'crit', '☠️死印');
              this.pushLog(`☠️ 劫的【瞬狱影杀阵】死印引爆！对 ${s.config.name} 造成 ${mitigated} 斩杀伤害！`);
            }
          }
          if (!s.alive) continue;
        }
      }

      // Braum / Malphite Knockup airborne arc -> interrupts active casts & stuns on landing!
      if (s.knockup) {
        if (s.castWindup || s.deathLotusTimer > 0) {
          this.interruptUnitCast(unit, '击飞');
        }
        s.knockup.elapsed += dt;
        const kt = Math.min(1, s.knockup.elapsed / s.knockup.duration);
        const y = 0.06 + Math.sin(kt * Math.PI) * s.knockup.height;
        unit.view.root.position.set(s.worldX, y, s.worldZ);
        if (kt >= 1) {
          const stunDur = s.knockup.stunAfter * (this.overtimeActive ? 0.5 : 1.0);
          s.knockup = null;
          unit.view.root.position.set(s.worldX, 0.06, s.worldZ);
          if (!this.isUnitCcImmune(unit)) {
            s.stunTimer = Math.max(s.stunTimer, stunDur);
          }
        }
        continue;
      }

      // Stunned: interrupts active cast windup & channels!
      if (s.stunTimer > 0) {
        if (s.castWindup || s.deathLotusTimer > 0) {
          this.interruptUnitCast(unit, '眩晕');
        }
        s.stunTimer -= dt;
        unit.view.playAnim('idle', 0.4);
        continue;
      }

      // Interruptible Skill Cast Windup (higher damage = longer windup, visible progress bar!)
      if (s.castWindup) {
        s.castWindup.elapsed += dt;
        if (s.castWindup.elapsed >= s.castWindup.duration) {
          const windup = s.castWindup;
          s.castWindup = null;
          const liveEnemies = (s.team === 'player' ? aliveEnemies : alivePlayers).filter(
            (e) =>
              e.state.alive &&
              !e.state.jumping &&
              e.state.untargetableTimer <= 0 &&
              !this.isUnitInvulnerableOrStasis(e),
          );
          const resolvedTarget =
            liveEnemies.find((e) => e.state.uid === windup.targetUid) ?? liveEnemies[0];
          if (resolvedTarget) {
            this.castUnitSkill(unit, resolvedTarget, liveEnemies);
          }
        }
        continue;
      }

      // Katarina Death Lotus continuous spinning dagger channel (1.8s, zero pause!)
      if (s.deathLotusTimer > 0) {
        s.deathLotusTimer -= dt;
        s.deathLotusTickTimer -= dt;
        s.rotationY += dt * 18;
        unit.view.root.rotation.y = s.rotationY;
        unit.view.playAnim('spin', 2.0);
        if (s.deathLotusTickTimer <= 0) {
          s.deathLotusTickTimer = 0.24;
          const skill = s.config.skill!;
          const radius = (skill.aoeRadius ?? 2.7) * 1.85;
          const lotusTargets = (s.team === 'player' ? aliveEnemies : alivePlayers).filter(
            (e) =>
              e.state.alive &&
              !e.state.jumping &&
              Math.hypot(e.state.worldX - s.worldX, e.state.worldZ - s.worldZ) <= radius,
          );
          for (const lt of lotusTargets) {
            this.vfx.spawnProjectile({
              kind: 'dagger',
              startPos: new Vector3(s.worldX, 1.25, s.worldZ),
              targetPos: new Vector3(lt.state.worldX, 1.2, lt.state.worldZ),
              speed: 24,
              arcHeight: 0.14,
              onArrive: (hp) => {
                if (!lt.state.alive) return;
                const h = this.computeSkillHit(unit, lt, 0.34, 'magic');
                this.applyDamage(unit, lt, h.dmg, h.kind);
                this.vfx.spawnFireExplosion(hp, false);
              },
            });
          }
        }
        if (s.deathLotusTimer <= 0) {
          s.deathLotusTimer = 0;
          s.castLockTimer = s.config.skill?.recoverySeconds ?? 0.2;
          unit.view.playAnim('idle', 1.0);
        }
        continue;
      }

      if (s.slowTimer > 0) {
        s.slowTimer -= dt;
        if (s.slowTimer <= 0) {
          s.slowFactor = 0;
          unit.view.setChilled(false);
        }
      }

      if (s.castLockTimer > 0) {
        s.castLockTimer -= dt;
        continue;
      }

      // Always tick attackCooldown down (even while walking!) so melee attacks IMMEDIATELY on arrival
      const ragnarokMoveBoost = s.ragnarokTimer > 0 ? 1.35 : 1.0;
      const overtimeSpeedBonus = this.overtimeActive ? 2.2 : 1.0;
      const effectiveSpeedMult = (s.ragnarokTimer > 0 ? 1.0 : 1 - s.slowFactor) * overtimeSpeedBonus;
      const moveSpeedMult = effectiveSpeedMult * ragnarokMoveBoost;
      if (s.attackCooldown > 0) {
        s.attackCooldown = Math.max(0, s.attackCooldown - dt * effectiveSpeedMult);
      }

      // If currently stepping cleanly from one hex center to the reserved next hex center
      if (s.moveStep) {
        s.moveStep.elapsed += dt * moveSpeedMult;
        const t = Math.min(1, s.moveStep.elapsed / s.moveStep.duration);
        s.worldX = s.moveStep.fromX + (s.moveStep.toX - s.moveStep.fromX) * t;
        s.worldZ = s.moveStep.fromZ + (s.moveStep.toZ - s.moveStep.fromZ) * t;
        unit.view.root.position.set(s.worldX, 0.06, s.worldZ);
        const stepDx = s.moveStep.toX - s.moveStep.fromX;
        const stepDz = s.moveStep.toZ - s.moveStep.fromZ;
        if (Math.hypot(stepDx, stepDz) > 0.01) {
          s.rotationY = Math.atan2(stepDx, stepDz);
          unit.view.root.rotation.y = s.rotationY;
        }
        s.animState = 'move';
        unit.view.playAnim('move', 1.2 * effectiveSpeedMult);

        if (t >= 1) {
          s.hex = { ...s.moveStep.toHex };
          s.worldX = s.moveStep.toX;
          s.worldZ = s.moveStep.toZ;
          unit.view.root.position.set(s.worldX, 0.06, s.worldZ);
          s.moveStep = null;
          // Fall through immediately to check if target is now in range for INSTANT attack!
        } else {
          continue;
        }
      }

      // Targetable enemies (skip mid-air jumping assassins, untargetable shadow dash, Edge of Night & Zhonya's Golden Stasis)
      const enemies = (s.team === 'player' ? aliveEnemies : alivePlayers).filter(
        (e) =>
          !e.state.jumping &&
          e.state.untargetableTimer <= 0 &&
          !this.isUnitInvulnerableOrStasis(e),
      );
      if (enemies.length === 0) continue;

      // Smart Congestion-Aware Target Selection (prevents melee units wasting time chasing blocked 1st target!)
      let target = enemies.find((e) => e.state.uid === s.targetUid && e.state.alive) ?? null;
      const inRangeEnemies = enemies.filter((e) => hexDistance(s.hex, e.state.hex) <= s.config.stats.attackRange);

      // Rule 1: If our current target is out of range (or missing) and ANY secondary enemy is ALREADY in attack range,
      // immediately switch to that reachable in-range enemy instead of walking around a crowded frontline!
      if ((!target || hexDistance(s.hex, target.state.hex) > s.config.stats.attackRange) && inRangeEnemies.length > 0) {
        inRangeEnemies.sort((a, b) => a.state.hp - b.state.hp);
        target = inRangeEnemies[0];
        s.targetUid = target.state.uid;
      }

      // Rule 2: If no enemy is currently in range, rank candidates by distance and prefer enemies that are NOT
      // completely boxed in (for melee, prioritize targets with a free adjacent hex and a valid unblocked step!).
      if (!target || hexDistance(s.hex, target.state.hex) > s.config.stats.attackRange) {
        const sortedByDist = [...enemies].sort(
          (a, b) => hexDistance(s.hex, a.state.hex) - hexDistance(s.hex, b.state.hex),
        );
        const occupied = this.getOccupiedHexSet(s.uid);
        const hasOpenSlotNear = (eHex: HexCoord) =>
          s.config.stats.attackRange > 1 ||
          getHexNeighbors(eHex).some((n) => !occupied.has(hexKey(n.col, n.row)));

        let chosen: UnitEntity | null = null;
        // First pass: closest enemy with open melee slot AND a valid next step
        for (const cand of sortedByDist) {
          if (hasOpenSlotNear(cand.state.hex) && this.findNextStepHex(unit, cand.state.hex)) {
            chosen = cand;
            break;
          }
        }
        // Second pass: any enemy we can step closer toward
        if (!chosen) {
          for (const cand of sortedByDist) {
            if (this.findNextStepHex(unit, cand.state.hex)) {
              chosen = cand;
              break;
            }
          }
        }
        // Final fallback: absolute closest enemy
        target = chosen ?? sortedByDist[0] ?? target;
        s.targetUid = target ? target.state.uid : null;
      }
      if (!target) continue;

      const distHex = hexDistance(s.hex, target.state.hex);
      const inRange = distHex <= s.config.stats.attackRange;

      if (!inRange) {
        // Reserve one unoccupied neighbor hex toward target (strict 1-unit-per-hex!)
        const nextHex = this.findNextStepHex(unit, target.state.hex);
        if (nextHex) {
          const destWorld = hexToWorld(nextHex.col, nextHex.row);
          const dist = Math.max(0.5, Math.hypot(destWorld.x - s.worldX, destWorld.z - s.worldZ));
          s.moveStep = {
            fromHex: { ...s.hex },
            toHex: nextHex,
            fromX: s.worldX,
            fromZ: s.worldZ,
            toX: destWorld.x,
            toZ: destWorld.z,
            elapsed: 0,
            duration: dist / s.config.stats.moveSpeed,
          };
          s.animState = 'move';
          unit.view.playAnim('move', 1.2 * effectiveSpeedMult);
        } else {
          // Boxed in — try stepping toward any secondary enemy or idle cleanly
          const alt = enemies.find((e) => e.state.uid !== target!.state.uid && this.findNextStepHex(unit, e.state.hex));
          if (alt) {
            s.targetUid = alt.state.uid;
          } else if (s.animState === 'move') {
            s.animState = 'idle';
            unit.view.playAnim('idle', 1.0);
          }
        }
      } else {
        // Face target cleanly and attack IMMEDIATELY when cooldown is ready
        const dx = target.state.worldX - s.worldX;
        const dz = target.state.worldZ - s.worldZ;
        s.rotationY = Math.atan2(dx, dz);
        unit.view.root.rotation.y = s.rotationY;

        if (s.attackCooldown <= 0) {
          if (s.config.skill && s.mana >= s.maxMana) {
            this.beginSkillWindup(unit, target);
          } else {
            this.performBasicAttack(unit, target);
          }
        } else if (s.animState === 'move') {
          s.animState = 'idle';
          unit.view.playAnim('idle', 1.0);
        }
      }
    }
  }

  private incrementTitansStack(unit: UnitEntity): void {
    if (!unit.passives.has('titans_stack') || !unit.state.alive) return;
    const cur = unit.state.titansStacks ?? 0;
    if (cur >= 25) return;
    const allItems = [...unit.state.items, ...unit.state.temporaryItems];
    const normalCount = allItems.filter((id) => id === 'titans_resolve').length;
    const radiantCount = allItems.filter((id) => id === 'radiant_titans').length;
    const totalCopies = Math.max(1, normalCount + radiantCount);
    const isRadiant = radiantCount > 0;

    unit.state.titansStacks = cur + 1;
    const baseAd = Math.max(40, unit.state.config.stats.attackDamage * (unit.state.star === 3 ? 2.25 : unit.state.star === 2 ? 1.5 : 1.0));
    const adGain = Math.max(2, Math.round(baseAd * (normalCount * 0.02 + radiantCount * 0.03)));
    const apGain = normalCount * 2 + radiantCount * 3;
    unit.state.computedAd += adGain;
    unit.state.computedAp += apGain;

    // Progressive 3D body growth per stack (1.00 -> 1.24 across 24 stacks, surging to 1.32x/1.40x at 25 max stacks!)
    const progScale = 1.0 + (unit.state.titansStacks / 25) * 0.24;
    const sterakBonus = unit.state.steraksTriggered ? 0.14 : 0;
    unit.view.setGrowthScale?.(progScale + sterakBonus);

    if (unit.state.titansStacks >= 25 && !unit.state.titansMaxed) {
      unit.state.titansMaxed = true;
      const bonusRes = normalCount * 20 + radiantCount * 40;
      unit.state.computedArmor += bonusRes;
      unit.state.computedMr += bonusRes;
      // Authentic TFT 25-stack Titan's Resolve: +15% Max HP (immediately healed) + towering colossus growth + CC immunity!
      const bonusHp = Math.round(unit.state.maxHp * Math.min(0.45, 0.15 * totalCopies));
      unit.state.maxHp += bonusHp;
      unit.state.hp = Math.min(unit.state.maxHp, unit.state.hp + bonusHp);
      unit.state.qssTimer = Math.max(unit.state.qssTimer, 35);
      unit.view.setGrowthScale?.((isRadiant ? 1.4 : 1.32) + sterakBonus);
      this.vfx.spawnCastBurst(unit.view.root.position, 'gold');
      this.emitFloatingPopup(unit, bonusHp, 'shield', '⚙️泰坦25层巨化');
    }
  }

  private performBasicAttack(attacker: UnitEntity, target: UnitEntity): void {
    const s = attacker.state;
    // Guinsoo's Rageblade (+6% AS/stack per copy, uncapped up to 5.0 AS) & Radiant Guinsoo (+10% AS/stack)!
    const allAtkItems = [...s.items, ...s.temporaryItems];
    const normalGuinsooCount = allAtkItems.filter((id) => id === 'guinsoos_rageblade').length;
    const radGuinsooCount = allAtkItems.filter((id) => id === 'radiant_guinsoo').length;
    const isRadiantGuinsoo = radGuinsooCount > 0;
    if (attacker.passives.has('guinsoo_stack')) {
      const stackStep = Math.max(1, normalGuinsooCount + radGuinsooCount);
      s.guinsooStacks = Math.min(99, s.guinsooStacks + stackStep);
    }
    // Titan's Resolve attack stacking!
    this.incrementTitansStack(attacker);

    // Authentic Gunner Synergy (枪手): every basic attack stacks +6% AD (up to 8 stacks = +48% AD)!
    const localTeamAtk: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
    if (
      s.team === localTeamAtk &&
      getUnitEffectiveTraits(s.config.traits, s.items).includes('gunner') &&
      this.activeSynergies.some((sy) => sy.traitId === 'gunner' && sy.style !== 'inactive')
    ) {
      const curGun = s.gunnerStacks ?? 0;
      if (curGun < 8) {
        s.gunnerStacks = curGun + 1;
        s.computedAd = Math.round(s.computedAd * 1.06);
      }
    }

    const nashorsMult = (s.nashorsTimer ?? 0) > 0 ? 1.4 : 1.0;
    const challengerMult = (s.challengerFrenzyTimer ?? 0) > 0 ? 1.5 : 1.0;
    const ioniaSpiritMult = (s.ioniaSpiritTimer ?? 0) > 0 ? 1.25 : 1.0;
    const assassinAmbushAsMult = (s.assassinAmbushTimer ?? 0) > 0 ? 1.25 : 1.0;
    const ragnarokAsMult = s.ragnarokTimer > 0 ? (s.config.id === 'warrior' ? 1.85 : 1.35) : 1.0;
    const enragedBearAsMult = (attacker.enragedBearTimer ?? 0) > 0 ? 2.0 : 1.0;
    const overtimeAsMult = this.overtimeActive ? 2.6 : 1.0;
    const guinsooPerStack = isRadiantGuinsoo ? 0.1 : 0.06;
    const effectiveAs = Math.min(
      5.0,
      s.computedAs *
        (1 + s.guinsooStacks * guinsooPerStack) *
        nashorsMult *
        challengerMult *
        ioniaSpiritMult *
        assassinAmbushAsMult *
        ragnarokAsMult *
        enragedBearAsMult *
        overtimeAsMult,
    );
    s.attackCooldown = 1 / effectiveAs;
    s.animState = 'attack';
    attacker.view.playAnim('attack', Math.max(1.15, effectiveAs * 1.55), true);

    // Statikk Shiv (星弧电刃): every 3rd basic attack chains lightning to up to 4 enemies + 30% MR shred!
    if (attacker.passives.has('statikk_chain')) {
      s.statikkAttackCount = (s.statikkAttackCount ?? 0) + 1;
      if (s.statikkAttackCount >= 3) {
        s.statikkAttackCount = 0;
        const chainTargets = this.units
          .filter((e) => e.state.alive && e.state.benchSlot === null && e.state.team !== s.team)
          .sort(
            (a, b) =>
              hexDistance(target.state.hex, a.state.hex) - hexDistance(target.state.hex, b.state.hex),
          )
          .slice(0, 4);
        const rawShock = 45 + Math.min(55, this.roundIndex * 3);
        for (const ct of chainTargets) {
          ct.state.shredTimer = Math.max(ct.state.shredTimer, 5.0);
          const shockDmg = Math.round(rawShock * (100 / (100 + ct.state.computedMr)));
          this.applyDamage(attacker, ct, shockDmg, 'magic', '🌩️电刀');
          this.vfx.spawnCastBurst(ct.view.root.position, 'frost');
        }
      }
    }

    // Runaan's Hurricane (星风连弩): fire a bonus 55% AD twin bolt at another nearby enemy!
    if (attacker.passives.has('runaans_bolt')) {
      const boltTarget = this.units
        .filter(
          (e) =>
            e.state.alive &&
            e.state.benchSlot === null &&
            e.state.team !== s.team &&
            e.state.uid !== target.state.uid,
        )
        .sort(
          (a, b) =>
            hexDistance(attacker.state.hex, a.state.hex) - hexDistance(attacker.state.hex, b.state.hex),
        )[0];
      if (boltTarget) {
        const boltStart = attacker.view.getMuzzleWorldPosition();
        this.vfx.spawnProjectile({
          kind: 'frost',
          startPos: boltStart,
          targetPos: new Vector3(boltTarget.state.worldX, 1.25, boltTarget.state.worldZ),
          speed: 22,
          arcHeight: 0.22,
          onArrive: () => {
            if (!boltTarget.state.alive || !attacker.state.alive) return;
            const boltDmg = Math.round(s.computedAd * 0.55 * (100 / (100 + boltTarget.state.computedArmor)));
            this.applyDamage(attacker, boltTarget, boltDmg, 'physical', '🌪️飓风');
          },
        });
      }
    }

    // Authentic TFT Mana-Lock (#8) & Overtime +100% Mana Gain (#11) + Radiant Shojin (+10 mana/attack vs +6)!
    if (s.manaLockTimer <= 0 && !s.castWindup && s.deathLotusTimer <= 0) {
      const isRadiantShojin =
        s.items.includes('radiant_shojin') || s.temporaryItems.includes('radiant_shojin');
      const extraMana = attacker.passives.has('shojin_mana') ? (isRadiantShojin ? 10 : 6) : 0;
      const overtimeManaMult = this.overtimeActive ? 2.0 : 1.0;
      const reaveMult = (s.manaReaveTimer ?? 0) > 0 ? 0.65 : 1.0;
      s.mana = Math.min(s.maxMana, s.mana + Math.max(1, Math.round((s.config.stats.manaPerAttack + extraMana) * overtimeManaMult * reaveMult)));
    }

    // Melee basic attack: synchronize damage, spark VFX, and slash SFX with the actual weapon impact frame!
    if (s.config.stats.attackRange <= 1) {
      const swingSpeed = Math.max(1.1, effectiveAs * 1.45);
      const hitDelay = Math.max(0.13, Math.min(0.28, 0.3 / swingSpeed));
      this.scheduleCombatHit(hitDelay, s.uid, () => {
        if (!target.state.alive || !attacker.state.alive) return;
        const ambushCritBonus = (s.assassinAmbushTimer ?? 0) > 0 ? 0.2 : 0;
        const isCrit = this.combatRand() < Math.min(1, s.computedCritChance + ambushCritBonus);
        const isRadGs = s.items.includes('radiant_giant_slayer') || s.temporaryItems.includes('radiant_giant_slayer');
        const giantBonus =
          attacker.passives.has('giant_slayer_amp') && target.state.maxHp >= 1600 ? (isRadGs ? 1.5 : 1.25) : 1.0;
        const rawDmg = s.computedAd * (isCrit ? s.computedCritMult : 1) * giantBonus;
        const mitigated = Math.round(rawDmg * (100 / (100 + target.state.computedArmor)));
        this.applyDamage(attacker, target, mitigated, isCrit ? 'crit' : 'physical');
        // Ornn Artifact: Wit's End (智慧末刃) bonus magic on-hit damage + 35% magic-vamp heal!
        if (attacker.passives.has('wits_end_onhit') && target.state.alive) {
          const witsRaw = 42 + Math.min(38, Math.floor(this.roundIndex * 2));
          const witsDmg = Math.round(witsRaw * (100 / (100 + target.state.computedMr)));
          this.applyDamage(attacker, target, witsDmg, 'magic', '⚡智慧');
          const witsHeal = Math.round(witsDmg * 0.35);
          if (witsHeal > 0 && attacker.state.alive) {
            attacker.state.hp = Math.min(attacker.state.maxHp, attacker.state.hp + witsHeal);
            attacker.state.healingDone += witsHeal;
          }
        }
        this.vfx.spawnMeleeHit(new Vector3(target.state.worldX, 1.2, target.state.worldZ));
        this.sound.playMeleeHit(isCrit);
      });
      return;
    }

    // Ranged basic attack
    const startPos = attacker.view.getMuzzleWorldPosition();
    const isAshe = s.config.modelKey === 'ashe';
    const isMage = s.config.modelKey === 'mage';
    const isBrand = s.config.modelKey === 'brand';
    const isVarus = s.config.modelKey === 'varus';
    const projKind = isAshe
      ? 'frost'
      : isMage
        ? 'arcane'
        : isBrand
          ? 'fireball'
          : isVarus
            ? 'darkin_arrow'
            : 'void';

    if (isAshe || isVarus) {
      this.sound.playArrowShoot(isAshe);
    } else {
      this.sound.playMagicShoot(isBrand);
    }

    this.vfx.spawnProjectile({
      kind: projKind,
      startPos,
      targetPos: new Vector3(target.state.worldX, 1.3, target.state.worldZ),
      getDynamicTargetPos: () =>
        target.state.alive ? new Vector3(target.state.worldX, 1.3, target.state.worldZ) : null,
      speed: isAshe || isVarus ? 19 : isMage || isBrand ? 16 : 14,
      arcHeight: isAshe || isVarus ? 0.25 : 0.44,
      onArrive: (hitPos) => {
        if (!target.state.alive) return;

    // Edge of Night / Zhonya's Paradox Active Invulnerability: blocks 100% of all incoming damage!
    if (this.isUnitInvulnerableOrStasis(target)) {
      this.emitFloatingPopup(target, 0, 'shield', (target.state.zhonyasStasisTimer ?? 0) > 0 ? '⏳金身凝滞' : '🌙夜幕免疫');
      return;
    }
        const ambushCritBonus = (s.assassinAmbushTimer ?? 0) > 0 ? 0.2 : 0;
        const isCrit = this.combatRand() < Math.min(1, s.computedCritChance + ambushCritBonus);
        const isRadGs = s.items.includes('radiant_giant_slayer') || s.temporaryItems.includes('radiant_giant_slayer');
        const giantBonus =
          attacker.passives.has('giant_slayer_amp') && target.state.maxHp >= 1600 ? (isRadGs ? 1.5 : 1.25) : 1.0;
        const rawDmg = s.computedAd * (isCrit ? s.computedCritMult : 1) * giantBonus;
        const isMagicBasic = isMage || isBrand;
        const resist = isMagicBasic ? target.state.computedMr : target.state.computedArmor;
        const mitigated = Math.round(rawDmg * (100 / (100 + resist)));

        this.applyDamage(attacker, target, mitigated, isCrit ? 'crit' : isMagicBasic ? 'magic' : 'physical');
        // Ornn Artifact: Wit's End (智慧末刃) bonus magic on-hit damage + 35% magic-vamp heal!
        if (attacker.passives.has('wits_end_onhit') && target.state.alive) {
          const witsRaw = 42 + Math.min(38, Math.floor(this.roundIndex * 2));
          const witsDmg = Math.round(witsRaw * (100 / (100 + target.state.computedMr)));
          this.applyDamage(attacker, target, witsDmg, 'magic', '⚡智慧');
          const witsHeal = Math.round(witsDmg * 0.35);
          if (witsHeal > 0 && attacker.state.alive) {
            attacker.state.hp = Math.min(attacker.state.maxHp, attacker.state.hp + witsHeal);
            attacker.state.healingDone += witsHeal;
          }
        }
        if (isAshe) {
          this.vfx.spawnFrostImpact(hitPos, false);
          this.sound.playFrostHit(false);
          this.applyChill(target, 0.25, 2.2);
        } else if (isMage) {
          this.vfx.spawnArcaneExplosion(hitPos, false);
        } else if (isBrand) {
          this.vfx.spawnFireExplosion(hitPos, false);
          this.sound.playFireExplosion(false);
        } else {
          this.vfx.spawnVoidImpact(hitPos);
        }
      },
    });
  }

  private triggerVictoryCelebration(winners: UnitEntity[]): void {
    for (const w of winners) {
      w.state.castWindup = null;
      w.state.deathLotusTimer = 0;
      w.state.stunTimer = 0;
      w.state.knockup = null;
      w.state.animState = 'victory';
      // Turn winning heroes toward the camera so the player clearly sees their celebration / taunt!
      w.state.rotationY = Math.PI;
      w.view.root.rotation.y = Math.PI;
      w.view.root.position.y = 0.06;
      w.view.playAnim('victory', 1.1, true);
      this.vfx.spawnCastBurst(w.view.root.position, 'gold');
    }
  }

  private interruptUnitCast(unit: UnitEntity, reason: string): void {
    const s = unit.state;
    const interruptedSkill = s.castWindup?.skillName ?? (s.deathLotusTimer > 0 ? '死亡莲华' : '技能');
    const wasWindup = Boolean(s.castWindup);
    s.castWindup = null;
    s.deathLotusTimer = 0;
    if (wasWindup) {
      // Authentic TFT fairness rule: interrupted windup refunds 40% mana
      s.mana = Math.min(s.maxMana, s.mana + Math.round(s.maxMana * 0.4));
    }
    this.sound.playStunOrInterrupt();
    this.emitFloatingPopup(unit, 0, 'shield', `❌ ${reason}打断!`);
    this.pushLog(`⚡ ${s.config.name} 的【${interruptedSkill}】被${reason}打断！${wasWindup ? '（返还40%蓝量）' : ''}`);
  }

  private beginSkillWindup(caster: UnitEntity, target: UnitEntity): void {
    const skill = caster.state.config.skill!;
    // Blue Buff / Radiant Blue Buff instant mana refund + Ornn Manazane first-cast +100 mana surge!
    let postCastMana = 0;
    if (caster.passives.has('blue_buff')) {
      const isRadiantBlue =
        caster.state.items.includes('radiant_blue_buff') ||
        caster.state.temporaryItems.includes('radiant_blue_buff');
      postCastMana += isRadiantBlue ? 25 : 15;
    }
    if (caster.passives.has('manazane_surge') && !caster.state.manazaneTriggered) {
      caster.state.manazaneTriggered = true;
      postCastMana += 120;
      this.emitFloatingPopup(caster, 120, 'shield', '🔮魔蕴回蓝');
    }
    // Nashor's Tooth (星蚀之牙): +40% Attack Speed burst for 5s on every cast!
    if (caster.passives.has('nashors_burst')) {
      caster.state.nashorsTimer = 5.0;
      this.emitFloatingPopup(caster, 40, 'shield', '🦷纳什+40%攻速');
    }
    // Ionic Spark (离子火花): enemies within 2 hexes zap caster for 160% of caster's Max Mana!
    for (const enemySpark of this.units) {
      if (
        enemySpark.state.alive &&
        enemySpark.state.benchSlot === null &&
        enemySpark.state.team !== caster.state.team &&
        enemySpark.passives.has('ionic_spark_zap') &&
        hexDistance(enemySpark.state.hex, caster.state.hex) <= 2
      ) {
        const zapRaw = Math.round(caster.state.maxMana * 1.6);
        const zapDmg = Math.round(zapRaw * (100 / (100 + caster.state.computedMr)));
        this.applyDamage(enemySpark, caster, zapDmg, 'magic', '💫离子反噬');
        this.vfx.spawnCastBurst(caster.view.root.position, 'frost');
      }
    }
    caster.state.mana = Math.min(caster.state.maxMana, postCastMana);
    caster.state.animState = 'cast';
    caster.view.playAnim('cast', 0.9, true);
    caster.state.castWindup = {
      elapsed: 0,
      duration: skill.windupSeconds,
      targetUid: target.state.uid,
      skillName: skill.name,
    };
    this.vfx.spawnCastBurst(caster.view.root.position, caster.state.team === 'player' ? 'gold' : 'crimson');
  }

  private performTacticalSkillDash(
    caster: UnitEntity,
    target: UnitEntity,
    allEnemies: UnitEntity[],
  ): void {
    // 1-cost ranged champions NEVER dash/reposition on skill cast!
    if (caster.state.config.cost === 1 && caster.state.config.stats.attackRange >= 2) return;
    const id = caster.state.config.id;
    const passThroughIds = new Set([
      'yasuo', 'akali', 'katarina', 'zed', 'viego', 'irelia', 'kayn', 'fizz', 'lee_sin', 'ekko', 'yone',
    ]);
    const evasiveDashIds = new Set([
      'ezreal', 'lucian', 'kaisa', 'vayne', 'ahri', 'kalista', 'caitlyn', 'jhin',
    ]);
    const isPassThrough = passThroughIds.has(id);
    const isEvasive = evasiveDashIds.has(id);
    if (!isPassThrough && !isEvasive) return;

    const occupied = new Set(
      this.units
        .filter((u) => u.state.alive && u.state.benchSlot === null && u !== caster)
        .map((u) => `${u.state.hex.col},${u.state.hex.row}`),
    );

    let bestHex: HexCoord | null = null;
    let bestScore = -Infinity;
    const baseHex = isPassThrough ? target.state.hex : caster.state.hex;

    for (let r = Math.max(0, baseHex.row - 2); r <= Math.min(BOARD_ROWS - 1, baseHex.row + 2); r++) {
      for (let c = Math.max(0, baseHex.col - 2); c <= Math.min(BOARD_COLS - 1, baseHex.col + 2); c++) {
        if (c === caster.state.hex.col && r === caster.state.hex.row) continue;
        if (occupied.has(`${c},${r}`)) continue;
        const distFromCaster = hexDistance(caster.state.hex, { col: c, row: r });
        if (distFromCaster < 1 || distFromCaster > 2) continue;

        if (isPassThrough) {
          // Prefer hex on the FAR side of target (passing straight through the enemy!)
          const distToTarget = hexDistance({ col: c, row: r }, target.state.hex);
          if (distToTarget > 1) continue;
          const v1x = target.state.hex.col - caster.state.hex.col;
          const v1y = target.state.hex.row - caster.state.hex.row;
          const v2x = c - target.state.hex.col;
          const v2y = r - target.state.hex.row;
          const dot = v1x * v2x + v1y * v2y;
          const score = dot * 3 + distFromCaster;
          if (score > bestScore) {
            bestScore = score;
            bestHex = { col: c, row: r };
          }
        } else {
          // Evasive dash: maximize distance from nearest living enemy while staying within attack range
          let minEnemyDist = 99;
          for (const e of allEnemies) {
            if (!e.state.alive) continue;
            minEnemyDist = Math.min(minEnemyDist, hexDistance({ col: c, row: r }, e.state.hex));
          }
          const score = minEnemyDist * 4 - Math.abs(hexDistance({ col: c, row: r }, target.state.hex) - caster.state.config.stats.attackRange);
          if (score > bestScore) {
            bestScore = score;
            bestHex = { col: c, row: r };
          }
        }
      }
    }

    if (!bestHex) return;
    const dest = hexToWorld(bestHex.col, bestHex.row);
    this.vfx.spawnCastBurst(new Vector3(caster.state.worldX, 0.35, caster.state.worldZ), isPassThrough ? 'arcane' : 'frost');
    caster.state.hex = bestHex;
    caster.state.moveStep = null;
    caster.state.worldX = dest.x;
    caster.state.worldZ = dest.z;
    caster.view.root.position.set(dest.x, 0.06, dest.z);
    caster.recentDashUntil = this.combatElapsedSeconds + 0.55;
    this.vfx.spawnCastBurst(new Vector3(dest.x, 0.35, dest.z), isPassThrough ? 'gold' : 'frost');
  }

  private castUnitSkill(caster: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = caster.state.config.skill!;
    // Hero voice is strictly silenced during combat (plays ONLY upon 2★/3★ synthesis!)
    const voiceLine: string | null = null;
    // Katarina's Death Lotus applies recovery AFTER her 1.8s channel finishes, not before!
    caster.state.castLockTimer = skill.behavior === 'death_lotus' ? 0 : skill.recoverySeconds;
    // Authentic TFT Mana-Lock (#8): blocks mana regeneration for 0.85s after cast (1.8s for channels)
    caster.state.manaLockTimer = Math.max(
      caster.state.manaLockTimer,
      skill.behavior === 'death_lotus' ? 1.85 : 0.85,
    );
    // Authentic TFT Post-Cast Attack Cooldown: honor live buffed AS (Guinsoo/Nashor/Challenger/Ionia/Overtime)!
    const cs = caster.state;
    const csRadGuinsoo = cs.items.includes('radiant_guinsoo') || cs.temporaryItems.includes('radiant_guinsoo');
    const csEffAs = Math.min(
      5.0,
      cs.computedAs *
        (1 + cs.guinsooStacks * (csRadGuinsoo ? 0.1 : 0.06)) *
        ((cs.nashorsTimer ?? 0) > 0 ? 1.4 : 1.0) *
        ((cs.challengerFrenzyTimer ?? 0) > 0 ? 1.5 : 1.0) *
        ((cs.ioniaSpiritTimer ?? 0) > 0 ? 1.25 : 1.0) *
        ((cs.assassinAmbushTimer ?? 0) > 0 ? 1.25 : 1.0) *
        (this.overtimeActive ? 2.6 : 1.0),
    );
    caster.state.attackCooldown = 1 / Math.max(0.25, csEffAs);
    caster.state.animState = skill.behavior === 'death_lotus' ? 'spin' : 'cast';
    caster.view.playAnim(skill.behavior === 'death_lotus' ? 'spin' : 'cast', skill.behavior === 'death_lotus' ? 2.0 : 1.35, true);

    // Authentic TFT Tactical Skill-Cast Mobility + Transform Skills (Swain Demon Wings / Tibbers Enrage 200% AS!)
    this.performTacticalSkillDash(caster, primaryTarget, allEnemies);
    if (caster.state.config.id === 'swain') {
      caster.demonFormTimer = 6.5;
      caster.state.manaLockTimer = Math.max(caster.state.manaLockTimer, 6.5);
      caster.view.setDemonForm?.(true);
      this.vfx.spawnCastBurst(new Vector3(caster.state.worldX, 0.5, caster.state.worldZ), 'arcane');
      this.pushLog(`🦇 鸦王·斯维开启【恶魔升华】展开赤红恶魔双翼（持续 6.5 秒）！`);
    } else if (caster.state.config.id === 'summon_tibbers' && caster.state.star >= 3) {
      caster.enragedBearTimer = 5.0;
      caster.state.manaLockTimer = Math.max(caster.state.manaLockTimer, 5.0);
      caster.view.setRagnarok(true);
      caster.view.setGrowthScale?.(1.18);
      this.vfx.spawnFireExplosion(new Vector3(caster.state.worldX, 0.7, caster.state.worldZ), true);
      this.emitFloatingPopup(caster, 100, 'shield', '三星熔岩狂暴');
      this.pushLog(`3★ 烈焰熔熊开启熔岩狂暴形态！攻速大幅提升，持续 5 秒（期间锁蓝）！`);
    }

    // Authentic 《星穹弈境》 3★ 5-Cost Legendary 1v9 Apocalyptic Ultimate (#4)!
    // Any 3-star 5-cost champion unleashes an upgraded global board-wide annihilation ultimate with
    // ultra-gorgeous orbital celestial VFX, permanent CC immunity, and rule-breaking 1v9 devastation!
    // Exclusive 3★ 5-Cost Legendary Apocalypse Ascension (1v9 spectacle):
    // Keep Veigar (99-Meteor Furyhorn Storm) & Fizz (Triple Colossal Abyssal Leviathan Shark Tsunami)
    // on their own upgraded bespoke 3★ ultimates instead of falling into the generic black-hole fallback!
    if (
      caster.state.config.cost === 5 &&
      caster.state.star === 3 &&
      caster.state.config.id !== 'fizz' &&
      caster.state.config.id !== 'veigar'
    ) {
      this.castThreeStarFiveCostApocalypse(caster, primaryTarget, allEnemies, voiceLine);
      return;
    }

    switch (skill.behavior) {
      case 'volley':
        this.sound.playFrostHit(true);
        this.castAsheVolley(caster, primaryTarget, allEnemies);
        break;
      case 'glacial_fissure':
        this.sound.playBraumGlacialFissure();
        this.castBraumGlacialFissure(caster, primaryTarget, allEnemies);
        break;
      case 'ragnarok':
        this.sound.playOlafRagnarok();
        this.castOlafRagnarok(caster);
        break;
      case 'final_spark':
        this.sound.playLuxLaserChargeAndFire();
        this.castLuxFinalSpark(caster, primaryTarget, allEnemies);
        break;
      case 'death_mark':
        this.sound.playZedDeathMark(false);
        this.castZedDeathMark(caster, primaryTarget);
        break;
      case 'unstoppable_force':
        this.sound.playMalphiteSlam();
        this.castMalphiteUnstoppableForce(caster, primaryTarget, allEnemies);
        break;
      case 'noxian_guillotine':
        this.sound.playDariusDunk();
        this.castDariusGuillotine(caster, primaryTarget);
        break;
      case 'pyroclasm':
        this.sound.playFireExplosion(true);
        this.castBrandPyroclasm(caster, primaryTarget, allEnemies);
        break;
      case 'chain_of_corruption':
        this.sound.playArrowShoot(false);
        this.castVarusChainOfCorruption(caster, primaryTarget, allEnemies);
        break;
      case 'death_lotus':
        this.sound.playKatarinaLotus();
        this.castKatarinaDeathLotus(caster);
        break;
      case 'wish_heal':
        this.sound.playFrostHit(true);
        this.castSorakaWish(caster);
        break;
      case 'wild_growth':
        this.sound.playBraumGlacialFissure();
        this.castLuluWildGrowth(caster, allEnemies);
        break;
      case 'frozen_tomb':
        this.sound.playFrostHit(true);
        this.castLissandraFrozenTomb(caster, primaryTarget, allEnemies);
        break;
      case 'mega_rocket':
        this.sound.playFireExplosion(true);
        this.castJinxMegaRocket(caster, allEnemies);
        break;
      case 'crescendo':
        this.sound.playBattleStart();
    this.sound.preloadHeroVoices(
      this.units.filter((u) => u.state.benchSlot === null).map((u) => u.state.config.modelKey),
    );
        this.castSonaCrescendo(caster, primaryTarget, allEnemies);
        break;
      case 'rocket_grab':
        this.sound.playMalphiteSlam();
        this.castBlitzcrankGrab(caster, allEnemies);
        break;
      case 'tibbers_drop':
        this.sound.playFireExplosion(true);
        this.castAnnieTibbers(caster, primaryTarget, allEnemies);
        break;
      case 'world_ender':
        this.sound.playOlafRagnarok();
        this.castAatroxWorldEnder(caster, allEnemies);
        break;
      // === 18 BESPOKE SIGNATURE CHAMPION SKILLS ===
      case 'demacian_spin':
      case 'orb_of_deception':
      case 'last_breath':
      case 'trueshot_barrage':
      case 'silver_bolts':
      case 'star_surge':
      case 'emperors_divide':
      case 'chronobreak':
      case 'keepers_verdict':
      case 'explosive_charge':
      case 'icathian_rain':
      case 'haymaker':
      case 'demonic_ascension':
      case 'inferno_trigger':
      case 'soul_shackles':
      case 'cataclysm':
      case 'perfect_execution':
      case 'tentacle_smash':
      case 'furyhorn_storm':
      case 'chum_the_waters':
        this.castSignatureChampionSkill(caster, primaryTarget, allEnemies);
        break;
    }

    // Ornn Artifact: Manazane (魔蕴) — surges +120 mana after first cast!
    if (caster.passives.has('manazane_surge') && !caster.state.manazaneTriggered && caster.state.alive) {
      caster.state.manazaneTriggered = true;
      caster.state.mana = Math.min(caster.state.maxMana, caster.state.mana + 120);
      this.vfx.spawnCastBurst(caster.view.root.position, 'frost');
      this.pushLog(`🔮 【魔蕴】触发！${caster.state.config.name} 瞬间涌入 120 点法力值！`);
    }

    if (voiceLine) {
      // Hero ultimate voice/skill cast banners disabled per clean combat HUD rule (#11)
    }

    // Authentic TFT Spell Summons:
    // - Annie (Tibbers) / Kassadin / Bel'Veth (Voidling): strictly UNIQUE per caster (old vanishes before new spawns)
    // - Azir (Sand Soldiers): ALLOWS MULTIPLE simultaneous Sand Soldiers (up to 4!) to showcase the Emperor's army!
    if (caster.state.config.id === 'kassadin') {
      this.spawnMidCombatSummon(caster.state.team, 'summon_voidling', primaryTarget.state.hex, 1, 'spell_temp', 6.5, undefined, caster.state.uid, true);
      this.pushLog(`🟣 裂隙·卡萨撕裂虚空，召唤唯一【虚空灵虫】追击敌军（持续 6.5 秒）！`);
    } else if (caster.state.config.id === 'belveth') {
      this.spawnMidCombatSummon(caster.state.team, 'summon_voidling', primaryTarget.state.hex, caster.state.star === 3 ? 2 : 1, 'spell_temp', 6.5, undefined, caster.state.uid, true);
      this.pushLog(`🟣 蚀后·维斯开启【无限盛宴】，召唤唯一【虚空灵虫】协同追击（持续 6.5 秒）！`);
    } else if (caster.state.config.id === 'azir') {
      const existingSoldiers = this.units.filter(
        (u) =>
          u.state.team === caster.state.team &&
          u.state.alive &&
          u.state.config.id === 'summon_sand_soldier' &&
          u.state.summonOwnerUid === caster.state.uid,
      );
      // Allow up to 4 simultaneous Sand Soldiers; if already at 4, replace only the oldest one
      if (existingSoldiers.length >= 4) {
        const oldest = existingSoldiers[0];
        this.vfx.spawnCastBurst(oldest.view.root.position, 'gold');
        oldest.state.alive = false;
        oldest.state.hp = 0;
        oldest.view.dispose();
        this.units = this.units.filter((u) => u !== oldest);
      }
      this.spawnMidCombatSummon(caster.state.team, 'summon_sand_soldier', primaryTarget.state.hex, caster.state.star, 'spell_temp', 12.0, undefined, caster.state.uid, false);
      // All existing Sand Soldiers stab in unison with Azir!
      for (const soldier of existingSoldiers) {
        if (!soldier.state.alive) continue;
        soldier.view.playAnim('attack', 1.35, true);
        this.vfx.spawnCastBurst(soldier.view.root.position, 'gold');
        const stabTarget = allEnemies
          .filter((e) => e.state.alive)
          .sort(
            (a, b) =>
              Math.hypot(a.state.worldX - soldier.state.worldX, a.state.worldZ - soldier.state.worldZ) -
              Math.hypot(b.state.worldX - soldier.state.worldX, b.state.worldZ - soldier.state.worldZ),
          )[0];
        if (stabTarget && Math.hypot(stabTarget.state.worldX - soldier.state.worldX, stabTarget.state.worldZ - soldier.state.worldZ) <= 4.2) {
          const stabHit = this.computeSkillHit(caster, stabTarget, 0.35, 'magic');
          this.applyDamage(caster, stabTarget, stabHit.dmg, stabHit.kind, '沙兵齐刺');
        }
      }
      this.pushLog(`☀️ 沙皇·阿泽号令【沙兵现身】，召唤【鎏金沙海黄金沙兵】并令全场沙兵同步戳刺（最多可同时存在 4 名）！`);
    }
  }

  /**
   * Authentic 《星穹弈境 / 星穹弈境》 3★ 5-Cost Legendary 1v9 Apocalyptic Ultimate (#4):
   * - Triggers ultra-gorgeous board-wide orbital celestial pillar + triple prismatic shockwaves + camera shake
   * - Strikes ALL living enemies across the ENTIRE chessboard with massive 3★ 5-cost rule-breaking devastation
  /**
   * Authentic 《星穹弈境 / 星穹弈境》 9 Unique Multi-Stage Cinematic 3★ 5-Cost Legendary Ultimates!
   * Every 5-cost champion delivers a multi-second (3.2s~5.0s) unforgettable 3D spectacle with rich gameplay mechanics:
   * - 蚀后·维斯 (Bel'Veth): 【全员时停 · 猎杀时刻】— Freezes ALL other units (enemies & allies!), enters 5.0 AS frenzy & blinks executing enemies 1-by-1!
   * - 蚀剑·阿托 (Aatrox): 【星蚀古神献祭 · 吞噬全队魔神】— Sacrifices all allies with crimson soul-tethers, absorbs 100% of their stats, grows into a 2.15× Colossal Unstoppable Titan!
   * - 锁链·塞拉 (Sylas): 【众叛亲离 · 策反全军围剿孤王】— Temporarily converts ALL enemies EXCEPT the highest-HP enemy into YOUR allies to swarm the lone boss!
   * - 星龙·奥瑞 (Aurelion Sol): 【黑洞聚拢 · 巨型星陨天降】— Gravity Black Hole sucks all enemies into center -> drops colossal 4.2m celestial meteor from y=24!
   * - 烬炎·布莱 (Brand): 【焚天陨石雨】— Drops 5 colossal flaming magma boulders sequentially from the sky with ground craters & chain explosions!
   * - 镰影·凯恩 (Kayn): 【暗影时停 · 死神连斩引爆】— Freezes enemies in shadow stasis, dashes in crimson star-pattern leaving Death Marks that detonate together!
   * - 机蝎·加特 (Urgot): 【磁暴聚拢 · 无限重炮扫射】— Pulls all enemies into kill-zone & unleashes 4 rapid waves of chemtech rockets & execution blasts!
   * - 冥铠·凯撒 (Mordekaiser): 【轮回绝境 · 巨魔三连崩山】— Grows into 1.95× Iron Colossus (+5500 shield), traps foes in Death Vortex & drops 3 sky-monoliths!
   * - 武僧·青风 (Lee Sin): 【神龙摆尾 · 聚拢连环飞踢】— Golden Dragon Cyclone pulls foes in, then dashes sequentially launching each foe sky-high out of the arena!
   */
  private castThreeStarFiveCostApocalypse(
    caster: UnitEntity,
    _primaryTarget: UnitEntity,
    allEnemies: UnitEntity[],
    _voiceLine: string | null,
  ): void {
    const cfg = caster.state.config;
    const pos = caster.view.root.position.clone();
    const livingEnemies = allEnemies.filter((e) => e.state.alive && e.state.benchSlot === null);
    if (livingEnemies.length === 0) return;

    // Permanent Unstoppable CC Immunity + Golden Ascension Aura!
    caster.state.ragnarokTimer = Math.max(caster.state.ragnarokTimer, 35);
    caster.state.qssTimer = Math.max(caster.state.qssTimer, 35);
    caster.view.setRagnarok(true);
    this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.45);
    this.sound.playMalphiteSlam();
    this.sound.playVictoryFanfare(true);

    // Helper: smoothly pull enemies toward a target hex/world center (for Vortex / Cyclone / Harpoon ults!)
    const pullEnemiesToward = (centerWorld: Vector3, pullFactor: number) => {
      for (const en of livingEnemies) {
        if (!en.state.alive || this.isUnitInvulnerableOrStasis(en)) continue;
        const isAlso3Star5 = en.state.config.cost === 5 && en.state.star === 3;
        if (isAlso3Star5) continue;
        en.state.moveStep = null;
        en.state.worldX = en.state.worldX + (centerWorld.x - en.state.worldX) * pullFactor;
        en.state.worldZ = en.state.worldZ + (centerWorld.z - en.state.worldZ) * pullFactor;
        en.view.root.position.set(en.state.worldX, 0.38, en.state.worldZ);
        en.state.stunTimer = Math.max(en.state.stunTimer, 1.4);
      }
    };

    const strikeEnemy = (en: UnitEntity, mult: number, dmgType: 'physical' | 'magic' | 'true', tag: string, executeBelowPct = 0) => {
      if (!en.state.alive || en.state.benchSlot !== null || this.isUnitInvulnerableOrStasis(en)) return;
      const isAlso3Star5 = en.state.config.cost === 5 && en.state.star === 3;
      const h = this.computeSkillHit(caster, en, mult * 0.62, dmgType);
      const dmg = isAlso3Star5 ? Math.round(h.dmg * 0.45) : h.dmg;
      this.applyDamage(caster, en, dmg, dmgType === 'true' ? 'skill' : h.kind, tag);
      const tunedExecPct = executeBelowPct * 0.65;
      if (en.state.alive && !isAlso3Star5 && tunedExecPct > 0 && en.state.hp <= en.state.maxHp * tunedExecPct) {
        this.applyDamage(caster, en, en.state.hp + 9999, 'skill', '⚡终极处决');
      }
    };

    // 1. ★★★ 蚀后·维斯 (Bel'Veth) — 【全员时停 · 猎杀时刻】: Freezes ALL other units (enemies & allies!), enters hyper-frenzy & slashes enemies 1-by-1!
    if (cfg.id === 'belveth') {
      const huntDuration = Math.min(5.6, 1.8 + livingEnemies.length * 0.56);
      this.vfx.spawnTimeStopDome(new Vector3(0, 0.1, 0), huntDuration, 'void');
      caster.state.computedAs = Math.max(caster.state.computedAs, 3.2);
      this.addTimedShield(caster, 2400, 8.0, 'ult_3star_5cost');
      // 3★ 5-cost ultimate cast banner removed (#11)
      // Freeze EVERY other unit on the board (enemies AND allies!) in chronosphere stasis!
      for (const u of this.units) {
        if (u.state.uid === caster.state.uid || !u.state.alive || u.state.benchSlot !== null) continue;
        if (u.state.config.cost === 5 && u.state.star === 3) continue;
        u.state.timeFrozenTimer = huntDuration;
        u.state.moveStep = null;
        u.view.setGoldenStasis(true);
      }
      // Blink behind each frozen enemy one-by-one every 0.56s with dazzling void cross-slashes (cinematic 10-16s fight pacing!)
      livingEnemies.forEach((target, idx) => {
        this.scheduleCombatHit(0.38 + idx * 0.56, caster.state.uid, () => {
          if (!caster.state.alive || !target.state.alive) return;
          caster.state.worldX = target.state.worldX + (idx % 2 === 0 ? -0.9 : 0.9);
          caster.state.worldZ = target.state.worldZ + 0.55;
          caster.view.root.position.set(caster.state.worldX, 0.06, caster.state.worldZ);
          caster.view.playAnim('attack', 2.2, true);
          this.vfx.spawnDeathMarkCross(target.view.root.position.add(new Vector3(0, 1.1, 0)));
          this.vfx.spawnCastBurst(target.view.root.position, 'void');
          this.sound.playZedDeathMark(true);
          this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.14);
          strikeEnemy(target, 0.62, 'physical', '⚡时停猎杀', 0.16);
          if (target.state.alive) {
            this.scheduleCombatHit(0.22, caster.state.uid, () => {
              if (!caster.state.alive || !target.state.alive) return;
              this.vfx.spawnCastBurst(target.view.root.position, 'crimson');
              strikeEnemy(target, 0.42, 'true', '👑虚空斩杀', 0.2);
            });
          }
        });
      });
      return;
    }

    // 2. ★★★ 蚀剑·阿托 (Aatrox) — 【星蚀古神献祭 · 魔神觉醒】:
    // Sacrifices all allies ONCE per combat: keeps FULL 75% HP absorption so he is a true massive-HP 1v9 Demon God,
    // while keeping Armor/MR/AD/AP & shockwave multipliers balanced (no 94% DR or 21k 1-shot, and NO re-absorption on recasts!).
    if (cfg.id === 'aatrox') {
      if (!caster.state.darkinBlessed) {
        caster.state.darkinBlessed = true;
        const livingAllies = this.units.filter(
          (u) =>
            u.state.alive &&
            u.state.benchSlot === null &&
            u.state.team === caster.state.team &&
            u.state.uid !== caster.state.uid,
        );
        let absorbedHp = 0;
        let absorbedAd = 0;
        let absorbedAp = 0;
        let absorbedArmor = 0;
        let absorbedMr = 0;
        for (const ally of livingAllies) {
          // Keep full 75% HP absorption so sacrificing the whole team yields a truly colossal 1v9 HP pool!
          absorbedHp += Math.round(ally.state.maxHp * 0.75);
          absorbedAd += Math.round(ally.state.computedAd * 0.24);
          absorbedAp += Math.round(ally.state.computedAp * 0.12);
          absorbedArmor += Math.round(ally.state.computedArmor * 0.22);
          absorbedMr += Math.round(ally.state.computedMr * 0.22);
          this.vfx.spawnSoulTetherBeam(ally.view.root.position, pos, 'crimson');
          this.vfx.spawnCastBurst(ally.view.root.position, 'crimson');
          ally.state.hp = 0;
          ally.state.alive = false;
          ally.view.setDeadVisual(true);
        }
        const bonusHp = absorbedHp + 2800;
        const bonusAd = Math.min(280, absorbedAd) + 65;
        const bonusAp = Math.min(120, absorbedAp) + 25;
        const bonusArm = Math.min(150, absorbedArmor) + 35;
        const bonusMr = Math.min(150, absorbedMr) + 35;
        caster.state.maxHp += bonusHp;
        caster.state.hp = caster.state.maxHp;
        caster.state.computedAd += bonusAd;
        caster.state.computedAp += bonusAp;
        caster.state.computedArmor += bonusArm;
        caster.state.computedMr += bonusMr;
        caster.state.computedOmnivamp = Math.max(caster.state.computedOmnivamp, 0.48);
        caster.view.setBossVisual(2.05);
        this.emitFloatingPopup(
          caster,
          bonusHp,
          'heal',
          livingAllies.length > 0 ? `👑献祭${livingAllies.length}名友军飞升!` : '👑星蚀古神魔神觉醒!',
        );
        // 3★ 5-cost ultimate cast banner removed (#11)
      }
      this.addTimedShield(caster, Math.round(caster.state.maxHp * 0.24), 6.5, 'ult_3star_5cost');
      this.vfx.spawnThreeStarFiveCostApocalypse(pos, 'crimson', livingEnemies.map((e) => e.view.root.position.clone()));
      // 3 staggering World-Ender crimson shockwave slams across the battlefield (1.1s, 2.4s, 3.7s)
      [1.1, 2.4, 3.7].forEach((delay, waveIdx) => {
        this.scheduleCombatHit(delay, caster.state.uid, () => {
          if (!caster.state.alive) return;
          caster.view.playAnim('cast', 1.35, true);
          this.vfx.spawnMalphiteSlam(caster.view.root.position);
          this.vfx.spawnCastBurst(caster.view.root.position, 'crimson');
          this.sound.playMalphiteSlam();
          this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.28);
          for (const en of allEnemies) {
            strikeEnemy(en, waveIdx === 2 ? 0.58 : 0.36, 'physical', waveIdx === 2 ? '👑星蚀古神终结' : '⚔️魔神重劈', waveIdx === 2 ? 0.14 : 0);
            if (en.state.alive && waveIdx < 2) {
              this.applyCrowdControl(en, 0, { duration: 0.48, height: 2.0, stunAfter: 0.72 });
            }
          }
        });
      });
      return;
    }

    // 3. ★★★ 锁链·塞拉 (Sylas) — 【众叛亲离 · 策反全军围剿孤王】: Converts EVERY enemy EXCEPT the highest-HP enemy into YOUR allies for this round!
    if (cfg.id === 'sylas') {
      const sortedByHp = [...livingEnemies].sort((a, b) => b.state.hp - a.state.hp);
      const loneBoss = sortedByHp[0];
      const traitors = sortedByHp.slice(1).filter((e) => !(e.state.config.cost === 5 && e.state.star === 3));
      this.addTimedShield(caster, 2600, 8.0, 'ult_3star_5cost');
      this.vfx.spawnThreeStarFiveCostApocalypse(pos, 'arcane', livingEnemies.map((e) => e.view.root.position.clone()));

      if (traitors.length > 0 && loneBoss) {
        // 3★ 5-cost ultimate cast banner removed (#11)
        // Mark lone highest-HP boss with a crimson target beam
        this.vfx.spawnGravityVortex(loneBoss.view.root.position, 5.2, 'crimson');
        this.emitFloatingPopup(loneBoss, 0, 'magic', '🎯孤王被全军围剿!');
        // Staggered dramatic conversion beams (0.25s~1.4s) so player watches enemies visibly turn traitor!
        traitors.forEach((tr, idx) => {
          this.scheduleCombatHit(0.25 + idx * 0.16, caster.state.uid, () => {
            if (!tr.state.alive || !loneBoss.state.alive) return;
            this.vfx.spawnSoulTetherBeam(pos, tr.view.root.position, 'arcane');
            this.vfx.spawnMindControlHalo(tr.view.root.position, 6.0);
            tr.state.originalTeam = tr.state.originalTeam ?? tr.state.team;
            tr.state.team = caster.state.team;
            tr.state.mindControlled = true;
            tr.state.targetUid = loneBoss.state.uid;
            tr.state.computedAs = Math.min(3.5, tr.state.computedAs * 1.25);
            tr.state.mana = Math.min(tr.state.maxMana, tr.state.mana + Math.round(tr.state.maxMana * 0.45));
            this.emitFloatingPopup(tr, 0, 'magic', '👑倒戈叛变!');
          });
        });
        // Follow-up execution blast on lone boss at 5.0s if still standing after the mutiny dogpile!
        this.scheduleCombatHit(5.0, caster.state.uid, () => {
          if (!caster.state.alive || !loneBoss.state.alive) return;
          this.vfx.spawnGiantFallingMeteor(loneBoss.view.root.position, 'arcane', 1.35, () => {
            strikeEnemy(loneBoss, 0.95, 'magic', '👑众叛亲离终结', 0.2);
          }, 3.2);
        });
      } else {
        // Only 1 enemy left on the board -> unleash giant arcane chain meteor execution!
        // 3★ 5-cost ultimate cast banner removed (#11)
        this.vfx.spawnGiantFallingMeteor(loneBoss.view.root.position, 'arcane', 1.5, () => {
          this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.5);
          strikeEnemy(loneBoss, 1.15, 'magic', '👑弑君终结', 0.22);
        }, 3.8);
      }
      return;
    }

    // 4. ★★★ 星龙·奥瑞 (Aurelion Sol) — 【星穹黑洞聚拢 · 巨型星陨灭世】: Pulls ALL enemies into center vortex -> drops 4.2m Giant Celestial Boulder from sky!
    if (cfg.id === 'aurelion_sol') {
      const center = new Vector3(0, 0.1, 0);
      this.vfx.spawnGravityVortex(center, 3.8, 'arcane');
      // 3★ 5-cost ultimate cast banner removed (#11)
      // Progressive gravity pull over 0.3s -> 0.9s -> 1.5s
      [0.3, 0.9, 1.5].forEach((t, step) => {
        this.scheduleCombatHit(t, caster.state.uid, () => {
          pullEnemiesToward(center, step === 2 ? 0.85 : 0.45);
          this.vfx.spawnCastBurst(center, 'arcane');
        });
      });
      // At 1.5s, summon colossal 4.2m meteor falling visibly from y=24 -> y=0 over 2.1s!
      this.scheduleCombatHit(1.5, caster.state.uid, () => {
        if (!caster.state.alive) return;
        this.vfx.spawnGiantFallingMeteor(
          center,
          'arcane',
          2.1,
          () => {
            this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.7);
            this.sound.playMalphiteSlam();
            this.vfx.spawnThreeStarFiveCostApocalypse(center, 'arcane', livingEnemies.map((e) => e.view.root.position.clone()));
            for (const en of allEnemies) {
              strikeEnemy(en, 1.05, 'magic', '☄️灭世星陨', 0.18);
              if (en.state.alive) {
                this.applyCrowdControl(en, 0, { duration: 0.7, height: 3.4, stunAfter: 1.8 });
              }
            }
          },
          4.2,
        );
      });
      return;
    }

    // 5. ★★★ 烬炎·布莱 (Brand) — 【天降焚天巨石雨】: Calls down 5 colossal molten boulders sequentially across the arena!
    if (cfg.id === 'brand') {
      // 3★ 5-cost ultimate cast banner removed (#11)
      const dropTargets: Vector3[] = [
        ...livingEnemies.slice(0, 4).map((e) => e.view.root.position.clone()),
        new Vector3(0, 0.1, 0),
      ];
      while (dropTargets.length < 5) {
        dropTargets.push(new Vector3((Math.random() - 0.5) * 6, 0.1, (Math.random() - 0.5) * 4));
      }
      dropTargets.forEach((dropPos, idx) => {
        this.scheduleCombatHit(idx * 0.72, caster.state.uid, () => {
          if (!caster.state.alive) return;
          const isFinal = idx === dropTargets.length - 1;
          this.vfx.spawnGiantFallingMeteor(
            dropPos,
            'crimson',
            isFinal ? 1.65 : 1.25,
            () => {
              this.cameraShakeTimer = Math.max(this.cameraShakeTimer, isFinal ? 0.6 : 0.25);
              this.sound.playMalphiteSlam();
              for (const en of allEnemies) {
                strikeEnemy(en, isFinal ? 0.62 : 0.26, 'magic', isFinal ? '☄️焚天终结' : '🔥巨石轰炸', isFinal ? 0.18 : 0);
              }
            },
            isFinal ? 4.4 : 2.8,
          );
        });
      });
      return;
    }

    // 6. ★★★ 镰影·凯恩 (Kayn) — 【暗影时停 · 死神连斩引爆】: Time-freezes enemies, blinks through each leaving crimson marks, then detonates ALL together!
    if (cfg.id === 'kayn') {
      const freezeDur = Math.min(5.2, 1.8 + livingEnemies.length * 0.48);
      this.vfx.spawnTimeStopDome(new Vector3(0, 0.1, 0), freezeDur, 'crimson');
      // 3★ 5-cost ultimate cast banner removed (#11)
      for (const en of livingEnemies) {
        if (en.state.config.cost === 5 && en.state.star === 3) continue;
        en.state.timeFrozenTimer = freezeDur;
        en.view.setGoldenStasis(true);
      }
      livingEnemies.forEach((en, idx) => {
        this.scheduleCombatHit(0.32 + idx * 0.48, caster.state.uid, () => {
          if (!caster.state.alive || !en.state.alive) return;
          caster.state.worldX = en.state.worldX;
          caster.state.worldZ = en.state.worldZ + 0.6;
          caster.view.root.position.set(caster.state.worldX, 0.06, caster.state.worldZ);
          caster.view.playAnim('spin', 2.2, true);
          this.vfx.spawnDeathMarkCross(en.view.root.position.add(new Vector3(0, 1.1, 0)));
          this.sound.playZedDeathMark(true);
          strikeEnemy(en, 0.32, 'physical', '⚔️死神刻印');
        });
      });
      // Simultaneous grand finale detonation!
      this.scheduleCombatHit(freezeDur - 0.3, caster.state.uid, () => {
        if (!caster.state.alive) return;
        this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.55);
        this.sound.playMalphiteSlam();
        for (const en of allEnemies) {
          if (!en.state.alive) continue;
          this.vfx.spawnFireExplosion(en.view.root.position, true);
          strikeEnemy(en, 0.85, 'physical', '☠️死神齐爆', 0.2);
        }
      });
      return;
    }

    // 7. ★★★ 机蝎·加特 (Urgot) — 【炼金磁暴聚拢 · 无限火力机枪扫射】: Pulls enemies together + 4 rapid chemtech rocket volleys!
    if (cfg.id === 'urgot') {
      const killZone = new Vector3(0, 0.1, 0);
      this.vfx.spawnGravityVortex(killZone, 4.2, 'emerald');
      this.addTimedShield(caster, 3000, 8.0, 'ult_3star_5cost');
      // 3★ 5-cost ultimate cast banner removed (#11)
      this.scheduleCombatHit(0.3, caster.state.uid, () => pullEnemiesToward(killZone, 0.65));
      this.scheduleCombatHit(0.75, caster.state.uid, () => pullEnemiesToward(killZone, 0.85));
      [1.1, 2.0, 2.9, 3.8].forEach((delay, wIdx) => {
        this.scheduleCombatHit(delay, caster.state.uid, () => {
          if (!caster.state.alive) return;
          this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.22);
          this.sound.playMalphiteSlam();
          for (const en of allEnemies) {
            if (!en.state.alive) continue;
            this.vfx.spawnProjectile({
              kind: 'rocket',
              startPos: caster.view.root.position.add(new Vector3(0, 1.8, 0)),
              targetPos: en.view.root.position.add(new Vector3(0, 0.9, 0)),
              speed: 26,
              arcHeight: 1.8,
              onArrive: (hp) => this.vfx.spawnFireExplosion(hp, wIdx === 3),
            });
            strikeEnemy(en, wIdx === 3 ? 0.56 : 0.28, 'physical', wIdx === 3 ? '⚡粉碎处决' : '🚀炼金弹幕', wIdx === 3 ? 0.18 : 0);
          }
        });
      });
      return;
    }

    // 8. ★★★ 冥铠·凯撒 (Mordekaiser) — 【轮回绝境 · 巨魔三连崩山】: 1.95× Colossus + +5000 Shield + 3 Giant Sky Monolith Drops!
    if (cfg.id === 'mordekaiser') {
      this.addTimedShield(caster, 5000, 8.0, 'ult_3star_5cost');
      caster.view.setBossVisual(1.95);
      const center = new Vector3(0, 0.1, 0);
      this.vfx.spawnGravityVortex(center, 4.6, 'emerald');
      // 3★ 5-cost ultimate cast banner removed (#11)
      this.scheduleCombatHit(0.3, caster.state.uid, () => pullEnemiesToward(center, 0.7));
      [0.7, 2.1, 3.5].forEach((delay, idx) => {
        this.scheduleCombatHit(delay, caster.state.uid, () => {
          if (!caster.state.alive) return;
          this.vfx.spawnGiantFallingMeteor(
            center,
            'emerald',
            1.15,
            () => {
              this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.45);
              this.sound.playMalphiteSlam();
              for (const en of allEnemies) {
                strikeEnemy(en, idx === 2 ? 0.72 : 0.35, 'magic', idx === 2 ? '👑轮回湮灭' : '🔨冥界崩山', idx === 2 ? 0.18 : 0);
              }
            },
            idx === 2 ? 4.4 : 3.1,
          );
        });
      });
      return;
    }

    // 9. ★★★ 武僧·青风 (Lee Sin) — 【神龙摆尾 · 聚拢连环飞踢出场】: Golden Dragon Cyclone Pull -> Sequential Sky-High Ring-Out Kicks!
    const center = new Vector3(0, 0.1, 0);
    this.addTimedShield(caster, 2800, 8.0, 'ult_3star_5cost');
    this.vfx.spawnGravityVortex(center, 3.2, 'gold');
    // 3★ 5-cost ultimate cast banner removed (#11)
    this.scheduleCombatHit(0.3, caster.state.uid, () => pullEnemiesToward(center, 0.65));
    livingEnemies.forEach((en, idx) => {
      this.scheduleCombatHit(0.75 + idx * 0.62, caster.state.uid, () => {
        if (!caster.state.alive || !en.state.alive) return;
        caster.state.worldX = en.state.worldX;
        caster.state.worldZ = en.state.worldZ - 0.7;
        caster.view.root.position.set(caster.state.worldX, 0.06, caster.state.worldZ);
        caster.view.playAnim('cast', 1.7, true);
        this.vfx.spawnCastBurst(en.view.root.position, 'gold');
        this.sound.playMalphiteSlam();
        this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.22);
        // Launch target spinning sky-high!
        if (!(en.state.config.cost === 5 && en.state.star === 3)) {
          en.state.knockup = { elapsed: 0, duration: 0.75, height: 5.2, stunAfter: 1.5 };
        }
        strikeEnemy(en, 0.82, 'physical', '🐉神龙踢出场外', 0.2);
      });
    });
  }

  /**
   * Unified Dynamic TFT Skill Damage Calculator:
   * Scales with AD, AP, Star Level, Damage Amp, Armor/MR (with Shred), Skill Crit (Jeweled/IE/Assassin), and True Damage!
   */
  private computeSkillHit(
    caster: UnitEntity,
    target: UnitEntity,
    portion = 1.0,
    overrideType?: 'physical' | 'magic' | 'true',
  ): { dmg: number; kind: DamageNumberEvent['kind']; isCrit: boolean } {
    const live = computeLiveSkillNumbers(
      caster.state.config,
      caster.state.star,
      caster.state.computedAd,
      caster.state.computedAp,
      caster.state.computedDamageAmp,
    );
    const dmgType = overrideType ?? (live.damageType === 'utility' ? 'magic' : live.damageType);
    let raw = Math.max(40, live.estimatedDamage) * portion;

    // Sniper's Focus distance amp (+8% per hex!)
    if (caster.passives.has('sniper_distance_amp')) {
      const dist = hexDistance(caster.state.hex, target.state.hex);
      raw *= 1 + dist * 0.08;
    }
    // Giant Slayer (+25%) / Radiant Giant Slayer (+50%) vs high HP tanks (>= 1600 HP)
    if (caster.passives.has('giant_slayer_amp') && target.state.maxHp >= 1600) {
      const isRadGs =
        caster.state.items.includes('radiant_giant_slayer') ||
        caster.state.temporaryItems.includes('radiant_giant_slayer');
      raw *= isRadGs ? 1.5 : 1.25;
    }

    // Skill Crit (璀璨魔爆手 / 极锋破刃 / 刺客 / 裁决使 / 珠光莲花)
    const isCrit = caster.state.computedSkillCanCrit && this.combatRand() < caster.state.computedCritChance;
    if (isCrit) {
      raw *= caster.state.computedCritMult;
    }

    // Resistance mitigation: Armor Sunder (-30% Armor) & MR Shred (-30% MR)!
    const armorShredFactor = target.state.shredTimer > 0 ? 0.7 : 1.0;
    const mrShredFactor = (target.state.mrShredTimer ?? 0) > 0 || target.state.shredTimer > 0 ? 0.7 : 1.0;
    let mitigated = raw;
    if (dmgType === 'physical') {
      mitigated = raw * (100 / (100 + target.state.computedArmor * armorShredFactor));
    } else if (dmgType === 'magic') {
      mitigated = raw * (100 / (100 + target.state.computedMr * mrShredFactor));
    }
    // True damage bypasses Armor & MR completely!

    const kind: DamageNumberEvent['kind'] = isCrit
      ? 'crit'
      : dmgType === 'physical'
        ? 'physical'
        : dmgType === 'magic'
          ? 'magic'
          : 'skill';
    return { dmg: Math.max(12, Math.round(mitigated)), kind, isCrit };
  }

  /**
   * Executes all 18 bespoke signature champion skills with unique trajectories, shields/heals, CC, and 3D VFX!
   */
  private castSignatureChampionSkill(
    caster: UnitEntity,
    primaryTarget: UnitEntity,
    allEnemies: UnitEntity[],
  ): void {
    const skill = caster.state.config.skill!;
    const live = computeLiveSkillNumbers(
      caster.state.config,
      caster.state.star,
      caster.state.computedAd,
      caster.state.computedAp,
      caster.state.computedDamageAmp,
    );
    const origin = caster.view.getMuzzleWorldPosition();
    const pos = caster.view.root.position.clone();
    const tPos = new Vector3(primaryTarget.state.worldX, 1.2, primaryTarget.state.worldZ);

    // Grant AP-scaled skill shield (strictly obeying Overtime -66% Shield reduction!)
    if (live.estimatedShield > 0) {
      this.applySkillShield(caster, live.estimatedShield);
    }

    // Dynamic Signature Skill VFX Layer: EVERY champion unleashes either a 3D sweeping Weapon Slash Arc (melee)
    // or a layered Elemental Impact Nova (ranged/caster) colored by their faction identity — ZERO dull skills!
    const traits = caster.state.config.traits;
    const vfxTheme: 'frost' | 'void' | 'gold' | 'crimson' | 'arcane' | 'emerald' =
      traits.includes('freljord')
        ? 'frost'
        : traits.includes('void')
          ? 'void'
          : traits.includes('noxus') || traits.includes('darkin') || caster.state.config.id === 'brand' || caster.state.config.id === 'annie'
            ? 'crimson'
            : traits.includes('shadow_isles') || traits.includes('zaun')
              ? 'emerald'
              : traits.includes('demacia') || traits.includes('shurima')
                ? 'gold'
                : 'arcane';
    const dxVfx = primaryTarget.state.worldX - caster.state.worldX;
    const dzVfx = primaryTarget.state.worldZ - caster.state.worldZ;
    const vfxScale = caster.state.star === 3 ? 1.35 : caster.state.star === 2 ? 1.12 : 0.95;
    if (caster.state.config.stats.attackRange <= 2) {
      this.vfx.spawnWeaponSlashArc(pos, dxVfx, dzVfx, vfxTheme, vfxScale);
    } else {
      this.vfx.spawnElementalImpactNova(tPos, vfxTheme, vfxScale);
    }

    switch (skill.behavior) {
      case 'demacian_spin': {
        // Authentic TFT Continuous Judgment Spin:
        // - Garen: Spins continuously for 2.4s (6 ticks every 0.4s) dealing ongoing physical AoE + 30% Armor Shred!
        // - Xin Zhao: Crescent Guard sweep + knockback!
        const isGaren = caster.state.config.id === 'garen';
        this.sound.playDariusDunk();
        this.vfx.spawnCastBurst(pos, 'gold');
        caster.view.playAnim('spin', 1.45, true);
        if (isGaren) {
          caster.state.castLockTimer = Math.max(caster.state.castLockTimer, 2.4);
          caster.state.manaLockTimer = Math.max(caster.state.manaLockTimer, 2.4);
          const ticks = 6;
          for (let t = 0; t < ticks; t++) {
            this.scheduleCombatHit(0.15 + t * 0.4, caster.state.uid, () => {
              if (!caster.state.alive) return;
              caster.view.playAnim('spin', 1.45, false);
              const curPos = new Vector3(caster.state.worldX, 0.5, caster.state.worldZ);
              this.vfx.spawnWhirlwindCleave(curPos);
              for (const en of allEnemies) {
                if (!en.state.alive) continue;
                if (Math.hypot(en.state.worldX - caster.state.worldX, en.state.worldZ - caster.state.worldZ) <= 2.35) {
                  const hit = this.computeSkillHit(caster, en, 0.24, 'physical');
                  this.applyDamage(caster, en, hit.dmg, hit.kind, t === ticks - 1 ? '审判' : undefined);
                  en.state.shredTimer = Math.max(en.state.shredTimer, 3.0);
                }
              }
            });
          }
        } else {
          this.vfx.spawnShieldSlam(pos);
          this.scheduleCombatHit(0.18, caster.state.uid, () => {
            for (const en of allEnemies) {
              if (!en.state.alive) continue;
              if (Math.hypot(en.state.worldX - caster.state.worldX, en.state.worldZ - caster.state.worldZ) <= 2.7) {
                const hit = this.computeSkillHit(caster, en, 0.95, 'physical');
                this.applyDamage(caster, en, hit.dmg, hit.kind, '新月护卫');
              }
            }
          });
        }
        break;
      }

      case 'orb_of_deception': {
        // Ahri: Outbound magic spirit orb + return true damage orb!
        this.sound.playLuxLaserChargeAndFire();
        this.vfx.spawnCastBurst(pos, 'arcane');
        const farPos = origin.add(tPos.subtract(origin).normalize().scale(9));
        this.vfx.spawnProjectile({
          kind: 'arcane',
          startPos: origin,
          targetPos: farPos,
          speed: 20,
          arcHeight: 0.1,
          onArrive: (endPos) => {
            for (const en of allEnemies) {
              if (!en.state.alive) continue;
              if (Math.hypot(en.state.worldX - primaryTarget.state.worldX, en.state.worldZ - primaryTarget.state.worldZ) <= 3.1) {
                const h1 = this.computeSkillHit(caster, en, 0.65, 'magic');
                this.applyDamage(caster, en, h1.dmg, h1.kind);
              }
            }
            // Return orb deals TRUE damage!
            this.vfx.spawnProjectile({
              kind: 'arcane',
              startPos: endPos,
              targetPos: caster.view.getMuzzleWorldPosition(),
              speed: 22,
              arcHeight: 0.1,
              onArrive: () => {
                if (primaryTarget.state.alive) {
                  const h2 = this.computeSkillHit(caster, primaryTarget, 0.58, 'true');
                  this.applyDamage(caster, primaryTarget, h2.dmg, 'skill', '真伤');
                }
              },
            });
          },
        });
        break;
      }

      case 'last_breath': {
        // Yasuo: Tornado knockup + triple wind slash!
        this.sound.playBraumGlacialFissure();
        this.vfx.spawnCastBurst(pos, 'frost');
        this.vfx.spawnProjectile({
          kind: 'volley',
          startPos: origin,
          targetPos: tPos,
          speed: 19,
          arcHeight: 0.15,
          onArrive: () => {
            if (!primaryTarget.state.alive) return;
            this.applyCrowdControl(primaryTarget, 0, { duration: 0.58, height: 2.8, stunAfter: 0.9 });
            const h = this.computeSkillHit(caster, primaryTarget, 1.12, 'physical');
            this.vfx.spawnDeathMarkCross(primaryTarget.view.root.position.add(new Vector3(0, 1.4, 0)));
            this.applyDamage(caster, primaryTarget, h.dmg, h.kind, '绝息斩');
          },
        });
        break;
      }

      case 'trueshot_barrage': {
        // Authentic TFT per-champion differentiation (ONLY 4-cost Lux has Final Spark laser!):
        const cid = caster.state.config.id;
        if (cid === 'kayle') {
          // 1-cost Kayle: 【星火符刃】— Golden flaming sword-wave splashing primaryTarget + up to 2 nearby enemies (1.5 hex) + 3s +25% AS!
          this.sound.playFireExplosion(false);
          this.vfx.spawnCastBurst(pos, 'gold');
          caster.state.nashorsTimer = Math.max(caster.state.nashorsTimer ?? 0, 3.0);
          this.vfx.spawnProjectile({
            kind: 'fireball',
            startPos: origin,
            targetPos: tPos,
            speed: 24,
            arcHeight: 0.2,
            onArrive: (hitPos) => {
              this.vfx.spawnCastBurst(hitPos, 'gold');
              const splashTargets = allEnemies
                .filter((en) => en.state.alive && Math.hypot(en.state.worldX - hitPos.x, en.state.worldZ - hitPos.z) <= 2.4)
                .slice(0, 3);
              if (splashTargets.length === 0 && primaryTarget.state.alive) splashTargets.push(primaryTarget);
              for (const en of splashTargets) {
                const mult = en.state.uid === primaryTarget.state.uid ? 1.0 : 0.6;
                const h = this.computeSkillHit(caster, en, mult, 'magic');
                this.applyDamage(caster, en, h.dmg, h.kind, '星火');
              }
            },
          });
        } else if (cid === 'jayce') {
          // 3-cost Jayce: 【电能震荡炮】— High-velocity Hextech Shock Blast orb detonating on target in a 2.6 radius electric AoE!
          this.sound.playArrowShoot(true);
          this.vfx.spawnCastBurst(pos, 'frost');
          this.vfx.spawnProjectile({
            kind: 'arcane',
            startPos: origin,
            targetPos: tPos,
            speed: 28,
            arcHeight: 0.12,
            onArrive: (hitPos) => {
              this.vfx.spawnArcaneExplosion(hitPos, true);
              for (const en of allEnemies) {
                if (!en.state.alive) continue;
                if (Math.hypot(en.state.worldX - hitPos.x, en.state.worldZ - hitPos.z) <= 2.6) {
                  const h = this.computeSkillHit(caster, en, en.state.uid === primaryTarget.state.uid ? 1.05 : 0.78, 'physical');
                  this.applyDamage(caster, en, h.dmg, h.kind, '震荡炮');
                }
              }
            },
          });
        } else {
          // 4-cost Riven: 【疾风斩】— Mid-range emerald Wind Slash cone in front of Riven (NOT a full-screen Lux laser!)
          this.sound.playDariusDunk();
          this.vfx.spawnWhirlwindCleave(pos);
          const dir = tPos.subtract(origin).normalize();
          for (const en of allEnemies) {
            if (!en.state.alive) continue;
            const toEn = new Vector3(en.state.worldX - pos.x, 0, en.state.worldZ - pos.z);
            const dist = Math.hypot(toEn.x, toEn.z);
            if (dist > 4.2) continue;
            const dot = dist > 0.01 ? (toEn.x * dir.x + toEn.z * dir.z) / dist : 1;
            if (dot >= 0.45 || en.state.uid === primaryTarget.state.uid) {
              const h = this.computeSkillHit(caster, en, 1.0, 'physical');
              this.applyDamage(caster, en, h.dmg, h.kind, '疾风斩');
            }
          }
        }
        break;
      }

      case 'silver_bolts': {
        // Vayne / Jhin: High-velocity lethal true/crit sniper shot!
        this.sound.playArrowShoot(true);
        this.vfx.spawnCastBurst(pos, 'gold');
        this.vfx.spawnProjectile({
          kind: 'volley',
          startPos: origin,
          targetPos: tPos,
          speed: 30,
          arcHeight: 0.05,
          onArrive: (hitPos) => {
            this.vfx.spawnArcaneExplosion(hitPos, true);
            if (primaryTarget.state.alive) {
              const isJhin = caster.state.config.id === 'jhin';
              const h = this.computeSkillHit(caster, primaryTarget, isJhin ? 1.35 : 1.15, isJhin ? 'physical' : 'true');
              this.applyDamage(caster, primaryTarget, h.dmg, isJhin ? 'crit' : 'skill', isJhin ? '谢幕' : '圣银');
            }
          },
        });
        break;
      }

      case 'star_surge': {
        // Authentic TFT Dual-Skill Baron Nashor (`summon_void_baron`) vs Aurelion Sol (`aurelion_sol`):
        if (caster.state.config.id === 'summon_void_baron') {
          const castIdx = (caster.state.statikkAttackCount ?? 0);
          caster.state.statikkAttackCount = castIdx + 1;
          if (castIdx % 2 === 0) {
            // Skill 1: 【虚空酸液喷吐】— Corrosive acid volley on up to 4 enemies + 30% Shred (5s) + Burn (5s)!
            this.sound.playFireExplosion(true);
            this.vfx.spawnCastBurst(pos, 'arcane');
            const acidTargets = allEnemies.filter((e) => e.state.alive).slice(0, 4);
            for (let i = 0; i < acidTargets.length; i++) {
              const tgt = acidTargets[i];
              this.vfx.spawnProjectile({
                kind: 'arcane',
                startPos: origin,
                targetPos: new Vector3(tgt.state.worldX, 1.1, tgt.state.worldZ),
                speed: 22,
                arcHeight: 1.0,
                onArrive: (hitPos) => {
                  this.vfx.spawnArcaneExplosion(hitPos, true);
                  for (const en of allEnemies) {
                    if (!en.state.alive) continue;
                    if (Math.hypot(en.state.worldX - hitPos.x, en.state.worldZ - hitPos.z) <= 2.3) {
                      const h = this.computeSkillHit(caster, en, 0.72, 'magic');
                      this.applyDamage(caster, en, h.dmg, h.kind, '虚空酸液');
                      en.state.shredTimer = Math.max(en.state.shredTimer, 5.0);
                      en.state.mrShredTimer = Math.max(en.state.mrShredTimer ?? 0, 5.0);
                      en.state.burnTimer = Math.max(en.state.burnTimer, 5.0);
                      en.state.poisonTimer = Math.max(en.state.poisonTimer ?? 0, 5.0);
                      en.state.poisonDps = Math.max(en.state.poisonDps ?? 0, 75);
                    }
                  }
                },
              });
            }
            this.pushLog(`👑 星蚀巨兽释放技能一【虚空酸液喷吐】，腐蚀敌阵并施加破甲与重伤灼烧！`);
          } else {
            // Skill 2: 【纳什触手震天】— Colossal 3.8-radius Void Shockwave knockup + 1.5s stun + 22% MaxHP Void Shield!
            this.sound.playMalphiteSlam();
            this.vfx.spawnMalphiteSlam(tPos);
            this.vfx.spawnFireExplosion(tPos, true);
            this.addTimedShield(caster, Math.round(caster.state.maxHp * 0.22), 6.5, 'baron_void_carapace');
            for (const en of allEnemies) {
              if (!en.state.alive) continue;
              if (Math.hypot(en.state.worldX - primaryTarget.state.worldX, en.state.worldZ - primaryTarget.state.worldZ) <= 3.8) {
                const h = this.computeSkillHit(caster, en, 1.25, 'magic');
                this.applyDamage(caster, en, h.dmg, h.kind, '触手震天');
                this.applyCrowdControl(en, 0, { duration: 0.65, height: 2.6, stunAfter: 1.5 });
              }
            }
            this.pushLog(`👑 星蚀巨兽释放技能二【纳什触手震天】，大范围击飞眩晕敌军并获得虚空护盾！`);
          }
          break;
        }
        // Aurelion Sol: 5 cosmic meteors raining across the enemy board!
        this.sound.playFireExplosion(true);
        this.vfx.spawnCastBurst(pos, 'arcane');
        const count = Math.min(5, Math.max(3, allEnemies.length));
        for (let i = 0; i < count; i++) {
          const tgt = allEnemies[i % allEnemies.length];
          if (!tgt.state.alive) continue;
          const dropPos = new Vector3(tgt.state.worldX, 0.3, tgt.state.worldZ);
          this.scheduleCombatHit(0.12 + i * 0.14, caster.state.uid, () => {
            this.vfx.spawnFireExplosion(dropPos, true);
            for (const en of allEnemies) {
              if (!en.state.alive) continue;
              if (Math.hypot(en.state.worldX - dropPos.x, en.state.worldZ - dropPos.z) <= 2.3) {
                const h = this.computeSkillHit(caster, en, 0.48, 'magic');
                this.applyDamage(caster, en, h.dmg, h.kind);
              }
            }
          });
        }
        break;
      }

      case 'emperors_divide': {
        // Azir: Shurima Sand Soldiers sweep forward knocking up & dealing massive magic damage!
        this.sound.playBraumGlacialFissure();
        this.vfx.spawnCastBurst(pos, 'gold');
        const dx = primaryTarget.state.worldX - caster.state.worldX;
        const dz = primaryTarget.state.worldZ - caster.state.worldZ;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        const hitSet = new Set<string>();
        this.vfx.spawnGlacialFissure(pos, dx / len, dz / len, (sp) => {
          for (const en of allEnemies) {
            if (!en.state.alive || hitSet.has(en.state.uid)) continue;
            if (Math.hypot(en.state.worldX - sp.x, en.state.worldZ - sp.z) <= 2.3) {
              hitSet.add(en.state.uid);
              const h = this.computeSkillHit(caster, en, 1.05, 'magic');
              this.applyDamage(caster, en, h.dmg, h.kind);
              this.applyCrowdControl(en, 0, { duration: 0.5, height: 2.3, stunAfter: 0.8 });
            }
          }
        });
        break;
      }

      case 'chronobreak': {
        // Ekko: Time-rewind heal + cyan AoE explosion!
        this.sound.playFrostHit(true);
        if (live.estimatedHeal > 0) {
          this.applySkillHeal(caster, caster, live.estimatedHeal);
        }
        this.vfx.spawnArcaneExplosion(pos.add(new Vector3(0, 0.6, 0)), true);
        for (const en of allEnemies) {
          if (!en.state.alive) continue;
          if (Math.hypot(en.state.worldX - caster.state.worldX, en.state.worldZ - caster.state.worldZ) <= 3.0) {
            const h = this.computeSkillHit(caster, en, 1.0, 'magic');
            this.applyDamage(caster, en, h.dmg, h.kind);
            this.applyChill(en, 0.35, 2.5);
          }
        }
        break;
      }

      case 'keepers_verdict': {
        // Authentic TFT per-cost differentiation:
        // - 1-cost Poppy: Shield + single-target buckler slam (0.8s stun on primary target only!)
        // - 2-cost Shen: Spirit shield + compact adjacent taunt damage (no AoE stun!)
        // - 5-cost Mordekaiser: Full 5-cost Nightfall AoE mace slam + 1.4s stun!
        const cid = caster.state.config.id;
        this.sound.playMalphiteSlam();
        this.vfx.spawnShieldSlam(pos);
        this.scheduleCombatHit(0.16, caster.state.uid, () => {
          if (cid === 'poppy') {
            if (primaryTarget.state.alive) {
              const h = this.computeSkillHit(caster, primaryTarget, 1.0, 'magic');
              this.applyDamage(caster, primaryTarget, h.dmg, h.kind);
              this.applyCrowdControl(primaryTarget, 0.8);
            }
            return;
          }
          const rad = cid === 'shen' ? 2.0 : 2.6;
          for (const en of allEnemies) {
            if (!en.state.alive) continue;
            if (Math.hypot(en.state.worldX - primaryTarget.state.worldX, en.state.worldZ - primaryTarget.state.worldZ) <= rad) {
              const h = this.computeSkillHit(caster, en, en.state.uid === primaryTarget.state.uid ? 1.0 : 0.65, 'magic');
              this.applyDamage(caster, en, h.dmg, h.kind);
              if (cid === 'mordekaiser' && en.state.uid === primaryTarget.state.uid) {
                this.applyCrowdControl(en, 1.4);
              }
            }
          }
        });
        break;
      }

      case 'explosive_charge': {
        // Authentic TFT differentiation:
        // - Teemo: Toxic Mushroom detonates & leaves a 3.0s poison cloud ticking DoT + Chill every 0.75s (4 ticks)!
        // - Tristana: Compact explosive charge blast on target + immediate neighbors!
        const isTeemo = caster.state.config.id === 'teemo';
        this.sound.playFireExplosion(true);
        this.vfx.spawnProjectile({
          kind: 'fireball',
          startPos: origin,
          targetPos: tPos,
          speed: 17,
          arcHeight: 1.6,
          onArrive: (hitPos) => {
            this.vfx.spawnFireExplosion(hitPos, true);
            const blastRad = isTeemo ? 2.5 : 2.1;
            if (isTeemo) {
              for (let tick = 0; tick < 4; tick++) {
                this.scheduleCombatHit(tick * 0.75, caster.state.uid, () => {
                  if (tick > 0) this.vfx.spawnCastBurst(hitPos, 'frost');
                  for (const en of allEnemies) {
                    if (!en.state.alive) continue;
                    if (Math.hypot(en.state.worldX - hitPos.x, en.state.worldZ - hitPos.z) <= blastRad) {
                      const h = this.computeSkillHit(caster, en, 0.28, 'magic');
                      this.applyDamage(caster, en, h.dmg, h.kind, tick === 0 ? '剧毒蘑菇' : '毒雾');
                      this.applyChill(en, 0.3, 1.5);
                      en.state.poisonTimer = Math.max(en.state.poisonTimer ?? 0, 3.5);
                      en.state.poisonDps = Math.max(en.state.poisonDps ?? 0, 42 + caster.state.star * 18);
                    }
                  }
                });
              }
            } else {
              for (const en of allEnemies) {
                if (!en.state.alive) continue;
                if (Math.hypot(en.state.worldX - hitPos.x, en.state.worldZ - hitPos.z) <= blastRad) {
                  const h = this.computeSkillHit(caster, en, en.state.uid === primaryTarget.state.uid ? 1.0 : 0.72);
                  this.applyDamage(caster, en, h.dmg, h.kind);
                }
              }
            }
          },
        });
        break;
      }

      case 'icathian_rain': {
        // Kaisa / Syndra / Aphelios: 6 homing void missiles / dark spheres!
        this.sound.playArrowShoot(true);
        this.vfx.spawnCastBurst(pos, 'arcane');
        const missiles = skill.arrowCount ?? 6;
        for (let i = 0; i < missiles; i++) {
          const tgt = allEnemies[i % allEnemies.length];
          if (!tgt.state.alive) continue;
          this.vfx.spawnProjectile({
            kind: 'arcane',
            startPos: origin.add(new Vector3((i - 2.5) * 0.22, 0.4, 0)),
            targetPos: new Vector3(tgt.state.worldX, 1.2, tgt.state.worldZ),
            getDynamicTargetPos: () =>
              tgt.state.alive ? new Vector3(tgt.state.worldX, 1.2, tgt.state.worldZ) : null,
            speed: 21 + (i % 3) * 2,
            arcHeight: 1.1 + (i % 2) * 0.4,
            onArrive: (hp) => {
              this.vfx.spawnArcaneExplosion(hp, false);
              if (tgt.state.alive) {
                const h = this.computeSkillHit(caster, tgt, 0.34);
                this.applyDamage(caster, tgt, h.dmg, h.kind);
              }
            },
          });
        }
        break;
      }

      case 'haymaker': {
        // Sett / Vi / Kled: Shield + massive cone punch (True damage for Sett, Armor Shred for Vi!)
        this.sound.playMalphiteSlam();
        this.vfx.spawnFireExplosion(tPos, true);
        this.scheduleCombatHit(0.18, caster.state.uid, () => {
          for (const en of allEnemies) {
            if (!en.state.alive) continue;
            if (Math.hypot(en.state.worldX - primaryTarget.state.worldX, en.state.worldZ - primaryTarget.state.worldZ) <= 2.6) {
              const h = this.computeSkillHit(caster, en, 1.05);
              en.state.shredTimer = Math.max(en.state.shredTimer, 5);
              this.applyDamage(caster, en, h.dmg, h.kind);
            }
          }
        });
        break;
      }

      case 'demonic_ascension': {
        // Authentic TFT Continuous Drain Aura (Swain / Nasus / Sylas):
        // Transforms & pulses continuous drain damage + self-heal every 0.8s over 4.0s (5 ticks)!
        this.sound.playOlafRagnarok();
        const isRangedDrain = caster.state.computedRange >= 2;
        const healPerTick = Math.max(45, Math.round((live.estimatedHeal || 260) / 5));
        caster.state.ragnarokTimer = Math.max(caster.state.ragnarokTimer, 4.0);
        for (let tick = 0; tick < 5; tick++) {
          this.scheduleCombatHit(0.1 + tick * 0.8, caster.state.uid, () => {
            if (!caster.state.alive) return;
            const anchorPos =
              isRangedDrain && primaryTarget.state.alive
                ? new Vector3(primaryTarget.state.worldX, 0.6, primaryTarget.state.worldZ)
                : new Vector3(caster.state.worldX, 0.6, caster.state.worldZ);
            this.vfx.spawnCastBurst(anchorPos, caster.state.config.id === 'nasus' ? 'gold' : 'crimson');
            let hitCount = 0;
            for (const en of allEnemies) {
              if (!en.state.alive) continue;
              if (Math.hypot(en.state.worldX - anchorPos.x, en.state.worldZ - anchorPos.z) <= 2.9) {
                hitCount++;
                const h = this.computeSkillHit(caster, en, 0.24, 'magic');
                this.applyDamage(caster, en, h.dmg, h.kind, tick === 0 ? '升华汲取' : undefined);
              }
            }
            this.applySkillHeal(caster, caster, healPerTick + hitCount * 22);
          });
        }
        break;
      }

      case 'inferno_trigger': {
        // 1-cost Samira: Authentic TFT 【狂野之枪 (Flair)】— single-target piercing shot + 30% Armor Shred (4s)!
        if (caster.state.config.id === 'samira') {
          this.sound.playArrowShoot(true);
          caster.view.playAnim('cast', 1.25, true);
          this.vfx.spawnCastBurst(caster.view.root.position, 'gold');
          this.vfx.spawnProjectile({
            kind: 'volley',
            startPos: origin,
            targetPos: tPos,
            speed: 28,
            arcHeight: 0.08,
            onArrive: () => {
              if (!primaryTarget.state.alive) return;
              const h = this.computeSkillHit(caster, primaryTarget, 1.08, 'physical');
              this.applyDamage(caster, primaryTarget, h.dmg, h.kind, '狂野之枪');
              primaryTarget.state.shredTimer = Math.max(primaryTarget.state.shredTimer, 4.0);
            },
          });
          break;
        }
        // Urgot (5c range 3) / Bel'Veth (5c range 1):
        // Ranged casters fire 3 rapid cannon/gunfire waves centered on primaryTarget!
        const isUrgot = caster.state.config.id === 'urgot';
        const isBelveth = caster.state.config.id === 'belveth';
        const isRangedTrigger = caster.state.computedRange >= 2;
        this.sound.playKatarinaLotus();
        caster.view.playAnim(isRangedTrigger ? 'cast' : 'spin', 1.35, true);
        const waveMult = isBelveth ? 0.26 : 0.42;
        for (let wave = 0; wave < 3; wave++) {
          this.scheduleCombatHit(0.1 + wave * 0.2, caster.state.uid, () => {
            if (!caster.state.alive) return;
            const liveEnemies = allEnemies.filter((e) => e.state.alive);
            if (liveEnemies.length === 0) return;
            const anchor = primaryTarget.state.alive
              ? primaryTarget
              : liveEnemies.sort(
                  (a, b) =>
                    Math.hypot(a.state.worldX - caster.state.worldX, a.state.worldZ - caster.state.worldZ) -
                    Math.hypot(b.state.worldX - caster.state.worldX, b.state.worldZ - caster.state.worldZ),
                )[0];
            if (!anchor) return;
            this.vfx.spawnCastBurst(caster.view.root.position, isUrgot ? 'frost' : 'gold');
            if (isRangedTrigger) {
              // Ranged Urgot / Samira: pick primaryTarget + up to 2 nearby enemies around anchor and fire visible shots!
              const waveTargets = liveEnemies
                .filter((en) => Math.hypot(en.state.worldX - anchor.state.worldX, en.state.worldZ - anchor.state.worldZ) <= 4.0)
                .slice(0, 3);
              if (waveTargets.length === 0) waveTargets.push(anchor);
              const muzzle = caster.view.getMuzzleWorldPosition();
              for (const tgt of waveTargets) {
                const hitPos = new Vector3(tgt.state.worldX, 1.15, tgt.state.worldZ);
                this.vfx.spawnProjectile({
                  kind: isUrgot ? 'fireball' : 'volley',
                  startPos: muzzle,
                  targetPos: hitPos,
                  speed: 26,
                  arcHeight: 0.12,
                  onArrive: (impactPos) => {
                    if (!tgt.state.alive) return;
                    const h = this.computeSkillHit(caster, tgt, waveMult);
                    this.applyDamage(caster, tgt, h.dmg, h.kind);
                    // Urgot signature chem-drill execute below 22% HP (never pierces Edge of Night / Zhonya's invuln!)
                    if (
                      isUrgot &&
                      tgt.state.alive &&
                      !this.isUnitInvulnerableOrStasis(tgt) &&
                      tgt.state.hp <= tgt.state.maxHp * 0.22
                    ) {
                      this.vfx.spawnShadowEffect(impactPos, true);
                      this.applyDamage(caster, tgt, tgt.state.hp + tgt.state.shield + 999, 'skill', '⛓️处决');
                    }
                  },
                });
              }
            } else {
              // Melee Bel'Veth: rapid void slashes around caster (with guaranteed fallback to anchor)
              let hitAny = false;
              for (const en of liveEnemies) {
                if (Math.hypot(en.state.worldX - caster.state.worldX, en.state.worldZ - caster.state.worldZ) <= 3.8) {
                  hitAny = true;
                  const h = this.computeSkillHit(caster, en, waveMult);
                  this.applyDamage(caster, en, h.dmg, h.kind);
                }
              }
              if (!hitAny && anchor.state.alive) {
                const h = this.computeSkillHit(caster, anchor, waveMult);
                this.applyDamage(caster, anchor, h.dmg, h.kind);
              }
            }
          });
        }
        break;
      }

      case 'soul_shackles': {
        // Authentic TFT per-champion differentiation:
        // - 1-cost Kassadin: Compact short-range void pulse + 30% slow (no AoE stun!)
        // - 3-cost Morgana: Continuous Soul Shackles tether ticking 4 times over 2.4s + stun on snap!
        // - 3-cost Ryze: Arcane Flux chain hitting up to 3 enemies!
        const cid = caster.state.config.id;
        this.sound.playFrostHit(true);
        if (cid === 'kassadin') {
          this.vfx.spawnCastBurst(pos, 'arcane');
          // Kassadin 1-cost: Void Pulse + 30% Chill + 4s Mana Reave (破法)!
          for (const en of allEnemies) {
            if (!en.state.alive) continue;
            if (Math.hypot(en.state.worldX - caster.state.worldX, en.state.worldZ - caster.state.worldZ) <= 2.4) {
              const h = this.computeSkillHit(caster, en, 0.9, 'magic');
              this.applyDamage(caster, en, h.dmg, h.kind, '破法脉冲');
              this.applyChill(en, 0.3, 2.5);
              en.state.manaReaveTimer = Math.max(en.state.manaReaveTimer ?? 0, 4.0);
            }
          }
          break;
        }
        const targets = allEnemies
          .filter((e) => e.state.alive)
          .sort(
            (a, b) =>
              Math.hypot(a.state.worldX - caster.state.worldX, a.state.worldZ - caster.state.worldZ) -
              Math.hypot(b.state.worldX - caster.state.worldX, b.state.worldZ - caster.state.worldZ),
          )
          .slice(0, 3);
        if (cid === 'morgana') {
          for (let tick = 0; tick < 4; tick++) {
            this.scheduleCombatHit(0.15 + tick * 0.6, caster.state.uid, () => {
              if (!caster.state.alive) return;
              for (const tgt of targets) {
                if (!tgt.state.alive) continue;
                this.vfx.spawnCastBurst(tgt.view.root.position, 'arcane');
                const h = this.computeSkillHit(caster, tgt, 0.25, 'magic');
                this.applyDamage(caster, tgt, h.dmg, h.kind, tick === 3 ? '镣铐眩晕' : undefined);
                tgt.state.mrShredTimer = Math.max(tgt.state.mrShredTimer ?? 0, 4.0);
                if (tick === 3) this.applyCrowdControl(tgt, 1.3);
              }
            });
          }
        } else {
          for (const tgt of targets) {
            this.vfx.spawnProjectile({
              kind: 'arcane',
              startPos: origin,
              targetPos: new Vector3(tgt.state.worldX, 1.2, tgt.state.worldZ),
              speed: 22,
              arcHeight: 0.25,
              onArrive: (hp) => {
                this.vfx.spawnArcaneExplosion(hp, true);
                if (tgt.state.alive) {
                  const h = this.computeSkillHit(caster, tgt, 0.85, 'magic');
                  this.applyDamage(caster, tgt, h.dmg, h.kind);
                }
              },
            });
          }
        }
        break;
      }

      case 'cataclysm': {
        // Jarvan / Sejuani / Lee Sin: Huge AoE shockwave knockup + 1.6s stun!
        this.sound.playMalphiteSlam();
        this.vfx.spawnShieldSlam(tPos);
        this.vfx.spawnFireExplosion(tPos, true);
        for (const en of allEnemies) {
          if (!en.state.alive) continue;
          if (Math.hypot(en.state.worldX - primaryTarget.state.worldX, en.state.worldZ - primaryTarget.state.worldZ) <= 3.0) {
            const h = this.computeSkillHit(caster, en, 0.95);
            this.applyDamage(caster, en, h.dmg, h.kind);
            this.applyCrowdControl(en, 0, { duration: 0.56, height: 2.6, stunAfter: 1.5 });
          }
        }
        break;
      }

      case 'perfect_execution': {
        // Akali / Irelia / Pyke / Kayn: Multi-dash assassin execution strike!
        this.sound.playZedDeathMark(true);
        const lowTargets = allEnemies
          .filter((e) => e.state.alive)
          .sort((a, b) => a.state.hp / a.state.maxHp - b.state.hp / b.state.maxHp)
          .slice(0, 2);
        for (let i = 0; i < lowTargets.length; i++) {
          const tgt = lowTargets[i];
          this.scheduleCombatHit(0.1 + i * 0.16, caster.state.uid, () => {
            if (!tgt.state.alive) return;
            this.vfx.spawnDeathMarkCross(tgt.view.root.position.add(new Vector3(0, 1.2, 0)));
            const missingBonus = 1 + (1 - tgt.state.hp / tgt.state.maxHp) * 0.45;
            const h = this.computeSkillHit(caster, tgt, 0.78 * missingBonus, 'physical');
            this.applyDamage(caster, tgt, h.dmg, h.kind, '斩杀');
            if (tgt.state.alive && (caster.state.config.id === 'pyke' || caster.state.config.id === 'kayn')) {
              tgt.state.bleedTimer = Math.max(tgt.state.bleedTimer ?? 0, 4.0);
              tgt.state.bleedDps = Math.max(tgt.state.bleedDps ?? 0, 46 + caster.state.star * 22);
            }
            if (!tgt.state.alive && caster.state.alive) {
              caster.state.mana = Math.min(caster.state.maxMana, caster.state.mana + 25);
            }
          });
        }
        if (live.estimatedHeal > 0) {
          this.applySkillHeal(caster, caster, live.estimatedHeal);
        }
        break;
      }

      case 'tentacle_smash': {
        // Authentic TFT per-champion behavior:
        // - 1-cost Warwick: Single-target bite + 0.8s suppress + self-heal
        // - 1-cost Illaoi: Compact 2.1 radius tentacle slam + self-heal (no stun!)
        // - 3-cost Nunu: Heavy single-target Consume bite (bonus true dmg if higher HP!) + big self-heal
        const cid = caster.state.config.id;
        this.sound.playMalphiteSlam();
        this.vfx.spawnShieldSlam(tPos);
        if (cid === 'illaoi') {
          for (const en of allEnemies) {
            if (!en.state.alive) continue;
            if (Math.hypot(en.state.worldX - primaryTarget.state.worldX, en.state.worldZ - primaryTarget.state.worldZ) <= 2.1) {
              const h = this.computeSkillHit(caster, en, en.state.uid === primaryTarget.state.uid ? 1.0 : 0.7, 'magic');
              this.applyDamage(caster, en, h.dmg, h.kind);
            }
          }
        } else if (cid === 'nunu') {
          const isTrue = caster.state.hp > primaryTarget.state.hp;
          const h = this.computeSkillHit(caster, primaryTarget, isTrue ? 1.18 : 1.05, isTrue ? 'true' : 'magic');
          this.applyDamage(caster, primaryTarget, h.dmg, h.kind, isTrue ? '吞噬真伤' : '吞噬');
        } else {
          // Warwick 1-cost: single-target lunge bite + 0.8s suppress + 4s Bleed (流血)
          const h = this.computeSkillHit(caster, primaryTarget, 1.0, 'magic');
          this.applyDamage(caster, primaryTarget, h.dmg, h.kind);
          this.applyCrowdControl(primaryTarget, 0.8);
          primaryTarget.state.bleedTimer = Math.max(primaryTarget.state.bleedTimer ?? 0, 4.0);
          primaryTarget.state.bleedDps = Math.max(primaryTarget.state.bleedDps ?? 0, 38 + caster.state.star * 16);
        }
        if (live.estimatedHeal > 0 && caster.state.alive) {
          this.applySkillHeal(caster, caster, live.estimatedHeal);
        }
        break;
      }
      case 'furyhorn_storm': {
        // Veigar (星灵大王·星魔·维格): 【怒火风暴】 — 10-second full-screen meteor shower!
        // Official TFT Set 6 meteor counts: 1★ = 20 meteors, 2★ = 30 meteors, 3★ = 99 meteors over 10.0 seconds!
        const star = caster.state.star;
        const totalMeteors = star === 3 ? 99 : star === 2 ? 30 : 20;
        const perMeteorBase = star === 3 ? 420 : star === 2 ? 300 : 220;
        const apScale = Math.max(0.5, caster.state.computedAp / 100);
        const perMeteorDmg = Math.round(perMeteorBase * apScale);
        const durationSec = 10.0;
        const intervalSec = durationSec / totalMeteors;
        const visualStride = star === 3 ? 2 : 1; // Rich jagged meteorite rain while staying silky 60 FPS!
        const rockDiam = star === 3 ? 2.45 : star === 2 ? 1.95 : 1.65;

        if (star === 3) {
          caster.state.ragnarokTimer = Math.max(caster.state.ragnarokTimer, 35);
          caster.state.qssTimer = Math.max(caster.state.qssTimer, 35);
          caster.view.setRagnarok(true);
          this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.55);
          this.sound.playVictoryFanfare(true);
        }
        this.sound.playFireExplosion();
        this.vfx.spawnCastBurst(caster.view.root.position, 'arcane');
        // Hero ultimate cast banner removed (#11)
        this.pushLog(
          `☄️ ${star}★ 星魔·维格开启【怒火风暴】：10 秒内全屏降下 ${totalMeteors} 颗暗物质陨石，每颗 ${perMeteorDmg} 魔法伤害！`,
        );

        for (let m = 0; m < totalMeteors; m++) {
          const delay = m * intervalSec;
          const showBoulder = m % visualStride === 0;
          this.pendingHits.push({
            casterUid: caster.state.uid,
            timer: delay,
            execute: () => {
              const enemiesNow = this.units.filter(
                (u) => u.state.team !== caster.state.team && u.state.benchSlot === null && u.state.alive,
              );
              if (enemiesNow.length === 0) return;
              const focus = enemiesNow[Math.floor(this.combatRand() * enemiesNow.length)] ?? enemiesNow[0];
              const scatterX = (this.combatRand() - 0.5) * 2.0;
              const scatterZ = (this.combatRand() - 0.5) * 2.0;
              const dropPos = new Vector3(
                Math.max(-6.8, Math.min(6.8, focus.state.worldX + scatterX)),
                0.08,
                Math.max(-5.8, Math.min(5.8, focus.state.worldZ + scatterZ)),
              );
              const doImpact = () => {
                if (this.phase !== 'combat') return;
                this.vfx.spawnArcaneExplosion(dropPos, false);
                const liveEnemies = this.units.filter(
                  (u) => u.state.team !== caster.state.team && u.state.benchSlot === null && u.state.alive,
                );
                for (const e of liveEnemies) {
                  if (Math.hypot(e.state.worldX - dropPos.x, e.state.worldZ - dropPos.z) <= 2.35) {
                    this.applyDamage(caster, e, perMeteorDmg, 'magic');
                  }
                }
              };
              if (showBoulder) {
                this.vfx.spawnGiantFallingMeteor(dropPos, 'arcane', 0.42, doImpact, rockDiam);
              } else {
                doImpact();
              }
            },
          });
        }
        break;
      }
      case 'chum_the_waters': {
        // Fizz (潮灵·菲泽 — 星灵隐藏 4 费刺客): 【巨鲨强袭】
        // Authentic 4-cost localized shark eruption (1★ 2格 / 2★ 2.5格 / 3★ 3.2格双鲨伏击 — NOT 5-cost full-screen apocalypse!)
        const star = caster.state.star;
        const baseDmg = star === 3 ? 1150 : star === 2 ? 490 : 320;
        const apScale = Math.max(0.5, caster.state.computedAp / 100);
        const chompDmg = Math.round(baseDmg * apScale);
        const stunDur = star === 3 ? 2.0 : star === 2 ? 1.5 : 1.25;
        const isFullArena = false;
        const aoeRadius = star === 3 ? 5.2 : star === 2 ? 4.0 : 3.2;
        const sharkScale = star === 3 ? 0.82 : star === 2 ? 0.62 : 0.48;
        const castCenter = new Vector3(primaryTarget.state.worldX, 0.08, primaryTarget.state.worldZ);

        if (star === 3) {
          this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.35);
        }
        this.sound.playSharkEruption();
        this.vfx.spawnCastBurst(caster.view.root.position, 'frost');
        this.pushLog(
          `【巨鲨强袭】${star}★ 潮灵·菲泽向目标区域抛下诱饵，2 秒后巨鲨破土造成 ${chompDmg} 魔法伤害并击飞 ${stunDur}s！`,
        );

        // 2.0-second visual telegraph (vortex + circling shark fins) -> 3D Shark erupts at t = 2.0s!
        this.vfx.spawnColossalSharkEruption(castCenter, 2.0, undefined, sharkScale);
        if (star === 3) {
          this.vfx.spawnColossalSharkEruption(
            new Vector3(castCenter.x + (castCenter.x >= 0 ? -2.2 : 2.2), 0.08, castCenter.z),
            2.0,
            undefined,
            0.68,
          );
        }
        this.pendingHits.push({
          casterUid: caster.state.uid,
          timer: 2.0,
          execute: () => {
            if (this.phase !== 'combat') return;
            this.sound.playMalphiteSlam();
            if (star === 3) {
              this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.65);
            }
            const liveEnemies = this.units.filter(
              (u) => u.state.team !== caster.state.team && u.state.benchSlot === null && u.state.alive,
            );
            for (const e of liveEnemies) {
              if (
                !isFullArena &&
                Math.hypot(e.state.worldX - castCenter.x, e.state.worldZ - castCenter.z) > aoeRadius
              ) {
                continue;
              }
              this.applyDamage(caster, e, chompDmg, 'magic');
              this.applyCrowdControl(e, stunDur, {
                duration: star === 3 ? 0.95 : 0.65,
                height: star === 3 ? 3.4 : 1.8,
                stunAfter: stunDur,
              });
            }
          },
        });
        break;
      }
    }
  }

  private castAsheVolley(ashe: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = ashe.state.config.skill!;
    this.vfx.spawnCastBurst(ashe.view.root.position, 'frost');
    // Hero ultimate cast banner removed (#11)
    this.pushLog(`❄️ 凛弓·雪薇释放【${skill.name}】！5支臻冰箭扇形齐射`);

    const origin = ashe.view.getMuzzleWorldPosition();
    const baseAngle = Math.atan2(
      primaryTarget.state.worldX - ashe.state.worldX,
      primaryTarget.state.worldZ - ashe.state.worldZ,
    );

    const count = skill.arrowCount ?? 5;
    const spreadRad = 0.56;

    for (let i = 0; i < count; i++) {
      const ratio = count === 1 ? 0 : i / (count - 1) - 0.5;
      const angle = baseAngle + ratio * spreadRad;
      const assignedTarget = allEnemies.length > 1 ? allEnemies[i % allEnemies.length] : primaryTarget;
      const shouldHome = allEnemies.length === 1 ? Math.abs(i - Math.floor(count / 2)) <= 1 : true;
      const dist = Math.hypot(
        assignedTarget.state.worldX - ashe.state.worldX,
        assignedTarget.state.worldZ - ashe.state.worldZ,
      );
      const fanTargetPos = new Vector3(
        ashe.state.worldX + Math.sin(angle) * Math.max(dist, 4.5),
        1.25,
        ashe.state.worldZ + Math.cos(angle) * Math.max(dist, 4.5),
      );

      this.vfx.spawnProjectile({
        kind: 'volley',
        startPos: origin.add(new Vector3(Math.cos(angle) * ratio * 0.4, 0.05, -Math.sin(angle) * ratio * 0.4)),
        targetPos: shouldHome
          ? new Vector3(assignedTarget.state.worldX, 1.3, assignedTarget.state.worldZ)
          : fanTargetPos,
        getDynamicTargetPos: shouldHome
          ? () =>
              assignedTarget.state.alive
                ? new Vector3(assignedTarget.state.worldX, 1.3, assignedTarget.state.worldZ)
                : null
          : undefined,
        speed: 22,
        arcHeight: 0.18,
        onArrive: (hitPos) => {
          this.vfx.spawnFrostImpact(hitPos, true);
          if (shouldHome && assignedTarget.state.alive) {
            const portion = allEnemies.length === 1 ? 0.36 : 0.65;
            const hit = this.computeSkillHit(ashe, assignedTarget, portion);
            this.applyDamage(ashe, assignedTarget, hit.dmg, hit.kind);
            this.applyChill(assignedTarget, skill.slowPercent ?? 0.35, skill.slowDuration ?? 3.0);
          }
        },
      });
    }
  }

  private castBraumGlacialFissure(braum: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = braum.state.config.skill!;
    const dx = primaryTarget.state.worldX - braum.state.worldX;
    const dz = primaryTarget.state.worldZ - braum.state.worldZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const dirX = dx / len;
    const dirZ = dz / len;

    const origin = new Vector3(braum.state.worldX, 0.2, braum.state.worldZ);
    this.vfx.spawnShieldSlam(origin);
    // Hero ultimate cast banner removed (#11)
    this.pushLog(`🛡️ 霜盾·博格巨盾砸地释放【${skill.name}】！冰晶裂隙向前涌起，首个命中目标将被击飞并眩晕1秒！`);

    const alreadyHit = new Set<string>();
    let knockedUpFirst = false;

    this.vfx.spawnGlacialFissure(origin, dirX, dirZ, (spikePos) => {
      for (const enemy of allEnemies) {
        if (!enemy.state.alive || alreadyHit.has(enemy.state.uid)) continue;
        const d = Math.hypot(enemy.state.worldX - spikePos.x, enemy.state.worldZ - spikePos.z);
        if (d <= 1.85) {
          alreadyHit.add(enemy.state.uid);
          if (!knockedUpFirst) {
            knockedUpFirst = true;
            const hit = this.computeSkillHit(braum, enemy, 1.0, 'magic');
            this.applyDamage(braum, enemy, hit.dmg, hit.kind);
            if (this.applyCrowdControl(enemy, 0, { duration: 0.62, height: 3.1, stunAfter: 1.0 })) {
              this.pushLog(`❄️ ${enemy.state.config.name} 被【冰川裂隙】高高击飞，落地眩晕 1 秒！`);
            }
          } else {
            const hit = this.computeSkillHit(braum, enemy, 0.75, 'magic');
            this.applyDamage(braum, enemy, hit.dmg, hit.kind);
            this.applyChill(enemy, skill.slowPercent ?? 0.4, skill.slowDuration ?? 2.5);
          }
        }
      }
    });
  }

  private castOlafRagnarok(olaf: UnitEntity): void {
    const skill = olaf.state.config.skill!;
    const alreadyEnlarged = olaf.state.ragnarokTimer > 0;
    olaf.state.ragnarokTimer = 7.0;
    olaf.state.stunTimer = 0;
    olaf.state.knockup = null;
    olaf.state.slowTimer = 0;
    olaf.state.slowFactor = 0;
    olaf.view.setChilled(false);
    // 1st cast: enlarge visibly (1.52x) & ignite berserker aura; 2nd cast while active: refresh duration without growing further!
    if (!alreadyEnlarged) {
      olaf.view.setRagnarok(true);
    }
    // Reset attackCooldown immediately with +85% Ragnarok AS so the speed surge is felt on the VERY NEXT swing!
    olaf.state.attackCooldown = Math.min(
      olaf.state.attackCooldown,
      1 / Math.min(5.0, Math.max(0.4, olaf.state.computedAs * 1.85)),
    );

    this.vfx.spawnWhirlwindCleave(new Vector3(olaf.state.worldX, 0.8, olaf.state.worldZ));
    this.emitFloatingPopup(olaf, 85, 'shield', '诸神黄昏 +85%攻速');
    this.pushLog(`🪓 狂斧·雷奥开启【${skill.name}】！体型变大、攻速+85%、霸体免控并附带吸血！`);
  }

  private castLuxFinalSpark(lux: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = lux.state.config.skill!;
    // Piltover T-Hex Dual-Skill alternating cast: Even cast = Hextech Overload Shield (28% MaxHP) + AoE Shockwave!
    if (lux.state.config.id === 'summon_thex') {
      const castIdx = lux.state.statikkAttackCount ?? 0;
      lux.state.statikkAttackCount = castIdx + 1;
      if (castIdx % 2 === 1) {
        this.sound.playMalphiteSlam();
        this.addTimedShield(lux, Math.round(lux.state.maxHp * 0.28), 6.5, 'thex_hex_shield');
        this.vfx.spawnShieldSlam(lux.view.root.position);
        for (const en of allEnemies) {
          if (!en.state.alive) continue;
          if (Math.hypot(en.state.worldX - lux.state.worldX, en.state.worldZ - lux.state.worldZ) <= 3.0) {
            const h = this.computeSkillHit(lux, en, 0.9, 'magic');
            this.applyDamage(lux, en, h.dmg, h.kind, '电磁过载');
          }
        }
        this.pushLog(`🦖 机巧星穹巨龙释放技能二【电磁护壁】，获得 28% 生命护盾并震击周围敌军！`);
        return;
      }
    }
    const dx = primaryTarget.state.worldX - lux.state.worldX;
    const dz = primaryTarget.state.worldZ - lux.state.worldZ;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const dirX = dx / len;
    const dirZ = dz / len;

    lux.state.castLockTimer = 0.65;
    this.vfx.spawnCastBurst(lux.view.root.position, 'gold');
    // Hero ultimate cast banner removed (#11)
    this.pushLog(`✨ 辉光·莱丝蓄力发射贯穿全场的巨型激光束【${skill.name}】！`);

    const origin = lux.view.getMuzzleWorldPosition();
    this.vfx.spawnFinalSparkBeam(origin, dirX, dirZ, () => {
      if (!lux.state.alive) return;
      let scoredKill = false;
      for (const enemy of allEnemies) {
        if (!enemy.state.alive) continue;
        const ex = enemy.state.worldX - origin.x;
        const ez = enemy.state.worldZ - origin.z;
        const along = ex * dirX + ez * dirZ;
        const perp = Math.abs(ex * -dirZ + ez * dirX);
        if (along > -0.5 && along <= 24 && perp <= 1.75) {
          const hit = this.computeSkillHit(lux, enemy, 1.0, 'magic');
          const wasAlive = enemy.state.alive;
          this.applyDamage(lux, enemy, hit.dmg, hit.kind);
          this.vfx.spawnArcaneExplosion(new Vector3(enemy.state.worldX, 1.2, enemy.state.worldZ), false);
          if (wasAlive && !enemy.state.alive) scoredKill = true;
        }
      }
      if (scoredKill && lux.state.alive) {
        lux.state.mana = Math.min(lux.state.maxMana, lux.state.mana + 25);
        this.pushLog(`✨ 辉光·莱丝【终极闪光】击杀目标，返还 25 蓝量！`);
      }
    });
  }

  private castZedDeathMark(zed: UnitEntity, target: UnitEntity): void {
    const skill = zed.state.config.skill!;
    zed.state.untargetableTimer = 0.32;
    zed.view.setUntargetableGhost(true);

    const hitPos = new Vector3(target.state.worldX, 1.1, target.state.worldZ);
    this.vfx.spawnDeathMarkCross(hitPos);
    // Hero ultimate cast banner removed (#11)
    this.pushLog(`🗡️ 劫化作三道暗影突袭 ${target.state.config.name}，施加【死亡印记】（2.5秒后引爆）！`);

    // Snap behind target onto the nearest FREE hex (strict 1-unit-per-hex!)
    const behindHex = this.findNearestFreeHex(target.state.hex, zed.state.uid);
    const behindPos = hexToWorld(behindHex.col, behindHex.row);
    zed.state.hex = behindHex;
    zed.state.moveStep = null;
    zed.state.worldX = behindPos.x;
    zed.state.worldZ = behindPos.z;
    zed.view.root.position.set(behindPos.x, 0.06, behindPos.z);

    // Damage & Death Mark apply strictly when Zed emerges from shadow dash & slices the target!
    this.scheduleCombatHit(0.26, zed.state.uid, () => {
      if (!target.state.alive) return;

    // Edge of Night / Zhonya's Paradox Active Invulnerability: blocks 100% of all incoming damage!
    if (this.isUnitInvulnerableOrStasis(target)) {
      this.emitFloatingPopup(target, 0, 'shield', (target.state.zhonyasStasisTimer ?? 0) > 0 ? '⏳金身凝滞' : '🌙夜幕免疫');
      return;
    }
      const initHit = this.computeSkillHit(zed, target, 0.55, 'physical');
      this.applyDamage(zed, target, initHit.dmg, initHit.kind);
      this.vfx.spawnMeleeHit(new Vector3(target.state.worldX, 1.2, target.state.worldZ));
      this.sound.playMeleeHit(true);

      if (target.state.alive) {
        const popLive = computeLiveSkillNumbers(
          zed.state.config,
          zed.state.star,
          zed.state.computedAd,
          zed.state.computedAp,
          zed.state.computedDamageAmp,
        );
        target.state.deathMark = {
          casterUid: zed.state.uid,
          timer: 2.5,
          storedDamage: initHit.dmg,
          basePopDamage: Math.max(120, popLive.estimatedDamage),
        };
        target.view.setDeathMarked(true);
      }
    });
  }

  /** Enemy Tank — Malphite: 势不可挡 (Unstoppable Force — damage on actual dash impact!) */
  private castMalphiteUnstoppableForce(
    malphite: UnitEntity,
    primaryTarget: UnitEntity,
    allEnemies: UnitEntity[],
  ): void {
    const skill = malphite.state.config.skill!;
    // Rift Herald Dual-Skill alternating cast: Even cast = Eye of the Herald Shield (25% MaxHP) + Void Pulse!
    if (malphite.state.config.id === 'summon_rift_herald') {
      const castIdx = malphite.state.statikkAttackCount ?? 0;
      malphite.state.statikkAttackCount = castIdx + 1;
      if (castIdx % 2 === 1) {
        this.sound.playMalphiteSlam();
        this.addTimedShield(malphite, Math.round(malphite.state.maxHp * 0.25), 6.5, 'herald_void_shield');
        this.vfx.spawnShieldSlam(malphite.view.root.position);
        for (const en of allEnemies) {
          if (!en.state.alive) continue;
          if (Math.hypot(en.state.worldX - malphite.state.worldX, en.state.worldZ - malphite.state.worldZ) <= 2.9) {
            const h = this.computeSkillHit(malphite, en, 0.92, 'magic');
            this.applyDamage(malphite, en, h.dmg, h.kind, '先锋震爆');
          }
        }
        this.pushLog(`🟣 裂隙冲锋巨兽释放技能二【先锋护壁】，获得 25% 生命护盾并震爆周围敌军！`);
        return;
      }
    }
    // Tibbers Continuous Flame Aura: 3 ticks of AoE burn around Tibbers over 2.4s!
    if (malphite.state.config.id === 'summon_tibbers') {
      for (let tick = 0; tick < 3; tick++) {
        this.scheduleCombatHit(0.3 + tick * 0.8, malphite.state.uid, () => {
          if (!malphite.state.alive) return;
          this.vfx.spawnCastBurst(malphite.view.root.position, 'gold');
          for (const en of allEnemies) {
            if (!en.state.alive) continue;
            if (Math.hypot(en.state.worldX - malphite.state.worldX, en.state.worldZ - malphite.state.worldZ) <= 2.4) {
              const h = this.computeSkillHit(malphite, en, 0.28, 'magic');
              this.applyDamage(malphite, en, h.dmg, h.kind, '烈焰光环');
              en.state.burnTimer = Math.max(en.state.burnTimer, 2.5);
            }
          }
        });
      }
    }
    const slamHex = this.findNearestFreeHex(primaryTarget.state.hex, malphite.state.uid);
    const slamPos = hexToWorld(slamHex.col, slamHex.row);
    // Hero ultimate cast banner removed (#11)

    // Launch fast parabolic unstoppable charge toward target; impact damage triggers strictly on landing!
    malphite.state.jumping = {
      startX: malphite.state.worldX,
      startZ: malphite.state.worldZ,
      endX: slamPos.x,
      endZ: slamPos.z,
      elapsed: 0,
      duration: 0.28,
      height: 1.8,
      targetHex: slamHex,
    };

    this.scheduleCombatHit(0.28, malphite.state.uid, () => {
      const impactPos = new Vector3(slamPos.x, 0.25, slamPos.z);
      this.vfx.spawnMalphiteSlam(impactPos);
      this.sound.playMalphiteSlam();
      this.pushLog(`🪨 岩泰·莫格猛撞落地触发【${skill.name}】！范围内目标被击飞并眩晕1.2秒！`);

      const radius = (skill.aoeRadius ?? 2.6) * 1.85;
      for (const enemy of allEnemies) {
        if (!enemy.state.alive) continue;
        const d = Math.hypot(enemy.state.worldX - impactPos.x, enemy.state.worldZ - impactPos.z);
        if (d <= radius) {
          const hit = this.computeSkillHit(malphite, enemy, 1.0, 'magic');
          this.applyDamage(malphite, enemy, hit.dmg, hit.kind);
          if (enemy.state.alive) {
            if (!this.applyCrowdControl(enemy, 0, { duration: 0.58, height: 2.9, stunAfter: 1.2 })) {
              this.pushLog(`🔥 ${enemy.state.config.name} 处于霸体/免控状态，免疫了击飞与眩晕！`);
            }
          }
        }
      }
    });
  }

  /** Enemy Warrior — Darius: 赤铁断穹斩 (Noxian Guillotine — damage on axe dunk impact!) */
  private castDariusGuillotine(darius: UnitEntity, target: UnitEntity): void {
    const skill = darius.state.config.skill!;
    // Hero ultimate cast banner removed (#11)

    this.scheduleCombatHit(0.26, darius.state.uid, () => {
      if (!target.state.alive) return;

    // Edge of Night / Zhonya's Paradox Active Invulnerability: blocks 100% of all incoming damage!
    if (this.isUnitInvulnerableOrStasis(target)) {
      this.emitFloatingPopup(target, 0, 'shield', (target.state.zhonyasStasisTimer ?? 0) > 0 ? '⏳金身凝滞' : '🌙夜幕免疫');
      return;
    }
      const hitPos = new Vector3(target.state.worldX, 1.1, target.state.worldZ);
      this.vfx.spawnWhirlwindCleave(hitPos);
      this.sound.playDariusDunk();

      const missingHpRatio = 1 - target.state.hp / Math.max(1, target.state.maxHp);
      const hit = this.computeSkillHit(darius, target, 1 + missingHpRatio * 0.55, 'physical');
      const wasAlive = target.state.alive;
      this.applyDamage(darius, target, hit.dmg, hit.kind, '断头台');
      this.pushLog(`🪓 铁斧·达伦劈下【${skill.name}】，对 ${target.state.config.name} 造成 ${hit.dmg} 斩杀伤害！`);

      if (wasAlive && !target.state.alive && darius.state.alive) {
        darius.state.mana = Math.min(darius.state.maxMana, darius.state.mana + 35);
        this.pushLog(`🩸 铁斧·达伦斩杀成功！返还 35 蓝量！`);
      }
    });
  }

  /** Enemy Mage — Brand: 烈焰风暴 (Pyroclasm — 4 bounces!) */
  private castBrandPyroclasm(brand: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = brand.state.config.skill!;
    const sideTag = brand.state.team === 'player' ? '我方' : '敌方';
    this.vfx.spawnCastBurst(brand.view.root.position, 'crimson');
    // Hero ultimate cast banner removed (#11)
    this.pushLog(`🔥 ${sideTag}烬炎·布莱释放【${skill.name}】！烈焰火球在人群间连续弹射！`);

    const launchBounce = (fromPos: Vector3, target: UnitEntity, bouncesLeft: number) => {
      this.vfx.spawnProjectile({
        kind: 'fireball',
        startPos: fromPos,
        targetPos: new Vector3(target.state.worldX, 1.3, target.state.worldZ),
        getDynamicTargetPos: () =>
          target.state.alive ? new Vector3(target.state.worldX, 1.3, target.state.worldZ) : null,
        speed: 17,
        arcHeight: 0.75,
        onArrive: (hitPos) => {
          this.vfx.spawnFireExplosion(hitPos, true);
          if (target.state.alive) {
            const hit = this.computeSkillHit(brand, target, 0.55, 'magic');
            this.applyDamage(brand, target, hit.dmg, hit.kind);
          }
          if (bouncesLeft > 1) {
            const nextCandidates = allEnemies.filter((e) => e.state.alive && e !== target);
            const nextTarget =
              nextCandidates.length > 0
                ? nextCandidates[Math.floor(this.combatRand() * nextCandidates.length)]
                : target.state.alive
                  ? target
                  : null;
            if (nextTarget) {
              launchBounce(hitPos, nextTarget, bouncesLeft - 1);
            }
          }
        },
      });
    };

    launchBounce(brand.view.getMuzzleWorldPosition(), primaryTarget, 4);
  }

  /** Enemy Archer — Varus: 腐败锁链 (Chain of Corruption) */
  private castVarusChainOfCorruption(varus: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = varus.state.config.skill!;
    const sideTag = varus.state.team === 'player' ? '我方' : '敌方';
    this.vfx.spawnCastBurst(varus.view.root.position, 'void');
    // Hero ultimate cast banner removed (#11)
    this.pushLog(`🏹 ${sideTag}蚀箭·维洛射出【${skill.name}】！命中目标将被禁锢眩晕1.5秒！`);

    this.vfx.spawnProjectile({
      kind: 'darkin_ult',
      startPos: varus.view.getMuzzleWorldPosition(),
      targetPos: new Vector3(primaryTarget.state.worldX, 1.3, primaryTarget.state.worldZ),
      getDynamicTargetPos: () =>
        primaryTarget.state.alive ? new Vector3(primaryTarget.state.worldX, 1.3, primaryTarget.state.worldZ) : null,
      speed: 20,
      arcHeight: 0.22,
      onArrive: (hitPos) => {
        this.vfx.spawnShadowEffect(hitPos, true);
        const radius = (skill.aoeRadius ?? 2.5) * 1.85;
        for (const enemy of allEnemies) {
          if (!enemy.state.alive) continue;
          const d = Math.hypot(enemy.state.worldX - hitPos.x, enemy.state.worldZ - hitPos.z);
          if (enemy === primaryTarget || d <= radius) {
            const hit = this.computeSkillHit(varus, enemy, 1.0, 'magic');
            this.applyDamage(varus, enemy, hit.dmg, hit.kind);
            if (enemy === primaryTarget) {
              this.applyCrowdControl(enemy, 1.5);
            }
          }
        }
      },
    });
  }

  /** Assassin — Katarina: 死亡莲华 (Death Lotus) */
  private castKatarinaDeathLotus(kat: UnitEntity): void {
    const skill = kat.state.config.skill!;
    const sideTag = kat.state.team === 'player' ? '我方' : '敌方';
    kat.state.deathLotusTimer = 1.8;
    kat.state.deathLotusTickTimer = 0.05;
    this.vfx.spawnCastBurst(kat.view.root.position, 'crimson');
    this.pushLog(`🗡️ ${sideTag}绯刃·卡琳原地旋转释放【${skill.name}】，向四周狂撒猩红飞刀！`);
  }

  /** Support — Soraka (1-cost): 星之灌注 (Authentic TFT Single-Target Heal on Lowest-HP Ally!) */
  private castSorakaWish(soraka: UnitEntity): void {
    const live = computeLiveSkillNumbers(
      soraka.state.config,
      soraka.state.star,
      soraka.state.computedAd,
      soraka.state.computedAp,
      soraka.state.computedDamageAmp,
    );
    const rawHeal = Math.max(180, live.estimatedHeal || (soraka.state.config.skill?.healAmount ?? 240));
    const allies = this.units
      .filter((u) => u.state.team === soraka.state.team && u.state.alive && u.state.benchSlot === null)
      .sort((a, b) => a.state.hp / Math.max(1, a.state.maxHp) - b.state.hp / Math.max(1, b.state.maxHp));
    const targetAlly = allies[0];
    if (!targetAlly) return;
    const applied = this.applySkillHeal(soraka, targetAlly, rawHeal, '🌟星之灌注');
    this.pushLog(`🌟 星愈·露娜释放【星之灌注】，为 ${targetAlly.state.config.name} 回复 ${applied || rawHeal} 点生命值！`);
  }

  /** Support — Lulu: 狂野生长 (Star/AP-Scaled Shield + Heal + QSS-safe Knockup!) */
  private castLuluWildGrowth(lulu: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = lulu.state.config.skill!;
    const live = computeLiveSkillNumbers(
      lulu.state.config,
      lulu.state.star,
      lulu.state.computedAd,
      lulu.state.computedAp,
      lulu.state.computedDamageAmp,
    );
    const allies = this.units
      .filter((u) => u.state.team === lulu.state.team && u.state.alive && u.state.benchSlot === null)
      .sort((a, b) => a.state.hp / a.state.maxHp - b.state.hp / b.state.maxHp);
    const targetAlly = allies[0] ?? lulu;
    const shieldGain = this.applySkillShield(targetAlly, Math.max(260, live.estimatedShield || (skill.shieldAmount ?? 620)));
    this.applySkillHeal(lulu, targetAlly, Math.max(120, live.estimatedHeal || (skill.healAmount ?? 220)));

    const radius = (skill.aoeRadius ?? 2.2) * 1.85;
    for (const enemy of allEnemies) {
      if (!enemy.state.alive) continue;
      if (Math.hypot(enemy.state.worldX - targetAlly.state.worldX, enemy.state.worldZ - targetAlly.state.worldZ) <= radius) {
        const hit = this.computeSkillHit(lulu, enemy, 0.85, 'magic');
        this.applyDamage(lulu, enemy, hit.dmg, hit.kind);
        this.applyCrowdControl(enemy, 0, { duration: 0.45, height: 2.2, stunAfter: 0.8 });
      }
    }
    this.pushLog(`🧚 奇灵·露露对 ${targetAlly.state.config.name} 释放【狂野生长】(+${shieldGain}护盾) 并震飞周围敌军！`);
  }

  /** Control Mage — Lissandra: 冰封陵墓 (Star/AP/Crit-Scaled AoE + QSS-safe 1.8s Stun!) */
  private castLissandraFrozenTomb(liss: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = liss.state.config.skill!;
    this.vfx.spawnProjectile({
      kind: 'frost',
      startPos: liss.view.getMuzzleWorldPosition(),
      targetPos: new Vector3(primaryTarget.state.worldX, 1.2, primaryTarget.state.worldZ),
      getDynamicTargetPos: () =>
        primaryTarget.state.alive ? new Vector3(primaryTarget.state.worldX, 1.2, primaryTarget.state.worldZ) : null,
      speed: 24,
      arcHeight: 0.3,
      onArrive: (hitPos) => {
        this.vfx.spawnFrozenTomb(new Vector3(hitPos.x, 0.5, hitPos.z));
        this.sound.playFrostHit(true);
        const radius = (skill.aoeRadius ?? 2.5) * 1.85;
        for (const enemy of allEnemies) {
          if (!enemy.state.alive) continue;
          if (enemy === primaryTarget || Math.hypot(enemy.state.worldX - hitPos.x, enemy.state.worldZ - hitPos.z) <= radius) {
            const hit = this.computeSkillHit(liss, enemy, 1.0, 'magic');
            this.applyDamage(liss, enemy, hit.dmg, hit.kind);
            this.applyChill(enemy, skill.slowPercent ?? 0.4, skill.slowDuration ?? 2.5);
            if (enemy === primaryTarget) {
              this.applyCrowdControl(enemy, 1.8);
            }
          }
        }
        this.pushLog(`❄️ 冰后·丽莎【冰封陵墓】命中，冰冻眩晕 ${primaryTarget.state.config.name} 1.8 秒！`);
      },
    });
  }

  /** Gunner — Jinx: 超究极死神飞弹 (Full AD/Star/Gunner/Crit/GiantSlayer Execute Rocket!) */
  private castJinxMegaRocket(jinx: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = jinx.state.config.skill!;
    // Target the farthest enemy backline carry!
    const farthest = [...allEnemies]
      .filter((e) => e.state.alive)
      .sort(
        (a, b) =>
          Math.hypot(b.state.worldX - jinx.state.worldX, b.state.worldZ - jinx.state.worldZ) -
          Math.hypot(a.state.worldX - jinx.state.worldX, a.state.worldZ - jinx.state.worldZ),
      )[0];
    if (!farthest) return;

    this.vfx.spawnProjectile({
      kind: 'rocket',
      startPos: jinx.view.getMuzzleWorldPosition(),
      targetPos: new Vector3(farthest.state.worldX, 1.3, farthest.state.worldZ),
      getDynamicTargetPos: () =>
        farthest.state.alive ? new Vector3(farthest.state.worldX, 1.3, farthest.state.worldZ) : null,
      speed: 20,
      arcHeight: 0.4,
      onArrive: (hitPos) => {
        this.vfx.spawnFireExplosion(hitPos, true);
        this.sound.playFireExplosion(true);
        const radius = (skill.aoeRadius ?? 2.8) * 1.85;
        for (const enemy of allEnemies) {
          if (!enemy.state.alive) continue;
          if (Math.hypot(enemy.state.worldX - hitPos.x, enemy.state.worldZ - hitPos.z) <= radius) {
            const missingRatio = 1 - enemy.state.hp / Math.max(1, enemy.state.maxHp);
            const hit = this.computeSkillHit(jinx, enemy, 1 + missingRatio * 0.45, 'physical');
            this.applyDamage(jinx, enemy, hit.dmg, hit.kind);
          }
        }
      },
    });
    this.pushLog(`🚀 星爆·金丝向敌方后排发射【超究极死神飞弹】！`);
  }

  /** Support — Sona (3-cost): 狂舞终乐章 (Heals 2 Lowest-HP Allies + Narrow Crescendo Wave!) */
  private castSonaCrescendo(sona: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = sona.state.config.skill!;
    const live = computeLiveSkillNumbers(
      sona.state.config,
      sona.state.star,
      sona.state.computedAd,
      sona.state.computedAp,
      sona.state.computedDamageAmp,
    );
    const rawHeal = Math.max(140, live.estimatedHeal || (skill.healAmount ?? 180));
    const allies = this.units
      .filter((u) => u.state.team === sona.state.team && u.state.alive && u.state.benchSlot === null)
      .sort((a, b) => a.state.hp / Math.max(1, a.state.maxHp) - b.state.hp / Math.max(1, b.state.maxHp))
      .slice(0, 2);
    for (const ally of allies) {
      this.applySkillHeal(sona, ally, rawHeal, '🎵和弦治愈');
    }

    this.vfx.spawnProjectile({
      kind: 'arcane',
      startPos: sona.view.getMuzzleWorldPosition(),
      targetPos: new Vector3(primaryTarget.state.worldX, 1.1, primaryTarget.state.worldZ),
      getDynamicTargetPos: () =>
        primaryTarget.state.alive ? new Vector3(primaryTarget.state.worldX, 1.1, primaryTarget.state.worldZ) : null,
      speed: 22,
      arcHeight: 0.15,
      onArrive: (hitPos) => {
        this.vfx.spawnShieldSlam(new Vector3(hitPos.x, 0.5, hitPos.z));
        const radius = (skill.aoeRadius ?? 2.6) * 1.85;
        for (const enemy of allEnemies) {
          if (!enemy.state.alive) continue;
          if (Math.hypot(enemy.state.worldX - hitPos.x, enemy.state.worldZ - hitPos.z) <= radius) {
            const hit = this.computeSkillHit(sona, enemy, 1.0, 'magic');
            this.applyDamage(sona, enemy, hit.dmg, hit.kind);
            this.applyCrowdControl(enemy, 1.2);
          }
        }
      },
    });
    this.pushLog(`🎵 琴灵·素音奏响【狂舞终乐章】，音波命中后眩晕目标并治疗全队！`);
  }

  /** Hook Tank — Blitzcrank: 机械飞爪 (QSS/Unstoppable-safe Rocket Hook + AP/Star Static Field!) */
  private castBlitzcrankGrab(blitz: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = blitz.state.config.skill!;
    const farthest = [...allEnemies]
      .filter((e) => e.state.alive && !e.state.jumping)
      .sort(
        (a, b) =>
          Math.hypot(b.state.worldX - blitz.state.worldX, b.state.worldZ - blitz.state.worldZ) -
          Math.hypot(a.state.worldX - blitz.state.worldX, a.state.worldZ - blitz.state.worldZ),
      )[0];
    if (!farthest) return;

    this.vfx.spawnProjectile({
      kind: 'rocket',
      startPos: blitz.view.getMuzzleWorldPosition(),
      targetPos: new Vector3(farthest.state.worldX, 1.2, farthest.state.worldZ),
      getDynamicTargetPos: () =>
        farthest.state.alive ? new Vector3(farthest.state.worldX, 1.2, farthest.state.worldZ) : null,
      speed: 26,
      arcHeight: 0.12,
      onArrive: () => {
        if (!blitz.state.alive || !farthest.state.alive) return;
        const pulled = this.applyCrowdControl(farthest, 1.2);
        if (pulled) {
          const pullHex = this.findNearestFreeHex(blitz.state.hex, farthest.state.uid);
          const pullPos = hexToWorld(pullHex.col, pullHex.row);
          farthest.state.hex = pullHex;
          farthest.state.moveStep = null;
          farthest.state.worldX = pullPos.x;
          farthest.state.worldZ = pullPos.z;
          farthest.view.root.position.set(pullPos.x, 0.06, pullPos.z);
        }

        const pos = new Vector3(blitz.state.worldX, 0.6, blitz.state.worldZ);
        this.vfx.spawnShieldSlam(pos);
        const radius = (skill.aoeRadius ?? 2.4) * 1.85;
        for (const enemy of allEnemies) {
          if (!enemy.state.alive) continue;
          if (enemy === farthest || Math.hypot(enemy.state.worldX - pos.x, enemy.state.worldZ - pos.z) <= radius) {
            const hit = this.computeSkillHit(blitz, enemy, 1.0, 'magic');
            this.applyDamage(blitz, enemy, hit.dmg, hit.kind);
          }
        }
        this.pushLog(
          pulled
            ? `🤖 磁傀·布利【机械飞爪】命中，将 ${farthest.state.config.name} 拉至身前并眩晕！`
            : `💨 ${farthest.state.config.name} 处于水银/霸体免控状态，无视了磁傀·布利【机械飞爪】！`,
        );
      },
    });
  }

  /** Control Mage — Annie: Dual-Form Skill!
   * - When Tibbers is NOT alive: 熔熊降世 (Sky-drop Tibbers + AoE magic damage + Stun)
   * - When Tibbers IS alive: 焚烧 (70° Cone Flame Wave dealing AP/Star-scaled magic damage + Burn + heals Tibbers!)
   */
  private castAnnieTibbers(annie: UnitEntity, primaryTarget: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = annie.state.config.skill!;
    const aliveTibbers = this.units.find(
      (u) =>
        u.state.config.id === 'summon_tibbers' &&
        u.state.summonOwnerUid === annie.state.uid &&
        u.state.alive,
    );

    if (aliveTibbers) {
      // === FORM 2: 焚烧 (Incinerate — 70° Fan-Shaped Flame Cone Wave!) ===
      const ax = annie.state.worldX;
      const az = annie.state.worldZ;
      const aimAngle = Math.atan2(primaryTarget.state.worldZ - az, primaryTarget.state.worldX - ax);
      const coneRange = 5.6;
      const halfConeRad = (36 * Math.PI) / 180; // 72° fan arc

      this.sound.playFireExplosion(false);
      // Launch 5 fan-spread flame jets across the cone for unmistakable cone-flame visuals!
      for (let i = -2; i <= 2; i++) {
        const rayAngle = aimAngle + i * 0.28;
        const endPos = new Vector3(
          ax + Math.cos(rayAngle) * coneRange,
          0.85,
          az + Math.sin(rayAngle) * coneRange,
        );
        this.vfx.spawnProjectile({
          kind: 'fireball',
          startPos: annie.view.getMuzzleWorldPosition(),
          targetPos: endPos,
          speed: 22,
          arcHeight: 0.25,
          onArrive: (p) => {
            if (i === 0) this.vfx.spawnFireExplosion(new Vector3(p.x, 0.55, p.z), false);
          },
        });
      }

      let hitCount = 0;
      for (const enemy of allEnemies) {
        if (!enemy.state.alive) continue;
        const dx = enemy.state.worldX - ax;
        const dz = enemy.state.worldZ - az;
        const dist = Math.hypot(dx, dz);
        if (dist > coneRange) continue;
        const enemyAngle = Math.atan2(dz, dx);
        let diff = enemyAngle - aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= halfConeRad || dist <= 1.6) {
          const hit = this.computeSkillHit(annie, enemy, 1.05, 'magic');
          this.applyDamage(annie, enemy, hit.dmg, hit.kind, '🔥焚烧');
          enemy.state.burnTimer = Math.max(enemy.state.burnTimer ?? 0, 4.0);
          hitCount++;
        }
      }
      // Empower surviving Tibbers with a small flame mend
      const healAmt = Math.round(aliveTibbers.state.maxHp * 0.12);
      aliveTibbers.state.hp = Math.min(aliveTibbers.state.maxHp, aliveTibbers.state.hp + healAmt);
      this.emitFloatingPopup(aliveTibbers, healAmt, 'heal');
      this.vfx.spawnCastBurst(aliveTibbers.view.root.position, 'crimson');
      this.pushLog(`🔥 焰灵·安娜施放【焚烧】扇形烈焰命中 ${hitCount} 名敌人，并为存活的熔岩巨熊回复 ${healAmt} 生命！`);
      return;
    }

    // === FORM 1: 熔熊降世 (Sky-drop Tibbers Summon + AoE Stun) ===
    this.vfx.spawnProjectile({
      kind: 'fireball',
      startPos: annie.view.getMuzzleWorldPosition(),
      targetPos: new Vector3(primaryTarget.state.worldX, 1.2, primaryTarget.state.worldZ),
      getDynamicTargetPos: () =>
        primaryTarget.state.alive ? new Vector3(primaryTarget.state.worldX, 1.2, primaryTarget.state.worldZ) : null,
      speed: 20,
      arcHeight: 1.2,
      onArrive: (hitPos) => {
        this.vfx.spawnMalphiteSlam(new Vector3(hitPos.x, 0.5, hitPos.z));
        this.sound.playFireExplosion(true);
        const radius = (skill.aoeRadius ?? 2.6) * 1.85;
        for (const enemy of allEnemies) {
          if (!enemy.state.alive) continue;
          if (Math.hypot(enemy.state.worldX - hitPos.x, enemy.state.worldZ - hitPos.z) <= radius) {
            const hit = this.computeSkillHit(annie, enemy, 1.0, 'magic');
            this.applyDamage(annie, enemy, hit.dmg, hit.kind);
            this.applyCrowdControl(enemy, 1.1);
          }
        }
        // Annie's fiery giant bear Tibbers drops from the SKY onto the target area, stunning enemies on impact!
        this.spawnMidCombatSummon(
          annie.state.team,
          'summon_tibbers',
          primaryTarget.state.hex,
          annie.state.star,
          'spell_temp',
          12.0,
          undefined,
          annie.state.uid,
          true,
        );
        // Apply sky-drop meteor descent to the newly summoned Tibbers once spawned
        window.setTimeout(() => {
          const tb = this.units.find(
            (u) => u.state.config.id === 'summon_tibbers' && u.state.summonOwnerUid === annie.state.uid && u.state.alive,
          );
          if (tb) {
            tb.skyDropTimer = 0.34;
            tb.view.root.position.y = 8.5;
          }
        }, 40);
        this.pushLog(`☄️🔥 焰灵·安娜【熔熊降世】召唤烈焰巨熊从天而降砸晕敌军！`);
      },
    });
  }

  /** Drain Fighter — Aatrox: 星蚀破穹之刃 (Star/AD/Crit-Scaled Cleave + Wound/Overtime-Compliant Drain Heal!) */
  private castAatroxWorldEnder(aatrox: UnitEntity, allEnemies: UnitEntity[]): void {
    const skill = aatrox.state.config.skill!;
    aatrox.state.ragnarokTimer = Math.max(aatrox.state.ragnarokTimer, 5.0);
    aatrox.view.setRagnarok(true);

    this.scheduleCombatHit(0.25, aatrox.state.uid, () => {
      const pos = new Vector3(aatrox.state.worldX, 0.8, aatrox.state.worldZ);
      this.vfx.spawnWhirlwindCleave(pos);
      this.sound.playDariusDunk();

      const radius = (skill.aoeRadius ?? 2.6) * 1.85;
      let totalDamage = 0;
      for (const enemy of allEnemies) {
        if (!enemy.state.alive) continue;
        if (Math.hypot(enemy.state.worldX - pos.x, enemy.state.worldZ - pos.z) <= radius) {
          const hit = this.computeSkillHit(aatrox, enemy, 1.0, 'physical');
          this.applyDamage(aatrox, enemy, hit.dmg, hit.kind);
          totalDamage += hit.dmg;
        }
      }
      const drainHeal = this.applySkillHeal(aatrox, aatrox, Math.round(totalDamage * 0.55), '🩸大灭汲取');
      this.pushLog(`🩸 蚀剑·阿托【大灭】重剑劈砍命中并汲取回复 ${drainHeal} 生命！`);
    });
  }

  private applySkillHeal(healer: UnitEntity, target: UnitEntity, rawAmount: number, label?: string): number {
    if (!target.state.alive || rawAmount <= 0) return 0;
    const woundMult = target.state.burnTimer > 0 ? 0.67 : 1.0;
    const otMult = this.overtimeActive ? 0.34 : 1.0;
    const animaMult =
      target.state.items.includes('anima_visage') || target.state.temporaryItems.includes('anima_visage') ? 1.2 : 1.0;
    const localTeam: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
    const targonMult = target.state.team === localTeam ? getTargonHealShieldMult(this.activeSynergies) : 1.0;
    const finalHeal = Math.round(rawAmount * woundMult * otMult * animaMult * targonMult);
    if (finalHeal <= 0) return 0;
    target.state.hp = Math.min(target.state.maxHp, target.state.hp + finalHeal);
    healer.state.healingDone += finalHeal;
    this.vfx.spawnHealWave(new Vector3(target.state.worldX, 0.4, target.state.worldZ));
    this.emitFloatingPopup(target, finalHeal, 'heal', label);
    return finalHeal;
  }

  /**
   * Authentic TFT Timed Shield System (8–10s max duration, no infinite stacking):
   * - Same-source shields refresh duration & take the stronger amount instead of stacking infinitely.
   * - Different sources coexist independently and expire cleanly when their timers end.
   */
  private addTimedShield(
    target: UnitEntity,
    rawAmount: number,
    durationSec = 8.0,
    source = 'generic',
  ): number {
    if (!target.state.alive || rawAmount <= 0) return 0;
    const amount = Math.round(rawAmount);
    if (amount <= 0) return 0;
    const clampedDur = Math.max(2.0, Math.min(10.0, durationSec));
    if (!target.state.shieldEntries) target.state.shieldEntries = [];
    const entries = target.state.shieldEntries;
    const existing = entries.find((e) => e.source === source);
    if (existing) {
      // Refresh duration and keep higher value — prevents infinite shield stacking!
      existing.amount = Math.max(existing.amount, amount);
      existing.remaining = Math.max(existing.remaining, clampedDur);
    } else {
      entries.push({ amount, remaining: clampedDur, source });
    }
    const total = entries.reduce((s, e) => s + e.amount, 0);
    // Cap total simultaneous shield at 160% of maxHp as an extra anti-exploit guardrail
    const maxCap = Math.round(target.state.maxHp * 1.6);
    target.state.shield = Math.min(maxCap, total);
    target.view.setShielded(target.state.shield > 0);
    return amount;
  }

  private tickUnitShields(u: UnitEntity, dt: number): void {
    const entries = u.state.shieldEntries;
    if (!entries || entries.length === 0) {
      if (u.state.shield > 0 && !this.scoutSimActive) {
        // Legacy fallback safety: if any shield existed without entries, let it expire cleanly
        return;
      }
      return;
    }
    let changed = false;
    for (let i = entries.length - 1; i >= 0; i--) {
      entries[i].remaining -= dt;
      if (entries[i].remaining <= 0 || entries[i].amount <= 0) {
        entries.splice(i, 1);
        changed = true;
      }
    }
    if (changed) {
      const total = entries.reduce((s, e) => s + e.amount, 0);
      u.state.shield = Math.min(Math.round(u.state.maxHp * 1.6), total);
      if (u.state.shield <= 0) {
        u.state.shield = 0;
        u.view.setShielded(false);
      }
    }
  }

  private clearUnitShields(u: UnitEntity): void {
    u.state.shield = 0;
    u.state.shieldEntries = [];
    u.view.setShielded(false);
  }

  private applySkillShield(target: UnitEntity, rawAmount: number, label?: string, durationSec = 6.5): number {
    if (!target.state.alive || rawAmount <= 0) return 0;
    const localTeam: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
    const targonMult = target.state.team === localTeam ? getTargonHealShieldMult(this.activeSynergies) : 1.0;
    const finalShield = Math.round(rawAmount * (this.overtimeActive ? 0.34 : 1.0) * targonMult);
    if (finalShield <= 0) return 0;
    this.addTimedShield(target, finalShield, durationSec, label ? `skill:${label}` : 'skill_shield');
    this.emitFloatingPopup(target, finalShield, 'shield', label);
    return finalShield;
  }

  private isUnitInvulnerableOrStasis(u: UnitEntity): boolean {
    return u.state.edgeOfNightInvulnTimer > 0 || (u.state.zhonyasStasisTimer ?? 0) > 0;
  }

  /**
   * Unified Single Source of Truth for CC / Knockup / Pull / Chill Immunity:
   * - Quicksilver (水银 14s)
   * - Olaf Ragnarok (诸神黄昏霸体)
   * - Titan's Resolve 25-stack Unstoppable (泰坦满层霸体)
   * - 3★ 5-Cost Legendary Permanent CC Immunity (三星五费永久霸体)
   * - Edge of Night / Zhonya's Stasis Invulnerability
   */
  private isUnitCcImmune(u: UnitEntity): boolean {
    const s = u.state;
    return (
      s.qssTimer > 0 ||
      s.ragnarokTimer > 0 ||
      Boolean(s.titansMaxed) ||
      (s.titansStacks ?? 0) >= 25 ||
      (s.config.cost === 5 && s.star === 3) ||
      this.isUnitInvulnerableOrStasis(u)
    );
  }

  private applyCrowdControl(
    target: UnitEntity,
    stunDuration: number,
    knockup?: { duration: number; height: number; stunAfter: number },
  ): boolean {
    if (!target.state.alive) return false;
    if (this.isUnitCcImmune(target)) {
      if (!this.isUnitInvulnerableOrStasis(target)) {
        this.emitFloatingPopup(target, 0, 'shield', '🛡️霸体免疫');
      }
      return false;
    }
    const otMult = this.overtimeActive ? 0.5 : 1.0;
    if (knockup) {
      target.state.knockup = {
        elapsed: 0,
        duration: knockup.duration,
        height: knockup.height,
        stunAfter: knockup.stunAfter * otMult,
      };
      return true;
    }
    if (stunDuration > 0) {
      target.state.stunTimer = Math.max(target.state.stunTimer, stunDuration * otMult);
      return true;
    }
    return false;
  }

  private applyChill(target: UnitEntity, percent: number, duration: number): void {
    if (this.isUnitCcImmune(target)) return;
    const effectiveDur = duration * (this.overtimeActive ? 0.5 : 1.0);
    target.state.slowFactor = Math.max(target.state.slowFactor, percent);
    target.state.slowTimer = Math.max(target.state.slowTimer, effectiveDur);
    target.view.setChilled(true);
  }

  private emitFloatingPopup(
    target: UnitEntity,
    amount: number,
    kind: DamageNumberEvent['kind'],
    label?: string,
  ): void {
    // Note: healingDone is already recorded once inside applySkillHeal / regen / omnivamp — NEVER double-count here!
    // Strict board isolation: NEVER bleed own-board floating damage/heal numbers onto a scouted player's 3D arena!
    if (this.scoutTargetId !== null) return;
    const headPos = target.view.getHeadWorldPosition();
    const projected = this.projectToScreen(headPos);
    this.callbacks.onDamageNumber({
      id: this.damageEventId++,
      worldX: headPos.x,
      worldY: headPos.y,
      worldZ: headPos.z,
      amount,
      kind,
      label,
      screenX: projected.x + (Math.random() - 0.5) * 34,
      screenY: projected.y - 44,
    });
  }

  private emitScoutFloatingPopup(
    target: UnitEntity,
    amount: number,
    kind: DamageNumberEvent['kind'],
    label?: string,
  ): void {
    const headPos = target.view.getHeadWorldPosition();
    const projected = this.projectToScreen(headPos);
    if (!projected.visible) return;
    this.callbacks.onDamageNumber({
      id: this.damageEventId++,
      worldX: headPos.x,
      worldY: headPos.y,
      worldZ: headPos.z,
      amount,
      kind,
      label,
      screenX: projected.x + (Math.random() - 0.5) * 30,
      screenY: projected.y - 42,
    });
  }

  private applyDamage(
    attacker: UnitEntity,
    target: UnitEntity,
    amount: number,
    kind: DamageNumberEvent['kind'],
    label?: string,
  ): void {
    if (!target.state.alive) return;

    // Edge of Night / Zhonya's Paradox Active Invulnerability: blocks 100% of all incoming damage!
    if (this.isUnitInvulnerableOrStasis(target)) {
      this.emitFloatingPopup(target, 0, 'shield', (target.state.zhonyasStasisTimer ?? 0) > 0 ? '⏳金身凝滞' : '🌙夜幕免疫');
      return;
    }

    // Tactical Skill-Dash Dodge: agile heroes who just dashed/repositioned mid-cast can evade incoming directional/AOE skillshots!
    if (
      kind === 'magic' &&
      target.recentDashUntil &&
      this.combatElapsedSeconds < target.recentDashUntil &&
      Math.random() < 0.65
    ) {
      this.emitFloatingPopup(target, 0, 'shield', '💨位移闪避');
      return;
    }

    // Titan's Resolve (泰坦的坚决) stack on taking damage!
    this.incrementTitansStack(target);

    // Guardbreaker (破防者): damaging a shielded enemy grants +25% Damage Amp for 3s!
    if (attacker.passives.has('guardbreaker_amp') && target.state.shield > 0) {
      if ((attacker.state.guardbreakerTimer ?? 0) <= 0.1) {
        this.emitFloatingPopup(attacker, 25, 'shield', '🔨破防+25%增伤');
      }
      attacker.state.guardbreakerTimer = 3.0;
    }

    const localTeam: 'player' | 'enemy' = this.pvpCanonicalFlip ? 'enemy' : 'player';
    const ascensionMult =
      attacker.state.team === localTeam && this.ascensionTriggered
        ? 1 + this.augmentMod.ascensionDamageMult
        : 1.0;
    // Steadfast Heart (坚定之心): >50% HP grants 15% Durability per copy, <=50% HP grants 8% Durability per copy!
    const steadfastCopies = target.passives.has('steadfast_heart_dr')
      ? Math.max(
          1,
          [...target.state.items, ...target.state.temporaryItems].filter((id) => id === 'steadfast_heart').length,
        )
      : 0;
    const steadfastDr =
      steadfastCopies > 0
        ? Math.min(0.4, steadfastCopies * (target.state.hp > target.state.maxHp * 0.5 ? 0.15 : 0.08))
        : 0;
    // Gargoyle Stoneplate (石像鬼石板甲): +10 Armor/MR per enemy targeting wearer!
    const gargoyleBonus = target.passives.has('gargoyle_resist') ? (target.state.gargoyleTargetCount ?? 0) * 10 : 0;
    const gargoyleMit = gargoyleBonus > 0 ? 100 / (100 + gargoyleBonus) : 1.0;
    // Guardbreaker active +25% Damage Amp + Blue Buff/Radiant Blue Buff 8s takedown amp + Slayer (<60% HP) + Berserker (<50% HP)!
    const attackerEffTraits = getUnitEffectiveTraits(attacker.state.config.traits, attacker.state.items);
    const guardbreakerAmp = (attacker.state.guardbreakerTimer ?? 0) > 0 ? 0.25 : 0;
    const isRadBlueAttacker =
      attacker.state.items.includes('radiant_blue_buff') ||
      attacker.state.temporaryItems.includes('radiant_blue_buff');
    const blueBuffAmp = (attacker.state.blueBuffAmpTimer ?? 0) > 0 ? (isRadBlueAttacker ? 0.2 : 0.08) : 0;
    let slayerAmp = 0;
    if (
      attacker.state.team === localTeam &&
      attackerEffTraits.includes('slayer') &&
      target.state.hp <= target.state.maxHp * 0.6
    ) {
      const slSyn = this.activeSynergies.find((s) => s.traitId === 'slayer' && s.style !== 'inactive');
      if (slSyn) slayerAmp = slSyn.count >= 6 ? 0.55 : slSyn.count >= 4 ? 0.4 : 0.25;
    }
    let berserkerAmp = 0;
    if (
      attacker.state.team === localTeam &&
      attackerEffTraits.includes('berserker') &&
      attacker.state.hp <= attacker.state.maxHp * 0.5 &&
      this.activeSynergies.some((s) => s.traitId === 'berserker' && s.style !== 'inactive')
    ) {
      berserkerAmp = 0.25;
    }
    // Authentic Warden Front-10s Iron Bulwark (护卫开局10秒额外 +15% 铁壁减伤)!
    const wardenTargetTraits = getUnitEffectiveTraits(target.state.config.traits, target.state.items);
    const wardenBulwarkDr =
      target.state.team === localTeam &&
      this.combatElapsedSeconds <= 10 &&
      wardenTargetTraits.includes('warden') &&
      this.activeSynergies.some((sy) => sy.traitId === 'warden' && sy.style !== 'inactive')
        ? 0.15
        : 0;
    // Apply attacker Damage Amp + target Durability (伤害减免) + Void True Damage Bonus!
    const durabilityMult = 1 - Math.min(0.75, target.state.computedDurability + steadfastDr + wardenBulwarkDr);
    const ampMult = 1 + Math.max(0, attacker.state.computedDamageAmp + guardbreakerAmp + blueBuffAmp + slayerAmp + berserkerAmp);
    // Real Shred / Sunder (-30% Armor/MR equivalent) + Bramble Vest Crit Mitigation!
    const shredMult = target.state.shredTimer > 0 ? 1.22 : 1.0;
    const brambleCritMult = kind === 'crit' && target.passives.has('bramble_thorns') ? 0.72 : 1.0;
    let voidBonus = 0;
    if (attacker.state.team === localTeam && attackerEffTraits.includes('void')) {
      const voidSyn = this.activeSynergies.find((s) => s.traitId === 'void' && s.bonus?.voidTrueDamageRatio);
      if (voidSyn?.bonus?.voidTrueDamageRatio) {
        voidBonus = Math.round(amount * voidSyn.bonus.voidTrueDamageRatio);
      }
    }
    const finalAmount =
      Math.round(
        amount *
          (this.overtimeActive ? 1.6 : 1.0) *
          ascensionMult *
          ampMult *
          durabilityMult *
          gargoyleMit *
          shredMult *
          brambleCritMult,
      ) + voidBonus;

    // Shred / Sunder passive (轻语 / 黑切 / 离子 / 电刀 / 薄暮)
    if (attacker.passives.has('shred_sunder')) {
      target.state.shredTimer = Math.max(target.state.shredTimer, 5.0);
    }
    // Burn & Grievous Wounds passive (红Buff: 5s on attacks & skills; 鬼书: 10s on skills/magic; 日炎 runs via sunfire_aura!)
    if (attacker.passives.has('burn_wound')) {
      const hasMorello =
        attacker.state.items.includes('morellonomicon') || attacker.state.temporaryItems.includes('morellonomicon');
      const hasRedBuff =
        attacker.state.items.includes('red_buff') || attacker.state.temporaryItems.includes('red_buff');
      if (hasMorello && (kind === 'skill' || kind === 'magic')) {
        target.state.burnTimer = Math.max(target.state.burnTimer, 10.0);
      } else if (hasRedBuff) {
        target.state.burnTimer = Math.max(target.state.burnTimer, 5.0);
      } else {
        target.state.burnTimer = Math.max(target.state.burnTimer, 5.0);
      }
    }
    // Bramble Vest (荆棘背心 / 光反甲): AoE thorn counter damage every 2s!
    if (
      target.passives.has('bramble_thorns') &&
      target.state.brambleCooldown <= 0 &&
      (kind === 'physical' || kind === 'crit')
    ) {
      target.state.brambleCooldown = 2.0;
      const isRadiantBramble =
        target.state.items.includes('radiant_bramble') ||
        target.state.temporaryItems.includes('radiant_bramble');
      const thornDmg = isRadiantBramble ? 185 : 105;
      for (const adj of this.units) {
        if (
          adj.state.alive &&
          adj.state.benchSlot === null &&
          adj.state.team !== target.state.team &&
          hexDistance(target.state.hex, adj.state.hex) <= 1 &&
          !this.isUnitInvulnerableOrStasis(adj)
        ) {
          adj.state.hp = Math.max(0, adj.state.hp - thornDmg);
          target.state.damageDealt += thornDmg;
          target.state.magicDamageDealt += thornDmg;
          adj.state.damageTaken += thornDmg;
          this.emitFloatingPopup(adj, thornDmg, 'magic', '🦔反伤');
        }
      }
    }
    // Eternal Winter passive (凛冬之临): chills attackers -20% AS for 2s; freezes (1.5s stun) every 7 hits!
    if (target.passives.has('eternal_winter_chill') && attacker.state.alive) {
      this.applyChill(attacker, 0.2, 2.0);
      if (!target.state.eternalWinterHits) target.state.eternalWinterHits = {};
      const nextCount = (target.state.eternalWinterHits[attacker.state.uid] ?? 0) + 1;
      if (nextCount >= 7) {
        target.state.eternalWinterHits[attacker.state.uid] = 0;
        if (!this.isUnitCcImmune(attacker)) {
          attacker.state.stunTimer = Math.max(attacker.state.stunTimer, 1.5);
          attacker.view.setStunnedVisual(true);
          this.vfx.spawnCastBurst(attacker.view.root.position, 'frost');
          this.emitFloatingPopup(attacker, 0, 'magic', '🧊凛冬冰冻');
        }
      } else {
        target.state.eternalWinterHits[attacker.state.uid] = nextCount;
      }
    }

    // Ornn Artifact: Death's Defiance (死亡之蔑) — converts 50% of incoming damage into 4s non-lethal bleed!
    let immediateIncoming = finalAmount;
    if (target.passives.has('deaths_defiance_bleed') && finalAmount > 1) {
      const deferred = Math.floor(finalAmount * 0.5);
      immediateIncoming = finalAmount - deferred;
      target.state.staggerBleedPool = (target.state.staggerBleedPool ?? 0) + deferred;
    }

    let remaining = immediateIncoming;
    if (target.state.shield > 0) {
      const entries = target.state.shieldEntries;
      if (entries && entries.length > 0) {
        // Authentic TFT priority: absorb damage from soonest-expiring shield first!
        entries.sort((a, b) => a.remaining - b.remaining);
        for (let i = 0; i < entries.length && remaining > 0; i++) {
          const take = Math.min(entries[i].amount, remaining);
          entries[i].amount -= take;
          remaining -= take;
        }
        target.state.shieldEntries = entries.filter((e) => e.amount > 0 && e.remaining > 0);
        const nextTotal = target.state.shieldEntries.reduce((s, e) => s + e.amount, 0);
        target.state.shield = Math.min(Math.round(target.state.maxHp * 1.6), nextTotal);
      } else {
        const absorbed = Math.min(target.state.shield, remaining);
        target.state.shield -= absorbed;
        remaining -= absorbed;
      }
      if (target.state.shield <= 0) {
        target.state.shield = 0;
        target.state.shieldEntries = [];
        target.view.setShielded(false);
      }
    }

    const hpBeforeHit = target.state.hp;
    let clampedByInvuln = false;

    // 1) BULLETPROOF Edge of Night (夜之锋刃):
    //    NEVER lets a hero be one-shot or drop below 60% HP on the triggering hit!
    //    Clamps HP cleanly at min(hpBeforeHit, 60% maxHp), cleanses ALL CC/debuffs, drops aggro,
    //    and grants 2.2s untargetable invulnerability + permanent +15% AS!
    if (
      target.passives.has('edge_of_night_stealth') &&
      !target.state.edgeOfNightTriggered &&
      hpBeforeHit > 0
    ) {
      const thresholdHp = Math.max(1, Math.round(target.state.maxHp * 0.6));
      if (hpBeforeHit - remaining <= thresholdHp) {
        clampedByInvuln = true;
        target.state.hp = Math.min(hpBeforeHit, thresholdHp);
        target.state.edgeOfNightTriggered = true;
        target.state.edgeOfNightInvulnTimer = 2.2;
        target.state.untargetableTimer = Math.max(target.state.untargetableTimer, 0.45);
        // Cleanse all negative status effects & DoTs
        target.state.stunTimer = 0;
        target.state.slowTimer = 0;
        target.state.slowFactor = 0;
        target.state.knockup = null;
        target.state.shredTimer = 0;
        target.state.mrShredTimer = 0;
        target.state.burnTimer = 0;
        target.state.poisonTimer = 0;
        target.state.bleedTimer = 0;
        target.state.manaReaveTimer = 0;
        target.state.deathMark = null;
        target.view.setChilled(false);
        target.view.setStunnedVisual(false);
        target.view.setDeathMarked(false);
        target.view.setUntargetableGhost(true);
        // Drop aggro from every enemy currently targeting this unit!
        for (const other of this.units) {
          if (other.state.targetUid === target.state.uid) {
            other.state.targetUid = null;
          }
        }
        target.state.computedAs = Math.min(5.0, Number((target.state.computedAs * 1.15).toFixed(2)));
        this.vfx.spawnShadowEffect(target.view.root.position, true);
        this.sound.playZedDeathMark(false);
        this.emitFloatingPopup(target, 0, 'shield', '🌙夜刃锁血无敌');
        this.pushLog(`🌙 【夜之锋刃】触发！${target.state.config.name} 锁血 60% 清除控制、脱离仇恨并进入 2.2 秒无敌隐身！`);
      }
    }

    // 2) Authentic Ornn Artifact: Zhonya's Paradox (时停沙漏) — at <= 40% HP, clamp & enter 3.0s True Golden Stasis!
    //    Character turns into a gleaming GOLDEN STATUE (remains 100% visible!), CANNOT move/attack/cast, AND is untargetable & invulnerable!
    if (
      !clampedByInvuln &&
      target.passives.has('zhonyas_stasis') &&
      !target.state.zhonyasTriggered &&
      hpBeforeHit > 0
    ) {
      const zThreshold = Math.max(1, Math.round(target.state.maxHp * 0.4));
      if (hpBeforeHit - remaining <= zThreshold) {
        clampedByInvuln = true;
        target.state.hp = Math.min(hpBeforeHit, zThreshold);
        target.state.zhonyasTriggered = true;
        target.state.zhonyasStasisTimer = 3.0;
        target.state.moveStep = null;
        target.state.castWindup = null;
        target.state.deathLotusTimer = 0;
        target.state.stunTimer = 0;
        target.state.slowTimer = 0;
        target.state.slowFactor = 0;
        target.state.knockup = null;
        target.state.burnTimer = 0;
        target.state.deathMark = null;
        target.view.setChilled(false);
        target.view.setStunnedVisual(false);
        target.view.setDeathMarked(false);
        target.view.setGoldenStasis(true);
        for (const other of this.units) {
          if (other.state.targetUid === target.state.uid) {
            other.state.targetUid = null;
          }
        }
        this.vfx.spawnCastBurst(target.view.root.position, 'gold');
        this.sound.playOrbPickup('gold');
        this.emitFloatingPopup(target, 0, 'shield', '⏳时停金身 3s');
        this.pushLog(`⏳ 【时停沙漏】触发！${target.state.config.name} 化作黄金雕像凝滞 3 秒（不可攻击亦不可被选定）！`);
      }
    }

    if (!clampedByInvuln) {
      target.state.hp = Math.max(0, target.state.hp - remaining);
    }
    attacker.state.damageDealt += finalAmount;
    if (voidBonus > 0) attacker.state.trueDamageDealt += voidBonus;
    if (kind === 'physical' || kind === 'crit') {
      attacker.state.physDamageDealt += Math.max(0, finalAmount - voidBonus);
    } else {
      attacker.state.magicDamageDealt += Math.max(0, finalAmount - voidBonus);
    }
    target.state.damageTaken += finalAmount;

    // Sterak's Gage (泰坦挑战护手): once per combat at <= 60% HP, grant 30% maxHp shield + +25% permanent AD!
    if (
      target.passives.has('steraks_shield') &&
      !target.state.steraksTriggered &&
      target.state.hp > 0 &&
      target.state.hp <= target.state.maxHp * 0.6
    ) {
      target.state.steraksTriggered = true;
      const stShield = Math.round(target.state.maxHp * 0.3);
      const curTitansScale = target.state.titansMaxed
        ? 1.32
        : 1.0 + ((target.state.titansStacks ?? 0) / 25) * 0.24;
      target.view.setGrowthScale?.(curTitansScale + 0.14);
      this.addTimedShield(target, stShield, 8.0, 'item_steraks');
      target.state.computedAd = Math.round(target.state.computedAd * 1.25);
      target.view.setShielded(true);
      this.vfx.spawnCastBurst(target.view.root.position, 'gold');
      this.emitFloatingPopup(target, stShield, 'shield', '✊血手');
    }

    // Ornn Artifact: Gold Collector (收集者) — execute enemies below 12% HP (NEVER pierces Edge of Night / Zhonya's invuln!);
    // STRICT TFT RULE: gold-on-kill & kill-count growth NEVER trigger on PvE wild monsters!
    const isPveRound = this.isCurrentRoundPve();
    const attackerIsLocalOwner = this.pvpCanonicalFlip
      ? attacker.state.team === 'enemy'
      : attacker.state.team === 'player';
    if (
      attacker.passives.has('gold_collector_exec') &&
      target.state.hp > 0 &&
      !this.isUnitInvulnerableOrStasis(target) &&
      target.state.hp <= target.state.maxHp * 0.12
    ) {
      target.state.hp = 0;
      if (attackerIsLocalOwner && !isPveRound) {
        this.dropGroundGoldCoins(target.view.root.position.clone(), 1, '🪙处决');
        this.emitFloatingPopup(target, 1, 'shield', '🪙处决掉金');
      } else if (attackerIsLocalOwner) {
        this.emitFloatingPopup(target, 0, 'shield', '⚔️处决');
      }
    }

    // Omnivamp (synergies + Bloodthirster/Gunblade + Olaf Ragnarok + Berserker <50% rage, -66% in Overtime, -33% when Grievous Wounded, +20% with Anima Visage!)
    const berserkerVamp =
      attacker.state.team === localTeam &&
      attackerEffTraits.includes('berserker') &&
      attacker.state.hp <= attacker.state.maxHp * 0.5 &&
      this.activeSynergies.some((s) => s.traitId === 'berserker' && s.style !== 'inactive')
        ? 0.2
        : 0;
    const vampRate = attacker.state.computedOmnivamp + (attacker.state.ragnarokTimer > 0 ? 0.3 : 0) + berserkerVamp;
    if (vampRate > 0 && attacker.state.alive && finalAmount > 10) {
      const woundMult = attacker.state.burnTimer > 0 ? 0.67 : 1.0;
      const animaMult =
        attacker.state.items.includes('anima_visage') || attacker.state.temporaryItems.includes('anima_visage')
          ? 1.2
          : 1.0;
      const heal = Math.round(finalAmount * vampRate * (this.overtimeActive ? 0.34 : 1.0) * woundMult * animaMult);
      if (heal > 0) {
        attacker.state.hp = Math.min(attacker.state.maxHp, attacker.state.hp + heal);
        attacker.state.healingDone += heal;
      }
    }

    // Authentic Hextech Gunblade (机巧虹吸枪刃): heals lowest-HP% living ally for 25% of damage dealt!
    if (attacker.passives.has('gunblade_ally_heal') && attacker.state.alive && finalAmount > 12) {
      let lowestAlly: UnitEntity | null = null;
      let lowestRatio = 1.01;
      for (const a of this.units) {
        if (
          a.state.alive &&
          a.state.benchSlot === null &&
          a.state.team === attacker.state.team &&
          a.state.hp < a.state.maxHp
        ) {
          const r = a.state.hp / Math.max(1, a.state.maxHp);
          if (r < lowestRatio) {
            lowestRatio = r;
            lowestAlly = a;
          }
        }
      }
      if (lowestAlly) {
        const woundMult = lowestAlly.state.burnTimer > 0 ? 0.67 : 1.0;
        const animaMult =
          lowestAlly.state.items.includes('anima_visage') || lowestAlly.state.temporaryItems.includes('anima_visage')
            ? 1.2
            : 1.0;
        const gbHeal = Math.round(finalAmount * 0.25 * (this.overtimeActive ? 0.34 : 1.0) * woundMult * animaMult);
        if (gbHeal > 0) {
          lowestAlly.state.hp = Math.min(lowestAlly.state.maxHp, lowestAlly.state.hp + gbHeal);
          attacker.state.healingDone += gbHeal;
        }
      }
    }

    // Protector's Vow (圣盾使的誓约): once per combat at <= 40% HP, grant 25% MaxHP shield + +20 Armor/MR + +20 Mana!
    if (
      target.passives.has('protectors_vow_trigger') &&
      !target.state.protectorsVowTriggered &&
      target.state.hp > 0 &&
      target.state.hp <= target.state.maxHp * 0.4
    ) {
      target.state.protectorsVowTriggered = true;
      const pvShield = Math.round(target.state.maxHp * 0.25 * (this.overtimeActive ? 0.34 : 1.0));
      this.addTimedShield(target, pvShield, 8.0, 'item_protectors_vow');
      target.state.computedArmor += 20;
      target.state.computedMr += 20;
      if (target.state.manaLockTimer <= 0 && !target.state.castWindup) {
        target.state.mana = Math.min(target.state.maxMana, target.state.mana + 20);
      }
      target.view.setShielded(true);
      this.vfx.spawnCastBurst(target.view.root.position, 'frost');
      this.emitFloatingPopup(target, pvShield, 'shield', '💠圣盾+20蓝');
    }

    // Authentic Zaun Synergy (深渊炼城): <=40% HP triggers Chemtech Overdrive (+20% MaxHP heal + +35% AS once/combat)!
    const targetEffTraits = getUnitEffectiveTraits(target.state.config.traits, target.state.items);
    if (
      target.state.team === localTeam &&
      !target.state.zaunOverdriveTriggered &&
      target.state.hp > 0 &&
      target.state.hp <= target.state.maxHp * 0.4 &&
      targetEffTraits.includes('zaun') &&
      this.activeSynergies.some((s) => s.traitId === 'zaun' && s.style !== 'inactive')
    ) {
      target.state.zaunOverdriveTriggered = true;
      const zHeal = Math.round(target.state.maxHp * 0.2 * (this.overtimeActive ? 0.34 : 1.0));
      target.state.hp = Math.min(target.state.maxHp, target.state.hp + zHeal);
      target.state.healingDone += zHeal;
      target.state.computedAs = Math.min(5.0, Number((target.state.computedAs * 1.35).toFixed(2)));
      this.vfx.spawnCastBurst(target.view.root.position, 'gold');
      this.emitFloatingPopup(target, zHeal, 'heal', '⚗️深渊炼城超载');
    }

    // Authentic Shadow Isles Synergy (幽冥古境): after 8 damage instances, gain 30% MaxHP Spectral Shield + 8s +10 Mana/s!
    for (const candidate of [attacker, target]) {
      if (
        candidate.state.alive &&
        candidate.state.team === localTeam &&
        !candidate.state.shadowIslesTriggered &&
        getUnitEffectiveTraits(candidate.state.config.traits, candidate.state.items).includes('shadow_isles') &&
        this.activeSynergies.some((s) => s.traitId === 'shadow_isles' && s.style !== 'inactive')
      ) {
        candidate.state.shadowIslesHits = (candidate.state.shadowIslesHits ?? 0) + 1;
        if (candidate.state.shadowIslesHits >= 8) {
          candidate.state.shadowIslesTriggered = true;
          candidate.state.shadowIslesTimer = 8.0;
          const siShield = Math.round(candidate.state.maxHp * 0.3 * (this.overtimeActive ? 0.34 : 1.0));
          this.addTimedShield(candidate, siShield, 8.0, 'trait_shadow_isles');
          this.vfx.spawnShadowEffect(candidate.view.root.position, true);
          this.emitFloatingPopup(candidate, siShield, 'shield', '👻暗影幽魂');
        }
      }
    }

    // Bloodthirster (28% MaxHP) / Radiant Bloodthirster (40% MaxHP) 40% HP emergency shield passive!
    if (
      target.passives.has('bloodthirster_shield') &&
      !target.state.btShieldTriggered &&
      target.state.hp > 0 &&
      target.state.hp <= target.state.maxHp * 0.4
    ) {
      target.state.btShieldTriggered = true;
      const isRadBt =
        target.state.items.includes('radiant_bloodthirster') ||
        target.state.temporaryItems.includes('radiant_bloodthirster');
      const sh = Math.round(target.state.maxHp * (isRadBt ? 0.4 : 0.28) * (this.overtimeActive ? 0.34 : 1.0));
      this.addTimedShield(target, sh, 8.0, 'item_bloodthirster');
      this.emitFloatingPopup(target, sh, 'shield', isRadBt ? '💖光饮血盾' : '🩸饮血盾');
    }

    if (target.state.deathMark && attacker.state.uid === target.state.deathMark.casterUid) {
      target.state.deathMark.storedDamage += amount;
    }
    // Authentic 《星穹弈境 / 星穹弈境》 Mana-on-Damage Taken Formula:
    // 1% Pre-Mitigation + 7% Post-Mitigation (capped at 42.5 mana per hit) + +1 Mana if Adaptive Helm Frontline!
    if (target.state.manaLockTimer <= 0 && !target.state.castWindup && target.state.deathLotusTimer <= 0) {
      const overtimeManaMult = this.overtimeActive ? 2.0 : 1.0;
      const preEst = Math.round(amount * (1 + Math.max(0, target.state.computedArmor) / 100));
      const rawManaGain = preEst * 0.01 + finalAmount * 0.07 + (target.state.adaptiveMode === 'front' ? 1 : 0);
      const cappedManaGain = Math.min(42, Math.round(rawManaGain * overtimeManaMult));
      target.state.mana = Math.min(target.state.maxMana, target.state.mana + cappedManaGain);
    }

    target.hitFlashTimer = 0.11;
    target.view.setHitFlash(true);

    this.emitFloatingPopup(target, amount, kind, label);

    if (target.state.hp <= 0) {
      attacker.state.kills += 1;
      // Permanent Champion Kill-Growth (PvP only, strictly capped so late-game stays balanced!)
      if (!isPveRound && attackerIsLocalOwner && !target.state.summonKind) {
        const cid = attacker.state.config.id;
        const cur = this.heroPermanentGrowth.get(cid) ?? { hp: 0, ad: 0, ap: 0 };
        if (cid === 'nasus' && cur.hp < 900) {
          cur.hp = Math.min(900, cur.hp + 18);
          cur.ad = Math.min(150, cur.ad + 3);
          this.heroPermanentGrowth.set(cid, cur);
          attacker.state.maxHp += 18;
          attacker.state.hp += 18;
          attacker.state.computedAd += 3;
          this.emitFloatingPopup(attacker, 18, 'heal', '☀️永久+18血/+3攻');
        } else if (cid === 'veigar' && cur.ap < 150) {
          cur.ap = Math.min(150, cur.ap + 3);
          this.heroPermanentGrowth.set(cid, cur);
          attacker.state.computedAp += 3;
          this.emitFloatingPopup(attacker, 3, 'skill', '✨永久+3法强');
        } else if ((cid === 'aatrox' || cid === 'darius' || cid === 'kaisa' || cid === 'kayn') && cur.ad < 60) {
          cur.hp = Math.min(300, cur.hp + 10);
          cur.ad = Math.min(60, cur.ad + 2);
          this.heroPermanentGrowth.set(cid, cur);
          attacker.state.maxHp += 10;
          attacker.state.hp += 10;
          attacker.state.computedAd += 2;
          this.emitFloatingPopup(attacker, 2, 'skill', '⚔️永久+2攻');
        }
      }
      target.state.hp = 0;
      target.state.mana = 0;
      this.clearUnitShields(target);
      target.state.alive = false;
      this.sound.playUnitKill();
      target.state.knockup = null;
      target.state.jumping = null;
      target.state.moveStep = null;
      target.state.castWindup = null;
      target.state.deathLotusTimer = 0;
      target.state.animState = 'death';
      target.view.setDeadVisual(true);
      target.view.playAnim('death', 1.0, true);
      this.pushLog(`💥 ${target.state.config.name} 被 ${attacker.state.config.name} 击杀！`);
      // Authentic TFT Tactician's Shield (星穹双釜冠冕): 10% chance to drop +1 Gold when bearer dies in PvP combat!
      if (!isPveRound && target.state.team === localTeam && target.state.items.includes('tacticians_shield')) {
        for (const it of target.state.items) {
          if (it === 'tacticians_shield' && Math.random() < 0.1) {
            this.dropGroundGoldCoins(target.view.root.position.clone(), 1, '🛡️锅冕');
            this.emitFloatingPopup(target, 1, 'shield', '🛡️掉金币!');
            this.pushLog(`🛡️ ${target.state.config.name} 的【星穹双釜冠冕】阵亡赏金触发，爆出 1 枚地面金币！`);
          }
        }
      }
      // Authentic Challenger Synergy (挑战者): on kill, gain 2.5s +50% AS frenzy burst!
      if (
        attacker.state.alive &&
        attacker.state.team === localTeam &&
        attackerEffTraits.includes('challenger') &&
        this.activeSynergies.some((s) => s.traitId === 'challenger' && s.style !== 'inactive')
      ) {
        attacker.state.challengerFrenzyTimer = 2.5;
        this.vfx.spawnCastBurst(attacker.view.root.position, 'gold');
        this.emitFloatingPopup(attacker, 50, 'shield', '⚡挑战狂潮');
      }
      // Authentic Sorcerer Synergy (法师): on kill, unleash Arcane Shockwave (12% victim MaxHP magic dmg to 1-hex foes)!
      if (
        attacker.state.alive &&
        attacker.state.team === localTeam &&
        attackerEffTraits.includes('sorcerer') &&
        this.activeSynergies.some((s) => s.traitId === 'sorcerer' && s.style !== 'inactive')
      ) {
        const splashRaw = Math.round(target.state.maxHp * 0.12);
        for (const adj of this.units) {
          if (
            adj.state.alive &&
            adj.state.benchSlot === null &&
            adj.state.team !== attacker.state.team &&
            hexDistance(target.state.hex, adj.state.hex) <= 1 &&
            !this.isUnitInvulnerableOrStasis(adj)
          ) {
            const spDmg = Math.round(splashRaw * (100 / (100 + adj.state.computedMr)));
            adj.state.hp = Math.max(1, adj.state.hp - spDmg);
            attacker.state.damageDealt += spDmg;
            attacker.state.magicDamageDealt += spDmg;
            this.emitFloatingPopup(adj, spDmg, 'magic', '✨奥术余波');
          }
        }
      }
      // Authentic Darkin Synergy (星蚀古神): on death, pass Darkin Weapon Blessing (+25% AD + +20% Omnivamp) to nearest living ally!
      if (
        target.state.team === localTeam &&
        targetEffTraits.includes('darkin') &&
        this.activeSynergies.some((s) => s.traitId === 'darkin' && s.style !== 'inactive')
      ) {
        const nearestAlly = this.units
          .filter(
            (a) =>
              a.state.alive &&
              a.state.benchSlot === null &&
              a.state.team === target.state.team &&
              a.state.uid !== target.state.uid,
          )
          .sort((a, b) => hexDistance(target.state.hex, a.state.hex) - hexDistance(target.state.hex, b.state.hex))[0];
        if (nearestAlly) {
          nearestAlly.state.darkinBlessed = true;
          nearestAlly.state.computedAd = Math.round(nearestAlly.state.computedAd * 1.25);
          nearestAlly.state.computedOmnivamp = Math.min(0.85, nearestAlly.state.computedOmnivamp + 0.2);
          this.vfx.spawnShadowEffect(nearestAlly.view.root.position, true);
          this.emitFloatingPopup(nearestAlly, 25, 'shield', '😈星蚀古神传承');
        }
      }
      // STRICT TFT RULE: Kill-count growth / takedown scaling items & synergies NEVER stack on PvE wild monsters!
      if (!isPveRound) {
        // Blue Buff (+8% for 8s) / Radiant Blue Buff (+20% for 8s) takedown damage amp!
        if (attacker.passives.has('blue_buff') && attacker.state.alive) {
          attacker.state.blueBuffAmpTimer = 8.0;
          const isRadBlue =
            attacker.state.items.includes('radiant_blue_buff') ||
            attacker.state.temporaryItems.includes('radiant_blue_buff');
          this.emitFloatingPopup(attacker, isRadBlue ? 20 : 8, 'shield', isRadBlue ? '💠光蓝+20%' : '🔵蓝Buff+8%');
        }
        // Thrill of the Hunt Augment: heal attacker on PvP takedown (respects Wound/Overtime/Anima & tracks healingDone)!
        if (
          attackerIsLocalOwner &&
          attacker.state.alive &&
          this.augmentMod.killHealAmount > 0
        ) {
          const woundMult = attacker.state.burnTimer > 0 ? 0.67 : 1.0;
          const otMult = this.overtimeActive ? 0.34 : 1.0;
          const animaMult =
            attacker.state.items.includes('anima_visage') || attacker.state.temporaryItems.includes('anima_visage')
              ? 1.2
              : 1.0;
          const heal = Math.round(this.augmentMod.killHealAmount * woundMult * otMult * animaMult);
          if (heal > 0) {
            attacker.state.hp = Math.min(attacker.state.maxHp, attacker.state.hp + heal);
            attacker.state.healingDone += heal;
            this.vfx.spawnHealWave(attacker.view.root.position);
            this.emitFloatingPopup(attacker, heal, 'heal', '🩸狩猎回血');
          }
        }
      }
      // Emit immediately so the dead unit's HP bar disappears on the exact frame of death
      this.emitHudSnapshot();
    }
  }

  private projectToScreen(worldPos: Vector3): { x: number; y: number; visible: boolean } {
    const viewport = this.camera.viewport.toGlobal(this.engine.getRenderWidth(), this.engine.getRenderHeight());
    const projected = Vector3.Project(
      worldPos,
      Matrix.Identity(),
      this.scene.getTransformMatrix(),
      viewport,
    );
    const scaleX = this.canvas.clientWidth / Math.max(1, this.engine.getRenderWidth());
    const scaleY = this.canvas.clientHeight / Math.max(1, this.engine.getRenderHeight());
    return {
      x: projected.x * scaleX,
      y: projected.y * scaleY,
      visible: projected.z >= 0 && projected.z <= 1,
    };
  }

  private emitHudSnapshot(): void {
    const hideAllForCarousel = this.carousel.isActive() || this.lobbyShowcaseActive;
    const sourceUnits = this.getActiveDisplayUnits();
    const unitSnapshots: UnitHudSnapshot[] = hideAllForCarousel
      ? []
      : sourceUnits
          .filter((u) => !(!this.scoutTargetId && this.battleMode === 'tftMatch' && this.phase === 'prep' && u.state.team === 'enemy'))
          .map((u) => {
        const proj = this.projectToScreen(u.view.getHeadWorldPosition());
      return {
        uid: u.state.uid,
        configId: u.state.config.id,
        name: u.state.config.name,
        title: u.state.config.title,
        roleLabel: u.state.config.roleLabel,
        role: u.state.config.role,
        traits: u.state.config.traits,
        team: this.scoutTargetId ? u.state.team : this.getDisplayTeam(u.state.team),
        star: u.state.star,
        cost: u.state.config.cost,
        items: [...u.state.items],
        temporaryItems: [...u.state.temporaryItems],
        onBench: u.state.benchSlot !== null,
        hp: Math.round(u.state.hp),
        maxHp: u.state.maxHp,
        shield: Math.round(u.state.shield),
        mana: Math.round(u.state.mana),
        maxMana: u.state.maxMana,
        ad: u.state.computedAd,
        ap: u.state.computedAp,
        as: u.state.computedAs,
        armor: u.state.computedArmor,
        mr: u.state.computedMr,
        attackRange: u.state.computedRange,
        critChance: u.state.computedCritChance,
        critMult: u.state.computedCritMult,
        omnivamp: u.state.computedOmnivamp,
        damageAmp: u.state.computedDamageAmp,
        durability: u.state.computedDurability,
        alive: u.state.alive,
        isBoss: u.isBoss,
        bossTitle: u.bossTitle,
        slowed: u.state.slowTimer > 0,
        stunned: u.state.stunTimer > 0 || Boolean(u.state.knockup) || (u.state.timeFrozenTimer ?? 0) > 0,
        unstoppable: this.isUnitCcImmune(u),
        invulnerable: u.state.edgeOfNightInvulnTimer > 0,
        zhonyasStasis: (u.state.zhonyasStasisTimer ?? 0) > 0,
        burning: u.state.burnTimer > 0,
        shredded: u.state.shredTimer > 0,
        guinsooStacks: u.state.guinsooStacks,
        titansStacks: u.state.titansStacks ?? 0,
        gargoyleTargetCount: u.state.gargoyleTargetCount ?? 0,
        nashorsActive: (u.state.nashorsTimer ?? 0) > 0,
        adaptiveMode: u.state.adaptiveMode ?? null,
        hojMode: u.state.hojMode ?? null,
        gunnerStacks: u.state.gunnerStacks ?? 0,
        challengerFrenzy: (u.state.challengerFrenzyTimer ?? 0) > 0,
        shadowIslesActive: (u.state.shadowIslesTimer ?? 0) > 0,
        zaunOverdrive: Boolean(u.state.zaunOverdriveTriggered),
        darkinBlessed: Boolean(u.state.darkinBlessed),
        blueBuffAmp: (u.state.blueBuffAmpTimer ?? 0) > 0,
        ioniaSpirit: (u.state.ioniaSpiritTimer ?? 0) > 0,
        marksmanStacks: u.state.marksmanStacks ?? 0,
        assassinAmbush: (u.state.assassinAmbushTimer ?? 0) > 0,
        effectiveAs: Number(
          Math.min(
            5.0,
            u.state.computedAs *
              (1 +
                u.state.guinsooStacks *
                  (u.state.items.includes('radiant_guinsoo') || u.state.temporaryItems.includes('radiant_guinsoo')
                    ? 0.1
                    : 0.06)) *
              ((u.state.nashorsTimer ?? 0) > 0 ? 1.4 : 1.0) *
              ((u.state.challengerFrenzyTimer ?? 0) > 0 ? 1.5 : 1.0) *
              ((u.state.ioniaSpiritTimer ?? 0) > 0 ? 1.25 : 1.0) *
              ((u.state.assassinAmbushTimer ?? 0) > 0 ? 1.25 : 1.0) *
              (this.overtimeActive ? 2.6 : 1.0),
          ).toFixed(2),
        ),
        deathMarked: Boolean(u.state.deathMark),
        jumping: Boolean(u.state.jumping),
        castingLabel: u.state.castWindup ? u.state.castWindup.skillName : null,
        castingProgress: u.state.castWindup
          ? Math.min(1, u.state.castWindup.elapsed / Math.max(0.05, u.state.castWindup.duration))
          : 0,
        screenX: proj.x,
        screenY: proj.y,
        visible: proj.visible,
        damageDealt: Math.round(u.state.damageDealt),
        physDamageDealt: Math.round(u.state.physDamageDealt),
        magicDamageDealt: Math.round(u.state.magicDamageDealt),
        trueDamageDealt: Math.round(u.state.trueDamageDealt),
        damageTaken: Math.round(u.state.damageTaken),
        healingDone: Math.round(u.state.healingDone),
        kills: u.state.kills,
        summonKind: u.state.summonKind,
        cannotEquipItems: u.state.cannotEquipItems,
        cannotSell: u.state.cannotSell,
      };
    });

    const owned1StarCounts = new Map<string, number>();
    const owned2StarCounts = new Map<string, number>();
    for (const u of this.units) {
      if (u.state.team !== 'player') continue;
      if (u.state.star === 1) {
        owned1StarCounts.set(u.state.config.id, (owned1StarCounts.get(u.state.config.id) ?? 0) + 1);
      } else if (u.state.star === 2) {
        owned2StarCounts.set(u.state.config.id, (owned2StarCounts.get(u.state.config.id) ?? 0) + 1);
      }
    }

    const reqCopies = this.getMergeRequiredCopies();
    // Contested-Unit Scout Map (同行人数检测): count how many alive rivals field each hero!
    const contestedByHero = new Map<string, number>();
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      const seen = new Set<string>();
      for (const bu of bot.board) seen.add(bu.configId);
      for (const bu of bot.bench) seen.add(bu.configId);
      for (const cid of seen) {
        contestedByHero.set(cid, (contestedByHero.get(cid) ?? 0) + 1);
      }
    }
    const shopSnapshots: ShopSlotSnapshot[] = this.shopOffers.map((o) => {
      const cfg = UNIT_CONFIG_MAP[o.configId];
      const c1 = owned1StarCounts.get(o.configId) ?? 0;
      const c2 = owned2StarCounts.get(o.configId) ?? 0;
      const willUpgradeTo: 2 | 3 | null =
        c1 >= reqCopies - 1 && c2 >= reqCopies - 1 ? 3 : c1 >= reqCopies - 1 ? 2 : null;
      return {
        slotIndex: o.slotIndex,
        configId: o.configId,
        name: cfg?.name ?? o.configId,
        title: cfg?.title ?? '',
        roleLabel: cfg?.roleLabel ?? '',
        cost: o.cost,
        traits: cfg?.traits ?? [],
        purchased: o.purchased,
        ownedCopies: c1 + c2 * reqCopies,
        willUpgradeTo,
        contestedCount: contestedByHero.get(o.configId) ?? 0,
        poolRemaining: this.pool.getRemaining(o.configId),
        poolMax: POOL_BAG_SIZES[o.cost],
      };
    });

    const curRound = getStageRoundDef(this.roundIndex);
    const stageTracker = getStageTrackerNodes(this.roundIndex, this.roundOutcomeHistory);
    const scheduledOppBot = this.currentOpponentBotId
      ? this.bots.find((b) => b.id === this.currentOpponentBotId) ?? null
      : null;
    const boardCount = this.getPlayerPopulationUnits().length;
    const benchCount = this.units.filter((u) => u.state.team === 'player' && u.state.benchSlot !== null).length;

    // Build live 8-Player Lobby Standings (sorted by Alive + HP!)
    const mappedBots = this.bots.map((b) => ({
      id: b.id,
      name: b.name,
      isHuman: false,
      isRemoteHuman: Boolean(b.isRemoteHuman),
      connected: b.connected ?? true,
      botDifficulty: b.isRemoteHuman ? undefined : (b.difficulty as BotDifficulty),
      avatarColor: b.avatarColor,
      hp: b.hp,
      level: b.economy.level,
      gold: b.economy.gold,
      streak: b.economy.streak,
      alive: b.alive,
      isCurrentOpponent: this.spectatorMode
        ? b.id === this.remoteHumanPairings[this.scoutTargetId ?? '']
        : b.id === this.currentOpponentBotId,
      elo: b.elo,
      boardPreview: b.board.map((u) => ({
        configId: u.configId,
        name: UNIT_CONFIG_MAP[u.configId]?.name ?? u.configId,
        star: u.star,
        cost: UNIT_CONFIG_MAP[u.configId]?.cost ?? 1,
        items: [...u.items],
        hex: { ...u.hex },
      })),
    }));

    const rawLobby = (
      this.spectatorMode
        ? mappedBots
        : [
            {
              id: 'human',
              name: `${this.playerName} (你)`,
              isHuman: true,
              avatarColor: '#4ce6ff',
              hp: this.playerHp,
              level: this.economy.level,
              gold: this.economy.gold,
              streak: this.economy.streak,
              alive: this.playerHp > 0,
              isCurrentOpponent: false,
              elo: this.playerElo,
              boardPreview: this.getPlayerBoardUnits()
                .filter((u) => !u.state.summonKind)
                .map((u) => ({
                  configId: u.state.config.id,
                  name: u.state.config.name,
                  star: u.state.star,
                  cost: u.state.config.cost,
                  items: [...u.state.items],
                  hex: { ...u.state.hex },
                })),
            },
            ...mappedBots,
          ]
    ).sort((a, b) => {
      // Authentic TFT / 《星穹弈境》 1-8 Standings Order (#5):
      // 1) Living players ALWAYS rank above eliminated players!
      // 2) Higher HP ALWAYS ranks at the top!
      // 3) ONLY when Alive & HP are IDENTICAL (e.g. all 8 tied at 100 HP at match start),
      //    use authoritative server placement / canonical ID so every human sees the exact same order!
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.hp !== a.hp) return b.hp - a.hp;
      const canonA = a.id === 'human' ? (this.localAccountId || 'human') : a.id;
      const canonB = b.id === 'human' ? (this.localAccountId || 'human') : b.id;
      const srvPlaceA = this.remotePlacements.get(canonA);
      const srvPlaceB = this.remotePlacements.get(canonB);
      if (srvPlaceA !== undefined && srvPlaceB !== undefined && srvPlaceA !== srvPlaceB) {
        return srvPlaceA - srvPlaceB;
      }
      return canonA.localeCompare(canonB);
    });

    const scoutTargetBot = this.scoutTargetId ? this.bots.find((b) => b.id === this.scoutTargetId) ?? null : null;
    const displayedSynergies = scoutTargetBot
      ? evaluateSynergies(
          scoutTargetBot.board
            .map((u) => UNIT_CONFIG_MAP[u.configId])
            .filter((c): c is UnitConfig => Boolean(c))
            .map((c) => ({ configId: c.id, traits: c.traits })),
        )
      : this.activeSynergies;

    const lobbyPlayers = rawLobby.map((p, idx) => ({ ...p, placement: idx + 1 }));

    const carouselSlots = this.carousel.isActive()
      ? this.carousel.getSlotsForProjection().map((s) => {
          const wp = s.pedestal.getAbsolutePosition().add(new Vector3(0, 2.3, 0));
          const proj = this.projectToScreen(wp);
          const itemDef = ITEM_DEFINITIONS[s.itemId];
          const extraDef = s.extraItemId ? ITEM_DEFINITIONS[s.extraItemId] : null;
          return {
            slotIndex: s.slotIndex,
            heroName: s.config.name,
            cost: s.config.cost,
            itemId: s.itemId,
            extraItemId: s.extraItemId,
            itemIcon: itemDef?.icon ?? '🎒',
            itemName: itemDef?.shortName ?? '',
            extraItemName: extraDef?.shortName,
            screenX: proj.x,
            screenY: proj.y,
          };
        })
      : [];

    this.callbacks.onHudUpdate({
      phase: this.phase,
      stageLabel:
        this.battleMode === 'tftMatch'
          ? this.carousel.isActive()
            ? '🎡 共享选秀圆盘'
            : `${curRound.label} ${this.currentOpponentBotId ? `PvP · ${this.bots.find((b) => b.id === this.currentOpponentBotId)?.name ?? ''}` : curRound.title}`
          : this.battleMode === 'heroes9v9'
            ? '沙盒 · 9v9 史诗大决战'
            : '沙盒 · 5v5 英雄对决',
      timerSeconds: this.carousel.isActive() ? this.carousel.getRemainingSeconds() : Math.ceil(this.timerSeconds),
      speedMultiplier: this.speedMultiplier,
      quality: this.quality,
      fps: Math.round(this.engine.getFps()),
      cameraRadius: this.computeCameraTelemetry().radius,
      cameraFovDeg: this.computeCameraTelemetry().fovDeg,
      cameraSpanWidth: this.computeCameraTelemetry().spanWidth,
      littleLegendId: this.littleLegendSpeciesId,
      units: unitSnapshots,
      selectedUnitUid: this.selectedUnitUid,
      combatLog: this.combatLog.slice(-18),
      modelSources: { ...this.modelSources },
      tft: {
        enabled: this.battleMode === 'tftMatch',
        hp: this.playerHp,
        maxHp: STARTING_PLAYER_HP,
        gold: this.economy.gold,
        interest: this.getPlayerInterestGold(),
        streak: this.economy.streak,
        level: this.economy.level,
        xp: this.economy.xp,
        xpToNext: XP_TO_NEXT_LEVEL[this.economy.level] ?? 0,
        boardCount,
        maxBoardCount: this.getMaxPlayerBoardCount(),
        benchCount,
        shopLocked: this.shopLocked,
        freeRerollsRemaining: this.freeRerollsRemaining,
        shopOdds: SHOP_ODDS_BY_LEVEL[this.getEffectiveShopLevel()],
        shop: shopSnapshots,
        itemInventory: (() => {
          const scoutBot = this.scoutTargetId ? this.bots.find((b) => b.id === this.scoutTargetId) : null;
          return scoutBot ? [...scoutBot.itemInventory] : [...this.itemInventory];
        })(),
        selectedItemIndex: this.scoutTargetId ? null : this.selectedItemIndex,
        synergies: displayedSynergies,
        roundIndex: this.roundIndex,
        roundTitle: curRound.title,
        roundKind: this.carousel.isActive() ? 'carousel' : this.currentOpponentBotId ? 'pvp' : curRound.kind,
        phaseMaxSeconds: this.carousel.isActive() ? this.carousel.getMaxDuration() : Math.max(1, this.phaseMaxSeconds),
        overtimeActive: this.overtimeActive,
        scheduledOpponentName: scheduledOppBot?.name ?? null,
        scheduledOpponentIsGhost: this.currentOpponentIsGhost,
        stageTracker,
        startingHeroName: this.startingHeroName,
        draggingSell:
          this.battleMode === 'tftMatch' && this.draggingUnit
            ? {
                uid: this.draggingUnit.state.uid,
                name: this.draggingUnit.state.config.name,
                star: this.draggingUnit.state.star,
                refundGold: getSellValue(
                  this.draggingUnit.state.config.cost,
                  this.draggingUnit.state.star,
                  this.getMergeRequiredCopies(),
                ),
                itemCount: this.draggingUnit.state.items.length,
                overZone: this.draggingOverSellZone,
              }
            : null,
        ownedAugments: [...this.ownedAugments],
        pendingAugmentTier: this.pendingAugmentTier,
        pendingAugmentChoices: this.pendingAugmentChoices ? [...this.pendingAugmentChoices] : null,
        magneticRemovers: this.scoutTargetId ? 0 : this.magneticRemovers,
        magneticRemoverArmed: this.magneticRemoverArmed,
        itemReforgers: this.itemReforgers,
        championDuplicators: this.championDuplicators,
        lesserDuplicators: this.lesserDuplicators,
        armedConsumable: this.armedConsumable,
        pendingAnvil: this.pendingAnvil
          ? { kind: this.pendingAnvil.kind, options: [...this.pendingAnvil.options] }
          : null,
        doubleJoyMode: this.doubleJoyMode,
        noxusConquestStacks: this.noxusConqueredIds.size,
        maxInterestCap: 5 + this.augmentMod.bonusMaxInterest,
        effectiveShopLevel: this.getEffectiveShopLevel(),
        teamGoldValue: this.units
          .filter((u) => u.state.team === 'player' && !u.state.summonKind)
          .reduce((sum, u) => sum + getSellValue(u.state.config.cost, u.state.star, reqCopies), 0),
        teamCombatPower: this.units
          .filter((u) => u.state.team === 'player' && u.state.benchSlot === null)
          .reduce(
            (sum, u) =>
              sum +
              Math.round(
                u.state.config.cost * (u.state.star === 3 ? 4.5 : u.state.star === 2 ? 2.1 : 1) * 10 +
                  u.state.items.length * 14,
              ),
            0,
          ),
        maxStreakAchieved: Math.max(this.matchMaxWinStreak, this.economy.streak),
        matchMvp: (() => {
          let bestId = '';
          let bestDmg = 0;
          for (const [cid, st] of this.heroCumulativeStats.entries()) {
            if (st.damageDealt > bestDmg) {
              bestDmg = st.damageDealt;
              bestId = cid;
            }
          }
          if (!bestId || bestDmg <= 0) return null;
          return {
            configId: bestId,
            name: UNIT_CONFIG_MAP[bestId]?.name ?? bestId,
            totalDamage: bestDmg,
          };
        })(),
        pendingPortals: this.pendingPortals ? [...this.pendingPortals] : null,
        activePortalId: this.activePortalId,
        threeStarBanner: this.threeStarBanner ? { ...this.threeStarBanner } : null,
        lastRoundReport: [...this.lastRoundReport],
        possibleNextOpponents: [...this.possibleNextOpponents],
        itemBenchCap: CombatEngine.ITEM_BENCH_CAP,
        scoutedSynergies: scoutTargetBot ? displayedSynergies : null,
        scoutedAugments: scoutTargetBot ? [...(this.remoteOwnedAugments.get(scoutTargetBot.id) ?? [])] : null,
        legendEmoteBubble: (() => {
          const now = performance.now();
          if (!this.localEmoteBubble || this.localEmoteBubble.expiresAt <= now) {
            this.localEmoteBubble = null;
            return null;
          }
          if (!this.littleLegend.root.isEnabled() || this.scoutTargetId || this.spectatorMode) return null;
          const wp = this.littleLegend.getPosition().add(new Vector3(0, 2.55, 0));
          const proj = this.projectToScreen(wp);
          return { text: this.localEmoteBubble.text, screenX: proj.x, screenY: proj.y, visible: proj.visible };
        })(),
        opponentEmoteBubble: (() => {
          const now = performance.now();
          if (!this.opponentEmoteBubble || this.opponentEmoteBubble.expiresAt <= now) {
            this.opponentEmoteBubble = null;
            return null;
          }
          if (!this.opponentLittleLegend.isVisible()) return null;
          const wp = this.opponentLittleLegend.getPosition().add(new Vector3(0, 2.75, 0));
          const proj = this.projectToScreen(wp);
          return { text: this.opponentEmoteBubble.text, screenX: proj.x, screenY: proj.y, visible: proj.visible };
        })(),
        pendingPortalVotes:
          Object.keys(this.pendingPortalVotes).length > 0 ? { ...this.pendingPortalVotes } : undefined,
        damageBreakdown: this.getPlayerBoardUnits().reduce(
          (acc, u) => ({
            physical: acc.physical + Math.round(u.state.physDamageDealt),
            magic: acc.magic + Math.round(u.state.magicDamageDealt),
            trueDmg: acc.trueDmg + Math.round(u.state.trueDamageDealt),
          }),
          { physical: 0, magic: 0, trueDmg: 0 },
        ),
        ascensionTriggered: this.ascensionTriggered,
        roundBanner: this.roundBanner,
        matchResult: this.matchResult,
        finalPlacement: this.finalPlacement,
        eloDelta: this.eloDelta,
        uncollectedOrbs: this.lootOrbs.getOrbCount(),
        uncollectedChampionOrbs: this.lootOrbs.getChampionOrbCount(),
        tacticianHitFlash: this.tacticianHitFlashTimer > 0,
        webglContextLost: this.webglContextLost,
        onlineStageSyncWaiting: this.serverWaitingOthersText,
        multiHumanLockstep: this.serverAuthoritativeClock,
        spectating: this.spectatorMode,
        spectatedPlayerId: this.scoutTargetId,
        spectatedPlayerName: scoutTargetBot?.name ?? null,
        spectatorCount: this.spectatorCount,
        opponentLegendHud: (() => {
          const oppToShow = scoutTargetBot
            ? this.bots.find((b) => b.id === this.remoteHumanPairings[scoutTargetBot.id]) ?? null
            : scheduledOppBot;
          if (!this.opponentLittleLegend.isVisible() || !oppToShow) return null;
          const wp = this.opponentLittleLegend.getPosition().add(new Vector3(0, 2.35, 0));
          const proj = this.projectToScreen(wp);
          return {
            name: oppToShow.name,
            hp: oppToShow.hp,
            level: oppToShow.economy.level,
            isHuman: Boolean(oppToShow.isRemoteHuman),
            screenX: proj.x,
            screenY: proj.y,
            visible: proj.visible,
          };
        })(),
        carouselActive: this.carousel.isActive(),
        carouselViewingHome: this.carouselViewingHome,
        carouselReleased: this.carousel.isPlayerReleased(),
        carouselReleaseCountdown: this.carousel.getReleaseCountdown(),
        carouselRemaining: this.carousel.getRemainingSeconds(),
        carouselSlots,
        lobbyPlayers,
      },
    });
  }

  private pushLog(_entry: string): void {
    // Combat text log removed to eliminate unnecessary UI clutter & per-frame GC allocation
  }

  private updateResponsiveCamera(forceDefault = false): void {
    if (this.lobbyShowcaseActive || this.carousel?.isActive()) return;
    if (forceDefault) {
      this.userPinchRadius = null;
    }
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const aspect = w / h;
    const isCompactMobile = h <= 540 || w <= 960;
    const isPadTier = !isCompactMobile && (aspect < 1.55 || w <= 1280);
    // Closer, punchier default combat framing shifted upward so the entire bottom Bench (z = -8.70)
    // NEVER gets obscured by the expanded bottom Shop on Mobile, Pad, OR PC!
    const baseRadius = this.cameraPreset === 'low' ? 37.0 : 39.2;
    let defaultRadius = baseRadius;
    if (isCompactMobile) {
      defaultRadius = aspect > 2.05 ? 33.4 : 34.8;
      // Shift target Z more negative so the entire 9-slot bench sits cleanly ABOVE the shop dock!
      this.camera.target.set(0, 0.2, -2.55);
    } else if (isPadTier) {
      // Pad / iPad 4:3 & 3:2: pull back slightly & shift battlefield HIGHER so the bottom shop never covers the bench!
      defaultRadius = aspect < 1.38 ? baseRadius + 4.0 : baseRadius + 2.6;
      this.camera.target.set(0, this.cameraPreset === 'low' ? 0.5 : 0.15, this.cameraPreset === 'low' ? -3.45 : -3.95);
    } else {
      // PC Desktop: keep entire 9-slot bench clearly visible above expanded bottom shop!
      this.camera.target.set(0, this.cameraPreset === 'low' ? 0.5 : 0.15, this.cameraPreset === 'low' ? -2.85 : -3.25);
      if (aspect > 2.0) {
        defaultRadius = baseRadius - 1.5;
      }
    }
    if (this.userPinchRadius !== null && !forceDefault) {
      const minR = this.camera.lowerRadiusLimit ?? 18;
      const maxR = this.camera.upperRadiusLimit ?? 46;
      this.camera.radius = Math.max(minR, Math.min(maxR, this.userPinchRadius));
    } else {
      this.camera.radius = defaultRadius;
    }
  }

  private getPinchDistance(touches: TouchList): number {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  private handlePinchTouchStart = (e: TouchEvent): void => {
    if (this.lobbyShowcaseActive) return;
    if (e.touches.length === 2) {
      e.preventDefault();
      this.cancelActiveUnitDrag();
      this.pinchActive = true;
      this.pinchStartDist = Math.max(20, this.getPinchDistance(e.touches));
      this.pinchStartRadius = this.camera.radius;
    }
  };

  private handlePinchTouchMove = (e: TouchEvent): void => {
    if (!this.pinchActive || e.touches.length !== 2 || this.lobbyShowcaseActive) return;
    e.preventDefault();
    const curDist = Math.max(20, this.getPinchDistance(e.touches));
    // Spreading fingers apart (curDist > pinchStartDist) zooms IN (smaller radius), identical to photo zoom!
    const ratio = this.pinchStartDist / curDist;
    const minR = this.camera.lowerRadiusLimit ?? 18;
    const maxR = this.camera.upperRadiusLimit ?? 46;
    const nextRadius = Math.max(minR, Math.min(maxR, this.pinchStartRadius * ratio));
    this.camera.radius = nextRadius;
    this.userPinchRadius = nextRadius;
  };

  private handlePinchTouchEnd = (e: TouchEvent): void => {
    if (e.touches.length < 2) {
      this.pinchActive = false;
    }
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const isMobileViewport =
      window.innerWidth <= 1024 ||
      window.innerHeight <= 560 ||
      window.matchMedia?.('(pointer: coarse)').matches;
    this.isMobileDevice = isMobileViewport;
    const maxDpr = isMobileViewport ? (this.quality === 'high' ? 1.75 : 1.35) : this.quality === 'high' ? 1.85 : 1.35;
    this.engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, maxDpr));
    this.pipeline.sharpenEnabled = !isMobileViewport && !this.thermalDowngraded && this.quality === 'high';
    this.engine.resize();
    this.updateResponsiveCamera();
  };

  private handleOrientationChange = (): void => {
    window.setTimeout(() => this.handleResize(), 120);
    window.setTimeout(() => this.handleResize(), 360);
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.tabHiddenAt = Date.now();
      return;
    }
    const hiddenSec =
      this.tabHiddenAt > 0 ? Math.min(45, Math.max(0, (Date.now() - this.tabHiddenAt) / 1000)) : 0;
    this.tabHiddenAt = 0;
    this.tabHiddenSkipNextFrame = true;
    this.handleResize();
    if (!this.disposed) this.emitHudSnapshot();
    if (this.battleMode === 'tftMatch' && this.matchResult === 'playing' && !this.disposed) {
      // Catch up local combat simulation for the exact wall-clock seconds spent minimized/backgrounded
      // so 1v7 & 8-human matches NEVER behave like a paused single-player game!
      if (this.phase === 'combat' && hiddenSec >= 1.0) {
        const steps = Math.min(600, Math.floor(hiddenSec / 0.05));
        for (let i = 0; i < steps; i++) {
          if (this.phase !== 'combat' || this.disposed) break;
          this.tick(0.05);
        }
      }
      if (this.onlineMatchId) {
        void onlineClient.syncServerClock(2);
        this.onlineSyncBusy = false;
        void this.syncOnlineMatchState();
      }
    }
  };

  private handleWindowFocus = (): void => {
    if (this.disposed || document.hidden) return;
    if (this.onlineMatchId && this.battleMode === 'tftMatch' && this.matchResult === 'playing') {
      void onlineClient.syncServerClock(1);
      this.scheduleRealtimeSync();
    }
  };

  private handleWebglContextLost = (e: Event): void => {
    e.preventDefault();
    this.webglContextLost = true;
    this.pushLog('⚠️ 检测到移动端浏览器回收了 WebGL 渲染上下文，正在尝试自动恢复…');
    this.emitHudSnapshot();
  };

  private handleWebglContextRestored = (): void => {
    this.webglContextLost = false;
    try {
      this.scene.clearColor = new Color4(0.025, 0.055, 0.115, 1);
      this.scene.resetCachedMaterial();
      this.handleResize();
    if (!this.disposed) this.emitHudSnapshot();
      this.setOwnArenaVisibility(this.scoutTargetId === null);
    } catch {
      // ignore transient restore errors
    }
    this.pushLog('✅ WebGL 3D 渲染上下文已自动恢复！');
    this.emitHudSnapshot();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  public dispose(): void {
    this.disposed = true;
    this.stopOnlineMatchSync();
    this.stopSpectateLoop(true);
    this.cleanupCanonicalRedPvp();
    this.clearScoutUnits();
    this.clearPvpMirrorUnits();
    this.scoutVfx.clearAll();
    for (const vl of this.visitorLegends.values()) vl.dispose();
    this.visitorLegends.clear();
    window.removeEventListener('keydown', this.handleArrowKeyDown);
    window.removeEventListener('keyup', this.handleArrowKeyUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientationChange);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('focus', this.handleWindowFocus);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('touchstart', this.handlePinchTouchStart);
    this.canvas.removeEventListener('touchmove', this.handlePinchTouchMove);
    this.canvas.removeEventListener('touchend', this.handlePinchTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.handlePinchTouchEnd);
    this.canvas.removeEventListener('webglcontextlost', this.handleWebglContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleWebglContextRestored);
    // Automatically fly any remaining uncollected ground gold coins into the Little Legend on entering Prep (orbs remain!)
    this.lootOrbs.magnetizeAllGroundCoins();
    this.vfx.clearAll();
    this.sound.dispose();
    this.lootOrbs.clearAll();
    this.carousel.stopAndCleanup();
    this.lobbySanctuary.dispose();
    this.littleLegend.dispose();
    this.opponentLittleLegend.dispose();
    this.scoutLegend.dispose();
    for (const u of this.units) {
      u.view.dispose();
    }
    this.scene.dispose();
    this.engine.dispose();
  }
}
