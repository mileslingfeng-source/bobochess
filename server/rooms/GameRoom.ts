import { Client, Room } from '@colyseus/core';
import { GameRoomState, MatchPlayerSchema } from './schemas';

const GAME_RECONNECT_GRACE_SECONDS = 60;

/**
 * Hardened 8-Player Authoritative GameRoom:
 * - 60-second `allowReconnection` grace window so mobile Wi-Fi/5G switches never drop a live match
 * - Real-time `PING`/`PONG` RTT probe
 * - Per-client message rate limiting & strict anti-tamper field clamping on `SYNC_PLAYER`
 */
export class GameRoom extends Room<GameRoomState> {
  maxClients = 8;
  private lastSyncAt = new Map<string, number>();
  private lastEmoteAt = new Map<string, number>();

  onCreate(options: { mode?: string; roster?: Array<{ id: string; name: string; isBot: boolean; elo: number }> }): void {
    this.setState(new GameRoomState());
    this.state.mode = options?.mode === 'normal' ? 'normal' : 'ranked';

    if (options?.roster) {
      for (const entry of options.roster) {
        const p = new MatchPlayerSchema();
        p.id = String(entry.id).slice(0, 48);
        p.name = String(entry.name || '弈士').replace(/[<>]/g, '').slice(0, 18);
        p.isBot = Boolean(entry.isBot);
        p.elo = Math.max(0, Math.min(5000, Number(entry.elo || 1200)));
        this.state.players.set(p.id, p);
      }
    }

    this.onMessage('PING', (client, payload: { ts?: number }) => {
      client.send('PONG', { ts: Number(payload?.ts || Date.now()), serverTs: Date.now() });
    });

    this.onMessage(
      'SYNC_PLAYER',
      (
        client,
        payload: { hp: number; level: number; gold: number; streak: number; boardJson?: string },
      ) => {
        const now = Date.now();
        const prev = this.lastSyncAt.get(client.sessionId) ?? 0;
        if (now - prev < 200) return; // Max 5 syncs/sec per client
        this.lastSyncAt.set(client.sessionId, now);

        const p = this.state.players.get(client.sessionId);
        if (!p) return;
        p.hp = Math.max(0, Math.min(120, Math.round(Number(payload?.hp ?? p.hp) || 0)));
        p.level = Math.max(1, Math.min(10, Math.round(Number(payload?.level ?? p.level) || 1)));
        p.gold = Math.max(0, Math.min(999, Math.round(Number(payload?.gold ?? p.gold) || 0)));
        p.streak = Math.max(-20, Math.min(20, Math.round(Number(payload?.streak ?? p.streak) || 0)));
        p.alive = p.hp > 0;
        if (typeof payload?.boardJson === 'string') {
          p.boardJson = payload.boardJson.replace(/[<>]/g, '').slice(0, 4000);
        }
        this.recomputePlacements();
      },
    );

    this.onMessage('EMOTE', (client, payload: { emote: string }) => {
      const now = Date.now();
      const prev = this.lastEmoteAt.get(client.sessionId) ?? 0;
      if (now - prev < 600) return; // Anti-spam emote rate guard
      this.lastEmoteAt.set(client.sessionId, now);
      const safeEmote = String(payload?.emote || '✨').replace(/[<>]/g, '').slice(0, 16);
      this.broadcast('PLAYER_EMOTE', { id: client.sessionId, emote: safeEmote });
    });
  }

  onJoin(client: Client, options: { name?: string; elo?: number }): void {
    if (!this.state.players.has(client.sessionId)) {
      const p = new MatchPlayerSchema();
      p.id = client.sessionId;
      p.name = String(options?.name || `弈士_${client.sessionId.slice(0, 4)}`)
        .replace(/[<>]/g, '')
        .slice(0, 18);
      p.isBot = false;
      p.elo = Math.max(0, Math.min(5000, Number(options?.elo ?? 1200)));
      this.state.players.set(client.sessionId, p);
    }
    this.recomputePlacements();
  }

  async onLeave(client: Client, consented?: boolean): Promise<void> {
    if (!consented) {
      this.broadcast('PLAYER_DISCONNECTED', { id: client.sessionId });
      try {
        await this.allowReconnection(client, GAME_RECONNECT_GRACE_SECONDS);
        this.broadcast('PLAYER_RECONNECTED', { id: client.sessionId });
        return;
      } catch {
        // Reconnection timed out after 60s
      }
    }
    this.lastSyncAt.delete(client.sessionId);
    this.lastEmoteAt.delete(client.sessionId);
  }

  private recomputePlacements(): void {
    const sorted = [...this.state.players.values()].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      return b.hp - a.hp;
    });
    sorted.forEach((p, i) => {
      p.placement = i + 1;
    });
  }
}
