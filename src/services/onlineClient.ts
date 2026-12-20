import * as Colyseus from 'colyseus.js';
import type { BotDifficulty } from '../shared/core/botBrain';
import { calculatePlacementEloDelta, eloToRank, type RankTierInfo } from '../shared/core/rankSystem';
import { DEFAULT_AVATAR_ID } from '../shared/data/avatars';
import type { GachaPityState, OwnedLegendEntry, PackDropItem } from '../shared/data/littleLegends';
import type { VipTierId } from '../shared/data/liveOpsCatalog';

export interface PlayerMatchHistoryEntry {
  id: string;
  playedAt: string;
  placement: number;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  mode: 'ranked' | 'normal' | 'double_joy';
  topComp: string[];
}

export interface PlayerAccount {
  id: string;
  username: string;
  email?: string;
  phone?: string;
  phoneVerified?: boolean;
  displayName: string;
  role?: 'player' | 'gm' | 'admin';
  status?: 'active' | 'muted' | 'banned';
  isGuest: boolean;
  avatarId?: string;
  avatarColor: string;
  customAvatarUrl?: string;
  renameCount?: number;
  renameCards?: number;
  littleLegendId?: string;
  littleLegendStar?: 1 | 2 | 3;
  elo: number;
  peakElo?: number;
  rank: RankTierInfo;
  gems?: number;
  vouchers?: number;
  shards?: number;
  summonPacks?: number;
  goldCoins?: number;
  ownedLegends?: Record<string, OwnedLegendEntry>;
  gachaPity?: GachaPityState;
  vipActive?: boolean;
  vipExpiresAt?: string;
  vipDaysLeft?: number;
  canClaimVipDaily?: boolean;
  svipActive?: boolean;
  svipExpiresAt?: string;
  svipDaysLeft?: number;
  canClaimSvipDaily?: boolean;
  canClaimVipSignInToday?: boolean;
  ownedSkins?: string[];
  equippedSkins?: Record<string, string>;
  ownedArenas?: string[];
  equippedArenaId?: string;
  firstTopUpClaimed?: boolean;
  totalUsdtRecharged?: number;
  ownedCosmetics?: string[];
  equippedFrameId?: string | null;
  questProgress?: Record<string, number>;
  claimedQuests?: string[];
  signInStreak?: number;
  lastSignInDate?: string;
  canSignInToday?: boolean;
  unlockedTitles?: string[];
  equippedTitleId?: string;
  unreadMailCount?: number;
  mailbox?: MailMessageDto[];
  gamesPlayed: number;
  wins: number;
  top4: number;
  history?: PlayerMatchHistoryEntry[];
}

export interface RechargeOrderDto {
  id: string;
  tierId: string;
  walletAddress: string;
  baseUsdt: number;
  suffixMilli: number;
  exactUsdt: number;
  rateSnapshot: number;
  expectedVouchers: number;
  bonusVouchers: number;
  status: 'pending' | 'paid' | 'expired' | 'cancelled';
  txId?: string;
  creditedVouchers?: number;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
}

export interface BillingInfoDto {
  usdtToVouchersRate: number;
  firstTopUpDoubleEnabled: boolean;
  channelReady: boolean;
  orders: RechargeOrderDto[];
}

export interface MailMessageDto {
  id: string;
  title: string;
  body: string;
  senderName: string;
  rewardGems: number;
  rewardGold: number;
  rewardVouchers?: number;
  rewardShards?: number;
  rewardPacks?: number;
  rewardLegendId?: string;
  claimed: boolean;
  sentAt: string;
}

export interface ReferralMilestoneDto {
  targetCount: number;
  label: string;
  rewardGems: number;
  rewardGold: number;
  rewardTitleId?: string;
}

export interface ReferralSummaryDto {
  inviteCode: string;
  shareUrl: string;
  invitedCount: number;
  invitedUsers: Array<{ id: string; displayName: string; rankTitle: string; joinedAt: string }>;
  referredByName: string | null;
  claimedMilestones: number[];
  milestones: ReferralMilestoneDto[];
  newbieReward: { gems: number; gold: number };
  inviterPerJoinReward: { gems: number; gold: number };
}

export interface LiveOpsPublicConfig {
  announcementEnabled: boolean;
  announcementText: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowBoardCameraOrbit: boolean;
  keepCombatCorpses: boolean;
  seasonTitle: string;
  patchVersion: string;
  updatedAt: string;
}

export interface SocialUserDto {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarColor: string;
  littleLegendId?: string;
  elo: number;
  rank: RankTierInfo;
  online: boolean;
}

export interface FriendEntryDto extends SocialUserDto {
  unreadCount: number;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  inMatchId?: string | null;
  inMatchStage?: string | null;
}

export interface ContactDirectoryDto extends SocialUserDto {
  relation: 'friend' | 'outgoing_pending' | 'incoming_pending' | 'none';
}

export interface FriendRequestDto {
  id: string;
  fromId: string;
  toId: string;
  peer: SocialUserDto;
  status: 'pending' | 'accepted' | 'rejected';
  source: 'contacts' | 'post_match';
  createdAt: string;
}

export interface DirectMessageDto {
  id: string;
  pairKey: string;
  fromId: string;
  toId: string;
  text: string;
  sentAt: string;
  read: boolean;
}

