import crypto from 'node:crypto';
import {
  BOT_DIFFICULTY_MAP,
  BOT_PERSONALITIES,
  createInitialBots,
  estimateBotCombatPower,
  receiveBotCarouselDraft,
  runBotPrepTurn,
  settleBotRound,
  type BotDifficulty,
  type BotPlayerState,
} from '../src/shared/core/botBrain';
import {
  simulateAuthoritativeBotBattle,
  simulateAuthoritativeBotPveDuration,
} from '../src/shared/core/botCombatSim';
import { SharedChampionPool } from '../src/shared/core/shopSystem';
import { settleRoundEconomy } from '../src/shared/core/economySystem';
import { BUYABLE_CHAMPIONS, UNIT_CONFIG_MAP } from '../src/game/units';
import { computePlayerRoundDamage, POOL_BAG_SIZES } from '../src/shared/data/shopOdds';
import type { ItemId } from '../src/shared/data/items';
import { ITEM_DEFINITIONS } from '../src/shared/data/items';
import { STARLIGHT_PORTALS } from '../src/shared/data/liveOpsCatalog';
import { generateStageCarouselPlan } from '../src/shared/data/carouselPlan';
import { getStageRoundDef } from '../src/shared/data/stages';
import { createSeededRng, hashStringToSeed } from '../src/shared/core/deterministicRng';
import {
  createMatchmakingHistoryState,
  predictPossibleNextOpponents,
  recordMatchupsInHistory,
  selectOptimalMatchups,
  type MatchmakingHistoryState,
} from '../src/shared/core/pvpMatchmaking';

export interface RoomSeatRecord {
  seatIndex: number;
  id: string; // accountId for humans, botId for bots
  accountId: string;
  name: string;
  isHuman: boolean;
  isHost: boolean;
  ready: boolean;
  avatarId: string;
  avatarColor: string;
  elo: number;
  styleTag: string;
  botDifficulty?: BotDifficulty;
  lastHeartbeat: number;
  /** Persistent Squad Room (#7): true while this human teammate is still alive/fighting in room.matchId */
  inMatch?: boolean;
  matchHp?: number;
  matchStageLabel?: string;
}

export interface AuthoritativePrepRoom {
  roomCode: string;
  roomName: string;
  mode: 'ranked' | 'normal' | 'double_joy';
  hostAccountId: string;
  selectedBotDifficulty: BotDifficulty;
  seats: Array<RoomSeatRecord | null>; // Always length 8
  status: 'waiting' | 'matched';
  partyTicketId: string;
  matchId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface SerializedMatchBoardUnit {
  configId: string;
  star: 1 | 2 | 3;
  hex: { col: number; row: number };
  items: ItemId[];
}

export interface SerializedMatchBenchUnit {
  configId: string;
  star: 1 | 2 | 3;
  benchSlot: number;
  items: ItemId[];
}

export interface SerializedLiveCombatUnit {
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
  items: ItemId[];
  isBoss?: boolean;
  bossScale?: number;
  bossTitle?: string;
}

export type AuthoritativeMatchPhase = 'loading' | 'prep' | 'combat' | 'transition';

export interface LiveMatchClockDto {
  authoritative: boolean;
  humanCount: number;
  roundIndex: number;
  phase: AuthoritativeMatchPhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseRemainingMs: number;
  phaseMaxSeconds: number;
  finishedHumansCount: number;
  totalAliveHumans: number;
  matchFinished?: boolean;
}

export interface CombatPairSnapshot {
  roundIndex: number;
  seed: number;
  startedAt: number;
  blueId: string;
  redId: string;
  blueBoard: SerializedMatchBoardUnit[];
  redBoard: SerializedMatchBoardUnit[];
  blueAugments: string[];
  redAugments: string[];
  blueLevel: number;
  redLevel: number;
}

export interface BattleReportPayload {
  roundIndex: number;
  opponentId: string | null;
  won: boolean;
  survivingAllies: number;
  survivingEnemies: number;
  damageDealtToOpponent: number;
  damageTakenBySelf: number;
  isDraw?: boolean;
}

export interface AuthoritativeRoundOutcome {
  roundIndex: number;
  opponentId: string | null;
  won: boolean;
  damageToOpponent: number;
  damageToSelf: number;
}

export interface SerializedLiveCombatResult {
  roundIndex: number;
  winnerTeam: 'player' | 'enemy';
  damageToLoser: number;
  survivingAllies: number;
  survivingEnemies: number;
}

export interface LiveMatchPlayerState {
  accountId: string;
  name: string;
  isHuman: boolean;
  avatarId: string;
  avatarColor: string;
  elo: number;
  botDifficulty?: BotDifficulty;
  hp: number;
  level: number;
  xp: number;
  gold: number;
  streak: number;
  alive: boolean;
  surrendered: boolean;
  placement: number;
  roundIndex: number;
  board: SerializedMatchBoardUnit[];
  bench: SerializedMatchBenchUnit[];
  itemInventory: ItemId[];
  ownedAugments: string[];
  magneticRemovers: number;
  itemReforgers: number;
  championDuplicators: number;
  lesserDuplicators?: number;
  liveCombatUnits: SerializedLiveCombatUnit[];
  liveCombatRound: number;
  liveCombatResult?: SerializedLiveCombatResult;
  littleLegendId: string;
  littleLegendPos: { x: number; z: number };
  /** Authoritative board ID where this player's Little Legend is currently located (own accountId = home board) */
  viewingBoardId: string;
  groundOrbs: Array<{ tier: 'white' | 'blue' | 'gold' | 'champion'; x: number; z: number }>;
  portalBonusApplied: boolean;
  eliminatedRound: number | null;
  connected: boolean;
  readyForMatch: boolean;
  loadProgress: number;
  combatFinishedRound: number;
  lastHeartbeat: number;
  lastEmote?: { text: string; seq: number; at: number };
}

export interface AuthoritativeLiveMatch {
  matchId: string;
  mode: 'ranked' | 'normal' | 'double_joy';
  seed: number;
  createdAt: number;
  humanCount: number;
  roundIndex: number;
  phase: AuthoritativeMatchPhase;
  phaseStartedAt: number;
  phaseEndsAt: number;
  phaseMaxSeconds: number;
  botBattlesFinishAt: number;
  players: Map<string, LiveMatchPlayerState>;
  emoteSeq: number;
  /** Round-robin opponent pairings keyed by roundIndex -> (accountId -> opponentAccountId) */
  roundPairings: Map<number, Record<string, string>>;
  /** Per-round ghost flags keyed by roundIndex -> (accountId -> isFightingGhost) */
  roundGhostPairings: Map<number, Record<string, boolean>>;
  /** Authentic pokemonAutoChess PvP encounter count & recency matrix for fair 8-player rotation */
  matchmakingHistory: MatchmakingHistoryState;
  /** Last server timestamp when AI Bots walked toward & collected ground loot orbs */
  lastBotOrbTickAt?: number;
  /** Multi-human opening portal votes (accountId -> portalId) */
  portalVotes: Map<string, string>;
  /** Authoritative battle idempotency keys so each pair settles ONCE per round */
  settledBattleKeys: Set<string>;
  /** Pending non-canonical HvH reports waiting briefly for canonical host before settling */
  pendingHvhReports: Map<string, { reporterId: string; report: BattleReportPayload; at: number }>;
  /** Authoritative per-round outcomes keyed by `${roundIndex}:${accountId}` */
  roundOutcomes: Map<string, AuthoritativeRoundOutcome>;
  /** Shared server-authoritative AI bot simulation so ALL real humans see identical bot HP & boards */
  botPool?: SharedChampionPool;
  botStates?: Map<string, BotPlayerState>;
  /** Shared opening portal ID so all 2..8 real players in the same match play under identical rules */
  portalId?: string;
  /** Active spectators watching this match (accountId -> lastHeartbeat), modeled after pokemonAutoChess */
  spectators: Map<string, number>;
  /** Server-frozen deterministic combat snapshots keyed by roundIndex -> (accountId -> CombatPairSnapshot) */
  roundCombatSnapshots: Map<number, Record<string, CombatPairSnapshot>>;
  /** Authoritative multi-human Shared Carousel 9-slot draft pool keyed by roundIndex (#3) */
  roundCarouselSlots: Map<
    number,
    Array<{ slotIndex: number; configId: string; itemId: ItemId; extraItemId?: ItemId; claimedBy: string | null }>
  >;
  /** Real simulated Bot-vs-Bot & Bot-vs-PvE battles keyed by roundIndex so Bot fights NEVER cut off early! */
  roundScheduledBotBattles: Map<number, ScheduledBotBattle[]>;
  /** Authoritative 8-player (Human + Bot) live Shared Carousel runtime state keyed by roundIndex */
  roundCarouselRuntime: Map<number, CarouselRuntimeState>;
  /** True once <= 1 participant remains alive (server stops ticking finished matches cleanly) */
  finished?: boolean;
  finishedAt?: number;
}

export interface ScheduledBotBattle {
  key: string;
  kind: 'bvb' | 'bpve';
  botAId: string;
  botBId?: string;
  winnerId: string | null;
  isDraw?: boolean;
  damageToLoser: number;
  damageToA?: number;
  damageToB?: number;
  finishAt: number;
  settled: boolean;
}

export interface CarouselParticipantRuntime {
  accountId: string;
  isHuman: boolean;
  gateIndex: number;
  gatePos: { x: number; z: number };
  releaseAt: number;
  claimedSlotIndex: number | null;
  targetSlotIndex: number | null;
  postClaimedAt?: number;
  postDraftDelayMs?: number;
  postDraftTarget?: { x: number; z: number } | null;
  postDraftDone?: boolean;
}

export interface CarouselRuntimeState {
  roundIndex: number;
  startedAt: number;
  lastTickAt: number;
  lastPushAt: number;
  participants: Map<string, CarouselParticipantRuntime>;
}

export interface CarouselPushPayload {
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
  slots: Array<{
    slotIndex: number;
    configId: string;
    itemId: ItemId;
    extraItemId?: ItemId;
    claimedBy: string | null;
  }>;
}

function estimateSerializedBoardPower(board: SerializedMatchBoardUnit[]): number {
  let power = 0;
  for (const u of board) {
    const cost = UNIT_CONFIG_MAP[u.configId]?.cost ?? 1;
    const starMult = u.star === 3 ? 4.8 : u.star === 2 ? 2.15 : 1;
    power += (55 + cost * 38) * starMult + (u.items?.length ?? 0) * 42;
  }
  return power;
}

function grantServerAfkPassiveEconomy(pl: LiveMatchPlayerState, roundIndex: number, won: boolean): void {
  const roundDef = getStageRoundDef(roundIndex);
  const eco = {
    gold: pl.gold,
    level: Math.max(1, Math.min(10, pl.level)),
    xp: Math.max(0, pl.xp),
    streak: pl.streak,
  };
  settleRoundEconomy(eco, roundIndex, won, roundDef.kind === 'pvp');
  pl.gold = Math.max(0, Math.min(999, eco.gold));
  pl.level = Math.max(1, Math.min(10, eco.level));
  pl.xp = Math.max(0, eco.xp);
  pl.streak = eco.streak;
}

const ROOM_TTL_MS = 30 * 60 * 1000;
const MATCH_TTL_MS = 90 * 60 * 1000;
// Modeled after keldaanCommunity/pokemonAutoChess (ALLOWED_GAME_RECONNECTION_TIME & MAX_LOADING_TIME):
// Give humans generous reconnection grace (45s) and a strict 60s all-players-100% loading barrier!
const HUMAN_STALE_MS = 18_000;
const LOADING_GRACE_MS = 60_000;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function sanitizeText(raw: string, maxLen: number): string {
  return String(raw || '')
    .replace(/[<>]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Authoritative Server-Side 8-Player Room & Live Multiplayer Match Coordinator:
 * - Zero Colyseus protocol version mismatch issues; works reliably over HTTPS on desktop & mobile 4G/5G!
 * - Synchronizes all 8 Room seats (real humans + 4-tier AI bots), Ready checks, Host Migration,
 *   Party Matchmaking ticket broadcast, and simultaneous Match Launch across all real clients.
 * - Synchronizes live in-match Human Player state (HP, Level, Gold, Streak, Alive, Placement,
 *   REAL Live 3D Board Units/Stars/Items, Round-Robin PvP Pairings & Emotes) so 2..8 real players
 *   genuinely fight EACH OTHER's live boards in the exact same match!
 */
export class MultiplayerRoomStore {
  private rooms = new Map<string, AuthoritativePrepRoom>();
  private matches = new Map<string, AuthoritativeLiveMatch>();
  private cleanupTimer: ReturnType<typeof setInterval>;
  private matchTickTimer: ReturnType<typeof setInterval>;
  public onMatchPush?: (matchId: string, reason: string) => void;
  public onCarouselPush?: (matchId: string, payload: CarouselPushPayload) => void;

  constructor() {
    this.cleanupTimer = setInterval(() => this.pruneExpired(), 30_000);
    // 250ms authoritative tick drives real-time Carousel Bot movement + per-battle Bot combat settlements
    this.matchTickTimer = setInterval(() => this.tickAllLiveMatches(), 250);
  }

  public dispose(): void {
    clearInterval(this.cleanupTimer);
    clearInterval(this.matchTickTimer);
  }

  private tickAllLiveMatches(): void {
    const now = Date.now();
    for (const match of this.matches.values()) {
      if (!match.finished) {
        this.advanceMatchClock(match, now);
      }
    }
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (now - room.updatedAt > ROOM_TTL_MS) {
        this.rooms.delete(code);
      }
    }
    for (const [mid, match] of this.matches.entries()) {
      if (now - match.createdAt > MATCH_TTL_MS) {
        this.matches.delete(mid);
      }
    }
  }

  // ==================== 8-PLAYER PREPARATION ROOMS ====================

  public createRoom(
    host: { accountId: string; name: string; elo: number; avatarId?: string; avatarColor?: string },
    roomName?: string,
    mode: 'ranked' | 'normal' | 'double_joy' = 'ranked',
  ): AuthoritativePrepRoom {
    let code = generateRoomCode();
    while (this.rooms.has(code)) code = generateRoomCode();

    const now = Date.now();
    const cleanName = sanitizeText(roomName || `${host.name}的排位房`, 26) || `${host.name}的排位房`;
    const hostSeat: RoomSeatRecord = {
      seatIndex: 0,
      id: host.accountId,
      accountId: host.accountId,
      name: sanitizeText(host.name, 18) || '星穹弈士',
      isHuman: true,
      isHost: true,
      ready: false,
      avatarId: host.avatarId || 'av_ahri',
      avatarColor: host.avatarColor || '#4ce6ff',
      elo: host.elo || 1200,
      styleTag: '房主',
      lastHeartbeat: now,
    };

    const room: AuthoritativePrepRoom = {
      roomCode: code,
      roomName: cleanName,
      mode,
      hostAccountId: host.accountId,
      selectedBotDifficulty: 'novice',
      seats: [hostSeat, null, null, null, null, null, null, null],
      status: 'waiting',
      partyTicketId: '',
      matchId: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rooms.set(code, room);
    return room;
  }

  public normalizeCode(code: string): string {
    return String(code || '').trim().toUpperCase();
  }

  /**
   * Persistent Squad Room Lifecycle (#7):
   * Syncs live `inMatch` / `matchHp` / `matchStageLabel` from `room.matchId` onto each human seat.
   * When ALL humans in the room have finished (eliminated/surrendered/won), automatically unlocks
   * the exact same original room back to `waiting` so the whole squad can immediately play again!
   */
  public refreshRoomLiveMatchStatus(room: AuthoritativePrepRoom, now = Date.now()): AuthoritativePrepRoom {
    if (!room.matchId) {
      for (const s of room.seats) {
        if (!s) continue;
        s.inMatch = false;
        s.matchHp = undefined;
        s.matchStageLabel = undefined;
      }
      return room;
    }

    const match = this.matches.get(room.matchId);
    if (!match) {
      room.status = 'waiting';
      room.matchId = null;
      for (const s of room.seats) {
        if (!s) continue;
        s.inMatch = false;
        s.matchHp = undefined;
        s.matchStageLabel = undefined;
        if (s.isHuman) s.ready = false;
      }
      room.updatedAt = now;
      return room;
    }

    if (!match.finished) {
      this.advanceMatchClock(match, now);
    }

    const totalAliveInMatch = [...match.players.values()].filter((p) => p.alive).length;
    const stageLabel = getStageRoundDef(match.roundIndex).label;
    let anyHumanInMatch = false;

    for (const s of room.seats) {
      if (!s) continue;
      if (!s.isHuman) {
        s.inMatch = false;
        s.matchHp = undefined;
        s.matchStageLabel = undefined;
        continue;
      }
      const pl = match.players.get(s.accountId);
      const stillFighting = Boolean(pl && pl.alive && !pl.surrendered && totalAliveInMatch > 1);
      s.inMatch = stillFighting;
      s.matchHp = stillFighting ? pl!.hp : undefined;
      s.matchStageLabel = stillFighting ? stageLabel : undefined;
      if (stillFighting) anyHumanInMatch = true;
    }

    if (!anyHumanInMatch) {
      room.status = 'waiting';
      room.matchId = null;
      for (const s of room.seats) {
        if (s && s.isHuman) {
          s.ready = false;
          s.inMatch = false;
          s.matchHp = undefined;
          s.matchStageLabel = undefined;
        }
      }
      room.updatedAt = now;
    }
    return room;
  }

  public getRoom(roomCode: string, viewerAccountId?: string): AuthoritativePrepRoom | null {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) return null;
    if (viewerAccountId) {
      const seat = room.seats.find((s) => s && s.isHuman && s.accountId === viewerAccountId);
      if (seat) seat.lastHeartbeat = Date.now();
    }
    return this.refreshRoomLiveMatchStatus(room);
  }

  public joinRoom(
    roomCode: string,
    player: { accountId: string; name: string; elo: number; avatarId?: string; avatarColor?: string },
  ): AuthoritativePrepRoom {
    const code = this.normalizeCode(roomCode);
    const room = this.rooms.get(code);
    if (!room) {
      throw new Error(`房间「${code}」不存在或已解散，请确认房号是否正确`);
    }
    this.refreshRoomLiveMatchStatus(room);
    if (room.status === 'matched') {
      // Allow already-seated squad members to return cleanly to their original room!
      const already = room.seats.find((s) => s && s.accountId === player.accountId);
      if (already) {
        already.lastHeartbeat = Date.now();
        return room;
      }
      throw new Error('该房间对局已经开始，无法中途加入');
    }

    const now = Date.now();
    // Already in room -> refresh profile & heartbeat
    const existing = room.seats.find((s) => s && s.isHuman && s.accountId === player.accountId);
    if (existing) {
      existing.name = sanitizeText(player.name, 18) || existing.name;
      existing.elo = player.elo || existing.elo;
      existing.avatarId = player.avatarId || existing.avatarId;
      existing.avatarColor = player.avatarColor || existing.avatarColor;
      existing.lastHeartbeat = now;
      room.updatedAt = now;
      return room;
    }

    // Find first empty seat, OR displace a bot seat so a real friend can always join!
    let targetIdx = room.seats.findIndex((s) => s === null);
    if (targetIdx === -1) {
      targetIdx = room.seats.findIndex((s) => s !== null && !s.isHuman);
    }
    if (targetIdx === -1) {
      throw new Error('房间已满 8 位真人玩家');
    }

    const isHost = !room.hostAccountId || !room.seats.some((s) => s && s.isHuman && s.accountId === room.hostAccountId);
    if (isHost) room.hostAccountId = player.accountId;

    room.seats[targetIdx] = {
      seatIndex: targetIdx,
      id: player.accountId,
      accountId: player.accountId,
      name: sanitizeText(player.name, 18) || '星穹弈士',
      isHuman: true,
      isHost,
      ready: false,
      avatarId: player.avatarId || 'av_ahri',
      avatarColor: player.avatarColor || '#4ce6ff',
      elo: player.elo || 1200,
      styleTag: isHost ? '房主' : '队友',
      lastHeartbeat: now,
    };
    room.updatedAt = now;
    return room;
  }

  public toggleReady(roomCode: string, accountId: string): AuthoritativePrepRoom {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) throw new Error('房间不存在');
    const seat = room.seats.find((s) => s && s.isHuman && s.accountId === accountId);
    if (!seat) throw new Error('你不在该房间内');
    seat.ready = !seat.ready;
    seat.lastHeartbeat = Date.now();
    room.updatedAt = Date.now();
    return room;
  }

  public updateRoomSettings(
    roomCode: string,
    actorId: string,
    patch: {
      roomName?: string;
      botDifficulty?: BotDifficulty;
      partyTicketId?: string;
      mode?: 'ranked' | 'normal' | 'double_joy';
    },
  ): AuthoritativePrepRoom {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) throw new Error('房间不存在');
    if (room.hostAccountId !== actorId) throw new Error('仅房主可修改房间设置');
    if (patch.roomName !== undefined) {
      const clean = sanitizeText(patch.roomName, 26);
      if (clean) room.roomName = clean;
    }
    if (patch.mode === 'ranked' || patch.mode === 'normal' || patch.mode === 'double_joy') {
      const hasBots = room.seats.some((s) => s !== null && !s.isHuman);
      if (patch.mode === 'ranked' && hasBots) {
        throw new Error('房间包含 AI 机器人时不支持排位赛，请先移出 AI');
      }
      room.mode = patch.mode;
    }
    if (patch.botDifficulty && BOT_DIFFICULTY_MAP[patch.botDifficulty]) {
      room.selectedBotDifficulty = patch.botDifficulty;
      const meta = BOT_DIFFICULTY_MAP[patch.botDifficulty];
      room.seats.forEach((s, idx) => {
        if (s && !s.isHuman) {
          s.botDifficulty = patch.botDifficulty;
          s.elo = meta.eloBase + idx * 35;
          s.styleTag = `${meta.shortLabel} AI`;
        }
      });
    }
    if (patch.partyTicketId !== undefined) {
      room.partyTicketId = sanitizeText(patch.partyTicketId, 48);
    }
    room.updatedAt = Date.now();
    return room;
  }

