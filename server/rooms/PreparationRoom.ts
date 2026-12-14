import { Client, matchMaker, Room } from '@colyseus/core';
import {
  BOT_DIFFICULTY_MAP,
  BOT_PERSONALITIES,
  type BotDifficulty,
} from '../../src/shared/core/botBrain';
import { PrepMemberSchema, PrepRoomState } from './schemas';

const RECONNECT_GRACE_SECONDS = 45;

function sanitizeRoomText(input: string, maxLen: number): string {
  return String(input || '')
    .replace(/[<>]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Hardened 8-Player PreparationRoom:
 * - Supports 1..8 real human players joining via Room Code or Real-Time Friend Room Invite
 * - 45-second Colyseus `allowReconnection` grace window for mobile Wi-Fi/5G handoffs
 * - Automatic Host Migration when host leaves or times out
 * - Duplicate accountId deduplication + PING/PONG RTT latency probe + per-client rate guard
 */
export class PreparationRoom extends Room<PrepRoomState> {
  maxClients = 8;
  private msgTimestamps = new Map<string, number[]>();

  private allowClientAction(sessionId: string, maxPer5Sec = 20): boolean {
    const now = Date.now();
    const list = (this.msgTimestamps.get(sessionId) ?? []).filter((ts) => now - ts < 5000);
    if (list.length >= maxPer5Sec) return false;
    list.push(now);
    this.msgTimestamps.set(sessionId, list);
    return true;
  }

  onCreate(options: { roomName?: string; mode?: string }): void {
    this.setState(new PrepRoomState());
    this.state.roomName = sanitizeRoomText(options?.roomName || '金卜卜8人排位房', 24) || '金卜卜8人排位房';
    this.state.mode = options?.mode === 'normal' ? 'normal' : 'ranked';
    this.setMetadata({ roomName: this.state.roomName, mode: this.state.mode, players: 0, maxPlayers: 8 });

    this.onMessage('PING', (client, payload: { ts?: number }) => {
      client.send('PONG', { ts: Number(payload?.ts || Date.now()), serverTs: Date.now() });
    });

    this.onMessage('TOGGLE_READY', (client) => {
      if (!this.allowClientAction(client.sessionId, 12)) return;
      const m = this.state.members.get(client.sessionId);
      if (m) m.ready = !m.ready;
    });

    this.onMessage('ADD_BOT', (client, payload: { difficulty?: BotDifficulty }) => {
      if (!this.allowClientAction(client.sessionId, 16)) return;
      if (client.sessionId !== this.state.ownerId || this.state.members.size >= 8) return;
      this.addOneBot(payload?.difficulty ?? 'novice');
    });

    this.onMessage('FILL_BOTS', (client, payload: { difficulty?: BotDifficulty }) => {
      if (!this.allowClientAction(client.sessionId, 10)) return;
      if (client.sessionId !== this.state.ownerId) return;
      this.fillWithBots(payload?.difficulty ?? 'novice');
    });

    this.onMessage('SET_BOT_DIFFICULTY', (client, payload: { botId: string; difficulty: BotDifficulty }) => {
      if (!this.allowClientAction(client.sessionId, 20)) return;
      if (client.sessionId !== this.state.ownerId) return;
      const m = this.state.members.get(payload?.botId);
      if (m && m.isBot && BOT_DIFFICULTY_MAP[payload.difficulty]) {
        m.botDifficulty = payload.difficulty;
        m.elo = BOT_DIFFICULTY_MAP[payload.difficulty].eloBase;
      }
    });

    this.onMessage('REMOVE_BOT', (client, payload: { botId: string }) => {
      if (!this.allowClientAction(client.sessionId, 16)) return;
      if (client.sessionId !== this.state.ownerId) return;
      const m = this.state.members.get(payload?.botId);
      if (m && m.isBot) this.state.members.delete(payload.botId);
      this.syncMetadata();
    });

    this.onMessage('SYNC_PARTY_TICKET', (client, payload: { ticketId: string }) => {
      if (!this.allowClientAction(client.sessionId, 10)) return;
      if (client.sessionId !== this.state.ownerId) return;
      this.state.matchmakingTicketId = sanitizeRoomText(payload?.ticketId || '', 40);
      this.broadcast('PARTY_TICKET_UPDATED', { ticketId: this.state.matchmakingTicketId });
    });

    this.onMessage('START_MATCH', async (client, payload: { difficulty?: BotDifficulty }) => {
      if (client.sessionId !== this.state.ownerId || this.state.started) return;
      if (this.state.members.size < 8) {
        this.fillWithBots(payload?.difficulty ?? 'novice');
      }
      this.state.started = true;

      try {
        const roster = [...this.state.members.values()].map((m) => ({
          id: m.id,
          accountId: m.accountId || m.id,
          name: m.name,
          isBot: m.isBot,
          botDifficulty: m.botDifficulty,
          elo: m.elo,
          avatarColor: m.avatarColor,
          avatarId: m.avatarId,
        }));
        const gameRoom = await matchMaker.createRoom('game', {
          mode: this.state.mode,
          roster,
        });
        this.state.gameRoomId = gameRoom.roomId;
        this.broadcast('MATCH_CREATED', { gameRoomId: gameRoom.roomId, mode: this.state.mode, roster });
      } catch {
        this.state.started = false;
        client.send('ROOM_ERROR', { message: '创建对局服务繁忙，请稍后再试' });
      }
    });
  }

  onJoin(
    client: Client,
    options: { accountId?: string; name?: string; elo?: number; avatarColor?: string; avatarId?: string },
  ): void {
    const incomingAccountId = sanitizeRoomText(options?.accountId || client.sessionId, 48);

    // Deduplicate stale ghost seats belonging to the same accountId (e.g. after rapid page refresh)
    for (const [sid, existing] of this.state.members.entries()) {
      if (!existing.isBot && existing.accountId === incomingAccountId && sid !== client.sessionId) {
        const wasOwner = this.state.ownerId === sid;
        this.state.members.delete(sid);
        if (wasOwner) this.state.ownerId = client.sessionId;
      }
    }

    if (!this.state.ownerId) {
      this.state.ownerId = client.sessionId;
    }
    const m = new PrepMemberSchema();
    m.id = client.sessionId;
    m.accountId = incomingAccountId;
    m.name = sanitizeRoomText(options?.name || `弈士_${client.sessionId.slice(0, 4)}`, 18) || '星穹弈士';
    m.isBot = false;
    m.botDifficulty = 'novice';
    m.ready = client.sessionId === this.state.ownerId;
    m.elo = Math.max(0, Math.min(5000, Number(options?.elo ?? 1200) || 1200));
    m.avatarId = sanitizeRoomText(options?.avatarId || 'av_ahri', 32) || 'av_ahri';
    m.avatarColor = sanitizeRoomText(options?.avatarColor || '#4ce6ff', 16) || '#4ce6ff';
    this.state.members.set(client.sessionId, m);
    this.syncMetadata();
  }

  async onLeave(client: Client, consented?: boolean): Promise<void> {
    if (!consented && !this.state.started) {
      try {
        await this.allowReconnection(client, RECONNECT_GRACE_SECONDS);
        return;
      } catch {
        // Reconnection window expired -> clean up seat and migrate host if needed
      }
    }

    this.msgTimestamps.delete(client.sessionId);
    this.state.members.delete(client.sessionId);
    if (this.state.ownerId === client.sessionId) {
      const nextHuman = [...this.state.members.values()].find((m) => !m.isBot);
      this.state.ownerId = nextHuman?.id ?? '';
      if (nextHuman) {
        this.broadcast('HOST_MIGRATED', { newOwnerId: nextHuman.id, newOwnerName: nextHuman.name });
      }
    }
    this.syncMetadata();
  }

  private addOneBot(difficulty: BotDifficulty): void {
    const diffMeta = BOT_DIFFICULTY_MAP[difficulty] ?? BOT_DIFFICULTY_MAP.novice;
    const p = BOT_PERSONALITIES.find((b) => !this.state.members.has(b.id));
    if (!p) return;
    const b = new PrepMemberSchema();
    b.id = p.id;
    b.accountId = p.id;
    b.name = p.name;
    b.isBot = true;
    b.botDifficulty = difficulty;
    b.ready = true;
    b.elo = diffMeta.eloBase;
    b.avatarId = 'av_garen';
    b.avatarColor = p.avatarColor;
    this.state.members.set(p.id, b);
    this.syncMetadata();
  }

  private fillWithBots(difficulty: BotDifficulty): void {
    let idx = 0;
    const diffMeta = BOT_DIFFICULTY_MAP[difficulty] ?? BOT_DIFFICULTY_MAP.novice;
    while (this.state.members.size < 8 && idx < BOT_PERSONALITIES.length) {
      const p = BOT_PERSONALITIES[idx++];
      if (this.state.members.has(p.id)) continue;
      const b = new PrepMemberSchema();
      b.id = p.id;
      b.accountId = p.id;
      b.name = p.name;
      b.isBot = true;
      b.botDifficulty = difficulty;
      b.ready = true;
      b.elo = diffMeta.eloBase + idx * 25;
      b.avatarId = 'av_garen';
      b.avatarColor = p.avatarColor;
      this.state.members.set(p.id, b);
    }
    this.syncMetadata();
  }

  private syncMetadata(): void {
    this.setMetadata({
      roomName: this.state.roomName,
      mode: this.state.mode,
      players: this.state.members.size,
      maxPlayers: 8,
    });
  }
}
