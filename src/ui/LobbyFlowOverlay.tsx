import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BOT_DIFFICULTY_LIST,
  BOT_DIFFICULTY_MAP,
  BOT_PERSONALITIES,
  type BotDifficulty,
  type CustomBotSpec,
} from '../shared/core/botBrain';
import { computeCareerStats, eloToRank } from '../shared/core/rankSystem';
import { warmLoadingCardsAndHudIcons } from '../services/assetPreloader';
import { getPlayerAvatar } from '../shared/data/avatars';
import { getCachedLittleLegendPortrait } from '../game/LittleLegendPreview3D';
import {
  LITTLE_LEGEND_MAP,
  LITTLE_LEGEND_SPECIES,
  type LittleLegendSpeciesId,
} from '../shared/data/littleLegends';
import {
  onlineClient,
  type AuthoritativeRoomDto,
  type LiveOpsPublicConfig,
  type MatchmakingStatus,
  type PlayerAccount,
  type QueueMemberPayload,
  type RoomInviteDto,
  type SocialStateDto,
} from '../services/onlineClient';
import { DAILY_QUESTS, PLAYER_TITLES, SHOP_CATALOG } from '../shared/data/liveOpsCatalog';
import { GameIcon } from './GameVectorIcons';
import { LobbyChatDock, QuestsShopModal, type LiveOpsModalTab } from './LobbyLiveOpsPanels';
import { StarlightVaultModal, type VaultTabId } from './StarlightVaultModal';
import { NewsCenterModal } from './NewsCenterModal';
import { ViralShareModal, buildCanonicalShareUrl, copyTextReliably } from './ViralShareModal';
import {
  IncomingRoomInviteToast,
  RoomFriendInviteModal,
  SocialFriendsModal,
  type SocialTab,
} from './SocialFriendsModal';
import {
  getSeatSplashUrl,
  GoldenSpatulaLogoSvg,
  HextechCompassSvg,
  PlaySwordsSvg,
  RankCrestSvg,
  SummonPlusSvg,
  TrophyVectorSvg,
} from './TftVectors';

export type AppScreen = 'lobby' | 'room' | 'loading' | 'match';

export interface RoomSeatSpec {
  id: string;
  accountId?: string;
  name: string;
  isHuman: boolean;
  isHost: boolean;
  ready: boolean;
  avatarId?: string;
  avatarColor: string;
  elo: number;
  styleTag: string;
  botDifficulty?: BotDifficulty;
  pingMs: number;
  inMatch?: boolean;
  matchHp?: number;
  matchStageLabel?: string;
}

interface LobbyFlowOverlayProps {
  screen: AppScreen;
  account: PlayerAccount;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onAccountUpdated?: (acc: PlayerAccount) => void;
  onLiveOpsConfigUpdated?: (cfg: LiveOpsPublicConfig) => void;
  onOpenAccountModal: (initialTab?: 'account' | 'ranked' | 'rooms') => void;
  onOpenAuthModal: (tab?: 'login' | 'register' | 'forgot') => void;
  onOpenProfileModal: (tab?: 'profile' | 'security' | 'history') => void;
  onOpenCompendium?: () => void;
  onOpenArmory?: () => void;
  onCreateRoom: () => void;
  onReturnToLobby: () => void;
  onEnterLoading: (seats: RoomSeatSpec[], onlineMatchId?: string | null) => void;
  onLoadingComplete: () => void;
  onSpectateFriend?: (matchId: string, friendId: string, friendName: string) => void;
  onEmote: () => void;
  selectedLittleLegendId: LittleLegendSpeciesId;
  onSelectLittleLegend: (speciesId: LittleLegendSpeciesId) => void;
  prepareMatchEngine: (bots: CustomBotSpec[], onlineMatchId?: string | null, doubleJoyMode?: boolean) => Promise<void>;
  restoredQueueStatus?: MatchmakingStatus | null;
  onConsumeRestoredQueue?: () => void;
  restoredRoomCode?: string | null;
  onConsumeRestoredRoom?: () => void;
  onReconnectActiveMatch?: () => Promise<boolean>;
}

const LOADING_MILESTONES = [
  '连接星穹权威对局服务 · 同步 60 位英雄卡池',
  '预加载全英雄 3D 骨骼与特效资产',
  '随机发放全员初始 1 费弈子',
  '编排 8 人循环赛程与倒计时时钟',
  '全员就绪 · 传送至星穹弈境！',
];

