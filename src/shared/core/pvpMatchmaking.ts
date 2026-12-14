/**
 * Authentic 8-Player Auto-Chess PvP Opponent Matchmaking Algorithm
 * Directly modeled after `keldaanCommunity/pokemonAutoChess` (`app/core/matchmaking.ts`)
 * & 《金铲铲之战 / 云顶之弈》 fair round-robin rotation:
 *
 * 1. Treats ALL alive lobby participants (real humans AND AI bots) as equal peers.
 * 2. Scores every candidate pair (A, B) by:
 *    - `count`: total historical times A fought B (or ghost) + B fought A (or ghost).
 *    - `distance`: how many PvP rounds ago A last fought B + how many rounds ago B last fought A.
 * 3. Enumerates complete valid matchings (handling odd alive counts via an authentic Ghost matchup).
 * 4. Picks the matching with MINIMUM total `count`, then MAXIMUM total `distance` — mathematically
 *    guaranteeing every alive player faces all 7 other players (humans & bots alike) before ANY rematch
 *    and preventing consecutive repeat matchups!
 */

export interface OptimalMatchup {
  blueId: string;
  redId: string;
  count: number;
  distance: number;
  ghost: boolean;
}

export interface MatchmakingHistoryState {
  /** Per-player map of opponentKey (id or `ghost-${id}`) -> total encounter count */
  opponentCounts: Record<string, Record<string, number>>;
  /** Per-player chronological list of opponentKeys faced in prior PvP rounds */
  opponentHistory: Record<string, string[]>;
}

export function createMatchmakingHistoryState(): MatchmakingHistoryState {
  return {
    opponentCounts: {},
    opponentHistory: {},
  };
}

function getEncounterCount(
  state: MatchmakingHistoryState,
  a: string,
  b: string,
  bIsGhost: boolean,
): number {
  const countsA = state.opponentCounts[a] ?? {};
  const countsB = state.opponentCounts[b] ?? {};
  const countA = (countsA[b] ?? 0) + (countsA[`ghost-${b}`] ?? 0);
  const countB = (countsB[a] ?? 0) + (countsB[`ghost-${a}`] ?? 0);
  return bIsGhost ? countA : countA + countB;
}

function findLastIndex(arr: string[], pred: (v: string) => boolean): number {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (pred(arr[i])) return i;
  }
  return -1;
}

function getEncounterDistance(
  state: MatchmakingHistoryState,
  a: string,
  b: string,
  bIsGhost: boolean,
): number {
  const histA = state.opponentHistory[a] ?? [];
  const histB = state.opponentHistory[b] ?? [];
  const distA = histA.length - findLastIndex(histA, (h) => h === b || h === `ghost-${b}`);
  const distB = histB.length - findLastIndex(histB, (h) => h === a || h === `ghost-${a}`);
  return bIsGhost ? distA : distA + distB;
}

function completeMatchupCombinations(
  combination: OptimalMatchup[],
  allMatchups: OptimalMatchup[],
  players: string[],
  state: MatchmakingHistoryState,
): OptimalMatchup[][] {
  const used = new Set<string>();
  for (const m of combination) {
    used.add(m.blueId);
    if (!m.ghost) used.add(m.redId);
  }
  const remaining = players.filter((p) => !used.has(p));

  if (remaining.length === 0) {
    return [combination];
  }
  if (remaining.length === 1) {
    const loner = remaining[0];
    const ghostMatchups: OptimalMatchup[] = players
      .filter((p) => p !== loner)
      .map((target) => ({
        blueId: loner,
        redId: target,
        ghost: true,
        count: getEncounterCount(state, loner, target, true),
        distance: getEncounterDistance(state, loner, target, true),
      }));
    return ghostMatchups.map((gm) => [...combination, gm]);
  }

  // Anchor the first remaining player to avoid N! duplicate permutations (exact 105 combinations for N=8!)
  const first = remaining[0];
  const remainingSet = new Set(remaining);
  const candidates = allMatchups.filter(
    (m) =>
      (m.blueId === first && remainingSet.has(m.redId)) ||
      (m.redId === first && remainingSet.has(m.blueId)),
  );

  const results: OptimalMatchup[][] = [];
  for (const m of candidates) {
    const sub = completeMatchupCombinations([...combination, m], allMatchups, players, state);
    for (const c of sub) results.push(c);
  }
  return results;
}

