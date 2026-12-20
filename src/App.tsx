import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ArenaThemeId } from './game/ArenaBuilder';
import { CombatEngine } from './game/CombatEngine';
import { BOT_DIFFICULTY_MAP } from './shared/core/botBrain';
import { equipItemOnUnit } from './shared/core/itemSystem';
import { computeLiveSkillNumbers } from './shared/core/statCalculator';
import { BUYABLE_CHAMPIONS, UNIT_CONFIG_MAP } from './game/units';
import { combineComponents, getUnitEffectiveTraits, ITEM_DEFINITIONS, type ItemId } from './shared/data/items';
import {
  formatItemStatChips,
  getComponentCraftOutcomes,
  getEmblemRecipeForTrait,
  getLevelUpOddsDiff,
  getNextRoundPreview,
} from './shared/data/itemRecipeHelpers';
import { getBaseRoundIncome, getSellValue, getStreakBonusGold, SHOP_ODDS_BY_LEVEL } from './shared/data/shopOdds';
import {
  computeBenchDeploySynergyDiff,
  evaluateSynergies,
  TRAIT_DEFINITIONS,
  type TraitId,
} from './shared/data/synergies';
import { onlineClient, type MatchmakingStatus, type PlayerAccount } from './services/onlineClient';
import { isFullscreenActive, toggleGameFullscreen } from './services/fullscreenHelper';
import { LobbyOverlay } from './ui/LobbyOverlay';
import { LobbyFlowOverlay, type AppScreen } from './ui/LobbyFlowOverlay';
import {
  InMatchChatDrawer,
  RichEmoteDrawer,
  TftHeroInspectorCard,
  TftPopulationCrestSvg,
} from './ui/InMatchPanels';
import { AuthPortalModal, type AuthTabMode } from './ui/AuthPortalModal';
import { ProfileCenterModal, type ProfileTab } from './ui/ProfileCenterModal';
import { AugmentEmblemSvg } from './ui/AugmentEmblemSvg';
import { ChampionCardArt, getChampionArtUrls, preloadAllChampionArt } from './ui/ChampionCardArt';
import { warmLoadingCardsAndHudIcons } from './services/assetPreloader';
import {
  ChampionDuplicatorIconArt,
  LesserChampionDuplicatorIconArt,
  ItemIconArt,
  ItemReforgerIconArt,
  MagneticRemoverIconArt,
  preloadAllItemIcons,
} from './ui/ItemIconArt';
import { preloadSeatPortraits } from './ui/TftVectors';
import { GameIcon, TraitVectorIcon } from './ui/GameVectorIcons';
import { AugmentPickerModal, ItemRecipeModal } from './ui/TftExtrasModal';
import {
  AnvilPickerModal,
  ChampionCompendiumModal,
  GameSettingsModal,
  PortalPickerModal,
  TeamPlannerModal,
} from './ui/MatchToolsModals';
import { MatchSummaryModal } from './ui/MatchSummaryModal';
import { AUGMENT_DEFINITIONS, type AugmentId } from './shared/data/augments';
import { STARLIGHT_PORTALS } from './shared/data/liveOpsCatalog';
import {
  LITTLE_LEGEND_MAP,
  loadSavedLittleLegendId,
  type LittleLegendSpeciesId,
} from './shared/data/littleLegends';
import type { AudioSettingsState } from './game/SoundSystem';
import type { DamageNumberEvent, HudSnapshot, LobbyPlayerSummary, UnitConfig } from './game/types';

type ScreenDamagePop = DamageNumberEvent & { screenX: number; screenY: number };

const INITIAL_HUD: HudSnapshot = {
  phase: 'prep',
  stageLabel: '1-2 野怪热身 · 暗影斥候',
  timerSeconds: 15,
  speedMultiplier: 1,
  quality: 'high',
  fps: 60,
  cameraRadius: 27.0,
  cameraFovDeg: 32.1,
  cameraSpanWidth: 28.4,
  littleLegendId: loadSavedLittleLegendId(),
  units: [],
  selectedUnitUid: null,
  combatLog: ['欢迎来到《金卜卜 · 星穹弈境》！选择匹配模式或排位赛即可开启对局！'],
  modelSources: {},
  tft: {
    enabled: true,
    hp: 100,
    maxHp: 100,
    gold: 3,
    interest: 0,
    streak: 0,
    level: 1,
    xp: 0,
    xpToNext: 2,
    boardCount: 1,
    maxBoardCount: 1,
    benchCount: 0,
    shopLocked: false,
    freeRerollsRemaining: 0,
    shopOdds: [100, 0, 0, 0, 0],
    shop: [],
    itemInventory: [],
    selectedItemIndex: null,
    synergies: [],
    roundIndex: 0,
    roundTitle: '野怪热身 · 暗影斥候',
    roundKind: 'pve',
    phaseMaxSeconds: 15,
    overtimeActive: false,
    scheduledOpponentName: null,
    scheduledOpponentIsGhost: false,
    stageTracker: [],
    startingHeroName: null,
    draggingSell: null,
    ownedAugments: [],
    pendingAugmentTier: null,
    pendingAugmentChoices: null,
    magneticRemovers: 1,
    magneticRemoverArmed: false,
    itemReforgers: 1,
    championDuplicators: 0,
    lesserDuplicators: 1,
    armedConsumable: null,
    pendingAnvil: null,
    pendingPortals: null,
    activePortalId: null,
    threeStarBanner: null,
    lastRoundReport: [],
    possibleNextOpponents: [],
    itemBenchCap: 10,
    scoutedSynergies: null,
    scoutedAugments: null,
    legendEmoteBubble: null,
    opponentEmoteBubble: null,
    damageBreakdown: { physical: 0, magic: 0, trueDmg: 0 },
    ascensionTriggered: false,
    roundBanner: null,
    matchResult: 'playing',
    finalPlacement: null,
    eloDelta: null,
    uncollectedOrbs: 0,
    uncollectedChampionOrbs: 0,
    tacticianHitFlash: false,
    webglContextLost: false,
    onlineStageSyncWaiting: null,
    multiHumanLockstep: false,
    spectating: false,
    spectatedPlayerId: null,
    spectatedPlayerName: null,
    spectatorCount: 0,
    opponentLegendHud: null,
    carouselActive: false,
    carouselReleased: false,
    carouselReleaseCountdown: 0,
    carouselRemaining: 0,
    carouselSlots: [],
    lobbyPlayers: [],
  },
};

const RECOMMENDED_ITEMS_BY_ROLE: Record<string, ItemId[]> = {
  tank: ['warmogs_armor', 'bramble_vest', 'dragons_claw'],
  warrior: ['bloodthirster', 'titans_resolve', 'steraks_gage'],
  assassin: ['infinity_edge', 'edge_of_night', 'hand_of_justice'],
  marksman: ['guinsoos_rageblade', 'infinity_edge', 'last_whisper'],
  mage: ['spear_of_shojin', 'jeweled_gauntlet', 'rabadons_deathcap'],
  support: ['blue_buff', 'redemption', 'morellonomicon'],
};

const PHASE_LABELS: Record<HudSnapshot['phase'], { text: string; cls: string }> = {
  prep: { text: '备战', cls: 'phase-prep' },
  combat: { text: '战斗', cls: 'phase-combat' },
  victory: { text: '胜利', cls: 'phase-victory' },
  defeat: { text: '惜败', cls: 'phase-defeat' },
};