export interface RoomInviteDto {
  id: string;
  fromId: string;
  toId: string;
  fromUser: SocialUserDto;
  roomId: string;
  roomName: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface SocialStateDto {
  friends: FriendEntryDto[];
  incomingFriendRequests: FriendRequestDto[];
  outgoingFriendRequests: FriendRequestDto[];
  incomingRoomInvites: RoomInviteDto[];
  totalUnreadDm: number;
  pendingRequestCount: number;
  pendingInviteCount: number;
}

export interface ChatMessageDto {
  id: string;
  channel: string;
  accountId: string;
  senderName: string;
  senderRank: string;
  avatarColor: string;
  text: string;
  sentAt: string;
}

export interface PrepRoomMember {
  id: string;
  accountId?: string;
  name: string;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  ready: boolean;
  elo: number;
  avatarId?: string;
  avatarColor: string;
}

export interface QueueMemberPayload {
  accountId: string;
  name: string;
  elo: number;
  avatarColor: string;
  avatarId: string;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
}

export interface MatchmakingStatus {
  ticketId: string;
  status: 'queuing' | 'ready_check' | 'matched' | 'cancelled';
  mode: 'ranked' | 'normal' | 'double_joy';
  queuedPlayersInMode: number;
  targetPlayers: number;
  partySize: number;
  waitSeconds: number;
  readyCheck?: {
    matchId: string;
    acceptedCount: number;
    totalHumans: number;
    secondsRemaining: number;
    hasAccepted: boolean;
  };
  botFillProposal?: {
    proposalId: string;
    proposerAccountId: string;
    proposerName: string;
    botDifficulty: BotDifficulty;
    totalHumans: number;
    botCount: number;
    acceptedCount: number;
    secondsRemaining: number;
    hasAccepted: boolean;
  };
  proposalNotice?: {
    id: string;
    text: string;
  };
  matched?: {
    gameRoomId: string;
    mode: 'ranked' | 'normal' | 'double_joy';
    roster: QueueMemberPayload[];
  };
}

export interface AuthoritativeRoomSeatDto {
  seatIndex: number;
  id: string;
  accountId: string;
  name: string;
  isHuman: boolean;
  isHost: boolean;
  ready: boolean;
  avatarId: string;
  avatarColor: string;
  littleLegendId?: string;
  elo: number;
  styleTag: string;
  botDifficulty?: BotDifficulty;
  inMatch?: boolean;
  matchHp?: number;
  matchStageLabel?: string;
}

export interface AuthoritativeRoomDto {
  roomCode: string;
  roomName: string;
  mode: 'ranked' | 'normal' | 'double_joy';
  hostAccountId: string;
  selectedBotDifficulty: BotDifficulty;
  seats: Array<AuthoritativeRoomSeatDto | null>;
  status: 'waiting' | 'matched';
  partyTicketId: string;
  matchId: string | null;
}

export interface LiveMatchBoardUnitDto {
  configId: string;
  star: 1 | 2 | 3;
  hex: { col: number; row: number };
  items: string[];
}

export interface LiveMatchPlayerDto {
  accountId: string;
  name: string;
  isHuman: boolean;
  avatarId: string;
  avatarColor: string;
  elo: number;
  botDifficulty?: BotDifficulty;
  hp: number;
  level: number;
  xp?: number;
  gold: number;
  streak: number;
  alive: boolean;
  surrendered?: boolean;
  placement: number;
  roundIndex: number;
  board: LiveMatchBoardUnitDto[];
  bench?: LiveMatchBenchUnitDto[];
  itemInventory?: string[];
  ownedAugments?: string[];
  magneticRemovers?: number;
  itemReforgers?: number;
  championDuplicators?: number;
  lesserDuplicators?: number;
  liveCombatUnits?: LiveMatchCombatUnitDto[];
  liveCombatRound?: number;
  liveCombatResult?: LiveMatchCombatResultDto;
  littleLegendId?: string;
  littleLegendPos?: { x: number; z: number };
  viewingBoardId?: string;
  groundOrbs?: Array<{ tier: 'white' | 'blue' | 'gold' | 'champion'; x: number; z: number }>;
  connected: boolean;
  readyForMatch?: boolean;
  loadProgress?: number;
  lastEmote?: { text: string; seq: number; at: number };
}

export interface ActiveSessionStateDto {
  activeMatch: LiveMatchSyncResponseDto | null;
  activeMatchmaking: MatchmakingStatus | null;
  activeRoom: AuthoritativeRoomDto | null;
  serverTime: number;
}

export interface LiveMatchBenchUnitDto {
  configId: string;
  star: 1 | 2 | 3;
  benchSlot: number;
  items: string[];
}

export interface LiveMatchCombatResultDto {
  roundIndex: number;
  winnerTeam: 'player' | 'enemy';
  damageToLoser: number;
  survivingAllies: number;
  survivingEnemies: number;
}

export interface LiveMatchCombatUnitDto {
  uid: string;
  configId: string;
  team: 'player' | 'enemy';
  star: 1 | 2 | 3;
  x: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  alive: boolean;
  anim: string;
  items: string[];
  isBoss?: boolean;
  bossScale?: number;
  bossTitle?: string;
}

export interface LiveMatchBattleReportDto {
  roundIndex: number;
  opponentId: string | null;
  won: boolean;
  survivingAllies: number;
  survivingEnemies: number;
  damageDealtToOpponent: number;
  damageTakenBySelf: number;
  isDraw?: boolean;
}

export interface LiveMatchRoundOutcomeDto {
  roundIndex: number;
  opponentId: string | null;
  won: boolean;
  damageToOpponent: number;
  damageToSelf: number;
}

export interface LiveMatchClockDto {
  authoritative: boolean;
  humanCount: number;
  roundIndex: number;
  phase: 'loading' | 'prep' | 'combat' | 'transition';
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseRemainingMs: number;
  phaseMaxSeconds: number;
  finishedHumansCount: number;
  totalAliveHumans: number;
  matchFinished?: boolean;
}

export interface LiveMatchCombatSnapshotDto {
  roundIndex: number;
  seed: number;
  startedAt: number;
  blueId: string;
  redId: string;
  blueBoard: LiveMatchBoardUnitDto[];
  redBoard: LiveMatchBoardUnitDto[];
  blueAugments: string[];
  redAugments: string[];
  blueLevel: number;
  redLevel: number;
}

export interface LiveMatchCarouselSlotDto {
  slotIndex: number;
  configId: string;
  itemId: string;
  extraItemId?: string;
  claimedBy: string | null;
}

export interface CarouselPushPayloadDto {
  roundIndex: number;
  serverTime: number;
  startedAt: number;
  participants: Array<{
    id: string;
    x: number;
    z: number;
    released: boolean;
    claimedSlotIndex: number | null;
    littleLegendId?: string;
  }>;
  slots: LiveMatchCarouselSlotDto[];
}

export interface LiveMatchSyncResponseDto {
  matchId: string;
  mode?: 'ranked' | 'normal' | 'double_joy';
  matchSeed?: number;
  players: LiveMatchPlayerDto[];
  pairings: Record<string, string>;
  carouselSlots?: LiveMatchCarouselSlotDto[];
  ghostPairings?: Record<string, boolean>;
  possibleOpponents?: string[];
  poolRemaining?: Record<string, number>;
  clock?: LiveMatchClockDto;
  combatSnapshot?: LiveMatchCombatSnapshotDto;
  myOutcome?: LiveMatchRoundOutcomeDto;
  portalId?: string;
  portalVotes?: Record<string, string>;
  spectatorCount?: number;
  serverTime: number;
  matchEnded?: boolean;
}

export interface RoomSummary {
  roomId: string;
  roomName: string;
  mode: string;
  players: number;
  maxPlayers: number;
}

function resolveApiBase(): string {
  if (typeof window === 'undefined') return 'http://localhost:2567';
  const port = window.location.port;
  // Local Vite dev server runs on 5173/4173 while game backend runs on 2567
  if (port === '5173' || port === '4173') {
    return `${window.location.protocol}//${window.location.hostname}:2567`;
  }
  // Production domain (e.g. https://game.salinna001.top) proxies /api/ via same origin!
  return '';
}

function resolveWsBase(): string {
  if (typeof window === 'undefined') return 'ws://localhost:2567';
  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const port = window.location.port;
  if (port === '5173' || port === '4173') {
    return `${wsProto}//${window.location.hostname}:2567`;
  }
  return `${wsProto}//${window.location.host}`;
}

const API_BASE = resolveApiBase();
const WS_BASE = resolveWsBase();

const LS_ACCOUNT_KEY = 'tft3d_account_v1';
const LS_TOKEN_KEY = 'tft3d_token_v1';

export type NetworkQuality = 'good' | 'fair' | 'poor' | 'offline';

export interface NetworkHealthSnapshot {
  online: boolean;
  pingMs: number;
  quality: NetworkQuality;
  reconnecting: boolean;
}

/**
 * Resilient HTTP fetch with AbortController timeout + exponential backoff retry on transient
 * 5xx / mobile network drops so requests never hang indefinitely on flaky 4G/5G connections!
 */
async function fetchWithResilience(
  url: string,
  init?: RequestInit,
  timeoutMs = 8000,
  retries = 1,
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if (res.status >= 502 && res.status <= 504 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
  }
  throw lastErr ?? new Error('网络连接超时，请检查网络后重试');
}

function loadLocalAccount(): PlayerAccount {
  try {
    const raw = localStorage.getItem(LS_ACCOUNT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PlayerAccount;
      // Migrate legacy brand prefix cleanly
      const cleanName = parsed.displayName?.startsWith('星穹弈境弈士_')
        ? parsed.displayName.replace('星穹弈境弈士_', '金卜卜弈士_')
        : parsed.displayName;
      return {
        ...parsed,
        displayName: cleanName || '金卜卜弈士',
        avatarId: parsed.avatarId || DEFAULT_AVATAR_ID,
        rank: eloToRank(parsed.elo),
      };
    }
  } catch {
    // ignore
  }
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const acc: PlayerAccount = {
    id: `local_${suffix}`,
    username: `player_${suffix}`,
    email: `player_${suffix}@jinbubu.gg`,
    phone: '',
    phoneVerified: false,
    displayName: `金卜卜弈士_${suffix}`,
    role: 'player',
    status: 'active',
    isGuest: true,
    avatarId: DEFAULT_AVATAR_ID,
    avatarColor: '#4ce6ff',
    elo: 1200,
    rank: eloToRank(1200),
    gems: 1280,
    goldCoins: 6800,
    gamesPlayed: 0,
    wins: 0,
    top4: 0,
    history: [],
  };
  saveLocalAccount(acc);
  return acc;
}

function saveLocalAccount(acc: PlayerAccount): void {
  try {
    localStorage.setItem(LS_ACCOUNT_KEY, JSON.stringify(acc));
  } catch {
    // ignore
  }
}

export class OnlineClientService {
  private client = new Colyseus.Client(WS_BASE);
  private token: string = typeof window !== 'undefined' ? localStorage.getItem(LS_TOKEN_KEY) || '' : '';
  public account: PlayerAccount = loadLocalAccount();
  public serverOnline = true;
  public lastPingMs = 24;
  public reconnectingRoom = false;
  public activePrepRoom: Colyseus.Room | null = null;
  public activeGameRoom: Colyseus.Room | null = null;
  private intentionalLeave = false;
  private consecutiveHealthMisses = 0;
  // NTP-style Server Network Clock Offset (estimatedServerNow - Date.now())
  private serverClockOffsetMs = 0;
  private bestClockRttMs = Number.POSITIVE_INFINITY;
  private hasServerClockSample = false;
  private matchEventSource: EventSource | null = null;
  private matchEventSourceId: string | null = null;
  private matchPushRetryTimer: number | null = null;
  private matchPushRetryAttempt = 0;
  private matchPushOnPush: ((reason: string) => void) | null = null;
  private matchPushOnCarousel: ((payload: CarouselPushPayloadDto) => void) | null = null;
  private matchPushOnlineHandler: (() => void) | null = null;
  private recentPingSamples: number[] = [];

  private recordSmoothedPing(rawRtt: number): number {
    const clamped = Math.max(1, Math.min(2500, Math.round(rawRtt)));
    this.recentPingSamples.push(clamped);
    if (this.recentPingSamples.length > 5) this.recentPingSamples.shift();
    const sorted = [...this.recentPingSamples].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? clamped;
    this.lastPingMs = median;
    return median;
  }

  public getServerNow(): number {
    return Date.now() + this.serverClockOffsetMs;
  }

