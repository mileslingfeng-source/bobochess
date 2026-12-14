import crypto from 'node:crypto';
import { matchMaker } from '@colyseus/core';
import { BOT_DIFFICULTY_MAP, BOT_PERSONALITIES, type BotDifficulty } from '../src/shared/core/botBrain';

export interface QueueMemberSpec {
  accountId: string;
  name: string;
  elo: number;
  avatarColor: string;
  avatarId: string;
  isBot?: boolean;
  botDifficulty?: BotDifficulty;
}

export type QueueGameMode = 'ranked' | 'normal' | 'double_joy';

export type TicketStatus = 'queuing' | 'ready_check' | 'matched' | 'cancelled';

export interface MatchQueueTicket {
  ticketId: string;
  mode: QueueGameMode;
  partyRoomId?: string;
  members: QueueMemberSpec[];
  avgElo: number;
  queuedAt: number;
  lastHeartbeat: number;
  status: TicketStatus;
  pendingMatchId?: string;
  botFillProposalId?: string;
  proposalNotice?: {
    id: string;
    text: string;
    createdAt: number;
  };
  gameRoomId?: string;
  matchedRoster?: QueueMemberSpec[];
}

export interface PendingBotFillProposal {
  proposalId: string;
  mode: QueueGameMode;
  proposerAccountId: string;
  proposerName: string;
  botDifficulty: BotDifficulty;
  ticketIds: string[];
  members: QueueMemberSpec[];
  acceptedAccountIds: Set<string>;
  createdAt: number;
  expiresAt: number;
  finalized: boolean;
}

export interface PendingReadyCheck {
  matchId: string;
  mode: QueueGameMode;
  ticketIds: string[];
  members: QueueMemberSpec[];
  acceptedAccountIds: Set<string>;
  declinedAccountIds: Set<string>;
  createdAt: number;
  expiresAt: number;
  finalized: boolean;
  gameRoomId?: string;
}

export interface QueueStatusPayload {
  ticketId: string;
  status: TicketStatus;
  mode: QueueGameMode;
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
    mode: QueueGameMode;
    roster: QueueMemberSpec[];
  };
}

const TARGET_PLAYERS = 8;
const READY_CHECK_DURATION_MS = 15_000;
const BOT_FILL_VOTE_DURATION_MS = 20_000;
const PROPOSAL_NOTICE_TTL_MS = 10_000;
const HEARTBEAT_TIMEOUT_MS = 28_000;
/**
 * Human-first adaptive bot backfill timers:
 * - When >= 2 real humans are queuing: wait 16s to collect as many real humans as possible first!
 * - When only 1 human is queuing (off-peak / late night): wait 10s for incoming humans, then seamlessly backfill disguised bots!
 */
const AUTO_BOT_BACKFILL_SOLO_WAIT_SEC = 10;
const AUTO_BOT_BACKFILL_MULTI_WAIT_SEC = 16;
/** Strict TFT/金铲铲 Ranked Max Elo Spread (~1 major tier max — Gold NEVER matches Master!) */
const RANKED_HARD_MAX_ELO_SPREAD = 340;

/**
 * Natural human-style player nicknames for seamless disguised matchmaking bots
 * (NEVER exposes `·AI` or bot identity during Ranked / Normal / Double Joy matchmaking!)
 */