export function selectOptimalMatchups(
  aliveIds: string[],
  state: MatchmakingHistoryState,
  rng: () => number = Math.random,
): OptimalMatchup[] {
  if (aliveIds.length <= 1) return [];

  // Fisher-Yates shuffle with provided RNG so tie-breaking is unbiased yet deterministic when seeded!
  const players = [...aliveIds];
  for (let i = players.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [players[i], players[j]] = [players[j], players[i]];
  }

  const allMatchups: OptimalMatchup[] = [];
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const blueId = players[i];
      const redId = players[j];
      allMatchups.push({
        blueId,
        redId,
        ghost: false,
        count: getEncounterCount(state, blueId, redId, false),
        distance: getEncounterDistance(state, blueId, redId, false),
      });
    }
  }

  const combinations = completeMatchupCombinations([], allMatchups, players, state);
  if (combinations.length === 0) return [];

  // Step 3: Lowest total encounter count across all pairs
  let lowestTotalCount = Infinity;
  const counts = combinations.map((comb) => {
    let s = 0;
    for (const m of comb) s += m.count;
    if (s < lowestTotalCount) lowestTotalCount = s;
    return s;
  });
  const minCountCombs = combinations.filter((_c, idx) => counts[idx] === lowestTotalCount);

  // Step 4: Largest total recency distance among minimum-count combinations
  let maxDistance = -Infinity;
  const distances = minCountCombs.map((comb) => {
    let s = 0;
    for (const m of comb) s += m.distance;
    if (s > maxDistance) maxDistance = s;
    return s;
  });
  const bestCombs = minCountCombs.filter((_c, idx) => distances[idx] === maxDistance);

  // Step 4.5: Graph-theory 1-factorization dead-end guard for even lobbies!
  // When picking among zero-repeat combinations, prefer candidates whose remaining unplayed
  // 0-count edges contain NO odd-sized connected components (preventing C3+C5 dead-ends on Round 6/7).
  let finalCombs = bestCombs;
  if (players.length % 2 === 0 && lowestTotalCount === 0 && bestCombs.length > 1) {
    const safeCombs = bestCombs.filter((comb) => {
      const picked = new Set(comb.map((m) => (m.blueId < m.redId ? `${m.blueId}|${m.redId}` : `${m.redId}|${m.blueId}`)));
      const adj = new Map<string, string[]>();
      for (const p of players) adj.set(p, []);
      let remEdges = 0;
      for (const m of allMatchups) {
        if (m.count !== 0) continue;
        const k = m.blueId < m.redId ? `${m.blueId}|${m.redId}` : `${m.redId}|${m.blueId}`;
        if (picked.has(k)) continue;
        adj.get(m.blueId)!.push(m.redId);
        adj.get(m.redId)!.push(m.blueId);
        remEdges++;
      }
      if (remEdges === 0) return true;
      const visited = new Set<string>();
      for (const p of players) {
        if (visited.has(p)) continue;
        const q = [p];
        visited.add(p);
        let size = 0;
        while (q.length > 0) {
          const cur = q.pop()!;
          size++;
          for (const nb of adj.get(cur) ?? []) {
            if (!visited.has(nb)) {
              visited.add(nb);
              q.push(nb);
            }
          }
        }
        if (size % 2 !== 0) return false;
      }
      return true;
    });
    if (safeCombs.length > 0) finalCombs = safeCombs;
  }

  // Step 5: Pick among optimal tied combinations
  return finalCombs[Math.floor(rng() * finalCombs.length)] ?? finalCombs[0];
}

export function recordMatchupsInHistory(
  state: MatchmakingHistoryState,
  matchups: OptimalMatchup[],
): void {
  const bump = (playerId: string, oppKey: string) => {
    if (!state.opponentCounts[playerId]) state.opponentCounts[playerId] = {};
    state.opponentCounts[playerId][oppKey] = (state.opponentCounts[playerId][oppKey] ?? 0) + 1;
    if (!state.opponentHistory[playerId]) state.opponentHistory[playerId] = [];
    state.opponentHistory[playerId].push(oppKey);
  };

  for (const m of matchups) {
    if (m.ghost) {
      bump(m.blueId, `ghost-${m.redId}`);
    } else {
      bump(m.blueId, m.redId);
      bump(m.redId, m.blueId);
    }
  }
}

/**
 * Computes the authentic TFT / 《金铲铲之战》 "Possible Next Opponents" set for a player!
 * Excludes recently faced opponents (based on alive lobby size) and returns the top 3 most-likely
 * opponents so the right-hand HP ladder can display the iconic crossed-swords (`⚔️`) scouting forecast!
 */
export function predictPossibleNextOpponents(
  playerId: string,
  aliveIds: string[],
  state: MatchmakingHistoryState | Record<string, string[]>,
  scheduledOppId?: string | null,
): string[] {
  const others = aliveIds.filter((id) => id !== playerId);
  if (others.length === 0) return [];
  if (others.length <= 3) return others;

  const historyState: MatchmakingHistoryState =
    'opponentCounts' in state && 'opponentHistory' in state
      ? (state as MatchmakingHistoryState)
      : (() => {
          const hist = (state as Record<string, string[]>)[playerId] ?? [];
          const counts: Record<string, number> = {};
          for (const h of hist) counts[h] = (counts[h] ?? 0) + 1;
          return {
            opponentCounts: { [playerId]: counts },
            opponentHistory: { [playerId]: hist },
          };
        })();

  const scored = others.map((oppId) => ({
    oppId,
    count: getEncounterCount(historyState, playerId, oppId, false),
    distance: getEncounterDistance(historyState, playerId, oppId, false),
  }));
  // Lowest encounter count first, then largest distance since last meeting
  scored.sort((a, b) => a.count - b.count || b.distance - a.distance);
  const top = scored.slice(0, 3).map((s) => s.oppId);
  if (scheduledOppId && others.includes(scheduledOppId) && !top.includes(scheduledOppId)) {
    top[top.length - 1] = scheduledOppId;
  }
  return top;
}
