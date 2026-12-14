import { Room } from '@colyseus/core';
import { AfterGameEntrySchema, AfterGameState } from './schemas';

/**
 * 1:1 modeled after keldaanCommunity/pokemonAutoChess `AfterGameRoom`:
 * Displays final 8-player standings and Elo / LP deltas.
 */
export class AfterGameRoom extends Room<AfterGameState> {
  onCreate(options: {
    standings?: Array<{ id: string; name: string; placement: number; eloBefore: number; eloAfter: number; eloDelta: number }>;
  }): void {
    this.setState(new AfterGameState());
    for (const s of options?.standings ?? []) {
      const entry = new AfterGameEntrySchema();
      entry.id = s.id;
      entry.name = s.name;
      entry.placement = s.placement;
      entry.eloBefore = s.eloBefore;
      entry.eloAfter = s.eloAfter;
      entry.eloDelta = s.eloDelta;
      this.state.standings.push(entry);
    }
  }
}