const DISGUISED_BOT_PROFILES: ReadonlyArray<{ name: string; avatarId: string; avatarColor: string }> = [
  { name: '星河拾梦', avatarId: 'av_ahri', avatarColor: '#ff7eb6' },
  { name: '晚风吹过峡谷', avatarId: 'av_yasuo', avatarColor: '#5ec8ff' },
  { name: '不吃香菜的猫', avatarId: 'av_lux', avatarColor: '#ffd452' },
  { name: '熬夜上分人', avatarId: 'av_zed', avatarColor: '#c45eff' },
  { name: '长安听雨', avatarId: 'av_garen', avatarColor: '#4ee6a8' },
  { name: '橘子汽水冰', avatarId: 'av_jinx', avatarColor: '#ff6e8a' },
  { name: '深海捞月', avatarId: 'av_ashe', avatarColor: '#66e0ff' },
  { name: '清风徐来99', avatarId: 'av_leesin', avatarColor: '#ffaa38' },
  { name: '弈剑听雨', avatarId: 'av_irelia', avatarColor: '#78d4ff' },
  { name: '半夏微凉', avatarId: 'av_soraka', avatarColor: '#86f2c8' },
  { name: '落日飞行家', avatarId: 'av_ezreal', avatarColor: '#ffca57' },
  { name: '甜橙味汽水', avatarId: 'av_teemo', avatarColor: '#7be868' },
  { name: '星落银河', avatarId: 'av_kaisa', avatarColor: '#b578ff' },
  { name: '九尾小狐狸', avatarId: 'av_ahri', avatarColor: '#ff8fd2' },
  { name: '雾里看花', avatarId: 'av_akali', avatarColor: '#4de2c8' },
  { name: '北极光下的猫', avatarId: 'av_lissandra', avatarColor: '#70b8ff' },
  { name: '云端漫步者', avatarId: 'av_azir', avatarColor: '#ffd866' },
  { name: '江畔听风', avatarId: 'av_shen', avatarColor: '#5c9eff' },
  { name: '琥珀流光', avatarId: 'av_vayne', avatarColor: '#e078ff' },
  { name: '暮色星辰', avatarId: 'av_kayn', avatarColor: '#ff5c72' },
  { name: '晴空一鹤', avatarId: 'av_jayce', avatarColor: '#ffd166' },
  { name: '月下独酌客', avatarId: 'av_aphelios', avatarColor: '#88c8ff' },
  { name: '青柠微醺', avatarId: 'av_lulu', avatarColor: '#98f582' },
  { name: '星海旅人', avatarId: 'av_aurelion_sol', avatarColor: '#6ea8ff' },
];

/**
 * Elo-Weighted Matchmaking Bot Difficulty Picker:
 * - Neither NOVICE nor HELL bots EVER enter matchmaking (strictly Master & Challenger only!).
 * - Lower/Mid lobbies (<1500 Elo): 65% master, 35% challenger
 * - Higher/Veteran lobbies (>=1500 Elo): 35% master, 65% challenger
 */
export function pickMatchmakingBotDifficulty(avgHumanElo: number, rng: () => number = Math.random): BotDifficulty {
  const r = rng();
  if (avgHumanElo >= 1500) {
    return r < 0.65 ? 'challenger' : 'master';
  }
  return r < 0.35 ? 'challenger' : 'master';
}

/**
 * Server-Authoritative 8-Player Solo & Multi-Player Party Matchmaker
 * Modeled after keldaanCommunity/pokemonAutoChess + Riot TFT Queue & Ready-Check architecture:
 * - Supports Solo players (partySize = 1) AND Room Parties (partySize = 1..7)
 * - Subset-sum 8-player bin packing ensures parties stay atomic and never split across matches
 * - Triggers an atomic 15-second Ready Check once total matched players reach 8
 * - Decliners are removed while accepting players return to the front of the queue!
 * - Also allows an explicit Fill-with-Bots launch at chosen BotDifficulty whenever desired
 */
export class MatchmakingService {
  private tickets = new Map<string, MatchQueueTicket>();
  private accountToTicket = new Map<string, string>();
  private pendingMatches = new Map<string, PendingReadyCheck>();
  private botFillProposals = new Map<string, PendingBotFillProposal>();
  private tickTimer: ReturnType<typeof setInterval>;
  private onCreateLiveMatch?: (mode: QueueGameMode, roster: QueueMemberSpec[]) => string;

  constructor(onCreateLiveMatch?: (mode: QueueGameMode, roster: QueueMemberSpec[]) => string) {
    this.onCreateLiveMatch = onCreateLiveMatch;
    this.tickTimer = setInterval(() => {
      this.tick();
    }, 1000);
  }

  public dispose(): void {
    clearInterval(this.tickTimer);
  }

  public getQueueSummary(): { ranked: number; normal: number; double_joy: number; activePending: number } {
    let ranked = 0;
    let normal = 0;
    let double_joy = 0;
    for (const t of this.tickets.values()) {
      if (t.status === 'queuing') {
        if (t.mode === 'ranked') ranked += t.members.length;
        else if (t.mode === 'double_joy') double_joy += t.members.length;
        else normal += t.members.length;
      }
    }
    return { ranked, normal, double_joy, activePending: this.pendingMatches.size };
  }