  private buildBotSeat(room: AuthoritativePrepRoom, seatIdx: number, diff: BotDifficulty): RoomSeatRecord {
    const usedIds = new Set(room.seats.filter(Boolean).map((s) => s!.id));
    const p =
      BOT_PERSONALITIES.find((b) => !usedIds.has(b.id)) ??
      BOT_PERSONALITIES[seatIdx % BOT_PERSONALITIES.length];
    const diffMeta = BOT_DIFFICULTY_MAP[diff] ?? BOT_DIFFICULTY_MAP.novice;
    const bid = usedIds.has(p.id) ? `${p.id}_${seatIdx}` : p.id;
    return {
      seatIndex: seatIdx,
      id: bid,
      accountId: bid,
      name: p.name,
      isHuman: false,
      isHost: false,
      ready: true,
      avatarId: 'av_garen',
      avatarColor: p.avatarColor,
      elo: diffMeta.eloBase + seatIdx * 35,
      styleTag: `${diffMeta.shortLabel} AI`,
      botDifficulty: diff,
      lastHeartbeat: Date.now(),
    };
  }

  public addBotAtSeat(roomCode: string, actorId: string, seatIndex: number, diff?: BotDifficulty): AuthoritativePrepRoom {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) throw new Error('房间不存在');
    if (room.hostAccountId !== actorId) throw new Error('仅房主可召唤机器人');
    if (seatIndex < 0 || seatIndex >= 8) throw new Error('无效座位号');
    if (room.seats[seatIndex] !== null) return room;
    room.seats[seatIndex] = this.buildBotSeat(room, seatIndex, diff ?? room.selectedBotDifficulty);
    // Competitive Integrity: rooms with AI bots CANNOT run Ranked mode — auto-switch to Normal!
    if (room.mode === 'ranked') {
      room.mode = 'normal';
    }
    room.updatedAt = Date.now();
    return room;
  }

  public fillBots(roomCode: string, actorId: string, diff?: BotDifficulty): AuthoritativePrepRoom {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) throw new Error('房间不存在');
    if (room.hostAccountId !== actorId) throw new Error('仅房主可补齐机器人');
    if (room.mode === 'ranked') {
      room.mode = 'normal';
    }
    const useDiff = diff ?? room.selectedBotDifficulty;
    room.selectedBotDifficulty = useDiff;
    for (let i = 0; i < 8; i++) {
      if (!room.seats[i]) {
        room.seats[i] = this.buildBotSeat(room, i, useDiff);
      }
    }
    room.updatedAt = Date.now();
    return room;
  }

  public cycleBotDifficulty(roomCode: string, actorId: string, seatIndex: number): AuthoritativePrepRoom {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) throw new Error('房间不存在');
    if (room.hostAccountId !== actorId) throw new Error('仅房主可调整机器人难度');
    const target = room.seats[seatIndex];
    if (!target || target.isHuman) return room;
    const order: BotDifficulty[] = ['novice', 'master', 'challenger', 'hell'];
    const cur = order.indexOf(target.botDifficulty ?? 'novice');
    const nextDiff = order[(cur + 1) % order.length];
    const meta = BOT_DIFFICULTY_MAP[nextDiff];
    target.botDifficulty = nextDiff;
    target.elo = meta.eloBase + seatIndex * 35;
    target.styleTag = `${meta.shortLabel} AI`;
    room.updatedAt = Date.now();
    return room;
  }

  public removeSeat(roomCode: string, actorId: string, seatIndex: number): AuthoritativePrepRoom {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) throw new Error('房间不存在');
    if (room.hostAccountId !== actorId) throw new Error('仅房主可移出座位');
    const target = room.seats[seatIndex];
    if (!target || target.isHost) return room;
    room.seats[seatIndex] = null;
    room.updatedAt = Date.now();
    return room;
  }

  public leaveRoom(roomCode: string, accountId: string): AuthoritativePrepRoom | null {
    const code = this.normalizeCode(roomCode);
    const room = this.rooms.get(code);
    if (!room) return null;

    const idx = room.seats.findIndex((s) => s && s.isHuman && s.accountId === accountId);
    if (idx !== -1) {
      room.seats[idx] = null;
    }

    const remainingHumans = room.seats.filter((s): s is RoomSeatRecord => Boolean(s && s.isHuman));
    if (remainingHumans.length === 0) {
      this.rooms.delete(code);
      return null;
    }

    if (room.hostAccountId === accountId) {
      const nextHost = remainingHumans[0];
      room.hostAccountId = nextHost.accountId;
      nextHost.isHost = true;
      nextHost.styleTag = '房主';
    }
    room.updatedAt = Date.now();
    return room;
  }

  public startRoomMatch(roomCode: string, actorId: string): { room: AuthoritativePrepRoom; match: AuthoritativeLiveMatch } {
    const room = this.rooms.get(this.normalizeCode(roomCode));
    if (!room) throw new Error('房间不存在');
    if (room.hostAccountId !== actorId) throw new Error('仅房主可开启对局');
    this.refreshRoomLiveMatchStatus(room);
    if (room.seats.some((s) => s && s.isHuman && s.inMatch)) {
      throw new Error('房内仍有队友正在对局中，请等待其结束本局或点击队友头像观战');
    }

    const unreadyHumans = room.seats.filter((s) => s && s.isHuman && s.accountId !== room.hostAccountId && !s.ready);
    if (unreadyHumans.length > 0) {
      throw new Error(`还有玩家未准备：${unreadyHumans.map((h) => h!.name).join('、')}`);
    }

    // Auto-fill any empty seats with selected Bot difficulty if < 8
    for (let i = 0; i < 8; i++) {
      if (!room.seats[i]) {
        room.seats[i] = this.buildBotSeat(room, i, room.selectedBotDifficulty);
      }
    }

    const roster = room.seats.filter((s): s is RoomSeatRecord => s !== null);
    const match = this.createLiveMatch(
      room.mode,
      roster.map((s) => ({
        accountId: s.accountId,
        name: s.name,
        isHuman: s.isHuman,
        avatarId: s.avatarId,
        avatarColor: s.avatarColor,
        elo: s.elo,
        botDifficulty: s.botDifficulty,
      })),
    );

    room.status = 'matched';
    room.matchId = match.matchId;
    room.updatedAt = Date.now();
    this.refreshRoomLiveMatchStatus(room);
    return { room, match };
  }

  // ==================== AUTHORITATIVE LIVE MULTI-PLAYER MATCH ====================

  public createLiveMatch(
    mode: 'ranked' | 'normal' | 'double_joy',
    roster: Array<{
      accountId: string;
      name: string;
      isHuman: boolean;
      avatarId?: string;
      avatarColor?: string;
      elo: number;
      botDifficulty?: BotDifficulty;
    }>,
  ): AuthoritativeLiveMatch {
    const matchId = `match_${crypto.randomUUID().slice(0, 10)}`;
    const now = Date.now();
    const players = new Map<string, LiveMatchPlayerState>();

    const BEAST_IDS = ['jiuweihu', 'qinglong', 'baihu', 'zhuque', 'qilin', 'taotie', 'kunpeng', 'baize'];
    let humanCount = 0;
    const botSpecs: Array<{
      id: string;
      name: string;
      avatarColor: string;
      elo: number;
      difficulty: BotDifficulty;
    }> = [];

    roster.slice(0, 8).forEach((r, idx) => {
      if (r.isHuman) humanCount++;
      else {
        botSpecs.push({
          id: r.accountId,
          name: r.name,
          avatarColor: r.avatarColor || '#4ce6ff',
          elo: r.elo || 1200,
          difficulty: r.botDifficulty ?? 'novice',
        });
      }
      players.set(r.accountId, {
        accountId: r.accountId,
        name: r.name,
        isHuman: r.isHuman,
        avatarId: r.avatarId || 'av_ahri',
        avatarColor: r.avatarColor || '#4ce6ff',
        elo: r.elo || 1200,
        botDifficulty: r.botDifficulty,
        hp: 100,
        level: 1,
        xp: 0,
        gold: 3,
        streak: 0,
        alive: true,
        surrendered: false,
        placement: idx + 1,
        roundIndex: 0,
        board: [],
        bench: [],
        itemInventory: [],
        ownedAugments: [],
        magneticRemovers: 1,
        itemReforgers: 1,
        championDuplicators: 0,
        lesserDuplicators: 1,
        liveCombatUnits: [],
        liveCombatRound: -1,
        littleLegendId: BEAST_IDS[idx % BEAST_IDS.length],
        littleLegendPos: { x: -8.55, z: -7.15 },
        viewingBoardId: r.accountId,
        groundOrbs: [],
        portalBonusApplied: false,
        eliminatedRound: null,
        connected: true,
        readyForMatch: !r.isHuman,
        loadProgress: r.isHuman ? 0 : 100,
        combatFinishedRound: -1,
        lastHeartbeat: now,
      });
    });

    // EVERY online match (1-human + 7-bot AND 2..8 humans) is a real server-authoritative live game!
    // Server always simulates bots & advances wall-clock stages continuously — NEVER pauses like an offline game!
    let botPool: SharedChampionPool | undefined;
    let botStates: Map<string, BotPlayerState> | undefined;
    if (botSpecs.length > 0) {
      botPool = new SharedChampionPool(BUYABLE_CHAMPIONS);
      const created = createInitialBots(botPool, botSpecs);
      botStates = new Map();
      for (const bs of created) {
        botStates.set(bs.id, bs);
        const pl = players.get(bs.id);
        if (pl) {
          pl.level = bs.economy.level;
          pl.gold = bs.economy.gold;
          pl.board = bs.board.map((u) => ({
            configId: u.configId,
            star: u.star,
            hex: { col: u.hex.col, row: u.hex.row },
            items: [...u.items],
          }));
        }
      }
    }

    const match: AuthoritativeLiveMatch = {
      matchId,
      mode,
      seed: Math.floor(Math.random() * 1_000_000_000),
      createdAt: now,
      humanCount,
      roundIndex: 0,
      phase: 'loading',
      phaseStartedAt: now,
      phaseEndsAt: now + LOADING_GRACE_MS,
      phaseMaxSeconds: Math.round(LOADING_GRACE_MS / 1000),
      botBattlesFinishAt: 0,
      players,
      emoteSeq: 0,
      roundPairings: new Map(),
      roundGhostPairings: new Map(),
      matchmakingHistory: createMatchmakingHistoryState(),
      portalVotes: new Map(),
      settledBattleKeys: new Set(),
      pendingHvhReports: new Map(),
      roundOutcomes: new Map(),
      botPool,
      botStates,
      spectators: new Map(),
      roundCombatSnapshots: new Map(),
      roundCarouselSlots: new Map(),
      roundScheduledBotBattles: new Map(),
      roundCarouselRuntime: new Map(),
      finished: false,
    };
    this.matches.set(matchId, match);
    return match;
  }

  public getActiveMatchForAccount(accountId: string, nowOverride?: number): {
    matchId: string;
    roundIndex: number;
    stageLabel: string;
    humanCount: number;
    spectatorCount: number;
  } | null {
    const now = nowOverride ?? Date.now();
    for (const match of this.matches.values()) {
      const pl = match.players.get(accountId);
      if (!pl || !pl.isHuman || !pl.alive || pl.surrendered) continue;
      if (!match.finished) {
        this.advanceMatchClock(match, now);
      }
      if (match.finished || !pl.alive || pl.surrendered) continue;
      const aliveCount = [...match.players.values()].filter((p) => p.alive).length;
      if (aliveCount <= 1) continue;
      this.pruneSpectators(match, now);
      return {
        matchId: match.matchId,
        roundIndex: match.roundIndex,
        stageLabel: getStageRoundDef(match.roundIndex).label,
        humanCount: match.humanCount,
        spectatorCount: match.spectators.size,
      };
    }
    return null;
  }

  public hasOngoingMatch(accountId: string, nowOverride?: number): string | null {
    return this.getActiveMatchForAccount(accountId, nowOverride)?.matchId ?? null;
  }

  public getActiveRoomForAccount(accountId: string): AuthoritativePrepRoom | null {
    for (const room of this.rooms.values()) {
      if (room.seats.some((s) => s && s.isHuman && s.accountId === accountId)) {
        return this.refreshRoomLiveMatchStatus(room);
      }
    }
    return null;
  }

  public surrenderMatch(matchId: string, accountId: string): boolean {
    const match = this.matches.get(matchId);
    if (!match) return false;
    const pl = match.players.get(accountId);
    if (!pl) return false;
    pl.hp = 0;
    pl.alive = false;
    pl.surrendered = true;
    if (pl.eliminatedRound === null) pl.eliminatedRound = match.roundIndex;
    pl.combatFinishedRound = Math.max(pl.combatFinishedRound, match.roundIndex);
    this.advanceMatchClock(match, Date.now());
    return true;
  }

  /**
   * Returns the authoritative live match snapshot for automatic post-refresh reconnect.
   * Advances server time first so reconnecting ALWAYS lands on the TRUE current live round, HP & board!
   */
  public getActiveMatchSnapshotForAccount(
    accountId: string,
    nowOverride?: number,
  ): {
    matchId: string;
    mode: 'ranked' | 'normal' | 'double_joy';
    matchSeed: number;
    portalId?: string;
    players: LiveMatchPlayerState[];
    pairings: Record<string, string>;
    clock: LiveMatchClockDto;
    combatSnapshot?: CombatPairSnapshot;
    spectatorCount: number;
    serverTime: number;
  } | null {
    const now = nowOverride ?? Date.now();
    for (const match of this.matches.values()) {
      const pl = match.players.get(accountId);
      if (!pl || !pl.isHuman || !pl.alive || pl.surrendered) continue;
      if (!match.finished) {
        this.advanceMatchClock(match, now);
      }
      if (match.finished || !pl.alive || pl.surrendered) continue;
      const aliveCount = [...match.players.values()].filter((p) => p.alive).length;
      if (aliveCount <= 1) continue;

      pl.lastHeartbeat = now;
      pl.connected = true;
      const sorted = [...match.players.values()].sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (!a.alive && !b.alive) {
          const erDiff = (b.eliminatedRound ?? 0) - (a.eliminatedRound ?? 0);
          if (erDiff !== 0) return erDiff;
        }
        if (b.hp !== a.hp) return b.hp - a.hp;
        return a.accountId.localeCompare(b.accountId);
      });
      sorted.forEach((item, idx) => {
        item.placement = idx + 1;
      });
      const pairings = this.ensureRoundPairings(match, match.roundIndex);
      const aliveConnectedHumans = [...match.players.values()].filter(
        (item) => item.isHuman && item.alive && item.connected,
      );
      const finishedHumansCount = aliveConnectedHumans.filter(
        (item) => item.combatFinishedRound >= match.roundIndex,
      ).length;
      this.pruneSpectators(match, now);
      const combatSnapMap = match.roundCombatSnapshots.get(match.roundIndex);
      return {
        matchId: match.matchId,
        mode: match.mode,
        matchSeed: match.seed,
        portalId: match.portalId,
        players: sorted,
        pairings,
        clock: {
          authoritative: true,
          humanCount: match.humanCount,
          roundIndex: match.roundIndex,
          phase: match.phase,
          phaseStartedAt: match.phaseStartedAt,
          phaseEndsAt: match.phaseEndsAt,
          phaseRemainingMs: Math.max(0, match.phaseEndsAt - now),
          phaseMaxSeconds: match.phaseMaxSeconds,
          finishedHumansCount,
          totalAliveHumans: aliveConnectedHumans.length,
          matchFinished: Boolean(match.finished),
        },
        combatSnapshot: combatSnapMap?.[accountId],
        spectatorCount: match.spectators.size,
        serverTime: now,
      };
    }
    return null;
  }

  private pruneSpectators(match: AuthoritativeLiveMatch, now: number): void {
    for (const [sid, ts] of match.spectators.entries()) {
      if (now - ts > HUMAN_STALE_MS) {
        match.spectators.delete(sid);
      }
    }
  }

  public leaveSpectate(matchId: string, spectatorAccountId: string): void {
    const match = this.matches.get(matchId);
    if (!match) return;
    match.spectators.delete(spectatorAccountId);
  }

  public getSpectateSnapshot(
    matchId: string,
    spectatorAccountId: string,
    nowOverride?: number,
  ): {
    matchId: string;
    mode: 'ranked' | 'normal' | 'double_joy';
    matchSeed: number;
    players: LiveMatchPlayerState[];
    pairings: Record<string, string>;
    clock: LiveMatchClockDto;
    spectatorCount: number;
    serverTime: number;
  } {
    const match = this.matches.get(matchId);
    if (!match) {
      throw new Error('该对局已结束或不存在');
    }
    const now = nowOverride ?? Date.now();
    match.spectators.set(spectatorAccountId, now);
    this.pruneSpectators(match, now);
    this.advanceMatchClock(match, now);

    const sorted = [...match.players.values()].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (!a.alive && !b.alive) {
        return (b.eliminatedRound ?? 0) - (a.eliminatedRound ?? 0);
      }
      return b.hp - a.hp;
    });
    sorted.forEach((pl, idx) => {
      pl.placement = idx + 1;
    });

    const pairings = this.ensureRoundPairings(match, match.roundIndex);
    const aliveConnectedHumans = [...match.players.values()].filter(
      (pl) => pl.isHuman && pl.alive && pl.connected,
    );
    const finishedHumansCount = aliveConnectedHumans.filter(
      (pl) => pl.combatFinishedRound >= match.roundIndex,
    ).length;

    return {
      matchId: match.matchId,
      mode: match.mode,
      matchSeed: match.seed,
      players: sorted,
      pairings,
      clock: {
        authoritative: true,
        humanCount: match.humanCount,
        roundIndex: match.roundIndex,
        phase: match.phase,
        phaseStartedAt: match.phaseStartedAt,
        phaseEndsAt: match.phaseEndsAt,
        phaseRemainingMs: Math.max(0, match.phaseEndsAt - now),
        phaseMaxSeconds: match.phaseMaxSeconds,
        finishedHumansCount,
        totalAliveHumans: aliveConnectedHumans.length,
        matchFinished: Boolean(match.finished),
      },
      spectatorCount: match.spectators.size,
      serverTime: now,
    };
  }

  private syncServerBotsIntoPlayers(match: AuthoritativeLiveMatch): void {
    if (!match.botStates) return;
    for (const [botId, bs] of match.botStates.entries()) {
      const pl = match.players.get(botId);
      if (!pl) continue;
      bs.hp = pl.hp;
      bs.alive = pl.alive;
      pl.level = bs.economy.level;
      pl.gold = bs.economy.gold;
      pl.streak = bs.economy.streak;
      pl.board = bs.board.map((u) => ({
        configId: u.configId,
        star: u.star,
        hex: { col: u.hex.col, row: u.hex.row },
        items: [...u.items],
      }));
      pl.bench = (bs.bench ?? []).slice(0, 9).map((u, idx) => ({
        configId: u.configId,
        star: u.star,
        benchSlot: idx,
        items: [...(u.items ?? [])],
      }));
      // CRITICAL: Sync Bot's real itemInventory (including Carousel & PvE loot!) so scouting shows exact Bot items!
      pl.itemInventory = [...(bs.itemInventory ?? [])].slice(0, 20);
    }
  }

  private advanceServerBotsPrep(match: AuthoritativeLiveMatch, roundIndex: number): void {
    if (!match.botStates || !match.botPool) return;
    const roundDef = getStageRoundDef(roundIndex);
    const isPvp = roundDef.kind === 'pvp';
    for (const [botId, bs] of match.botStates.entries()) {
      const pl = match.players.get(botId);
      if (!pl || !pl.alive) continue;
      bs.hp = pl.hp;
      bs.alive = pl.alive;
      const mergeCopies: 2 | 3 = match.mode === 'double_joy' ? 2 : 3;
      runBotPrepTurn(bs, match.botPool, roundIndex, !isPvp, mergeCopies);
      // Drop realistic 3D ground orbs for Bots right after PvE stages so spectators see live loot orbs!
      const prevRound = roundIndex > 0 ? getStageRoundDef(roundIndex - 1) : null;
      if (prevRound?.kind === 'pve' && prevRound.orbDrops && prevRound.orbDrops.length > 0) {
        pl.groundOrbs = prevRound.orbDrops.slice(0, 3).map((tier, oi) => ({
          tier,
          x: -2.2 + oi * 2.1,
          z: -1.6 + ((oi % 2) * 1.4),
        }));
      } else {
        pl.groundOrbs = [];
      }
    }
    this.syncServerBotsIntoPlayers(match);
  }

  private settleServerBotsAndPendingBattles(match: AuthoritativeLiveMatch, roundIndex: number, now: number): void {
    const roundDef = getStageRoundDef(roundIndex);

    // 1. Flush any pending HvH battle reports that didn't get a canonical host report yet!
    for (const [hvhKey, pending] of [...match.pendingHvhReports.entries()]) {
      if (pending.report.roundIndex <= roundIndex) {
        const rep = match.players.get(pending.reporterId);
        if (rep) {
          this.finalizeHvhBattle(match, hvhKey, rep, pending.report);
        }
        match.pendingHvhReports.delete(hvhKey);
      }
    }

    // 1.5. Authoritative Server Auto-Settlement for ALL Unreported Alive Humans (AFK, disconnected, OR minimized/covered tab!):
    // Never skips a minimized/occluded human whose browser paused WebGL rendering — resolves their real board power
    // against their live opponent (Bot, Human, or PvE wave) so EVERY online match progresses truthfully in real time!
    const pairings = this.ensureRoundPairings(match, roundIndex);
    if (roundDef.kind === 'pve') {
      const pveThreshold =
        roundIndex === 0 ? 55 : roundIndex === 1 ? 110 : roundIndex === 2 ? 160 : roundDef.stageNumber * 125;
      for (const pl of match.players.values()) {
        if (!pl.isHuman || !pl.alive) continue;
        if (match.roundOutcomes.has(`${roundIndex}:${pl.accountId}`)) continue;
        const pveKey = `pve:${roundIndex}:${pl.accountId}`;
        if (match.settledBattleKeys.has(pveKey)) continue;
        match.settledBattleKeys.add(pveKey);
        const hPow = estimateSerializedBoardPower(pl.board);
        const won = pl.board.length > 0 && hPow >= pveThreshold;
        const dmg = won ? 0 : computePlayerRoundDamage(roundDef.stageNumber, 2, { isPve: true });
        if (dmg > 0) {
          pl.hp = Math.max(0, pl.hp - dmg);
          if (pl.hp <= 0) {
            pl.alive = false;
            pl.eliminatedRound = roundIndex;
          }
        }
        match.roundOutcomes.set(`${roundIndex}:${pl.accountId}`, {
          roundIndex,
          opponentId: null,
          won,
          damageToOpponent: 0,
          damageToSelf: dmg,
        });
      }
    } else if (roundDef.kind === 'pvp') {
      for (const pl of match.players.values()) {
        if (!pl.isHuman || !pl.alive) continue;
        if (match.roundOutcomes.has(`${roundIndex}:${pl.accountId}`)) continue;
        const oppId = pairings[pl.accountId];
        const opp = oppId ? match.players.get(oppId) : undefined;

        if (opp && !opp.isHuman) {
          const pvbKey = `pvb:${roundIndex}:${pl.accountId}:${opp.accountId}`;
          if (match.settledBattleKeys.has(pvbKey)) continue;
          match.settledBattleKeys.add(pvbKey);
          const bs = match.botStates?.get(opp.accountId);
          const humanPow = estimateSerializedBoardPower(pl.board);
          const botPow = bs ? estimateBotCombatPower(bs) : estimateSerializedBoardPower(opp.board);
          const variance = 0.92 + ((match.seed + roundIndex * 29 + pl.accountId.length) % 17) / 100;
          const humanWon = pl.board.length > 0 && humanPow * variance >= botPow;
          const survivingEst = Math.max(1, Math.min(5, Math.round(Math.abs(humanPow - botPow) / 180) + 2));
          const dmg = computePlayerRoundDamage(roundDef.stageNumber, survivingEst);
          if (humanWon) {
            if (opp.alive) {
              opp.hp = Math.max(0, opp.hp - dmg);
              if (opp.hp <= 0) {
                opp.alive = false;
                opp.eliminatedRound = roundIndex;
              }
            }
            if (bs) {
              settleBotRound(bs, roundIndex, false, dmg, true);
              opp.hp = bs.hp;
              opp.alive = bs.alive;
            }
            pl.streak = pl.streak >= 0 ? pl.streak + 1 : 1;
          } else {
            pl.hp = Math.max(0, pl.hp - dmg);
            pl.streak = pl.streak <= 0 ? pl.streak - 1 : -1;
            if (pl.hp <= 0) {
              pl.alive = false;
              pl.eliminatedRound = roundIndex;
            }
            if (bs) {
              settleBotRound(bs, roundIndex, true, 0, true);
            }
          }
          match.roundOutcomes.set(`${roundIndex}:${pl.accountId}`, {
            roundIndex,
            opponentId: opp.accountId,
            won: humanWon,
            damageToOpponent: humanWon ? dmg : 0,
            damageToSelf: humanWon ? 0 : dmg,
          });
          continue;
        }

        if (opp && opp.isHuman) {
          const pairSorted = [pl.accountId, opp.accountId].sort();
          const hvhKey = `hvh:${roundIndex}:${pairSorted.join('_')}`;
          if (match.settledBattleKeys.has(hvhKey)) continue;
          const powA = estimateSerializedBoardPower(pl.board);
          const powB = estimateSerializedBoardPower(opp.board);
          const aWon = powA > powB || (powA === powB && pl.accountId < opp.accountId);
          const dmg = computePlayerRoundDamage(roundDef.stageNumber, 3);
          this.finalizeHvhBattle(match, hvhKey, pl, {
            roundIndex,
            opponentId: opp.accountId,
            won: aWon,
            survivingAllies: aWon ? 3 : 0,
            survivingEnemies: aWon ? 0 : 3,
            damageDealtToOpponent: aWon ? dmg : 0,
            damageTakenBySelf: aWon ? 0 : dmg,
          });
          continue;
        }

        const afkKey = `afk:${roundIndex}:${pl.accountId}`;
        if (match.settledBattleKeys.has(afkKey)) continue;
        match.settledBattleKeys.add(afkKey);
        const dmg = computePlayerRoundDamage(roundDef.stageNumber, 3);
        pl.hp = Math.max(0, pl.hp - dmg);
        pl.streak = pl.streak <= 0 ? pl.streak - 1 : -1;
        if (pl.hp <= 0) {
          pl.alive = false;
          pl.eliminatedRound = roundIndex;
        }
        match.roundOutcomes.set(`${roundIndex}:${pl.accountId}`, {
          roundIndex,
          opponentId: null,
          won: false,
          damageToOpponent: 0,
          damageToSelf: dmg,
        });
      }
    }

    // 2. Settle Bot-vs-Bot battles (or Bot PvE) ONCE on the server so ALL humans see identical Bot HP!
    if (!match.botStates) return;
    const handledBots = new Set<string>();

    if (roundDef.kind === 'pvp') {
      for (const [idA, idB] of Object.entries(pairings)) {
        if (handledBots.has(idA) || handledBots.has(idB)) continue;
        const pA = match.players.get(idA);
        const pB = match.players.get(idB);
        if (!pA || !pB || pA.isHuman || pB.isHuman) continue;
        handledBots.add(idA);
        handledBots.add(idB);
        const bsA = match.botStates.get(idA);
        const bsB = match.botStates.get(idB);
        if (!bsA || !bsB || !pA.alive || !pB.alive) continue;

        const key = `bvb:${roundIndex}:${[idA, idB].sort().join('_')}`;
        if (match.settledBattleKeys.has(key)) continue;
        match.settledBattleKeys.add(key);

        const powA = estimateBotCombatPower(bsA) * (0.88 + ((match.seed + roundIndex * 31) % 25) / 100);
        const powB = estimateBotCombatPower(bsB) * (0.88 + ((match.seed + roundIndex * 17) % 25) / 100);
        const aWon = powA >= powB;
        const dmg = computePlayerRoundDamage(roundDef.stageNumber, 2 + ((roundIndex + idA.length) % 3));
        settleBotRound(bsA, roundIndex, aWon, aWon ? 0 : dmg, true);
        settleBotRound(bsB, roundIndex, !aWon, aWon ? dmg : 0, true);
        pA.hp = bsA.hp;
        pA.alive = bsA.alive;
        if (!pA.alive && pA.eliminatedRound === null) pA.eliminatedRound = roundIndex;
        pB.hp = bsB.hp;
        pB.alive = bsB.alive;
        if (!pB.alive && pB.eliminatedRound === null) pB.eliminatedRound = roundIndex;
      }
    } else {
      // PvE round: living bots collect passive XP/income
      for (const [botId, bs] of match.botStates.entries()) {
        const pl = match.players.get(botId);
        if (!pl || !pl.alive) continue;
        const key = `bpve:${roundIndex}:${botId}`;
        if (match.settledBattleKeys.has(key)) continue;
        match.settledBattleKeys.add(key);
        settleBotRound(bs, roundIndex, true, 0, false);
      }
    }
    this.syncServerBotsIntoPlayers(match);
    void now;
  }

  private finalizeHvhBattle(
    match: AuthoritativeLiveMatch,
    hvhKey: string,
    reporter: LiveMatchPlayerState,
    report: BattleReportPayload,
  ): void {
    if (match.settledBattleKeys.has(hvhKey) || !report.opponentId) return;
    const opp = match.players.get(report.opponentId);
    if (!opp) return;
    match.settledBattleKeys.add(hvhKey);

    const roundDef = getStageRoundDef(report.roundIndex);
    if (report.isDraw) {
      // Overtime Timeout Draw: BOTH sides take standard round damage & BOTH streaks reset to 0!
      const dmgToOpp = Math.max(
        2,
        Math.min(
          40,
          Math.round(
            report.damageDealtToOpponent ||
              computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, report.survivingAllies)),
          ),
        ),
      );
      const dmgToRep = Math.max(
        2,
        Math.min(
          40,
          Math.round(
            report.damageTakenBySelf ||
              computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, report.survivingEnemies)),
          ),
        ),
      );
      if (opp.alive) {
        opp.hp = Math.max(0, opp.hp - dmgToOpp);
        if (opp.hp <= 0) {
          opp.alive = false;
          opp.eliminatedRound = report.roundIndex;
        }
      }
      if (reporter.alive) {
        reporter.hp = Math.max(0, reporter.hp - dmgToRep);
        if (reporter.hp <= 0) {
          reporter.alive = false;
          reporter.eliminatedRound = report.roundIndex;
        }
      }
      reporter.streak = 0;
      opp.streak = 0;
      match.roundOutcomes.set(`${report.roundIndex}:${reporter.accountId}`, {
        roundIndex: report.roundIndex,
        opponentId: opp.accountId,
        won: false,
        damageToOpponent: dmgToOpp,
        damageToSelf: dmgToRep,
      });
      match.roundOutcomes.set(`${report.roundIndex}:${opp.accountId}`, {
        roundIndex: report.roundIndex,
        opponentId: reporter.accountId,
        won: false,
        damageToOpponent: dmgToRep,
        damageToSelf: dmgToOpp,
      });
      return;
    }

    const winner = report.won ? reporter : opp;
    const loser = report.won ? opp : reporter;
    const rawDmg = report.won
      ? report.damageDealtToOpponent || computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, report.survivingAllies))
      : report.damageTakenBySelf || computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, report.survivingEnemies));
    const dmg = Math.max(2, Math.min(40, Math.round(rawDmg)));

    if (loser.alive) {
      loser.hp = Math.max(0, loser.hp - dmg);
      if (loser.hp <= 0) {
        loser.alive = false;
        loser.eliminatedRound = report.roundIndex;
      }
    }
    winner.streak = winner.streak >= 0 ? winner.streak + 1 : 1;
    loser.streak = loser.streak <= 0 ? loser.streak - 1 : -1;

    match.roundOutcomes.set(`${report.roundIndex}:${winner.accountId}`, {
      roundIndex: report.roundIndex,
      opponentId: loser.accountId,
      won: true,
      damageToOpponent: dmg,
      damageToSelf: 0,
    });
    match.roundOutcomes.set(`${report.roundIndex}:${loser.accountId}`, {
      roundIndex: report.roundIndex,
      opponentId: winner.accountId,
      won: false,
      damageToOpponent: 0,
      damageToSelf: dmg,
    });
  }

  private applyAuthoritativeBattleReport(
    match: AuthoritativeLiveMatch,
    reporter: LiveMatchPlayerState,
    report: BattleReportPayload,
    now: number,
  ): void {
    const rIdx = Math.max(0, Math.round(report.roundIndex));
    const roundDef = getStageRoundDef(rIdx);

    // 1. PvE round: deduct self damage on loss (idempotent)
    if (!report.opponentId || roundDef.kind !== 'pvp') {
      const pveKey = `pve:${rIdx}:${reporter.accountId}`;
      if (match.settledBattleKeys.has(pveKey)) return;
      match.settledBattleKeys.add(pveKey);
      const dmg = !report.won
        ? Math.max(
            0,
            Math.min(
              35,
              Math.round(
                report.damageTakenBySelf ||
                  computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, report.survivingEnemies), { isPve: true }),
              ),
            ),
          )
        : 0;
      if (dmg > 0 && reporter.alive) {
        reporter.hp = Math.max(0, reporter.hp - dmg);
        if (reporter.hp <= 0) {
          reporter.alive = false;
          reporter.eliminatedRound = rIdx;
        }
      }
      match.roundOutcomes.set(`${rIdx}:${reporter.accountId}`, {
        roundIndex: rIdx,
        opponentId: null,
        won: report.won,
        damageToOpponent: 0,
        damageToSelf: dmg,
      });
      return;
    }

    const opp = match.players.get(report.opponentId);
    if (!opp) return;

    // 2. PvP Human vs Bot: settle immediately for BOTH human and server bot!
    if (!opp.isHuman) {
      const pvbKey = `pvb:${rIdx}:${reporter.accountId}:${opp.accountId}`;
      if (match.settledBattleKeys.has(pvbKey)) return;
      match.settledBattleKeys.add(pvbKey);

      const isDraw = Boolean(report.isDraw);
      const dmgToOpp =
        report.won || isDraw
          ? Math.max(2, Math.min(40, Math.round(report.damageDealtToOpponent || computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, report.survivingAllies)))))
          : 0;
      const dmgToSelf =
        !report.won || isDraw
          ? Math.max(2, Math.min(40, Math.round(report.damageTakenBySelf || computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, report.survivingEnemies)))))
          : 0;

      if (dmgToOpp > 0 && opp.alive) {
        opp.hp = Math.max(0, opp.hp - dmgToOpp);
        if (opp.hp <= 0) {
          opp.alive = false;
          opp.eliminatedRound = rIdx;
        }
      }
      if (dmgToSelf > 0 && reporter.alive) {
        reporter.hp = Math.max(0, reporter.hp - dmgToSelf);
        if (reporter.hp <= 0) {
          reporter.alive = false;
          reporter.eliminatedRound = rIdx;
        }
      }
      // Update BOTH human reporter AND opponent Bot streak cleanly (fixes flaming avatar staying on defeated Bot!)
      if (isDraw) {
        reporter.streak = 0;
        opp.streak = 0;
      } else {
        reporter.streak = report.won
          ? reporter.streak >= 0
            ? reporter.streak + 1
            : 1
          : reporter.streak <= 0
            ? reporter.streak - 1
            : -1;
        opp.streak = report.won
          ? opp.streak <= 0
            ? opp.streak - 1
            : -1
          : opp.streak >= 0
            ? opp.streak + 1
            : 1;
      }
      const bs = match.botStates?.get(opp.accountId);
      if (bs) {
        bs.hp = opp.hp;
        bs.alive = opp.alive;
        bs.economy.streak = opp.streak;
        if (bs.economy.streak > (bs.maxWinStreak ?? 0)) {
          bs.maxWinStreak = bs.economy.streak;
        }
      }
      match.roundOutcomes.set(`${rIdx}:${reporter.accountId}`, {
        roundIndex: rIdx,
        opponentId: opp.accountId,
        won: report.won && !isDraw,
        damageToOpponent: dmgToOpp,
        damageToSelf: dmgToSelf,
      });
      return;
    }

    // 3. PvP Human vs Human (A vs B): canonical authoritative settlement so loser ALWAYS takes real HP damage!
    const pairSorted = [reporter.accountId, opp.accountId].sort();
    const hvhKey = `hvh:${rIdx}:${pairSorted.join('_')}`;
    if (match.settledBattleKeys.has(hvhKey)) return;

    const canonicalHostId = pairSorted[0];
    const oppIsAfkOrEmpty = !opp.connected || opp.board.length === 0;
    if (reporter.accountId === canonicalHostId || oppIsAfkOrEmpty) {
      match.pendingHvhReports.delete(hvhKey);
      this.finalizeHvhBattle(match, hvhKey, reporter, report);
    } else {
      // Non-canonical side finished first: store briefly and auto-finalize if host hasn't reported in 2s!
      const prev = match.pendingHvhReports.get(hvhKey);
      if (!prev) {
        match.pendingHvhReports.set(hvhKey, { reporterId: reporter.accountId, report, at: now });
      } else if (now - prev.at >= 2000) {
        match.pendingHvhReports.delete(hvhKey);
        this.finalizeHvhBattle(match, hvhKey, reporter, report);
      }
    }
  }

  /**
   * Freezes authoritative deterministic PvP combat snapshots for EVERY pair at the exact
   * instant `prep -> combat` triggers so both Human A (blue) and Human B (red) run the
   * EXACT SAME seeded fixed-timestep 60 FPS battle simulation with ZERO network lag!
   */
  private freezeRoundCombatSnapshots(match: AuthoritativeLiveMatch, roundIndex: number, startedAt: number): void {
    const roundDef = getStageRoundDef(roundIndex);
    if (roundDef.kind !== 'pvp') return;
    const pairings = this.ensureRoundPairings(match, roundIndex);
    const snapMap: Record<string, CombatPairSnapshot> = {};
    const seenPairs = new Set<string>();
    for (const [idA, idB] of Object.entries(pairings)) {
      const [blueId, redId] = [idA, idB].sort();
      const pairKey = `${blueId}_${redId}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      const blue = match.players.get(blueId);
      const red = match.players.get(redId);
      if (!blue || !red) continue;
      const seed = hashStringToSeed(`${match.seed}:${roundIndex}:${blueId}:${redId}`);
      const snap: CombatPairSnapshot = {
        roundIndex,
        seed,
        startedAt,
        blueId,
        redId,
        blueBoard: blue.board.map((u) => ({
          configId: u.configId,
          star: u.star,
          hex: { col: u.hex.col, row: u.hex.row },
          items: [...u.items],
        })),
        redBoard: red.board.map((u) => ({
          configId: u.configId,
          star: u.star,
          hex: { col: u.hex.col, row: u.hex.row },
          items: [...u.items],
        })),
        blueAugments: [...blue.ownedAugments],
        redAugments: [...red.ownedAugments],
        blueLevel: blue.level,
        redLevel: red.level,
      };
      snapMap[blueId] = snap;
      snapMap[redId] = snap;
    }
    match.roundCombatSnapshots.set(roundIndex, snapMap);
  }

  /**
   * Server-Authoritative Live Online Match Stage Machine (对标《金铲铲之战 / 云顶之弈》):
   * Runs continuously on real server wall-clock time for EVERY online match (1-human + 7-bot AND 2..8 humans)!
   * Minimizing/covering/closing the browser NEVER pauses the match — rounds, bots, AFK combat, passive economy
   * and final elimination progress naturally on the server until <= 1 player remains alive!
   */
  public advanceMatchClock(match: AuthoritativeLiveMatch, now = Date.now()): void {
    if (match.finished) return;
    const prevPhase = match.phase;
    const prevRound = match.roundIndex;

    // Update stale human connection flags first — NEVER drop humans during 'loading' phase (pokemonAutoChess barrier)
    for (const pl of match.players.values()) {
      if (pl.isHuman && match.phase !== 'loading' && now - pl.lastHeartbeat > HUMAN_STALE_MS) {
        pl.connected = false;
      }
    }

    const totalAliveStart = [...match.players.values()].filter((p) => p.alive).length;
    if (totalAliveStart <= 1) {
      match.finished = true;
      match.finishedAt = now;
      return;
    }

    // Loop with generous cap so large elapsed time jumps (e.g. AFK for minutes/hours) step cleanly to live state or match finish!
    for (let step = 0; step < 120; step++) {
      const totalAlive = [...match.players.values()].filter((p) => p.alive).length;
      if (totalAlive <= 1) {
        match.finished = true;
        match.finishedAt = now;
        break;
      }

      const connectedHumans = [...match.players.values()].filter((p) => p.isHuman && p.connected);
      const aliveHumans = connectedHumans.filter((p) => p.alive);

      if (match.phase === 'loading') {
        // Strict pokemonAutoChess barrier (game-room.ts:691-696):
        // Wait for EVERY human player in the match to reach 100% & readyForMatch before releasing into 'prep'!
        const allHumans = [...match.players.values()].filter((p) => p.isHuman && !p.surrendered);
        const allReady =
          allHumans.length > 0 &&
          allHumans.every((h) => h.readyForMatch && h.loadProgress >= 100);
        if (allReady || now >= match.phaseEndsAt) {
          const boundaryTs = allReady ? now : match.phaseEndsAt;
          const r0 = getStageRoundDef(0);
          match.roundIndex = 0;
          match.phase = 'prep';
          match.phaseStartedAt = boundaryTs;
          match.phaseMaxSeconds = r0.prepSeconds;
          match.phaseEndsAt = boundaryTs + r0.prepSeconds * 1000;
          this.ensureRoundPairings(match, 0);
          continue;
        }
        break;
      }

      if (match.phase === 'prep') {
        // Real Bot Loot-Orb Pickup AI: during prep, Bots actively walk their Little Legend to pick up EVERY
        // ground loot orb on their board (never leaving orbs abandoned on the floor!), then return home!
        const prevOrbTick = match.lastBotOrbTickAt ?? match.phaseStartedAt;
        const curRoundForOrb = getStageRoundDef(match.roundIndex);
        const orbDtSec = Math.min(2.0, Math.max(0, (now - prevOrbTick) / 1000));
        if (curRoundForOrb.kind !== 'carousel' && orbDtSec >= 0.15) {
          match.lastBotOrbTickAt = now;
          const stepDist = 5.4 * orbDtSec; // Realistic Little Legend walk speed (~5.4 hex-units/sec)
          for (const pl of match.players.values()) {
            if (pl.isHuman || !pl.alive) continue;
            if (pl.groundOrbs.length > 0) {
              const targetOrb = pl.groundOrbs[0];
              const dx = targetOrb.x - pl.littleLegendPos.x;
              const dz = targetOrb.z - pl.littleLegendPos.z;
              const dist = Math.hypot(dx, dz);
              if (dist <= Math.max(0.95, stepDist)) {
                pl.littleLegendPos = { x: targetOrb.x, z: targetOrb.z };
                pl.groundOrbs.shift();
              } else {
                pl.littleLegendPos = {
                  x: Number((pl.littleLegendPos.x + (dx / dist) * stepDist).toFixed(2)),
                  z: Number((pl.littleLegendPos.z + (dz / dist) * stepDist).toFixed(2)),
                };
              }
            } else {
              // After collecting all orbs, smoothly walk back to home stance instead of standing frozen on the last orb!
              const homeX = -8.55;
              const homeZ = -7.15;
              const hx = homeX - pl.littleLegendPos.x;
              const hz = homeZ - pl.littleLegendPos.z;
              const hDist = Math.hypot(hx, hz);
              if (hDist > 0.35) {
                if (hDist <= stepDist) {
                  pl.littleLegendPos = { x: homeX, z: homeZ };
                } else {
                  pl.littleLegendPos = {
                    x: Number((pl.littleLegendPos.x + (hx / hDist) * stepDist).toFixed(2)),
                    z: Number((pl.littleLegendPos.z + (hz / hDist) * stepDist).toFixed(2)),
                  };
                }
              }
            }
          }
        }
        const curRound = getStageRoundDef(match.roundIndex);
        if (curRound.kind === 'carousel') {
          const carouselStatus = this.tickCarouselRuntime(match, now);
          const allCarouselDone = carouselStatus.allAliveClaimed;
          if (allCarouselDone || now >= match.phaseEndsAt) {
            const boundaryTs = allCarouselDone && now < match.phaseEndsAt ? now : match.phaseEndsAt;
            this.finalizeUnpickedCarouselParticipants(match, match.roundIndex);
            const fastTransSec = Math.min(3, curRound.transitionSeconds);
            match.phase = 'transition';
            match.phaseStartedAt = boundaryTs;
            match.phaseMaxSeconds = fastTransSec;
            match.phaseEndsAt = boundaryTs + fastTransSec * 1000;
            continue;
          }
          break;
        }
        if (match.roundIndex === 0 && !match.portalId && now >= match.phaseStartedAt + 10_000) {
          this.resolvePortalVoteIfReady(match, true);
        }
        if (now >= match.phaseEndsAt) {
          const boundaryTs = match.phaseEndsAt;
          this.resolvePortalVoteIfReady(match, true);
          if (!match.portalId && match.roundIndex === 0 && STARLIGHT_PORTALS.length > 0) {
            const rng = createSeededRng(hashStringToSeed(`${match.seed}:portal_auto`));
            match.portalId = STARLIGHT_PORTALS[Math.floor(rng() * STARLIGHT_PORTALS.length)].id;
          }
          this.ensureRoundPairings(match, match.roundIndex);
          // When all real humans are offline/eliminated, run crisp 18s combat so server finishes cleanly on real time!
          const totalCombatSec =
            aliveHumans.length > 0
              ? curRound.combatSeconds + (curRound.overtimeSeconds ?? 0)
              : Math.min(18, curRound.combatSeconds);
          match.phase = 'combat';
          match.phaseStartedAt = boundaryTs;
          match.phaseMaxSeconds = totalCombatSec;
          match.phaseEndsAt = boundaryTs + totalCombatSec * 1000;
          // Authentic pokemonAutoChess / 金铲铲之战 Bot Combat Simulation:
          // Simulate EVERY Bot-vs-Bot & Bot-vs-PvE battle using real unit stats/items/synergies so each
          // Bot fight finishes at its TRUE natural conclusion — NEVER prematurely cut off when a human finishes!
          this.scheduleAuthoritativeBotBattles(match, match.roundIndex, boundaryTs, totalCombatSec);
          this.freezeRoundCombatSnapshots(match, match.roundIndex, boundaryTs);
          continue;
        }
        break;
      }

      if (match.phase === 'combat') {
        // Settle individual Bot battles in real time as each one reaches its true simulated conclusion!
        this.tickScheduledBotBattles(match, now);
        // Auto-settle any pending non-canonical HvH reports older than 2s
        for (const [hvhKey, pending] of [...match.pendingHvhReports.entries()]) {
          if (now - pending.at >= 2000) {
            const rep = match.players.get(pending.reporterId);
            if (rep) this.finalizeHvhBattle(match, hvhKey, rep, pending.report);
            match.pendingHvhReports.delete(hvhKey);
          }
        }
        const finishedCount = aliveHumans.filter((h) => h.combatFinishedRound >= match.roundIndex).length;
        // When all real humans are offline/minimized (including 1v7), settle as soon as Bot battles finish
        // so 1v7 matches progress continuously in real time identically to full-human matches!
        const allHumansFinished = aliveHumans.length === 0 || finishedCount >= aliveHumans.length;
        const scheduledBots = match.roundScheduledBotBattles.get(match.roundIndex) ?? [];
        const allScheduledBotsSettled = scheduledBots.every((b) => b.settled);
        const allBotsFinished =
          allScheduledBotsSettled && (match.botBattlesFinishAt <= 0 || now >= match.botBattlesFinishAt);
        const allBattlesFinished = allHumansFinished && allBotsFinished;
        if (allBattlesFinished || now >= match.phaseEndsAt) {
          const boundaryTs = allBattlesFinished && now < match.phaseEndsAt ? now : match.phaseEndsAt;
          this.settleServerBotsAndPendingBattles(match, match.roundIndex, boundaryTs);
          const aliveAfterSettle = [...match.players.values()].filter((p) => p.alive).length;
          if (aliveAfterSettle <= 1) {
            match.finished = true;
            match.finishedAt = boundaryTs;
            break;
          }
          const curRound = getStageRoundDef(match.roundIndex);
          const fastTransSec = Math.min(3, curRound.transitionSeconds);
          match.phase = 'transition';
          match.phaseStartedAt = boundaryTs;
          match.phaseMaxSeconds = fastTransSec;
          match.phaseEndsAt = boundaryTs + fastTransSec * 1000;
          // Immediately push SSE transition event so clients accelerate countdown to 3s right away!
          this.onMatchPush?.(match.matchId, `phase:transition:${match.roundIndex}`);
          continue;
        }
        break;
      }

      if (match.phase === 'transition') {
        if (now >= match.phaseEndsAt) {
          const boundaryTs = match.phaseEndsAt;
          const prevRoundIndex = match.roundIndex;
          const prevRoundDef = getStageRoundDef(prevRoundIndex);
          // Grant server-side passive economy (gold + interest + +2 XP) to any alive human who was AFK/minimized
          // and did NOT settle this round locally, so reconnecting/un-minimizing reflects real TFT round progression!
          if (prevRoundDef.kind !== 'carousel') {
            for (const pl of match.players.values()) {
              if (!pl.isHuman || !pl.alive) continue;
              if (pl.combatFinishedRound < prevRoundIndex) {
                const outcome = match.roundOutcomes.get(`${prevRoundIndex}:${pl.accountId}`);
                grantServerAfkPassiveEconomy(pl, prevRoundIndex, Boolean(outcome?.won));
              }
            }
          }
          match.roundIndex++;
          const nextRound = getStageRoundDef(match.roundIndex);
          for (const pl of match.players.values()) {
            pl.liveCombatUnits = [];
            pl.liveCombatRound = -1;
            pl.liveCombatResult = undefined;
            pl.viewingBoardId = pl.accountId;
            if (!pl.isHuman || pl.combatFinishedRound < prevRoundIndex) {
              pl.roundIndex = match.roundIndex;
            }
          }
          this.advanceServerBotsPrep(match, match.roundIndex);
          match.phase = 'prep';
          match.phaseStartedAt = boundaryTs;
          match.phaseMaxSeconds = nextRound.prepSeconds;
          match.phaseEndsAt = boundaryTs + nextRound.prepSeconds * 1000;
          this.ensureRoundPairings(match, match.roundIndex);
          if (nextRound.kind === 'carousel') {
            this.ensureCarouselRuntime(match, match.roundIndex, boundaryTs);
          }
          continue;
        }
        break;
      }
    }

    if (match.phase !== prevPhase || match.roundIndex !== prevRound || match.finished) {
      this.onMatchPush?.(match.matchId, `phase:${match.roundIndex}:${match.phase}`);
    }
  }

  public getLiveMatch(matchId: string): AuthoritativeLiveMatch | null {
    return this.matches.get(matchId) ?? null;
  }

  public getOperationalStats(): {
    activeMatches: number;
    finishedMatches: number;
    activeRooms: number;
    activeConnectedHumans: number;
  } {
    let activeMatches = 0;
    let finishedMatches = 0;
    let activeConnectedHumans = 0;
    for (const m of this.matches.values()) {
      if (m.finished) {
        finishedMatches++;
      } else {
        activeMatches++;
        for (const p of m.players.values()) {
          if (p.isHuman && p.connected) activeConnectedHumans++;
        }
      }
    }
    return {
      activeMatches,
      finishedMatches,
      activeRooms: this.rooms.size,
      activeConnectedHumans,
    };
  }

  /**
   * Computes authentic `pokemonAutoChess` / 《金铲铲之战》 optimal 8-player PvP pairings!
   * Treats ALL alive participants (real humans AND AI bots) as equal peers, minimizing repeat
   * encounter counts and maximizing recency distance so humans fairly rotate through ALL 7 rivals
   * (including all bots and other humans) with ZERO consecutive repeat matchups!
   */
  private ensureRoundPairings(match: AuthoritativeLiveMatch, roundIndex: number): Record<string, string> {
    const existing = match.roundPairings.get(roundIndex);
    if (existing) return existing;

    const roundDef = getStageRoundDef(roundIndex);
    if (roundDef.kind !== 'pvp') {
      const empty: Record<string, string> = {};
      match.roundPairings.set(roundIndex, empty);
      return empty;
    }

    const aliveIds = [...match.players.values()].filter((p) => p.alive).map((p) => p.accountId);
    const rng = createSeededRng(hashStringToSeed(`${match.seed}:pairings:${roundIndex}`));
    const matchups = selectOptimalMatchups(aliveIds, match.matchmakingHistory, rng);
    recordMatchupsInHistory(match.matchmakingHistory, matchups);

    const pairs: Record<string, string> = {};
    const ghosts: Record<string, boolean> = {};
    for (const m of matchups) {
      pairs[m.blueId] = m.redId;
      if (m.ghost) {
        ghosts[m.blueId] = true;
      } else {
        pairs[m.redId] = m.blueId;
      }
    }

    match.roundPairings.set(roundIndex, pairs);
    match.roundGhostPairings.set(roundIndex, ghosts);
    return pairs;
  }

  /**
   * Computes authoritative shared champion pool remaining counts across ALL living players
   * (humans + server bots). Eliminated players' champions automatically return to the pool!
   */
  private computeSharedPoolRemaining(match: AuthoritativeLiveMatch): Record<string, number> {
    const remaining: Record<string, number> = {};
    for (const c of BUYABLE_CHAMPIONS) {
      if (c.cost >= 1 && c.cost <= 5) {
        remaining[c.id] = POOL_BAG_SIZES[c.cost as 1 | 2 | 3 | 4 | 5];
      }
    }
    for (const pl of match.players.values()) {
      if (!pl.alive) continue;
      const consume = (configId: string, star: 1 | 2 | 3) => {
        if (remaining[configId] === undefined) return;
        const copies = star === 3 ? 9 : star === 2 ? 3 : 1;
        remaining[configId] = Math.max(0, remaining[configId] - copies);
      };
      for (const u of pl.board) consume(u.configId, u.star);
      for (const u of pl.bench) consume(u.configId, u.star);
    }
    if (match.botPool) {
      match.botPool.syncFromServerCounts(remaining);
    }
    return remaining;
  }

  private resolvePortalVoteIfReady(match: AuthoritativeLiveMatch, force = false): void {
    if (match.portalId) return;
    const connectedHumans = [...match.players.values()].filter((pl) => pl.isHuman && pl.connected && pl.alive);
    const allVoted =
      connectedHumans.length > 0 && connectedHumans.every((h) => match.portalVotes.has(h.accountId));
    if (!allVoted && !force) return;
    const ballots = [...match.portalVotes.values()];
    if (ballots.length === 0) {
      if (!force || STARLIGHT_PORTALS.length === 0) return;
      const fallbackRng = createSeededRng(hashStringToSeed(`${match.seed}:portal_auto`));
      match.portalId = STARLIGHT_PORTALS[Math.floor(fallbackRng() * STARLIGHT_PORTALS.length)].id;
      return;
    }
    // Weighted random selection from all cast ballots seeded by match.seed!
    const rng = createSeededRng(hashStringToSeed(`${match.seed}:portal_vote`));
    match.portalId = ballots[Math.floor(rng() * ballots.length)] ?? ballots[0];
  }

  /**
   * Deterministically generates the EXACT SAME 9 Shared Carousel champions & items on the server
   * so ALL real humans in the match compete on the same rotating wheel (#3)!
   */
  private ensureCarouselSlots(
    match: AuthoritativeLiveMatch,
    roundIndex: number,
  ):
    | Array<{ slotIndex: number; configId: string; itemId: ItemId; extraItemId?: ItemId; claimedBy: string | null }>
    | undefined {
    const roundDef = getStageRoundDef(roundIndex);
    if (roundDef.kind !== 'carousel') return undefined;
    const existing = match.roundCarouselSlots.get(roundIndex);
    if (existing) return existing;

    const rng = createSeededRng(hashStringToSeed(`${match.seed}:carousel:${roundIndex}`));
    const plan = generateStageCarouselPlan(roundDef.stageNumber, rng, 9);
    const slots = plan.map((p) => ({
      slotIndex: p.slotIndex,
      configId: p.configId,
      itemId: p.itemId,
      extraItemId: p.extraItemId,
      claimedBy: null as string | null,
    }));
    match.roundCarouselSlots.set(roundIndex, slots);
    return slots;
  }

  /**
   * Simulates EVERY Bot-vs-Bot & Bot-vs-PvE battle deterministically at combat start so each
   * Bot fight plays out to its REAL natural finish time, real winner, and real surviving count.
   */
  private scheduleAuthoritativeBotBattles(
    match: AuthoritativeLiveMatch,
    roundIndex: number,
    startedAt: number,
    totalCombatSec: number,
  ): void {
    const roundDef = getStageRoundDef(roundIndex);
    const pairings = this.ensureRoundPairings(match, roundIndex);
    const scheduled: ScheduledBotBattle[] = [];
    let maxFinishAt = 0;

    if (!match.botStates) {
      match.roundScheduledBotBattles.set(roundIndex, []);
      match.botBattlesFinishAt = 0;
      return;
    }

    if (roundDef.kind === 'pvp') {
      const handled = new Set<string>();
      for (const [idA, idB] of Object.entries(pairings)) {
        if (handled.has(idA) || handled.has(idB)) continue;
        const pA = match.players.get(idA);
        const pB = match.players.get(idB);
        if (!pA || !pB || pA.isHuman || pB.isHuman || !pA.alive || !pB.alive) continue;
        handled.add(idA);
        handled.add(idB);
        const bsA = match.botStates.get(idA);
        const bsB = match.botStates.get(idB);
        if (!bsA || !bsB) continue;

        const key = `bvb:${roundIndex}:${[idA, idB].sort().join('_')}`;
        const simSeed = hashStringToSeed(`${match.seed}:${roundIndex}:bvb:${[idA, idB].sort().join(':')}`);
        const sim = simulateAuthoritativeBotBattle(
          bsA.board.map((u) => ({ configId: u.configId, star: u.star, hex: u.hex, items: u.items })),
          bsB.board.map((u) => ({ configId: u.configId, star: u.star, hex: u.hex, items: u.items })),
          simSeed,
          Math.max(12, totalCombatSec - 1),
        );
        const isDraw = sim.winner === 'draw';
        const aWon = sim.winner === 'A';
        const winnerId = isDraw ? null : aWon ? idA : idB;
        const dmgToA = isDraw
          ? computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, sim.survivingB))
          : aWon
            ? 0
            : computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, sim.survivingB));
        const dmgToB = isDraw
          ? computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, sim.survivingA))
          : aWon
            ? computePlayerRoundDamage(roundDef.stageNumber, Math.max(1, sim.survivingA))
            : 0;
        const finishAt = startedAt + Math.round(sim.durationSec * 1000);
        if (finishAt > maxFinishAt) maxFinishAt = finishAt;
        scheduled.push({
          key,
          kind: 'bvb',
          botAId: idA,
          botBId: idB,
          winnerId,
          isDraw,
          damageToLoser: isDraw ? Math.max(dmgToA, dmgToB) : aWon ? dmgToB : dmgToA,
          damageToA: dmgToA,
          damageToB: dmgToB,
          finishAt,
          settled: false,
        });
      }
    } else if (roundDef.kind === 'pve') {
      for (const [botId, bs] of match.botStates.entries()) {
        const pl = match.players.get(botId);
        if (!pl || !pl.alive) continue;
        const key = `bpve:${roundIndex}:${botId}`;
        const simSeed = hashStringToSeed(`${match.seed}:${roundIndex}:bpve:${botId}`);
        const durSec = simulateAuthoritativeBotPveDuration(
          bs.board.map((u) => ({ configId: u.configId, star: u.star, hex: u.hex, items: u.items })),
          roundDef.stageNumber,
          simSeed,
        );
        const finishAt = startedAt + Math.round(Math.min(totalCombatSec - 1, durSec) * 1000);
        if (finishAt > maxFinishAt) maxFinishAt = finishAt;
        scheduled.push({
          key,
          kind: 'bpve',
          botAId: botId,
          winnerId: botId,
          damageToLoser: 0,
          finishAt,
          settled: false,
        });
      }
    }

    match.roundScheduledBotBattles.set(roundIndex, scheduled);
    match.botBattlesFinishAt = maxFinishAt;
  }

  /**
   * Real-time per-battle Bot settlement: as each Bot battle reaches its true `finishAt`,
   * immediately deduct loser HP & mark both bots `combatFinishedRound = match.roundIndex`
   * so human spectators see realistic staggered battle finishes across the 8-player lobby!
   */
  private tickScheduledBotBattles(match: AuthoritativeLiveMatch, now: number): void {
    if (!match.botStates) return;
    const scheduled = match.roundScheduledBotBattles.get(match.roundIndex);
    if (!scheduled || scheduled.length === 0) return;

    let anySettled = false;
    for (const battle of scheduled) {
      if (battle.settled || now < battle.finishAt) continue;
      battle.settled = true;
      if (match.settledBattleKeys.has(battle.key)) continue;
      match.settledBattleKeys.add(battle.key);
      anySettled = true;

      if (battle.kind === 'bvb' && battle.botBId) {
        const pA = match.players.get(battle.botAId);
        const pB = match.players.get(battle.botBId);
        const bsA = match.botStates.get(battle.botAId);
        const bsB = match.botStates.get(battle.botBId);
        if (pA && pB && bsA && bsB && pA.alive && pB.alive) {
          if (battle.isDraw) {
            settleBotRound(bsA, match.roundIndex, false, battle.damageToA ?? battle.damageToLoser, true, true);
            settleBotRound(bsB, match.roundIndex, false, battle.damageToB ?? battle.damageToLoser, true, true);
          } else {
            const aWon = battle.winnerId === battle.botAId;
            settleBotRound(bsA, match.roundIndex, aWon, aWon ? 0 : battle.damageToLoser, true);
            settleBotRound(bsB, match.roundIndex, !aWon, aWon ? battle.damageToLoser : 0, true);
          }
          pA.hp = bsA.hp;
          pA.alive = bsA.alive;
          pA.streak = bsA.economy.streak;
          pA.combatFinishedRound = Math.max(pA.combatFinishedRound, match.roundIndex);
          if (!pA.alive && pA.eliminatedRound === null) pA.eliminatedRound = match.roundIndex;
          pB.hp = bsB.hp;
          pB.alive = bsB.alive;
          pB.streak = bsB.economy.streak;
          pB.combatFinishedRound = Math.max(pB.combatFinishedRound, match.roundIndex);
          if (!pB.alive && pB.eliminatedRound === null) pB.eliminatedRound = match.roundIndex;
        }
      } else if (battle.kind === 'bpve') {
        const pA = match.players.get(battle.botAId);
        const bsA = match.botStates.get(battle.botAId);
        if (pA && bsA && pA.alive) {
          settleBotRound(bsA, match.roundIndex, true, 0, false);
          pA.combatFinishedRound = Math.max(pA.combatFinishedRound, match.roundIndex);
        }
      }
    }

    if (anySettled) {
      this.syncServerBotsIntoPlayers(match);
      this.onMatchPush?.(match.matchId, `bot_battle:${match.roundIndex}`);
    }
  }

  /**
   * Initializes authoritative 8-player (Human + Bot) Carousel gates, positions, and reverse-HP release schedule.
   * Guarantees NO player brings stale chessboard coordinates onto the Carousel Sanctuary Island!
   */
  private ensureCarouselRuntime(
    match: AuthoritativeLiveMatch,
    roundIndex: number,
    startedAt: number,
  ): CarouselRuntimeState {
    const existing = match.roundCarouselRuntime.get(roundIndex);
    if (existing) return existing;

    this.ensureCarouselSlots(match, roundIndex);
    const gateOrder = [...match.players.keys()].sort();
    const aliveList = [...match.players.values()].filter((p) => p.alive);
    const participants = new Map<string, CarouselParticipantRuntime>();

    gateOrder.forEach((accountId, idx) => {
      const pl = match.players.get(accountId);
      if (!pl) return;
      const gateIndex = idx % 8;
      const gateAngle = (Math.PI * 2 * gateIndex) / 8 - Math.PI / 2;
      const gatePos = {
        x: Number((Math.cos(gateAngle) * 10.6).toFixed(2)),
        z: Number((Math.sin(gateAngle) * 10.6).toFixed(2)),
      };
      // Reset EVERY player (human AND bot) cleanly to their perimeter Carousel gate!
      pl.littleLegendPos = { ...gatePos };
      const lowerHpCount = aliveList.filter((other) => other.hp < pl.hp).length;
      // Strict 3.0s initial barrier lock + 2.0s reverse-HP pair release (+ pokemonAutoChess-style 0.35s-2.2s organic reaction spread)
      const jitterHash = hashStringToSeed(`${match.seed}:${roundIndex}:${accountId}:react`);
      const botReactionJitterMs = pl.isHuman ? 0 : 350 + (jitterHash % 1850);
      const releaseDelayMs = 3000 + Math.floor(lowerHpCount / 2) * 2000 + botReactionJitterMs;
      participants.set(accountId, {
        accountId,
        isHuman: pl.isHuman,
        gateIndex,
        gatePos,
        releaseAt: startedAt + releaseDelayMs,
        claimedSlotIndex: null,
        targetSlotIndex: null,
      });
    });

    const runtime: CarouselRuntimeState = {
      roundIndex,
      startedAt,
      lastTickAt: startedAt,
      lastPushAt: 0,
      participants,
    };
    match.roundCarouselRuntime.set(roundIndex, runtime);
    return runtime;
  }

  private buildCarouselPushPayload(
    match: AuthoritativeLiveMatch,
    runtime: CarouselRuntimeState,
    now: number,
  ): CarouselPushPayload {
    const slots = this.ensureCarouselSlots(match, runtime.roundIndex) ?? [];
    const participants: CarouselPushPayload['participants'] = [];
    for (const [accountId, rt] of runtime.participants.entries()) {
      const pl = match.players.get(accountId);
      if (!pl || !pl.alive) continue;
      participants.push({
        id: accountId,
        x: Number((pl.littleLegendPos?.x ?? rt.gatePos.x).toFixed(2)),
        z: Number((pl.littleLegendPos?.z ?? rt.gatePos.z).toFixed(2)),
        released: now >= rt.releaseAt,
        claimedSlotIndex: rt.claimedSlotIndex,
        littleLegendId: pl.littleLegendId,
      });
    }
    return {
      roundIndex: runtime.roundIndex,
      serverTime: now,
      startedAt: runtime.startedAt,
      participants,
      slots: slots.map((s) => ({ ...s })),
    };
  }

  /**
   * Authoritative server-side Shared Carousel simulation for Bots + live SSE delta broadcast.
   * Bots wait behind their barrier until `releaseAt`, run to their chosen rotating hero,
   * atomically claim the slot, and genuinely receive the hero & item into `bs.bench` + `bs.itemInventory`!
   */
  private tickCarouselRuntime(
    match: AuthoritativeLiveMatch,
    now: number,
  ): { allAliveClaimed: boolean } {
    const runtime = this.ensureCarouselRuntime(match, match.roundIndex, match.phaseStartedAt);
    const slots = this.ensureCarouselSlots(match, match.roundIndex) ?? [];
    const totalElapsedDelta = Math.max(0.05, (now - runtime.lastTickAt) / 1000);
    // Sub-step large time jumps (up to 48 steps of 0.25s) so Bots always walk & claim accurately even after pauses!
    const subSteps = Math.min(48, Math.max(1, Math.ceil(totalElapsedDelta / 0.25)));
    const stepDt = Math.min(0.4, totalElapsedDelta / subSteps);
    const startTickAt = runtime.lastTickAt;
    runtime.lastTickAt = now;

    const orbitRadius = 5.4;
    const botSpeed = 7.6;
    const mergeCopies: 2 | 3 = match.mode === 'double_joy' ? 2 : 3;

    let anyStateChanged = false;
    for (let stepIdx = 1; stepIdx <= subSteps; stepIdx++) {
      const simNow = stepIdx === subSteps ? now : startTickAt + Math.round(stepDt * stepIdx * 1000);
      const elapsedSec = Math.max(0, (simNow - runtime.startedAt) / 1000);
      const wheelAngle = elapsedSec * 0.42;

      const unclaimedHumans = [...runtime.participants.values()].filter((rt) => {
        const pl = match.players.get(rt.accountId);
        return rt.isHuman && pl?.alive && pl.connected && rt.claimedSlotIndex === null;
      }).length;

      for (const [accountId, rt] of runtime.participants.entries()) {
        const pl = match.players.get(accountId);
        if (!pl || !pl.alive) continue;
        if (rt.isHuman) {
          if (rt.claimedSlotIndex === null) {
            const mine = slots.find((s) => s.claimedBy === accountId);
            if (mine) rt.claimedSlotIndex = mine.slotIndex;
            else if (pl.combatFinishedRound >= match.roundIndex) {
              // Legacy/direct sync completion mark
              const free = slots.find((s) => s.claimedBy === null);
              if (free) {
                free.claimedBy = accountId;
                rt.claimedSlotIndex = free.slotIndex;
              }
            }
          }
          continue;
        }

        if (simNow < rt.releaseAt) {
          pl.littleLegendPos = { ...rt.gatePos };
          continue;
        }

        if (rt.claimedSlotIndex === null) {
          const unclaimedSlots = slots.filter((s) => s.claimedBy === null);
          const reserveForHumans = elapsedSec < 16 ? unclaimedHumans : 0;
          if (unclaimedSlots.length > reserveForHumans) {
            let target =
              rt.targetSlotIndex !== null
                ? unclaimedSlots.find((s) => s.slotIndex === rt.targetSlotIndex) ?? null
                : null;
            if (!target) {
              const bs = match.botStates?.get(accountId);
              let bestScore = -Infinity;
              for (const cand of unclaimedSlots) {
                const cfg = UNIT_CONFIG_MAP[cand.configId];
                let score = (cfg?.cost ?? 1) * 18;
                if (bs) {
                  if (bs.compTemplateIds?.includes(cand.configId)) score += 35;
                  const traitHits = (cfg?.traits ?? []).filter((t) => bs.preferredTraits.includes(t)).length;
                  score += traitHits * 14;
                  if (bs.board.some((u) => u.configId === cand.configId) || bs.bench.some((u) => u.configId === cand.configId)) {
                    score += 22;
                  }
                }
                const sAngle = (Math.PI * 2 * cand.slotIndex) / slots.length + wheelAngle;
                const sx = Math.cos(sAngle) * orbitRadius;
                const sz = Math.sin(sAngle) * orbitRadius;
                const dist = Math.hypot(sx - pl.littleLegendPos.x, sz - pl.littleLegendPos.z);
                score -= dist * 1.8;
                if (score > bestScore) {
                  bestScore = score;
                  target = cand;
                }
              }
              rt.targetSlotIndex = target?.slotIndex ?? null;
            }

            if (target) {
              const sAngle = (Math.PI * 2 * target.slotIndex) / slots.length + wheelAngle;
              const tx = Math.cos(sAngle) * orbitRadius;
              const tz = Math.sin(sAngle) * orbitRadius;
              const dx = tx - pl.littleLegendPos.x;
              const dz = tz - pl.littleLegendPos.z;
              const dist = Math.hypot(dx, dz);
              const step = botSpeed * stepDt;
              if (dist <= Math.max(1.5, step + 0.35)) {
                pl.littleLegendPos = { x: Number(tx.toFixed(2)), z: Number(tz.toFixed(2)) };
                target.claimedBy = accountId;
                rt.claimedSlotIndex = target.slotIndex;
                rt.targetSlotIndex = null;
                rt.postClaimedAt = now;
                // pokemonAutoChess-inspired natural per-Bot post-draft return:
                // Each Bot returns to its OWN unique outer-ring sector (anchored to its own gate angle
                // with organic random angle/radius offset) after a random human pause, so ZERO bots ever
                // clump together AND movement looks relaxed, varied, and 100% jitter-free!
                const bh = hashStringToSeed(`${match.seed}:${match.roundIndex}:${accountId}:post`);
                const roll = bh % 100;
                const ownGateAngle = Math.atan2(rt.gatePos.z, rt.gatePos.x);
                if (roll < 22) {
                  // 22%: Stay casually near where they drafted (still spaced out naturally)
                  rt.postDraftDone = true;
                  rt.postDraftTarget = null;
                } else {
                  // 78%: Wait 0.55s–2.45s then stroll smoothly back to their OWN outer sector with organic offset
                  rt.postDraftDelayMs = 550 + (bh % 1900);
                  const angleJitter = (((bh >> 4) % 52) - 26) * 0.01; // ±0.26 rad organic spread around own gate
                  const radiusJitter = 7.6 + (((bh >> 10) % 18) * 0.1); // 7.6–9.3 outer ring
                  const finalAngle = ownGateAngle + angleJitter;
                  rt.postDraftTarget = {
                    x: Number((Math.cos(finalAngle) * radiusJitter).toFixed(2)),
                    z: Number((Math.sin(finalAngle) * radiusJitter).toFixed(2)),
                  };
                  rt.postDraftDone = false;
                }
                pl.combatFinishedRound = Math.max(pl.combatFinishedRound, match.roundIndex);
                const bs = match.botStates?.get(accountId);
                if (bs) {
                  receiveBotCarouselDraft(bs, target.configId, target.itemId, target.extraItemId, mergeCopies);
                  this.syncServerBotsIntoPlayers(match);
                }
                anyStateChanged = true;
              } else {
                pl.littleLegendPos = {
                  x: Number((pl.littleLegendPos.x + (dx / dist) * step).toFixed(2)),
                  z: Number((pl.littleLegendPos.z + (dz / dist) * step).toFixed(2)),
                };
                anyStateChanged = true;
              }
            }
          }
        } else if (!rt.postDraftDone && rt.postDraftTarget) {
          const readyToMove = !rt.postClaimedAt || now - rt.postClaimedAt >= (rt.postDraftDelayMs ?? 1000);
          if (readyToMove) {
            const dx = rt.postDraftTarget.x - pl.littleLegendPos.x;
            const dz = rt.postDraftTarget.z - pl.littleLegendPos.z;
            const dist = Math.hypot(dx, dz);
            if (dist <= 0.6) {
              pl.littleLegendPos = { x: rt.postDraftTarget.x, z: rt.postDraftTarget.z };
              rt.postDraftDone = true;
              anyStateChanged = true;
            } else {
              const step = Math.min(dist, botSpeed * 0.8 * stepDt);
              pl.littleLegendPos = {
                x: Number((pl.littleLegendPos.x + (dx / dist) * step).toFixed(2)),
                z: Number((pl.littleLegendPos.z + (dz / dist) * step).toFixed(2)),
              };
              anyStateChanged = true;
            }
          }
        }
      }
    }

    if (anyStateChanged && now - runtime.lastPushAt >= 130) {
      runtime.lastPushAt = now;
      this.onCarouselPush?.(match.matchId, this.buildCarouselPushPayload(match, runtime, now));
    }

    const aliveParticipants = [...runtime.participants.values()].filter((rt) => {
      const pl = match.players.get(rt.accountId);
      return Boolean(pl && pl.alive && (!rt.isHuman || pl.connected));
    });
    const allAliveClaimed =
      aliveParticipants.length > 0 && aliveParticipants.every((rt) => rt.claimedSlotIndex !== null);
    return { allAliveClaimed };
  }

  /**
   * Auto-drafts any remaining unclaimed alive Bots (and AFK humans) right as Carousel ends
   * so EVERY Bot ALWAYS receives its real Carousel champion & item into `bench` + `itemInventory`!
   */
  private finalizeUnpickedCarouselParticipants(match: AuthoritativeLiveMatch, roundIndex: number): void {
    const runtime = this.ensureCarouselRuntime(match, roundIndex, match.phaseStartedAt);
    const slots = this.ensureCarouselSlots(match, roundIndex) ?? [];
    const mergeCopies: 2 | 3 = match.mode === 'double_joy' ? 2 : 3;
    let botsUpdated = false;

    for (const [accountId, rt] of runtime.participants.entries()) {
      const pl = match.players.get(accountId);
      if (!pl || !pl.alive || rt.claimedSlotIndex !== null) continue;
      const freeSlot = slots.find((s) => s.claimedBy === null);
      if (!freeSlot) break;
      freeSlot.claimedBy = accountId;
      rt.claimedSlotIndex = freeSlot.slotIndex;
      pl.combatFinishedRound = Math.max(pl.combatFinishedRound, roundIndex);
      if (!rt.isHuman) {
        const bs = match.botStates?.get(accountId);
        if (bs) {
          receiveBotCarouselDraft(bs, freeSlot.configId, freeSlot.itemId, freeSlot.extraItemId, mergeCopies);
          botsUpdated = true;
        }
      }
    }
    if (botsUpdated) {
      this.syncServerBotsIntoPlayers(match);
    }
  }

  /**
   * Ultra-lightweight (<60 bytes) real-time Carousel movement & atomic claim endpoint.
   * Bypasses heavy full-state `/sync` lock and immediately streams delta via SSE `carousel_state`
   * to ALL real humans in the match within 1 single network hop!
   */
  public handleCarouselInput(
    matchId: string,
    accountId: string,
    input: { x?: number; z?: number; claimSlot?: number },
    nowOverride?: number,
  ): CarouselPushPayload | null {
    const match = this.matches.get(matchId);
    if (!match || match.finished) return null;
    const roundDef = getStageRoundDef(match.roundIndex);
    if (roundDef.kind !== 'carousel') return null;

    const now = nowOverride ?? Date.now();
    this.advanceMatchClock(match, now);
    const pl = match.players.get(accountId);
    if (!pl || !pl.alive) return null;
    pl.lastHeartbeat = now;
    pl.connected = true;

    const runtime = this.ensureCarouselRuntime(match, match.roundIndex, match.phaseStartedAt);
    const rt = runtime.participants.get(accountId);
    const slots = this.ensureCarouselSlots(match, match.roundIndex) ?? [];

    const isReleased = !rt || now >= rt.releaseAt;
    if (
      isReleased &&
      typeof input.x === 'number' &&
      typeof input.z === 'number' &&
      Number.isFinite(input.x) &&
      Number.isFinite(input.z)
    ) {
      pl.littleLegendPos = {
        x: Math.max(-13, Math.min(13, Number(input.x.toFixed(2)))),
        z: Math.max(-13, Math.min(13, Number(input.z.toFixed(2)))),
      };
    }

    let claimedNow = false;
    if (
      isReleased &&
      typeof input.claimSlot === 'number' &&
      Number.isInteger(input.claimSlot) &&
      rt &&
      rt.claimedSlotIndex === null
    ) {
      const targetSlot = slots.find((s) => s.slotIndex === input.claimSlot);
      if (targetSlot && targetSlot.claimedBy === null) {
        targetSlot.claimedBy = accountId;
        rt.claimedSlotIndex = targetSlot.slotIndex;
        pl.combatFinishedRound = Math.max(pl.combatFinishedRound, match.roundIndex);
        claimedNow = true;
      }
    }

    const payload = this.buildCarouselPushPayload(match, runtime, now);
    if (claimedNow || now - runtime.lastPushAt >= 90) {
      runtime.lastPushAt = now;
      this.onCarouselPush?.(match.matchId, payload);
    }
    return payload;
  }

  public syncLiveMatchPlayer(
    matchId: string,
    accountId: string,
    update: {
      hp?: number;
      level?: number;
      xp?: number;
      gold?: number;
      streak?: number;
      alive?: boolean;
      surrendered?: boolean;
      roundIndex?: number;
      board?: SerializedMatchBoardUnit[];
      bench?: SerializedMatchBenchUnit[];
      itemInventory?: ItemId[];
      ownedAugments?: string[];
      magneticRemovers?: number;
      itemReforgers?: number;
      championDuplicators?: number;
      lesserDuplicators?: number;
      liveCombatUnits?: SerializedLiveCombatUnit[];
      liveCombatRound?: number;
      liveCombatResult?: SerializedLiveCombatResult;
      emote?: string;
      littleLegendId?: string;
      littleLegendPos?: { x: number; z: number };
      viewingBoardId?: string;
      groundOrbs?: Array<{ tier: 'white' | 'blue' | 'gold' | 'champion'; x: number; z: number }>;
      portalBonusHp?: number;
      healDelta?: number;
      battleReport?: BattleReportPayload;
      readyForMatch?: boolean;
      loadProgress?: number;
      combatFinishedRound?: number;
      chosenPortalId?: string;
      carouselClaimSlot?: number;
    },
    nowOverride?: number,
  ): {
    matchId: string;
    matchSeed: number;
    players: LiveMatchPlayerState[];
    pairings: Record<string, string>;
    ghostPairings: Record<string, boolean>;
    possibleOpponents: string[];
    poolRemaining?: Record<string, number>;
    carouselSlots?: Array<{
      slotIndex: number;
      configId: string;
      itemId: ItemId;
      extraItemId?: ItemId;
      claimedBy: string | null;
    }>;
    clock: LiveMatchClockDto;
    combatSnapshot?: CombatPairSnapshot;
    myOutcome?: AuthoritativeRoundOutcome;
    portalId?: string;
    portalVotes?: Record<string, string>;
    spectatorCount: number;
    serverTime: number;
  } {
    const match = this.matches.get(matchId);
    if (!match) {
      throw new Error('对局不存在或已结束');
    }
    const now = nowOverride ?? Date.now();
    const p = match.players.get(accountId);
    if (p) {
      p.lastHeartbeat = now;
      p.connected = true;
    }
    // Advance server clock FIRST before accepting client economy/board deltas so a returning minimized client
    // cannot overwrite newer server AFK economy/round state with stale pre-minimize data!
    this.advanceMatchClock(match, now);

    const clientIsBehind =
      typeof update.roundIndex === 'number' && update.roundIndex < match.roundIndex;
    if (p) {
      if (typeof update.loadProgress === 'number') {
        // Strictly monotonic progress: NEVER let an older/engine-init 85% packet regress a 100% ready player (#8)!
        p.loadProgress = Math.max(p.loadProgress, Math.min(100, Math.round(update.loadProgress)));
        if (p.loadProgress >= 100) {
          p.readyForMatch = true;
        }
      }
      if (update.readyForMatch === true) {
        p.readyForMatch = true;
        p.loadProgress = 100;
      }
      if (update.surrendered === true) {
        p.surrendered = true;
        p.alive = false;
        p.hp = 0;
        if (p.eliminatedRound === null) p.eliminatedRound = match.roundIndex;
      }
      if (!clientIsBehind) {
        if (typeof update.xp === 'number') {
          p.xp = Math.max(0, Math.min(200, Math.round(update.xp)));
        }
        if (Array.isArray(update.itemInventory)) {
          p.itemInventory = update.itemInventory.slice(0, 20) as ItemId[];
        }
        if (Array.isArray(update.ownedAugments)) {
          p.ownedAugments = update.ownedAugments.slice(0, 4).map((id) => sanitizeText(String(id), 40));
        }
        if (typeof update.magneticRemovers === 'number') {
          p.magneticRemovers = Math.max(0, Math.min(10, Math.round(update.magneticRemovers)));
        }
        if (typeof update.itemReforgers === 'number') {
          p.itemReforgers = Math.max(0, Math.min(10, Math.round(update.itemReforgers)));
        }
        if (typeof update.championDuplicators === 'number') {
          p.championDuplicators = Math.max(0, Math.min(10, Math.round(update.championDuplicators)));
        }
        if (typeof update.lesserDuplicators === 'number') {
          p.lesserDuplicators = Math.max(0, Math.min(10, Math.round(update.lesserDuplicators)));
        }
        if (typeof update.level === 'number') {
          p.level = Math.max(1, Math.min(10, Math.round(update.level)));
        }
        if (typeof update.gold === 'number') {
          p.gold = Math.max(0, Math.min(999, Math.round(update.gold)));
        }
      }
      if (typeof update.combatFinishedRound === 'number' && update.combatFinishedRound >= p.combatFinishedRound) {
        p.combatFinishedRound = Math.round(update.combatFinishedRound);
      }
      // Portal one-time bonus HP (e.g. Targon +15 HP)
      if (typeof update.portalBonusHp === 'number' && update.portalBonusHp > 0 && !p.portalBonusApplied) {
        p.portalBonusApplied = true;
        p.hp = Math.min(200, p.hp + Math.min(30, Math.round(update.portalBonusHp)));
      }
      // Augment heal delta (supports immediate +30/+40 HP augments like Tiny Titans as well as per-round heals!)
      if (typeof update.healDelta === 'number' && update.healDelta > 0 && p.alive) {
        p.hp = Math.min(200, p.hp + Math.min(60, Math.round(update.healDelta)));
      }
      // Authoritative Single-Source-of-Truth HP & Streak for ALL online matches (1v7 AND multi-human!):
      // HP is mutated EXCLUSIVELY by authoritative server events (`surrendered`, `portalBonusHp`, `healDelta`,
      // idempotent `applyAuthoritativeBattleReport`, and server auto-settlement), eliminating double deduction & client cheating!
      if (update.alive === false) {
        p.alive = false;
        p.hp = 0;
        if (p.eliminatedRound === null) p.eliminatedRound = match.roundIndex;
      } else {
        p.alive = p.hp > 0;
      }
      if (!clientIsBehind && typeof update.roundIndex === 'number') {
        p.roundIndex = Math.max(0, Math.min(60, Math.round(update.roundIndex)));
      }
      if (typeof update.littleLegendId === 'string' && update.littleLegendId.trim()) {
        p.littleLegendId = sanitizeText(update.littleLegendId, 24);
      }
      if (update.littleLegendPos && Number.isFinite(update.littleLegendPos.x) && Number.isFinite(update.littleLegendPos.z)) {
        p.littleLegendPos = {
          x: Math.max(-14, Math.min(14, Number(update.littleLegendPos.x))),
          z: Math.max(-14, Math.min(14, Number(update.littleLegendPos.z))),
        };
      }
      if (typeof update.viewingBoardId === 'string' && update.viewingBoardId.trim()) {
        const cleanView = sanitizeText(update.viewingBoardId, 48);
        if (cleanView && (cleanView === accountId || match.players.has(cleanView))) {
          const prevView = p.viewingBoardId;
          p.viewingBoardId = cleanView;
          if (prevView !== cleanView) {
            this.onMatchPush?.(match.matchId, `scout:${accountId}:${cleanView}`);
          }
        }
      }
      if (!clientIsBehind && Array.isArray(update.groundOrbs)) {
        p.groundOrbs = update.groundOrbs.slice(0, 12).map((o) => ({
          tier:
            o.tier === 'gold' || o.tier === 'blue' || o.tier === 'champion' ? o.tier : 'white',
          x: Math.max(-7, Math.min(7, Number(o.x) || 0)),
          z: Math.max(-6.5, Math.min(6.5, Number(o.z) || 0)),
        }));
      }
      if (!clientIsBehind && Array.isArray(update.board)) {
        p.board = update.board.slice(0, 12).map((u) => ({
          configId: String(u.configId || '').slice(0, 32),
          star: (u.star === 3 ? 3 : u.star === 2 ? 2 : 1) as 1 | 2 | 3,
          hex: {
            col: Math.max(0, Math.min(6, Math.round(Number(u.hex?.col ?? 0)))),
            row: Math.max(0, Math.min(7, Math.round(Number(u.hex?.row ?? 4)))),
          },
          items: Array.isArray(u.items) ? (u.items.slice(0, 3) as ItemId[]) : [],
        }));
      }
      if (!clientIsBehind && Array.isArray(update.bench)) {
        p.bench = update.bench.slice(0, 9).map((u) => ({
          configId: String(u.configId || '').slice(0, 32),
          star: (u.star === 3 ? 3 : u.star === 2 ? 2 : 1) as 1 | 2 | 3,
          benchSlot: Math.max(0, Math.min(8, Math.round(Number(u.benchSlot ?? 0)))),
          items: Array.isArray(u.items) ? (u.items.slice(0, 3) as ItemId[]) : [],
        }));
      }
      if (!clientIsBehind && Array.isArray(update.liveCombatUnits)) {
        p.liveCombatUnits = update.liveCombatUnits.slice(0, 24).map((u) => ({
          uid: String(u.uid || '').slice(0, 48),
          configId: String(u.configId || '').slice(0, 32),
          team: u.team === 'enemy' ? 'enemy' : 'player',
          star: (u.star === 3 ? 3 : u.star === 2 ? 2 : 1) as 1 | 2 | 3,
          x: Math.max(-14, Math.min(14, Number(u.x) || 0)),
          z: Math.max(-14, Math.min(14, Number(u.z) || 0)),
          rotY: Number.isFinite(u.rotY) ? Number(u.rotY) : 0,
          hp: Math.max(0, Math.round(Number(u.hp) || 0)),
          maxHp: Math.max(1, Math.round(Number(u.maxHp) || 1)),
          shield: Math.max(0, Math.round(Number(u.shield) || 0)),
          mana: Math.max(0, Math.round(Number(u.mana) || 0)),
          maxMana: Math.max(1, Math.round(Number(u.maxMana) || 100)),
          alive: Boolean(u.alive),
          anim: sanitizeText(String(u.anim || 'idle'), 16),
          items: Array.isArray(u.items) ? (u.items.slice(0, 3) as ItemId[]) : [],
          isBoss: u.isBoss ? true : undefined,
          bossScale: typeof u.bossScale === 'number' ? Math.max(1, Math.min(2.6, u.bossScale)) : undefined,
          bossTitle: typeof u.bossTitle === 'string' ? sanitizeText(u.bossTitle, 24) : undefined,
        }));
        if (typeof update.liveCombatRound === 'number') {
          p.liveCombatRound = Math.round(update.liveCombatRound);
        }
      }
      if (update.liveCombatResult && typeof update.liveCombatResult.roundIndex === 'number') {
        p.liveCombatResult = {
          roundIndex: Math.round(update.liveCombatResult.roundIndex),
          winnerTeam: update.liveCombatResult.winnerTeam === 'enemy' ? 'enemy' : 'player',
          damageToLoser: Math.max(0, Math.min(40, Math.round(update.liveCombatResult.damageToLoser || 0))),
          survivingAllies: Math.max(0, Math.round(update.liveCombatResult.survivingAllies || 0)),
          survivingEnemies: Math.max(0, Math.round(update.liveCombatResult.survivingEnemies || 0)),
        };
      }
      if (typeof update.emote === 'string' && update.emote.trim()) {
        match.emoteSeq++;
        p.lastEmote = {
          text: sanitizeText(update.emote, 32),
          seq: match.emoteSeq,
          at: now,
        };
      }
      if (typeof update.chosenPortalId === 'string' && update.chosenPortalId.trim() && !match.portalId) {
        const cleanPortal = sanitizeText(update.chosenPortalId, 32);
        match.portalVotes.set(accountId, cleanPortal);
        if (match.humanCount < 2) {
          match.portalId = cleanPortal;
        } else {
          this.resolvePortalVoteIfReady(match, false);
        }
      }
      // Authoritative Shared Carousel atomic first-come-first-served claim (#3)!
      if (typeof update.carouselClaimSlot === 'number' && Number.isInteger(update.carouselClaimSlot)) {
        const cSlots = this.ensureCarouselSlots(match, match.roundIndex);
        if (cSlots) {
          const alreadyClaimed = cSlots.some((s) => s.claimedBy === accountId);
          const targetSlot = cSlots.find((s) => s.slotIndex === update.carouselClaimSlot);
          if (!alreadyClaimed && targetSlot && targetSlot.claimedBy === null) {
            targetSlot.claimedBy = accountId;
            p.combatFinishedRound = Math.max(p.combatFinishedRound, match.roundIndex);
            const rtState = match.roundCarouselRuntime.get(match.roundIndex);
            const rtParticipant = rtState?.participants.get(accountId);
            if (rtParticipant) rtParticipant.claimedSlotIndex = targetSlot.slotIndex;
            if (rtState) {
              this.onCarouselPush?.(match.matchId, this.buildCarouselPushPayload(match, rtState, now));
            }
            this.onMatchPush?.(match.matchId, `carousel_claim:${match.roundIndex}:${targetSlot.slotIndex}:${accountId}`);
          }
        }
      }
      // Authoritative battle result settlement (applies real HP damage to loser immediately!)
      if (update.battleReport) {
        this.applyAuthoritativeBattleReport(match, p, update.battleReport, now);
      }
    }

    // Advance authoritative multi-human match stage clock FIRST!
    this.advanceMatchClock(match, now);

    // Recompute live placements across all 8 seats using a STRICT deterministic total order
    // so ALL 8 players ALWAYS see the exact same 1..8 ranking (even when everyone is at 100 HP!)
    const sorted = [...match.players.values()].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (!a.alive && !b.alive) {
        const erDiff = (b.eliminatedRound ?? 0) - (a.eliminatedRound ?? 0);
        if (erDiff !== 0) return erDiff;
      }
      if (b.hp !== a.hp) return b.hp - a.hp;
      return a.accountId.localeCompare(b.accountId);
    });
    sorted.forEach((pl, idx) => {
      pl.placement = idx + 1;
    });

    const activeRound = match.roundIndex;
    const pairings = this.ensureRoundPairings(match, activeRound);
    const carouselSlots = this.ensureCarouselSlots(match, activeRound);
    const aliveConnectedHumans = [...match.players.values()].filter(
      (pl) => pl.isHuman && pl.alive && pl.connected,
    );
    const finishedHumansCount = aliveConnectedHumans.filter(
      (pl) => pl.combatFinishedRound >= match.roundIndex,
    ).length;

    const myOutcome = match.roundOutcomes.get(`${activeRound}:${accountId}`);
    const combatSnapMap = match.roundCombatSnapshots.get(activeRound);
    const ghostPairings = match.roundGhostPairings.get(activeRound) ?? {};
    const aliveIds = [...match.players.values()].filter((pl) => pl.alive).map((pl) => pl.accountId);
    const possibleOpponents = predictPossibleNextOpponents(
      accountId,
      aliveIds,
      match.matchmakingHistory,
      pairings[accountId] ?? null,
    );
    const roundDefNow = getStageRoundDef(activeRound);
    const poolRemaining =
      match.phase === 'prep' && roundDefNow.kind !== 'carousel'
        ? this.computeSharedPoolRemaining(match)
        : undefined;
    this.pruneSpectators(match, now);

    // Lean payload optimization: strip `liveCombatUnits` outside active combat or for bots
    // (real human combat frames are kept during combat & Gzip-compressed by ~88% on the wire!).
    const leanPlayers: LiveMatchPlayerState[] = sorted.map((pl) =>
      pl.liveCombatUnits.length > 0 && (match.phase !== 'combat' || !pl.isHuman)
        ? { ...pl, liveCombatUnits: [] }
        : pl,
    );

    return {
      matchId: match.matchId,
      matchSeed: match.seed,
      players: leanPlayers,
      pairings,
      ghostPairings,
      possibleOpponents,
      poolRemaining,
      carouselSlots,
      clock: {
        authoritative: true,
        humanCount: match.humanCount,
        roundIndex: match.roundIndex,
        phase: match.phase,
        phaseStartedAt: match.phaseStartedAt,
        phaseEndsAt: match.phaseEndsAt,
        phaseRemainingMs: Math.max(0, match.phaseEndsAt - now),
        phaseMaxSeconds: match.phaseMaxSeconds,
        finishedHumansCount,
        totalAliveHumans: aliveConnectedHumans.length,
        matchFinished: Boolean(match.finished),
      },
      combatSnapshot: combatSnapMap?.[accountId],
      myOutcome,
      portalId: match.portalId,
      portalVotes: Object.fromEntries(match.portalVotes.entries()),
      spectatorCount: match.spectators.size,
      serverTime: now,
    };
  }
}