const FLOATING_SPARKS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${(i * 7.3 + 4) % 96}%`,
  delay: `${(i * 0.65) % 5.5}s`,
  duration: `${5.5 + (i % 4) * 1.4}s`,
  size: `${3 + (i % 3) * 2}px`,
}));

const LOADING_TIPS = [
  '💡 经济运营：存款每满 10 金币每回合额外产生 +1 利息（上限 +5，【利滚利】可升至 +7），卡利息能更快拉升 8/9 人口！',
  '💡 阵容规划：按快捷键 T 打开【阵容规划器】，一键套用赛季 T0 阵容，选定弈子在商店会出现金框高亮提醒！',
  '💡 史诗铁砧：击败 2-7 / 3-7 / 4-7 史诗野怪首领将开启【奥恩神器 / 光明武器 / 纹章三选一铁砧】！',
  '💡 拖拽合成：左侧装备栏支持拖拽散件直合大件，也支持按📖图鉴一键将背包散件合成为目标神装！',
  '💡 星灵秘族：激活 3/5/7 星灵秘族每回合免费召唤未满3★星灵，全员 3★ 后限定召唤隐藏 5 费【潮灵·菲泽】与【星魔·维格】！',
  '💡 运营技巧：保持 50 金币可每回合稳定吃满 +5 利息，后期 8/9 人口更容易刷出 4 费与 5 费核心！',
  '💡 侦查博弈：按 Q / R / Tab 循环侦查其余 7 位对手棋盘与站位，商店还会提示当前有几家同行正在抢同张卡！',
  '💡 星陨圣峰与秘术：星陨圣峰按 2/3/4/6 阶全局增幅全队治疗与护盾；秘术师(3+) 战斗第 6 秒触发全队群体净化与护盾！',
  '💡 艾欧与护卫：绯樱灵域每 4 秒令最强艾欧弈子进入灵体形态(+20蓝/+25%攻速)；护卫开局前 10 秒享有额外铁壁减伤！',
  '💡 刺客与射手：刺客开局跃迁敌方后排并触发 3 秒伏击爆发(+20%暴击/+25%攻速)；射手每 2.5 秒叠加专注攻击力！',
  '💡 装备重铸：对纹章使用【装备重铸器】将必定重铸为另一枚随机纹章，绝不会拆毁回散件，可放心赌大羁绊！',
  '💡 三星五费：追出任意 3★ 5 费传说弈子将解锁全屏级灭世终极技能与免控升华，一己之力改写战局！',
];

const BOT_DIFF_ORDER: BotDifficulty[] = ['novice', 'master', 'challenger', 'hell'];

function formatQueueClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LobbyFlowOverlay({
  screen,
  account,
  isFullscreen,
  onToggleFullscreen,
  onAccountUpdated,
  onLiveOpsConfigUpdated,
  onOpenAccountModal,
  onOpenAuthModal,
  onOpenProfileModal,
  onOpenCompendium,
  onOpenArmory,
  onCreateRoom,
  onReturnToLobby,
  onEnterLoading,
  onLoadingComplete,
  onSpectateFriend,
  onEmote,
  selectedLittleLegendId,
  onSelectLittleLegend,
  prepareMatchEngine,
  restoredQueueStatus,
  onConsumeRestoredQueue,
  restoredRoomCode,
  onConsumeRestoredRoom,
  onReconnectActiveMatch,
}: LobbyFlowOverlayProps) {
  const [serverOnline, setServerOnline] = useState(false);
  const [netPingMs, setNetPingMs] = useState(24);
  const [netQuality, setNetQuality] = useState<'good' | 'fair' | 'poor' | 'offline'>('good');
  const [netReconnecting, setNetReconnecting] = useState(false);
  const [queueSummary, setQueueSummary] = useState({ ranked: 0, normal: 0, activePending: 0 });
  const [liveOpsConfig, setLiveOpsConfig] = useState<LiveOpsPublicConfig | null>(null);
  const [questsShopOpen, setQuestsShopOpen] = useState(false);
  const [questsShopTab, setQuestsShopTab] = useState<LiveOpsModalTab>('quests');
  const [vaultOpen, setVaultOpen] = useState(false);
  const [vaultTab, setVaultTab] = useState<VaultTabId>('legends');
  const [newsOpen, setNewsOpen] = useState(false);
  const [viralShareOpen, setViralShareOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // Close Lobby "More" dropdown automatically when clicking anywhere outside
  useEffect(() => {
    if (!moreMenuOpen) return;
    const onOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest('.fl-more-dropdown, .fl-quest-pill')) {
        setMoreMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutsidePointerDown, true);
    return () => window.removeEventListener('pointerdown', onOutsidePointerDown, true);
  }, [moreMenuOpen]);
  const [referralWelcomeToast, setReferralWelcomeToast] = useState('');
  const [socialOpen, setSocialOpen] = useState(false);
  const [socialTab, setSocialTab] = useState<SocialTab>('friends');
  const [roomInviteModalOpen, setRoomInviteModalOpen] = useState(false);
  const [socialState, setSocialState] = useState<SocialStateDto>({
    friends: [],
    incomingFriendRequests: [],
    outgoingFriendRequests: [],
    incomingRoomInvites: [],
    totalUnreadDm: 0,
    pendingRequestCount: 0,
    pendingInviteCount: 0,
  });
  const [inviteCopied, setInviteCopied] = useState(false);
  const [loadingTipIdx, setLoadingTipIdx] = useState(() => Math.floor(Math.random() * LOADING_TIPS.length));
  const [loadingStuckAt100, setLoadingStuckAt100] = useState(false);
  const [ongoingMatchId, setOngoingMatchId] = useState<string | null>(null);
  const [ongoingMatchStage, setOngoingMatchStage] = useState<string>('');
  const [reconnectingMatch, setReconnectingMatch] = useState(false);

  // Detect any active ongoing match whenever returning to Lobby so player ALWAYS sees a prominent Reconnect / Abandon card!
  useEffect(() => {
    if (screen !== 'lobby') return;
    let alive = true;
    void onlineClient.fetchActiveSessionState().then((st) => {
      if (!alive) return;
      if (st?.activeMatch?.matchId) {
        setOngoingMatchId(st.activeMatch.matchId);
        const rIdx = st.activeMatch.clock?.roundIndex ?? 0;
        setOngoingMatchStage(`回合 ${rIdx + 1}`);
      } else {
        setOngoingMatchId(null);
        setOngoingMatchStage('');
      }
    });
    return () => {
      alive = false;
    };
  }, [screen, account.id]);

  // Rotate tactical loading tips every 3.5s while on the 8-card loading screen
  useEffect(() => {
    if (screen !== 'loading') return;
    const timer = window.setInterval(() => {
      setLoadingTipIdx((prev) => (prev + 1) % LOADING_TIPS.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [screen]);
  const [roomName, setRoomName] = useState(`${account.displayName}的排位房`);
  const [joinCode, setJoinCode] = useState('');
  const [pendingJoinRoomId, setPendingJoinRoomId] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [roomMode, setRoomMode] = useState<'ranked' | 'double_joy'>('ranked');
  const [selectedQueueMode, setSelectedQueueMode] = useState<'normal' | 'ranked' | 'double_joy'>('ranked');
  const [roomNotice, setRoomNotice] = useState('');
  const [selectedBotDiff, setSelectedBotDiff] = useState<BotDifficulty>('novice');

  // 8-Seat Authoritative Multiplayer Room State
  const [seats, setSeats] = useState<Array<RoomSeatSpec | null>>([]);
  const [authoritativeHostId, setAuthoritativeHostId] = useState<string>(account.id);
  const [roomActiveMatchId, setRoomActiveMatchId] = useState<string | null>(null);
  const [roomActionBusy, setRoomActionBusy] = useState(false);
  const [startCountdown, setStartCountdown] = useState<number | null>(null);
  const activeOnlineMatchIdRef = useRef<string | null>(null);
  const roomTriggeredMatchRef = useRef<string | null>(null);
  const dismissedMatchIdsRef = useRef<Set<string>>(new Set());
  const lastProposalNoticeIdRef = useRef<string | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  roomCodeRef.current = roomCode;

  // Server-Authoritative Solo & Multi-Player Party Matchmaking State
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [queueStatus, setQueueStatus] = useState<MatchmakingStatus | null>(null);
  const [queueBusy, setQueueBusy] = useState(false);

  // Loading Screen State (per-player 0..100%)
  const [loadingPercents, setLoadingPercents] = useState<number[]>(Array(8).fill(0));
  const [loadingStageText, setLoadingStageText] = useState(LOADING_MILESTONES[0]);
  const loadingEngineDoneRef = useRef(false);
  const loadingFinishedRef = useRef(false);

  // Stable refs so parent 8Hz HUD ticks never reset timers
  const onEnterLoadingRef = useRef(onEnterLoading);
  const onLoadingCompleteRef = useRef(onLoadingComplete);
  const onReturnToLobbyRef = useRef(onReturnToLobby);
  const onLiveOpsConfigUpdatedRef = useRef(onLiveOpsConfigUpdated);
  const prepareMatchEngineRef = useRef(prepareMatchEngine);
  const doubleJoyNextMatchRef = useRef(false);
  const seatsRef = useRef(seats);
  onEnterLoadingRef.current = onEnterLoading;
  onLoadingCompleteRef.current = onLoadingComplete;
  onReturnToLobbyRef.current = onReturnToLobby;
  onLiveOpsConfigUpdatedRef.current = onLiveOpsConfigUpdated;
  prepareMatchEngineRef.current = prepareMatchEngine;
  seatsRef.current = seats;

  // Restore active matchmaking queue or open prep room seamlessly after browser refresh!
  useEffect(() => {
    if (restoredQueueStatus) {
      setActiveTicketId(restoredQueueStatus.ticketId);
      setQueueStatus(restoredQueueStatus);
      onConsumeRestoredQueue?.();
    }
  }, [restoredQueueStatus, onConsumeRestoredQueue]);

  useEffect(() => {
    if (restoredRoomCode) {
      setPendingJoinRoomId(restoredRoomCode);
      onConsumeRestoredRoom?.();
    }
  }, [restoredRoomCode, onConsumeRestoredRoom]);

  // Support direct Viral Referral (?ref=JBB-XXXXXX) & Room Invite Deep-Link (?join=ROOM_ID)
  // Ensures guest auth session is ready before auto-binding referral or joining a room so new visitors NEVER hit 401!
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref')?.trim().toUpperCase();
    const joinParam = params.get('join')?.trim();
    if (refParam) {
      try {
        window.localStorage.setItem('jbb_pending_ref', refParam);
      } catch {
        // ignore storage restrictions
      }
    }
    if (refParam || joinParam) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (joinParam && screen === 'lobby') {
      void onlineClient.syncSession().finally(() => {
        setPendingJoinRoomId(joinParam);
        setRoomName(`好友房间 ${joinParam.toUpperCase()}`);
        onCreateRoom();
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-claim pending referral invitation code once account is active!
  useEffect(() => {
    if (typeof window === 'undefined' || !account?.id) return;
    let pendingRef = '';
    try {
      pendingRef = (window.localStorage.getItem('jbb_pending_ref') || '').trim().toUpperCase();
    } catch {
      return;
    }
    if (!pendingRef) return;
    try {
      window.localStorage.removeItem('jbb_pending_ref');
    } catch {
      // ignore
    }
    void onlineClient
      .bindReferralCode(pendingRef)
      .then((res) => {
        onAccountUpdated?.(res.profile);
        setReferralWelcomeToast(
          `🎉 欢迎通过好友【${res.inviterName}】邀请加入！已到账 +${res.rewardGems} 星钻、+${res.rewardGold} 星币！`,
        );
        window.setTimeout(() => setReferralWelcomeToast(''), 6000);
      })
      .catch(() => {
        // Ignore if already bound or self-referral
      });
  }, [account?.id, onAccountUpdated]);

  const refreshSocialState = useCallback(async () => {
    const st = await onlineClient.fetchSocialState();
    setSocialState(st);
  }, []);

  const handleJoinInvitedRoom = useCallback(
    (inv: RoomInviteDto) => {
      setPendingJoinRoomId(inv.roomId);
      setRoomName(inv.roomName || `好友房间 ${inv.roomId}`);
      onCreateRoom();
    },
    [onCreateRoom],
  );

  const handleAcceptFloatingInvite = useCallback(
    async (inv: RoomInviteDto) => {
      const updated = await onlineClient.respondRoomInvite(inv.id, true);
      await refreshSocialState();
      handleJoinInvitedRoom(updated);
    },
    [refreshSocialState, handleJoinInvitedRoom],
  );

  const handleRejectFloatingInvite = useCallback(
    async (inv: RoomInviteDto) => {
      await onlineClient.respondRoomInvite(inv.id, false);
      await refreshSocialState();
    },
    [refreshSocialState],
  );

  useEffect(() => {
    let lobbyPollBusy = false;
    const syncNetworkAndLobby = async () => {
      if (lobbyPollBusy) return;
      lobbyPollBusy = true;
      try {
        const [net, summary, cfg] = await Promise.all([
          onlineClient.measureNetworkHealth(),
          onlineClient.getMatchmakingSummary(),
          onlineClient.fetchLiveOpsConfig(),
        ]);
        setServerOnline(net.online);
        setNetPingMs(net.pingMs);
        setNetQuality(net.quality);
        setNetReconnecting(net.reconnecting);
        setQueueSummary(summary);
        if (cfg) {
          setLiveOpsConfig(cfg);
          onLiveOpsConfigUpdatedRef.current?.(cfg);
        }
        if (screen === 'lobby' || screen === 'room') {
          await refreshSocialState();
        }
      } finally {
        lobbyPollBusy = false;
      }
    };

    const onBrowserOffline = () => {
      setServerOnline(false);
      setNetQuality('offline');
    };
    const onBrowserOnline = () => {
      void syncNetworkAndLobby();
    };
    window.addEventListener('offline', onBrowserOffline);
    window.addEventListener('online', onBrowserOnline);

    void syncNetworkAndLobby();
    const t = window.setInterval(() => {
      if (screen === 'lobby' || screen === 'room') {
        void syncNetworkAndLobby();
      }
    }, 4500);
    return () => {
      window.removeEventListener('offline', onBrowserOffline);
      window.removeEventListener('online', onBrowserOnline);
      window.clearInterval(t);
    };
  }, [screen, account.id, refreshSocialState]);

  // Helper to convert matched roster (from global matchmaking) into 8 RoomSeatSpec & enter loading!
  const enterLoadingWithRoster = (
    roster: QueueMemberPayload[],
    gameRoomId?: string | null,
    matchedMode?: 'ranked' | 'normal' | 'double_joy',
  ) => {
    if (matchedMode !== undefined) {
      doubleJoyNextMatchRef.current = matchedMode === 'double_joy';
    }
    const myAccountId = onlineClient.account.id || account.id;
    const myName = onlineClient.account.displayName || account.displayName;
    const mapped: RoomSeatSpec[] = [];
    // Ensure local player is Seat 0 (match by live onlineClient.account.id, React account.id, or guest name)
    const selfEntry = roster.find(
      (r) => r.accountId === myAccountId || r.accountId === account.id || (!r.isBot && r.name === myName),
    );
    const selfResolvedId = selfEntry?.accountId || myAccountId;
    mapped.push({
      id: selfResolvedId,
      accountId: selfResolvedId,
      name: selfEntry?.name || myName,
      isHuman: true,
      isHost: true,
      ready: true,
      avatarId: selfEntry?.avatarId || account.avatarId,
      avatarColor: selfEntry?.avatarColor || account.avatarColor || '#4ce6ff',
      elo: selfEntry?.elo ?? account.elo,
      styleTag: '本人',
      pingMs: 14,
    });

    const others = roster.filter(
      (r) => r.accountId !== selfResolvedId && r.accountId !== myAccountId && r.accountId !== account.id,
    );
    others.slice(0, 7).forEach((o, idx) => {
      const diff: BotDifficulty = o.botDifficulty ?? 'novice';
      const diffMeta = BOT_DIFFICULTY_MAP[diff];
      const baseP = BOT_PERSONALITIES[idx % BOT_PERSONALITIES.length];
      mapped.push({
        id: o.accountId || `opp_${idx + 1}`,
        accountId: o.accountId,
        name: o.name,
        isHuman: !o.isBot,
        isHost: false,
        ready: true,
        avatarId: o.avatarId,
        avatarColor: o.avatarColor || baseP.avatarColor,
        elo: o.elo,
        styleTag: o.isBot && o.name.includes('·AI') ? `${diffMeta.shortLabel} AI` : '星穹弈士',
        botDifficulty: o.isBot ? diff : 'master',
        pingMs: o.isBot && o.name.includes('·AI') ? 9 + idx * 2 : 18 + ((idx * 13 + o.name.charCodeAt(0)) % 36),
      });
    });

    activeOnlineMatchIdRef.current = gameRoomId ?? null;
    seatsRef.current = mapped;
    setSeats(mapped);
    setActiveTicketId(null);
    setQueueStatus(null);
    onEnterLoadingRef.current(mapped, gameRoomId ?? null);
  };

  // Map authoritative server room snapshot directly into UI state (both Host & Guests stay 100% synced!)
  const applyAuthoritativeRoom = useCallback(
    (room: AuthoritativeRoomDto) => {
      const liveMyId = onlineClient.account?.id || account.id;
      setRoomCode(room.roomCode);
      setRoomMode(room.mode === 'double_joy' ? 'double_joy' : 'ranked');
      doubleJoyNextMatchRef.current = room.mode === 'double_joy';
      setRoomName((prev) => (document.activeElement?.classList.contains('chamber-name-input') ? prev : room.roomName));
      setSelectedBotDiff(room.selectedBotDifficulty);
      setAuthoritativeHostId(room.hostAccountId);
      setRoomActiveMatchId(room.matchId ?? null);

      const mappedSeats: Array<RoomSeatSpec | null> = room.seats.slice(0, 8).map((s, idx) => {
        if (!s) return null;
        if (s.isHuman) {
          const isMe = s.accountId === liveMyId || s.accountId === account.id;
          return {
            id: s.accountId,
            accountId: s.accountId,
            name: s.name,
            isHuman: true,
            isHost: s.isHost,
            ready: s.ready,
            avatarId: s.avatarId,
            avatarColor: s.avatarColor || '#4ce6ff',
            elo: s.elo,
            styleTag: s.isHost ? (isMe ? '房主 · 你' : '房主') : isMe ? '队友 · 你' : '真人队友',
            pingMs: isMe ? 14 : 22 + idx * 3,
            inMatch: Boolean(s.inMatch),
            matchHp: s.matchHp,
            matchStageLabel: s.matchStageLabel,
          };
        }
        const diff: BotDifficulty = s.botDifficulty ?? 'novice';
        return {
          id: s.id,
          accountId: s.accountId,
          name: s.name,
          isHuman: false,
          isHost: false,
          ready: true,
          avatarColor: s.avatarColor || '#4ce6ff',
          elo: s.elo,
          styleTag: s.styleTag || `${BOT_DIFFICULTY_MAP[diff].shortLabel} AI`,
          botDifficulty: diff,
          pingMs: 9 + idx * 2,
          inMatch: false,
        };
      });
      while (mappedSeats.length < 8) mappedSeats.push(null);
      seatsRef.current = mappedSeats;
      setSeats(mappedSeats);

      // Sync party matchmaking ticket across all joined real players!
      if (room.partyTicketId) {
        setActiveTicketId((prev) => (prev === room.partyTicketId ? prev : room.partyTicketId));
      } else if (room.status === 'waiting') {
        setActiveTicketId((prev) => (prev ? null : prev));
        setQueueStatus((prev) => (prev ? null : prev));
      }

      // Simultaneous Match Launch for Host AND all joined teammates!
      // Persistent Squad Room (#7): If WE already finished/left this match while OTHER teammates are still fighting,
      // stay calmly in our original room (and allow clicking 👁️ 观战); otherwise launch cleanly!
      if (room.status === 'matched' && room.matchId) {
        const mySeat = mappedSeats.find(
          (s) => s !== null && s.isHuman && (s.accountId === liveMyId || s.accountId === account.id),
        );
        const otherTeammatesInMatch = mappedSeats.some(
          (s) =>
            s !== null &&
            s.isHuman &&
            s.inMatch === true &&
            s.accountId !== liveMyId &&
            s.accountId !== account.id,
        );
        if (mySeat && mySeat.inMatch === false && otherTeammatesInMatch) {
          dismissedMatchIdsRef.current.add(room.matchId);
        } else if (
          !dismissedMatchIdsRef.current.has(room.matchId) &&
          roomTriggeredMatchRef.current !== room.matchId
        ) {
          roomTriggeredMatchRef.current = room.matchId;
          activeOnlineMatchIdRef.current = room.matchId;
          const filled = mappedSeats.filter((s): s is RoomSeatSpec => s !== null);
          const humanCount = filled.filter((s) => s.isHuman).length;
          // Enter Loading Screen IMMEDIATELY for multi-human rooms (or brief 1-beat for solo)
          if (humanCount >= 2) {
            setStartCountdown(null);
            onEnterLoadingRef.current(filled, room.matchId);
          } else {
            setStartCountdown(1);
          }
        }
      }
    },
    [account.id],
  );

  // Poll active server matchmaking ticket every 1s with In-Flight Guard (prevents overlapping requests on slow 3G/4G!)
  useEffect(() => {
    if (!activeTicketId) return;
    let alive = true;
    let inFlight = false;

    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const st = await onlineClient.pollMatchmakingStatus(activeTicketId);
        if (!alive) return;
        setQueueStatus(st);
        if (st.proposalNotice && st.proposalNotice.id !== lastProposalNoticeIdRef.current) {
          lastProposalNoticeIdRef.current = st.proposalNotice.id;
          setRoomNotice(st.proposalNotice.text);
        }
        if (st.status === 'cancelled') {
          setActiveTicketId(null);
          setQueueStatus(null);
          setRoomNotice('匹配已取消或有人未接受对局');
        } else if (st.status === 'matched' && st.matched) {
          enterLoadingWithRoster(st.matched.roster, st.matched.gameRoomId, st.matched.mode);
        }
      } catch {
        // Keep polling gracefully on transient network jitter
      } finally {
        inFlight = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 1000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [activeTicketId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Proactively preload & GPU-decode all 8 Little Legend splash cards + 4 HUD icons while in Lobby / Matchmaking
  // so entering the 4x2 Loading Screen or Match HUD NEVER shows a black frame or half-loaded image!
  useEffect(() => {
    void warmLoadingCardsAndHudIcons();
  }, [screen, activeTicketId]);

  // Connect or create Authoritative Server Multiplayer Room when entering 'room' screen
  useEffect(() => {
    if (screen !== 'room') {
      setStartCountdown(null);
      if (screen === 'lobby') {
        setRoomCode(null);
        roomTriggeredMatchRef.current = null;
      }
      return;
    }

    let cancelled = false;
    if (activeOnlineMatchIdRef.current) {
      // Mark the match we just returned from as dismissed so we stay in our squad room instead of re-entering it!
      dismissedMatchIdsRef.current.add(activeOnlineMatchIdRef.current);
    }
    roomTriggeredMatchRef.current = null;
    activeOnlineMatchIdRef.current = null;
    setRoomNotice('');

    const initSeat: RoomSeatSpec = {
      id: account.id,
      accountId: account.id,
      name: account.displayName,
      isHuman: true,
      isHost: !pendingJoinRoomId,
      ready: false,
      avatarId: account.avatarId,
      avatarColor: account.avatarColor || '#4ce6ff',
      elo: account.elo,
      styleTag: pendingJoinRoomId ? '正在连接房间…' : '房主 · 你',
      pingMs: 14,
    };
    setSeats([initSeat, null, null, null, null, null, null, null]);

    const joinTarget = pendingJoinRoomId;
    setPendingJoinRoomId(null);

    const bootstrapRoom = async () => {
      try {
        let room: AuthoritativeRoomDto;
        if (joinTarget) {
          room = await onlineClient.joinMultiplayerRoom(joinTarget);
        } else {
          // Persistent Squad Room (#7): First check if this account already belongs to an existing squad room
          // (e.g. returning after a match ended or early elimination) -> return to the EXACT same original room!
          const existing = await onlineClient.fetchMyActiveRoom().catch(() => null);
          const preferredMode: 'ranked' | 'double_joy' =
            doubleJoyNextMatchRef.current || roomMode === 'double_joy' ? 'double_joy' : 'ranked';
          room = existing
            ? existing
            : await onlineClient.createMultiplayerRoom(
                preferredMode === 'double_joy'
                  ? `${account.displayName}的双倍快乐房`
                  : `${account.displayName}的排位房`,
                preferredMode,
              );
        }
        if (cancelled) return;
        applyAuthoritativeRoom(room);
      } catch (err) {
        if (cancelled) return;
        const msg = (err as Error).message || '连接房间失败，请确认房间号是否正确';
        setRoomCode(null);
        setRoomNotice(msg);
        if (joinTarget) {
          onReturnToLobby();
        }
      }
    };

    void bootstrapRoom();
    return () => {
      cancelled = true;
    };
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyAuthoritativeRoomRef = useRef(applyAuthoritativeRoom);
  applyAuthoritativeRoomRef.current = applyAuthoritativeRoom;

  // Real-time 900ms Authoritative Room State Sync Loop (stable deps so 8Hz HUD ticks NEVER reset interval!)
  useEffect(() => {
    if (screen !== 'room' || !roomCode) return;
    let alive = true;
    let inFlight = false;

    const pollRoom = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const latest = await onlineClient.fetchMultiplayerRoom(roomCode);
        if (!alive) return;
        if (!latest) {
          setRoomNotice('房间已关闭或已解散，已返回大厅');
          setRoomCode(null);
          onReturnToLobbyRef.current();
          return;
        }
        applyAuthoritativeRoomRef.current(latest);
      } catch {
        // tolerate transient jitter
      } finally {
        inFlight = false;
      }
    };

    const onWake = () => {
      if (!document.hidden) void pollRoom();
    };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('focus', onWake);

    const timer = window.setInterval(() => void pollRoom(), 900);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('focus', onWake);
      window.clearInterval(timer);
    };
  }, [screen, roomCode]);

  // 3-2-1 Ready-Check Countdown before entering Loading Screen
  useEffect(() => {
    if (startCountdown === null) return;
    if (startCountdown <= 0) {
      const filled = seatsRef.current.filter((s): s is RoomSeatSpec => s !== null);
      setStartCountdown(null);
      onEnterLoadingRef.current(filled, activeOnlineMatchIdRef.current);
      return;
    }
    const timer = window.setTimeout(() => {
      setStartCountdown((c) => (c !== null ? c - 1 : null));
    }, 760);
    return () => window.clearTimeout(timer);
  }, [startCountdown]);

  // Authentic 8-Player Splash Card Loading Screen with STRICT Server-Synchronized All-Humans 100% Barrier!
  useEffect(() => {
    if (screen !== 'loading') return;

    loadingEngineDoneRef.current = false;
    loadingFinishedRef.current = false;
    setLoadingStuckAt100(false);
    setLoadingPercents(Array(8).fill(0));
    setLoadingStageText(LOADING_MILESTONES[0]);

    // Exclude ONLY local player by accountId so both Host AND joined Guests get exact 7 rivals (real humans + bots)!
    const liveMyId = onlineClient.account.id || account.id;
    const filledBots: CustomBotSpec[] = seatsRef.current
      .filter(
        (s, idx): s is RoomSeatSpec =>
          s !== null &&
          s.accountId !== liveMyId &&
          s.accountId !== account.id &&
          !(idx === 0 && s.styleTag === '本人'),
      )
      .slice(0, 7)
      .map((b) => ({
        id: b.accountId || b.id,
        name: b.name,
        avatarColor: b.avatarColor,
        elo: b.elo,
        styleTag: b.styleTag,
        difficulty: b.botDifficulty ?? 'novice',
        isRemoteHuman: b.isHuman,
      }));

    const onlineMatchId = activeOnlineMatchIdRef.current;
    const isMultiHumanOnline = Boolean(onlineMatchId);
    let localPct = 15;
    let serverAllLoaded = !isMultiHumanOnline;
    const remoteProgressMap = new Map<string, number>();

    const speeds = [34, 40, 30, 36, 28, 42, 32, 35];
    const startTs = performance.now();
    let reached100AtMs: number | null = null;
    let syncInFlight = false;
    let syncStartedAtMs = 0;
    let disposed = false;

    const pushLoadSync = (forceReady = false) => {
      if (!isMultiHumanOnline || !onlineMatchId || disposed || loadingFinishedRef.current) return;
      // 4s watchdog: never let a hung HTTP request permanently freeze loading sync!
      if (syncInFlight && !forceReady && performance.now() - syncStartedAtMs < 4000) return;
      syncInFlight = true;
      syncStartedAtMs = performance.now();
      const myReportPct = forceReady || loadingEngineDoneRef.current ? 100 : Math.min(96, localPct);
      void onlineClient
        .syncLiveMatch(onlineMatchId, {
          loadProgress: myReportPct,
          readyForMatch: forceReady || (loadingEngineDoneRef.current && myReportPct >= 100),
        })
        .then((res) => {
          if (!res || disposed) return;
          if (res.matchEnded) {
            loadingFinishedRef.current = true;
            setRoomNotice('该局对局已结束或超时，已安全返回大厅');
            onReturnToLobby();
            return;
          }
          for (const pl of res.players) {
            if (pl.isHuman && pl.accountId !== liveMyId) {
              remoteProgressMap.set(pl.accountId, pl.readyForMatch ? 100 : Math.max(0, pl.loadProgress ?? 0));
            }
          }
          // Server broadcast equivalent of pokemonAutoChess Transfer.LOADING_COMPLETE:
          // Once server transitions out of 'loading', everyone enters together immediately!
          if (res.clock && res.clock.phase !== 'loading') {
            serverAllLoaded = true;
            if (loadingEngineDoneRef.current) {
              localPct = 100;
            }
          }
        })
        .catch(() => {
          // Transient network blip — next 250ms tick will retry automatically
        })
        .finally(() => {
          syncInFlight = false;
        });
    };

    // Report initial progress IMMEDIATELY on entering loading screen so teammates never see 0% stall!
    pushLoadSync(false);

    // 18s hard timeout guard around engine preparation so a slow asset fetch NEVER traps Player B at 95%!
    const enginePrepPromise = Promise.race([
      prepareMatchEngineRef.current(filledBots, onlineMatchId, doubleJoyNextMatchRef.current),
      new Promise<void>((resolve) => window.setTimeout(resolve, 18_000)),
    ]);

    void enginePrepPromise
      .catch((err) => {
        void onlineClient.reportClientError(
          `MatchPrepareError: ${(err as Error)?.message || String(err)}`,
          (err as Error)?.stack,
          { kind: 'error', includeScreenshot: false },
        );
      })
      .finally(() => {
        if (disposed) return;
        loadingEngineDoneRef.current = true;
        localPct = 100;
        // Push 100% ready IMMEDIATELY upon engine completion (zero wait for next timer tick!)
        pushLoadSync(true);
      });

    // Tight 250ms sync cadence while loading so Host & Guests sync to 100% in <2 seconds!
    const syncTimer = isMultiHumanOnline && onlineMatchId
      ? window.setInterval(() => pushLoadSync(false), 250)
      : null;

    const interval = window.setInterval(() => {
      const elapsedSec = (performance.now() - startTs) / 1000;
      const cap = loadingEngineDoneRef.current ? 100 : 95;
      localPct = Math.min(cap, Math.round(localPct + (loadingEngineDoneRef.current ? 28 : 9)));

      const currentSeats = seatsRef.current;
      setLoadingPercents((prev) => {
        const next = prev.map((val, idx) => {
          const seat = currentSeats[idx];
          const isMe = seat && (seat.accountId === liveMyId || seat.accountId === account.id || (idx === 0 && seat.styleTag === '本人'));
          if (isMe) return localPct;
          if (isMultiHumanOnline && seat?.isHuman && seat.accountId) {
            return serverAllLoaded ? 100 : (remoteProgressMap.get(seat.accountId) ?? Math.min(val, 95));
          }
          if (val >= 100) return 100;
          const botCap = loadingEngineDoneRef.current ? 100 : 96;
          // Natural staggered human-like loading speed; smoothly finishes to 100% once local engine & server are ready!
          const finishBoost = loadingEngineDoneRef.current && (!isMultiHumanOnline || serverAllLoaded) ? 2.4 : 1.0;
          const jitter = 0.72 + Math.random() * 0.58;
          return Math.min(botCap, Math.round(val + speeds[idx] * 0.19 * jitter * finishBoost));
        });

        const avg = next.reduce((s, n) => s + n, 0) / next.length;
        if (localPct >= 100 && !next.every((v) => v >= 100)) {
          setLoadingStageText('⏳ 你已加载 100% · 等待所有玩家加载完成，全员同步开局…');
        } else if (isMultiHumanOnline && localPct >= 100 && !serverAllLoaded) {
          setLoadingStageText('⏳ 你已加载 100% · 等待所有玩家加载完成，全员同步开局…');
        } else if (avg < 25) {
          setLoadingStageText(LOADING_MILESTONES[0]);
        } else if (avg < 55) {
          setLoadingStageText(LOADING_MILESTONES[1]);
        } else if (avg < 80) {
          setLoadingStageText(LOADING_MILESTONES[2]);
        } else if (avg < 100) {
          setLoadingStageText(LOADING_MILESTONES[3]);
        } else {
          setLoadingStageText(LOADING_MILESTONES[4]);
        }

        const totalHumansInRoom = currentSeats.filter((s) => s?.isHuman).length;
        if (localPct >= 100 && loadingEngineDoneRef.current) {
          if (reached100AtMs === null) reached100AtMs = performance.now();
          const wait100Sec = (performance.now() - reached100AtMs) / 1000;
          if (wait100Sec >= 6.0) {
            setLoadingStuckAt100(true);
          }
          // Strict pokemonAutoChess barrier: ONLY enter when server releases 'loading' phase (60s server grace),
          // with a 62s client failsafe strictly AFTER server's 60s grace so Player A NEVER enters before Player B!
          const maxWaitSec = totalHumansInRoom <= 1 ? 6.0 : 62.0;
          if (isMultiHumanOnline && !serverAllLoaded && wait100Sec >= maxWaitSec) {
            serverAllLoaded = true;
          }
        }

        // CRITICAL: Treat bots identically to real humans — NEVER enter until ALL 8 player cards
        // (humans + bots) genuinely reach 100% AND the server released the loading barrier!
        const allCards100 = next.every((v) => v >= 100);
        const everyoneReady = isMultiHumanOnline
          ? localPct >= 100 && loadingEngineDoneRef.current && serverAllLoaded && allCards100
          : allCards100 && loadingEngineDoneRef.current && elapsedSec >= 1.8;

        if (everyoneReady && !loadingFinishedRef.current) {
          loadingFinishedRef.current = true;
          window.clearInterval(interval);
          if (syncTimer) window.clearInterval(syncTimer);
          window.setTimeout(() => {
            onLoadingCompleteRef.current();
          }, 340);
        }
        return next;
      });
    }, 110);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      if (syncTimer) window.clearInterval(syncTimer);
    };
  }, [screen]);

  const filledCount = useMemo(() => seats.filter(Boolean).length, [seats]);
  const humanSeats = useMemo(
    () => seats.filter((s): s is RoomSeatSpec => s !== null && s.isHuman),
    [seats],
  );
  const botSeatsCount = useMemo(
    () => seats.filter((s) => s !== null && !s.isHuman).length,
    [seats],
  );
  const effectiveSelfId = onlineClient.account?.id || account.id;
  const isLocalHost =
    authoritativeHostId === effectiveSelfId || authoritativeHostId === account.id;
  const localSeat = useMemo(
    () =>
      seats.find(
        (s) =>
          s !== null &&
          s.isHuman &&
          (s.accountId === effectiveSelfId || s.accountId === account.id),
      ) ?? null,
    [seats, effectiveSelfId, account.id],
  );
  const localReady = Boolean(localSeat?.ready);
  const anyTeammateInMatch = useMemo(
    () => humanSeats.some((s) => Boolean(s.inMatch)),
    [humanSeats],
  );
  const allHumansReady = useMemo(
    () => humanSeats.length > 0 && humanSeats.every((s) => s.ready),
    [humanSeats],
  );
  const allReady = useMemo(
    () => filledCount >= 1 && allHumansReady && !anyTeammateInMatch,
    [filledCount, allHumansReady, anyTeammateInMatch],
  );

  if (screen === 'match') return null;

  const handleAddBotAtSeat = async (seatIdx: number) => {
    if (!roomCode) return;
    if (!isLocalHost) {
      setRoomNotice('仅房主可管理机器人座位');
      return;
    }
    if (roomActionBusy) return;
    setRoomActionBusy(true);
    setRoomNotice('');
    try {
      const updated = await onlineClient.mutateMultiplayerRoomBots(roomCode, {
        action: 'add',
        seatIndex: seatIdx,
        difficulty: selectedBotDiff,
      });
      applyAuthoritativeRoom(updated);
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setRoomActionBusy(false);
    }
  };

  const handleCycleBotDifficulty = async (seatIdx: number) => {
    if (!roomCode || !isLocalHost || roomActionBusy) return;
    setRoomActionBusy(true);
    try {
      const updated = await onlineClient.mutateMultiplayerRoomBots(roomCode, {
        action: 'cycle',
        seatIndex: seatIdx,
      });
      applyAuthoritativeRoom(updated);
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setRoomActionBusy(false);
    }
  };

  const handleApplyDifficultyToAllBots = async (diff: BotDifficulty) => {
    setSelectedBotDiff(diff);
    if (!roomCode || !isLocalHost || roomActionBusy) return;
    setRoomActionBusy(true);
    try {
      const updated = await onlineClient.updateMultiplayerRoomSettings(roomCode, { botDifficulty: diff });
      applyAuthoritativeRoom(updated);
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setRoomActionBusy(false);
    }
  };

  const handleRemoveSeat = async (seatIdx: number) => {
    if (!roomCode || !isLocalHost || roomActionBusy) return;
    setRoomActionBusy(true);
    try {
      const updated = await onlineClient.mutateMultiplayerRoomBots(roomCode, {
        action: 'remove',
        seatIndex: seatIdx,
      });
      applyAuthoritativeRoom(updated);
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setRoomActionBusy(false);
    }
  };

  const handleFillAllBots = async () => {
    if (!roomCode) return;
    if (!isLocalHost) {
      setRoomNotice('仅房主可一键补齐 AI');
      return;
    }
    if (roomActionBusy) return;
    setRoomActionBusy(true);
    setRoomNotice('');
    try {
      const updated = await onlineClient.mutateMultiplayerRoomBots(roomCode, {
        action: 'fill',
        difficulty: selectedBotDiff,
      });
      applyAuthoritativeRoom(updated);
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setRoomActionBusy(false);
    }
  };

  const handleToggleHostReady = async () => {
    if (!roomCode || roomActionBusy) return;
    setRoomActionBusy(true);
    setRoomNotice('');
    try {
      const updated = await onlineClient.toggleMultiplayerRoomReady(roomCode);
      applyAuthoritativeRoom(updated);
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setRoomActionBusy(false);
    }
  };

  const handleHostStart = async () => {
    if (!roomCode) return;
    if (!isLocalHost) {
      setRoomNotice('请等待房主开启对局');
      return;
    }
    if (!allHumansReady) {
      setRoomNotice('仍有真人玩家未点击「准备」，全员就绪后即可开局');
      return;
    }
    if (roomActionBusy) return;
    setRoomActionBusy(true);
    setRoomNotice('');
    try {
      const { room } = await onlineClient.startMultiplayerRoomMatch(roomCode);
      applyAuthoritativeRoom(room);
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setRoomActionBusy(false);
    }
  };

  // === DOUBLE JOY MODE (双倍快乐模式: 真实全服8人联机匹配队列 — 与排位赛完全相同的真人撮合/准备确认/可选补齐AI流程!) ===
  const handleStartDoubleJoyMode = async () => {
    if (queueBusy || activeTicketId) return;
    doubleJoyNextMatchRef.current = true;
    setQueueBusy(true);
    setRoomNotice('');
    try {
      const status = await onlineClient.enqueueMatchmaking('double_joy');
      setActiveTicketId(status.ticketId);
      setQueueStatus(status);
      if (status.status === 'matched' && status.matched) {
        enterLoadingWithRoster(status.matched.roster, status.matched.gameRoomId, status.matched.mode);
      }
    } catch (err) {
      doubleJoyNextMatchRef.current = false;
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setQueueBusy(false);
    }
  };

  // === SOLO QUICK MATCHMAKING (from Lobby: Normal Match / Ranked / Double Joy) ===
  const handleStartSoloMatchmaking = async (modeOverride?: 'normal' | 'ranked' | 'double_joy') => {
    const targetMode = modeOverride ?? selectedQueueMode;
    doubleJoyNextMatchRef.current = targetMode === 'double_joy';
    setQueueBusy(true);
    setRoomNotice('');
    try {
      const status = await onlineClient.enqueueMatchmaking(targetMode);
      setActiveTicketId(status.ticketId);
      setQueueStatus(status);
      if (status.status === 'matched' && status.matched) {
        enterLoadingWithRoster(status.matched.roster, status.matched.gameRoomId, status.matched.mode);
      }
    } catch (err) {
      doubleJoyNextMatchRef.current = false;
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setQueueBusy(false);
    }
  };

  // === MULTI-PLAYER ROOM / PARTY MATCHMAKING (1..7 humans enter global 8P queue!) ===
  const handleStartPartyMatchmaking = async () => {
    if (!isLocalHost) {
      setRoomNotice('仅房主可发起全服组队匹配');
      return;
    }
    if (botSeatsCount > 0 && filledCount < 8) {
      setRoomNotice('全服组队匹配仅限真人队伍（1~7人），若需带机器人请直接点「开始对局」或「一键补齐 AI」');
      return;
    }
    setQueueBusy(true);
    setRoomNotice('');
    try {
      const partyMembers: QueueMemberPayload[] = humanSeats.map((s) => ({
        accountId: s.accountId || s.id,
        name: s.name,
        elo: s.elo,
        avatarColor: s.avatarColor,
        avatarId: s.avatarId || account.avatarId || 'av_ahri',
      }));
      doubleJoyNextMatchRef.current = roomMode === 'double_joy';
      const status = await onlineClient.enqueueMatchmaking(roomMode, partyMembers, roomCode || undefined);
      setActiveTicketId(status.ticketId);
      setQueueStatus(status);
      if (roomCode) {
        await onlineClient
          .updateMultiplayerRoomSettings(roomCode, { partyTicketId: status.ticketId })
          .catch(() => {});
      }
      if (status.status === 'matched' && status.matched) {
        enterLoadingWithRoster(status.matched.roster, status.matched.gameRoomId, status.matched.mode);
      }
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setQueueBusy(false);
    }
  };

  const handleCancelQueue = async () => {
    if (activeTicketId) {
      await onlineClient.cancelMatchmaking(activeTicketId);
      if (roomCode && isLocalHost) {
        await onlineClient.updateMultiplayerRoomSettings(roomCode, { partyTicketId: '' }).catch(() => {});
      }
    }
    setActiveTicketId(null);
    setQueueStatus(null);
  };

  const handleReadyCheckDecision = async (accept: boolean) => {
    const matchId = queueStatus?.readyCheck?.matchId;
    if (!matchId) return;
    setQueueBusy(true);
    try {
      await onlineClient.respondReadyCheck(matchId, accept);
      if (!accept) {
        setActiveTicketId(null);
        setQueueStatus(null);
      } else if (activeTicketId) {
        const updated = await onlineClient.pollMatchmakingStatus(activeTicketId);
        setQueueStatus(updated);
        if (updated.status === 'matched' && updated.matched) {
          enterLoadingWithRoster(updated.matched.roster, updated.matched.gameRoomId, updated.matched.mode);
        }
      }
    } finally {
      setQueueBusy(false);
    }
  };

  const handleInstantFillBotsFromQueue = async () => {
    if (!activeTicketId) return;
    setQueueBusy(true);
    setRoomNotice('');
    try {
      const st = await onlineClient.launchQueueWithBots(activeTicketId, selectedBotDiff);
      setQueueStatus(st);
      if (st.status === 'matched' && st.matched) {
        enterLoadingWithRoster(st.matched.roster, st.matched.gameRoomId, st.matched.mode);
      } else if (st.botFillProposal) {
        setRoomNotice(
          `已向同队列全部 ${st.botFillProposal.totalHumans} 位真人发起补齐 ${st.botFillProposal.botCount} 位 AI 申请，等待全员同意…`,
        );
      }
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setQueueBusy(false);
    }
  };

  const handleBotFillProposalDecision = async (accept: boolean) => {
    const proposal = queueStatus?.botFillProposal;
    if (!proposal || !activeTicketId) return;
    setQueueBusy(true);
    try {
      const res = await onlineClient.respondBotFillProposal(proposal.proposalId, accept);
      if (res.notice) {
        setRoomNotice(res.notice);
      }
      const updated = await onlineClient.pollMatchmakingStatus(activeTicketId);
      setQueueStatus(updated);
      if (updated.proposalNotice && updated.proposalNotice.id !== lastProposalNoticeIdRef.current) {
        lastProposalNoticeIdRef.current = updated.proposalNotice.id;
        setRoomNotice(updated.proposalNotice.text);
      }
      if (updated.status === 'matched' && updated.matched) {
        enterLoadingWithRoster(updated.matched.roster, updated.matched.gameRoomId, updated.matched.mode);
      }
    } catch (err) {
      const e = err as Error & { activeMatchId?: string };
      if (e.activeMatchId) setOngoingMatchId(e.activeMatchId);
      setRoomNotice(e.message);
    } finally {
      setQueueBusy(false);
    }
  };

  const llAvatarSpecies =
    account.avatarId && account.avatarId.startsWith('ll_')
      ? (account.avatarId.slice(3) as LittleLegendSpeciesId)
      : undefined;
  const llPortrait = llAvatarSpecies
    ? getCachedLittleLegendPortrait(llAvatarSpecies, account.ownedLegends?.[llAvatarSpecies]?.star ?? 1)
    : undefined;
  const playerAvatar = getPlayerAvatar(account.avatarId, account.customAvatarUrl, llPortrait);

  // Shared Queue, Bot-Fill Vote & Ready-Check Floating Overlay (works seamlessly in BOTH Lobby and Room!)
  const renderMatchmakingOverlay = () => {
    if (!activeTicketId || !queueStatus) return null;

    if (queueStatus.status === 'ready_check' && queueStatus.readyCheck) {
      const rc = queueStatus.readyCheck;
      const modeTitle =
        queueStatus.mode === 'double_joy'
          ? '🎉 双倍快乐对局已找到！'
          : queueStatus.mode === 'normal'
            ? '⚔️ 匹配对局已找到！'
            : '🏆 排位对局已找到！';
      const modeSub =
        queueStatus.mode === 'double_joy'
          ? '双倍快乐模式（2合1升星 · 不计段位分），请在倒计时结束前确认进入'
          : queueStatus.mode === 'normal'
            ? '经典匹配模式（休闲娱乐 · 不计段位分），请在倒计时结束前确认进入'
            : '星穹排位赛（结算段位分与天梯排名），请在倒计时结束前确认进入';
      const totalSec = 15;
      const pctLeft = Math.max(0, Math.min(1, rc.secondsRemaining / totalSec));
      const ringCirc = 2 * Math.PI * 78;
      return (
        <div className="mm-ready-backdrop">
          <div className="mm-ready-portal-shell">
            <div className="mm-ready-halo" aria-hidden="true" />
            {/* Full Circular Ornate Hextech Portal Ring + Animated Countdown Arc (#5) */}
            <svg className="mm-circle-frame-svg" viewBox="0 0 380 380" aria-hidden="true">
              <defs>
                <linearGradient id="mmRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fde047" />
                  <stop offset="50%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
              </defs>
              {/* Outer Ornamental Rotating Rune Ring */}
              <circle cx="190" cy="190" r="184" className="mm-circle-ornament" />
              <circle cx="190" cy="190" r="172" className="mm-ring-track" />
              <circle
                cx="190"
                cy="190"
                r="172"
                className="mm-ring-progress"
                stroke="url(#mmRingGrad)"
                strokeDasharray={2 * Math.PI * 172}
                strokeDashoffset={2 * Math.PI * 172 * (1 - pctLeft)}
              />
              {/* 4 Cardinal Gold Diamond Pointers */}
              <polygon points="190,2 197,14 190,22 183,14" fill="#fde047" />
              <polygon points="190,378 197,366 190,358 183,366" fill="#fde047" />
              <polygon points="2,190 14,183 22,190 14,197" fill="#38bdf8" />
              <polygon points="378,190 366,183 358,190 366,197" fill="#38bdf8" />
            </svg>
            <div className="mm-circle-inner">
              <h2 className="mm-ready-title">{modeTitle}</h2>
              <strong className="mm-ready-sec">{rc.secondsRemaining}s</strong>
              <div
                className="mm-ready-pips"
                aria-label={`8人准备进度：${Math.max(0, Math.min(8, 8 - (rc.totalHumans || 0) + (rc.acceptedCount || 0)))}/8 已就绪`}
              >
                {Array.from({ length: 8 }, (_, idx) => {
                  const botSeats = Math.max(0, 8 - (rc.totalHumans || 0));
                  const litCount = Math.max(0, Math.min(8, botSeats + (rc.acceptedCount || 0)));
                  const lit = idx < litCount;
                  return <span key={idx} className={`mm-pip ${lit ? 'lit' : ''}`} />;
                })}
              </div>
              <div className="mm-ready-actions">
                <button
                  type="button"
                  className={`mm-accept-cta ${rc.hasAccepted ? 'accepted' : ''}`}
                  disabled={rc.hasAccepted || queueBusy}
                  onClick={() => void handleReadyCheckDecision(true)}
                >
                  {rc.hasAccepted ? '✦ 已就绪' : '⚔️ 接受对局'}
                </button>
                <button
                  type="button"
                  className="mm-decline-btn"
                  disabled={queueBusy}
                  onClick={() => void handleReadyCheckDecision(false)}
                >
                  拒绝
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    const proposal = queueStatus.botFillProposal;
    const queueModeLabel =
      queueStatus.mode === 'double_joy'
        ? '双倍快乐模式'
        : queueStatus.mode === 'normal'
          ? '经典匹配模式'
          : '星穹排位赛';

    return (
      <>
        <div className="mm-queue-dock mm-queue-compass-bar">
          <div className="mm-queue-radar" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="34" height="34">
              <circle cx="20" cy="20" r="17" fill="none" stroke="rgba(250,204,21,0.32)" strokeWidth="1.5" strokeDasharray="5 4" />
              <circle cx="20" cy="20" r="12" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="18 14" className="mm-radar-spin" />
              <polygon points="20,12 25,20 20,28 15,20" fill="#fde047" />
            </svg>
          </div>
          <div className="mm-queue-compact-meta">
            <span className="mm-queue-mode-pill">{queueModeLabel}</span>
            <span className="mm-queue-clock">{formatQueueClock(queueStatus.waitSeconds)}</span>
          </div>
          <button
            type="button"
            className="mm-queue-cancel-x"
            onClick={() => void handleCancelQueue()}
            title="取消匹配"
            aria-label="取消匹配"
          >
            ✕
          </button>
          <span className="mm-queue-scan-line" aria-hidden="true" />
        </div>

        {/* Unanimous Multi-Player Bot-Fill Consent Vote Modal */}
        {proposal && (
          <div className="mm-ready-backdrop">
            <div className="mm-ready-card mm-bot-vote-card">
              <div className="mm-ready-ring">
                <HextechCompassSvg size={170} />
                <div className="mm-ready-timer">{proposal.secondsRemaining}s</div>
              </div>
              <h2>🤖 补齐机器人共开 8 人局申请</h2>
              <p>
                玩家 <strong>「{proposal.proposerName}」</strong> 提议：由当前{' '}
                <strong style={{ color: '#64ecff' }}>{proposal.totalHumans} 位真人</strong> + 补齐{' '}
                <strong style={{ color: BOT_DIFFICULTY_MAP[proposal.botDifficulty]?.badgeColor || '#ffd86b' }}>
                  {proposal.botCount} 位{BOT_DIFFICULTY_MAP[proposal.botDifficulty]?.label || '新手 Bot'}
                </strong>{' '}
                共同组成同一场 8 人对局！
              </p>
              <div className="mm-vote-slots">
                {Array.from({ length: proposal.totalHumans }, (_, idx) => (
                  <span
                    key={`h_${idx}`}
                    className={`mm-vote-slot human ${idx < proposal.acceptedCount ? 'accepted' : ''}`}
                    title={idx < proposal.acceptedCount ? '真人玩家已同意' : '等待真人玩家表决'}
                  >
                    {idx < proposal.acceptedCount ? '✓' : '🧑'}
                  </span>
                ))}
                {Array.from({ length: proposal.botCount }, (_, idx) => (
                  <span
                    key={`b_${idx}`}
                    className="mm-vote-slot bot"
                    title={`补齐 ${BOT_DIFFICULTY_MAP[proposal.botDifficulty]?.label || 'AI'}`}
                  >
                    🤖
                  </span>
                ))}
              </div>
              <div className="mm-ready-count">
                真人表决进度：<strong>{proposal.acceptedCount} / {proposal.totalHumans}</strong> 位已同意（全员同意立即开局；任一人拒绝则提议失效，继续匹配真人）
              </div>
              <div className="mm-ready-actions">
                <button
                  className="btn btn-gold mm-accept-btn"
                  disabled={proposal.hasAccepted || queueBusy}
                  onClick={() => void handleBotFillProposalDecision(true)}
                >
                  {proposal.hasAccepted
                    ? `✓ 已同意 · 等待其他真人 (${proposal.acceptedCount}/${proposal.totalHumans})`
                    : '✓ 同意补齐 AI 开局'}
                </button>
                <button
                  className="btn btn-danger"
                  disabled={queueBusy}
                  onClick={() => void handleBotFillProposalDecision(false)}
                >
                  ✕ 不同意 · 继续匹配真人
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  };

  // === SCREEN 1: AAA FANTASY STARLIGHT SANCTUARY LOBBY ===
  if (screen === 'lobby') {
    const lpCircum = 2 * Math.PI * 29;
    const lpPct = Math.min(1, Math.max(0.06, account.rank.lp / 100));
    const claimableQuests = DAILY_QUESTS.filter(
      (q) =>
        (account.questProgress?.[q.id] ?? 0) >= q.target &&
        !(account.claimedQuests ?? []).includes(q.id),
    ).length;
    const equippedFrame = account.equippedFrameId
      ? SHOP_CATALOG.find((s) => s.id === account.equippedFrameId)
      : null;
    const equippedTitle =
      PLAYER_TITLES.find((t) => t.id === (account.equippedTitleId || 'title_rookie')) ?? PLAYER_TITLES[0];
    const unreadMail = account.unreadMailCount ?? 0;
    const canSignIn = account.canSignInToday ?? true;
    const socialBadgeCount =
      socialState.totalUnreadDm + socialState.pendingRequestCount + socialState.pendingInviteCount;

    return (
      <div className="fantasy-lobby-layer">
        <div className="fantasy-sparks" aria-hidden="true">
          {FLOATING_SPARKS.map((sp) => (
            <span
              key={sp.id}
              className="fantasy-spark-dot"
              style={{
                left: sp.left,
                width: sp.size,
                height: sp.size,
                animationDelay: sp.delay,
                animationDuration: sp.duration,
              }}
            />
          ))}
        </div>

        {/* Sleek Translucent Top Navigation Ribbon */}
        <header className="fl-top-bar">
          <a
            className="fl-brand"
            href="/official"
            target="_blank"
            rel="noopener noreferrer"
            style={{ textDecoration: 'none', color: 'inherit', cursor: 'pointer' }}
            title="点击访问《金卜卜 · 星穹弈境》官方网站"
          >
            <GoldenSpatulaLogoSvg size={40} />
            <div className="fl-brand-copy">
              <div className="fl-brand-name">金卜卜 · 星穹弈境</div>
              <div className="fl-brand-season">
                {liveOpsConfig?.seasonTitle
                  ? `${liveOpsConfig.seasonTitle} · ${liveOpsConfig.patchVersion}`
                  : 'JINBUBU · STARLIGHT CONVERGENCE'}
              </div>
            </div>
          </a>

          <div className="fl-nav-right">
            <span
              className={`fl-net-pill net-q-${netQuality} ${serverOnline ? 'online' : 'local'}`}
              title={serverOnline ? `当前联机延迟 ${netPingMs}ms` : '当前处于离线或重连状态'}
            >
              <span className="fl-net-dot" />
              {netReconnecting
                ? '重连中…'
                : serverOnline
                  ? `在线 ${netPingMs}ms`
                  : '重连中'}
            </span>
            <button
              className="fl-icon-pill fl-quest-pill"
              onClick={() => {
                setSocialTab(
                  socialState.pendingRequestCount + socialState.pendingInviteCount > 0
                    ? 'requests'
                    : 'friends',
                );
                setSocialOpen(true);
              }}
              title="好友列表与私聊"
            >
              <GameIcon name="friends" size={14} color="#7dd3fc" />
              <span>好友</span>
              {socialBadgeCount > 0 && <em className="fl-red-dot">{socialBadgeCount}</em>}
            </button>
            <button
              className="fl-icon-pill fl-quest-pill"
              onClick={() => {
                setVaultTab((account.summonPacks ?? 0) > 0 ? 'backpack' : 'legends');
                setVaultOpen(true);
              }}
              title="打开藏品室（小小英雄图鉴、我的背包与英雄皮肤）"
            >
              <span>🐾</span>
              <span>藏品</span>
              {((account.summonPacks ?? 0) + (account.renameCards ?? 0)) > 0 && (
                <em className="fl-red-dot">{(account.summonPacks ?? 0) + (account.renameCards ?? 0)}</em>
              )}
            </button>
            <button
              className="fl-icon-pill"
              onClick={() => {
                setVaultTab('vip_shop');
                setVaultOpen(true);
              }}
              title="打开星穹商城（精选热销、特权月卡、盲盒道具与星券充值）"
            >
              <GameIcon name="shop" size={14} color="#f9a8d4" />
              <span>商城</span>
            </button>
            <button
              className="fl-icon-pill fl-quest-pill"
              onClick={() => {
                setVaultTab('signin');
                setVaultOpen(true);
              }}
              title="星穹 31 日累计登录签到豪礼"
            >
              <span>📅</span>
              <span>签到</span>
              {(canSignIn || account.canClaimVipSignInToday) && (
                <em className="fl-red-dot">!</em>
              )}
            </button>
            <button
              className="fl-icon-pill"
              onClick={() => {
                setVaultTab('recharge');
                setVaultOpen(true);
              }}
              title={`星券余额：${(account.vouchers ?? 0).toLocaleString()}（点击充值）`}
            >
              <span>💎</span>
              <span>
                {(() => {
                  const v = account.vouchers ?? 0;
                  if (v < 1000) return String(v);
                  const k = Math.floor((v / 1000) * 100) / 100;
                  return `${k.toFixed(2).replace(/\.?0+$/, '')}k`;
                })()}
              </span>
            </button>
            {/* Consolidated 'More' Menu so Top Bar stays crisp & uncluttered on Mobile / iPad / Desktop! */}
            <div className="fl-more-wrap">
              <button
                type="button"
                className={`fl-icon-pill fl-quest-pill ${moreMenuOpen ? 'is-open' : ''}`}
                onClick={() => setMoreMenuOpen((v) => !v)}
                title="更多功能（邀新有礼、任务、邮箱、天梯、英雄图鉴、装备配方、全屏）"
              >
                <span>☰</span>
                <span>更多</span>
                {claimableQuests + unreadMail > 0 && (
                  <em className="fl-red-dot">{claimableQuests + unreadMail}</em>
                )}
              </button>
              {moreMenuOpen && (
                <div className="fl-more-dropdown" onClick={() => setMoreMenuOpen(false)}>
                  <button type="button" onClick={() => setViralShareOpen(true)}>
                    <GameIcon name="sparkles" size={14} color="#ffe082" />
                    <span>邀新有礼</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestsShopTab('quests');
                      setQuestsShopOpen(true);
                    }}
                  >
                    <GameIcon name="gift" size={14} color="#ffd166" />
                    <span>每日任务</span>
                    {claimableQuests > 0 && <em className="fl-dd-badge">{claimableQuests}</em>}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestsShopTab('mail');
                      setQuestsShopOpen(true);
                    }}
                  >
                    <GameIcon name="mail" size={14} color="#93c5fd" />
                    <span>系统邮箱</span>
                    {unreadMail > 0 && <em className="fl-dd-badge">{unreadMail}</em>}
                  </button>
                  <button type="button" onClick={() => onOpenAccountModal('ranked')}>
                    <TrophyVectorSvg size={14} />
                    <span>天梯排行</span>
                  </button>
                  {onOpenCompendium && (
                    <button type="button" onClick={onOpenCompendium}>
                      <GameIcon name="heroes" size={14} color="#c4b5fd" />
                      <span>英雄图鉴</span>
                    </button>
                  )}
                  {onOpenArmory && (
                    <button type="button" onClick={onOpenArmory}>
                      <GameIcon name="armory" size={14} color="#fcd34d" />
                      <span>装备配方</span>
                    </button>
                  )}
                  {onToggleFullscreen && (
                    <button type="button" onClick={onToggleFullscreen}>
                      <GameIcon name={isFullscreen ? 'exitFullscreen' : 'fullscreen'} size={14} color="#72f2ff" />
                      <span>{isFullscreen ? '退出全屏' : '全屏模式'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            <button
              className="fl-profile-pill"
              onClick={() => onOpenProfileModal('profile')}
              title="打开个人中心：修改昵称、头像、绑定手机号与战绩"
            >
              <img
                className="fl-avatar-mini"
                src={playerAvatar.imageUrl}
                alt={account.displayName}
                style={{
                  borderColor: equippedFrame?.previewColor ?? playerAvatar.ringColor,
                  boxShadow: equippedFrame ? `0 0 10px ${equippedFrame.previewColor}` : undefined,
                }}
              />
              <span>{account.displayName}</span>
            </button>
            {account.isGuest && (
              <button className="fl-icon-pill fl-auth-cta" onClick={() => onOpenAuthModal('login')}>
                <GameIcon name="key" size={14} color="#ffe49e" />
                <span>登录 / 注册</span>
              </button>
            )}
          </div>
        </header>

        {/* Live Global Announcement Marquee Banner (Admin-Controlled; auto-hidden while queuing to prevent any overlap!) */}
        {!activeTicketId && liveOpsConfig?.announcementEnabled && liveOpsConfig.announcementText && (
          <div
            className="fl-announcement-bar"
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer', pointerEvents: 'auto' }}
            onClick={() => setNewsOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setNewsOpen(true);
            }}
            title="点击打开《星穹新闻资讯中心》查看全部公告与版本资讯"
          >
            <span className="fl-ann-badge">
              <GameIcon name="megaphone" size={12} />
              <span>公告</span>
            </span>
            <div className="fl-ann-track">
              <div className="fl-ann-marquee">
                <span>{liveOpsConfig.announcementText}</span>
                <span aria-hidden="true">{liveOpsConfig.announcementText}</span>
              </div>
            </div>
          </div>
        )}

        {/* Maintenance Mode Gate (Admin LiveOps Switch) */}
        {liveOpsConfig?.maintenanceMode && account.role !== 'admin' && (
          <div className="fl-maintenance-gate">
            <div className="fl-maint-card">
              <div style={{ fontSize: 40 }}>🛠️</div>
              <h2>服务器停机维护中</h2>
              <p>{liveOpsConfig.maintenanceMessage}</p>
            </div>
          </div>
        )}

        {renderMatchmakingOverlay()}

        {/* Real-Time Incoming Friend Room Invite Toast */}
        <IncomingRoomInviteToast
          invite={socialState.incomingRoomInvites[0] ?? null}
          onAccept={handleAcceptFloatingInvite}
          onReject={handleRejectFloatingInvite}
        />

        {/* Season Quests & Starlight Cosmetic Shop Modal */}
        <QuestsShopModal
          open={questsShopOpen}
          initialTab={questsShopTab}
          account={account}
          onAccountUpdated={(acc) => onAccountUpdated?.(acc)}
          onClose={() => setQuestsShopOpen(false)}
        />

        {/* Complete Little Legends Gacha, Backpack, Visual Mall, Sign-In, TRC20 Recharge & Rank Rules */}
        <StarlightVaultModal
          open={vaultOpen}
          initialTab={vaultTab}
          account={account}
          onAccountUpdated={(acc) => onAccountUpdated?.(acc)}
          onSelectLittleLegend={(id) => onSelectLittleLegend(id)}
          onOpenProfile={() => {
            setVaultOpen(false);
            onOpenProfileModal('profile');
          }}
          onClose={() => setVaultOpen(false)}
        />

        {/* Official In-Game News & Announcements Center (Admin-Published Articles) */}
        <NewsCenterModal open={newsOpen} onClose={() => setNewsOpen(false)} />

        {/* Friends, Contacts Directory & 1-on-1 Private Chat Modal */}
        <SocialFriendsModal
          open={socialOpen}
          initialTab={socialTab}
          account={account}
          socialState={socialState}
          activeRoomCode={null}
          onRefreshSocial={refreshSocialState}
          onAcceptRoomInvite={handleJoinInvitedRoom}
          onSpectateFriend={onSpectateFriend}
          onClose={() => setSocialOpen(false)}
        />

        {/* Bottom-Left Unified Non-Overlapping Column: Live Global Chat ABOVE Tactician Rank Card */}
        <div className="fl-bottom-left-stack">
          <LobbyChatDock channel="lobby" title="全服聊天" />

          {/* Bottom-Left Sculpted Tactician Rank Medallion */}
          <div
            className="fl-bottom-left"
            onClick={() => onOpenProfileModal('profile')}
            title="点击进入个人中心"
          >
            <div className="fl-rank-ring-wrap">
              <svg className="fl-lp-svg" viewBox="0 0 68 68">
                <circle cx="34" cy="34" r="29" className="fl-lp-bg" />
                <circle
                  cx="34"
                  cy="34"
                  r="29"
                  className="fl-lp-fg"
                  style={{
                    stroke: account.rank.color,
                    strokeDasharray: `${lpCircum}`,
                    strokeDashoffset: `${lpCircum * (1 - lpPct)}`,
                  }}
                />
              </svg>
              <div className="fl-rank-crest-inner">
                <RankCrestSvg color={account.rank.color} size={42} />
              </div>
            </div>
            <div className="fl-rank-details fl-rank-visual-stats">
              <div className="fl-rank-head-row">
                <span className="fl-rank-tier" style={{ color: account.rank.color }}>
                  {account.rank.tierName} {account.rank.division}
                </span>
                <span className="fl-lp-badge">{account.rank.lp} LP</span>
              </div>
              {(() => {
                const cs = computeCareerStats(account.gamesPlayed, account.wins, account.top4, account.history);
                const winW = Math.min(100, Math.max(4, cs.winRatePct));
                const top4W = Math.min(100, Math.max(4, cs.top4RatePct));
                return (
                  <div className="fl-visual-gauges">
                    <div className="fl-gauge-row" title={`吃鸡 ${account.wins} 场 · 胜率 ${cs.winRatePct}%`}>
                      <span className="fl-gauge-ic is-gold">👑</span>
                      <div className="fl-gauge-track">
                        <span className="fl-gauge-fill is-gold" style={{ width: `${winW}%` }} />
                      </div>
                      <b className="fl-gauge-val is-gold">{cs.winRatePct}%</b>
                    </div>
                    <div className="fl-gauge-row" title={`前四 ${account.top4} / ${account.gamesPlayed} 场 · 前四率 ${cs.top4RatePct}%`}>
                      <span className="fl-gauge-ic is-cyan">🏅</span>
                      <div className="fl-gauge-track">
                        <span className="fl-gauge-fill is-cyan" style={{ width: `${top4W}%` }} />
                      </div>
                      <b className="fl-gauge-val is-cyan">{cs.top4RatePct}%</b>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* Bottom-Center Compact Equipped Little Legend Nameplate + Dedicated Collection Room Trigger */}
        {(() => {
          const ownedMap = account.ownedLegends ?? {};
          const safeEquippedId =
            selectedLittleLegendId && ownedMap[selectedLittleLegendId]
              ? selectedLittleLegendId
              : (account.littleLegendId as LittleLegendSpeciesId) || 'yuntuan';
          const curBeast = LITTLE_LEGEND_MAP[safeEquippedId] ?? LITTLE_LEGEND_SPECIES[0];
          const curStar = ownedMap[curBeast.id]?.star ?? account.littleLegendStar ?? 1;
          return (
            <div className="fl-center-dock">
              <div className="fl-beast-header">
                <span className="fl-beast-origin">{curBeast.origin}</span>
                <strong className="fl-beast-name">
                  {curBeast.name} <em style={{ color: '#ffd866', fontStyle: 'normal' }}>{'★'.repeat(curStar)}</em>
                </strong>
                <button
                  className="fl-emote-btn"
                  onClick={onEmote}
                  title="触发当前小小英雄专属动作"
                >
                  ✨ {curBeast.emoteLabel}
                </button>
                <button
                  className="fl-emote-btn"
                  style={{
                    background: 'linear-gradient(135deg, rgba(250,204,21,0.28), rgba(56,189,248,0.24))',
                    borderColor: '#ffd866',
                    color: '#fff6d6',
                    fontWeight: 700,
                  }}
                  onClick={() => {
                    setVaultTab('legends');
                    setVaultOpen(true);
                  }}
                  title="打开小小英雄藏品室更换外观、升星或开启召唤盲盒"
                >
                  🐾 更换小小英雄
                </button>
              </div>
            </div>
          );
        })()}

        {/* Bottom-Right Heroic Golden Hextech Play Hub (JinChanChan Normal / Ranked / Double Joy Mode Switcher!) */}
        <div className="fl-bottom-right">
          {/* Authentic 《星穹弈境》 Mode Selector Pill Bar */}
          <div className="jcc-mode-switcher" role="tablist" aria-label="选择对局模式">
            <button
              type="button"
              className={`jcc-mode-tab ${selectedQueueMode === 'normal' ? 'is-active' : ''}`}
              disabled={queueBusy || Boolean(activeTicketId)}
              onClick={() => setSelectedQueueMode('normal')}
            >
              <strong>匹配模式</strong>
              <span>不计段位</span>
            </button>
            <button
              type="button"
              className={`jcc-mode-tab is-ranked ${selectedQueueMode === 'ranked' ? 'is-active' : ''}`}
              disabled={queueBusy || Boolean(activeTicketId)}
              onClick={() => setSelectedQueueMode('ranked')}
            >
              <strong>排位模式</strong>
              <span>结算排名</span>
            </button>
            <button
              type="button"
              className={`jcc-mode-tab is-joy ${selectedQueueMode === 'double_joy' ? 'is-active' : ''}`}
              disabled={queueBusy || Boolean(activeTicketId)}
              onClick={() => setSelectedQueueMode('double_joy')}
            >
              <strong>双倍快乐</strong>
              <span>2合1爽局</span>
            </button>
          </div>

          {ongoingMatchId && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'linear-gradient(135deg, rgba(16, 46, 88, 0.96), rgba(10, 26, 54, 0.96))',
                border: '1.5px solid rgba(255, 214, 102, 0.78)',
                boxShadow: '0 8px 26px rgba(0, 0, 0, 0.6)',
                marginBottom: 8,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#ffe599' }}>
                ⚡ 检测到进行中的对局{ongoingMatchStage ? `（${ongoingMatchStage}）` : ''}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  disabled={reconnectingMatch}
                  onClick={() => {
                    if (!onReconnectActiveMatch) return;
                    setReconnectingMatch(true);
                    setRoomNotice('');
                    void onReconnectActiveMatch().then((ok) => {
                      setReconnectingMatch(false);
                      if (!ok) {
                        setOngoingMatchId(null);
                        setRoomNotice('该局对局已结束，可直接开启新匹配');
                      }
                    });
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #fff0b3',
                    background: 'linear-gradient(135deg, #ffd866, #d4891a)',
                    color: '#1b1000',
                    fontWeight: 900,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {reconnectingMatch ? '⏳ 正在重连…' : '🔄 立即重连回到战局'}
                </button>
                <button
                  type="button"
                  disabled={reconnectingMatch}
                  onClick={() => {
                    if (!window.confirm('确认放弃当前进行中的对局并返回大厅？放弃后可立即开启新匹配。')) return;
                    setReconnectingMatch(true);
                    void onlineClient.abandonLiveMatch(ongoingMatchId).then(() => {
                      setReconnectingMatch(false);
                      setOngoingMatchId(null);
                      setOngoingMatchStage('');
                      setRoomNotice('✅ 已退出原对局，现在可以开启新匹配');
                    });
                  }}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid rgba(255, 128, 128, 0.55)',
                    background: 'rgba(120, 24, 34, 0.72)',
                    color: '#ffd4d4',
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  🏳️ 放弃该局
                </button>
              </div>
            </div>
          )}

          <button
            className={`fl-hero-play-btn ${selectedQueueMode === 'double_joy' ? 'is-joy' : selectedQueueMode === 'normal' ? 'is-normal' : ''}`}
            disabled={queueBusy || Boolean(activeTicketId)}
            onClick={() => void handleStartSoloMatchmaking(selectedQueueMode)}
          >
            <span className="fl-play-sheen" />
            <span className="fl-play-icon-circle">
              <PlaySwordsSvg size={24} />
            </span>
            <span className="fl-play-copy">
              <strong>
                {activeTicketId
                  ? '正在寻找对局…'
                  : selectedQueueMode === 'normal'
                    ? '开始匹配 · 匹配模式'
                    : selectedQueueMode === 'double_joy'
                      ? '开始匹配 · 双倍快乐'
                      : '开始匹配 · 排位模式'}
              </strong>
              <span>
                {selectedQueueMode === 'normal'
                  ? 'CLASSIC MATCH · 休闲对局 · 不计段位分'
                  : selectedQueueMode === 'double_joy'
                    ? 'DOUBLE JOY · 两张升星 · 不计段位分'
                    : `RANKED MATCH · ${eloToRank(account.elo).tierName} ${eloToRank(account.elo).lp} LP · 结算排名`}
              </span>
            </span>
          </button>

          <div className="fl-secondary-row">
            <button className="fl-room-cta-btn" onClick={onCreateRoom}>
              <GameIcon name="friends" size={14} color="#8ce4ff" />
              <span>创建房间 / 组队 · 人机</span>
            </button>
            <div className="fl-join-pill">
              <input
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6))
                }
                maxLength={6}
                placeholder="输入6位房间号"
                style={{ textTransform: 'uppercase' }}
              />
              <button
                onClick={() => {
                  const clean = joinCode.trim();
                  if (clean) {
                    setPendingJoinRoomId(clean);
                    setRoomName(`房间 ${clean.toUpperCase()}`);
                  }
                  onCreateRoom();
                }}
              >
                加入
              </button>
            </div>
          </div>
          {roomNotice && <div className="fl-lobby-notice">{roomNotice}</div>}
          {referralWelcomeToast && <div className="fl-lobby-notice">{referralWelcomeToast}</div>}
        </div>
        <ViralShareModal
          open={viralShareOpen}
          onClose={() => setViralShareOpen(false)}
          account={account}
          onAccountUpdated={onAccountUpdated}
        />
      </div>
    );
  }

  // === SCREEN 2: GRAND ARCANE SUMMONING CHAMBER (8-SEAT ROOM + 4-TIER BOT + PARTY MATCHMAKING) ===
  if (screen === 'room') {
    const canPartyQueue = filledCount < 8 && botSeatsCount === 0 && !activeTicketId;
    return (
      <div className="fantasy-chamber-backdrop">
        {renderMatchmakingOverlay()}
        <div className="fantasy-chamber-panel">
          {/* Chamber Top Header */}
          <div className="chamber-header">
            <div className="chamber-title-group">
              <GoldenSpatulaLogoSvg size={38} />
              <div>
                <div className="chamber-title-row">
                  <h2>{roomName}</h2>
                  {roomCode && (
                    <>
                      <span className="chamber-code-pill" title="分享此房间号给好友即可组队加入">
                        房号: {roomCode}
                      </span>
                      <button
                        type="button"
                        className="chamber-invite-friend-btn"
                        onClick={() => {
                          void refreshSocialState();
                          setRoomInviteModalOpen(true);
                        }}
                        title="向好友列表中的好友发送实时房间邀请（对方可同意或拒绝）"
                      >
                        <GameIcon name="send" size={13} />
                        <span>邀请好友入房</span>
                      </button>
                      <button
                        type="button"
                        className="chamber-copy-invite-btn"
                        onClick={() => {
                          const url = buildCanonicalShareUrl({ roomCode });
                          void copyTextReliably(url).then(() => {
                            setInviteCopied(true);
                            window.setTimeout(() => setInviteCopied(false), 2200);
                          });
                        }}
                        title="复制直达房间邀请链接，发给微信/QQ好友点击即进房！"
                      >
                        <GameIcon name={inviteCopied ? 'check' : 'copy'} size={13} />
                        <span>{inviteCopied ? '已复制链接' : '复制链接'}</span>
                      </button>
                      <button
                        type="button"
                        className="chamber-copy-invite-btn"
                        onClick={() => setViralShareOpen(true)}
                        title="生成 9:16 带房间二维码的高清海报分享给微信/QQ好友"
                      >
                        <GameIcon name="share" size={13} />
                        <span>海报邀人</span>
                      </button>
                    </>
                  )}
                </div>
                <div className="chamber-capacity-gems" title={`已入座 ${filledCount}/8`}>
                  {Array.from({ length: 8 }, (_, idx) => (
                    <span key={idx} className={`cap-gem ${seats[idx] ? 'filled' : ''}`} />
                  ))}
                  <span className="cap-label">
                    {filledCount}/8（真人 {humanSeats.length} · AI {botSeatsCount}）
                  </span>
                </div>
              </div>
            </div>

            <div className="chamber-header-actions">
              <input
                className="chamber-name-input"
                value={roomName}
                readOnly={!isLocalHost}
                onChange={(e) => setRoomName(e.target.value)}
                onBlur={() => {
                  if (roomCode && isLocalHost && roomName.trim()) {
                    void onlineClient
                      .updateMultiplayerRoomSettings(roomCode, { roomName: roomName.trim() })
                      .then(applyAuthoritativeRoom)
                      .catch(() => {});
                  }
                }}
                aria-label="房间名"
              />
              {onToggleFullscreen && (
                <button
                  className="fl-icon-pill fl-fs-pill"
                  onClick={onToggleFullscreen}
                  title={isFullscreen ? '退出全屏' : '一键全屏沉浸游戏'}
                >
                  <GameIcon name={isFullscreen ? 'exitFullscreen' : 'fullscreen'} size={13} color="#72f2ff" />
                  <span>{isFullscreen ? '退出' : '全屏'}</span>
                </button>
              )}
              <button
                className="fl-icon-pill"
                onClick={() => {
                  void handleCancelQueue();
                  if (roomCode) void onlineClient.leaveMultiplayerRoom(roomCode);
                  setRoomCode(null);
                  onReturnToLobby();
                }}
              >
                ← 返回大厅
              </button>
            </div>
          </div>

          {/* Room Mode Toggle (Ranked vs Double Joy 2-to-Merge) + 4-Tier Bot Difficulty Bar */}
          <div className="chamber-rules-pill">
            {roomMode === 'double_joy' ? (
              <span className="gv-inline">
                <GameIcon name="party" size={14} color="#ff85d0" />
                <b>双倍快乐规则</b>：2 张相同 1★ 即合 2★ · 4 张即合 3★ · 爽快追三星五费 · 支持好友组队与真人匹配
              </span>
            ) : (
              <span className="gv-inline">
                <GameIcon name="sword" size={14} color="#72e8ff" />
                <b>常规排位规则</b>：经典 3 合 1 升星 · 公平散件袋防卡装 · 阶段递进选秀 · 8 人权威同步计分
              </span>
            )}
          </div>
          <div className="chamber-bot-tier-bar">
            <span className="tier-bar-label gv-inline"><GameIcon name="gamepad" size={13} color="#8ce4ff" /> 模式：</span>
            <div className="chamber-mode-toggle">
              <button
                type="button"
                className={`cm-mode-btn ${roomMode === 'ranked' ? 'active' : ''}`}
                disabled={!isLocalHost || roomActionBusy}
                onClick={() => {
                  setRoomMode('ranked');
                  doubleJoyNextMatchRef.current = false;
                  if (roomCode && isLocalHost) {
                    void onlineClient
                      .updateMultiplayerRoomSettings(roomCode, { mode: 'ranked' })
                      .then(applyAuthoritativeRoom)
                      .catch(() => {});
                  }
                }}
              >
                <GameIcon name="sword" size={12} /> 常规排位
              </button>
              <button
                type="button"
                className={`cm-mode-btn joy ${roomMode === 'double_joy' ? 'active' : ''}`}
                disabled={!isLocalHost || roomActionBusy}
                onClick={() => {
                  setRoomMode('double_joy');
                  doubleJoyNextMatchRef.current = true;
                  if (roomCode && isLocalHost) {
                    void onlineClient
                      .updateMultiplayerRoomSettings(roomCode, { mode: 'double_joy' })
                      .then(applyAuthoritativeRoom)
                      .catch(() => {});
                  }
                }}
                title="双倍快乐模式：仅需 2 张相同英雄即可合成升星（2张1★→2★，4张即3★）"
              >
                <GameIcon name="party" size={12} /> 双倍快乐(2合1)
              </button>
            </div>
            <span className="tier-bar-label gv-inline" style={{ marginLeft: 8 }}><GameIcon name="bot" size={13} color="#a78bfa" /> AI 难度：</span>
            <div className="tier-pill-group">
              {BOT_DIFFICULTY_LIST.map((d) => (
                <button
                  key={d.id}
                  className={`tier-diff-pill diff-${d.id} ${selectedBotDiff === d.id ? 'active' : ''}`}
                  style={{ '--diff-color': d.badgeColor } as React.CSSProperties}
                  disabled={!isLocalHost || roomActionBusy}
                  onClick={() => void handleApplyDifficultyToAllBots(d.id)}
                  title={isLocalHost ? d.description : '仅房主可调整机器人难度'}
                >
                  <span className="tier-dot" />
                  <strong>{d.shortLabel}</strong>
                </button>
              ))}
            </div>
            <span className="tier-bar-desc">{BOT_DIFFICULTY_MAP[selectedBotDiff].description}</span>
          </div>

          {roomNotice && <div className="chamber-toast">{roomNotice}</div>}

          {/* Left-Right Split Room Layout (matching pokemonAutoChess: Seats+Actions Left, Live Chat Right!) */}
          <div className="chamber-split-body">
            <div className="chamber-main-left">
              {/* 2×4 Illustrated Summoner Portrait Cards */}
              <div className="chamber-seat-grid">
            {seats.map((seat, idx) => {
              if (!seat) {
                return (
                  <button
                    key={`empty_${idx}`}
                    className="chamber-seat-card is-empty"
                    disabled={!isLocalHost || roomActionBusy}
                    onClick={() => void handleAddBotAtSeat(idx)}
                  >
                    <span className="seat-corner-idx">#{idx + 1}</span>
                    <div className="summon-rune-wrap">
                      <SummonPlusSvg size={42} />
                    </div>
                    <span className="summon-label">
                      {isLocalHost
                        ? `召唤 ${BOT_DIFFICULTY_MAP[selectedBotDiff].shortLabel} AI`
                        : '等待玩家入座'}
                    </span>
                  </button>
                );
              }

              const rInfo = eloToRank(seat.elo);
              const splash = seat.isHuman && seat.avatarId
                ? getPlayerAvatar(seat.avatarId).imageUrl
                : getSeatSplashUrl(idx, seat.id);
              const diffMeta = !seat.isHuman ? BOT_DIFFICULTY_MAP[seat.botDifficulty ?? 'novice'] : null;

              return (
                <div
                  key={seat.id}
                  className={`chamber-seat-card is-filled ${seat.isHost ? 'is-host' : ''} ${seat.ready ? 'is-ready' : ''}`}
                  style={{ '--seat-accent': seat.avatarColor } as React.CSSProperties}
                >
                  <img className="seat-splash-bg" src={splash} alt={seat.name} />
                  <div className="seat-splash-vignette" />

                  <div className="seat-card-top">
                    <span className={`seat-role-pill ${seat.isHost ? 'host' : ''}`}>
                      {seat.isHost ? (
                        <><GameIcon name="crown" size={11} /> 房主</>
                      ) : seat.isHuman ? (
                        <><GameIcon name="user" size={11} /> {seat.accountId === account.id ? '队友 · 你' : '队友'}</>
                      ) : (
                        `#${idx + 1} AI`
                      )}
                    </span>
                    <div className="seat-top-right">
                      {diffMeta && (
                        <button
                          className={`seat-diff-badge diff-${diffMeta.id}`}
                          style={{ borderColor: diffMeta.badgeColor, color: diffMeta.badgeColor }}
                          disabled={!isLocalHost || roomActionBusy}
                          onClick={() => void handleCycleBotDifficulty(idx)}
                          title={isLocalHost ? '点击切换该机器人的强度等级（新手→大师→王者→地狱）' : '仅房主可切换 AI 难度'}
                        >
                          {diffMeta.shortLabel} {isLocalHost ? '↻' : ''}
                        </button>
                      )}
                      {isLocalHost && !seat.isHost && (
                        <button
                          className="seat-kick-btn"
                          onClick={() => void handleRemoveSeat(idx)}
                          title="移出座位"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="seat-card-bottom">
                    <div className="seat-identity-row">
                      <RankCrestSvg color={rInfo.color} size={28} />
                      <div className="seat-name-stack">
                        <div className="seat-player-name">{seat.name}</div>
                        <div className="seat-player-tag">
                          {rInfo.tierName} {rInfo.division} · {seat.styleTag}
                        </div>
                      </div>
                    </div>
                    {seat.isHuman && seat.inMatch && roomActiveMatchId ? (
                      <div className="seat-inmatch-row">
                        <div className="seat-ready-bar in-match">
                          <GameIcon name="sword" size={11} /> 游戏中
                          {seat.matchHp !== undefined && (
                            <> · <GameIcon name="heart" size={10} color="#ff6b8b" />{seat.matchHp}</>
                          )}
                          {seat.matchStageLabel ? ` · ${seat.matchStageLabel}` : ''}
                        </div>
                        {onSpectateFriend && seat.accountId !== effectiveSelfId && (
                          <button
                            type="button"
                            className="seat-spectate-btn"
                            onClick={() =>
                              onSpectateFriend(roomActiveMatchId, seat.accountId || seat.id, seat.name)
                            }
                            title={`进入 ${seat.name} 的实时 3D 战场观战`}
                          >
                            <GameIcon name="eye" size={11} /> 观战
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className={`seat-ready-bar ${seat.ready ? 'ready' : 'waiting'}`}>
                        <GameIcon name={seat.ready ? 'check' : 'clock'} size={11} />
                        <span>{seat.ready ? '已就绪' : '待准备'}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
              </div>

              {/* Chamber Bottom Action Dock (NEVER covered by chat!) */}
              <div className="chamber-footer">
            <div className="chamber-left-btns">
              {isLocalHost ? (
                <>
                  <button
                    className="chamber-bot-btn"
                    onClick={() => void handleFillAllBots()}
                    disabled={filledCount >= 8 || Boolean(activeTicketId) || roomActionBusy || anyTeammateInMatch}
                  >
                    <GameIcon name="bolt" size={13} color="#ffd866" />
                    <span>
                      一键补齐{BOT_DIFFICULTY_MAP[selectedBotDiff].shortLabel} AI{' '}
                      {filledCount < 8 ? `(+${8 - filledCount})` : ''}
                    </span>
                  </button>
                  {canPartyQueue && !anyTeammateInMatch && (
                    <button
                      className="chamber-party-mm-btn"
                      disabled={queueBusy}
                      onClick={() => void handleStartPartyMatchmaking()}
                      title="不补机器人，直接以当前房间内所有真人玩家进入全服 8 人匹配队列"
                    >
                      <GameIcon name="globe" size={13} color="#72f2ff" />
                      <span>全服组队匹配 ({humanSeats.length}人进队列)</span>
                    </button>
                  )}
                </>
              ) : (
                <div className="chamber-guest-hint">
                  {anyTeammateInMatch
                    ? '房内仍有队友正在对局中 · 可点击队友卡片「观战」实时围观，待全员结束即可开下一局'
                    : `已连线同房（真人 ${humanSeats.length} 人）· 请点击右侧「准备」，等待房主开启对局`}
                </div>
              )}
            </div>

            <div className="chamber-start-group">
              <button
                className={`chamber-ready-btn ${localReady ? 'is-ready' : ''}`}
                disabled={roomActionBusy || anyTeammateInMatch}
                onClick={() => void handleToggleHostReady()}
              >
                <GameIcon name={anyTeammateInMatch ? 'clock' : localReady ? 'check' : 'sparkles'} size={13} />
                <span>{anyTeammateInMatch ? '等待队友' : localReady ? '已准备' : '点击准备'}</span>
              </button>
              {isLocalHost && (
                <button
                  className={`chamber-launch-btn ${allReady ? 'is-armed' : ''}`}
                  onClick={() => void handleHostStart()}
                  disabled={!allReady || roomActionBusy}
                  title={
                    anyTeammateInMatch
                      ? '房内仍有队友正在对局中，请等待其结束本局或点击观战'
                      : filledCount < 8
                        ? '全员真人就绪后直接开局（空位将自动补齐所选难度 AI）'
                        : '全员就绪，立即开启 8 人同局对局！'
                  }
                >
                  <span className="fl-play-sheen" />
                  <PlaySwordsSvg size={18} />
                  <span>
                    {anyTeammateInMatch
                      ? '队友游戏中…'
                      : filledCount < 8
                        ? `开始对局 (+${8 - filledCount}AI)`
                        : '开始对局'}
                  </span>
                </button>
              )}
            </div>
          </div>
            </div>

            {/* Right Dedicated Room Chat Column (pokemonAutoChess Side-by-Side Style) */}
            <aside className="chamber-room-chat-right">
              <LobbyChatDock
                channel={roomCode ? `room_${roomCode}` : 'room_local'}
                title={roomCode ? `房间聊天 · ${roomCode}` : '房间聊天'}
                inline
              />
            </aside>
          </div>
        </div>

        {/* Room Friend Invite Picker + Friends/Contacts Modal + Incoming Invite Toast */}
        <RoomFriendInviteModal
          open={roomInviteModalOpen}
          roomCode={roomCode || ''}
          roomName={roomName}
          friends={socialState.friends}
          onOpenContacts={() => {
            setSocialTab('contacts');
            setSocialOpen(true);
          }}
          onClose={() => setRoomInviteModalOpen(false)}
        />
        <SocialFriendsModal
          open={socialOpen}
          initialTab={socialTab}
          account={account}
          socialState={socialState}
          activeRoomCode={roomCode}
          activeRoomName={roomName}
          onRefreshSocial={refreshSocialState}
          onAcceptRoomInvite={handleJoinInvitedRoom}
          onSpectateFriend={onSpectateFriend}
          onClose={() => setSocialOpen(false)}
        />
        <IncomingRoomInviteToast
          invite={socialState.incomingRoomInvites[0] ?? null}
          onAccept={handleAcceptFloatingInvite}
          onReject={handleRejectFloatingInvite}
        />

        {/* Dramatic Animated SVG Hextech Compass 3-2-1 Countdown */}
        {startCountdown !== null && (
          <div className="hextech-countdown-overlay">
            <div className="hextech-countdown-core">
              <HextechCompassSvg size={250} />
              <div key={startCountdown} className="hextech-countdown-wave" />
              <div className="hextech-countdown-inner">
                <div className="hextech-countdown-label">CONVERGENCE</div>
                <div key={`n_${startCountdown}`} className="hextech-countdown-num">
                  {startCountdown}
                </div>
              </div>
            </div>
          </div>
        )}
        <ViralShareModal
          open={viralShareOpen}
          onClose={() => setViralShareOpen(false)}
          account={account}
          roomCode={roomCode || undefined}
          onAccountUpdated={onAccountUpdated}
        />
      </div>
    );
  }

  // === SCREEN 3: EPIC 8-PLAYER SPLASH PORTRAIT LOADING SCREEN ===
  const activeSeats = seats.filter((s): s is RoomSeatSpec => s !== null);
  const avgPercent = Math.round(
    loadingPercents.reduce((sum, v) => sum + v, 0) / Math.max(1, loadingPercents.length),
  );

  const LL_SPLASH_CARDS = [
    { img: '/assets/images/ll-cards/ll-river.jpg', name: '星穹河灵', tag: '' },
    { img: '/assets/images/ll-cards/ll-fox.jpg', name: '九尾星狐', tag: '限定' },
    { img: '/assets/images/ll-cards/ll-dragon.jpg', name: '霓虹星龙', tag: '史诗' },
    { img: '/assets/images/ll-cards/ll-monkey.jpg', name: '齐天大圣 · 小小悟空', tag: '传说' },
    { img: '/assets/images/ll-cards/ll-blade.jpg', name: '赤影剑灵 · 小小永恩', tag: '限定' },
    { img: '/assets/images/ll-cards/ll-moon.jpg', name: '海月神灵 · 小小佛耶戈', tag: '限定' },
    { img: '/assets/images/ll-cards/ll-blossom.jpg', name: '莲华温泉 · 小小琴灵·素音', tag: '限定' },
    { img: '/assets/images/ll-cards/ll-mech.jpg', name: '星穹机甲 · 企鹅骑士', tag: '史诗' },
  ];

  return (
    <div className="fantasy-loading-screen is-tft-4x2">
      <div className="loading-portrait-grid is-tft-4x2-grid">
        {activeSeats.slice(0, 8).map((seat, idx) => {
          const pct = loadingPercents[idx] ?? 0;
          const rInfo = eloToRank(seat.elo);
          const cardArt = LL_SPLASH_CARDS[idx % LL_SPLASH_CARDS.length];
          const avatarUrl = seat.isHuman && seat.avatarId
            ? getPlayerAvatar(seat.avatarId).imageUrl
            : cardArt.img;
          return (
            <div
              key={seat.id}
              className={`lp-tft-card ${seat.isHuman ? 'is-human' : ''} ${pct >= 100 ? 'is-done' : ''}`}
            >
              <img className="lp-tft-art" src={cardArt.img} alt={cardArt.name} />
              <div className="lp-tft-vignette" />
              {cardArt.tag && <span className="lp-tft-tag">{cardArt.tag}</span>}

              <div className="lp-tft-footer">
                <div className="lp-tft-ll-name">{cardArt.name}</div>
                <div className="lp-tft-star">★</div>
                <div className="lp-tft-avatar-row">
                  <span className="lp-tft-rank-crest" title={`${rInfo.tierName} ${rInfo.division}`}>
                    <RankCrestSvg color={rInfo.color} size={20} />
                  </span>
                  <div className="lp-tft-avatar-ring" style={{ borderColor: rInfo.color }}>
                    <img src={avatarUrl} alt={seat.name} />
                  </div>
                </div>
                <div className="lp-tft-player-name">{seat.name}</div>
              </div>
              <div className="lp-tft-card-prog">
                <div className="lp-tft-card-prog-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Full-width Official TFT Bottom Progress Strip */}
      <div className="loading-tft-bottom-bar">
        <div className="ltbb-track">
          <div className="ltbb-fill" style={{ width: `${avgPercent}%` }} />
        </div>
        <span className="ltbb-pct">{avgPercent}%</span>
      </div>
      {loadingStuckAt100 && (
        <div className="loading-stuck-actions">
          <button
            type="button"
            className="sv-btn-gold"
            onClick={() => {
              if (!loadingFinishedRef.current) {
                loadingFinishedRef.current = true;
                onLoadingCompleteRef.current();
              }
            }}
          >
            ⚡ 立即进入战局
          </button>
          <button
            type="button"
            className="sv-btn-outline"
            onClick={() => {
              loadingFinishedRef.current = true;
              onReturnToLobby();
            }}
          >
            🏠 返回大厅
          </button>
        </div>
      )}
    </div>
  );
}