  public enqueue(
    mode: QueueGameMode,
    members: QueueMemberSpec[],
    partyRoomId?: string,
  ): QueueStatusPayload {
    if (members.length < 1 || members.length > TARGET_PLAYERS) {
      throw new Error(`匹配队伍人数必须在 1~${TARGET_PLAYERS} 人之间`);
    }

    // Deduplicate party members by accountId to prevent double-seating on flaky double-clicks
    const seenIds = new Set<string>();
    const uniqueMembers: QueueMemberSpec[] = [];
    for (const m of members) {
      if (!m.accountId || seenIds.has(m.accountId)) continue;
      seenIds.add(m.accountId);
      uniqueMembers.push({ ...m });
    }
    if (uniqueMembers.length === 0) {
      throw new Error('缺少有效匹配玩家信息');
    }

    // Clean any previous ticket held by any of these members
    for (const m of uniqueMembers) {
      const oldTid = this.accountToTicket.get(m.accountId);
      if (oldTid) this.cancelTicket(oldTid);
    }

    const ticketId = `q_${crypto.randomUUID().slice(0, 10)}`;
    const now = Date.now();
    const avgElo = Math.round(uniqueMembers.reduce((s, m) => s + m.elo, 0) / uniqueMembers.length);

    const ticket: MatchQueueTicket = {
      ticketId,
      mode,
      partyRoomId,
      members: uniqueMembers,
      avgElo,
      queuedAt: now,
      lastHeartbeat: now,
      status: 'queuing',
    };

    this.tickets.set(ticketId, ticket);
    for (const m of uniqueMembers) {
      this.accountToTicket.set(m.accountId, ticketId);
    }

    // Immediately attempt 8-player formation!
    this.tryFormMatches(mode);
    return this.getTicketStatus(ticketId, uniqueMembers[0].accountId);
  }

  public getTicketForAccount(accountId: string): MatchQueueTicket | null {
    const tid = this.accountToTicket.get(accountId);
    if (!tid) return null;
    return this.tickets.get(tid) ?? null;
  }

  public getTicketStatus(ticketId: string, requesterAccountId?: string): QueueStatusPayload {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) {
      return {
        ticketId,
        status: 'cancelled',
        mode: 'ranked',
        queuedPlayersInMode: this.countPlayersInMode('ranked'),
        targetPlayers: TARGET_PLAYERS,
        partySize: 0,
        waitSeconds: 0,
      };
    }

    ticket.lastHeartbeat = Date.now();
    const waitSeconds = Math.max(0, Math.floor((Date.now() - ticket.queuedAt) / 1000));
    const queuedPlayersInMode = this.countPlayersInMode(ticket.mode);

    let readyCheck: QueueStatusPayload['readyCheck'];
    if (ticket.status === 'ready_check' && ticket.pendingMatchId) {
      const pm = this.pendingMatches.get(ticket.pendingMatchId);
      if (pm) {
        const humans = pm.members.filter((m) => !m.isBot);
        readyCheck = {
          matchId: pm.matchId,
          acceptedCount: pm.acceptedAccountIds.size,
          totalHumans: humans.length,
          secondsRemaining: Math.max(0, Math.ceil((pm.expiresAt - Date.now()) / 1000)),
          hasAccepted: requesterAccountId ? pm.acceptedAccountIds.has(requesterAccountId) : false,
        };
      }
    }

    let botFillProposal: QueueStatusPayload['botFillProposal'];
    if (ticket.status === 'queuing' && ticket.botFillProposalId) {
      const prop = this.botFillProposals.get(ticket.botFillProposalId);
      if (prop && !prop.finalized) {
        botFillProposal = {
          proposalId: prop.proposalId,
          proposerAccountId: prop.proposerAccountId,
          proposerName: prop.proposerName,
          botDifficulty: prop.botDifficulty,
          totalHumans: prop.members.length,
          botCount: Math.max(0, TARGET_PLAYERS - prop.members.length),
          acceptedCount: prop.acceptedAccountIds.size,
          secondsRemaining: Math.max(0, Math.ceil((prop.expiresAt - Date.now()) / 1000)),
          hasAccepted: requesterAccountId ? prop.acceptedAccountIds.has(requesterAccountId) : false,
        };
      }
    }