const DamagePopLayer = React.memo(function DamagePopLayer({
  sinkRef,
}: {
  sinkRef: React.MutableRefObject<((evt: ScreenDamagePop) => void) | null>;
}) {
  const [pops, setPops] = useState<Array<ScreenDamagePop & { expiresAt: number }>>([]);

  useEffect(() => {
    sinkRef.current = (evt) => {
      const expiresAt = performance.now() + 940;
      setPops((prev) => [...prev.slice(-15), { ...evt, expiresAt }]);
    };
    const cleanup = window.setInterval(() => {
      const now = performance.now();
      setPops((prev) => {
        if (prev.length === 0) return prev;
        const next = prev.filter((p) => p.expiresAt > now);
        return next.length === prev.length ? prev : next;
      });
    }, 140);
    return () => {
      sinkRef.current = null;
      window.clearInterval(cleanup);
    };
  }, [sinkRef]);

  return (
    <>
      {pops.map((d) => {
        const sign = d.kind === 'heal' || d.kind === 'shield' ? '+' : '-';
        return (
          <div
            key={d.id}
            className={`damage-pop damage-${d.kind}`}
            style={{
              left: 0,
              top: 0,
              transform: `translate3d(${Math.round(d.screenX)}px, ${Math.round(d.screenY)}px, 0)`,
            }}
          >
            {d.label ? `${d.label}` : ''}
            {d.amount > 0 ? ` ${sign}${d.amount}` : ''}
            {d.kind === 'crit' ? '!' : ''}
          </div>
        );
      })}
    </>
  );
});

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);

  const [appScreen, setAppScreen] = useState<AppScreen>('lobby');
  const [matchEnteredFromRoom, setMatchEnteredFromRoom] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const damagePopSinkRef = useRef<((evt: ScreenDamagePop) => void) | null>(null);
  const pendingHudRef = useRef<HudSnapshot | null>(null);
  const hudRafRef = useRef<number>(0);
  const [skillBanner, setSkillBanner] = useState<{ id: number; text: string } | null>(null);
  const [muted, setMuted] = useState(false);
  const [lobbyOpen, setLobbyOpen] = useState(false);
  const [lobbyModalTab, setLobbyModalTab] = useState<'play' | 'rooms' | 'ranked' | 'account'>('play');
  const [account, setAccount] = useState<PlayerAccount>(onlineClient.account);
  const [restoredQueueStatus, setRestoredQueueStatus] = useState<MatchmakingStatus | null>(null);
  const [restoredRoomCode, setRestoredRoomCode] = useState<string | null>(null);
  const [scoutedPlayer, setScoutedPlayer] = useState<LobbyPlayerSummary | null>(null);
  useEffect(() => {
    if (!hud.tft.spectatedPlayerId && !hud.tft.spectating) {
      setScoutedPlayer(null);
    }
  }, [hud.tft.spectatedPlayerId, hud.tft.spectating]);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [dpsOpen, setDpsOpen] = useState(false);
  const [dpsTab, setDpsTab] = useState<'damage' | 'taken' | 'heal'>('damage');
  const [dpsScope, setDpsScope] = useState<'current' | 'last'>('current');
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [compendiumOpen, setCompendiumOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'settings' | 'hotkeys'>('settings');
  const [plannedChampionIds, setPlannedChampionIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('jinbubu_team_planner_v1');
      if (raw) return JSON.parse(raw) as string[];
    } catch {
      // ignore
    }
    return [];
  });
  const [audioSettings, setAudioSettings] = useState<AudioSettingsState>({
    muted: false,
    masterVolume: 0.72,
    bgmEnabled: true,
    voiceEnabled: true,
  });
  const [surrenderConfirmOpen, setSurrenderConfirmOpen] = useState(false);
  const [settlementConfirmed, setSettlementConfirmed] = useState(false);
  const [hoveredTraitId, setHoveredTraitId] = useState<TraitId | null>(null);
  const [pinnedTraitId, setPinnedTraitId] = useState<TraitId | null>(null);
  const [hoveredTraitChampId, setHoveredTraitChampId] = useState<string | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<
    ItemId | 'magnetic_remover' | 'item_reforger' | 'champion_duplicator' | 'lesser_champion_duplicator' | null
  >(null);
  const [hoveredItemAnchor, setHoveredItemAnchor] = useState<{ left: number; top: number } | null>(null);
  const [xpOddsHover, setXpOddsHover] = useState(false);
  const [hoveredAugId, setHoveredAugId] = useState<AugmentId | null>(null);
  const [shopPreviewCard, setShopPreviewCard] = useState<{
    slotIndex: number;
    configId: string;
    cost: number;
  } | null>(null);
  const [econTooltipOpen, setEconTooltipOpen] = useState(false);
  const [oddsTableOpen, setOddsTableOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthTabMode>('login');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<ProfileTab>('profile');
  const [isFullscreen, setIsFullscreen] = useState(() => isFullscreenActive());
  const [iosFullscreenGuideOpen, setIosFullscreenGuideOpen] = useState(false);
  const [shopCollapsed, setShopCollapsed] = useState(false);
  const [leftRailTab, setLeftRailTab] = useState<'traits' | 'items'>('items');
  const [mobileForgeOpen, setMobileForgeOpen] = useState(false);
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [portalDetailOpen, setPortalDetailOpen] = useState(false);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [inMatchChatOpen, setInMatchChatOpen] = useState(false);
  const [topLeftToolsExpanded, setTopLeftToolsExpanded] = useState(false);

  // Universal click-outside dismissal for ALL in-match popups/drawers (emote, chat, menu, econ, portal, item/trait tooltips)
  useEffect(() => {
    const onOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (emoteWheelOpen && !target.closest('.rich-emote-drawer, .tft-emote-btn, .tft-top-left-controls')) {
        setEmoteWheelOpen(false);
      }
      if (
        inMatchChatOpen &&
        !target.closest(
          '.in-match-chat-drawer, .inmatch-chat-drawer, .imc-drawer, .imc-quick-col, .imc-input-row, .tft-emote-circle-btn, .tft-chat-btn',
        )
      ) {
        setInMatchChatOpen(false);
      }
      if (topMenuOpen && !target.closest('.top-hud-menu-wrap')) {
        setTopMenuOpen(false);
      }
      if (econTooltipOpen && !target.closest('.dock-right-medallions, .tft-econ-popover, .tmo-gold-orb')) {
        setEconTooltipOpen(false);
      }
      if (portalDetailOpen && !target.closest('.top-portal-wrap')) {
        setPortalDetailOpen(false);
      }
      if (oddsTableOpen && !target.closest('.shop-odds-modal, .shop-odds-btn, .odds-pill-wrap')) {
        setOddsTableOpen(false);
      }
      if (
        !shopCollapsed &&
        (window.innerWidth <= 1024 || window.innerHeight <= 560) &&
        !target.closest(
          '.tft-shop-tray, .dock-right-medallions, .dock-left-medallion, .tft-econ-popover, .shop-odds-matrix-popover, .tft-minimized-orbs, .orb-pickup-pill',
        )
      ) {
        setShopCollapsed(true);
      }
      if (pinnedTraitId && !target.closest('.trait-pill, .tft-trait-tooltip, .ttt-champ-detail-pop')) {
        setPinnedTraitId(null);
        setHoveredTraitChampId(null);
      }
      if (hoveredItemId && !target.closest('.forge-slot, .tft-item-tooltip')) {
        setHoveredItemId(null);
      }
    };
    window.addEventListener('pointerdown', onOutsidePointerDown, true);
    return () => window.removeEventListener('pointerdown', onOutsidePointerDown, true);
  }, [
    emoteWheelOpen,
    inMatchChatOpen,
    topMenuOpen,
    econTooltipOpen,
    portalDetailOpen,
    oddsTableOpen,
    shopCollapsed,
    pinnedTraitId,
    hoveredItemId,
  ]);
  const [bugFeedbackOpen, setBugFeedbackOpen] = useState(false);
  const [bugFeedbackText, setBugFeedbackText] = useState('');
  const [bugFeedbackBusy, setBugFeedbackBusy] = useState(false);
  const [starUpToasts, setStarUpToasts] = useState<
    Array<{ id: string; playerId: string; configId: string; heroName: string; star: 2 | 3; cost: number }>
  >([]);
  const prevStarSnapshotRef = useRef<Map<string, Map<string, number>>>(new Map());
  const starUpInitializedRef = useRef(false);
  const [tftPrefs, setTftPrefs] = useState<{
    autoOpenShopOnPrep: boolean;
    combatReplayAfterFight: boolean;
    hapticEnabled: boolean;
    uiScale: number;
    fpsCap: 30 | 60 | 0;
    performanceMode: boolean;
    powerSaverMode: boolean;
    arenaTheme: ArenaThemeId;
    hideMyName: boolean;
    hideOtherNames: boolean;
    hideIdentity: boolean;
    chatBlacklist: string[];
  }>(() => {
    try {
      const raw = localStorage.getItem('jinbubu_tft_prefs_v1');
      if (raw) {
        return {
          autoOpenShopOnPrep: true,
          combatReplayAfterFight: false,
          hapticEnabled: true,
          uiScale: 100,
          fpsCap: 60,
          performanceMode: false,
          powerSaverMode: false,
          arenaTheme: 'starlight',
          hideMyName: false,
          hideOtherNames: false,
          hideIdentity: false,
          chatBlacklist: [],
          ...JSON.parse(raw),
        };
      }
    } catch {
      // ignore
    }
    return {
      autoOpenShopOnPrep: true,
      combatReplayAfterFight: false,
      hapticEnabled: true,
      uiScale: 100,
      fpsCap: 60,
      performanceMode: false,
      powerSaverMode: false,
      arenaTheme: 'starlight',
      hideMyName: false,
      hideOtherNames: false,
      hideIdentity: false,
      chatBlacklist: [],
    };
  });
  const updateTftPrefs = useCallback(
    (patch: Partial<typeof tftPrefs>) => {
      setTftPrefs((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem('jinbubu_tft_prefs_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [],
  );
  const [matchNetPing, setMatchNetPing] = useState<{ online: boolean; pingMs: number; quality: 'good' | 'fair' | 'poor' | 'offline' }>({
    online: true,
    pingMs: 24,
    quality: 'good',
  });
  const [isMobileLandscape, setIsMobileLandscape] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(max-height: 560px), (max-width: 1024px)').matches;
  });
  const [portalWarpActive, setPortalWarpActive] = useState(false);
  const prevCarouselActiveRef = useRef(false);
  const [pointerItemDrag, setPointerItemDrag] = useState<{
    pointerId?: number;
    index: number;
    itemId: ItemId | 'magnetic_remover' | 'item_reforger' | 'champion_duplicator' | 'lesser_champion_duplicator';
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    moved: boolean;
    hoverSlotIdx: number | null;
    hoverHero: {
      uid: string;
      configId: string;
      name: string;
      star: 1 | 2 | 3;
      items: ItemId[];
      cannotEquipItems?: boolean;
    } | null;
  } | null>(null);
  const pointerItemDragRef = useRef(pointerItemDrag);
  pointerItemDragRef.current = pointerItemDrag;
  const tftInventoryRef = useRef<ItemId[]>([]);
  tftInventoryRef.current = hud.tft.itemInventory;
  const recordedResultRef = useRef<string | null>(null);
  const prevSelectedUidRef = useRef<string | null>(null);

  // Universal Pointer-Event Drag-and-Drop for Items:
  // Supports BOTH (1) Drag component onto another component in Bench to craft directly,
  // AND (2) Drag any item directly onto a specific 3D Hero on the Board or Bench to equip/craft!
  const [isTouchOrTabletDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const ua = navigator.userAgent || '';
    const isIpadDesktopUa = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
    return coarse || isIpadDesktopUa || /iPad|iPhone|iPod|Android|Tablet/i.test(ua);
  });

  useEffect(() => {
    if (account.equippedArenaId) {
      engineRef.current?.setArenaTheme(account.equippedArenaId as ArenaThemeId);
    }
  }, [account.equippedArenaId]);

  useEffect(() => {
    if (!hoveredItemId) return;
    const onGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.tft-item-tooltip, .forge-slot, .hero-bis-chip, .equipped-pill')) return;
      setHoveredItemId(null);
    };
    window.addEventListener('pointerdown', onGlobalPointerDown, true);
    return () => window.removeEventListener('pointerdown', onGlobalPointerDown, true);
  }, [hoveredItemId]);

  useEffect(() => {
    if (!pinnedTraitId && !hoveredTraitId) return;
    const onGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.tft-trait-tooltip, .hex-trait-row')) return;
      setPinnedTraitId(null);
      setHoveredTraitId(null);
      setHoveredTraitChampId(null);
    };
    window.addEventListener('pointerdown', onGlobalPointerDown, true);
    return () => window.removeEventListener('pointerdown', onGlobalPointerDown, true);
  }, [pinnedTraitId, hoveredTraitId]);

  useEffect(() => {
    if (!hoveredAugId) return;
    const onGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.tft-aug-tooltip, .hex-aug-slot')) return;
      setHoveredAugId(null);
    };
    window.addEventListener('pointerdown', onGlobalPointerDown, true);
    return () => window.removeEventListener('pointerdown', onGlobalPointerDown, true);
  }, [hoveredAugId]);

  useEffect(() => {
    if (!topMenuOpen) return;
    const onGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.top-hud-menu-wrap')) return;
      setTopMenuOpen(false);
    };
    window.addEventListener('pointerdown', onGlobalPointerDown, true);
    return () => window.removeEventListener('pointerdown', onGlobalPointerDown, true);
  }, [topMenuOpen]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = pointerItemDragRef.current;
      if (!drag) return;
      if (drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      const moved = drag.moved || dist >= 6;
      if (!moved) return;

      // 1. Check if cursor is over another Item Bench slot
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      let hoverSlotIdx: number | null = null;
      for (const el of els) {
        const attr = (el as HTMLElement).dataset?.itemSlotIdx;
        if (attr !== undefined) {
          const parsed = Number(attr);
          if (!Number.isNaN(parsed) && parsed !== drag.index) {
            hoverSlotIdx = parsed;
            break;
          }
        }
      }

      // 2. If not over an Item slot, hit-test 3D Player Heroes on Board & Bench!
      const hoverHero =
        hoverSlotIdx === null
          ? engineRef.current?.pickPlayerUnitAtClientPos(e.clientX, e.clientY) ?? null
          : null;
      engineRef.current?.highlightDragEquipTarget(hoverHero?.uid ?? null);

      if (moved) {
        setHoveredItemId(null);
      }
      setPointerItemDrag({
        ...drag,
        curX: e.clientX,
        curY: e.clientY,
        moved: true,
        hoverSlotIdx,
        hoverHero,
      });
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = pointerItemDragRef.current;
      if (!drag) return;
      if (drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
      engineRef.current?.highlightDragEquipTarget(null);
      setPointerItemDrag(null);

      if (!drag.moved) {
        setHoveredItemId((prev) => (prev === drag.itemId ? null : drag.itemId));
        if (drag.itemId === 'magnetic_remover') {
          engineRef.current?.toggleConsumable('remover');
        } else if (drag.itemId === 'item_reforger') {
          engineRef.current?.toggleConsumable('reforger');
        } else if (drag.itemId === 'champion_duplicator') {
          engineRef.current?.toggleConsumable('duplicator');
        } else if (drag.itemId === 'lesser_champion_duplicator') {
          engineRef.current?.toggleConsumable('lesser_duplicator');
        } else {
          engineRef.current?.selectInventoryItem(drag.index);
        }
        return;
      }

      setHoveredItemId(null);

      if (drag.itemId === 'magnetic_remover') {
        if (drag.hoverHero) {
          engineRef.current?.useMagneticRemoverOnUnit(drag.hoverHero.uid);
        }
        return;
      }
      if (drag.itemId === 'item_reforger') {
        if (drag.hoverHero) {
          engineRef.current?.useItemReforgerOnUnit(drag.hoverHero.uid);
        }
        return;
      }
      if (drag.itemId === 'champion_duplicator') {
        if (drag.hoverHero) {
          void engineRef.current?.useChampionDuplicatorOnUnit(drag.hoverHero.uid, false);
        }
        return;
      }
      if (drag.itemId === 'lesser_champion_duplicator') {
        if (drag.hoverHero) {
          void engineRef.current?.useChampionDuplicatorOnUnit(drag.hoverHero.uid, true);
        }
        return;
      }

      if (drag.hoverSlotIdx !== null) {
        engineRef.current?.combineInventoryItems(drag.index, drag.hoverSlotIdx);
      } else if (drag.hoverHero) {
        engineRef.current?.equipInventoryItemOnUnit(drag.index, drag.hoverHero.uid);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  // Authentic 《星穹弈境 / 星穹弈境》 PC Hotkeys:
  // E = Sell, W = Deploy/Recall Bench<->Board, D = Reroll, F = Buy XP, Space = Recenter Camera
  useEffect(() => {
    if (!econTooltipOpen && !xpOddsHover) return;
    const onGlobalPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.gold-medallion-wrap') || target?.closest('.dock-left-orb-wrap')) return;
      setEconTooltipOpen(false);
      setXpOddsHover(false);
    };
    window.addEventListener('pointerdown', onGlobalPointerDown);
    return () => window.removeEventListener('pointerdown', onGlobalPointerDown);
  }, [econTooltipOpen, xpOddsHover]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      // Global ESC handler works in both Lobby and Match AND even when a search input/textarea is focused!
      if (key === 'escape') {
        const active = document.activeElement as HTMLElement | null;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
          active.blur();
        }
        engineRef.current?.cancelArmedConsumable();
        engineRef.current?.selectInventoryItem(null);
        setShopPreviewCard(null);
        setOddsTableOpen(false);
        setXpOddsHover(false);
        setEconTooltipOpen(false);
        setEmoteWheelOpen(false);
        setPlannerOpen(false);
        setRecipeOpen(false);
        setCompendiumOpen(false);
        setSettingsOpen(false);
        setTopMenuOpen(false);
        setInMatchChatOpen(false);
        setSurrenderConfirmOpen(false);
        setBugFeedbackOpen(false);
        setPinnedTraitId(null);
        setHoveredTraitId(null);
        setScoutedPlayer(null);
        return;
      }
      if (appScreen !== 'match' || lobbyOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (key === 'enter') {
        e.preventDefault();
        setInMatchChatOpen((v) => !v);
        return;
      }
      if (e.altKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        const slotIdx = Number(e.key) - 1;
        void engineRef.current?.buyShopSlot(slotIdx);
        return;
      }
      if (key === 'e') {
        engineRef.current?.sellHoveredOrSelectedUnit();
      } else if (key === 'w') {
        engineRef.current?.toggleDeployHoveredOrSelectedUnit();
      } else if (key === 'd') {
        engineRef.current?.rerollShop();
      } else if (key === 'f') {
        if (e.shiftKey) {
          engineRef.current?.buyXpToNextLevel();
        } else {
          engineRef.current?.buyPlayerXp();
        }
      } else if (key === 'm') {
        engineRef.current?.mirrorBoardFormation();
      } else if (key === 'a') {
        engineRef.current?.autoArrangePlayerBoard();
      } else if (key === 'b') {
        engineRef.current?.sortPlayerBench();
      } else if (key === 'l') {
        engineRef.current?.toggleShopLock();
      } else if (key === 's') {
        setShopCollapsed((v) => !v);
      } else if (key === 'h' || e.key === '?') {
        setSettingsInitialTab('hotkeys');
        setSettingsOpen((v) => !v);
      } else if (key === 'g') {
        setEmoteWheelOpen((v) => !v);
      } else if (key === 't') {
        setPlannerOpen((v) => !v);
      } else if (key === 'c') {
        setDpsOpen((v) => !v);
      } else if (key === 'v') {
        setLeftRailTab((prev) => {
          const next = prev === 'traits' ? 'items' : 'traits';
          if (next === 'traits') {
            setMobileForgeOpen(false);
            engineRef.current?.selectInventoryItem(null);
            engineRef.current?.cancelArmedConsumable();
          } else {
            setPinnedTraitId(null);
            setHoveredTraitId(null);
          }
          return next;
        });
      } else if (key === 'q' || (!e.altKey && e.key === '1')) {
        engineRef.current?.cycleScoutTarget(-1);
      } else if (key === 'r' || e.key === 'Tab' || (!e.altKey && e.key === '3')) {
        if (e.key === 'Tab') e.preventDefault();
        engineRef.current?.cycleScoutTarget(1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setScoutedPlayer(null);
        setPinnedTraitId(null);
        void engineRef.current?.setScoutTarget(null);
        engineRef.current?.recenterCamera();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appScreen, lobbyOpen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new CombatEngine(canvas, {
      onHudUpdate: (snapshot) => {
        pendingHudRef.current = snapshot;
        if (!hudRafRef.current) {
          hudRafRef.current = window.requestAnimationFrame(() => {
            hudRafRef.current = 0;
            if (pendingHudRef.current) {
              setHud(pendingHudRef.current);
              pendingHudRef.current = null;
            }
          });
        }
      },
      onDamageNumber: (evt) => {
        damagePopSinkRef.current?.(evt);
      },
      onSkillBanner: () => {
        // Global in-match top banners disabled for clean, uncluttered battlefield UI
      },
      onQuestEvent: (questId, delta = 1) => {
        void onlineClient.reportQuestProgress(questId, delta).then((acc) => {
          if (acc) setAccount({ ...acc });
        });
      },
      onMatchTelemetry: (report) => {
        onlineClient.submitMatchTelemetry(report);
      },
    });

    engineRef.current = engine;
    const initAudio = engine.getAudioSettings();
    setAudioSettings(initAudio);
    setMuted(initAudio.muted);
    preloadAllItemIcons();
    preloadSeatPortraits();
    preloadAllChampionArt();
    engine.setPlayerProfile(onlineClient.account.displayName, onlineClient.account.elo, onlineClient.account.id);
    const savedArena = (() => {
      try {
        const stored = localStorage.getItem('jinbubu_equipped_arena');
        if (stored) return stored as ArenaThemeId;
      } catch {
        // ignore
      }
      return (onlineClient.account.equippedArenaId as ArenaThemeId) || 'starlight';
    })();
    engine.setArenaTheme(savedArena);
    const applyAccountAndRecoverSession = async (synced: PlayerAccount) => {
      setAccount(synced);
      engine.setPlayerProfile(synced.displayName, synced.elo, synced.id);
      engine.setEquippedSkins(synced.equippedSkins);
      if (synced.equippedArenaId) {
        engine.setArenaTheme(synced.equippedArenaId as ArenaThemeId);
        try {
          localStorage.setItem('jinbubu_equipped_arena', synced.equippedArenaId);
        } catch {
          // ignore
        }
      }
      if (synced.littleLegendId && LITTLE_LEGEND_MAP[synced.littleLegendId as LittleLegendSpeciesId]) {
        engine.setLittleLegendSpecies(synced.littleLegendId as LittleLegendSpeciesId, true, synced.littleLegendStar);
      }
      const active = await onlineClient.fetchActiveSessionState();
      if (!active || engineRef.current !== engine) return;
      if (active.activeMatch) {
        preloadAllChampionArt();
        setMatchEnteredFromRoom(Boolean(active.activeRoom));
        setAppScreen('match');
        setInspectorOpen(false);
        await engine.reconnectToLiveMatch(active.activeMatch);
      } else if (active.activeMatchmaking) {
        setRestoredQueueStatus(active.activeMatchmaking);
      } else if (active.activeRoom) {
        setRestoredRoomCode(active.activeRoom.roomCode);
        setAppScreen('room');
      }
    };

    void engine.initUnits();
    void onlineClient.syncSession().then((synced) => {
      void applyAccountAndRecoverSession(synced ?? onlineClient.account);
    });
    void onlineClient.fetchLiveOpsConfig().then((cfg) => {
      engine.setBoardCameraOrbitAllowed(Boolean(cfg?.allowBoardCameraOrbit));
      engine.setKeepCombatCorpses(Boolean(cfg?.keepCombatCorpses));
    });
    const liveOpsPoll = window.setInterval(() => {
      void onlineClient.fetchLiveOpsConfig().then((cfg) => {
        if (cfg) {
          engine.setBoardCameraOrbitAllowed(Boolean(cfg.allowBoardCameraOrbit));
          engine.setKeepCombatCorpses(Boolean(cfg.keepCombatCorpses));
        }
      });
    }, 15_000);

    return () => {
      window.clearInterval(liveOpsPoll);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Track mobile landscape viewport & auto-hide shop when combat starts / auto-show when prep starts!
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-height: 560px), (max-width: 1024px)');
    const sync = () => setIsMobileLandscape(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    window.addEventListener('resize', sync);
    return () => {
      mq.removeEventListener?.('change', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  useEffect(() => {
    if (appScreen !== 'match') return;
    if (hud.phase === 'combat') {
      if (isMobileLandscape) setShopCollapsed(true);
    } else if (hud.phase === 'prep') {
      if (tftPrefs.autoOpenShopOnPrep) {
        setShopCollapsed(false);
      }
    }
  }, [appScreen, isMobileLandscape, hud.phase, tftPrefs.autoOpenShopOnPrep]);

  // Apply UI Scale preference (80%..120%) to CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty('--hud-scale', String((tftPrefs.uiScale || 100) / 100));
  }, [tftPrefs.uiScale]);

  // Respect player's manual Battle Report (战报) vs Standings (排行) selection across combat & spectate!

  // Live in-match network RTT monitor (shows green/yellow/red ping indicator & offline warning)
  useEffect(() => {
    if (appScreen !== 'match') return;
    let alive = true;
    let busy = false;
    const probe = async () => {
      if (busy) return;
      busy = true;
      try {
        const res = await onlineClient.measureNetworkHealth();
        if (alive) setMatchNetPing({ online: res.online, pingMs: res.pingMs, quality: res.quality });
      } finally {
        busy = false;
      }
    };
    void probe();
    const t = window.setInterval(() => void probe(), 8000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [appScreen]);

  // Trigger cinematic Starlight Portal Warp transition animation when returning from Carousel to Chessboard!
  useEffect(() => {
    const wasCarousel = prevCarouselActiveRef.current;
    const isCarousel = hud.tft.carouselActive;
    if (wasCarousel && !isCarousel && appScreen === 'match') {
      setPortalWarpActive(true);
      const t = window.setTimeout(() => setPortalWarpActive(false), 950);
      prevCarouselActiveRef.current = isCarousel;
      return () => window.clearTimeout(t);
    }
    prevCarouselActiveRef.current = isCarousel;
  }, [hud.tft.carouselActive, appScreen]);

  // Detect any player (human or bot) upgrading a champion to 2★ / 3★ and trigger TFT Mobile slide-out drawer toast (2.2s)!
  useEffect(() => {
    if (appScreen !== 'match' || !hud.tft.enabled) {
      prevStarSnapshotRef.current.clear();
      starUpInitializedRef.current = false;
      setStarUpToasts([]);
      return;
    }
    const isScoutingOther = Boolean(hud.tft.spectatedPlayerId);
    const nextSnapshot = new Map<string, Map<string, number>>();
    const newlyUpgraded: Array<{ id: string; playerId: string; configId: string; heroName: string; star: 2 | 3; cost: number }> = [];
    for (const p of hud.tft.lobbyPlayers) {
      const counts = new Map<string, number>();
      // When scouting another player's board, `hud.units` temporarily holds the scouted board (and PvE creeps),
      // so preserve the local human's previous snapshot instead of wiping & re-triggering false star-up toasts!
      if (p.isHuman && isScoutingOther) {
        const prevSelf = prevStarSnapshotRef.current.get(p.id);
        if (prevSelf) nextSnapshot.set(p.id, new Map(prevSelf));
        continue;
      }
      const sourceUnits = p.isHuman
        ? hud.units
            .filter((u) => {
              if (u.team !== 'player' || u.star < 2) return false;
              const cfg = UNIT_CONFIG_MAP[u.configId];
              return Boolean(cfg && cfg.cost > 0 && !u.configId.startsWith('creep') && !u.configId.startsWith('summon'));
            })
            .map((u) => ({ configId: u.configId, name: u.name, star: u.star as 2 | 3, cost: UNIT_CONFIG_MAP[u.configId]?.cost ?? 1 }))
        : (p.boardPreview ?? [])
            .filter((u) => {
              if (u.star < 2) return false;
              const cid = u.configId || '';
              if (cid.startsWith('creep') || cid.startsWith('summon')) return false;
              const cfg = cid ? UNIT_CONFIG_MAP[cid] : undefined;
              return (cfg ? cfg.cost : u.cost) > 0;
            })
            .map((u) => ({ configId: u.configId || '', name: u.name, star: u.star as 2 | 3, cost: u.cost }));
      for (const u of sourceUnits) {
        const key = `${u.configId || u.name}:${u.star}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      nextSnapshot.set(p.id, counts);
      if (starUpInitializedRef.current) {
        const prevMap = prevStarSnapshotRef.current.get(p.id);
        for (const [k, cnt] of counts.entries()) {
          const prevCnt = prevMap?.get(k) ?? 0;
          if (cnt > prevCnt) {
            const matched = sourceUnits.find((u) => `${u.configId || u.name}:${u.star}` === k);
            if (matched) {
              newlyUpgraded.push({
                id: `${p.id}_${k}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                playerId: p.id,
                configId: matched.configId,
                heroName: matched.name,
                star: matched.star,
                cost: matched.cost,
              });
            }
          }
        }
      }
    }
    prevStarSnapshotRef.current = nextSnapshot;
    const totalHydratedHighStar = [...nextSnapshot.values()].reduce((acc, m) => acc + m.size, 0);
    if (!starUpInitializedRef.current && hud.tft.lobbyPlayers.length > 0) {
      // Only lock baseline once real units are hydrated (or early Stage 1 rounds with 0 high-star units)
      if (totalHydratedHighStar > 0 || hud.tft.roundIndex <= 1) {
        starUpInitializedRef.current = true;
      }
      return;
    }
    // Suppress bulk hydration bursts on page reload / reconnect (4+ simultaneous star-ups in a single tick)
    if (newlyUpgraded.length >= 4) {
      return;
    }
    if (newlyUpgraded.length > 0) {
      setStarUpToasts((prev) => {
        // Keep latest toast per player so rows never stack awkwardly
        const byPlayer = new Map(prev.map((t) => [t.playerId, t]));
        for (const item of newlyUpgraded) byPlayer.set(item.playerId, item);
        return [...byPlayer.values()];
      });
      const ids = new Set(newlyUpgraded.map((x) => x.id));
      window.setTimeout(() => {
        setStarUpToasts((prev) => prev.filter((t) => !ids.has(t.id)));
      }, 2200);
    }
  }, [appScreen, hud.tft.enabled, hud.tft.lobbyPlayers, hud.units]);

  // Open floating Hero Inspector ONLY on intentional tap (clears automatically when dragging or tapping empty ground!)
  useEffect(() => {
    if (!hud.selectedUnitUid) {
      setInspectorOpen(false);
      prevSelectedUidRef.current = '__cleared__';
      return;
    }
    if (hud.selectedUnitUid !== prevSelectedUidRef.current) {
      if (prevSelectedUidRef.current !== null) {
        setInspectorOpen(true);
      }
      prevSelectedUidRef.current = hud.selectedUnitUid;
    }
  }, [hud.selectedUnitUid]);

  // Automatically record ranked Elo/LP when an 8-player match ends
  useEffect(() => {
    const res = hud.tft.matchResult;
    if (res === 'playing') {
      setSettlementConfirmed(false);
    }
    const placement = hud.tft.finalPlacement;
    if (res !== 'playing' && placement !== null) {
      const key = `${hud.tft.roundIndex}_${placement}_${res}`;
      if (recordedResultRef.current !== key) {
        recordedResultRef.current = key;
        const comp = hud.units
          .filter((u) => u.team === 'player' && !u.onBench && !u.summonKind)
          .map((u) => u.name);
        const matchMode = hud.tft.doubleJoyMode ? 'double_joy' : 'ranked';
        void onlineClient.recordRankedResult(placement, comp, matchMode).then((r) => {
          setAccount(r.account);
          engineRef.current?.setPlayerProfile(r.account.displayName, r.account.elo, r.account.id);
        });
      }
    } else if (res === 'playing') {
      recordedResultRef.current = null;
    }
  }, [hud.tft.matchResult, hud.tft.finalPlacement, hud.tft.roundIndex, hud.units]);

  // Sync Fullscreen state & unlock iOS AudioContext on first touch anywhere
  useEffect(() => {
    const syncFs = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    const res = await toggleGameFullscreen();
    setIsFullscreen(res.active);
    if (res.needsIosGuide) {
      setIosFullscreenGuideOpen(true);
    }
  };

  const handleTryLandscapeFullscreen = async () => {
    await handleToggleFullscreen();
  };

  const handleReturnToLobby = () => {
    setAppScreen('lobby');
    setScoutedPlayer(null);
    setInspectorOpen(false);
    engineRef.current?.enterLobbyShowcase();
  };

  const handleUpdatePlannedChampions = (next: string[]) => {
    setPlannedChampionIds(next);
    try {
      localStorage.setItem('jinbubu_team_planner_v1', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const phaseMeta = PHASE_LABELS[hud.phase];
  const selectedSnapshot = hud.units.find((u) => u.uid === hud.selectedUnitUid) ?? null;
  const selectedConfig: UnitConfig | null = selectedSnapshot
    ? UNIT_CONFIG_MAP[selectedSnapshot.configId] ?? null
    : null;

  const getMeterVal = (u: HudSnapshot['units'][number]) =>
    dpsTab === 'taken' ? u.damageTaken : dpsTab === 'heal' ? u.healingDone : u.damageDealt;
  const damageBoard = [...hud.units]
    .filter((u) => !u.onBench && getMeterVal(u) > 0)
    .sort((a, b) => getMeterVal(b) - getMeterVal(a))
    .slice(0, 6);
  const maxDamage = Math.max(1, ...damageBoard.map((u) => getMeterVal(u)));
  const activePortalDef = hud.tft.activePortalId
    ? STARLIGHT_PORTALS.find((p) => p.id === hud.tft.activePortalId) ?? null
    : null;
  const { tft } = hud;
  const timerRatio = Math.max(0, Math.min(100, (hud.timerSeconds / Math.max(1, tft.phaseMaxSeconds)) * 100));
  const isUrgentTimer = hud.phase === 'prep' && hud.timerSeconds > 0 && hud.timerSeconds <= 5;
  const isUrgent3s = hud.phase === 'prep' && hud.timerSeconds > 0 && hud.timerSeconds <= 3;

  useEffect(() => {
    onlineClient.setTelemetryContext({
      roundLabel: hud.stageLabel || tft.roundTitle,
      phase: hud.phase,
    });
  }, [hud.stageLabel, tft.roundTitle, hud.phase]);
  const scheduledOppPlayer = tft.lobbyPlayers.find((p) => p.isCurrentOpponent && !p.isHuman) ?? null;

  // Pure Forced-Landscape Mode: NEVER show a rotate-phone gate screen!
  // On mobile portrait viewports, immediately rotate #root 90deg clockwise into a true full-bleed landscape stage
  // (like a native landscape game app) and silently request hardware landscape lock on first touch when supported.
  useEffect(() => {
    const syncForcedLandscape = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobilePortrait = h > w && w <= 920;
      document.documentElement.classList.toggle('force-landscape-rot', isMobilePortrait);
    };
    syncForcedLandscape();
    window.addEventListener('resize', syncForcedLandscape);
    window.addEventListener('orientationchange', syncForcedLandscape);
    const trySilentOrientationLock = () => {
      const ori = (screen as Screen & { orientation?: { lock?: (mode: string) => Promise<void> } }).orientation;
      if (ori && typeof ori.lock === 'function') {
        ori.lock('landscape').catch(() => {});
      }
    };
    window.addEventListener('pointerdown', trySilentOrientationLock, { once: true, passive: true });
    return () => {
      window.removeEventListener('resize', syncForcedLandscape);
      window.removeEventListener('orientationchange', syncForcedLandscape);
      window.removeEventListener('pointerdown', trySilentOrientationLock);
      document.documentElement.classList.remove('force-landscape-rot');
    };
  }, []);

  // Circular XP progress calculation for the TFT bottom-left XP Medallion
  const xpCircumference = 2 * Math.PI * 33;
  const xpRatio = tft.xpToNext > 0 ? Math.min(1, tft.xp / tft.xpToNext) : 1;
  const xpDashOffset = xpCircumference * (1 - xpRatio);

  return (
    <div className="game-shell">
      <canvas ref={canvasRef} className="game-canvas" />

      {/* Default 3D Little Legend Lobby -> 8-Player Room -> 8-Card LoL/TFT Loading Screen */}
      <LobbyFlowOverlay
        screen={appScreen}
        account={account}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onSyncRoomLegends={(members, inRoom) => engineRef.current?.syncRoomLegends(members, inRoom)}
        onRoomChatSpeak={(senderId, isSelf, text) =>
          engineRef.current?.showRoomSpeechBubble(senderId, isSelf, text)
        }
        onAccountUpdated={(acc) => {
          setAccount(acc);
          engineRef.current?.setPlayerProfile(acc.displayName, acc.elo, acc.id);
        }}
        onLiveOpsConfigUpdated={(cfg) => {
          engineRef.current?.setBoardCameraOrbitAllowed(Boolean(cfg.allowBoardCameraOrbit));
          engineRef.current?.setKeepCombatCorpses(Boolean(cfg.keepCombatCorpses));
        }}
        onOpenAccountModal={(initialTab) => {
          setLobbyModalTab(initialTab ?? 'play');
          setLobbyOpen(true);
        }}
        onOpenAuthModal={(tab) => {
          setAuthModalTab(tab ?? 'login');
          setAuthModalOpen(true);
        }}
        onOpenProfileModal={(tab) => {
          setProfileModalTab(tab ?? 'profile');
          setProfileModalOpen(true);
        }}
        onOpenCompendium={() => setCompendiumOpen(true)}
        onOpenArmory={() => setRecipeOpen(true)}
        onCreateRoom={() => setAppScreen('room')}
        onReturnToLobby={handleReturnToLobby}
        onEnterLoading={() => {
          setMatchEnteredFromRoom(appScreen === 'room');
          setAppScreen('loading');
        }}
        onLoadingComplete={() => {
          setAppScreen('match');
          setInspectorOpen(false);
          engineRef.current?.resumeMatchClock();
        }}
        onSpectateFriend={async (matchId, friendId, friendName) => {
          preloadAllChampionArt();
          setAppScreen('match');
          setInspectorOpen(false);
          const ok = await engineRef.current?.startSpectateMatch(matchId, friendId);
          if (!ok) {
            setAppScreen('lobby');
            setSkillBanner({ id: Date.now(), text: `⚠️ 好友「${friendName}」的对局已结束` });
          } else {
            setSkillBanner({ id: Date.now(), text: `📺 已进入好友「${friendName}」的实时 3D 观战现场！` });
          }
        }}
        onEmote={() => engineRef.current?.triggerLittleLegendEmote()}
        selectedLittleLegendId={hud.littleLegendId}
        onSelectLittleLegend={(id) => {
          const star = account.ownedLegends?.[id]?.star ?? 1;
          engineRef.current?.setLittleLegendSpecies(id, false, star);
          void onlineClient
            .updateProfile({ littleLegendId: id })
            .then((updated) => setAccount(updated))
            .catch(() => {});
        }}
        prepareMatchEngine={async (bots, onlineMatchId, doubleJoyMode) => {
          preloadAllChampionArt();
          // Block the loading-screen 100% barrier on the 4 HUD switcher icons + LL cards so the
          // trait/item/战报/排行 icons are already GPU-decoded on frame 1 (no black flash / pop-in).
          await warmLoadingCardsAndHudIcons();
          engineRef.current?.setDoubleJoyMode(Boolean(doubleJoyMode));
          await engineRef.current?.startScheduledTftMatch(bots, true, onlineMatchId);
        }}
        restoredQueueStatus={restoredQueueStatus}
        onConsumeRestoredQueue={() => setRestoredQueueStatus(null)}
        restoredRoomCode={restoredRoomCode}
        onConsumeRestoredRoom={() => setRestoredRoomCode(null)}
        onReconnectActiveMatch={async () => {
          const eng = engineRef.current;
          if (!eng) return false;
          const active = await onlineClient.fetchActiveSessionState();
          if (!active?.activeMatch) return false;
          preloadAllChampionArt();
          setMatchEnteredFromRoom(Boolean(active.activeRoom));
          setAppScreen('match');
          setInspectorOpen(false);
          await eng.reconnectToLiveMatch(active.activeMatch);
          return true;
        }}
      />

      {appScreen === 'match' && (
        <>
          {/* === TOP HUD: SYMMETRIC 3-ZONE 《星穹弈境》 BAR (DEAD-CENTER ORNATE TIMER ARCH) === */}
          <div className="tft-top-hud-shell">
            {/* LEFT ZONE: Stage Code + Compact Stage Tracker + Opening Portal Icon (Exit is cleanly inside Settings!) */}
            <div className="top-hud-left">
              {(!tft.enabled || tft.matchResult !== 'playing') && (
                <button className="arch-icon-btn" onClick={handleReturnToLobby} title="返回奇幻大厅" aria-label="返回奇幻大厅">
                  <GameIcon name="home" size={16} color="#fde68a" />
                </button>
              )}

              {/* TFT Mobile HUD: trait/equipment switcher + emote/chat/audio, consolidated at TOP-LEFT */}
              {tft.enabled && !tft.carouselActive && (
                <div className="tft-top-left-controls">
                  <div className="tft-dual-toggle-pill" role="tablist" aria-label="切换羁绊与装备栏">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={leftRailTab === 'traits'}
                      className={leftRailTab === 'traits' ? 'active' : ''}
                      onClick={() => {
                        setLeftRailTab('traits');
                        setMobileForgeOpen(false);
                        engineRef.current?.selectInventoryItem(null);
                        engineRef.current?.cancelArmedConsumable();
                      }}
                      title="查看当前羁绊列表"
                    >
                      <img src="/assets/images/ui-icons/ui-traits.jpg" alt="羁绊" className="tdtp-icon-img" decoding="sync" />
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={leftRailTab === 'items'}
                      className={leftRailTab === 'items' ? 'active' : ''}
                      onClick={() => {
                        setLeftRailTab('items');
                        setPinnedTraitId(null);
                        setHoveredTraitId(null);
                      }}
                      title="查看装备栏"
                    >
                      <img src="/assets/images/ui-icons/ui-items.jpg" alt="装备" className="tdtp-icon-img" decoding="sync" />
                      {tft.itemInventory.length + tft.magneticRemovers + tft.itemReforgers + tft.championDuplicators > 0 && (
                        <em className="tdtp-badge">
                          {tft.itemInventory.length + tft.magneticRemovers + tft.itemReforgers + tft.championDuplicators}
                        </em>
                      )}
                    </button>
                  </div>
                  {isMobileLandscape && (
                    <button
                      type="button"
                      className={`tft-emote-circle-btn tft-left-tools-toggle ${topLeftToolsExpanded ? 'active' : ''}`}
                      onClick={() => setTopLeftToolsExpanded((v) => !v)}
                      title={topLeftToolsExpanded ? '收起快捷工具' : '展开表情/聊天/声音/科技'}
                    >
                      {topLeftToolsExpanded ? '‹' : '⋯'}
                    </button>
                  )}
                  {(!isMobileLandscape || topLeftToolsExpanded) && (
                    <>
                      <div className="tft-emote-anchor">
                        <button
                          type="button"
                          className={`tft-emote-circle-btn ${emoteWheelOpen ? 'active' : ''}`}
                          onClick={() => {
                            if (tftPrefs.hapticEnabled && navigator.vibrate) navigator.vibrate(15);
                            setInMatchChatOpen(false);
                            setEmoteWheelOpen((v) => !v);
                          }}
                          title="小小英雄表情与动作"
                        >
                          ☺
                        </button>
                        <RichEmoteDrawer
                          open={emoteWheelOpen}
                          onClose={() => setEmoteWheelOpen(false)}
                          onTriggerEmote={(ico, txt) => {
                            engineRef.current?.triggerLittleLegendEmote();
                            engineRef.current?.sendOnlineEmote(`${ico} ${txt}`);
                            onlineClient.sendGameEmote(`${ico} ${txt}`);
                            setSkillBanner({ id: Date.now(), text: `${ico} ${account.displayName}：${txt}` });
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        className={`tft-emote-circle-btn ${inMatchChatOpen ? 'active' : ''}`}
                        onClick={() => {
                          setEmoteWheelOpen(false);
                          setInMatchChatOpen((v) => !v);
                        }}
                        title="战局聊天室（全部 / 好友）"
                      >
                        💬
                      </button>
                      <button
                        type="button"
                        className={`tft-emote-circle-btn ${muted ? 'is-muted' : ''}`}
                        onClick={() => {
                          const next = !muted;
                          setMuted(next);
                          engineRef.current?.setMuted(next);
                        }}
                        title={muted ? '开启声音' : '静音'}
                      >
                        {muted ? '🔇' : '🔊'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Opening Starlight Portal Badge (Collapsible with top-left tools on narrow mobile to prevent overlap!) */}
              {tft.enabled && activePortalDef && (!isMobileLandscape || topLeftToolsExpanded) && (
                <div
                  className="top-portal-wrap"
                  onMouseEnter={() => {
                    if (!isTouchOrTabletDevice) setPortalDetailOpen(true);
                  }}
                  onMouseLeave={() => {
                    if (!isTouchOrTabletDevice) setPortalDetailOpen(false);
                  }}
                >
                  <button
                    type="button"
                    className={`top-portal-pill icon-only rarity-${activePortalDef.rarity} ${portalDetailOpen ? 'open' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPortalDetailOpen((v) => !v);
                    }}
                    title={`本局开局奇遇：${activePortalDef.name} — ${activePortalDef.effectSummary}`}
                    aria-label={`查看开局奇遇：${activePortalDef.name}`}
                  >
                    <span className="tpp-icon" aria-hidden="true">{activePortalDef.icon}</span>
                  </button>
                  {portalDetailOpen && (
                    <>
                      <div
                        className="top-portal-backdrop"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPortalDetailOpen(false);
                        }}
                      />
                      <div
                        className={`top-portal-popover is-visual-v2 rarity-${activePortalDef.rarity}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="tpp-pop-head">
                          <span className="tpp-pop-crest" aria-hidden="true">
                            <GameIcon name="sparkles" size={18} color="#fde047" />
                          </span>
                          <div className="tpp-pop-title-box">
                            <div className="tpp-pop-title">{activePortalDef.name}</div>
                            <div className="tpp-pop-summary-chip">{activePortalDef.effectSummary}</div>
                          </div>
                          <button
                            type="button"
                            className="popover-close-x"
                            aria-label="关闭"
                            onClick={() => setPortalDetailOpen(false)}
                          >
                            ×
                          </button>
                        </div>
                        {/* Visual 3-Slot Augment Emblem Bar (2-1 / 3-2 / 4-2 — ZERO wall of prose!) */}
                        <div className="tpp-aug-grid-v2">
                          {(['2-1', '3-2', '4-2'] as const).map((stageTag, sIdx) => {
                            const augList = tft.scoutedAugments ?? tft.ownedAugments;
                            const augId = augList[sIdx] ?? null;
                            const ad = augId ? AUGMENT_DEFINITIONS[augId] : null;
                            return (
                              <div
                                key={stageTag}
                                className={`tpp-aug-tile-v2 ${ad ? `tier-${ad.tier}` : 'locked'}`}
                                title={ad ? `${ad.name}：${ad.description}` : `${stageTag} 阶段解锁`}
                              >
                                <div className="tpp-aug-emblem-v2">
                                  {ad ? (
                                    <AugmentEmblemSvg augmentId={ad.id} tier={ad.tier} size={34} />
                                  ) : (
                                    <span className="tpp-aug-stage-tag">{stageTag}</span>
                                  )}
                                </div>
                                <strong className="tpp-aug-name-v2">{ad ? ad.name : '待解锁'}</strong>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* CENTER ZONE: Mathematically Centered Ornamental Starlight Timer Arch */}
            <div
              className={`tft-center-timer-arch ${tft.overtimeActive ? 'is-overtime' : ''} ${
                isUrgentTimer ? 'is-urgent' : ''
              } ${isUrgent3s ? 'is-urgent-3s' : ''}`}
            >
              <span className="cta-corner-gem left" aria-hidden="true" />
              <div className="cta-inner cta-tft-unified">
                <span className="cta-stage-code">
                  {hud.stageLabel.split(' ')[0]}
                </span>
                {tft.doubleJoyMode && (
                  <span className="top-mode-mini cta-mode-mini" title="双倍快乐模式：2张升2★，4张升3★">
                    2合1
                  </span>
                )}
                {tft.enabled && tft.stageTracker.length > 0 && (
                  <div className="cta-stage-track" title={hud.stageLabel}>
                    {tft.stageTracker.map((node) => {
                      const icon =
                        node.kind === 'carousel'
                          ? '🎡'
                          : node.kind === 'pve'
                            ? '🐉'
                            : node.status === 'done_win'
                              ? '✓'
                              : node.status === 'done_loss'
                                ? '✕'
                                : '⚔';
                      return (
                        <span
                          key={node.label}
                          className={`stage-node st-${node.status} kind-${node.kind}`}
                          title={`${node.label} ${node.kind === 'carousel' ? '共享选秀' : node.kind === 'pve' ? '野怪回合' : '玩家对战'}`}
                        >
                          {icon}
                        </span>
                      );
                    })}
                  </div>
                )}
                {tft.overtimeActive && (
                  <span className="arch-phase-tag phase-overtime">🔥加时</span>
                )}
                <span
                  className={`cta-clock-digits ${isUrgentTimer || tft.overtimeActive ? 'timer-urgent' : ''} ${
                    isUrgent3s ? 'timer-urgent-3s' : ''
                  }`}
                >
                  {hud.timerSeconds}s
                </span>
              </div>
              {tft.enabled && (
                <div className="cta-progress-track">
                  <div
                    className={`cta-progress-fill ${
                      tft.overtimeActive ? 'fill-overtime' : isUrgentTimer ? 'fill-urgent' : `fill-${hud.phase}`
                    }`}
                    style={{ width: `${timerRatio}%` }}
                  />
                </div>
              )}
              <span className="cta-corner-gem right" aria-hidden="true" />
            </div>

            {/* Dramatic 3-2-1 Prep Countdown Big Numeral Overlay (synced with resonant clock bell toll!) */}
            {tft.enabled && isUrgent3s && !tft.carouselActive && !tft.spectating && (
              <div
                key={`prep-bell-${hud.timerSeconds}`}
                className="prep-bell-countdown-overlay"
                aria-hidden="true"
              >
                <div className="prep-bell-ring" />
                <span className="prep-bell-digit">{hud.timerSeconds}</span>
                <span className="prep-bell-sub">即将开战</span>
              </div>
            )}

            {/* RIGHT ZONE: Population + Ping + Formation/Battery/Player-switch + Collapsible Match Tools & Settings Menu */}
            <div className="top-hud-right">
              {/* TFT Mobile HUD: bare numeric ping + crisp gear settings trigger (battery removed) */}
              {tft.enabled && (
                <div className="tft-top-right-controls">
                  <button
                    type="button"
                    className={`net-ping-bare hud-top-ping clickable q-${matchNetPing.quality}`}
                    onClick={() => void engineRef.current?.forceNetworkResync()}
                    title={
                      matchNetPing.online
                        ? `当前网络延迟 ${matchNetPing.pingMs}ms · 点击立即校准网络时钟并强制同步`
                        : '网络波动 · 点击立即重连并强制同步'
                    }
                  >
                    {matchNetPing.online ? `${matchNetPing.pingMs}ms` : '重连'}
                  </button>
                </div>
              )}

              <div className="top-hud-menu-wrap">
                <button
                  type="button"
                  className={`top-menu-trigger icon-only-gear ${topMenuOpen ? 'active' : ''}`}
                  onClick={() => setTopMenuOpen((prev) => !prev)}
                  title="设置与菜单"
                  aria-label="设置"
                >
                  <svg className="hud-gear-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path
                      d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.1 7.1 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.58.23-1.12.54-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.31.6.22l2.39-.96c.5.4 1.04.71 1.62.94l.36 2.54c.05.24.25.42.5.42h3.84c.25 0 .45-.18.5-.42l.36-2.54c.58-.23 1.12-.54 1.62-.94l2.39.96c.22.09.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z"
                      fill="currentColor"
                    />
                  </svg>
                </button>

                {topMenuOpen && (
                  <div className="top-hud-menu-pop thmp-hextech-panel">
                    <div className="thmp-hex-header">
                      <span className="thmp-hex-badge">
                        {account.rank.icon} {account.rank.tierName}
                      </span>
                      {activePortalDef && (
                        <span className="thmp-hex-pill" title={activePortalDef.description}>
                          ✦ {activePortalDef.region}
                        </span>
                      )}
                      {(tft.teamCombatPower ?? 0) > 0 && (
                        <span className="thmp-hex-pill power">⚡ {tft.teamCombatPower}</span>
                      )}
                    </div>

                    <div className="thmp-tile-grid">
                      <button
                        type="button"
                        className={`thmp-art-tile ${compendiumOpen ? 'active' : ''}`}
                        onClick={() => {
                          setCompendiumOpen(true);
                          setTopMenuOpen(false);
                        }}
                      >
                        <span className="thmp-art-frame is-vector-icon">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#72f2ff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22V5.5z" />
                            <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 1 2.5 2V5.5z" />
                          </svg>
                        </span>
                        <span className="thmp-art-label">英雄图鉴</span>
                      </button>

                      <button
                        type="button"
                        className={`thmp-art-tile ${recipeOpen ? 'active' : ''}`}
                        onClick={() => {
                          setRecipeOpen(true);
                          setTopMenuOpen(false);
                        }}
                      >
                        <span className="thmp-art-frame is-vector-icon">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fde047" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" />
                            <path d="M9.5 11.5l2 2 3.5-4" />
                          </svg>
                        </span>
                        <span className="thmp-art-label">装备配方</span>
                      </button>

                      <button
                        type="button"
                        className="thmp-art-tile"
                        onClick={() => {
                          setSettingsInitialTab('settings');
                          setSettingsOpen(true);
                          setTopMenuOpen(false);
                        }}
                      >
                        <span className="thmp-art-frame is-vector-icon">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#72f2ff" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2.5" y="4" width="19" height="13" rx="2" />
                            <path d="M8.5 20.5h7" />
                            <path d="M12 17v3.5" />
                          </svg>
                        </span>
                        <span className="thmp-art-label">画面设置</span>
                      </button>

                      <button
                        type="button"
                        className={`thmp-art-tile ${scheduledOppPlayer && tft.spectatedPlayerId === scheduledOppPlayer.id ? 'active' : ''}`}
                        disabled={!scheduledOppPlayer || tft.spectating || tft.carouselActive}
                        onClick={() => {
                          if (!scheduledOppPlayer) return;
                          const already = tft.spectatedPlayerId === scheduledOppPlayer.id;
                          void engineRef.current?.setScoutTarget(already ? null : scheduledOppPlayer.id);
                          setScoutedPlayer(already ? null : scheduledOppPlayer);
                          setTopMenuOpen(false);
                        }}
                      >
                        <span className="thmp-art-frame is-vector-icon">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#93c5fd" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </span>
                        <span className="thmp-art-label">
                          {scheduledOppPlayer && tft.spectatedPlayerId === scheduledOppPlayer.id ? '返回己方' : '侦察对手'}
                        </span>
                      </button>

                      <button
                        type="button"
                        className={`thmp-art-tile ${isFullscreen ? 'active' : ''}`}
                        onClick={() => {
                          void handleToggleFullscreen();
                          setTopMenuOpen(false);
                        }}
                      >
                        <span className="thmp-art-frame is-vector-icon">
                          <GameIcon name={isFullscreen ? 'exitFullscreen' : 'fullscreen'} size={24} color="#72f2ff" />
                        </span>
                        <span className="thmp-art-label">{isFullscreen ? '退出全屏' : '全屏'}</span>
                      </button>

                      <button
                        type="button"
                        className="thmp-art-tile"
                        title="一键截取当前画面与对局状态上报开发者，方便快速排查 Bug"
                        onClick={() => {
                          setTopMenuOpen(false);
                          setBugFeedbackText('');
                          setBugFeedbackOpen(true);
                        }}
                      >
                        <span className="thmp-art-frame is-vector-icon">
                          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fcd34d" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M4 7.5h3l1.6-2.5h6.8L17 7.5h3a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9.5a2 2 0 0 1 2-2z" />
                            <circle cx="12" cy="13.5" r="3.5" />
                          </svg>
                        </span>
                        <span className="thmp-art-label">截屏反馈</span>
                      </button>
                    </div>

                    {tft.enabled && tft.spectating ? (
                      <button
                        type="button"
                        className="thmp-hex-exit-btn"
                        onClick={() => {
                          setTopMenuOpen(false);
                          if (tft.matchResult !== 'playing') {
                            engineRef.current?.exitPostEliminationSpectateToSummary();
                            setSettlementConfirmed(true);
                          } else {
                            engineRef.current?.stopSpectateAndReturnToLobby();
                            void onlineClient
                              .fetchMyActiveRoom()
                              .then((activeRoom) => {
                                setAppScreen(activeRoom ? 'room' : 'lobby');
                              })
                              .catch(() => {
                                setAppScreen('lobby');
                              });
                          }
                        }}
                        title={tft.matchResult !== 'playing' ? '退出观战并返回本局结算界面' : '退出观战并返回大厅'}
                      >
                        <GameIcon name="surrender" size={14} color="#ffb4bc" />
                        <span>{tft.matchResult !== 'playing' ? '返回结算' : '退出观战'}</span>
                      </button>
                    ) : tft.enabled && tft.matchResult === 'playing' ? (
                      <button
                        type="button"
                        className="thmp-hex-exit-btn"
                        onClick={() => {
                          setTopMenuOpen(false);
                          setSurrenderConfirmOpen(true);
                        }}
                        title="投降并退出本局，按当前存活顺位结算"
                      >
                        <GameIcon name="surrender" size={14} color="#ffb4bc" />
                        <span>退出本局</span>
                      </button>
                    ) : null}
                  </div>
                )}
              </div>

              {/* RIGHTMOST EDGE: player-list ⇄ battle-report switcher (kept to the RIGHT of the menu) */}
              {tft.enabled && (
                <div className="tft-dual-toggle-pill right-dual-pill" role="tablist" aria-label="切换战斗统计与玩家排行">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dpsOpen}
                    className={dpsOpen ? 'active' : ''}
                    onClick={() => {
                      setDpsOpen(true);
                      setScoutedPlayer(null);
                    }}
                    title="查看本回合战斗伤害 / 承伤 / 治疗统计"
                  >
                    <img src="/assets/images/ui-icons/ui-damage.jpg" alt="战报" className="tdtp-icon-img" decoding="sync" />
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!dpsOpen}
                    className={!dpsOpen ? 'active' : ''}
                    onClick={() => {
                      setDpsOpen(false);
                      setScoutedPlayer(null);
                    }}
                    title="查看玩家血量排行"
                  >
                    <img src="/assets/images/ui-icons/ui-rank.jpg" alt="排行" className="tdtp-icon-img" decoding="sync" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Crimson Screen-Edge Hit Vignette Flash when Little Legend Takes Combat Damage! */}
          {tft.tacticianHitFlash && <div className="tactician-hit-vignette" aria-hidden="true" />}

          {/* WebGL Context Lost Auto-Recovery Overlay (Mobile Browser GPU Reclaim Protection) */}
          {tft.webglContextLost && (
            <div className="webgl-recover-banner" role="alert">
              <span>⚡ 正在自动恢复 3D 渲染画面，请稍候…</span>
            </div>
          )}

          {/* Uncollected 3D Loot Orbs Quick Pickup Pill (ZERO Emoji — sleek Starlight Orb SVG!) */}
          {tft.uncollectedOrbs > 0 && !tft.carouselActive && !tft.pendingAugmentChoices && !tft.pendingAnvil && (
            <div
              className={`orb-pickup-pill ${tft.uncollectedChampionOrbs > 0 ? 'has-champion' : ''} ${
                shopCollapsed ? 'is-shop-collapsed' : 'is-shop-open'
              }`}
            >
              <span className="opp-orb-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18">
                  <defs>
                    <radialGradient id="orbGradMain" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor={tft.uncollectedChampionOrbs > 0 ? '#f5d0fe' : '#e0f2fe'} />
                      <stop offset="55%" stopColor={tft.uncollectedChampionOrbs > 0 ? '#a855f7' : '#38bdf8'} />
                      <stop offset="100%" stopColor={tft.uncollectedChampionOrbs > 0 ? '#581c87' : '#0369a1'} />
                    </radialGradient>
                  </defs>
                  <circle cx="12" cy="12" r="9" fill="url(#orbGradMain)" stroke="rgba(255,255,255,0.65)" strokeWidth="1.2" />
                  <circle cx="9" cy="8.5" r="2.2" fill="#ffffff" opacity="0.85" />
                </svg>
              </span>
              <span className="opp-text">
                {tft.uncollectedChampionOrbs > 0
                  ? tft.benchCount >= 9
                    ? `英雄法球 ×${tft.uncollectedChampionOrbs} (满)`
                    : `英雄法球 ×${tft.uncollectedChampionOrbs}`
                  : `法球 ×${tft.uncollectedOrbs}`}
              </span>
              <button type="button" className="opp-pickup-btn" onClick={() => engineRef.current?.autoPickupAllOrbs()}>
                <GameIcon name="sparkles" size={12} color="#161004" />
                <span>拾取</span>
              </button>
            </div>
          )}

          {/* Global skill/round/creep banners disabled for uncluttered battlefield view */}

          {/* Carousel Return-to-Home-Board / Back-to-Carousel FAB (EXACT same circular board icon as scouting!) */}
          {tft.carouselActive && (
            <button
              type="button"
              className="spectate-return-fab is-carousel-toggle"
              onClick={() => engineRef.current?.toggleCarouselHomeView()}
              title={tft.carouselViewingHome ? '返回选秀岛抢卡' : '查看己方棋盘与备战席'}
              aria-label={tft.carouselViewingHome ? '返回选秀岛' : '查看己方棋盘'}
            >
              {tft.carouselViewingHome ? (
                <GameIcon name="refresh" size={22} color="#fde047" />
              ) : (
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path className="srf-board" d="M9 15 L39 15 L33 35 L15 35 Z" />
                  <path className="srf-line" d="M15 22 H33 M17 28 H31" />
                </svg>
              )}
            </button>
          )}

          {/* Mobile ONLY: Strict Quarter-Circle Corner Fan Sell Zones (PC & Pad sell directly over bottom shop!) */}
          {tft.enabled && isMobileLandscape && tft.draggingSell && (
            <>
              <div className={`corner-fan-sell-zone is-left ${tft.draggingSell.overZone ? 'hot' : ''}`}>
                <svg className="cfsz-trash" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path
                    d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 9Zm4 2v7h1.6v-7H10Zm2.4 0v7H14v-7h-1.6Z"
                    fill="currentColor"
                  />
                </svg>
                <span className="cfsz-price">
                  <GameIcon name="gold" size={13} color="#ffd866" />
                  <b>{tft.draggingSell.refundGold}</b>
                </span>
              </div>
              <div className={`corner-fan-sell-zone is-right ${tft.draggingSell.overZone ? 'hot' : ''}`}>
                <svg className="cfsz-trash" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path
                    d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-3 6h12l-1 11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 9Zm4 2v7h1.6v-7H10Zm2.4 0v7H14v-7h-1.6Z"
                    fill="currentColor"
                  />
                </svg>
                <span className="cfsz-price">
                  <GameIcon name="gold" size={13} color="#ffd866" />
                  <b>{tft.draggingSell.refundGold}</b>
                </span>
              </div>
            </>
          )}

          {/* Per-round victory/defeat stamp removed for clean 《星穹弈境》 battlefield visibility */}

          {/* 3★ Ascension full-screen banner removed — uses high-impact right-rail slide-out drawer toast! */}

          {/* === 60FPS GPU-LOCKED FLOATING UNIT HP / MANA / BOSS BARS (BATTLEFIELD ONLY — NEVER ON BENCH!) === */}
          <div className="unit-overlay-layer">
            {hud.units.map((u) => {
              if (u.onBench || !u.alive || u.hp <= 0) return null;
              const isCombatCompact = hud.phase === 'combat' && hud.selectedUnitUid !== u.uid;
              const hasItems = u.items.length > 0 || (u.temporaryItems && u.temporaryItems.length > 0);
              return (
                  <div
                    key={u.uid}
                    ref={(el) => engineRef.current?.registerUnitBarElement(u.uid, el)}
                    className={`unit-bar-anchor ${u.isBoss ? 'unit-bar-boss' : ''} ${isCombatCompact ? 'is-combat-compact' : ''}`}
                    style={{
                      transform: `translate3d(${u.screenX.toFixed(1)}px, ${u.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`,
                      opacity: u.visible ? 1 : 0,
                    }}
                  >
                    {(!isCombatCompact || hasItems) && (
                      <div className="unit-name-row">
                        {!isCombatCompact && (
                          <>
                            {u.isBoss ? (
                              <span className="boss-crown-badge">BOSS</span>
                            ) : !u.summonKind ? (
                              <span className={`star-badge star-${u.star}`}>{'★'.repeat(u.star)}</span>
                            ) : null}
                            <span className={u.isBoss ? 'boss-name-text' : ''}>{u.bossTitle || u.name}</span>
                          </>
                        )}
                        {hasItems && (
                          <span className="unit-items-inline">
                            {u.items.map((id, idx) => (
                              <ItemIconArt key={`it_${idx}`} itemId={id} size={isCombatCompact ? 10 : 12} />
                            ))}
                            {(u.temporaryItems ?? []).map((id, idx) => (
                              <span key={`tmp_${idx}`} className="stolen-item-mini" title={`窃贼手套偷取：${ITEM_DEFINITIONS[id]?.name ?? id}`}>
                                <ItemIconArt itemId={id} size={isCombatCompact ? 10 : 12} />
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    )}
                    <div className={`hp-mana-frame ${u.isBoss ? 'hp-frame-boss' : ''}`}>
                      <div className={`hp-track ${u.isBoss ? 'hp-track-boss' : ''}`}>
                        <div
                          className={
                            u.team === 'player' ? 'hp-fill-player' : u.isBoss ? 'hp-fill-boss' : 'hp-fill-enemy'
                          }
                          style={{ width: `${Math.max(0, (u.hp / u.maxHp) * 100)}%` }}
                        />
                        {u.shield > 0 && (
                          <div
                            className="hp-shield-overlay"
                            style={{ width: `${Math.min(100, (u.shield / u.maxHp) * 100)}%` }}
                          />
                        )}
                        <div
                          className="hp-segments-overlay"
                          style={
                            {
                              '--seg-250': `${Math.max(4, Math.min(50, (250 / Math.max(250, u.maxHp)) * 100)).toFixed(2)}%`,
                              '--seg-1000': `${Math.max(12, Math.min(100, (1000 / Math.max(250, u.maxHp)) * 100)).toFixed(2)}%`,
                            } as React.CSSProperties
                          }
                        />
                      </div>
                      <div className="mana-track">
                        <div
                          className="mana-fill"
                          style={{ width: `${Math.min(100, (u.mana / u.maxMana) * 100)}%` }}
                        />
                      </div>
                      {u.castingLabel && !isCombatCompact && (
                        <div className="cast-track">
                          <div
                            className="cast-fill"
                            style={{ width: `${Math.round(u.castingProgress * 100)}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
              );
            })}

            {tft.opponentLegendHud && !tft.carouselActive && (
              <div
                ref={(el) => engineRef.current?.registerOpponentLegendTagElement(el)}
                className={`opp-legend-tag ${tft.opponentLegendHud.isHuman ? 'is-human' : ''}`}
                style={{
                  transform: `translate3d(${tft.opponentLegendHud.screenX.toFixed(1)}px, ${tft.opponentLegendHud.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`,
                  opacity: tft.opponentLegendHud.visible ? 1 : 0,
                }}
              >
                <strong className="olt-name">{tft.opponentLegendHud.name}</strong>
                {tft.scheduledOpponentIsGhost && <span className="olt-ghost-tag">👻幽灵</span>}
              </div>
            )}

            {tft.legendEmoteBubble && tft.legendEmoteBubble.visible && !tft.carouselActive && (
              <div
                className="legend-emote-bubble is-self"
                style={{
                  transform: `translate3d(${tft.legendEmoteBubble.screenX.toFixed(1)}px, ${tft.legendEmoteBubble.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`,
                }}
              >
                {tft.legendEmoteBubble.text}
              </div>
            )}

            {tft.opponentEmoteBubble && tft.opponentEmoteBubble.visible && !tft.carouselActive && (
              <div
                className="legend-emote-bubble is-opp"
                style={{
                  transform: `translate3d(${tft.opponentEmoteBubble.screenX.toFixed(1)}px, ${tft.opponentEmoteBubble.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`,
                }}
              >
                {tft.opponentEmoteBubble.text}
              </div>
            )}

            {!tft.carouselViewingHome &&
              tft.carouselSlots.map((slot) => (
                <div
                  key={`cslot_${slot.slotIndex}`}
                  ref={(el) => engineRef.current?.registerCarouselTagElement(slot.slotIndex, el)}
                  className={`carousel-slot-tag cost-${slot.cost}`}
                  style={{
                    transform: `translate3d(${slot.screenX.toFixed(1)}px, ${slot.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`,
                  }}
                >
                  <span className="cst-icons-only">
                    <ItemIconArt itemId={slot.itemId} size={24} />
                    {slot.extraItemId && <ItemIconArt itemId={slot.extraItemId} size={24} />}
                  </span>
                  <strong>{slot.heroName}</strong>
                </div>
              ))}

            <DamagePopLayer sinkRef={damagePopSinkRef} />
          </div>

          {/* Official TFT Mobile 3D Center-Board Ground Population Projection (Prep ONLY & ONLY when under-deployed!) */}
          {tft.enabled &&
            hud.phase === 'prep' &&
            tft.boardCount < tft.maxBoardCount &&
            !tft.carouselActive &&
            !tft.spectatedPlayerId &&
            tft.matchResult === 'playing' && (
              <div className="tft-center-pop-projection is-under" aria-hidden="true">
                <TftPopulationCrestSvg under />
                <strong>
                  {tft.boardCount}/{tft.maxBoardCount}
                </strong>
              </div>
            )}

          {/* WebGL Context Lost Auto-Recovery Banner (iPad/iOS Safari Safety) */}
          {tft.webglContextLost && (
            <div className="tft-webgl-recover-banner">
              <span>⚡ 检测到浏览器回收了 3D 显存，正在自动恢复画面…</span>
              <button type="button" onClick={() => window.location.reload()}>
                立即刷新恢复
              </button>
            </div>
          )}

          {/* === LEFT EDGE AAA TFT HEXAGONAL TRAIT CRESTS + INTERACTIVE TOOLTIP + ITEM FORGE === */}
          {!tft.carouselActive && (
          <div
            className={`tft-left-rail mode-${leftRailTab} ${
              (hoveredTraitId ?? pinnedTraitId) || mobileForgeOpen ? 'is-popover-active' : ''
            }`}
          >
            <InMatchChatDrawer
              open={inMatchChatOpen}
              matchChannelId={`match_${restoredRoomCode || 'live_all'}`}
              myAccountId={account.id}
              myDisplayName={account.displayName}
              onClose={() => setInMatchChatOpen(false)}
            />

            <div className={`hex-synergy-column ${leftRailTab !== 'traits' ? 'is-tab-hidden' : ''}`}>
              {tft.synergies.slice(0, 8).map((syn) => {
                const isInspected = (hoveredTraitId ?? pinnedTraitId) === syn.traitId;
                return (
                  <div
                    key={syn.traitId}
                    className={`hex-trait-row tier-${syn.style} ${isInspected ? 'is-inspected' : ''}`}
                    onPointerEnter={(e) => {
                      if (e.pointerType === 'mouse') {
                        setHoveredTraitId(syn.traitId);
                        setHoveredTraitChampId(null);
                      }
                    }}
                    onPointerLeave={(e) => {
                      if (e.pointerType === 'mouse') {
                        setHoveredTraitId((prev) => (prev === syn.traitId ? null : prev));
                      }
                    }}
                    onClick={() => {
                      setHoveredTraitChampId(null);
                      setPinnedTraitId((prev) => (prev === syn.traitId ? null : syn.traitId));
                    }}
                  >
                    <div className={`hex-crest tier-${syn.style}`}>
                      <TraitVectorIcon traitId={syn.traitId} size={14} />
                    </div>
                    <div className="hex-trait-pills">
                      <span className="hex-trait-name-pill">{syn.name}</span>
                      <span className="hex-trait-tier-pill">
                        {syn.nextBreakpoint ? `${syn.count} / ${syn.nextBreakpoint}` : `${syn.count}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive TFT Floating Trait Attribute & Champion Roster Card (Hover or Click!) */}
            {(() => {
              const activeTraitId = hoveredTraitId ?? pinnedTraitId;
              if (!activeTraitId) return null;
              const def = TRAIT_DEFINITIONS[activeTraitId];
              if (!def) return null;
              const liveSyn = tft.synergies.find((s) => s.traitId === activeTraitId);
              const activeCount = liveSyn?.count ?? 0;
              const activeStyle = liveSyn?.style ?? 'inactive';
              let activeBpIdx = -1;
              def.breakpoints.forEach((bp, idx) => {
                if (activeCount >= bp.minUnits) activeBpIdx = idx;
              });
              const fieldedIds = new Set(
                hud.units.filter((u) => u.team === 'player' && !u.onBench).map((u) => u.configId),
              );
              const traitChamps = BUYABLE_CHAMPIONS.filter((c) => c.traits.includes(activeTraitId)).sort(
                (a, b) => a.cost - b.cost,
              );

              return (
                <>
                <div
                  className={`tft-trait-tooltip tier-${activeStyle}`}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') setHoveredTraitId(activeTraitId);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') {
                      setHoveredTraitId(null);
                      setHoveredTraitChampId(null);
                    }
                  }}
                >
                  <div className="ttt-header">
                    <div className={`hex-crest tier-${activeStyle}`}>
                      <TraitVectorIcon traitId={activeTraitId} size={17} />
                    </div>
                    <div className="ttt-head-meta">
                      <div className="ttt-title-row">
                        <strong>{def.name}</strong>
                        <span className="ttt-cat-tag">{def.category === 'origin' ? '阵营' : '职业'}</span>
                      </div>
                      <div className="ttt-count-line">
                        已上场 <strong>{activeCount}</strong> / {def.breakpoints[def.breakpoints.length - 1]?.minUnits ?? 2}
                        {(() => {
                          const nextBp = def.breakpoints.find((b) => b.minUnits > activeCount);
                          return nextBp ? (
                            <span className="ttt-next-need"> · 差 <b>{nextBp.minUnits - activeCount}</b> 人进阶</span>
                          ) : (
                            <span className="ttt-next-need is-max"> · ✦ 已达最高阶</span>
                          );
                        })()}
                        {activeTraitId === 'noxus' && (tft.noxusConquestStacks ?? 0) > 0 && (
                          <span className="ttt-noxus-conquest">
                            {' '}· 🩸 已征服 {tft.noxusConquestStacks} 家 (+{(tft.noxusConquestStacks ?? 0) * 10}%)
                          </span>
                        )}
                      </div>
                    </div>
                    {pinnedTraitId === activeTraitId && (
                      <button
                        className="ttt-close-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedTraitId(null);
                          setHoveredTraitId(null);
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="ttt-desc">{def.description}</div>

                  <div className="ttt-breakpoints">
                    {def.breakpoints.map((bp, idx) => {
                      const isCurrent = idx === activeBpIdx;
                      const isReached = activeCount >= bp.minUnits;
                      return (
                        <div
                          key={bp.minUnits}
                          className={`ttt-bp-row ${isCurrent ? 'is-current' : isReached ? 'is-reached' : ''}`}
                        >
                          <span className={`ttt-bp-num style-${bp.style}`}>{bp.minUnits}</span>
                          <span className="ttt-bp-text">{bp.summary}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="ttt-roster-heading">羁绊英雄（{traitChamps.length}）</div>
                  <div className="ttt-roster-grid">
                    {traitChamps.map((champ) => {
                      const isFielded = fieldedIds.has(champ.id);
                      const art = getChampionArtUrls(champ.id)[0];
                      return (
                        <div
                          key={champ.id}
                          className={`ttt-champ-chip cost-${champ.cost} ${isFielded ? 'is-fielded' : ''} ${
                            hoveredTraitChampId === champ.id ? 'is-hovered' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setHoveredTraitChampId((prev) => (prev === champ.id ? null : champ.id));
                          }}
                          onPointerEnter={(e) => {
                            if (e.pointerType === 'mouse') setHoveredTraitChampId(champ.id);
                          }}
                          onPointerLeave={(e) => {
                            if (e.pointerType === 'mouse') {
                              setHoveredTraitChampId((prev) => (prev === champ.id ? null : prev));
                            }
                          }}
                        >
                          <div className="ttt-champ-thumb">
                            {art ? <img src={art} alt={champ.name} /> : <span>{champ.name[0]}</span>}
                            <span className="ttt-champ-cost">{champ.cost}</span>
                          </div>
                          <div className="ttt-champ-name">{champ.name}</div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Authentic TFT Embedded Trait Emblem Crafting Recipe (星穹铸铲/星穹秘釜转职直查!) */}
                  {(() => {
                    const embInfo = getEmblemRecipeForTrait(activeTraitId);
                    if (!embInfo) return null;
                    const [cA, cB] = embInfo.recipe;
                    const embDef = ITEM_DEFINITIONS[embInfo.emblemId];
                    const hasA = tft.itemInventory.includes(cA);
                    const hasB = cA === cB
                      ? tft.itemInventory.filter((x) => x === cA).length >= 2
                      : tft.itemInventory.includes(cB);
                    const craftableNow = hasA && hasB;
                    return (
                      <div className={`ttt-emblem-recipe-bar ${craftableNow ? 'is-craftable' : ''}`}>
                        <span className="ter-label gv-inline"><GameIcon name="tome" size={12} color="#ffd866" /> 转职配方</span>
                        <div className="ter-icons">
                          <ItemIconArt itemId={cA} size={22} />
                          <span className="ter-op">+</span>
                          <ItemIconArt itemId={cB} size={22} />
                          <span className="ter-op">=</span>
                          <ItemIconArt itemId={embInfo.emblemId} size={24} />
                          <span className="ter-name">{embDef.shortName}</span>
                        </div>
                        {craftableNow && <span className="ter-ready">可合!</span>}
                      </div>
                    );
                  })()}

                </div>
                {hoveredTraitChampId && UNIT_CONFIG_MAP[hoveredTraitChampId] && (() => {
                  const hc = UNIT_CONFIG_MAP[hoveredTraitChampId];
                  const hArt = getChampionArtUrls(hc.id)[0];
                  return (
                    <div
                      className={`ttt-champ-detail-pop is-floating-fixed cost-${hc.cost}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="tcdp-head">
                        <div className={`tcdp-portrait cost-${hc.cost}`}>
                          {hArt ? <img src={hArt} alt={hc.name} /> : <span>{hc.name[0]}</span>}
                        </div>
                        <div className="tcdp-meta">
                          <div className="tcdp-name-row">
                            <strong>{hc.name}</strong>
                            <span className={`tcdp-cost cost-${hc.cost} gv-inline`}>
                              <GameIcon name="gold" size={11} color="#ffd866" /> {hc.cost}费
                            </span>
                          </div>
                          <div className="tcdp-title">{hc.title} · {hc.roleLabel}</div>
                          <div className="tcdp-traits">
                            {hc.traits.map((t) => (
                              <span key={t} className="gv-inline">
                                <TraitVectorIcon traitId={t} size={11} /> {TRAIT_DEFINITIONS[t]?.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="tcdp-stats">
                        <span className="gv-inline"><GameIcon name="heart" size={11} color="#ff6b8b" />{hc.stats.maxHp}</span>
                        <span className="gv-inline"><GameIcon name="sword" size={11} color="#ffb957" />{hc.stats.attackDamage}</span>
                        <span className="gv-inline"><GameIcon name="sparkles" size={11} color="#7dd3fc" />{hc.stats.attackSpeed}/s</span>
                        <span className="gv-inline"><GameIcon name="shield" size={11} color="#fde047" />{hc.stats.armor}</span>
                        <span className="gv-inline"><GameIcon name="mana" size={11} color="#c084fc" />{hc.stats.magicResist}</span>
                        <span className="gv-inline"><GameIcon name="range" size={11} color="#7ef5b8" />{hc.stats.attackRange}格</span>
                      </div>
                      {hc.skill && (
                        <div className="tcdp-skill">
                          <div className="tcdp-skill-name">
                            ✦ {hc.skill.name} <span>({hc.skill.manaCost}蓝)</span>
                          </div>
                          <p>{hc.skill.description}</p>
                        </div>
                      )}
                    </div>
                  );
                })()}
                </>
              );
            })()}

            {tft.enabled && (
              <div
                className={`tft-item-forge ${
                  leftRailTab !== 'items' && !pointerItemDrag?.moved
                    ? 'is-tab-hidden'
                    : ''
                } ${
                  mobileForgeOpen ||
                  leftRailTab === 'items' ||
                  pointerItemDrag?.moved
                    ? 'mobile-expanded'
                    : 'mobile-compact'
                }`}
              >
                <button
                  type="button"
                  className="mobile-forge-pill"
                  onClick={() => setMobileForgeOpen((v) => !v)}
                  title="展开/收起装备栏"
                >
                  <GameIcon name="shield" size={14} color="#fde68a" />
                  <b>{tft.itemInventory.length + tft.magneticRemovers + tft.itemReforgers + tft.championDuplicators}</b>
                </button>

                {/* Floating Hextech Augment Detail Tooltip */}
                {hoveredAugId && AUGMENT_DEFINITIONS[hoveredAugId] && (() => {
                  const ad = AUGMENT_DEFINITIONS[hoveredAugId];
                  return (
                    <div className={`tft-aug-tooltip tier-${ad.tier}`}>
                      <div className="tat-head" style={{ justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <AugmentEmblemSvg augmentId={ad.id} tier={ad.tier} size={42} />
                          <div>
                            <div className="tat-name">{ad.name}</div>
                            <div className="tat-tier">
                              {ad.tier === 'prismatic' ? '✨ 棱彩星穹秘仪' : ad.tier === 'gold' ? '🌟 黄金星穹秘仪' : '🔷 白银星穹秘仪'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="popover-close-x"
                          style={{ pointerEvents: 'auto', flexShrink: 0 }}
                          aria-label="关闭星能详情"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setHoveredAugId(null);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setHoveredAugId(null);
                          }}
                        >
                          ×
                        </button>
                      </div>
                      <p className="tat-desc">{ad.description}</p>
                    </div>
                  );
                })()}

                {/* 1-Slot Equipment Grid: Strictly 1 column until >10 items, max 2 columns, ZERO scrollbar (#3 & #10) */}
                <div
                  className={`forge-grid ${
                    (tft.magneticRemovers > 0 ? 1 : 0) +
                      (tft.itemReforgers > 0 ? 1 : 0) +
                      (tft.championDuplicators > 0 ? 1 : 0) +
                      ((tft.lesserDuplicators ?? 0) > 0 ? 1 : 0) +
                      tft.itemInventory.length >
                    10
                      ? 'cols-2'
                      : 'cols-1'
                  }`}
                >
                  {tft.magneticRemovers > 0 && (
                    <button
                      key="magnetic_remover_slot"
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        setPointerItemDrag({
                          pointerId: e.pointerId,
                          index: -1,
                          itemId: 'magnetic_remover',
                          startX: e.clientX,
                          startY: e.clientY,
                          curX: e.clientX,
                          curY: e.clientY,
                          moved: false,
                          hoverSlotIdx: null,
                          hoverHero: null,
                        });
                      }}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') {
                          const r = e.currentTarget.getBoundingClientRect();
                          setHoveredItemAnchor({ left: r.right, top: r.top });
                          setHoveredItemId('magnetic_remover');
                        }
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === 'mouse') {
                          setHoveredItemId((prev) => (prev === 'magnetic_remover' ? null : prev));
                        }
                      }}
                      className={`forge-slot item-remover-slot ${tft.magneticRemoverArmed ? 'selected' : ''} ${
                        pointerItemDrag?.moved && pointerItemDrag.itemId === 'magnetic_remover' ? 'dragging-src' : ''
                      }`}
                      title="磁性拆卸器：拖动至任意已穿戴装备的己方英雄，或点击激活后再点英雄，将全部装备无损退回装备栏！"
                    >
                      <MagneticRemoverIconArt size={36} />
                      <span className="remover-count-pip">×{tft.magneticRemovers}</span>
                    </button>
                  )}

                  {tft.itemReforgers > 0 && (
                    <button
                      key="item_reforger_slot"
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        setPointerItemDrag({
                          pointerId: e.pointerId,
                          index: -2,
                          itemId: 'item_reforger',
                          startX: e.clientX,
                          startY: e.clientY,
                          curX: e.clientX,
                          curY: e.clientY,
                          moved: false,
                          hoverSlotIdx: null,
                          hoverHero: null,
                        });
                      }}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') {
                          const r = e.currentTarget.getBoundingClientRect();
                          setHoveredItemAnchor({ left: r.right, top: r.top });
                          setHoveredItemId('item_reforger');
                        }
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === 'mouse') {
                          setHoveredItemId((prev) => (prev === 'item_reforger' ? null : prev));
                        }
                      }}
                      className={`forge-slot item-remover-slot ${tft.armedConsumable === 'reforger' ? 'selected' : ''} ${
                        pointerItemDrag?.moved && pointerItemDrag.itemId === 'item_reforger' ? 'dragging-src' : ''
                      }`}
                      title="装备重铸器：拖动或点击作用于已穿戴装备的己方英雄，将其装备随机重铸为同阶新装备！"
                    >
                      <ItemReforgerIconArt size={36} />
                      <span className="remover-count-pip pip-ref">×{tft.itemReforgers}</span>
                    </button>
                  )}

                  {tft.championDuplicators > 0 && (
                    <button
                      key="champion_duplicator_slot"
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        setPointerItemDrag({
                          pointerId: e.pointerId,
                          index: -3,
                          itemId: 'champion_duplicator',
                          startX: e.clientX,
                          startY: e.clientY,
                          curX: e.clientX,
                          curY: e.clientY,
                          moved: false,
                          hoverSlotIdx: null,
                          hoverHero: null,
                        });
                      }}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') {
                          const r = e.currentTarget.getBoundingClientRect();
                          setHoveredItemAnchor({ left: r.right, top: r.top });
                          setHoveredItemId('champion_duplicator');
                        }
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === 'mouse') {
                          setHoveredItemId((prev) => (prev === 'champion_duplicator' ? null : prev));
                        }
                      }}
                      className={`forge-slot item-remover-slot ${tft.armedConsumable === 'duplicator' ? 'selected' : ''} ${
                        pointerItemDrag?.moved && pointerItemDrag.itemId === 'champion_duplicator' ? 'dragging-src' : ''
                      }`}
                      title="英雄复制器（星灵镜像之助）：拖动或点击作用于己方英雄，直接克隆 1 个 1★ 拷贝到备战席并触发三连升星！"
                    >
                      <ChampionDuplicatorIconArt size={36} />
                      <span className="remover-count-pip pip-dup">×{tft.championDuplicators}</span>
                    </button>
                  )}

                  {(tft.lesserDuplicators ?? 0) > 0 && (
                    <button
                      key="lesser_champion_duplicator_slot"
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        setPointerItemDrag({
                          pointerId: e.pointerId,
                          index: -4,
                          itemId: 'lesser_champion_duplicator',
                          startX: e.clientX,
                          startY: e.clientY,
                          curX: e.clientX,
                          curY: e.clientY,
                          moved: false,
                          hoverSlotIdx: null,
                          hoverHero: null,
                        });
                      }}
                      onPointerEnter={(e) => {
                        if (e.pointerType === 'mouse') {
                          const r = e.currentTarget.getBoundingClientRect();
                          setHoveredItemAnchor({ left: r.right, top: r.top });
                          setHoveredItemId('lesser_champion_duplicator');
                        }
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === 'mouse') {
                          setHoveredItemId((prev) => (prev === 'lesser_champion_duplicator' ? null : prev));
                        }
                      }}
                      className={`forge-slot item-remover-slot ${tft.armedConsumable === 'lesser_duplicator' ? 'selected' : ''} ${
                        pointerItemDrag?.moved && pointerItemDrag.itemId === 'lesser_champion_duplicator' ? 'dragging-src' : ''
                      }`}
                      title="次级英雄复制器（仅限 1-3 费）：拖动或点击作用于 1-3 费己方英雄，直接克隆 1 张 1★ 拷贝到备战席！"
                    >
                      <LesserChampionDuplicatorIconArt size={36} />
                      <span className="remover-count-pip" style={{ background: '#0284c7' }}>×{tft.lesserDuplicators}</span>
                    </button>
                  )}

                  {tft.itemInventory.length === 0 &&
                  tft.magneticRemovers <= 0 &&
                  tft.itemReforgers <= 0 &&
                  tft.championDuplicators <= 0 &&
                  (tft.lesserDuplicators ?? 0) <= 0 ? (
                    <div className="forge-empty">击杀野怪掉落</div>
                  ) : (
                    tft.itemInventory.map((itemId, idx) => {
                      const def = ITEM_DEFINITIONS[itemId];
                      if (!def) return null;
                      const isSel = tft.selectedItemIndex === idx;
                      const isBeingDragged = pointerItemDrag?.moved && pointerItemDrag.index === idx;
                      const activeSourceIdx =
                        pointerItemDrag?.moved &&
                        pointerItemDrag.itemId !== 'magnetic_remover' &&
                        pointerItemDrag.itemId !== 'item_reforger' &&
                        pointerItemDrag.itemId !== 'champion_duplicator' &&
                        pointerItemDrag.itemId !== 'lesser_champion_duplicator'
                          ? pointerItemDrag.index
                          : tft.selectedItemIndex;
                      const previewCraftId =
                        activeSourceIdx !== null &&
                        activeSourceIdx >= 0 &&
                        activeSourceIdx !== idx &&
                        tft.itemInventory[activeSourceIdx]
                          ? combineComponents(tft.itemInventory[activeSourceIdx], itemId)
                          : null;
                      const previewDef = previewCraftId ? ITEM_DEFINITIONS[previewCraftId] : null;
                      const isHoveredDrop = pointerItemDrag?.moved && pointerItemDrag.hoverSlotIdx === idx;
                      return (
                        <button
                          key={`${itemId}_${idx}`}
                          data-item-slot-idx={idx}
                          onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            e.preventDefault();
                            const r = e.currentTarget.getBoundingClientRect();
                            setHoveredItemAnchor({ left: r.right, top: r.top });
                            setPointerItemDrag({
                              pointerId: e.pointerId,
                              index: idx,
                              itemId,
                              startX: e.clientX,
                              startY: e.clientY,
                              curX: e.clientX,
                              curY: e.clientY,
                              moved: false,
                              hoverSlotIdx: null,
                              hoverHero: null,
                            });
                          }}
                          onPointerEnter={(e) => {
                            if (e.pointerType === 'mouse') {
                              const r = e.currentTarget.getBoundingClientRect();
                              setHoveredItemAnchor({ left: r.right, top: r.top });
                              setHoveredItemId(itemId);
                            }
                          }}
                          onPointerLeave={(e) => {
                            if (e.pointerType === 'mouse') {
                              setHoveredItemId((prev) => (prev === itemId ? null : prev));
                            }
                          }}
                          className={`forge-slot ${def.isComponent ? 'item-comp' : `item-full cat-${def.category}`} ${
                            isSel ? 'selected' : ''
                          } ${isBeingDragged ? 'dragging-src' : ''} ${previewDef ? 'craft-target is-craft-partner' : ''} ${
                            isHoveredDrop && previewDef ? 'craft-hover' : ''
                          }`}
                        >
                          <ItemIconArt itemId={itemId} size={36} />
                          {previewDef && previewCraftId && (
                            <span className="item-craft-tag">
                              <ItemIconArt itemId={previewCraftId} size={20} />
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Consumable Detail Tooltip (Magnetic Remover / Item Reforger / Champion Duplicator) */}
                {hoveredItemId &&
                  !pointerItemDrag?.moved &&
                  (hoveredItemId === 'magnetic_remover' ||
                    hoveredItemId === 'item_reforger' ||
                    hoveredItemId === 'champion_duplicator' ||
                    hoveredItemId === 'lesser_champion_duplicator') && (() => {
                    const meta =
                      hoveredItemId === 'magnetic_remover'
                        ? {
                            name: '磁性装备拆卸器',
                            badge: `消耗道具 · 当前持有 ×${tft.magneticRemovers}`,
                            desc: '拖动至任意已穿戴装备的己方英雄（或单击激活后再点英雄），将该英雄身上全部装备无损卸回装备栏。',
                            icon: <MagneticRemoverIconArt size={42} />,
                          }
                        : hoveredItemId === 'item_reforger'
                          ? {
                              name: '装备重铸器',
                              badge: `消耗道具 · 当前持有 ×${tft.itemReforgers}`,
                              desc: '拖动至已穿戴装备的己方英雄（或单击激活后再点英雄），卸下其所有装备并随机重铸为同阶新装备（散件→散件，成装→成装，神器→神器，光明→光明）。',
                              icon: <ItemReforgerIconArt size={42} />,
                            }
                          : hoveredItemId === 'lesser_champion_duplicator'
                            ? {
                                name: '次级英雄复制器（1–3费）',
                                badge: `普通复制器 · 当前持有 ×${tft.lesserDuplicators ?? 0}`,
                                desc: '仅限对 1 费、2 费、3 费己方英雄使用：拖动或单击作用于目标，立即在备战席克隆 1 张 1★ 相同英雄并自动合成升星（不可用于 4/5 费）。',
                                icon: <LesserChampionDuplicatorIconArt size={42} />,
                              }
                            : {
                                name: '英雄复制器（全费用 · 含4/5费）',
                                badge: `稀有金色复制器 · 当前持有 ×${tft.championDuplicators}`,
                                desc: '可对任意费用（含 4 费、5 费传说英雄）使用：立即在备战席克隆 1 张 1★ 相同英雄，凑齐即刻自动合成高星！',
                                icon: <ChampionDuplicatorIconArt size={42} />,
                              };
                    const tipStyle: React.CSSProperties | undefined = hoveredItemAnchor
                      ? {
                          position: 'fixed',
                          left: Math.min(hoveredItemAnchor.left + 10, Math.max(80, window.innerWidth - 340)),
                          top: Math.max(54, Math.min(hoveredItemAnchor.top, Math.max(54, window.innerHeight - 230))),
                          bottom: 'auto',
                          transform: 'none',
                        }
                      : undefined;
                    return (
                      <div className="tft-item-tooltip complete cat-artifact" style={tipStyle}>
                        <div className="tit-head" style={{ justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            {meta.icon}
                            <div>
                              <div className="tit-name">{meta.name}</div>
                              <div className="tit-badge">{meta.badge}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="popover-close-x"
                            style={{ pointerEvents: 'auto', flexShrink: 0 }}
                            aria-label="关闭道具详情"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setHoveredItemId(null);
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setHoveredItemId(null);
                            }}
                          >
                            ×
                          </button>
                        </div>
                        <p className="tit-desc">{meta.desc}</p>
                      </div>
                    );
                  })()}

                {/* Rich Floating RPG Item Attribute & Visual Icon Recipe Matrix Tooltip (对标《星穹弈境》!) */}
                {hoveredItemId &&
                  !pointerItemDrag?.moved &&
                  hoveredItemId !== 'magnetic_remover' &&
                  hoveredItemId !== 'item_reforger' &&
                  hoveredItemId !== 'champion_duplicator' &&
                  hoveredItemId !== 'lesser_champion_duplicator' &&
                  ITEM_DEFINITIONS[hoveredItemId] && (() => {
                  const idf = ITEM_DEFINITIONS[hoveredItemId];
                  const statChips = formatItemStatChips(idf.id);
                  const craftOutcomes = idf.isComponent ? getComponentCraftOutcomes(idf.id) : [];
                  const invCounts = new Map<ItemId, number>();
                  for (const invId of tft.itemInventory) {
                    invCounts.set(invId, (invCounts.get(invId) ?? 0) + 1);
                  }
                  const canPairInBag = (partnerId: ItemId): boolean => {
                    if (partnerId === idf.id) return (invCounts.get(idf.id) ?? 0) >= 2;
                    return (invCounts.get(idf.id) ?? 0) >= 1 && (invCounts.get(partnerId) ?? 0) >= 1;
                  };
                  const tierTag =
                    idf.category === 'radiant'
                      ? '✨ 光明武器 · 拖给 3D 英雄穿戴'
                      : idf.category === 'artifact'
                        ? '🔨 星锻神器 · 拖给 3D 英雄穿戴'
                        : idf.category === 'tactician'
                          ? '👑 人口冠冕 · +1 最大人口（背包/穿戴均生效）'
                          : idf.category === 'emblem'
                            ? '📖 转职纹章 · 赋予携带者对应羁绊'
                            : idf.category === 'special_component'
                              ? '🍳 转职散件 · 与散件合纹章 / 锅铲双合冠冕'
                              : idf.isComponent
                                ? '基础散件 · 可拖至另一散件合大件或纹章'
                                : '✦ 成品神装 · 拖给 3D 英雄穿戴';
                  const estH = idf.isComponent ? 350 : 240;
                  const tipStyle: React.CSSProperties | undefined = hoveredItemAnchor
                    ? {
                        position: 'fixed',
                        left: Math.min(hoveredItemAnchor.left + 10, Math.max(80, window.innerWidth - 360)),
                        top: Math.max(54, Math.min(hoveredItemAnchor.top, Math.max(54, window.innerHeight - estH - 16))),
                        bottom: 'auto',
                        transform: 'none',
                      }
                    : undefined;
                  return (
                    <div
                      className={`tft-item-tooltip ${
                        idf.isComponent
                          ? `comp has-recipe-matrix ${idf.category === 'special_component' ? 'is-special-comp' : ''}`
                          : `complete cat-${idf.category}`
                      }`}
                      style={tipStyle}
                    >
                      <div className="tit-head" style={{ justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <ItemIconArt itemId={idf.id} size={42} />
                          <div>
                            <div className="tit-name">{idf.name}</div>
                            <div className="tit-badge">{tierTag}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="popover-close-x"
                          style={{ pointerEvents: 'auto', flexShrink: 0 }}
                          aria-label="关闭装备详情"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setHoveredItemId(null);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setHoveredItemId(null);
                          }}
                        >
                          ×
                        </button>
                      </div>
                      {statChips.length > 0 && (
                        <div className="tit-stat-chips">
                          {statChips.map((chip) => (
                            <span key={chip} className="tit-stat-chip">
                              {chip}
                            </span>
                          ))}
                        </div>
                      )}
                      <p className="tit-desc">{idf.description}</p>
                      {idf.recipe && (
                        <div className="tit-recipe-row">
                          <span>合成配方：</span>
                          <ItemIconArt itemId={idf.recipe[0]} size={24} />
                          <span className="tit-op">+</span>
                          <ItemIconArt itemId={idf.recipe[1]} size={24} />
                          <span className="tit-op">=</span>
                          <ItemIconArt itemId={idf.id} size={24} />
                        </div>
                      )}
                      {craftOutcomes.length > 0 && (
                        <div className="tit-matrix-wrap">
                          <div className="tit-matrix-head">
                            <span>
                              {idf.category === 'special_component'
                                ? `✨ ${idf.name} 可合成全部转职勋章与冠冕（${craftOutcomes.length}种）`
                                : `🔨 可合成配方速查（绿框=当前背包可直接合成）`}
                            </span>
                          </div>
                          <div className="tit-matrix-grid">
                            {craftOutcomes.map((row) => {
                              const resDef = ITEM_DEFINITIONS[row.resultId];
                              const readyNow = canPairInBag(row.partnerId);
                              return (
                                <div
                                  key={`${idf.id}_${row.partnerId}`}
                                  className={`tit-matrix-cell ${readyNow ? 'is-ready' : ''} ${
                                    row.isTactician ? 'is-crown' : row.isEmblem ? 'is-emblem' : ''
                                  }`}
                                >
                                  <span className="tmc-formula">
                                    <ItemIconArt itemId={row.partnerId} size={20} />
                                    <em className="tmc-arrow">→</em>
                                    <ItemIconArt itemId={row.resultId} size={22} />
                                  </span>
                                  <span className="tmc-name">
                                    {resDef?.shortName ?? row.resultId}
                                    {readyNow && <i className="tmc-ready-dot">可合</i>}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
          )}

          {/* === RIGHT EDGE AUTHENTIC 《星穹弈境》 TOGGLEABLE 8-PLAYER HP LADDER ⇄ BATTLE REPORT === */}
          <div className={`tft-right-rail ${dpsOpen || scoutedPlayer ? 'is-popover-active' : ''} ${dpsOpen ? 'mode-dps' : 'mode-players'}`}>
            {tft.enabled && !dpsOpen && tft.lobbyPlayers.length > 0 && (
              <div className="tft-hp-ladder">
                {tft.lobbyPlayers.map((p, rankIdx) => {
                  const hpPct = Math.max(0, Math.min(100, p.hp));
                  const barTone = hpPct > 55 ? 'hp-high' : hpPct > 25 ? 'hp-mid' : 'hp-low';
                  const streakFlameTier =
                    p.alive && p.streak > 5 ? 3 : p.alive && p.streak === 5 ? 2 : p.alive && p.streak >= 3 ? 1 : 0;
                  const isPossibleNext =
                    !p.isHuman &&
                    p.alive &&
                    !p.isCurrentOpponent &&
                    tft.possibleNextOpponents.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      className={`tft-player-pill ${!p.alive ? 'dead' : ''} ${p.isHuman ? 'is-me' : ''} ${
                        p.isCurrentOpponent ? 'is-opp' : ''
                      } ${isPossibleNext ? 'is-possible-opp' : ''} ${
                        streakFlameTier > 0 ? `streak-fire-${streakFlameTier}` : ''
                      } ${
                        tft.spectatedPlayerId === p.id || (!tft.spectatedPlayerId && p.isHuman)
                          ? 'is-viewing-3d'
                          : ''
                      } ${scoutedPlayer?.id === p.id ? 'is-expanded-mobile' : ''}`}
                      onClick={() => {
                        if (tft.spectating) {
                          void engineRef.current?.setScoutTarget(p.id);
                          setScoutedPlayer(null);
                        } else if (p.isHuman) {
                          void engineRef.current?.setScoutTarget(null);
                          setScoutedPlayer(null);
                        } else {
                          const alreadyViewing = tft.spectatedPlayerId === p.id;
                          if (!alreadyViewing) {
                            setDpsScope('current');
                            void engineRef.current?.setScoutTarget(p.id);
                          }
                          setScoutedPlayer(p);
                        }
                      }}
                      title={
                        p.isHuman && !tft.spectating
                          ? '点击回到自己的 3D 棋盘（快捷键 Space）'
                          : `点击查看 ${p.name}（Lv.${p.level} · ${p.gold}金）`
                      }
                    >
                      {/* Official TFT Mobile Star-Up Slide-Out Drawer Toast (slides left for 2.2s then retracts!) */}
                      {(() => {
                        const toast = starUpToasts.find((t) => t.playerId === p.id);
                        if (!toast) return null;
                        const tCfg = toast.configId ? UNIT_CONFIG_MAP[toast.configId] : undefined;
                        return (
                          <div key={toast.id} className={`tp-starup-drawer star-${toast.star}`}>
                            <div className={`tpsd-portrait cost-${toast.cost}`}>
                              {tCfg ? (
                                <ChampionCardArt
                                  configId={tCfg.id}
                                  role={tCfg.role}
                                  traits={tCfg.traits}
                                  cost={Math.max(1, Math.min(5, tCfg.cost)) as 1 | 2 | 3 | 4 | 5}
                                />
                              ) : (
                                <span>★</span>
                              )}
                            </div>
                            <div className="tpsd-meta">
                              <span className="tpsd-hero">{toast.heroName}</span>
                              <span className={`tpsd-stars star-${toast.star}`}>
                                {'★'.repeat(toast.star)}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="tp-info">
                        <span className={`tp-name-slim ${p.isHuman ? 'is-me' : ''}`}>
                          {p.name.replace(' (你)', '')}
                        </span>
                        <span className="tp-hp-row">
                          {p.isCurrentOpponent ? (
                            <em className="tp-opp-now" title={tft.scheduledOpponentIsGhost ? '本轮幽灵对手' : '本轮交战对手'}>
                              <GameIcon name={tft.scheduledOpponentIsGhost ? 'eye' : 'sword'} size={10} color="#ff9d7a" />
                            </em>
                          ) : isPossibleNext ? (
                            <em className="tp-opp-forecast" title="下回合可能遇到的对手">
                              <GameIcon name="sword" size={9} color="#9ec5e8" />
                            </em>
                          ) : null}
                          <b className="tp-hp-num">
                            {p.alive ? p.hp : <GameIcon name="skull" size={11} color="#94a3b8" />}
                          </b>
                        </span>
                      </div>
                      <div
                        className={`tp-avatar-stage ${streakFlameTier > 0 ? `fire-tier-${streakFlameTier}` : ''}`}
                        title={
                          streakFlameTier === 3
                            ? `极焰！${p.streak} 连胜`
                            : streakFlameTier === 2
                              ? `大火！${p.streak} 连胜`
                              : streakFlameTier === 1
                                ? `小火 · ${p.streak} 连胜`
                                : undefined
                        }
                      >
                        <svg className="tp-hp-ring-svg" viewBox="0 0 40 40" aria-hidden="true">
                          <circle cx="20" cy="20" r="17.5" className="tp-ring-track" />
                          <circle
                            cx="20"
                            cy="20"
                            r="17.5"
                            className={`tp-ring-fill ${p.isHuman ? 'is-me' : barTone}`}
                            strokeDasharray={110}
                            strokeDashoffset={110 * (1 - hpPct / 100)}
                          />
                        </svg>
                        {streakFlameTier > 0 && (
                          <span className={`tp-fire-vfx tier-${streakFlameTier}`} aria-hidden="true">
                            <span className="tp-fire-halo" />
                            <svg className="tp-fire-svg" viewBox="0 0 64 72" fill="none">
                              <defs>
                                <linearGradient id={`fOut-${p.id}`} x1="32" y1="68" x2="32" y2="4" gradientUnits="userSpaceOnUse">
                                  <stop offset="0%" stopColor={streakFlameTier === 3 ? '#22d3ee' : streakFlameTier === 2 ? '#dc2626' : '#ea580c'} />
                                  <stop offset="52%" stopColor={streakFlameTier === 3 ? '#a855f7' : streakFlameTier === 2 ? '#f97316' : '#f59e0b'} />
                                  <stop offset="100%" stopColor={streakFlameTier === 3 ? '#f472b6' : '#fde047'} stopOpacity="0.15" />
                                </linearGradient>
                                <linearGradient id={`fMid-${p.id}`} x1="32" y1="66" x2="32" y2="12" gradientUnits="userSpaceOnUse">
                                  <stop offset="0%" stopColor={streakFlameTier === 3 ? '#67e8f9' : '#f97316'} />
                                  <stop offset="65%" stopColor={streakFlameTier === 3 ? '#e879f9' : '#facc15'} />
                                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.2" />
                                </linearGradient>
                                <linearGradient id={`fCore-${p.id}`} x1="32" y1="60" x2="32" y2="20" gradientUnits="userSpaceOnUse">
                                  <stop offset="0%" stopColor={streakFlameTier === 3 ? '#e0f2fe' : '#fef08a'} />
                                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.85" />
                                </linearGradient>
                              </defs>
                              <path
                                className="tp-flame-layer fl-outer"
                                d={
                                  streakFlameTier === 3
                                    ? 'M8 50 C4 36 10 22 16 14 C15 24 20 26 22 18 C24 10 29 3 32 1 C35 4 40 12 42 19 C45 25 49 20 49 12 C56 21 60 35 56 50 C52 62 43 68 32 68 C21 68 12 62 8 50 Z'
                                    : streakFlameTier === 2
                                      ? 'M10 50 C6 38 12 24 18 17 C18 25 22 26 25 19 C28 12 30 7 32 4 C35 8 38 14 40 20 C43 26 47 22 47 16 C53 25 57 38 54 50 C50 61 42 67 32 67 C22 67 14 61 10 50 Z'
                                      : 'M12 51 C10 41 15 30 21 24 C22 30 25 30 28 24 C30 19 31 15 32 12 C34 16 36 20 38 25 C41 30 44 27 45 23 C50 30 53 41 51 51 C48 60 41 66 32 66 C23 66 15 60 12 51 Z'
                                }
                                fill={`url(#fOut-${p.id})`}
                              />
                              <path
                                className="tp-flame-layer fl-mid"
                                d={
                                  streakFlameTier >= 2
                                    ? 'M14 51 C12 40 17 28 23 22 C24 28 28 28 32 13 C36 25 40 28 42 21 C47 28 52 40 50 51 C47 60 40 65 32 65 C24 65 17 60 14 51 Z'
                                    : 'M16 52 C15 44 19 35 24 30 C26 34 29 33 32 21 C35 32 39 34 41 29 C46 35 49 44 48 52 C45 60 39 64 32 64 C25 64 19 60 16 52 Z'
                                }
                                fill={`url(#fMid-${p.id})`}
                              />
                              {streakFlameTier >= 2 && (
                                <path
                                  className="tp-flame-layer fl-core"
                                  d="M21 53 C20 44 25 34 32 23 C39 34 44 44 43 53 C40 60 36 63 32 63 C28 63 24 60 21 53 Z"
                                  fill={`url(#fCore-${p.id})`}
                                />
                              )}
                            </svg>
                            <span className="tp-fire-spark s1" />
                            <span className="tp-fire-spark s2" />
                            {streakFlameTier >= 2 && <span className="tp-fire-spark s3" />}
                            {streakFlameTier >= 2 && <span className="tp-fire-spark s4" />}
                            {streakFlameTier === 3 && <span className="tp-fire-spark s5" />}
                            {streakFlameTier === 3 && <span className="tp-fire-spark s6" />}
                            <span className={`tp-streak-num tier-${streakFlameTier}`}>{p.streak}</span>
                          </span>
                        )}
                        <div
                          className={`tp-avatar ${p.isHuman ? 'is-me-avatar' : ''}`}
                          style={{
                            borderColor:
                              streakFlameTier === 3
                                ? '#67e8f9'
                                : streakFlameTier === 2
                                  ? '#fb923c'
                                  : streakFlameTier === 1
                                    ? '#fbbf24'
                                    : p.isHuman
                                      ? '#ffd86b'
                                      : p.avatarColor,
                            background: p.isHuman
                              ? 'radial-gradient(circle, rgba(255,216,107,0.55), #2d1f06)'
                              : `radial-gradient(circle, ${p.avatarColor}66, #0b1628)`,
                          }}
                        >
                          <GameIcon
                            name={p.isHuman ? 'crown' : 'user'}
                            size={13}
                            color={p.isHuman ? '#ffe68e' : '#d6e6ff'}
                          />
                        </div>
                        <em className="tp-lvl-dot">{p.level}</em>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {dpsOpen && (() => {
              const showLast = dpsScope === 'last' && tft.lastRoundReport.length > 0;
              const rows = showLast
                ? [...tft.lastRoundReport]
                    .sort((a, b) => {
                      const av = dpsTab === 'taken' ? a.damageTaken : dpsTab === 'heal' ? a.healingDone : a.damageDealt;
                      const bv = dpsTab === 'taken' ? b.damageTaken : dpsTab === 'heal' ? b.healingDone : b.damageDealt;
                      return bv - av;
                    })
                    .slice(0, 6)
                : damageBoard;
              const rowMax = Math.max(
                1,
                ...rows.map((u) => (dpsTab === 'taken' ? u.damageTaken : dpsTab === 'heal' ? u.healingDone : u.damageDealt)),
              );
              const totalSplit =
                tft.damageBreakdown.physical + tft.damageBreakdown.magic + tft.damageBreakdown.trueDmg;
              return (
                <div className="glass-card tft-dps-drawer is-compact-dps">
                  <div className="dps-scope-row">
                    <button
                      className={dpsScope === 'current' ? 'active' : ''}
                      onClick={() => setDpsScope('current')}
                      title="本回合战报"
                    >
                      本轮
                    </button>
                    <button
                      className={dpsScope === 'last' ? 'active' : ''}
                      disabled={tft.lastRoundReport.length === 0}
                      onClick={() => setDpsScope('last')}
                      title="上回合战报复盘"
                    >
                      上轮
                    </button>
                  </div>
                  <div className="dps-tab-bar">
                    <button
                      className={dpsTab === 'damage' ? 'active' : ''}
                      onClick={() => setDpsTab('damage')}
                      title="输出伤害"
                      aria-label="输出伤害"
                    >
                      <GameIcon name="sword" size={13} />
                    </button>
                    <button
                      className={dpsTab === 'taken' ? 'active' : ''}
                      onClick={() => setDpsTab('taken')}
                      title="承受伤害"
                      aria-label="承受伤害"
                    >
                      <GameIcon name="shield" size={13} />
                    </button>
                    <button
                      className={dpsTab === 'heal' ? 'active' : ''}
                      onClick={() => setDpsTab('heal')}
                      title="治疗与护盾"
                      aria-label="治疗与护盾"
                    >
                      <GameIcon name="heart" size={13} color="#5ef2a8" />
                    </button>
                  </div>
                  {dpsTab === 'damage' && dpsScope === 'current' && totalSplit > 0 && (
                    <div className="dps-split-wrap" title="物理 / 魔法 / 真实伤害占比">
                      <div className="dps-split-bar">
                        <span
                          className="split-phys"
                          style={{ width: `${(tft.damageBreakdown.physical / totalSplit) * 100}%` }}
                        />
                        <span
                          className="split-magic"
                          style={{ width: `${(tft.damageBreakdown.magic / totalSplit) * 100}%` }}
                        />
                        <span
                          className="split-true"
                          style={{ width: `${(tft.damageBreakdown.trueDmg / totalSplit) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {rows.length === 0 ? (
                    <div className="muted-tip">开战后统计</div>
                  ) : (
                    <>
                      {(() => {
                        const rowSum = Math.max(
                          1,
                          rows.reduce(
                            (sum, x) =>
                              sum + (dpsTab === 'taken' ? x.damageTaken : dpsTab === 'heal' ? x.healingDone : x.damageDealt),
                            0,
                          ),
                        );
                        return rows.map((u, rIdx) => {
                          const val = dpsTab === 'taken' ? u.damageTaken : dpsTab === 'heal' ? u.healingDone : u.damageDealt;
                          const pct = val > 0 ? Math.max(1, Math.round((val / rowSum) * 100)) : 0;
                          const fillCls =
                            dpsTab === 'taken'
                              ? 'meter-fill-taken'
                              : dpsTab === 'heal'
                                ? 'meter-fill-heal'
                                : u.team === 'player'
                                  ? 'meter-fill-player'
                                  : 'meter-fill-enemy';
                          const rawCid =
                            'configId' in u && typeof u.configId === 'string' && u.configId
                              ? u.configId
                              : (Object.values(UNIT_CONFIG_MAP).find((cfg) => cfg.name === u.name)?.id ?? '');
                          const hasPortrait = Boolean(rawCid && !rawCid.startsWith('creep') && !rawCid.startsWith('summon'));
                          return (
                            <div
                              key={`meter_${dpsScope}_${dpsTab}_${u.uid}`}
                              style={{ cursor: 'pointer' }}
                              title={`${u.name} (${val})`}
                              onClick={() => {
                                engineRef.current?.selectUnitByUid(u.uid);
                                setInspectorOpen(true);
                              }}
                            >
                              <div className="meter-row meter-row-avatar">
                                <span className="meter-hero-cell">
                                  <span className={`meter-hero-avatar-wrap ${u.team === 'player' ? 'is-ally' : 'is-foe'}`}>
                                    {hasPortrait ? (
                                      <img
                                        src={`/assets/champions/${rawCid}.jpg?v=orig230`}
                                        alt={u.name}
                                        className="meter-hero-avatar"
                                      />
                                    ) : (
                                      <span className="meter-hero-fallback">
                                        <GameIcon name="sword" size={12} color="#94a3b8" />
                                      </span>
                                    )}
                                    {rIdx === 0 && val > 0 && (
                                      <i className="meter-mvp-crown" aria-hidden="true">
                                        <GameIcon name="crown" size={10} color="#fde047" />
                                      </i>
                                    )}
                                    {'star' in u && u.star ? (
                                      <em className={`meter-avatar-star s${u.star}`}>{'★'.repeat(u.star)}</em>
                                    ) : null}
                                  </span>
                                  {'kills' in u && (u.kills ?? 0) > 0 && (
                                    <em className="meter-kills-tag gv-inline" title="本回合击杀数">
                                      <GameIcon name="skull" size={9} />{u.kills}
                                    </em>
                                  )}
                                </span>
                                <span className="meter-val-pct">
                                  <b>{val}</b>
                                  {pct > 0 && <em>{pct}%</em>}
                                </span>
                              </div>
                              <div className="meter-bar">
                              {dpsTab === 'damage' &&
                              val > 0 &&
                              ((u.physDamageDealt ?? 0) + (u.magicDamageDealt ?? 0) + (u.trueDamageDealt ?? 0) > 0) ? (
                                <div
                                  className="meter-split-bar"
                                  style={{ width: `${Math.max(6, (val / rowMax) * 100)}%` }}
                                  title={`物理 ${u.physDamageDealt ?? 0} · 魔法 ${u.magicDamageDealt ?? 0} · 真伤 ${u.trueDamageDealt ?? 0}`}
                                >
                                  <span
                                    className="split-phys"
                                    style={{
                                      width: `${((u.physDamageDealt ?? 0) / Math.max(1, (u.physDamageDealt ?? 0) + (u.magicDamageDealt ?? 0) + (u.trueDamageDealt ?? 0))) * 100}%`,
                                    }}
                                  />
                                  <span
                                    className="split-magic"
                                    style={{
                                      width: `${((u.magicDamageDealt ?? 0) / Math.max(1, (u.physDamageDealt ?? 0) + (u.magicDamageDealt ?? 0) + (u.trueDamageDealt ?? 0))) * 100}%`,
                                    }}
                                  />
                                  <span
                                    className="split-true"
                                    style={{
                                      width: `${((u.trueDamageDealt ?? 0) / Math.max(1, (u.physDamageDealt ?? 0) + (u.magicDamageDealt ?? 0) + (u.trueDamageDealt ?? 0))) * 100}%`,
                                    }}
                                  />
                                </div>
                              ) : (
                                <div
                                  className={fillCls}
                                  style={{ width: `${Math.max(4, (val / rowMax) * 100)}%` }}
                                />
                              )}
                            </div>
                          </div>
                        );
                      });
                      })()}
                    </>
                  )}
                </div>
              );
            })()}

            {/* Floating mini scout popup removed — clicking any player enters full 3D top-half scouting directly! */}
          </div>

          {/* === ON-DEMAND FLOATING HERO INSPECTOR CARD (Official TFT Mobile 10-Stat Design!) === */}
          {!tft.carouselActive && inspectorOpen && selectedSnapshot && selectedConfig && (
            <TftHeroInspectorCard
              unit={selectedSnapshot}
              config={selectedConfig}
              itemInventory={tft.itemInventory}
              canSell={selectedSnapshot.team === 'player' && !tft.spectating && !tft.spectatedPlayerId}
              onClose={() => setInspectorOpen(false)}
              onSell={(uid) => engineRef.current?.sellUnit(uid)}
              onInspectItem={(itemId) => setHoveredItemId((prev) => (prev === itemId ? null : itemId))}
            />
          )}

          {/* === BOTTOM AAA 《星穹弈境 / 星穹弈境》 SHOP & CIRCULAR MEDALLION DOCK (or Broadcast Spectate / Scouting Dock!) === */}
          {tft.spectating ? (
            <button
              type="button"
              className="spectate-return-fab"
              onClick={() => {
                if (tft.matchResult !== 'playing') {
                  engineRef.current?.exitPostEliminationSpectateToSummary();
                  setSettlementConfirmed(true);
                  return;
                }
                engineRef.current?.stopSpectateAndReturnToLobby();
                void onlineClient
                  .fetchMyActiveRoom()
                  .then((activeRoom) => {
                    setAppScreen(activeRoom ? 'room' : 'lobby');
                  })
                  .catch(() => {
                    setAppScreen('lobby');
                  });
              }}
              title={tft.matchResult !== 'playing' ? '退出观战并返回结算' : '退出观战并返回大厅'}
              aria-label={tft.matchResult !== 'playing' ? '退出观战并返回结算' : '退出观战并返回大厅'}
            >
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path className="srf-board" d="M9 15 L39 15 L33 35 L15 35 Z" />
                <path className="srf-line" d="M15 22 H33 M17 28 H31" />
              </svg>
            </button>
          ) : tft.spectatedPlayerId && !tft.carouselActive ? (
            /* While scouting another player: Shop is strictly hidden & locked; single-line return bar shown! */
            <button
              type="button"
              className="spectate-return-fab"
              onClick={() => {
                setScoutedPlayer(null);
                void engineRef.current?.setScoutTarget(null);
              }}
              title="返回自己的战场"
              aria-label="返回自己的战场"
            >
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <path className="srf-board" d="M9 15 L39 15 L33 35 L15 35 Z" />
                <path className="srf-line" d="M15 22 H33 M17 28 H31" />
              </svg>
            </button>
          ) : tft.carouselActive ? null : tft.enabled && shopCollapsed ? (
            /* Official TFT Mobile Golden-Thumb Dual Corner Orbs (Left: Circular XP w/ Ice-Blue Arc, Right: Circular Gold/Shop Toggle w/ Streak Badge!) */
            <div className={`tft-mobile-corner-orbs ${tft.draggingSell ? 'is-hidden-for-sell' : ''}`}>
              {(() => {
                const xpNeeded = Math.max(1, tft.xpToNext || 1);
                const xpPct = tft.level >= 10 ? 1 : Math.min(1, tft.xp / xpNeeded);
                const r = 34;
                const circ = 2 * Math.PI * r;
                return (
                  <button
                    type="button"
                    className="tmo-orb tmo-xp-orb"
                    disabled={tft.level >= 10 || tft.gold < 4}
                    onClick={() => {
                      if (tftPrefs.hapticEnabled && navigator.vibrate) navigator.vibrate(14);
                      engineRef.current?.buyPlayerXp();
                    }}
                    title="点击花费 4 金币购买经验值（快捷键 F）"
                  >
                    <svg className="tmo-xp-ring" viewBox="0 0 78 78">
                      <circle cx="39" cy="39" r={r} className="tmo-ring-bg" />
                      <circle
                        cx="39"
                        cy="39"
                        r={r}
                        className="tmo-ring-fg"
                        strokeDasharray={circ}
                        strokeDashoffset={circ * (1 - xpPct)}
                      />
                    </svg>
                    <span className="tmo-xp-frac">{tft.level >= 10 ? 'MAX' : `${tft.xp}/${tft.xpToNext}`}</span>
                    <strong className="tmo-xp-lbl">购买经验</strong>
                    <span className="tmo-xp-cost gv-inline"><GameIcon name="gold" size={11} color="#ffd866" /> 4</span>
                    <em className="tmo-lvl-badge">{tft.level}</em>
                  </button>
                );
              })()}

              <div className="tmo-right-stack">
                <button
                  type="button"
                  className="tmo-orb tmo-gold-orb"
                  onClick={() => {
                    if (tftPrefs.hapticEnabled && navigator.vibrate) navigator.vibrate(12);
                    setShopCollapsed(false);
                  }}
                  title="点击展开英雄商店面板（快捷键 S）"
                >
                  {(tft.streak >= 2 || tft.streak <= -3) && (
                    <em className={`tmo-streak-badge gv-inline ${tft.streak > 0 ? 'win' : 'loss'}`}>
                      <GameIcon name={tft.streak > 0 ? 'flame' : 'frost'} size={10} />
                      <span>{Math.abs(tft.streak)}</span>
                    </em>
                  )}
                  <span className="tmo-gold-num gv-inline"><GameIcon name="gold" size={12} color="#ffd866" /> {tft.gold}</span>
                  <span className="tmo-shop-hint">展开商店</span>
                </button>
              </div>
            </div>
          ) : tft.enabled ? (
            <div className={`tft-pro-dock ${tft.draggingSell ? 'is-hidden-for-sell' : ''}`}>
              {/* LEFT CIRCULAR BLUE-GOLD【购买经验】MEDALLION (Hover preview strictly desktop mouse-only, NEVER stuck on touch/mobile!) */}
              <div
                className="dock-left-orb-wrap"
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse' && window.innerWidth > 960) setXpOddsHover(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') setXpOddsHover(false);
                }}
              >
                {xpOddsHover && tft.level < 10 && (() => {
                  const diffRows = getLevelUpOddsDiff(tft.effectiveShopLevel ?? tft.level);
                  const goldNeed = Math.ceil(Math.max(0, tft.xpToNext - tft.xp) / 4) * 4;
                  if (diffRows.length === 0) return null;
                  return (
                    <div className="xp-odds-diff-popover">
                      <div className="xod-title">
                        <span>升至 Lv.{tft.level + 1} 刷卡概率（需 {goldNeed} 金）</span>
                        <button
                          type="button"
                          className="xod-close-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setXpOddsHover(false);
                          }}
                          aria-label="关闭概率预览"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="xod-rows">
                        {diffRows.map((r) => (
                          <div key={r.cost} className={`xod-row cost-${r.cost}`}>
                            <span>{r.cost}费卡</span>
                            <span>
                              {r.curPct}% → <b>{r.nextPct}%</b>
                              {r.delta !== 0 && (
                                <em className={r.delta > 0 ? 'is-up' : 'is-down'}>
                                  {r.delta > 0 ? ` +${r.delta}%` : ` ${r.delta}%`}
                                </em>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                      {!isTouchOrTabletDevice && (
                        <div className="xod-foot">快捷键 F 买经验 · Shift+F 一键买满升级</div>
                      )}
                    </div>
                  );
                })()}
                <button
                  type="button"
                  className={`tmo-orb tmo-xp-orb${tft.gold < 4 || tft.xpToNext <= 0 ? ' is-unaffordable' : ''}`}
                  disabled={tft.level >= 10 || tft.gold < 4}
                  onClick={(e) => {
                    setXpOddsHover(false);
                    if (e.shiftKey) {
                      engineRef.current?.buyXpToNextLevel();
                    } else {
                      engineRef.current?.buyPlayerXp();
                    }
                  }}
                  title="点击购买 4 点经验值（快捷键 F · Shift+F 一键买满升级）"
                >
                  <svg className="tmo-xp-ring" viewBox="0 0 78 78">
                    <circle cx="39" cy="39" r={34} className="tmo-ring-bg" />
                    <circle
                      cx="39"
                      cy="39"
                      r={34}
                      className="tmo-ring-fg"
                      strokeDasharray={2 * Math.PI * 34}
                      strokeDashoffset={
                        2 * Math.PI * 34 * (1 - (tft.level >= 10 ? 1 : Math.min(1, tft.xp / Math.max(1, tft.xpToNext || 1))))
                      }
                    />
                  </svg>
                  <span className="tmo-xp-frac">{tft.level >= 10 ? 'MAX' : `${tft.xp}/${tft.xpToNext}`}</span>
                  <strong className="tmo-xp-lbl">购买经验</strong>
                  <span className="tmo-xp-cost gv-inline"><GameIcon name="gold" size={11} color="#ffd866" /> 4</span>
                  <em className="tmo-lvl-badge">{tft.level}</em>
                </button>
              </div>

              {/* CENTER BEVELED BRONZE-GOLD SHOP FRAME WITH 5 REAL SPLASH PORTRAIT CARDS! */}
              <div className={`tft-shop-tray ${tft.shopLocked ? 'is-shop-locked' : ''}`}>
                {/* Top Strip of Shop Tray: Tier Odds + Lock + Quick Action */}
                <div className="shop-tray-topbar">
                  <div className="odds-pill-wrap">
                    <button
                      type="button"
                      className={`odds-pill-strip clickable ${oddsTableOpen ? 'active' : ''}`}
                      onClick={() => setOddsTableOpen((v) => !v)}
                      title="点击查看 Lv.1–Lv.10 全等级商店刷卡概率对照表"
                    >
                      {tft.shopOdds.map((p, i) => (
                        <span key={i} className={`odd-dot odd-c${i + 1}`}>
                          <i>●</i> {p}%
                        </span>
                      ))}
                      <em className="odds-table-hint"><GameIcon name="chart" size={12} /></em>
                    </button>
                    {oddsTableOpen && (
                      <div className="shop-odds-matrix-popover" onClick={(e) => e.stopPropagation()}>
                        <div className="som-head">
                          <strong className="gv-inline">
                            <GameIcon name="chart" size={13} color="#74e8ff" /> 商店刷卡概率表
                            {(tft.effectiveShopLevel ?? tft.level) > tft.level && (
                              <em className="som-he-tag"> · 高端购物 Lv.{tft.effectiveShopLevel}</em>
                            )}
                          </strong>
                          <button type="button" className="seat-kick-btn" onClick={() => setOddsTableOpen(false)}>
                            ✕
                          </button>
                        </div>
                        <div className="som-table">
                          <div className="som-row is-head">
                            <span>等级</span>
                            <span className="c1">1费</span>
                            <span className="c2">2费</span>
                            <span className="c3">3费</span>
                            <span className="c4">4费</span>
                            <span className="c5">5费</span>
                          </div>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lv) => {
                            const row = SHOP_ODDS_BY_LEVEL[lv] ?? [100, 0, 0, 0, 0];
                            const isCur = lv === (tft.effectiveShopLevel ?? tft.level);
                            return (
                              <div key={lv} className={`som-row ${isCur ? 'is-current' : ''}`}>
                                <span>Lv.{lv}</span>
                                <span className="c1">{row[0]}%</span>
                                <span className="c2">{row[1]}%</span>
                                <span className="c3">{row[2]}%</span>
                                <span className="c4">{row[3]}%</span>
                                <span className="c5">{row[4]}%</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="tray-top-tools">
                    <div className="tray-icon-bar" role="toolbar" aria-label="商店快捷操作">
                      <button
                        type="button"
                        className={`tray-icon-btn tray-lock-pill ${tft.shopLocked ? 'locked' : ''}`}
                        onClick={() => engineRef.current?.toggleShopLock()}
                        title={tft.shopLocked ? '已锁定商店（点击或按 L 解锁）' : '锁定商店（保留当前 5 张卡牌，快捷键 L）'}
                        aria-label={tft.shopLocked ? '解锁商店' : '锁定商店'}
                      >
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="4" y="11" width="16" height="10" rx="2" />
                          {tft.shopLocked ? (
                            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                          ) : (
                            <path d="M8 11V7a4 4 0 0 1 7.6-1.6" />
                          )}
                        </svg>
                      </button>
                      <button
                        type="button"
                        className="tray-icon-btn tray-planner-pill"
                        onClick={() => setPlannerOpen(true)}
                        title="阵容规划器（快捷键 T）"
                        aria-label="阵容规划器"
                      >
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="4" width="18" height="16" rx="2.5" />
                          <path d="M8 9h8M8 13h8M8 17h5" />
                        </svg>
                      </button>
                    </div>
                    {tft.matchResult !== 'playing' && (
                      <button className="tray-cta-btn gv-inline" onClick={() => setAppScreen('room')}>
                        <GameIcon name={tft.matchResult === 'champion' ? 'crown' : 'refresh'} size={13} color="#1b1000" />
                        <span>{tft.matchResult === 'champion' ? '再开' : '重开'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 5 Large Official Splash Portrait Cards + PC/Pad Drag-to-Sell Drop Zone */}
                <div className="shop-cards-stage">
                  {!isMobileLandscape && tft.draggingSell && (
                    <div className={`pc-shop-sell-overlay ${tft.draggingSell.overZone ? 'hot' : ''}`}>
                      <span className="psso-label">
                        {tft.draggingSell.overZone ? '松手出售' : '拖到此处出售'} {tft.draggingSell.name}
                      </span>
                      <span className="psso-price gv-inline">
                        <GameIcon name="gold" size={16} color="#ffd866" />
                        <b>+{tft.draggingSell.refundGold}</b>
                      </span>
                    </div>
                  )}
                  <div className="tft-cards-grid">
                    {tft.shop.map((card) => {
                      const cfg = UNIT_CONFIG_MAP[card.configId];
                      const heroRole = cfg?.role ?? 'warrior';
                      const isPlanned = !card.purchased && plannedChampionIds.includes(card.configId);
                      const mergeReq = tft.doubleJoyMode ? 2 : 3;
                      const combatPendingUpgrade =
                        hud.phase === 'combat' &&
                        !card.purchased &&
                        !card.willUpgradeTo &&
                        card.ownedCopies > 0 &&
                        card.ownedCopies + 1 >= mergeReq;
                      const isUnaffordable = !card.purchased && card.cost > tft.gold;
                      return (
                        <button
                          key={card.slotIndex}
                          disabled={card.purchased}
                          className={`tft-pro-card cost-${card.cost} ${card.purchased ? 'sold' : ''} ${
                            isUnaffordable ? 'is-unaffordable' : ''
                          } ${
                            !card.purchased && card.willUpgradeTo === 3
                              ? 'merge-ready merge-3star'
                              : !card.purchased && (card.willUpgradeTo === 2 || combatPendingUpgrade)
                                ? 'merge-ready merge-2star'
                                : ''
                          } ${isPlanned ? 'planner-match' : ''} ${card.cost === 5 && !card.purchased ? 'mythic-5-card' : ''} ${
                            card.cost === 4 && !card.purchased ? 'epic-4-card' : ''
                          }`}
                          onClick={() => void engineRef.current?.buyShopSlot(card.slotIndex)}
                          onContextMenu={(e) => {
                            if (card.purchased) return;
                            e.preventDefault();
                            setShopPreviewCard({
                              slotIndex: card.slotIndex,
                              configId: card.configId,
                              cost: card.cost,
                            });
                          }}
                          title={
                            cfg?.skill
                              ? `${card.name}（${card.cost}费）· ${cfg.skill.name}：${cfg.skill.description}（右键查看1★/2★/3★详情）`
                              : `${card.name}（右键查看详情）`
                          }
                        >
                          {card.purchased ? (
                            <span className="sold-label">已购</span>
                          ) : (
                            <>
                              <div className="pro-card-art-area">
                                <ChampionCardArt
                                  configId={card.configId}
                                  role={heroRole}
                                  traits={card.traits}
                                  cost={card.cost}
                                />
                                {/* Pure Radiant Border & Light-Sweep VFX for 2★ / 3★ Merge Cards (Zero Cluttered Text Tags!) */}
                                {(card.willUpgradeTo === 3 || card.willUpgradeTo === 2 || combatPendingUpgrade) && (
                                  <span
                                    className={`merge-radiant-sweep ${card.willUpgradeTo === 3 ? 'tier-3' : 'tier-2'}`}
                                    aria-hidden="true"
                                  />
                                )}
                                {card.cost === 5 && (
                                  <>
                                    <span className="foil-sweep" aria-hidden="true" />
                                    <span className="mythic-spark s1" aria-hidden="true" />
                                    <span className="mythic-spark s2" aria-hidden="true" />
                                    <span className="mythic-spark s3" aria-hidden="true" />
                                  </>
                                )}
                                {card.cost === 4 && <span className="epic-sweep" aria-hidden="true" />}

                                {/* Subtle Alt+1~5 Quick-Buy Keycap (PC keyboard only; hidden on iPad/Pad/mobile touch) */}
                                {!isTouchOrTabletDevice && (
                                  <span className="shop-alt-keycap" aria-hidden="true">
                                    Alt+{card.slotIndex + 1}
                                  </span>
                                )}

                                {/* Clean Minimal Badge: ONLY Team Planner Pin if planned (Zero Pool/Contested/Merge Text Spam!) */}
                                {isPlanned && (
                                  <div className="pro-card-badges">
                                    <span className="card-planner-tag gv-inline">
                                      <GameIcon name="pin" size={10} />
                                      <span>阵容</span>
                                    </span>
                                  </div>
                                )}

                                {/* Bottom-left Stacked Translucent Traits (Highlights active board synergies & next-breakpoint activation!) */}
                                <div className="pro-card-traits">
                                  {card.traits.slice(0, 2).map((t) => {
                                    const syn = tft.synergies.find((s) => s.traitId === t);
                                    const matchesBoard = Boolean(syn);
                                    const alreadyOnBoard = hud.units.some(
                                      (u) => u.team === 'player' && !u.onBench && u.configId === card.configId,
                                    );
                                    const nextBp = syn
                                      ? TRAIT_DEFINITIONS[t]?.breakpoints.find((bp) => bp.minUnits > syn.count)
                                      : undefined;
                                    const triggersBreakpoint =
                                      Boolean(syn && !alreadyOnBoard && nextBp && syn.count + 1 >= nextBp.minUnits);
                                    return (
                                      <span
                                        key={t}
                                        className={`pro-trait-line ${matchesBoard ? 'matched-trait' : ''} ${
                                          triggersBreakpoint ? 'breakpoint-upgrade' : ''
                                        }`}
                                      >
                                        <i className="pro-trait-ic"><TraitVectorIcon traitId={t} size={11} /></i>
                                        {TRAIT_DEFINITIONS[t]?.name}
                                        {syn && (
                                          <em className="trait-cnt-mini">
                                            ({syn.count}/{nextBp ? nextBp.minUnits : syn.count})
                                          </em>
                                        )}
                                        {triggersBreakpoint && <em className="trait-up-pip"><GameIcon name="bolt" size={10} /></em>}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Cost-Tinted Metallic Footer Bar: Hero Name + Copy Progress Pips + Gold Cost */}
                              <div className={`pro-card-footer cost-foot-${card.cost}`}>
                                <span className="pro-card-name">{card.name}</span>
                                {card.ownedCopies > 0 && (
                                  <span
                                    className="card-copy-pips"
                                    title={`合星进度：当前拥有 ${card.ownedCopies} 张（本模式 ${mergeReq} 张升 2★）`}
                                  >
                                    {Array.from({ length: mergeReq }, (_, pi) => (
                                      <i
                                        key={pi}
                                        className={pi < (card.ownedCopies % mergeReq || mergeReq) ? 'filled' : ''}
                                      />
                                    ))}
                                  </span>
                                )}
                                <span className="pro-card-price">
                                  <i className="coin-dot">●</i> {card.cost}
                                </span>
                              </div>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Authentic 《星穹弈境》 Drag-to-Shop Sell Drop Zone */}
                  {tft.draggingSell && (
                    <div className={`sell-drop-overlay ${tft.draggingSell.overZone ? 'hot' : ''}`}>
                      <div className="sell-drop-icon"><GameIcon name="sell" size={30} color="#ffd866" /></div>
                      <div className="sell-drop-text">
                        <strong>
                          {tft.draggingSell.overZone ? '松开鼠标立即出售！' : '拖到此处出售英雄'}
                        </strong>
                        <span>
                          {'★'.repeat(tft.draggingSell.star)} {tft.draggingSell.name} · 返还{' '}
                          <b>+{tft.draggingSell.refundGold} 金币</b>
                          {tft.draggingSell.itemCount > 0
                            ? `（${tft.draggingSell.itemCount} 件装备退回装备栏）`
                            : ''}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT CIRCULAR GOLD【刷新】+【金币 / 连胜】MEDALLIONS (Matching Screenshot #2!) */}
              <div className="dock-right-medallions">
                {tft.uncollectedOrbs > 0 && !tft.carouselActive && !tft.pendingAugmentChoices && !tft.pendingAnvil && !shopCollapsed && (
                  <div
                    className={`orb-pickup-pill is-dock-anchored ${tft.uncollectedChampionOrbs > 0 ? 'has-champion' : ''}`}
                  >
                    <span className="opp-orb-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="16" height="16">
                        <circle
                          cx="12"
                          cy="12"
                          r="9"
                          fill={tft.uncollectedChampionOrbs > 0 ? '#a855f7' : '#38bdf8'}
                          stroke="rgba(255,255,255,0.65)"
                          strokeWidth="1.2"
                        />
                        <circle cx="9" cy="8.5" r="2.2" fill="#ffffff" opacity="0.85" />
                      </svg>
                    </span>
                    <span className="opp-text">
                      {tft.uncollectedChampionOrbs > 0
                        ? tft.benchCount >= 9
                          ? `英雄法球 ×${tft.uncollectedChampionOrbs} (满)`
                          : `英雄法球 ×${tft.uncollectedChampionOrbs}`
                        : `法球 ×${tft.uncollectedOrbs}`}
                    </span>
                    <button type="button" className="opp-pickup-btn" onClick={() => engineRef.current?.autoPickupAllOrbs()}>
                      <GameIcon name="sparkles" size={12} color="#161004" />
                      <span>拾取</span>
                    </button>
                  </div>
                )}
                <button
                  className={`tft-circle-btn reroll-medallion${tft.freeRerollsRemaining > 0 ? ' has-free-reroll' : ''}${
                    tft.gold < 2 && tft.freeRerollsRemaining <= 0 ? ' is-unaffordable' : ''
                  }`}
                  onClick={() => engineRef.current?.rerollShop()}
                  title={
                    tft.freeRerollsRemaining > 0
                      ? `免费刷新商店（剩余 ${tft.freeRerollsRemaining} 次，快捷键 D）`
                      : '花费 2 金币刷新商店（快捷键 D）'
                  }
                >
                  <span className="medallion-cost gv-inline">
                    {tft.freeRerollsRemaining > 0 ? (
                      <><GameIcon name="refresh" size={11} color="#74f8b8" /> 免费×{tft.freeRerollsRemaining}</>
                    ) : (
                      <><GameIcon name="gold" size={12} color="#ffd866" /> 2</>
                    )}
                  </span>
                  <span className="medallion-label">刷新</span>
                </button>

                <div
                  className="gold-medallion-wrap"
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && window.innerWidth > 960) setEconTooltipOpen(true);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') setEconTooltipOpen(false);
                  }}
                >
                  {(tft.streak >= 2 || tft.streak <= -3) && (
                    <span className={`medallion-streak gv-inline ${tft.streak > 0 ? 'win' : 'loss'}`}>
                      <GameIcon name={tft.streak > 0 ? 'flame' : 'frost'} size={11} />
                      <span>{tft.streak > 0 ? `${tft.streak}连胜` : `${Math.abs(tft.streak)}连败`}</span>
                    </span>
                  )}
                  <div
                    className="tft-gold-orb"
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEconTooltipOpen((v) => !v);
                    }}
                    title="点击查看 / 收起经济与连胜利息明细"
                  >
                    <span className="gold-orb-val gv-inline"><GameIcon name="gold" size={13} color="#ffd866" /> {tft.gold}</span>
                    <span className="gold-orb-interest">息+{tft.interest}</span>
                  </div>

                  {/* Authentic TFT / 星穹铸铲 Economy & Win/Loss Streak Breakdown Popover */}
                  {econTooltipOpen && (() => {
                    const streakAbs = Math.abs(tft.streak);
                    const streakGold = getStreakBonusGold(streakAbs);
                    const baseGold = getBaseRoundIncome(tft.roundIndex);
                    const projectedTotal = baseGold + tft.interest + streakGold;
                    const maxIntCap = tft.maxInterestCap ?? (tft.ownedAugments.includes('rich_get_richer') ? 7 : 5);
                    const nextInterestNeed =
                      tft.interest < maxIntCap ? Math.max(0, (tft.interest + 1) * 10 - tft.gold) : 0;
                    return (
                      <div className="tft-econ-popover" onClick={(e) => e.stopPropagation()}>
                        <div className="tep-title">
                          <span className="gv-inline"><GameIcon name="gold" size={13} color="#ffd866" /> 回合经济</span>
                          <button
                            type="button"
                            className="xod-close-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEconTooltipOpen(false);
                            }}
                            aria-label="关闭经济详情"
                          >
                            ✕
                          </button>
                        </div>
                        <div className="tep-rows">
                          <div><span>基础收入</span><strong>+{baseGold} 金</strong></div>
                          <div>
                            <span>存款利息{nextInterestNeed > 0 ? `（差 ${nextInterestNeed} 金）` : ''}</span>
                            <strong>+{tft.interest} / {maxIntCap} 金</strong>
                          </div>
                          <div className={tft.streak >= 2 ? 'is-win' : tft.streak <= -3 ? 'is-loss' : ''}>
                            <span className="gv-inline">
                              {tft.streak >= 2 ? (
                                <><GameIcon name="flame" size={12} color="#ff9b47" /> {tft.streak} 连胜</>
                              ) : tft.streak <= -3 ? (
                                <><GameIcon name="frost" size={12} color="#7ce2ff" /> {streakAbs} 连败</>
                              ) : (
                                '连胜/连败'
                              )}
                            </span>
                            <strong>+{streakGold} 金</strong>
                          </div>
                          <div className="tep-total"><span>下回合保底</span><strong>+{projectedTotal} 金</strong></div>
                        </div>
                        <div className="tep-note">
                          胜场+1金 · 2~3连+1 / 4连+2 / 5+连+3
                          {(tft.teamGoldValue ?? 0) > 0 ? ` · 身价 ${tft.teamGoldValue}金` : ''}
                          {tft.xpToNext > 0 ? ` · 升级需 ${Math.ceil(Math.max(0, tft.xpToNext - tft.xp) / 4) * 4}金` : ''}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Bottom-right mute button moved to top-left utility bar per TFT Mobile layout */}
              </div>
            </div>
          ) : (
            /* Classic Sandbox Control Dock for 9v9 / 5v5 */
            <div className="bottom-dock">
              <button className="btn btn-primary" onClick={() => engineRef.current?.resetToPrep()}>
                🔄 重置阵容
              </button>
              <button className="btn" onClick={handleReturnToLobby}>
                🏠 返回大厅
              </button>
              <button
                className={`btn ${!muted ? 'btn-active' : ''}`}
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  engineRef.current?.setMuted(next);
                }}
              >
                {muted ? '🔇 静音' : '🔊 音效/语音'}
              </button>
            </div>
          )}

          {/* Floating Cursor Ghost + Live Craft/Equip/Remover Preview when Dragging! */}
          {pointerItemDrag && pointerItemDrag.moved && (() => {
            if (pointerItemDrag.itemId === 'magnetic_remover') {
              const label = pointerItemDrag.hoverHero
                ? `🧲 松手拆下 ${'★'.repeat(pointerItemDrag.hoverHero.star)} ${pointerItemDrag.hoverHero.name} 的全部装备`
                : '🧲 拖动到任意已穿戴装备的己方 3D 英雄身上拆卸';
              return (
                <div
                  className="item-drag-ghost craft-glow"
                  style={{ left: `${pointerItemDrag.curX}px`, top: `${pointerItemDrag.curY}px` }}
                >
                  <MagneticRemoverIconArt size={32} />
                  <span className="drag-ghost-tip">{label}</span>
                </div>
              );
            }
            if (pointerItemDrag.itemId === 'item_reforger') {
              const label = pointerItemDrag.hoverHero
                ? `🔄 松手重铸 ${'★'.repeat(pointerItemDrag.hoverHero.star)} ${pointerItemDrag.hoverHero.name} 的全部装备`
                : '🔄 拖动到任意已穿戴装备的己方 3D 英雄身上重铸';
              return (
                <div
                  className="item-drag-ghost craft-glow"
                  style={{ left: `${pointerItemDrag.curX}px`, top: `${pointerItemDrag.curY}px` }}
                >
                  <ItemReforgerIconArt size={32} />
                  <span className="drag-ghost-tip">{label}</span>
                </div>
              );
            }
            if (pointerItemDrag.itemId === 'champion_duplicator') {
              const label = pointerItemDrag.hoverHero
                ? `🧬 松手复制 1★ ${pointerItemDrag.hoverHero.name} 至备战席`
                : '🧬 拖动到任意己方英雄（含4/5费）克隆 1★ 拷贝';
              return (
                <div
                  className="item-drag-ghost craft-glow"
                  style={{ left: `${pointerItemDrag.curX}px`, top: `${pointerItemDrag.curY}px` }}
                >
                  <ChampionDuplicatorIconArt size={32} />
                  <span className="drag-ghost-tip">{label}</span>
                </div>
              );
            }
            if (pointerItemDrag.itemId === 'lesser_champion_duplicator') {
              const label = pointerItemDrag.hoverHero
                ? `🧬 松手复制 1★ ${pointerItemDrag.hoverHero.name}（限1-3费）`
                : '🧬 拖动到 1–3 费己方英雄身上克隆 1★ 拷贝';
              return (
                <div
                  className="item-drag-ghost craft-glow"
                  style={{ left: `${pointerItemDrag.curX}px`, top: `${pointerItemDrag.curY}px` }}
                >
                  <LesserChampionDuplicatorIconArt size={32} />
                  <span className="drag-ghost-tip">{label}</span>
                </div>
              );
            }

            const dragItemId = pointerItemDrag.itemId;
            const dragDef = ITEM_DEFINITIONS[dragItemId];
            let previewLabel = `拖动中：${dragDef?.icon ?? ''}${dragDef?.name ?? ''}`;
            let isCraft = false;
            let isConflict = false;
            let craftedPreviewId: ItemId | null = null;
            let craftedSummary = '';

            if (pointerItemDrag.hoverSlotIdx !== null) {
              const targetId = tft.itemInventory[pointerItemDrag.hoverSlotIdx];
              const craftedId = targetId ? combineComponents(dragItemId, targetId) : null;
              if (craftedId) {
                const cDef = ITEM_DEFINITIONS[craftedId];
                previewLabel = `🔨 合成大件：【${cDef.name}】`;
                craftedPreviewId = craftedId;
                craftedSummary = cDef.description;
                isCraft = true;
              }
            } else if (pointerItemDrag.hoverHero) {
              const hero = pointerItemDrag.hoverHero;
              const heroCfg = UNIT_CONFIG_MAP[hero.configId];
              if (hero.cannotEquipItems) {
                isConflict = true;
                previewLabel = `⛔ ${hero.name} 为特殊召唤单位，无法穿戴装备`;
              } else {
                const sim = equipItemOnUnit([...hero.items], dragItemId, heroCfg?.traits);
                if (!sim.ok) {
                  isConflict = true;
                  previewLabel = `⛔ 不可穿戴：${sim.reason ?? '装备栏冲突'}`;
                } else if (sim.craftedItem) {
                  const cDef = ITEM_DEFINITIONS[sim.craftedItem];
                  previewLabel = sim.bouncedToInventory
                    ? sim.bouncedToInventory === 'thiefs_gloves'
                      ? `✨ 合成【${cDef.name}】（已有其他装备，将自动弹回装备栏）`
                      : `✨ 合成【${cDef.name}】（同羁绊将自动弹回装备栏）`
                    : `🔨 ${hero.name} 合成：【${cDef.name}】`;
                  craftedPreviewId = sim.craftedItem;
                  craftedSummary = cDef.description;
                  isCraft = true;
                } else {
                  previewLabel = `🎒 给 ${'★'.repeat(hero.star)} ${hero.name} 穿戴：【${dragDef?.icon}${dragDef?.shortName}】`;
                }
              }
            }

            return (
              <div
                className={`item-drag-ghost ${isCraft ? 'craft-glow' : ''} ${isConflict ? 'conflict-warn' : ''}`}
                style={{ left: `${pointerItemDrag.curX}px`, top: `${pointerItemDrag.curY}px` }}
              >
                {craftedPreviewId ? (
                  <ItemIconArt itemId={craftedPreviewId} size={34} />
                ) : (
                  <ItemIconArt itemId={dragItemId} size={32} />
                )}
                <div className="drag-ghost-copy">
                  <span className="drag-ghost-tip">{previewLabel}</span>
                  {craftedSummary && <span className="drag-ghost-sub">{craftedSummary}</span>}
                </div>
              </div>
            );
          })()}

          {/* Opening Starlight Encounter Portal Picker (Stage 1-2 Start!) */}
          {tft.pendingPortals && tft.pendingPortals.length > 0 && (
            <PortalPickerModal
              portalIds={tft.pendingPortals}
              timerSeconds={hud.timerSeconds}
              onPick={(portalId) => engineRef.current?.pickStarlightPortal(portalId)}
            />
          )}

          {/* 3-Choice Completed / Ornn Artifact / Radiant Weapon / Tome of Traits Anvil Picker */}
          {tft.pendingAnvil && (
            <AnvilPickerModal
              kind={tft.pendingAnvil.kind}
              options={tft.pendingAnvil.options}
              activeOriginTraits={tft.synergies.filter((s) => s.count >= 1).map((s) => s.traitId)}
              onPick={(idx) => engineRef.current?.pickAnvilOption(idx)}
            />
          )}

          {/* Team Planner Modal (Recommended Meta Comps + Live Shop Highlighting + Owned Progress!) */}
          {plannerOpen && (
            <TeamPlannerModal
              plannedIds={plannedChampionIds}
              ownedConfigIds={hud.units.filter((u) => u.team === 'player').map((u) => u.configId)}
              boardConfigIds={hud.units.filter((u) => u.team === 'player' && !u.onBench).map((u) => u.configId)}
              onChangePlanned={handleUpdatePlannedChampions}
              onClose={() => setPlannerOpen(false)}
            />
          )}

          {/* System Settings & Hotkeys Guide Modal (Official TFT Mobile 4-Tab Style) */}
          {settingsOpen && (
            <GameSettingsModal
              audioSettings={audioSettings}
              quality={hud.quality}
              initialTab={settingsInitialTab}
              tftPrefs={tftPrefs}
              onUpdatePrefs={(patch) => {
                updateTftPrefs(patch);
                if (patch.arenaTheme) {
                  engineRef.current?.setArenaTheme(patch.arenaTheme);
                }
                if (patch.powerSaverMode !== undefined) {
                  engineRef.current?.setQuality(patch.powerSaverMode ? 'medium' : 'high');
                }
              }}
              onResetDefaults={() => {
                updateTftPrefs({
                  autoOpenShopOnPrep: true,
                  combatReplayAfterFight: false,
                  hapticEnabled: true,
                  uiScale: 100,
                  fpsCap: 60,
                  performanceMode: false,
                  powerSaverMode: false,
                  arenaTheme: 'starlight',
                  hideMyName: false,
                  hideOtherNames: false,
                  hideIdentity: false,
                  chatBlacklist: [],
                });
                engineRef.current?.setArenaTheme('starlight');
                engineRef.current?.setMasterVolume(0.72);
                engineRef.current?.setBgmEnabled(true);
                engineRef.current?.setVoiceEnabled(true);
                setAudioSettings({ muted: false, masterVolume: 0.72, bgmEnabled: true, voiceEnabled: true });
              }}
              onChangeVolume={(v) => {
                engineRef.current?.setMasterVolume(v);
                setAudioSettings((prev) => ({ ...prev, masterVolume: v }));
              }}
              onToggleBgm={(v) => {
                engineRef.current?.setBgmEnabled(v);
                setAudioSettings((prev) => ({ ...prev, bgmEnabled: v }));
              }}
              onToggleVoice={(v) => {
                engineRef.current?.setVoiceEnabled(v);
                setAudioSettings((prev) => ({ ...prev, voiceEnabled: v }));
              }}
              onToggleMute={() => {
                const next = !muted;
                setMuted(next);
                engineRef.current?.setMuted(next);
                setAudioSettings((prev) => ({ ...prev, muted: next }));
              }}
              onChangeQuality={(q) => engineRef.current?.setQuality(q)}
              onClose={() => setSettingsOpen(false)}
            />
          )}

          {/* Hextech 3-Card Augment Picker Modal (2-1 / 3-2 / 4-2) */}
          <AugmentPickerModal
            tier={tft.pendingAugmentTier}
            choices={tft.pendingAugmentChoices}
            activeTraitCount={tft.synergies.filter((s) => s.style !== 'inactive').length}
            equippedUnitCount={hud.units.filter((u) => u.team === 'player' && !u.onBench && u.items.length > 0).length}
            lowCostUnitCount={hud.units.filter((u) => u.team === 'player' && !u.onBench && u.cost <= 2).length}
            onPick={(slotIdx) => engineRef.current?.pickAugment(slotIdx)}
            onReroll={(slotIdx) => engineRef.current?.rerollAugmentSlot(slotIdx)}
          />

          {/* Right-Click Shop Hero Pre-Buy Detail Popover (1★/2★/3★ Stats & Skill Preview) */}
          {shopPreviewCard && (() => {
            const cfg = UNIT_CONFIG_MAP[shopPreviewCard.configId];
            if (!cfg) return null;
            const slot = tft.shop.find((c) => c.slotIndex === shopPreviewCard.slotIndex);
            const art = getChampionArtUrls(cfg.id)[0];
            const hp1 = Math.round(cfg.stats.maxHp);
            const hp2 = Math.round(cfg.stats.maxHp * 1.8);
            const hp3 = Math.round(cfg.stats.maxHp * (cfg.cost === 5 ? 5.2 : 3.24));
            const ad1 = Math.round(cfg.stats.attackDamage);
            const ad2 = Math.round(cfg.stats.attackDamage * 1.5);
            const ad3 = Math.round(cfg.stats.attackDamage * (cfg.cost === 5 ? 3.6 : 2.25));
            return (
              <div className="shop-preview-backdrop" onClick={() => setShopPreviewCard(null)}>
                <div
                  className={`shop-preview-popover cost-${cfg.cost}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="spp-head">
                    {art && <img className="spp-art" src={art} alt={cfg.name} />}
                    <div className="spp-title-col">
                      <div className="spp-name-row">
                        <strong>{cfg.name}</strong>
                        <span className={`spp-cost-tag cost-${cfg.cost}`}>💰 {cfg.cost}费</span>
                      </div>
                      <div className="spp-traits">
                        {cfg.traits.map((t) => (
                          <span key={t} className="spp-trait-pill">
                            {TRAIT_DEFINITIONS[t]?.icon} {TRAIT_DEFINITIONS[t]?.name}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button className="spp-close" onClick={() => setShopPreviewCard(null)}>
                      ✕
                    </button>
                  </div>
                  <div className="spp-stats-grid">
                    <div>
                      <span>❤️ 生命 (1★/2★/3★)</span>
                      <b>{hp1} / {hp2} / {hp3}</b>
                    </div>
                    <div>
                      <span className="gv-inline"><GameIcon name="sword" size={12} color="#fca5a5" /> 攻击 (1★/2★/3★)</span>
                      <b>{ad1} / {ad2} / {ad3}</b>
                    </div>
                    <div>
                      <span>🛡️ 双抗</span>
                      <b>{cfg.stats.armor}护甲 / {cfg.stats.magicResist}魔抗</b>
                    </div>
                    <div>
                      <span>💧 法力 / 射程</span>
                      <b>{cfg.stats.startMana}/{cfg.stats.maxMana} · {cfg.stats.attackRange}格</b>
                    </div>
                  </div>
                  {cfg.skill && (
                    <div className="spp-skill-box">
                      <div className="spp-skill-title">✦ {cfg.skill.name}</div>
                      <p>{cfg.skill.description}</p>
                    </div>
                  )}
                  <div className="spp-footer">
                    <span className="spp-tip">ESC 或点击空白关闭</span>
                    {slot && !slot.purchased && (
                      <button
                        className="btn btn-gold btn-xs"
                        onClick={() => {
                          void engineRef.current?.buyShopSlot(slot.slotIndex);
                          setShopPreviewCard(null);
                        }}
                      >
                        💰 立即购买 ({cfg.cost}金)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Surrender Confirmation Dialog (Compact Game-Native Hextech Emblem Modal) */}
          {surrenderConfirmOpen && tft.matchResult === 'playing' && (
            <div className="surrender-confirm-backdrop" onClick={() => setSurrenderConfirmOpen(false)}>
              <div className="surrender-modal-card" onClick={(e) => e.stopPropagation()}>
                <div className="surrender-emblem" aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
                    <defs>
                      <linearGradient id="surGold" x1="0" y1="0" x2="64" y2="64">
                        <stop offset="0%" stopColor="#fde68a" />
                        <stop offset="100%" stopColor="#d97706" />
                      </linearGradient>
                      <linearGradient id="surRed" x1="0" y1="0" x2="64" y2="64">
                        <stop offset="0%" stopColor="#fb7185" />
                        <stop offset="100%" stopColor="#be123c" />
                      </linearGradient>
                    </defs>
                    <polygon points="32,4 58,18 58,46 32,60 6,46 6,18" fill="rgba(18,24,38,0.92)" stroke="url(#surGold)" strokeWidth="2.2" />
                    <path d="M22 46V19" stroke="url(#surGold)" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M23 20C29 17 35 23 44 20V34C35 37 29 31 23 34Z" fill="url(#surRed)" stroke="#fecdd3" strokeWidth="1.2" strokeLinejoin="round" />
                  </svg>
                </div>
                <h3>确认投降？</h3>
                <p>将按当前存活顺位结算本局排名</p>
                <div className="surrender-actions">
                  <button
                    className="surrender-btn-stay"
                    onClick={() => setSurrenderConfirmOpen(false)}
                  >
                    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
                      <path d="M10 2.5L16.5 5.2V10.2C16.5 14 13.7 16.9 10 18C6.3 16.9 3.5 14 3.5 10.2V5.2L10 2.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    </svg>
                    继续战斗
                  </button>
                  <button
                    className="surrender-btn-quit"
                    onClick={() => {
                      setSurrenderConfirmOpen(false);
                      engineRef.current?.surrenderMatch();
                    }}
                  >
                    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
                      <path d="M5 17V4M5 4.5C8 3 11.5 6 15 4.5V11.5C11.5 13 8 10 5 11.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    确认投降
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Authentic TFT / 《星穹弈境》 End-of-Match Finale Animation (User clicks button to open Settlement!) */}
          {tft.enabled && tft.matchResult !== 'playing' && !tft.spectating && !settlementConfirmed && (
            <div className={`match-finale-overlay ${tft.matchResult === 'champion' ? 'is-victory' : 'is-defeat'}`}>
              <div className="mf-rays" />
              <div className="mf-card">
                <div className="mf-emblem">
                  <GameIcon
                    name={tft.matchResult === 'champion' ? 'crown' : 'sword'}
                    size={36}
                    color={tft.matchResult === 'champion' ? '#fde047' : '#f87171'}
                  />
                </div>
                <div className="mf-kicker">
                  {tft.matchResult === 'champion' ? 'VICTORY · 登顶星穹' : 'DEFEATED · 弈战落幕'}
                </div>
                <h2 className="mf-title">
                  {tft.matchResult === 'champion'
                    ? '恭喜登顶吃鸡！第 1 名'
                    : `本局止步 第 ${tft.finalPlacement ?? 8} 名`}
                </h2>
                <p className="mf-sub">
                  {tft.matchResult === 'champion'
                    ? '你的小小英雄正在棋盘欢呼庆贺！点击下方按钮查看完整战绩与段位胜点结算'
                    : '英雄虽已倒下，但每一局都是进阶大师的基石！'}
                </p>
                <div className="mf-actions">
                  <button
                    type="button"
                    className="mf-btn-primary"
                    onClick={() => setSettlementConfirmed(true)}
                  >
                    离开游戏
                  </button>
                  {tft.matchResult === 'eliminated' &&
                    tft.multiHumanLockstep &&
                    tft.lobbyPlayers.some((lp) => lp.alive && !lp.isHuman) && (
                      <button
                        type="button"
                        className="mf-btn-ghost"
                        onClick={() => {
                          void engineRef.current?.enterPostEliminationSpectate();
                        }}
                      >
                        <span className="gv-inline">
                          <GameIcon name="eye" size={14} color="#7dd3fc" /> 留场观战决赛圈
                        </span>
                      </button>
                    )}
                </div>
              </div>
            </div>
          )}

          {/* Celebratory Post-Match 1-8 Ranking Podium & LP Settlement Modal */}
          <MatchSummaryModal
            open={tft.enabled && tft.matchResult !== 'playing' && !tft.spectating && settlementConfirmed}
            placement={tft.finalPlacement ?? 8}
            eloDelta={tft.eloDelta ?? 0}
            roundLabel={hud.stageLabel.split(' ')[0]}
            streak={tft.streak}
            maxStreak={tft.maxStreakAchieved ?? Math.max(0, tft.streak)}
            finalLevel={tft.level}
            teamGoldValue={tft.teamGoldValue ?? 0}
            activeTraits={tft.synergies.filter((s) => s.style !== 'inactive').map((s) => `${s.count}${s.name}`)}
            ownedAugments={tft.ownedAugments}
            doubleJoyMode={tft.doubleJoyMode}
            matchMvp={tft.matchMvp}
            account={account}
            lobbyPlayers={tft.lobbyPlayers}
            enteredFromRoom={matchEnteredFromRoom}
            canContinueSpectate={
              tft.matchResult === 'eliminated' &&
              tft.multiHumanLockstep &&
              tft.lobbyPlayers.some((lp) => lp.alive && !lp.isHuman)
            }
            onContinueSpectate={() => {
              void engineRef.current?.enterPostEliminationSpectate();
            }}
            onPlayAgain={() => setAppScreen('room')}
            onReturnLobby={handleReturnToLobby}
          />
        </>
      )}

      {/* 60-Champion Full Encyclopedia Modal (Accessible in BOTH Lobby & Match!) */}
      <ChampionCompendiumModal
        open={compendiumOpen}
        onClose={() => setCompendiumOpen(false)}
      />

      {/* 80-Item Complete TFT Armory & Live Craftable Recipe Matrix Modal (Accessible in BOTH Lobby & Match!) */}
      <ItemRecipeModal
        open={recipeOpen}
        inventoryItems={appScreen === 'match' ? tft.itemInventory : []}
        onCraftFromBag={
          appScreen === 'match'
            ? (a, b) => {
                engineRef.current?.combineComponentsById(a, b);
              }
            : undefined
        }
        onClose={() => setRecipeOpen(false)}
      />

      {/* Starlight Portal Warp Transition Animation (Carousel -> Chessboard) */}
      {portalWarpActive && (
        <div className="portal-warp-transition" aria-hidden="true">
          <div className="portal-warp-ring r1" />
          <div className="portal-warp-ring r2" />
          <div className="portal-warp-label">✦ 星穹传送 · 返回战棋圣殿 ✦</div>
        </div>
      )}

      {/* iPhone Safari True-Fullscreen PWA Launch Guide Modal */}
      {iosFullscreenGuideOpen && (
        <div
          className="mt-modal-backdrop"
          onClick={() => setIosFullscreenGuideOpen(false)}
          role="dialog"
          aria-label="iPhone 沉浸全屏指南"
        >
          <div className="mt-modal-card mt-ios-fs-card" onClick={(e) => e.stopPropagation()}>
            <div className="mt-modal-header">
              <div>
                <div className="mt-kicker">IOS TRUE FULLSCREEN · 苹果手机真全屏指南</div>
                <h2>📱 iPhone 隐藏地址栏 · 真全屏游玩方法</h2>
              </div>
              <button
                type="button"
                className="pc-close-btn"
                onClick={() => setIosFullscreenGuideOpen(false)}
              >
                ✕
              </button>
            </div>
            <p className="mt-sub">
              由于苹果 iOS Safari 系统限制普通网页直接隐藏顶部/底部浏览器栏，按以下 2 步添加到桌面即可享受
              <strong> 100% 原生手游级无边框全屏体验</strong>：
            </p>
            <div className="ios-fs-steps">
              <div className="ios-fs-step">
                <span>1</span>
                <div>
                  <strong>点击 Safari 底部/顶部的「分享 ⎋」按钮</strong>
                  <p>带向上箭头的方框图标</p>
                </div>
              </div>
              <div className="ios-fs-step">
                <span>2</span>
                <div>
                  <strong>选择「添加到主屏幕」→ 从桌面图标启动</strong>
                  <p>即可彻底隐藏地址栏与标签栏，享受满屏 3D 棋盘！</p>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => setIosFullscreenGuideOpen(false)}
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official Game Login / Register / Forgot Password Portal */}
      <AuthPortalModal
        open={authModalOpen}
        initialTab={authModalTab}
        account={account}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(acc) => {
          setAccount(acc);
          engineRef.current?.setPlayerProfile(acc.displayName, acc.elo, acc.id);
          engineRef.current?.setEquippedSkins(acc.equippedSkins);
          if (acc.littleLegendId && LITTLE_LEGEND_MAP[acc.littleLegendId as LittleLegendSpeciesId]) {
            engineRef.current?.setLittleLegendSpecies(acc.littleLegendId as LittleLegendSpeciesId, true, acc.littleLegendStar);
          }
          void onlineClient.fetchActiveSessionState().then(async (active) => {
            const eng = engineRef.current;
            if (!active || !eng) return;
            if (active.activeMatch) {
              preloadAllChampionArt();
              setMatchEnteredFromRoom(Boolean(active.activeRoom));
              setAppScreen('match');
              setInspectorOpen(false);
              await eng.reconnectToLiveMatch(active.activeMatch);
            } else if (active.activeMatchmaking) {
              setRestoredQueueStatus(active.activeMatchmaking);
            } else if (active.activeRoom) {
              setRestoredRoomCode(active.activeRoom.roomCode);
              setAppScreen('room');
            }
          });
        }}
      />

      {/* Player Profile Center (Nickname, Avatar, Phone Binding Placeholder, Password, Match History) */}
      <ProfileCenterModal
        open={profileModalOpen}
        initialTab={profileModalTab}
        account={account}
        onClose={() => setProfileModalOpen(false)}
        onAccountUpdated={(acc) => {
          setAccount(acc);
          engineRef.current?.setPlayerProfile(acc.displayName, acc.elo, acc.id);
        }}
        onOpenAuthModal={(tab) => {
          setAuthModalTab(tab ?? 'login');
          setAuthModalOpen(true);
        }}
      />

      {/* Account / Ranked Ladder / Online Rooms Utility Modal */}
      <LobbyOverlay
        open={lobbyOpen}
        initialTab={lobbyModalTab}
        onClose={() => setLobbyOpen(false)}
        account={account}
        onAccountChange={(acc) => {
          setAccount(acc);
          engineRef.current?.setPlayerProfile(acc.displayName, acc.elo, acc.id);
        }}
        onStartSoloRanked={() => {
          setLobbyOpen(false);
          setAppScreen('room');
        }}
        onEnterOnlineMatch={() => {
          setLobbyOpen(false);
          setAppScreen('loading');
        }}
      />

      {/* Game-Native Screenshot & Bug Feedback Modal (replaces browser window.prompt) */}
      {bugFeedbackOpen && (
        <div className="mt-modal-backdrop" onClick={() => !bugFeedbackBusy && setBugFeedbackOpen(false)} role="dialog" aria-label="截屏反馈">
          <div className="sim-v2-card bug-fb-card" onClick={(e) => e.stopPropagation()}>
            <div className="sim-v2-header">
              <div className="sim-v2-title-wrap">
                <GameIcon name="megaphone" size={18} color="#fde047" />
                <div>
                  <h2 className="sim-v2-title">截屏反馈</h2>
                  <div className="sim-v2-sub">自动附带当前画面截图与对局状态</div>
                </div>
              </div>
              <button type="button" className="sim-v2-close" onClick={() => setBugFeedbackOpen(false)} aria-label="关闭">
                ✕
              </button>
            </div>
            <textarea
              className="bug-fb-textarea"
              rows={3}
              maxLength={240}
              value={bugFeedbackText}
              onChange={(e) => setBugFeedbackText(e.target.value)}
              placeholder="简述遇到的问题（可留空直接附带截图提交）"
            />
            <div className="bug-fb-actions">
              <button type="button" className="sim-v2-pill" disabled={bugFeedbackBusy} onClick={() => setBugFeedbackOpen(false)}>
                取消
              </button>
              <button
                type="button"
                className="sim-v2-pill gold"
                disabled={bugFeedbackBusy}
                onClick={() => {
                  setBugFeedbackBusy(true);
                  const desc = bugFeedbackText.trim();
                  setBugFeedbackOpen(false);
                  void onlineClient
                    .reportClientError(
                      desc ? `玩家手动反馈: ${desc}` : `玩家手动截屏反馈 (${hud.stageLabel || tft.roundTitle} ${hud.phase})`,
                      undefined,
                      { kind: 'manual', includeScreenshot: true },
                    )
                    .finally(() => {
                      setBugFeedbackBusy(false);
                      setBugFeedbackText('');
                    });
                }}
              >
                提交反馈
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
