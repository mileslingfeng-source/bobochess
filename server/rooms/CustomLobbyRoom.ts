import { Client, Room } from '@colyseus/core';
import { ChatMessageSchema, LobbyRoomState } from './schemas';

/**
 * 1:1 modeled after keldaanCommunity/pokemonAutoChess `CustomLobbyRoom`:
 * Handles global lobby presence, real-time room discovery, and lobby chat.
 */
export class CustomLobbyRoom extends Room<LobbyRoomState> {
  onCreate(): void {
    this.setState(new LobbyRoomState());

    this.onMessage('CHAT', (client, payload: { author?: string; text?: string }) => {
      const text = (payload?.text || '').trim().slice(0, 140);
      if (!text) return;
      const msg = new ChatMessageSchema();
      msg.id = `${Date.now()}_${client.sessionId.slice(0, 4)}`;
      msg.author = (payload?.author || '弈士').slice(0, 18);
      msg.text = text;
      msg.timestamp = Date.now();
      this.state.messages.push(msg);
      if (this.state.messages.length > 40) {
        this.state.messages.shift();
      }
    });
  }

  onJoin(): void {
    this.state.onlineCount = this.clients.length;
  }

  onLeave(): void {
    this.state.onlineCount = this.clients.length;
  }
}