    let proposalNotice: QueueStatusPayload['proposalNotice'];
    if (ticket.proposalNotice) {
      if (Date.now() - ticket.proposalNotice.createdAt <= PROPOSAL_NOTICE_TTL_MS) {
        proposalNotice = {
          id: ticket.proposalNotice.id,
          text: ticket.proposalNotice.text,
        };
      } else {
        ticket.proposalNotice = undefined;
      }
    }

    let matched: QueueStatusPayload['matched'];
    if (ticket.status === 'matched' && ticket.gameRoomId && ticket.matchedRoster) {
      matched = {
        gameRoomId: ticket.gameRoomId,
        mode: ticket.mode,
        roster: ticket.matchedRoster,
      };
    }

    return {
      ticketId: ticket.ticketId,
      status: ticket.status,
      mode: ticket.mode,
      queuedPlayersInMode,
      targetPlayers: TARGET_PLAYERS,
      partySize: ticket.members.length,
      waitSeconds,
      readyCheck,
      botFillProposal,
      proposalNotice,
      matched,
    };
  }

  public cancelTicket(ticketId: string): boolean {
    const ticket = this.tickets.get(ticketId);
    if (!ticket) return false;

    // If inside an active bot-fill vote, abort it so remaining humans keep matching cleanly
    if (ticket.botFillProposalId) {
      const prop = this.botFillProposals.get(ticket.botFillProposalId);
      if (prop && !prop.finalized) {
        this.abortBotFillProposal(prop, '有玩家退出了匹配队列，本次补齐 AI 提议已失效，已继续匹配真人');
      }
    }

    // If inside an active ready check, treat cancellation as declining so others re-queue cleanly
    if (ticket.status === 'ready_check' && ticket.pendingMatchId) {
      const pm = this.pendingMatches.get(ticket.pendingMatchId);
      if (pm && !pm.finalized) {
        for (const m of ticket.members) pm.declinedAccountIds.add(m.accountId);
        this.abortReadyCheck(pm);
      }
    }

    ticket.status = 'cancelled';
    for (const m of ticket.members) {
      if (this.accountToTicket.get(m.accountId) === ticketId) {
        this.accountToTicket.delete(m.accountId);
      }
    }
    this.tickets.delete(ticketId);
    return true;
  }

  public async respondReadyCheck(
    matchId: string,
    accountId: string,
    accept: boolean,
  ): Promise<{ ok: boolean; status: string }> {
    const pm = this.pendingMatches.get(matchId);
    if (!pm || pm.finalized) return { ok: false, status: 'expired' };

    const belongs = pm.members.some((m) => m.accountId === accountId);
    if (!belongs) return { ok: false, status: 'not_in_match' };

    if (!accept) {
      pm.declinedAccountIds.add(accountId);
      this.abortReadyCheck(pm);
      return { ok: true, status: 'declined' };
    }

    pm.acceptedAccountIds.add(accountId);
    const humans = pm.members.filter((m) => !m.isBot);
    if (pm.acceptedAccountIds.size >= humans.length) {
      await this.finalizeMatchedGame(pm);
      return { ok: true, status: 'matched' };
    }
    return { ok: true, status: 'accepted' };
  }

  /**
   * Cooperative Bot-Fill Launch for Matchmaking Queue:
   * - If truly only 1 human is in the queue for this mode, fills 7 AI bots and starts immediately.
   * - If 2..7 humans are waiting in the queue (solo players or parties), gathers all waiting humans
   *   (up to 8) and opens a unanimous Bot-Fill Vote across ALL of them!
   * - Only when ALL humans agree do the existing humans + (8 - N) bots launch into ONE shared 8P match.
   * - If ANY player declines (or timeout), the proposal is voided and everyone stays in queue for real humans!
   */
  public async launchTicketWithBots(
    ticketId: string,
    botDifficulty: BotDifficulty = 'master',
    requesterAccountId?: string,
  ): Promise<QueueStatusPayload> {
    const ticket = this.tickets.get(ticketId);
    if (!ticket || ticket.status !== 'queuing') {
      throw new Error('当前不在排队状态');
    }

    const proposer =
      (requesterAccountId ? ticket.members.find((m) => m.accountId === requesterAccountId) : undefined) ??
      ticket.members[0];
    const proposerId = proposer?.accountId ?? requesterAccountId ?? '';
    const proposerName = proposer?.name ?? '弈士';

    // If already part of an active proposal, return its live status cleanly (idempotent)
    if (ticket.botFillProposalId) {
      const existing = this.botFillProposals.get(ticket.botFillProposalId);
      if (existing && !existing.finalized) {
        return this.getTicketStatus(ticket.ticketId, proposerId);
      }
      ticket.botFillProposalId = undefined;
    }

    // Gather this ticket + all other queuing tickets in the same mode (up to 8 total humans!)
    const selectedTickets: MatchQueueTicket[] = [ticket];
    let totalHumans = ticket.members.length;
    const otherTickets = [...this.tickets.values()]
      .filter(
        (t) =>
          t.ticketId !== ticket.ticketId &&
          t.mode === ticket.mode &&
          t.status === 'queuing' &&
          !t.botFillProposalId,
      )
      .sort((a, b) => a.queuedAt - b.queuedAt);

    for (const other of otherTickets) {
      if (totalHumans + other.members.length <= TARGET_PLAYERS) {
        selectedTickets.push(other);
        totalHumans += other.members.length;
      }
    }

    // Case 1: Only 1 human in the entire queue -> instant bot-fill with 7 bots!
    if (totalHumans <= 1) {
      await this.finalizeBotFillGroup(selectedTickets, botDifficulty);
      return this.getTicketStatus(ticket.ticketId, proposerId);
    }

    // Case 2: Already 8 real humans waiting -> trigger normal 8-human ready check!
    if (totalHumans >= TARGET_PLAYERS) {
      this.tryFormMatches(ticket.mode);
      return this.getTicketStatus(ticket.ticketId, proposerId);
    }

    // Case 3: 2..7 real humans waiting -> issue unanimous Bot-Fill Vote to ALL of them!
    const proposalId = `bfp_${crypto.randomUUID().slice(0, 8)}`;
    const now = Date.now();
    const members: QueueMemberSpec[] = [];
    const ticketIds: string[] = [];
    for (const t of selectedTickets) {
      t.botFillProposalId = proposalId;
      t.proposalNotice = undefined;
      ticketIds.push(t.ticketId);
      for (const m of t.members) members.push(m);
    }

    const proposal: PendingBotFillProposal = {
      proposalId,
      mode: ticket.mode,
      proposerAccountId: proposerId,
      proposerName,
      botDifficulty,
      ticketIds,
      members,
      acceptedAccountIds: new Set<string>(proposerId ? [proposerId] : []),
      createdAt: now,
      expiresAt: now + BOT_FILL_VOTE_DURATION_MS,
      finalized: false,
    };
    this.botFillProposals.set(proposalId, proposal);

    return this.getTicketStatus(ticket.ticketId, proposerId);
  }

  public async respondBotFillProposal(
    proposalId: string,
    accountId: string,
    accept: boolean,
  ): Promise<{ ok: boolean; status: string; notice?: string }> {
    const proposal = this.botFillProposals.get(proposalId);
    if (!proposal || proposal.finalized) {
      return { ok: false, status: 'expired' };
    }

    const responder = proposal.members.find((m) => m.accountId === accountId);
    if (!responder) {
      return { ok: false, status: 'not_in_proposal' };
    }

    if (!accept) {
      const notice = `玩家「${responder.name}」不同意补齐 AI，本次提议已失效，继续为您匹配真人玩家`;
      this.abortBotFillProposal(proposal, notice);
      return { ok: true, status: 'rejected', notice };
    }

    proposal.acceptedAccountIds.add(accountId);
    if (proposal.acceptedAccountIds.size >= proposal.members.length) {
      proposal.finalized = true;
      this.botFillProposals.delete(proposal.proposalId);

      const activeTickets = proposal.ticketIds
        .map((tid) => this.tickets.get(tid))
        .filter((t): t is MatchQueueTicket => Boolean(t && t.status === 'queuing'));

      if (activeTickets.length === 0) {
        return { ok: false, status: 'expired' };
      }

      await this.finalizeBotFillGroup(activeTickets, proposal.botDifficulty);
      return { ok: true, status: 'matched' };
    }

    return { ok: true, status: 'accepted' };
  }

  private abortBotFillProposal(proposal: PendingBotFillProposal, reasonText: string): void {
    if (proposal.finalized) return;
    proposal.finalized = true;
    this.botFillProposals.delete(proposal.proposalId);

    const noticeId = `ntc_${crypto.randomUUID().slice(0, 8)}`;
    const now = Date.now();
    for (const tid of proposal.ticketIds) {
      const t = this.tickets.get(tid);
      if (!t) continue;
      if (t.botFillProposalId === proposal.proposalId) {
        t.botFillProposalId = undefined;
      }
      if (t.status === 'queuing') {
        t.proposalNotice = { id: noticeId, text: reasonText, createdAt: now };
      }
    }
  }

  private async finalizeBotFillGroup(
    tickets: MatchQueueTicket[],
    botDifficulty: BotDifficulty,
  ): Promise<void> {
    if (tickets.length === 0) return;
    const mode = tickets[0].mode;
    const roster: QueueMemberSpec[] = [];
    for (const t of tickets) {
      for (const m of t.members) {
        roster.push({ ...m, isBot: false });
      }
    }

    const diffMeta = BOT_DIFFICULTY_MAP[botDifficulty] ?? BOT_DIFFICULTY_MAP.novice;
    let botIdx = 0;
    while (roster.length < TARGET_PLAYERS && botIdx < BOT_PERSONALITIES.length) {
      const p = BOT_PERSONALITIES[botIdx++];
      roster.push({
        accountId: p.id,
        name: p.name,
        elo: diffMeta.eloBase + botIdx * 35,
        avatarColor: p.avatarColor,
        avatarId: 'av_garen',
        isBot: true,
        botDifficulty,
      });
    }

    let gameRoomId = this.onCreateLiveMatch?.(mode, roster) ?? '';
    if (!gameRoomId) {
      const gameRoom = await matchMaker.createRoom('game', {
        mode,
        roster: roster.map((m) => ({
          id: m.accountId,
          name: m.name,
          isBot: Boolean(m.isBot),
          elo: m.elo,
        })),
      });
      gameRoomId = gameRoom.roomId;
    }

    for (const t of tickets) {
      t.status = 'matched';
      t.botFillProposalId = undefined;
      t.proposalNotice = undefined;
      t.gameRoomId = gameRoomId;
      t.matchedRoster = roster;
    }
  }

  private countPlayersInMode(mode: QueueGameMode): number {
    let total = 0;
    for (const t of this.tickets.values()) {
      if (t.mode === mode && (t.status === 'queuing' || t.status === 'ready_check')) {
        total += t.members.length;
      }
    }
    return total;
  }

  private tick(): void {
    const now = Date.now();

    // 1. Prune stale tickets whose client tabs closed without cancelling
    for (const [tid, ticket] of this.tickets.entries()) {
      if (ticket.status === 'queuing' && now - ticket.lastHeartbeat > HEARTBEAT_TIMEOUT_MS) {
        this.cancelTicket(tid);
      } else if (ticket.status === 'matched' && now - ticket.lastHeartbeat > 60_000) {
        this.cancelTicket(tid);
      }
    }

    // 2. Expire timed-out bot-fill proposals -> everyone stays in queue for real humans!
    for (const prop of this.botFillProposals.values()) {
      if (!prop.finalized && now >= prop.expiresAt) {
        this.abortBotFillProposal(prop, '补齐 AI 提议已超时失效，已继续匹配真人玩家');
      }
    }

    // 3. Expire timed-out ready checks
    for (const pm of this.pendingMatches.values()) {
      if (!pm.finalized && now >= pm.expiresAt) {
        for (const m of pm.members) {
          if (!m.isBot && !pm.acceptedAccountIds.has(m.accountId)) {
            pm.declinedAccountIds.add(m.accountId);
          }
        }
        this.abortReadyCheck(pm);
      }
    }

    // 3. Continuously attempt 8-player matchmaking formation for ALL queues (Ranked, Normal & Double Joy 2-to-Merge!)
    this.tryFormMatches('ranked');
    this.tryFormMatches('normal');
    this.tryFormMatches('double_joy');
  }

  /**
   * Exact Subset-Sum 8-Player Match Formation:
   * Combines solo players (size 1) and multi-player room parties (size 1..7)
   * into exact 8-player lobbies, prioritized by longest wait time!
   */
  private tryFormMatches(mode: QueueGameMode): void {
    const queuing = [...this.tickets.values()]
      .filter((t) => t.mode === mode && t.status === 'queuing')
      .sort((a, b) => a.queuedAt - b.queuedAt);

    const totalWaiting = queuing.reduce((s, t) => s + t.members.length, 0);
    if (totalWaiting === 0) return;

    // Authentic TFT / 《金铲铲之战》 Ranked Tier-Gated MMR Banding:
    // - Ranked mode STRICTLY enforces <= 1 major tier gap (starts ±180 Elo -> ±260 Elo -> hard cap ±340 Elo; Gold NEVER matches Master!)
    // - Normal / Double Joy modes use relaxed casual banding (±300 -> ±600 -> unrestricted)
    const anchor = queuing[0];
    const anchorWaitSec = Math.max(0, (Date.now() - anchor.queuedAt) / 1000);
    const maxSpread =
      mode === 'ranked'
        ? anchorWaitSec < 8
          ? 180
          : anchorWaitSec < 16
            ? 260
            : RANKED_HARD_MAX_ELO_SPREAD
        : anchorWaitSec < 8
          ? 300
          : anchorWaitSec < 18
            ? 600
            : Infinity;

    const compatibleQueue = Number.isFinite(maxSpread)
      ? queuing.filter((t) => Math.abs(t.avgElo - anchor.avgElo) <= maxSpread)
      : queuing;
    const compatibleCount = compatibleQueue.reduce((s, t) => s + t.members.length, 0);

    let selected: MatchQueueTicket[] | null = null;
    // 1. ALWAYS prioritize forming a 100% pure real-human match first when >= 8 compatible humans are waiting!
    if (compatibleCount >= TARGET_PLAYERS) {
      selected = this.findExactGroup(compatibleQueue, TARGET_PLAYERS);
    } else if (mode !== 'ranked' && totalWaiting >= TARGET_PLAYERS && anchorWaitSec >= 12) {
      selected = this.findExactGroup(queuing, TARGET_PLAYERS);
    } else {
      // 2. Human-First Adaptive Bot Backfill (only when real online pool in this mode/tier is too sparse to fill 8):
      //    Wait longer (16s) when multiple humans are already queuing so even more real humans can join;
      //    wait 10s when solo queuing during off-peak hours.
      const backfillWaitSec =
        compatibleCount >= 2 ? AUTO_BOT_BACKFILL_MULTI_WAIT_SEC : AUTO_BOT_BACKFILL_SOLO_WAIT_SEC;
      if (anchorWaitSec >= backfillWaitSec) {
        const packed: MatchQueueTicket[] = [];
        let sum = 0;
        for (const t of compatibleQueue) {
          if (sum + t.members.length <= TARGET_PLAYERS) {
            packed.push(t);
            sum += t.members.length;
          }
        }
        if (packed.length > 0) {
          selected = packed;
        }
      }
    }
    if (!selected) return;

    const matchId = `mchk_${crypto.randomUUID().slice(0, 8)}`;
    const now = Date.now();
    const members: QueueMemberSpec[] = [];
    const ticketIds: string[] = [];

    for (const t of selected) {
      if (t.botFillProposalId) {
        const prop = this.botFillProposals.get(t.botFillProposalId);
        if (prop && !prop.finalized) {
          this.abortBotFillProposal(prop, '已找到合适对局，自动进入对局确认！');
        }
      }
      t.status = 'ready_check';
      t.pendingMatchId = matchId;
      ticketIds.push(t.ticketId);
      for (const m of t.members) members.push(m);
    }

    // If fewer than 8 real humans in this tier band, seamlessly fill remaining seats with Elo-matched disguised bots (NEVER Hell!)
    if (members.length < TARGET_PLAYERS) {
      const avgHumanElo = Math.round(members.reduce((s, m) => s + m.elo, 0) / Math.max(1, members.length));
      const usedNames = new Set(members.map((m) => m.name));
      const shuffledProfiles = [...DISGUISED_BOT_PROFILES].sort(() => Math.random() - 0.5);
      // Ranked bots stay tightly within ±95 Elo (same tier / adjacent division); Normal allows ±160 Elo
      const eloJitterSpan = mode === 'ranked' ? 190 : 320;
      let profIdx = 0;
      let botSeq = 1;
      while (members.length < TARGET_PLAYERS) {
        const prof =
          shuffledProfiles.find((p) => !usedNames.has(p.name)) ??
          DISGUISED_BOT_PROFILES[profIdx++ % DISGUISED_BOT_PROFILES.length];
        usedNames.add(prof.name);
        const diff = pickMatchmakingBotDifficulty(avgHumanElo);
        const jitterElo = Math.max(850, avgHumanElo + Math.round((Math.random() - 0.5) * eloJitterSpan));
        members.push({
          accountId: `bot_mm_${matchId}_${botSeq++}`,
          name: prof.name,
          elo: jitterElo,
          avatarColor: prof.avatarColor,
          avatarId: prof.avatarId,
          isBot: true,
          botDifficulty: diff,
        });
      }
    }

    const pm: PendingReadyCheck = {
      matchId,
      mode,
      ticketIds,
      members,
      acceptedAccountIds: new Set<string>(),
      declinedAccountIds: new Set<string>(),
      createdAt: now,
      expiresAt: now + READY_CHECK_DURATION_MS,
      finalized: false,
    };

    this.pendingMatches.set(matchId, pm);
  }

  private findExactGroup(tickets: MatchQueueTicket[], target: number): MatchQueueTicket[] | null {
    // dp[sum] = array of selected tickets reaching that exact sum (oldest-first)
    const dp: Array<MatchQueueTicket[] | null> = Array(target + 1).fill(null);
    dp[0] = [];

    for (const t of tickets) {
      const sz = t.members.length;
      if (sz > target) continue;
      for (let s = target; s >= sz; s--) {
        if (!dp[s] && dp[s - sz]) {
          dp[s] = [...dp[s - sz]!, t];
        }
      }
      if (dp[target]) return dp[target];
    }
    return dp[target];
  }

  private abortReadyCheck(pm: PendingReadyCheck): void {
    if (pm.finalized) return;
    pm.finalized = true;
    this.pendingMatches.delete(pm.matchId);

    for (const tid of pm.ticketIds) {
      const t = this.tickets.get(tid);
      if (!t) continue;
      const hadDecliner = t.members.some((m) => pm.declinedAccountIds.has(m.accountId));
      if (hadDecliner) {
        t.status = 'cancelled';
        t.pendingMatchId = undefined;
        for (const m of t.members) {
          if (this.accountToTicket.get(m.accountId) === tid) {
            this.accountToTicket.delete(m.accountId);
          }
        }
        this.tickets.delete(tid);
      } else {
        // Priority re-queue for players who accepted!
        t.status = 'queuing';
        t.pendingMatchId = undefined;
        t.queuedAt = Math.min(t.queuedAt, Date.now() - 60_000);
      }
    }
  }

  private async finalizeMatchedGame(pm: PendingReadyCheck): Promise<void> {
    if (pm.finalized) return;
    pm.finalized = true;
    this.pendingMatches.delete(pm.matchId);

    try {
      let gameRoomId = this.onCreateLiveMatch?.(pm.mode, pm.members) ?? '';
      if (!gameRoomId) {
        const gameRoom = await matchMaker.createRoom('game', {
          mode: pm.mode,
          roster: pm.members.map((m) => ({
            id: m.accountId,
            name: m.name,
            isBot: Boolean(m.isBot),
            elo: m.elo,
          })),
        });
        gameRoomId = gameRoom.roomId;
      }

      pm.gameRoomId = gameRoomId;
      for (const tid of pm.ticketIds) {
        const t = this.tickets.get(tid);
        if (!t) continue;
        t.status = 'matched';
        t.gameRoomId = gameRoomId;
        t.matchedRoster = pm.members;
        t.pendingMatchId = undefined;
      }
    } catch {
      // Atomic rollback: if GameRoom allocation fails under peak load, return all accepted
      // tickets cleanly to the front of the queue so no player is ever stuck in ready_check!
      for (const tid of pm.ticketIds) {
        const t = this.tickets.get(tid);
        if (!t) continue;
        t.status = 'queuing';
        t.pendingMatchId = undefined;
        t.queuedAt = Math.min(t.queuedAt, Date.now() - 60_000);
      }
    }
  }
}