  public getLastRttMs(): number {
    return Math.round(Number.isFinite(this.bestClockRttMs) ? this.bestClockRttMs : this.lastPingMs);
  }

  public recordServerClockSample(clientSendMs: number, clientRecvMs: number, serverTimeMs: number): void {
    const rtt = Math.max(0, clientRecvMs - clientSendMs);
    const estimatedServerNow = serverTimeMs + rtt * 0.5;
    const sampleOffset = estimatedServerNow - clientRecvMs;
    if (!this.hasServerClockSample) {
      this.serverClockOffsetMs = sampleOffset;
      this.bestClockRttMs = rtt;
      this.hasServerClockSample = true;
      return;
    }
    // NTP min-RTT clock filter: lower-RTT samples carry higher weight, rejecting network spikes!
    if (rtt <= this.bestClockRttMs + 25) {
      this.bestClockRttMs = Math.min(this.bestClockRttMs, rtt);
      this.serverClockOffsetMs = this.serverClockOffsetMs * 0.65 + sampleOffset * 0.35;
    } else {
      this.bestClockRttMs = this.bestClockRttMs * 0.96 + rtt * 0.04;
      this.serverClockOffsetMs = this.serverClockOffsetMs * 0.92 + sampleOffset * 0.08;
    }
  }

  public async syncServerClock(samples = 3): Promise<number> {
    for (let i = 0; i < samples; i++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      try {
        const t0 = Date.now();
        const res = await fetch(`${API_BASE}/api/time?_t=${t0}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { serverTime?: number };
          if (typeof data.serverTime === 'number') {
            this.recordServerClockSample(t0, Date.now(), data.serverTime);
          }
        }
      } catch {
        // ignore transient sample miss on poor networks
      } finally {
        clearTimeout(timeout);
      }
    }
    return this.serverClockOffsetMs;
  }

  public subscribeMatchPush(
    matchId: string,
    onPush: (reason: string) => void,
    onCarousel?: (payload: CarouselPushPayloadDto) => void,
  ): void {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    if (this.matchEventSource && this.matchEventSourceId === matchId) {
      this.matchPushOnPush = onPush;
      this.matchPushOnCarousel = onCarousel ?? null;
      return;
    }
    this.unsubscribeMatchPush();
    this.matchEventSourceId = matchId;
    this.matchPushOnPush = onPush;
    this.matchPushOnCarousel = onCarousel ?? null;
    this.matchPushRetryAttempt = 0;

    const openStream = () => {
      if (this.matchEventSourceId !== matchId || !this.matchPushOnPush) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      try {
        const es = new EventSource(`${API_BASE}/api/matches/${encodeURIComponent(matchId)}/events`);
        this.matchEventSource = es;
        es.onopen = () => {
          this.matchPushRetryAttempt = 0;
        };
        es.addEventListener('match_push', (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data || '{}') as { reason?: string; serverTime?: number };
            this.matchPushOnPush?.(parsed.reason || 'push');
          } catch {
            this.matchPushOnPush?.('push');
          }
        });
        es.addEventListener('carousel_state', (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data || '{}') as CarouselPushPayloadDto;
            if (parsed && Array.isArray(parsed.participants)) {
              this.matchPushOnCarousel?.(parsed);
            }
          } catch {
            // ignore malformed frame
          }
        });
        es.onerror = () => {
          try {
            es.close();
          } catch {
            // ignore
          }
          if (this.matchEventSource === es) this.matchEventSource = null;
          if (this.matchEventSourceId !== matchId) return;
          // Exponential backoff + jitter (1.5s -> 3s -> 6s -> 12s max) for extreme poor networks!
          const delayMs = Math.min(12_000, 1500 * Math.pow(2, this.matchPushRetryAttempt)) + Math.floor(Math.random() * 600);
          this.matchPushRetryAttempt = Math.min(4, this.matchPushRetryAttempt + 1);
          if (this.matchPushRetryTimer !== null) window.clearTimeout(this.matchPushRetryTimer);
          this.matchPushRetryTimer = window.setTimeout(() => {
            this.matchPushRetryTimer = null;
            openStream();
          }, delayMs);
        };
      } catch {
        // Fallback gracefully to regular sync polling
      }
    };

    // Instant recovery when mobile/PC switches Wi-Fi <-> 5G or comes back online!
    this.matchPushOnlineHandler = () => {
      if (this.matchEventSourceId !== matchId) return;
      this.matchPushRetryAttempt = 0;
      if (this.matchPushRetryTimer !== null) {
        window.clearTimeout(this.matchPushRetryTimer);
        this.matchPushRetryTimer = null;
      }
      if (!this.matchEventSource) openStream();
      void this.syncServerClock(2);
      this.matchPushOnPush?.('network_online');
    };
    window.addEventListener('online', this.matchPushOnlineHandler);
    openStream();
  }

  public unsubscribeMatchPush(): void {
    if (this.matchPushRetryTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.matchPushRetryTimer);
      this.matchPushRetryTimer = null;
    }
    if (this.matchPushOnlineHandler && typeof window !== 'undefined') {
      window.removeEventListener('online', this.matchPushOnlineHandler);
      this.matchPushOnlineHandler = null;
    }
    if (this.matchEventSource) {
      try {
        this.matchEventSource.close();
      } catch {
        // ignore
      }
      this.matchEventSource = null;
    }
    this.matchEventSourceId = null;
    this.matchPushOnPush = null;
    this.matchPushOnCarousel = null;
    this.matchPushRetryAttempt = 0;
  }

  /**
   * Ultra-lightweight (<60B) non-blocking Carousel movement & atomic claim fast lane.
   * Never contends with full `/sync` lock; returns latest authoritative 8-player Carousel frame immediately!
   */
  public async sendCarouselInput(
    matchId: string,
    input: { x: number; z: number; claimSlot?: number },
  ): Promise<CarouselPushPayloadDto | null> {
    if (!this.token || !matchId) return null;
    try {
      const res = await fetchWithResilience(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/carousel-input`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`,
          },
          body: JSON.stringify(input),
        },
        2200,
        0,
      );
      if (!res.ok) return null;
      const data = (await res.json()) as { ok?: boolean; carousel?: CarouselPushPayloadDto };
      return data.ok && data.carousel ? data.carousel : null;
    } catch {
      return null;
    }
  }

  public async checkHealth(): Promise<boolean> {
    const info = await this.measureNetworkHealth();
    return info.online;
  }

  public async measureNetworkHealth(): Promise<NetworkHealthSnapshot> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.serverOnline = false;
      return { online: false, pingMs: 999, quality: 'offline', reconnecting: this.reconnectingRoom };
    }
    const t0 = performance.now();
    try {
      const res = await fetchWithResilience(`${API_BASE}/api/health?_t=${Date.now()}`, { cache: 'no-store' }, 7500, 1);
      const rtt = Math.max(1, Math.round(performance.now() - t0));
      if (res.ok) {
        try {
          const data = (await res.json()) as { buildVersion?: string };
          if (data?.buildVersion && typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
            const seenKey = 'jinbubu_seen_build_v1';
            const reloadedKey = 'jinbubu_reloaded_build_v1';
            const prevBuild = sessionStorage.getItem(seenKey);
            if (!prevBuild) {
              sessionStorage.setItem(seenKey, data.buildVersion);
            } else if (prevBuild !== data.buildVersion && sessionStorage.getItem(reloadedKey) !== data.buildVersion) {
              sessionStorage.setItem(seenKey, data.buildVersion);
              sessionStorage.setItem(reloadedKey, data.buildVersion);
              // Automatically refresh stale mobile/desktop tabs after a fresh server deploy so all players share 100% identical protocol!
              window.location.reload();
            }
          }
        } catch {
          // ignore JSON parse issues
        }
        this.consecutiveHealthMisses = 0;
        this.serverOnline = true;
        const smoothed = this.recordSmoothedPing(rtt);
        const quality: NetworkQuality = smoothed <= 110 ? 'good' : smoothed <= 240 ? 'fair' : 'poor';
        return { online: true, pingMs: smoothed, quality, reconnecting: this.reconnectingRoom };
      }
    } catch {
      // transient miss
    }
    this.consecutiveHealthMisses++;
    if (this.consecutiveHealthMisses >= 2) {
      this.serverOnline = false;
      return { online: false, pingMs: 999, quality: 'offline', reconnecting: this.reconnectingRoom };
    }
    return {
      online: this.serverOnline,
      pingMs: this.lastPingMs,
      quality: this.serverOnline ? 'fair' : 'offline',
      reconnecting: this.reconnectingRoom,
    };
  }

  public async guestLogin(nickname?: string): Promise<PlayerAccount> {
    try {
      const res = await fetch(`${API_BASE}/api/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname }),
      });
      if (res.ok) {
        const data = (await res.json()) as { token: string; profile: PlayerAccount };
        this.token = data.token;
        this.account = data.profile;
        this.serverOnline = true;
        localStorage.setItem(LS_TOKEN_KEY, this.token);
        saveLocalAccount(this.account);
        return this.account;
      }
    } catch {
      // Fallback to local profile
    }
    if (nickname?.trim()) {
      this.account = { ...this.account, displayName: nickname.trim().slice(0, 16) };
      saveLocalAccount(this.account);
    }
    return this.account;
  }

  public async register(
    username: string,
    password: string,
    displayName?: string,
    email?: string,
  ): Promise<PlayerAccount> {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, displayName, email }),
    });
    const data = (await res.json()) as { token?: string; profile?: PlayerAccount; error?: string };
    if (!res.ok || !data.profile || !data.token) {
      throw new Error(data.error || '注册失败（请确认游戏服务已启动）');
    }
    this.token = data.token;
    this.account = data.profile;
    this.serverOnline = true;
    localStorage.setItem(LS_TOKEN_KEY, this.token);
    saveLocalAccount(this.account);
    return this.account;
  }

  public async login(identifier: string, password: string): Promise<PlayerAccount> {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, username: identifier, password }),
    });
    const data = (await res.json()) as { token?: string; profile?: PlayerAccount; error?: string };
    if (!res.ok || !data.profile || !data.token) {
      throw new Error(data.error || '登录失败');
    }
    this.token = data.token;
    this.account = data.profile;
    this.serverOnline = true;
    localStorage.setItem(LS_TOKEN_KEY, this.token);
    saveLocalAccount(this.account);
    return this.account;
  }

  public async requestPasswordReset(
    identifier: string,
  ): Promise<{ ok: boolean; maskedEmail: string; expiresInSeconds: number; devCode: string }> {
    const res = await fetch(`${API_BASE}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      maskedEmail?: string;
      expiresInSeconds?: number;
      devCode?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '找回密码请求失败');
    }
    return {
      ok: true,
      maskedEmail: data.maskedEmail || '***',
      expiresInSeconds: data.expiresInSeconds || 600,
      devCode: data.devCode || '',
    };
  }

  public async resetPassword(identifier: string, code: string, newPassword: string): Promise<void> {
    const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, code, newPassword }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '重置密码失败');
    }
  }

  public async updateProfile(patch: {
    displayName?: string;
    avatarId?: string;
    avatarColor?: string;
    customAvatarUrl?: string;
    phone?: string;
    littleLegendId?: string;
  }): Promise<PlayerAccount> {
    if (!this.token) {
      // Ensure guest gets a real backend session if server is online so profile persists
      await this.guestLogin(patch.displayName || this.account.displayName);
    }
    if (this.token) {
      const res = await fetch(`${API_BASE}/api/account/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { profile?: PlayerAccount; error?: string };
      if (!res.ok || !data.profile) {
        throw new Error(data.error || '更新个人资料失败');
      }
      this.account = data.profile;
      saveLocalAccount(this.account);
      return this.account;
    }

    // Offline fallback
    this.account = {
      ...this.account,
      displayName: patch.displayName?.trim() || this.account.displayName,
      avatarId: patch.avatarId || this.account.avatarId,
      avatarColor: patch.avatarColor || this.account.avatarColor,
      phone: patch.phone !== undefined ? patch.phone.trim() : this.account.phone,
      littleLegendId: patch.littleLegendId || this.account.littleLegendId,
    };
    saveLocalAccount(this.account);
    return this.account;
  }

  public async requestPhonePlaceholderCode(phone: string): Promise<{ message: string }> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    const res = await fetch(`${API_BASE}/api/account/phone-placeholder-code`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify({ phone }),
    });
    const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '手机号格式无效');
    }
    return { message: data.message || '短信验证码接口已预留' };
  }

  public async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    if (!this.token) throw new Error('请先登录正式账号');
    const res = await fetch(`${API_BASE}/api/account/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token}`,
      },
      body: JSON.stringify({ oldPassword, newPassword }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '修改密码失败');
    }
  }

  public async syncSession(): Promise<PlayerAccount | null> {
    if (!this.token) return null;
    try {
      const res = await fetchWithResilience(
        `${API_BASE}/api/auth/me?_t=${Date.now()}`,
        {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${this.token}` },
        },
        5500,
        1,
      );
      if (res.ok) {
        const data = (await res.json()) as { profile: PlayerAccount; token?: string };
        this.account = data.profile;
        if (data.token) {
          this.token = data.token;
          try {
            localStorage.setItem(LS_TOKEN_KEY, data.token);
          } catch {
            // ignore
          }
        }
        this.serverOnline = true;
        saveLocalAccount(this.account);
        return this.account;
      }
      if (res.status === 401) {
        // Token truly expired/invalid -> clear stale token (and auto-renew if guest) so client NEVER loops 401!
        this.token = '';
        try {
          localStorage.removeItem(LS_TOKEN_KEY);
        } catch {
          // ignore
        }
        if (this.account.isGuest) {
          return await this.guestLogin(this.account.displayName);
        }
      }
    } catch {
      // ignore offline
    }
    return null;
  }

  public logout(): PlayerAccount {
    this.token = '';
    try {
      localStorage.removeItem(LS_TOKEN_KEY);
      localStorage.removeItem(LS_ACCOUNT_KEY);
    } catch {
      // ignore
    }
    this.account = loadLocalAccount();
    return this.account;
  }

  public async fetchLeaderboard(): Promise<PlayerAccount[]> {
    try {
      const res = await fetch(`${API_BASE}/api/leaderboard`);
      if (res.ok) {
        const data = (await res.json()) as { leaderboard: PlayerAccount[] };
        this.serverOnline = true;
        return data.leaderboard;
      }
    } catch {
      // Fallback to local leaderboard preview
    }
    return [this.account];
  }

  public async recordRankedResult(
    placement: number,
    topComp: string[],
    mode: 'ranked' | 'normal' | 'double_joy' = 'ranked',
  ): Promise<{ account: PlayerAccount; eloDelta: number }> {
    try {
      if (this.token) {
        const res = await fetch(`${API_BASE}/api/match/record`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.token}`,
          },
          body: JSON.stringify({ placement, mode, topComp }),
        });
        if (res.ok) {
          const data = (await res.json()) as { profile: PlayerAccount; eloDelta: number };
          this.account = data.profile;
          saveLocalAccount(this.account);
          return { account: this.account, eloDelta: data.eloDelta };
        }
      }
    } catch {
      // Local fallback
    }
    const delta = calculatePlacementEloDelta(placement, this.account.elo, 1280);
    const nextElo = Math.max(0, this.account.elo + delta);
    this.account = {
      ...this.account,
      elo: nextElo,
      rank: eloToRank(nextElo),
      gamesPlayed: this.account.gamesPlayed + 1,
      wins: this.account.wins + (placement === 1 ? 1 : 0),
      top4: this.account.top4 + (placement <= 4 ? 1 : 0),
    };
    saveLocalAccount(this.account);
    return { account: this.account, eloDelta: delta };
  }

  // === MATCHMAKING APIs (SOLO & MULTI-PLAYER PARTY 8P FORMATION) ===

  public async getMatchmakingSummary(): Promise<{ ranked: number; normal: number; activePending: number }> {
    try {
      const res = await fetch(`${API_BASE}/api/matchmaking/summary`);
      if (res.ok) return (await res.json()) as { ranked: number; normal: number; activePending: number };
    } catch {
      // ignore
    }
    return { ranked: 0, normal: 0, activePending: 0 };
  }

  public async enqueueMatchmaking(
    mode: 'ranked' | 'normal' | 'double_joy',
    members?: QueueMemberPayload[],
    partyRoomId?: string,
  ): Promise<MatchmakingStatus> {
    // Ensure a real server account session exists BEFORE enqueueing so browser refresh recovers this exact ticket!
    await this.ensureAuthToken();
    const party: QueueMemberPayload[] =
      members && members.length > 0
        ? members
        : [
            {
              accountId: this.account.id,
              name: this.account.displayName,
              elo: this.account.elo,
              avatarColor: this.account.avatarColor || '#4ce6ff',
              avatarId: this.account.avatarId || DEFAULT_AVATAR_ID,
            },
          ];

    const res = await fetch(`${API_BASE}/api/matchmaking/enqueue`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, members: party, partyRoomId }),
    });
    const data = (await res.json()) as MatchmakingStatus & { error?: string; activeMatchId?: string };
    if (!res.ok) {
      const err = new Error(data.error || '进入匹配队列失败') as Error & { activeMatchId?: string };
      if (data.activeMatchId) err.activeMatchId = data.activeMatchId;
      throw err;
    }
    return data;
  }

  public async pollMatchmakingStatus(ticketId: string): Promise<MatchmakingStatus> {
    const q = new URLSearchParams({ accountId: this.account.id, _t: String(Date.now()) });
    const res = await fetchWithResilience(
      `${API_BASE}/api/matchmaking/status/${encodeURIComponent(ticketId)}?${q.toString()}`,
      { cache: 'no-store' },
      6500,
      1,
    );
    return (await res.json()) as MatchmakingStatus;
  }

  public async cancelMatchmaking(ticketId: string): Promise<void> {
    try {
      await fetchWithResilience(
        `${API_BASE}/api/matchmaking/cancel`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticketId }),
        },
        5000,
        0,
      );
    } catch {
      // ignore
    }
  }

  public async respondReadyCheck(matchId: string, accept: boolean): Promise<{ ok: boolean; status: string }> {
    const res = await fetchWithResilience(
      `${API_BASE}/api/matchmaking/ready-check`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, accountId: this.account.id, accept }),
      },
      6500,
      1,
    );
    return (await res.json()) as { ok: boolean; status: string };
  }

  public async launchQueueWithBots(
    ticketId: string,
    botDifficulty: BotDifficulty = 'novice',
  ): Promise<MatchmakingStatus> {
    const res = await fetchWithResilience(
      `${API_BASE}/api/matchmaking/fill-bots`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId, botDifficulty, accountId: this.account.id }),
      },
      8000,
      1,
    );
    const data = (await res.json()) as MatchmakingStatus & { error?: string };
    if (!res.ok) throw new Error(data.error || '补齐机器人开局失败');
    return data;
  }

  public async respondBotFillProposal(
    proposalId: string,
    accept: boolean,
  ): Promise<{ ok: boolean; status: string; notice?: string }> {
    const res = await fetchWithResilience(
      `${API_BASE}/api/matchmaking/bot-fill/respond`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId, accountId: this.account.id, accept }),
      },
      6500,
      1,
    );
    return (await res.json()) as { ok: boolean; status: string; notice?: string };
  }

  // === COLYSEUS MULTI-PLAYER PREPARATION ROOM ===

  private bindPrepRoomHandlers(
    room: Colyseus.Room,
    onStateChange: (members: PrepRoomMember[], ownerId: string, roomId: string) => void,
    onMatchStarted: (gameRoomId: string) => void,
    onPartyTicketUpdated?: (ticketId: string) => void,
  ): void {
    const emitMembers = () => {
      const state = room.state as unknown as {
        ownerId: string;
        members?: Map<string, PrepRoomMember>;
      };
      const arr: PrepRoomMember[] = [];
      state?.members?.forEach((m) => {
        arr.push({
          id: m.id,
          accountId: m.accountId || m.id,
          name: m.name,
          isBot: m.isBot,
          botDifficulty: (m.botDifficulty as BotDifficulty) || 'novice',
          ready: m.ready,
          elo: m.elo,
          avatarId: m.avatarId || DEFAULT_AVATAR_ID,
          avatarColor: m.avatarColor,
        });
      });
      onStateChange(arr, state?.ownerId || '', room.roomId);
    };

    room.onStateChange(() => emitMembers());
    room.onMessage('PONG', (msg: { ts?: number }) => {
      if (msg?.ts) {
        this.lastPingMs = Math.max(1, Math.round(Date.now() - msg.ts));
      }
    });
    room.onMessage('PARTY_TICKET_UPDATED', (msg: { ticketId: string }) => {
      onPartyTicketUpdated?.(msg.ticketId || '');
    });
    room.onMessage('MATCH_CREATED', async (msg: { gameRoomId: string }) => {
      try {
        this.activeGameRoom = await this.client.joinById(msg.gameRoomId, {
          name: this.account.displayName,
          elo: this.account.elo,
        });
        this.bindGameRoomResilience(this.activeGameRoom);
      } catch {
        // Proceed into game even if ws room closes
      }
      onMatchStarted(msg.gameRoomId);
    });

    // Automatic Exponential-Backoff WebSocket Reconnection on unexpected network drop!
    const reconToken = room.reconnectionToken;
    room.onLeave(async (code) => {
      if (this.intentionalLeave || code === 1000 || !reconToken) return;
      this.reconnectingRoom = true;
      for (let attempt = 0; attempt < 4; attempt++) {
        await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
        if (this.intentionalLeave) break;
        try {
          const recovered = await this.client.reconnect(reconToken);
          this.activePrepRoom = recovered;
          this.reconnectingRoom = false;
          this.bindPrepRoomHandlers(recovered, onStateChange, onMatchStarted, onPartyTicketUpdated);
          return;
        } catch {
          // keep trying within server's 45s grace period
        }
      }
      this.reconnectingRoom = false;
    });
  }

  private bindGameRoomResilience(room: Colyseus.Room): void {
    const reconToken = room.reconnectionToken;
    room.onMessage('PONG', (msg: { ts?: number }) => {
      if (msg?.ts) this.lastPingMs = Math.max(1, Math.round(Date.now() - msg.ts));
    });
    room.onLeave(async (code) => {
      if (code === 1000 || !reconToken) return;
      this.reconnectingRoom = true;
      for (let attempt = 0; attempt < 5; attempt++) {
        await new Promise((r) => setTimeout(r, 1200 * Math.pow(2, attempt)));
        try {
          const recovered = await this.client.reconnect(reconToken);
          this.activeGameRoom = recovered;
          this.reconnectingRoom = false;
          this.bindGameRoomResilience(recovered);
          return;
        } catch {
          // retry within 60s GameRoom grace window
        }
      }
      this.reconnectingRoom = false;
    });
  }

  public sendGameEmote(emote: string): void {
    try {
      this.activeGameRoom?.send('EMOTE', { emote });
    } catch {
      // ignore if offline
    }
  }

  public async createOrJoinPrepRoom(
    roomName: string,
    mode: 'ranked' | 'normal' | 'double_joy',
    onStateChange: (members: PrepRoomMember[], ownerId: string, roomId: string) => void,
    onMatchStarted: (gameRoomId: string) => void,
    onPartyTicketUpdated?: (ticketId: string) => void,
  ): Promise<Colyseus.Room> {
    if (this.activePrepRoom) {
      await this.activePrepRoom.leave();
      this.activePrepRoom = null;
    }
    const room = await this.client.create('preparation', {
      roomName,
      mode,
      accountId: this.account.id,
      name: this.account.displayName,
      elo: this.account.elo,
      avatarId: this.account.avatarId || DEFAULT_AVATAR_ID,
      avatarColor: this.account.avatarColor,
    });
    this.activePrepRoom = room;
    this.bindPrepRoomHandlers(room, onStateChange, onMatchStarted, onPartyTicketUpdated);
    return room;
  }

  public async joinPrepRoomById(
    roomId: string,
    onStateChange: (members: PrepRoomMember[], ownerId: string, roomId: string) => void,
    onMatchStarted: (gameRoomId: string) => void,
    onPartyTicketUpdated?: (ticketId: string) => void,
  ): Promise<Colyseus.Room> {
    if (this.activePrepRoom) {
      await this.activePrepRoom.leave();
      this.activePrepRoom = null;
    }
    const room = await this.client.joinById(roomId, {
      accountId: this.account.id,
      name: this.account.displayName,
      elo: this.account.elo,
      avatarId: this.account.avatarId || DEFAULT_AVATAR_ID,
      avatarColor: this.account.avatarColor,
    });
    this.activePrepRoom = room;
    this.bindPrepRoomHandlers(room, onStateChange, onMatchStarted, onPartyTicketUpdated);
    return room;
  }

  public addPrepBot(difficulty: BotDifficulty = 'novice'): void {
    this.activePrepRoom?.send('ADD_BOT', { difficulty });
  }

  public fillPrepRoomWithBots(difficulty: BotDifficulty = 'novice'): void {
    this.activePrepRoom?.send('FILL_BOTS', { difficulty });
  }

  public setPrepBotDifficulty(botId: string, difficulty: BotDifficulty): void {
    this.activePrepRoom?.send('SET_BOT_DIFFICULTY', { botId, difficulty });
  }

  public removePrepBot(botId: string): void {
    this.activePrepRoom?.send('REMOVE_BOT', { botId });
  }

  public syncPartyTicket(ticketId: string): void {
    this.activePrepRoom?.send('SYNC_PARTY_TICKET', { ticketId });
  }

  public togglePrepReady(): void {
    this.activePrepRoom?.send('TOGGLE_READY');
  }

  public startPrepRoomMatch(difficulty: BotDifficulty = 'novice'): void {
    this.activePrepRoom?.send('START_MATCH', { difficulty });
  }

  public async leavePrepRoom(): Promise<void> {
    if (this.activePrepRoom) {
      this.intentionalLeave = true;
      try {
        await this.activePrepRoom.leave();
      } finally {
        this.activePrepRoom = null;
        this.intentionalLeave = false;
      }
    }
  }

  public async fetchLiveOpsConfig(): Promise<LiveOpsPublicConfig | null> {
    try {
      const res = await fetch(`${API_BASE}/api/liveops/config`);
      if (!res.ok) return null;
      const raw = (await res.json()) as {
        config?: Partial<LiveOpsPublicConfig> & { announcement?: string };
      } & Partial<LiveOpsPublicConfig> & { announcement?: string };
      const c = raw.config ?? raw;
      const text = c.announcementText ?? c.announcement ?? '';
      return {
        announcementEnabled: c.announcementEnabled ?? Boolean(text),
        announcementText: text,
        maintenanceMode: Boolean(c.maintenanceMode),
        maintenanceMessage: c.maintenanceMessage ?? '',
        allowBoardCameraOrbit: Boolean(c.allowBoardCameraOrbit),
        keepCombatCorpses: Boolean(c.keepCombatCorpses),
        seasonTitle: c.seasonTitle ?? 'S1 · 星穹弈境',
        patchVersion: c.patchVersion ?? 'v1.5.0',
        updatedAt: c.updatedAt ?? new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  public async fetchChatMessages(channel = 'lobby'): Promise<ChatMessageDto[]> {
    try {
      const res = await fetch(`${API_BASE}/api/chat/messages?channel=${encodeURIComponent(channel)}`);
      if (!res.ok) return [];
      const data = (await res.json()) as {
        messages?: Array<{
          id: string;
          channel: string;
          accountId: string;
          displayName?: string;
          senderName?: string;
          rankTier?: string;
          senderRank?: string;
          rankColor?: string;
          avatarColor?: string;
          text: string;
          timestamp?: string;
          sentAt?: string;
        }>;
      };
      return (data.messages ?? []).map((m) => ({
        id: m.id,
        channel: m.channel,
        accountId: m.accountId,
        senderName: m.senderName || m.displayName || '弈士',
        senderRank: m.senderRank || m.rankTier || '白银',
        avatarColor: m.avatarColor || m.rankColor || '#4ce6ff',
        text: m.text,
        sentAt: m.sentAt || m.timestamp || '',
      }));
    } catch {
      return [];
    }
  }

  public async sendChatMessage(text: string, channel = 'lobby'): Promise<ChatMessageDto> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    const res = await fetch(`${API_BASE}/api/chat/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify({ channel, text }),
    });
    const data = (await res.json()) as {
      message?: {
        id: string;
        channel: string;
        accountId: string;
        displayName?: string;
        senderName?: string;
        rankTier?: string;
        senderRank?: string;
        rankColor?: string;
        avatarColor?: string;
        text: string;
        timestamp?: string;
        sentAt?: string;
      };
      error?: string;
    };
    if (!res.ok || !data.message) {
      throw new Error(data.error || '发送失败');
    }
    const m = data.message;
    return {
      id: m.id,
      channel: m.channel,
      accountId: m.accountId,
      senderName: m.senderName || m.displayName || this.account.displayName,
      senderRank: m.senderRank || m.rankTier || this.account.rank.tierName,
      avatarColor: m.avatarColor || m.rankColor || this.account.avatarColor,
      text: m.text,
      sentAt: m.sentAt || m.timestamp || new Date().toISOString(),
    };
  }

  public async reportQuestProgress(questId: string, delta = 1): Promise<PlayerAccount | null> {
    // Also update local guest cache immediately
    const cur = this.account.questProgress?.[questId] ?? 0;
    this.account = {
      ...this.account,
      questProgress: { ...(this.account.questProgress ?? {}), [questId]: cur + delta },
    };
    saveLocalAccount(this.account);
    if (!this.token) return this.account;
    try {
      const res = await fetch(`${API_BASE}/api/quests/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: JSON.stringify({ questId, delta }),
      });
      if (res.ok) {
        const data = (await res.json()) as { profile?: PlayerAccount };
        if (data.profile) {
          this.account = data.profile;
          saveLocalAccount(this.account);
        }
      }
    } catch {
      // ignore offline
    }
    return this.account;
  }

  public async claimQuestReward(questId: string): Promise<PlayerAccount> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    const res = await fetch(`${API_BASE}/api/quests/claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify({ questId }),
    });
    const data = (await res.json()) as { profile?: PlayerAccount; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || '领取奖励失败');
    }
    this.account = data.profile;
    saveLocalAccount(this.account);
    return this.account;
  }

  public async purchaseShopItem(itemId: string): Promise<PlayerAccount> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    const res = await fetch(`${API_BASE}/api/shop/purchase`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify({ itemId }),
    });
    const data = (await res.json()) as { profile?: PlayerAccount; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || '购买失败');
    }
    this.account = data.profile;
    saveLocalAccount(this.account);
    return this.account;
  }

  public async claimDailySignIn(): Promise<{ account: PlayerAccount; dayClaimed: number }> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    const res = await fetch(`${API_BASE}/api/signin/claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
    });
    const data = (await res.json()) as { profile?: PlayerAccount; dayClaimed?: number; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || '签到失败');
    }
    this.account = data.profile;
    saveLocalAccount(this.account);
    return { account: this.account, dayClaimed: data.dayClaimed ?? 1 };
  }

  public async equipTitle(titleId: string): Promise<PlayerAccount> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    const res = await fetch(`${API_BASE}/api/titles/equip`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify({ titleId }),
    });
    const data = (await res.json()) as { profile?: PlayerAccount; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || '佩戴称号失败');
    }
    this.account = data.profile;
    saveLocalAccount(this.account);
    return this.account;
  }

  public async claimMail(mailId: string): Promise<PlayerAccount> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    const res = await fetch(`${API_BASE}/api/mail/claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify({ mailId }),
    });
    const data = (await res.json()) as { profile?: PlayerAccount; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || '领取邮件失败');
    }
    this.account = data.profile;
    saveLocalAccount(this.account);
    return this.account;
  }

  // === SOCIAL SYSTEM: FRIENDS, CONTACTS, 1-ON-1 PRIVATE CHAT & ROOM INVITES ===

  private async ensureAuthToken(): Promise<string> {
    if (!this.token) {
      await this.guestLogin(this.account.displayName);
    }
    return this.token;
  }

  public async fetchSocialState(): Promise<SocialStateDto> {
    const empty: SocialStateDto = {
      friends: [],
      incomingFriendRequests: [],
      outgoingFriendRequests: [],
      incomingRoomInvites: [],
      totalUnreadDm: 0,
      pendingRequestCount: 0,
      pendingInviteCount: 0,
    };
    try {
      const token = await this.ensureAuthToken();
      if (!token) return empty;
      const res = await fetch(`${API_BASE}/api/social/state`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return empty;
      return (await res.json()) as SocialStateDto;
    } catch {
      return empty;
    }
  }

  public async searchContacts(query = ''): Promise<ContactDirectoryDto[]> {
    const token = await this.ensureAuthToken();
    if (!token) return [];
    const res = await fetch(`${API_BASE}/api/social/contacts?q=${encodeURIComponent(query)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { contacts?: ContactDirectoryDto[] };
    return data.contacts ?? [];
  }

  public async sendFriendRequest(
    targetAccountId?: string,
    targetName?: string,
    source: 'contacts' | 'post_match' = 'contacts',
  ): Promise<{ ok: boolean; status: 'pending' | 'accepted' | 'already_friends'; target?: SocialUserDto }> {
    const token = await this.ensureAuthToken();
    const res = await fetch(`${API_BASE}/api/social/friends/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ targetAccountId, targetName, source }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      status?: 'pending' | 'accepted' | 'already_friends';
      target?: SocialUserDto;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '发送好友申请失败');
    }
    return { ok: true, status: data.status ?? 'pending', target: data.target };
  }

  public async respondFriendRequest(requestId: string, accept: boolean): Promise<void> {
    const token = await this.ensureAuthToken();
    const res = await fetch(`${API_BASE}/api/social/friends/respond`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ requestId, accept }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '处理好友申请失败');
    }
  }

  public async removeFriend(friendId: string): Promise<void> {
    const token = await this.ensureAuthToken();
    const res = await fetch(`${API_BASE}/api/social/friends/${encodeURIComponent(friendId)}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('移除好友失败');
  }

  public async fetchDirectMessages(friendId: string): Promise<DirectMessageDto[]> {
    const token = await this.ensureAuthToken();
    if (!token) return [];
    const res = await fetch(`${API_BASE}/api/social/dm/${encodeURIComponent(friendId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { messages?: DirectMessageDto[] };
    return data.messages ?? [];
  }

  public async sendDirectMessage(friendId: string, text: string): Promise<DirectMessageDto> {
    const token = await this.ensureAuthToken();
    const res = await fetch(`${API_BASE}/api/social/dm/${encodeURIComponent(friendId)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ text }),
    });
    const data = (await res.json()) as { message?: DirectMessageDto; error?: string };
    if (!res.ok || !data.message) {
      throw new Error(data.error || '发送私聊失败');
    }
    return data.message;
  }

  public async sendRoomInvite(targetAccountId: string, roomId: string, roomName: string): Promise<void> {
    const token = await this.ensureAuthToken();
    const res = await fetch(`${API_BASE}/api/social/room-invite`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ targetAccountId, roomId, roomName }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '发送房间邀请失败');
    }
  }

  public async respondRoomInvite(inviteId: string, accept: boolean): Promise<RoomInviteDto> {
    const token = await this.ensureAuthToken();
    const res = await fetch(`${API_BASE}/api/social/room-invite/respond`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ inviteId, accept }),
    });
    const data = (await res.json()) as { ok?: boolean; invite?: RoomInviteDto; error?: string };
    if (!res.ok || !data.ok || !data.invite) {
      throw new Error(data.error || '处理房间邀请失败');
    }
    return data.invite;
  }

  // === AUTHORITATIVE 8-PLAYER MULTIPLAYER ROOM & LIVE MATCH SYNC ===

  public async createMultiplayerRoom(
    roomName?: string,
    mode: 'ranked' | 'normal' | 'double_joy' = 'ranked',
  ): Promise<AuthoritativeRoomDto> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/create`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ roomName, mode }),
      },
      8000,
      1,
    );
    const data = (await res.json()) as { room?: AuthoritativeRoomDto; error?: string };
    if (!res.ok || !data.room) throw new Error(data.error || '创建房间失败');
    return data.room;
  }

  public async joinMultiplayerRoom(roomCode: string): Promise<AuthoritativeRoomDto> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/join`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ roomCode: roomCode.trim().toUpperCase() }),
      },
      8000,
      1,
    );
    const data = (await res.json()) as { room?: AuthoritativeRoomDto; error?: string };
    if (!res.ok || !data.room) throw new Error(data.error || '加入房间失败');
    return data.room;
  }

  public async fetchMyActiveRoom(): Promise<AuthoritativeRoomDto | null> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/my/active?_t=${Date.now()}`,
      {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
      6500,
      0,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { room?: AuthoritativeRoomDto | null };
    return data.room ?? null;
  }

  public async fetchMultiplayerRoom(roomCode: string): Promise<AuthoritativeRoomDto | null> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}?_t=${Date.now()}`,
      {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      },
      6500,
      0,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { room?: AuthoritativeRoomDto };
    return data.room ?? null;
  }

  public async toggleMultiplayerRoomReady(roomCode: string): Promise<AuthoritativeRoomDto> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}/ready`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      7000,
      1,
    );
    const data = (await res.json()) as { room?: AuthoritativeRoomDto; error?: string };
    if (!res.ok || !data.room) throw new Error(data.error || '切换准备状态失败');
    return data.room;
  }

  public async updateMultiplayerRoomSettings(
    roomCode: string,
    patch: {
      roomName?: string;
      botDifficulty?: BotDifficulty;
      partyTicketId?: string;
      mode?: 'ranked' | 'normal' | 'double_joy';
    },
  ): Promise<AuthoritativeRoomDto> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}/settings`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(patch),
      },
      7000,
      1,
    );
    const data = (await res.json()) as { room?: AuthoritativeRoomDto; error?: string };
    if (!res.ok || !data.room) throw new Error(data.error || '更新房间设置失败');
    return data.room;
  }

  public async mutateMultiplayerRoomBots(
    roomCode: string,
    payload: { action: 'add' | 'fill' | 'cycle' | 'remove'; seatIndex?: number; difficulty?: BotDifficulty },
  ): Promise<AuthoritativeRoomDto> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}/bots`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      },
      7000,
      1,
    );
    const data = (await res.json()) as { room?: AuthoritativeRoomDto; error?: string };
    if (!res.ok || !data.room) throw new Error(data.error || '更新座位失败');
    return data.room;
  }

  public async leaveMultiplayerRoom(roomCode: string): Promise<void> {
    try {
      const token = await this.ensureAuthToken();
      await fetchWithResilience(
        `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}/leave`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
        5000,
        0,
      );
    } catch {
      // ignore on exit
    }
  }

  public async startMultiplayerRoomMatch(roomCode: string): Promise<{ room: AuthoritativeRoomDto; matchId: string }> {
    const token = await this.ensureAuthToken();
    const res = await fetchWithResilience(
      `${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}/start`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
      8000,
      1,
    );
    const data = (await res.json()) as { room?: AuthoritativeRoomDto; matchId?: string; error?: string };
    if (!res.ok || !data.room || !data.matchId) throw new Error(data.error || '开启对局失败');
    return { room: data.room, matchId: data.matchId };
  }

  public async syncLiveMatch(
    matchId: string,
    payload: {
      hp?: number;
      level?: number;
      xp?: number;
      gold?: number;
      streak?: number;
      alive?: boolean;
      surrendered?: boolean;
      roundIndex?: number;
      board?: LiveMatchBoardUnitDto[];
      bench?: LiveMatchBenchUnitDto[];
      itemInventory?: string[];
      ownedAugments?: string[];
      magneticRemovers?: number;
      itemReforgers?: number;
      championDuplicators?: number;
  lesserDuplicators?: number;
      liveCombatUnits?: LiveMatchCombatUnitDto[];
      liveCombatRound?: number;
      liveCombatResult?: LiveMatchCombatResultDto;
      emote?: string;
      littleLegendId?: string;
      littleLegendPos?: { x: number; z: number };
      viewingBoardId?: string;
      groundOrbs?: Array<{ tier: 'white' | 'blue' | 'gold' | 'champion'; x: number; z: number }>;
      portalBonusHp?: number;
      healDelta?: number;
      battleReport?: LiveMatchBattleReportDto;
      readyForMatch?: boolean;
      loadProgress?: number;
      combatFinishedRound?: number;
      chosenPortalId?: string;
      carouselClaimSlot?: number;
    },
  ): Promise<LiveMatchSyncResponseDto | null> {
    try {
      const token = await this.ensureAuthToken();
      if (!token) return null;
      const sendMs = Date.now();
      const res = await fetchWithResilience(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/sync`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
        5500,
        0,
      );
      if (res.status === 404 || res.status === 410) {
        return {
          matchId,
          players: [],
          pairings: {},
          serverTime: Date.now(),
          matchEnded: true,
        };
      }
      if (res.status === 401) {
        await this.syncSession();
        if (this.token) {
          const retry = await fetchWithResilience(
            `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/sync`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${this.token}`,
              },
              body: JSON.stringify(payload),
            },
            5500,
            0,
          );
          if (retry.ok) {
            const retryData = (await retry.json()) as LiveMatchSyncResponseDto;
            if (typeof retryData.serverTime === 'number' && Number.isFinite(retryData.serverTime)) {
              this.recordServerClockSample(sendMs, Date.now(), retryData.serverTime);
            }
            return retryData;
          }
        }
        return null;
      }
      if (!res.ok) return null;
      const data = (await res.json()) as LiveMatchSyncResponseDto;
      if (typeof data.serverTime === 'number' && Number.isFinite(data.serverTime)) {
        this.recordServerClockSample(sendMs, Date.now(), data.serverTime);
      }
      return data;
    } catch {
      return null;
    }
  }

  public async fetchSpectateSnapshot(matchId: string): Promise<LiveMatchSyncResponseDto | null> {
    try {
      const token = await this.ensureAuthToken();
      if (!token) return null;
      const res = await fetchWithResilience(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/spectate?_t=${Date.now()}`,
        {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        },
        6000,
        0,
      );
      if (!res.ok) return null;
      return (await res.json()) as LiveMatchSyncResponseDto;
    } catch {
      return null;
    }
  }

  public async leaveSpectate(matchId: string): Promise<void> {
    try {
      const token = await this.ensureAuthToken();
      if (!token) return;
      await fetchWithResilience(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/spectate/leave`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
        4000,
        0,
      );
    } catch {
      // ignore
    }
  }

  public async surrenderOnlineMatch(matchId: string): Promise<void> {
    try {
      const token = await this.ensureAuthToken();
      if (!token) return;
      await fetchWithResilience(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/surrender`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
        5000,
        1,
      );
    } catch {
      // ignore
    }
  }

  public async fetchReferralSummary(): Promise<ReferralSummaryDto | null> {
    try {
      const token = await this.ensureAuthToken();
      if (!token) return null;
      const res = await fetchWithResilience(
        `${API_BASE}/api/referral/summary`,
        { headers: { Authorization: `Bearer ${token}` } },
        6000,
        1,
      );
      if (!res.ok) return null;
      return (await res.json()) as ReferralSummaryDto;
    } catch {
      return null;
    }
  }

  public async bindReferralCode(
    code: string,
  ): Promise<{ profile: PlayerAccount; inviterName: string; rewardGems: number; rewardGold: number }> {
    const token = await this.ensureAuthToken();
    if (!token) throw new Error('请先登录后再绑定邀请码');
    const res = await fetch(`${API_BASE}/api/referral/bind`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ code }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      profile?: PlayerAccount;
      inviterName?: string;
      rewardGems?: number;
      rewardGold?: number;
      error?: string;
    };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || '绑定邀请码失败');
    }
    this.account = data.profile;
    saveLocalAccount(this.account);
    return {
      profile: data.profile,
      inviterName: data.inviterName || '星穹弈士',
      rewardGems: data.rewardGems ?? 200,
      rewardGold: data.rewardGold ?? 800,
    };
  }

  public async claimReferralMilestone(targetCount: number): Promise<{ profile: PlayerAccount }> {
    const token = await this.ensureAuthToken();
    if (!token) throw new Error('请先登录');
    const res = await fetch(`${API_BASE}/api/referral/claim-milestone`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ targetCount }),
    });
    const data = (await res.json().catch(() => ({}))) as { profile?: PlayerAccount; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || '领取拉新奖励失败');
    }
    this.account = data.profile;
    saveLocalAccount(this.account);
    return { profile: data.profile };
  }

  public async fetchActiveSessionState(): Promise<ActiveSessionStateDto | null> {
    try {
      const token = await this.ensureAuthToken();
      if (!token) return null;
      const res = await fetchWithResilience(
        `${API_BASE}/api/session/active-state?_t=${Date.now()}`,
        {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        },
        6000,
        2,
      );
      if (!res.ok) return null;
      return (await res.json()) as ActiveSessionStateDto;
    } catch {
      return null;
    }
  }

  public async abandonLiveMatch(matchId: string): Promise<boolean> {
    try {
      const token = await this.ensureAuthToken();
      if (!token || !matchId) return false;
      const res = await fetchWithResilience(
        `${API_BASE}/api/matches/${encodeURIComponent(matchId)}/abandon`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
        5500,
        1,
      );
      return res.ok;
    } catch {
      return false;
    }
  }

  public submitMatchTelemetry(report: unknown): void {
    try {
      void fetchWithResilience(
        `${API_BASE}/api/analytics/match-telemetry`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
          },
          body: JSON.stringify(report),
        },
        7000,
        1,
      ).catch(() => {});
    } catch {
      // ignore telemetry network errors
    }
  }

  private telemetrySessionCount = 0;
  private telemetryLastSentMap = new Map<string, number>();
  private telemetryContext: {
    matchId?: string;
    roundLabel?: string;
    phase?: string;
  } = {};

  public setTelemetryContext(ctx: { matchId?: string; roundLabel?: string; phase?: string }): void {
    this.telemetryContext = { ...this.telemetryContext, ...ctx };
  }

  private captureCompactCanvasScreenshot(): string | undefined {
    try {
      if (typeof document === 'undefined') return undefined;
      const canvas = document.querySelector('canvas');
      if (!canvas || canvas.width === 0 || canvas.height === 0) return undefined;
      const targetW = Math.min(480, canvas.width);
      const targetH = Math.max(120, Math.round((canvas.height / canvas.width) * targetW));
      const off = document.createElement('canvas');
      off.width = targetW;
      off.height = targetH;
      const ctx = off.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(canvas, 0, 0, targetW, targetH);
      const dataUrl = off.toDataURL('image/jpeg', 0.55);
      // Safety cap: never upload oversized frames (>110 KB)
      return dataUrl.length <= 150_000 ? dataUrl : undefined;
    } catch {
      return undefined;
    }
  }

  public reportClientError(
    message: string,
    stack?: string,
    options?: {
      kind?: 'error' | 'rejection' | 'react' | 'webgl' | 'sync' | 'manual';
      includeScreenshot?: boolean;
    },
  ): Promise<boolean> {
    try {
      const kind = options?.kind ?? 'error';
      const now = Date.now();
      const fp = `${kind}:${String(message || '').slice(0, 80)}`;
      if (kind !== 'manual') {
        if (this.telemetrySessionCount >= 8) return Promise.resolve(false);
        const last = this.telemetryLastSentMap.get(fp) ?? 0;
        if (now - last < 45_000) return Promise.resolve(false);
        this.telemetrySessionCount++;
      }
      this.telemetryLastSentMap.set(fp, now);

      const screenshotDataUrl =
        options?.includeScreenshot !== false ? this.captureCompactCanvasScreenshot() : undefined;

      return fetch(`${API_BASE}/api/telemetry/client-error`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          message,
          stack,
          url: typeof window !== 'undefined' ? window.location.href : '',
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
          accountId: this.account?.id,
          playerName: this.account?.displayName,
          matchId: this.telemetryContext.matchId,
          roundLabel: this.telemetryContext.roundLabel,
          phase: this.telemetryContext.phase,
          screenshotDataUrl,
        }),
      })
        .then((r) => r.ok)
        .catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  // ==================== Little Legends Gacha, VIP/SVIP, Skins, CDK & TRC20 Billing ====================

  private async authedPost<T>(path: string, body: Record<string, unknown> = {}): Promise<T> {
    const resp = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = (await resp.json().catch(() => ({}))) as T & { error?: string; profile?: PlayerAccount };
    if (!resp.ok) throw new Error(data.error || `请求失败 (${resp.status})`);
    if (data.profile) {
      this.account = data.profile;
      saveLocalAccount(data.profile);
    }
    return data;
  }

  private async authedGet<T>(path: string): Promise<T> {
    const resp = await fetch(`${API_BASE}${path}`, {
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
    });
    const data = (await resp.json().catch(() => ({}))) as T & { error?: string; profile?: PlayerAccount };
    if (!resp.ok) throw new Error(data.error || `请求失败 (${resp.status})`);
    if (data.profile) {
      this.account = data.profile;
      saveLocalAccount(data.profile);
    }
    return data;
  }

  public openSummonPacks(count: number): Promise<{ profile: PlayerAccount; packsOpened: number; results: PackDropItem[][] }> {
    return this.authedPost('/api/legends/open-packs', { count });
  }

  public craftLittleLegend(speciesId: string): Promise<{ profile: PlayerAccount }> {
    return this.authedPost('/api/legends/craft', { speciesId });
  }

  public starUpLittleLegend(speciesId: string): Promise<{ profile: PlayerAccount }> {
    return this.authedPost('/api/legends/star-up', { speciesId });
  }

  public buySummonPackBundle(bundleId: string, quantity = 1): Promise<{ profile: PlayerAccount; packsAdded: number; totalCost: number }> {
    return this.authedPost('/api/shop/buy-packs', { bundleId, quantity });
  }

  public buyRenameCard(quantity = 1): Promise<{ profile: PlayerAccount; cardsAdded: number; totalCost: number }> {
    return this.authedPost('/api/shop/buy-rename-card', { quantity });
  }

  public activateVipPlan(planId: VipTierId): Promise<{ profile: PlayerAccount; planName: string }> {
    return this.authedPost('/api/vip/activate', { planId });
  }

  public claimDailyVipReward(planId: VipTierId): Promise<{ profile: PlayerAccount; vouchersGained: number; shardsGained: number }> {
    return this.authedPost('/api/vip/claim-daily', { planId });
  }

  public claimVipSignInBonus(): Promise<{ profile: PlayerAccount }> {
    return this.authedPost('/api/liveops/signin/vip-bonus', {});
  }

  public buyChampionSkin(skinId: string): Promise<{ profile: PlayerAccount }> {
    return this.authedPost('/api/skins/buy', { skinId });
  }

  public equipChampionSkin(championId: string, skinId: string | null): Promise<{ profile: PlayerAccount }> {
    return this.authedPost('/api/skins/equip', { championId, skinId });
  }

  public async buyArenaScene(arenaId: string): Promise<{ profile: PlayerAccount }> {
    const res = await this.authedPost<{ profile: PlayerAccount }>('/api/arenas/buy', { arenaId });
    if (res?.profile) {
      this.account = res.profile;
      saveLocalAccount(this.account);
      try {
        localStorage.setItem('jinbubu_equipped_arena', res.profile.equippedArenaId || arenaId);
      } catch {
        // ignore storage errors
      }
    }
    return res;
  }

  public async equipArenaScene(arenaId: string): Promise<{ profile: PlayerAccount }> {
    const res = await this.authedPost<{ profile: PlayerAccount }>('/api/arenas/equip', { arenaId });
    if (res?.profile) {
      this.account = res.profile;
      saveLocalAccount(this.account);
      try {
        localStorage.setItem('jinbubu_equipped_arena', res.profile.equippedArenaId || arenaId);
      } catch {
        // ignore storage errors
      }
    }
    return res;
  }

  public redeemCdk(code: string): Promise<{
    profile: PlayerAccount;
    cdk: { code: string; label: string; rewardVouchers: number; rewardGold: number; rewardShards: number; rewardPacks: number };
  }> {
    return this.authedPost('/api/cdk/redeem', { code });
  }

  public getBillingInfo(): Promise<BillingInfoDto> {
    return this.authedGet('/api/billing/info');
  }

  public createRechargeOrder(tierId?: string, customUsdt?: number): Promise<{ order: RechargeOrderDto }> {
    return this.authedPost('/api/billing/orders', { tierId, customUsdt });
  }

  public pollRechargeOrder(orderId: string): Promise<{ order: RechargeOrderDto; profile?: PlayerAccount }> {
    return this.authedGet(`/api/billing/orders/${encodeURIComponent(orderId)}`);
  }
}

export const onlineClient = new OnlineClientService();
