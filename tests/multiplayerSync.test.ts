import { describe, it, expect, afterEach } from 'vitest';
import { MultiplayerRoomStore } from '../server/multiplayerRoomStore';
import { createSeededRng, hashStringToSeed } from '../src/shared/core/deterministicRng';
import { getStageRoundDef } from '../src/shared/data/stages';
import { UNIT_CONFIG_MAP } from '../src/game/units';
import { isPvEMonsterModelKey } from '../src/game/PvEMonsterBuilder';

describe('Authoritative Multiplayer Room & Same-Match Live Synchronization', () => {
  const stores: MultiplayerRoomStore[] = [];

  const createStore = () => {
    const s = new MultiplayerRoomStore();
    stores.push(s);
    return s;
  };

  afterEach(() => {
    while (stores.length > 0) {
      stores.pop()?.dispose();
    }
  });

  const alice = {
    accountId: 'acc_alice',
    name: '挣开心',
    avatarId: 'av_ahri',
    avatarColor: '#4ce6ff',
    elo: 1450,
  };

  const bob = {
    accountId: 'acc_bob',
    name: '欧阳疯',
    avatarId: 'av_yasuo',
    avatarColor: '#ff7096',
    elo: 1380,
  };

  const charlie = {
    accountId: 'acc_charlie',
    name: '星穹大师',
    avatarId: 'av_lux',
    avatarColor: '#ffd24d',
    elo: 1620,
  };

  it('allows two real accounts to join the exact same room and see each other immediately', () => {
    const store = createStore();
    const room = store.createRoom(alice, '挣开心的排位房', 'ranked');
    expect(room.roomCode).toMatch(/^[A-Z]{6}$/);
    expect(room.seats[0]?.accountId).toBe(alice.accountId);
    expect(room.seats[0]?.isHost).toBe(true);

    // Bob joins with lowercase room code + spaces -> normalized cleanly!
    const joined = store.joinRoom(`  ${room.roomCode.toLowerCase()}  `, bob);
    const humans = joined.seats.filter((s) => s && s.isHuman);
    expect(humans).toHaveLength(2);
    expect(humans.map((h) => h!.name)).toEqual(['挣开心', '欧阳疯']);
    expect(joined.seats[1]?.accountId).toBe(bob.accountId);
    expect(joined.seats[1]?.isHost).toBe(false);

    // Joining again by the same account is idempotent (no duplicate seat)
    const rejoined = store.joinRoom(room.roomCode, bob);
    expect(rejoined.seats.filter((s) => s && s.isHuman)).toHaveLength(2);
  });

  it('displaces an AI bot automatically when a real player joins an 8/8 room with bots', () => {
    const store = createStore();
    const room = store.createRoom(alice, 'AI测试房', 'ranked');
    store.fillBots(room.roomCode, alice.accountId, 'master');
    expect(store.getRoom(room.roomCode)?.seats.filter(Boolean)).toHaveLength(8);

    const afterBob = store.joinRoom(room.roomCode, bob);
    const humans = afterBob.seats.filter((s) => s && s.isHuman);
    const bots = afterBob.seats.filter((s) => s && !s.isHuman);
    expect(humans).toHaveLength(2);
    expect(bots).toHaveLength(6);
  });

  it('migrates host automatically when host leaves a multi-player room', () => {
    const store = createStore();
    const room = store.createRoom(alice, '房主迁移测试', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.joinRoom(room.roomCode, charlie);

    const afterLeave = store.leaveRoom(room.roomCode, alice.accountId);
    expect(afterLeave).not.toBeNull();
    expect(afterLeave!.hostAccountId).toBe(bob.accountId);
    expect(afterLeave!.seats.find((s) => s?.accountId === bob.accountId)?.isHost).toBe(true);
  });

  it('launches BOTH real players into the exact same matchId and syncs live boards, HP, emotes & PvP pairings', () => {
    const store = createStore();
    const room = store.createRoom(alice, '双人同局测试', 'ranked');
    store.joinRoom(room.roomCode, bob);

    // Cannot launch before all real humans are ready
    store.toggleReady(room.roomCode, alice.accountId);
    expect(() => store.startRoomMatch(room.roomCode, alice.accountId)).toThrow();

    // Non-host cannot launch
    store.toggleReady(room.roomCode, bob.accountId);
    expect(() => store.startRoomMatch(room.roomCode, bob.accountId)).toThrow();

    // Host launches -> remaining 6 seats auto-filled with bots + authoritative match created!
    const { room: launched, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const matchId = match.matchId;
    expect(launched.status).toBe('matched');
    expect(launched.matchId).toBe(matchId);
    expect(launched.seats.filter(Boolean)).toHaveLength(8);

    // Bob polling the room immediately sees status='matched' and the EXACT same matchId!
    const bobPoll = store.getRoom(room.roomCode);
    expect(bobPoll?.status).toBe('matched');
    expect(bobPoll?.matchId).toBe(matchId);

    // Both Alice and Bob sync their real live boards, authoritative battle damage, gold, and emotes inside the same match!
    const syncA = store.syncLiveMatchPlayer(matchId, alice.accountId, {
      hp: 88,
      level: 5,
      gold: 32,
      streak: 3,
      alive: true,
      roundIndex: 5,
      battleReport: {
        roundIndex: 0,
        opponentId: null,
        won: false,
        survivingAllies: 0,
        survivingEnemies: 6,
        damageDealtToOpponent: 0,
        damageTakenBySelf: 12,
      },
      board: [
        { configId: 'ahri', star: 2, hex: { col: 3, row: 7 }, items: ['blue_buff'] },
        { configId: 'garen', star: 2, hex: { col: 3, row: 4 }, items: ['warmogs_armor'] },
      ],
      emote: '🎉 欢呼！',
    });

    const syncB = store.syncLiveMatchPlayer(matchId, bob.accountId, {
      hp: 94,
      level: 5,
      gold: 20,
      streak: 1,
      alive: true,
      roundIndex: 5,
      battleReport: {
        roundIndex: 0,
        opponentId: null,
        won: false,
        survivingAllies: 0,
        survivingEnemies: 3,
        damageDealtToOpponent: 0,
        damageTakenBySelf: 6,
      },
      board: [
        { configId: 'yasuo', star: 3, hex: { col: 2, row: 4 }, items: ['infinity_edge', 'bloodthirster'] },
      ],
    });

    // Bob sees Alice's REAL 2★ Ahri & Garen board, HP 88, and Emote!
    const aliceSeenByBob = syncB.players.find((p) => p.accountId === alice.accountId);
    expect(aliceSeenByBob).toBeDefined();
    expect(aliceSeenByBob!.hp).toBe(88);
    expect(aliceSeenByBob!.gold).toBe(32);
    expect(aliceSeenByBob!.board).toHaveLength(2);
    expect(aliceSeenByBob!.board[0].configId).toBe('ahri');
    expect(aliceSeenByBob!.lastEmote?.text).toContain('欢呼');

    // Alice re-syncing sees Bob's REAL 3★ Yasuo board and HP 94!
    const syncA2 = store.syncLiveMatchPlayer(matchId, alice.accountId, { roundIndex: 5 });
    const bobSeenByAlice = syncA2.players.find((p) => p.accountId === bob.accountId);
    expect(bobSeenByAlice).toBeDefined();
    expect(bobSeenByAlice!.hp).toBe(94);
    expect(bobSeenByAlice!.board[0].configId).toBe('yasuo');
    expect(bobSeenByAlice!.board[0].star).toBe(3);

    // On PvP Stage 2-1 (roundIndex = 3), server computes fair 8-player PvP pairings for ALL 8 players!
    match.roundIndex = 3;
    match.phase = 'prep';
    const pvpSyncA = store.syncLiveMatchPlayer(matchId, alice.accountId, { roundIndex: 3 });
    const pvpSyncB = store.syncLiveMatchPlayer(matchId, bob.accountId, { roundIndex: 3 });
    expect(pvpSyncA.pairings[alice.accountId]).toBeTruthy();
    expect(pvpSyncA.pairings[alice.accountId]).not.toBe(alice.accountId);
    expect(pvpSyncB.pairings[bob.accountId]).toBeTruthy();
    expect(pvpSyncB.pairings[bob.accountId]).not.toBe(bob.accountId);
  });

  it('locks 3 real accounts strictly onto the EXACT SAME stage & phase from loading -> prep -> combat -> transition -> next round', () => {
    const store = createStore();
    const room = store.createRoom(alice, '三人同步测试房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.joinRoom(room.roomCode, charlie);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);
    store.toggleReady(room.roomCode, charlie.accountId);

    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    // 1. Starts in 'loading' until all 3 real humans finish loading (or loading grace expires)
    const l1 = store.syncLiveMatchPlayer(matchId, alice.accountId, { readyForMatch: true }, t0 + 1000);
    const l2 = store.syncLiveMatchPlayer(matchId, bob.accountId, { readyForMatch: true }, t0 + 1500);
    expect(l1.clock.authoritative).toBe(true);
    expect(l1.clock.humanCount).toBe(3);
    expect(l1.clock.phase).toBe('loading');
    expect(l2.clock.phase).toBe('loading');

    // Charlie finishes loading -> ALL 3 enter Round 0 Prep simultaneously!
    const l3 = store.syncLiveMatchPlayer(matchId, charlie.accountId, { readyForMatch: true }, t0 + 2000);
    expect(l3.clock.roundIndex).toBe(0);
    expect(l3.clock.phase).toBe('prep');

    // 2. Prep ends -> ALL 3 enter Round 0 Combat simultaneously!
    const combatStart = t0 + 2000 + l3.clock.phaseMaxSeconds * 1000 + 50;
    const cA = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, combatStart);
    const cB = store.syncLiveMatchPlayer(matchId, bob.accountId, {}, combatStart);
    const cC = store.syncLiveMatchPlayer(matchId, charlie.accountId, {}, combatStart);
    expect(cA.clock.phase).toBe('combat');
    expect(cB.clock.phase).toBe('combat');
    expect(cC.clock.phase).toBe('combat');

    // 3. Alice finishes fighting early (after 5s) -> MUST wait in Round 0 Combat (1/3), NOT jump to Round 1!
    const f1 = store.syncLiveMatchPlayer(matchId, alice.accountId, { combatFinishedRound: 0 }, combatStart + 5000);
    expect(f1.clock.roundIndex).toBe(0);
    expect(f1.clock.phase).toBe('combat');
    expect(f1.clock.finishedHumansCount).toBe(1);
    expect(f1.clock.totalAliveHumans).toBe(3);

    // 4. Bob finishes after 8s -> STILL waits (2/3) for Charlie!
    const f2 = store.syncLiveMatchPlayer(matchId, bob.accountId, { combatFinishedRound: 0 }, combatStart + 8000);
    expect(f2.clock.roundIndex).toBe(0);
    expect(f2.clock.phase).toBe('combat');
    expect(f2.clock.finishedHumansCount).toBe(2);

    // 5. Charlie finishes after 11s -> waits for Bots to finish PvE (12-18s), then ALL 3 enter 'transition' together!
    store.syncLiveMatchPlayer(matchId, charlie.accountId, { combatFinishedRound: 0 }, combatStart + 11000);
    const f3 = store.syncLiveMatchPlayer(matchId, charlie.accountId, { combatFinishedRound: 0 }, combatStart + 19000);
    expect(f3.clock.roundIndex).toBe(0);
    expect(f3.clock.phase).toBe('transition');
    expect(f3.clock.finishedHumansCount).toBe(3);

    // 6. After transitionSeconds -> ALL 3 advance to Round 1 Prep together (EXACT SAME STAGE)!
    const nextPrepAt = combatStart + 19000 + f3.clock.phaseMaxSeconds * 1000 + 50;
    const r1A = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, nextPrepAt);
    const r1B = store.syncLiveMatchPlayer(matchId, bob.accountId, {}, nextPrepAt);
    const r1C = store.syncLiveMatchPlayer(matchId, charlie.accountId, {}, nextPrepAt);
    expect(r1A.clock.roundIndex).toBe(1);
    expect(r1B.clock.roundIndex).toBe(1);
    expect(r1C.clock.roundIndex).toBe(1);
    expect(r1A.clock.phase).toBe('prep');
    expect(r1B.clock.phase).toBe('prep');
    expect(r1C.clock.phase).toBe('prep');
  });

  it('runs 1-human + 7-bot matches 100% server-authoritatively: never pauses when minimized/AFK, advances bots & rounds on real time, blocks stale overwrites, and finishes match naturally', () => {
    const store = createStore();
    const room = store.createRoom(alice, '全联机1v7排位房', 'ranked');
    store.toggleReady(room.roomCode, alice.accountId);
    const { match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const t0 = match.createdAt;

    // 1. Even with 1 human + 7 bots, match is 100% server-authoritative!
    const s0 = store.syncLiveMatchPlayer(match.matchId, alice.accountId, { readyForMatch: true }, t0 + 1000);
    expect(s0.clock.authoritative).toBe(true);
    expect(s0.clock.humanCount).toBe(1);
    expect(s0.clock.phase).toBe('prep');
    expect(s0.clock.roundIndex).toBe(0);
    expect(s0.players.filter((p) => !p.isHuman)).toHaveLength(7);

    // 2. Player minimizes/covers browser for 5 minutes (300s) -> server NEVER pauses!
    // Server advances multiple rounds, bots level up & fight, AFK human bleeds HP and earns passive XP/gold!
    store.advanceMatchClock(match, t0 + 300_000);
    expect(match.roundIndex).toBeGreaterThanOrEqual(4);
    const aliceAfter5Min = match.players.get(alice.accountId)!;
    expect(aliceAfter5Min.hp).toBeLessThan(100);
    expect(aliceAfter5Min.level).toBeGreaterThanOrEqual(3);
    expect(aliceAfter5Min.gold).toBeGreaterThan(0);

    // 3. Stale client waking up from minimize with old roundIndex=0, hp=100, gold=0 CANNOT overwrite newer server state!
    const hpBeforeWake = aliceAfter5Min.hp;
    const goldBeforeWake = aliceAfter5Min.gold;
    const levelBeforeWake = aliceAfter5Min.level;
    const wakeSync = store.syncLiveMatchPlayer(
      match.matchId,
      alice.accountId,
      { roundIndex: 0, hp: 100, gold: 0, level: 1, xp: 0 },
      t0 + 301_000,
    );
    const aliceAfterWake = wakeSync.players.find((p) => p.accountId === alice.accountId)!;
    expect(wakeSync.clock.roundIndex).toBe(match.roundIndex);
    expect(aliceAfterWake.hp).toBeLessThanOrEqual(hpBeforeWake);
    expect(aliceAfterWake.gold).toBeGreaterThanOrEqual(goldBeforeWake);
    expect(aliceAfterWake.level).toBeGreaterThanOrEqual(levelBeforeWake);

    // 4. Player leaves for 45 minutes -> server eliminates AFK human & naturally finishes the entire match!
    for (let m = 6; m <= 45; m++) {
      store.advanceMatchClock(match, t0 + m * 60_000);
    }
    expect(match.players.get(alice.accountId)!.alive).toBe(false);
    expect(match.players.get(alice.accountId)!.hp).toBe(0);
    expect(match.finished).toBe(true);
    expect(store.hasOngoingMatch(alice.accountId, t0 + 46 * 60_000)).toBeNull();
  });

  it('deducts REAL server-authoritative HP when one human beats another human, blocks stale HP=100 overwrite, syncs Little Legend position, and shares identical Bot HP across all 3 accounts', () => {
    const store = createStore();
    const room = store.createRoom(alice, '三人真实扣血测试', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.joinRoom(room.roomCode, charlie);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);
    store.toggleReady(room.roomCode, charlie.accountId);

    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    // Ready all 3 -> jump to Stage 2-1 (roundIndex = 3, first PvP round!)
    store.syncLiveMatchPlayer(matchId, alice.accountId, {
      readyForMatch: true,
      littleLegendId: 'zhuque',
      littleLegendPos: { x: 2.5, z: -4.2 },
    }, t0 + 500);
    store.syncLiveMatchPlayer(matchId, bob.accountId, {
      readyForMatch: true,
      littleLegendId: 'baihu',
      littleLegendPos: { x: -3.1, z: -5.0 },
    }, t0 + 600);
    store.syncLiveMatchPlayer(matchId, charlie.accountId, { readyForMatch: true }, t0 + 700);

    // Advance match directly to Round 3 (Stage 2-1 PvP) combat with an explicit Human-vs-Human matchup
    match.roundIndex = 3;
    match.phase = 'combat';
    match.phaseEndsAt = t0 + 30_000;
    const allBots = [...match.players.values()].filter((p) => !p.isHuman).map((p) => p.accountId);
    match.roundPairings.set(3, {
      [alice.accountId]: bob.accountId,
      [bob.accountId]: alice.accountId,
      [charlie.accountId]: allBots[0],
      [allBots[0]]: charlie.accountId,
      [allBots[1]]: allBots[2],
      [allBots[2]]: allBots[1],
      [allBots[3]]: allBots[4],
      [allBots[4]]: allBots[3],
    });

    const pSync = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 2000);
    const hvhPair = [alice.accountId, pSync.pairings[alice.accountId]];
    const [canonicalWinner, canonicalLoser] = [...hvhPair].sort();

    // Canonical winner reports beating the other real human for 18 HP damage!
    const winSync = store.syncLiveMatchPlayer(
      matchId,
      canonicalWinner,
      {
        combatFinishedRound: 3,
        battleReport: {
          roundIndex: 3,
          opponentId: canonicalLoser,
          won: true,
          survivingAllies: 5,
          survivingEnemies: 0,
          damageDealtToOpponent: 18,
          damageTakenBySelf: 0,
        },
      },
      t0 + 6000,
    );

    const loserAfterHit = winSync.players.find((p) => p.accountId === canonicalLoser)!;
    expect(loserAfterHit.hp).toBe(82); // 100 - 18 = 82 IMMEDIATELY on server!

    // Even if the loser's stale client next sends hp: 100, server MUST NOT let HP reset back to 100!
    const loserStaleSync = store.syncLiveMatchPlayer(
      matchId,
      canonicalLoser,
      { hp: 100, combatFinishedRound: 3 },
      t0 + 6500,
    );
    expect(loserStaleSync.players.find((p) => p.accountId === canonicalLoser)!.hp).toBe(82);

    // Little Legend species & real-time arena position synced cleanly!
    const aliceView = loserStaleSync.players.find((p) => p.accountId === alice.accountId)!;
    expect(aliceView.littleLegendId).toBe('zhuque');
    expect(aliceView.littleLegendPos).toEqual({ x: 2.5, z: -4.2 });

    // Third human finishes fighting -> server settles shared Bot-vs-Bot battles -> ALL 3 see identical Bot HPs!
    const thirdHuman = [alice.accountId, bob.accountId, charlie.accountId].find(
      (id) => id !== canonicalWinner && id !== canonicalLoser,
    )!;
    const afterAllDone = store.syncLiveMatchPlayer(
      matchId,
      thirdHuman,
      { combatFinishedRound: 3 },
      t0 + 7000,
    );
    expect(afterAllDone.clock.phase).toBe('transition');
    const aBots = store
      .syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 7100)
      .players.filter((p) => !p.isHuman)
      .map((b) => `${b.accountId}:${b.hp}`);
    const bBots = store
      .syncLiveMatchPlayer(matchId, bob.accountId, {}, t0 + 7100)
      .players.filter((p) => !p.isHuman)
      .map((b) => `${b.accountId}:${b.hp}`);
    expect(aBots).toEqual(bBots);
  });

  it('exposes active match status for friends and delivers read-only live 3D spectate snapshots with live spectator count', () => {
    const store = createStore();
    const room = store.createRoom(alice, '好友观战房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);

    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    store.syncLiveMatchPlayer(matchId, alice.accountId, {
      readyForMatch: true,
      littleLegendId: 'qilin',
      littleLegendPos: { x: 1.2, z: -3.4 },
      board: [{ configId: 'ahri', star: 2, hex: { col: 3, row: 7 }, items: ['blue_buff'] }],
    }, t0 + 500);
    store.syncLiveMatchPlayer(matchId, bob.accountId, {
      readyForMatch: true,
      board: [{ configId: 'yasuo', star: 2, hex: { col: 2, row: 4 }, items: [] }],
    }, t0 + 600);

    // Friend Charlie looks up Alice's live match status for the Friends Modal
    const active = store.getActiveMatchForAccount(alice.accountId, t0 + 700);
    expect(active).not.toBeNull();
    expect(active!.matchId).toBe(matchId);
    expect(active!.stageLabel).toBe('1-2');

    // Charlie joins read-only live spectate -> sees all 8 players, live boards, Little Legend & spectatorCount=1
    const snap = store.getSpectateSnapshot(matchId, charlie.accountId, t0 + 800);
    expect(snap).not.toBeNull();
    expect(snap!.spectatorCount).toBe(1);
    expect(snap!.players).toHaveLength(8);
    const aliceInSpec = snap!.players.find((p) => p.accountId === alice.accountId)!;
    expect(aliceInSpec.littleLegendId).toBe('qilin');
    expect(aliceInSpec.board[0].configId).toBe('ahri');

    // Alice's next sync sees spectatorCount === 1
    const aSync = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 900);
    expect(aSync.spectatorCount).toBe(1);

    // Charlie leaves spectate -> immediate cleanup (pokemonAutoChess pattern) -> spectatorCount drops to 0
    store.leaveSpectate(matchId, charlie.accountId);
    const aSyncAfter = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 1000);
    expect(aSyncAfter.spectatorCount).toBe(0);
  });

  it('enforces full combat+overtime barrier, Carousel barrier, and shared opening portal across all real humans (zero spacetime rift)', () => {
    const store = createStore();
    const room = store.createRoom(alice, '严格同步屏障房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);

    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    // Both ready + multi-human weighted portal voting -> once ALL humans vote, server resolves exact same portalId!
    store.syncLiveMatchPlayer(matchId, alice.accountId, { readyForMatch: true, chosenPortalId: 'tactician_vitality' }, t0 + 500);
    const bReady = store.syncLiveMatchPlayer(matchId, bob.accountId, { readyForMatch: true, chosenPortalId: 'tactician_vitality' }, t0 + 600);
    expect(bReady.portalId).toBe('tactician_vitality');

    // Enter Round 0 combat -> verify combat cap includes full combatSeconds + overtimeSeconds (30 + 10 = 40s)!
    const r0 = getStageRoundDef(0);
    const combatStart = t0 + 600 + r0.prepSeconds * 1000 + 50;
    const cA = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, combatStart);
    expect(cA.clock.phase).toBe('combat');
    expect(cA.clock.phaseMaxSeconds).toBe(r0.combatSeconds + r0.overtimeSeconds);

    // Alice finishes at +8s, Bob is still fighting at +32s (inside Overtime!) -> MUST NOT cut off Bob!
    store.syncLiveMatchPlayer(matchId, alice.accountId, { combatFinishedRound: 0 }, combatStart + 8_000);
    const midOvertime = store.syncLiveMatchPlayer(matchId, bob.accountId, {}, combatStart + 32_000);
    expect(midOvertime.clock.roundIndex).toBe(0);
    expect(midOvertime.clock.phase).toBe('combat');

    // Bob finally finishes at +34s -> ALL humans enter transition together immediately!
    const bobDone = store.syncLiveMatchPlayer(matchId, bob.accountId, { combatFinishedRound: 0 }, combatStart + 34_000);
    expect(bobDone.clock.phase).toBe('transition');

    // Verify Carousel barrier (Round 6 = Stage 2-4): Alice finishes Carousel early -> waits until Bob finishes!
    match.roundIndex = 6;
    match.phase = 'prep';
    match.phaseEndsAt = combatStart + 65_000;
    const carA = store.syncLiveMatchPlayer(matchId, alice.accountId, { combatFinishedRound: 6 }, combatStart + 45_000);
    expect(carA.clock.roundIndex).toBe(6);
    expect(carA.clock.phase).toBe('prep');
    const carB = store.syncLiveMatchPlayer(matchId, bob.accountId, { combatFinishedRound: 6 }, combatStart + 47_000);
    expect(carB.clock.phase).toBe('transition');
  });

  it('spawns 100% bespoke non-humanoid 3D wild monster models across ALL PvE stages (1-2 through 6-7)', () => {
    const pveRoundIndices = [0, 1, 2, 9, 16, 23, 30, 37];
    for (const rIdx of pveRoundIndices) {
      const def = getStageRoundDef(rIdx);
      expect(def.kind).toBe('pve');
      expect(def.enemies.length).toBeGreaterThan(0);
      for (const e of def.enemies) {
        const cfg = UNIT_CONFIG_MAP[e.configId];
        expect(cfg, `Missing PvE monster config ${e.configId} at stage ${def.label}`).toBeDefined();
        expect(isPvEMonsterModelKey(cfg.modelKey), `PvE monster ${cfg.name} (${cfg.modelKey}) must use bespoke 3D creature model!`).toBe(true);
      }
    }
  });

  it('streams real-time bench purchases AND canonical single-simulation PvP combat frames (units + exact result) to opponent & spectators, clearing cleanly on next Prep', () => {
    const store = createStore();
    const room = store.createRoom(alice, '单源权威战斗流房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);

    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    // 1. Alice buys 2 heroes onto Bench Slots 0 & 1 -> Bob IMMEDIATELY sees Alice's bench units!
    store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        readyForMatch: true,
        board: [{ configId: 'soraka', star: 1, hex: { col: 3, row: 5 }, items: [] }],
        bench: [
          { configId: 'garen', star: 1, benchSlot: 0, items: [] },
          { configId: 'poppy', star: 1, benchSlot: 1, items: [] },
        ],
      },
      t0 + 400,
    );
    const bobPrep = store.syncLiveMatchPlayer(matchId, bob.accountId, { readyForMatch: true }, t0 + 500);
    const aliceBenchSeenByBob = bobPrep.players.find((p) => p.accountId === alice.accountId)?.bench ?? [];
    expect(aliceBenchSeenByBob).toHaveLength(2);
    expect(aliceBenchSeenByBob.map((b) => `${b.benchSlot}:${b.configId}`)).toEqual(['0:garen', '1:poppy']);

    // 2. Round 3 (Stage 2-1 PvP): Alice (canonical blueHost) streams live combat positions, HP, anim & canonical result!
    match.roundIndex = 3;
    match.phase = 'combat';
    match.phaseEndsAt = t0 + 40_000;
    store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        liveCombatRound: 3,
        liveCombatUnits: [
          {
            uid: 'p_1',
            configId: 'soraka',
            team: 'player',
            star: 2,
            x: 1.4,
            z: -2.2,
            rotY: 0.25,
            hp: 620,
            maxHp: 900,
            shield: 0,
            mana: 40,
            maxMana: 60,
            alive: true,
            anim: 'cast',
            items: [],
          },
          {
            uid: 'e_1',
            configId: 'yasuo',
            team: 'enemy',
            star: 2,
            x: -1.1,
            z: 1.8,
            rotY: 3.1,
            hp: 450,
            maxHp: 1100,
            shield: 120,
            mana: 20,
            maxMana: 50,
            alive: true,
            anim: 'attack',
            items: [],
          },
        ],
        liveCombatResult: {
          roundIndex: 3,
          winnerTeam: 'player',
          damageToLoser: 11,
          survivingAllies: 2,
          survivingEnemies: 0,
        },
        combatFinishedRound: 3,
      },
      t0 + 6_000,
    );

    // Bob (redPlayer mirror) AND Charlie (spectator) receive the EXACT SAME canonical unit coords, HP, anim & result!
    const bobCombat = store.syncLiveMatchPlayer(matchId, bob.accountId, {}, t0 + 6_200);
    const aliceStream = bobCombat.players.find((p) => p.accountId === alice.accountId)!;
    expect(aliceStream.liveCombatRound).toBe(3);
    expect(aliceStream.liveCombatUnits).toHaveLength(2);
    expect(aliceStream.liveCombatUnits[0]).toMatchObject({ uid: 'p_1', x: 1.4, z: -2.2, hp: 620, anim: 'cast' });
    expect(aliceStream.liveCombatResult).toMatchObject({ roundIndex: 3, winnerTeam: 'player', damageToLoser: 11 });

    // 3. After Bob finishes and transition completes -> server clears liveCombatUnits cleanly for Round 4 Prep!
    store.syncLiveMatchPlayer(matchId, bob.accountId, { combatFinishedRound: 3 }, t0 + 6_400);
    const r4 = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 20_000);
    expect(r4.clock.roundIndex).toBe(4);
    expect(r4.clock.phase).toBe('prep');
    expect(r4.players.find((p) => p.accountId === alice.accountId)!.liveCombatUnits).toEqual([]);
  });

  it('enforces 100% all-humans loading gate, live reconnect snapshot, single-active-match lock, surrender release & real-time AFK HP bleed', () => {
    const store = createStore();
    const room = store.createRoom(alice, '全员100%载入与重连房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);

    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    // 1. Strict 100% Loading Gate: Bob hits 100% while Alice is at 88% -> MUST stay in 'loading'!
    store.syncLiveMatchPlayer(matchId, bob.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 2000);
    const waitA = store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 88, readyForMatch: false }, t0 + 2200);
    expect(waitA.clock.phase).toBe('loading');
    expect(waitA.players.find((p) => p.accountId === alice.accountId)?.loadProgress).toBe(88);

    // Alice reaches 100% -> BOTH immediately flip from 'loading' -> 'prep' at the EXACT SAME moment!
    const allGo = store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 2800);
    expect(allGo.clock.phase).toBe('prep');
    expect(allGo.clock.roundIndex).toBe(0);

    // 2. Alice saves full in-match state (items, augments, xp, board, bench) and refreshes ->
    //    hasOngoingMatch blocks new match AND getActiveMatchSnapshotForAccount restores TRUE LIVE state!
    store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        level: 4,
        xp: 6,
        gold: 28,
        itemInventory: ['bf_sword', 'recurve_bow'],
        ownedAugments: ['cybernetic_implants'],
        board: [{ configId: 'ahri', star: 2, hex: { col: 3, row: 7 }, items: ['blue_buff'] }],
        bench: [{ configId: 'garen', star: 1, benchSlot: 0, items: [] }],
      },
      t0 + 4000,
    );
    expect(store.hasOngoingMatch(alice.accountId, t0 + 4500)).toBe(matchId);
    const reconnected = store.getActiveMatchSnapshotForAccount(alice.accountId, t0 + 5000);
    expect(reconnected).not.toBeNull();
    expect(reconnected!.matchId).toBe(matchId);
    const meReconn = reconnected!.players.find((p) => p.accountId === alice.accountId)!;
    expect(meReconn.level).toBe(4);
    expect(meReconn.xp).toBe(6);
    expect(meReconn.gold).toBe(28);
    expect(meReconn.itemInventory).toEqual(['bf_sword', 'recurve_bow']);
    expect(meReconn.ownedAugments).toEqual(['cybernetic_implants']);
    expect(meReconn.bench).toHaveLength(1);

    // 3. Explicit surrender releases account immediately from active-match lock!
    expect(store.surrenderMatch(matchId, bob.accountId)).toBe(true);
    expect(store.hasOngoingMatch(bob.accountId, t0 + 6000)).toBeNull();
  });

  it('freezes deterministic PvP combat snapshots, syncs unique viewingBoardId Little Legend presence, resets home after combat, and enforces full-lobby carousel sync', () => {
    // 1. Deterministic PRNG produces 100% bit-identical sequences across both clients
    const seedA = hashStringToSeed('match123:3:acc_alice:acc_bob');
    const seedB = hashStringToSeed('match123:3:acc_alice:acc_bob');
    expect(seedA).toBe(seedB);
    const rngA = createSeededRng(seedA);
    const rngB = createSeededRng(seedB);
    const seqA = Array.from({ length: 12 }, () => rngA());
    const seqB = Array.from({ length: 12 }, () => rngB());
    expect(seqA).toEqual(seqB);

    const store = createStore();
    const room = store.createRoom(alice, '同步决斗与侦察位房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);
    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 500);
    store.syncLiveMatchPlayer(matchId, bob.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 600);

    // Jump into Round 3 (Stage 2-1 PvP) Prep with Alice paired vs Bob to verify frozen HvH CombatPairSnapshot
    match.roundIndex = 3;
    match.phase = 'prep';
    match.phaseStartedAt = t0 + 2_000;
    match.phaseEndsAt = t0 + 12_000;
    const bots6 = [...match.players.values()].filter((p) => !p.isHuman).map((p) => p.accountId);
    match.roundPairings.set(3, {
      [alice.accountId]: bob.accountId,
      [bob.accountId]: alice.accountId,
      [bots6[0]]: bots6[1],
      [bots6[1]]: bots6[0],
      [bots6[2]]: bots6[3],
      [bots6[3]]: bots6[2],
      [bots6[4]]: bots6[5],
      [bots6[5]]: bots6[4],
    });

    // 2. Alice scouts Bob's board -> viewingBoardId uniquely switches to Bob (so Alice leaves her home board!)
    const aliceScout = store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        viewingBoardId: bob.accountId,
        board: [{ configId: 'ahri', star: 2, hex: { col: 3, row: 7 }, items: ['gold_collector'] }],
      },
      t0 + 4_000,
    );
    expect(aliceScout.players.find((p) => p.accountId === alice.accountId)?.viewingBoardId).toBe(bob.accountId);
    expect(aliceScout.clock.phaseStartedAt).toBe(t0 + 2_000);
    expect(aliceScout.clock.phaseEndsAt).toBe(t0 + 12_000);

    store.syncLiveMatchPlayer(
      matchId,
      bob.accountId,
      {
        board: [{ configId: 'garen', star: 2, hex: { col: 3, row: 4 }, items: ['sunfire_cape'] }],
      },
      t0 + 4_500,
    );

    // 3. Prep timer expires -> server transitions to combat AND freezes IDENTICAL CombatPairSnapshot for BOTH!
    const aliceCombat = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 12_500);
    const bobCombat = store.syncLiveMatchPlayer(matchId, bob.accountId, {}, t0 + 12_600);
    expect(aliceCombat.clock.phase).toBe('combat');
    expect(aliceCombat.combatSnapshot).toBeDefined();
    expect(bobCombat.combatSnapshot).toBeDefined();
    expect(aliceCombat.combatSnapshot!.seed).toBe(bobCombat.combatSnapshot!.seed);
    expect(aliceCombat.combatSnapshot!.startedAt).toBe(bobCombat.combatSnapshot!.startedAt);
    expect(aliceCombat.combatSnapshot!.blueBoard).toHaveLength(1);
    expect(aliceCombat.combatSnapshot!.redBoard).toHaveLength(1);

    // 4. Both humans finish combat -> waits for Bot-vs-Bot battles -> transition -> Round 4 Prep -> ALL away Little Legends auto-return home!
    store.syncLiveMatchPlayer(matchId, alice.accountId, { combatFinishedRound: 3 }, t0 + 16_000);
    store.syncLiveMatchPlayer(matchId, bob.accountId, { combatFinishedRound: 3 }, t0 + 16_100);
    const botDoneT = Math.max(t0 + 42_000, match.botBattlesFinishAt + 200);
    store.syncLiveMatchPlayer(matchId, alice.accountId, {}, botDoneT); // Bot battles finish -> enters transition
    const r4 = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, botDoneT + 4_000); // Transition finishes -> Round 4 Prep
    expect(r4.clock.roundIndex).toBe(4);
    expect(r4.clock.phase).toBe('prep');
    expect(r4.players.find((p) => p.accountId === alice.accountId)?.viewingBoardId).toBe(alice.accountId);

    // 5. Carousel Round (Stage 2-4, roundIndex = 6): Alice picks first -> MUST STAY in Carousel until Bob & Bots pick too!
    match.roundIndex = 6;
    match.phase = 'prep';
    match.phaseStartedAt = t0 + 50_000;
    match.phaseEndsAt = t0 + 75_000;
    const afterAlicePick = store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      { combatFinishedRound: 6 },
      t0 + 55_000,
    );
    expect(afterAlicePick.clock.phase).toBe('prep'); // Still in Carousel waiting for Bob!
    expect(afterAlicePick.clock.finishedHumansCount).toBe(1);

    // Once Bob & Bots have had time to draft (12s+) -> ALL transition together!
    const afterBothPick = store.syncLiveMatchPlayer(
      matchId,
      bob.accountId,
      { combatFinishedRound: 6 },
      t0 + 62_000,
    );
    expect(afterBothPick.clock.phase).toBe('transition');
  });

  it('rotates 2 humans + 6 bots fairly through ALL 7 opponents with ZERO consecutive repeat matchups (pokemonAutoChess selectOptimalMatchups)', () => {
    const store = createStore();
    const room = store.createRoom(alice, '全员公平轮换房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);
    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 400);
    store.syncLiveMatchPlayer(matchId, bob.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 500);

    // Collect Alice's opponents across 7 consecutive PvP rounds (2-1, 2-2, 2-3, 2-5, 2-6, 3-1, 3-2)
    const pvpRounds = [3, 4, 5, 7, 8, 10, 11];
    const aliceOpps: string[] = [];
    for (let idx = 0; idx < pvpRounds.length; idx++) {
      const r = pvpRounds[idx];
      match.roundIndex = r;
      match.phase = 'prep';
      match.phaseEndsAt = t0 + 10_000 + idx * 1000;
      const sync = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 1000 + idx * 1000);
      const opp = sync.pairings[alice.accountId];
      expect(opp).toBeTruthy();
      expect(opp).not.toBe(alice.accountId);
      aliceOpps.push(opp);
    }

    // MUST face ALL 7 unique opponents (all 6 bots + Bob) across 7 PvP rounds — ZERO repeats!
    expect(new Set(aliceOpps).size).toBe(7);
    // Specifically verify Alice fights bots (not stuck fighting Bob every round!)
    expect(aliceOpps.filter((id) => id === bob.accountId).length).toBe(1);
    expect(aliceOpps.filter((id) => id !== bob.accountId).length).toBe(6);
  });

  it('syncs ground loot orbs for spectators and caps Bot-only combat duration when all real humans are eliminated (no fake overtime)', () => {
    const store = createStore();
    const room = store.createRoom(alice, '观战法球与机器人时长房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);
    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        loadProgress: 100,
        readyForMatch: true,
        groundOrbs: [
          { tier: 'blue', x: -1.5, z: -2.0 },
          { tier: 'gold', x: 2.2, z: -1.1 },
        ],
      },
      t0 + 400,
    );
    store.syncLiveMatchPlayer(matchId, bob.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 500);

    const specSnap = store.getSpectateSnapshot(matchId, 'spectator_1', t0 + 600);
    const aliceSpec = specSnap.players.find((p) => p.accountId === alice.accountId);
    expect(aliceSpec?.groundOrbs?.length).toBe(2);
    expect(aliceSpec?.groundOrbs?.[1].tier).toBe('gold');

    // Eliminate ALL real humans -> advance Prep -> Combat -> verify Bot-only combat cap is <= 18s (zero 40s fake overtime!)
    store.syncLiveMatchPlayer(matchId, alice.accountId, { surrendered: true }, t0 + 700);
    store.syncLiveMatchPlayer(matchId, bob.accountId, { surrendered: true }, t0 + 800);
    const r0 = getStageRoundDef(0);
    const afterPrep = t0 + 500 + r0.prepSeconds * 1000 + 100;
    const botCombatSnap = store.getSpectateSnapshot(matchId, 'spectator_1', afterPrep);
    expect(botCombatSnap.clock.phase).toBe('combat');
    expect(botCombatSnap.clock.phaseMaxSeconds).toBeLessThanOrEqual(18);
  });

  it('synchronizes identical 1-8 placements on 100 HP ties, keeps loadProgress monotonic, accelerates all-done transitions to 3s, and preserves persistent squad room lifecycle', () => {
    const store = createStore();
    const room = store.createRoom(alice, '持久开黑车队房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);

    const { room: startedRoom, match } = store.startRoomMatch(room.roomCode, alice.accountId);
    // Immediately after startRoomMatch, ALL seated humans MUST have inMatch=true so clients transition cleanly into Loading!
    expect(startedRoom.seats.find((s) => s?.accountId === alice.accountId)?.inMatch).toBe(true);
    expect(startedRoom.seats.find((s) => s?.accountId === bob.accountId)?.inMatch).toBe(true);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    // 1. Monotonic loadProgress (#8): once Alice hits 100%, a stale 85% engine packet MUST NEVER downgrade her!
    store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 200);
    const afterStale = store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 85, readyForMatch: false }, t0 + 300);
    const aliceLoad = afterStale.players.find((p) => p.accountId === alice.accountId)!;
    expect(aliceLoad.loadProgress).toBe(100);
    expect(aliceLoad.readyForMatch).toBe(true);

    // Bob hits 100% (even without explicit readyForMatch flag) -> auto-promotes to readyForMatch & enters Prep immediately!
    const bobSync = store.syncLiveMatchPlayer(matchId, bob.accountId, { loadProgress: 100 }, t0 + 400);
    expect(bobSync.clock.phase).toBe('prep');

    // 2. Identical 1-8 placement order on 100 HP ties (#1): Alice & Bob see EXACT SAME placement list!
    const aliceSync = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 450);
    const aliceOrder = aliceSync.players.map((p) => `${p.placement}:${p.accountId}`);
    const bobOrder = bobSync.players.map((p) => `${p.placement}:${p.accountId}`);
    expect(aliceOrder).toEqual(bobOrder);

    // 3. Bots are treated as real players: combat waits for Bot battles to finish before fast 3s transition!
    const r0 = getStageRoundDef(0);
    const combatT = t0 + 400 + r0.prepSeconds * 1000 + 100;
    store.syncLiveMatchPlayer(matchId, alice.accountId, { combatFinishedRound: 0 }, combatT);
    const stillWaitingBots = store.syncLiveMatchPlayer(matchId, bob.accountId, { combatFinishedRound: 0 }, combatT + 100);
    expect(stillWaitingBots.clock.phase).toBe('combat');
    const allDone = store.syncLiveMatchPlayer(matchId, bob.accountId, { combatFinishedRound: 0 }, combatT + 19_000);
    expect(allDone.clock.phase).toBe('transition');
    expect(allDone.clock.phaseMaxSeconds).toBeLessThanOrEqual(3);

    // 4. Persistent Squad Room (#7):
    // Alice surrenders early -> returns to the EXACT same original room while Bob is still inMatch!
    store.surrenderMatch(matchId, alice.accountId);
    const aliceRoom = store.getActiveRoomForAccount(alice.accountId);
    expect(aliceRoom).not.toBeNull();
    expect(aliceRoom!.roomCode).toBe(room.roomCode);
    expect(aliceRoom!.status).toBe('matched');
    const aliceSeat = aliceRoom!.seats.find((s) => s?.accountId === alice.accountId)!;
    const bobSeat = aliceRoom!.seats.find((s) => s?.accountId === bob.accountId)!;
    expect(aliceSeat.inMatch).toBe(false);
    expect(bobSeat.inMatch).toBe(true);
    expect(bobSeat.matchHp).toBeGreaterThan(0);

    // Host cannot start next match while Bob is still fighting!
    expect(() => store.startRoomMatch(room.roomCode, alice.accountId)).toThrow(/队友正在对局中/);

    // Once Bob also finishes/surrenders -> original room AUTOMATICALLY resets to 'waiting' for immediate rematch!
    store.surrenderMatch(matchId, bob.accountId);
    const unlockedRoom = store.getActiveRoomForAccount(alice.accountId)!;
    expect(unlockedRoom.roomCode).toBe(room.roomCode);
    expect(unlockedRoom.status).toBe('waiting');
    expect(unlockedRoom.matchId).toBeNull();
    expect(unlockedRoom.seats.filter((s) => s?.isHuman).length).toBe(2);
    expect(unlockedRoom.seats.filter((s) => s?.isHuman).every((s) => !s!.inMatch && !s!.ready)).toBe(true);
  });

  it('never double-deducts HP when a defeated human sends locally-deducted hp alongside battleReport in PvE, PvB, or HvH', () => {
    const store = createStore();
    const room = store.createRoom(alice, '防重复扣血回归房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);

    const { match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const matchId = match.matchId;
    const t0 = match.createdAt;
    store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 200);
    store.syncLiveMatchPlayer(matchId, bob.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 300);

    // 1. PvE Defeat (Round 0): Alice loses -4 HP -> sends BOTH `hp: 96` AND `battleReport: damageTakenBySelf=4`
    // Server MUST deduct ONCE (100 - 4 = 96), NEVER twice (92)!
    const pveRes = store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        hp: 96,
        battleReport: {
          roundIndex: 0,
          opponentId: null,
          won: false,
          survivingAllies: 0,
          survivingEnemies: 2,
          damageDealtToOpponent: 0,
          damageTakenBySelf: 4,
        },
      },
      t0 + 500,
    );
    expect(pveRes.players.find((p) => p.accountId === alice.accountId)!.hp).toBe(96);

    // 2. PvP Human vs Bot Defeat (Round 3): Alice loses -10 HP -> sends BOTH `hp: 86` AND `battleReport: damageTakenBySelf=10`
    // Server MUST deduct ONCE (96 - 10 = 86), NEVER twice (76)!
    const anyBotId = [...match.players.values()].find((p) => !p.isHuman)!.accountId;
    const pvbRes = store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        hp: 86,
        battleReport: {
          roundIndex: 3,
          opponentId: anyBotId,
          won: false,
          survivingAllies: 0,
          survivingEnemies: 4,
          damageDealtToOpponent: 0,
          damageTakenBySelf: 10,
        },
      },
      t0 + 1000,
    );
    expect(pvbRes.players.find((p) => p.accountId === alice.accountId)!.hp).toBe(86);

    // 3. PvP Human vs Human Defeat (Round 4): Bob loses -12 HP -> sends `hp: 88` first, then Alice sends canonical win `damageDealtToOpponent: 12`
    // Bob MUST end at EXACTLY 88 HP (NEVER 76 HP)!
    store.syncLiveMatchPlayer(
      matchId,
      bob.accountId,
      {
        hp: 88,
        battleReport: {
          roundIndex: 4,
          opponentId: alice.accountId,
          won: false,
          survivingAllies: 0,
          survivingEnemies: 5,
          damageDealtToOpponent: 0,
          damageTakenBySelf: 12,
        },
      },
      t0 + 1500,
    );
    const hvhRes = store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        hp: 86,
        battleReport: {
          roundIndex: 4,
          opponentId: bob.accountId,
          won: true,
          survivingAllies: 5,
          survivingEnemies: 0,
          damageDealtToOpponent: 12,
          damageTakenBySelf: 0,
        },
      },
      t0 + 1600,
    );
    expect(hvhRes.players.find((p) => p.accountId === bob.accountId)!.hp).toBe(88);
    expect(hvhRes.players.find((p) => p.accountId === alice.accountId)!.hp).toBe(86);
  });

  it('serves identical server-authoritative 9-slot Shared Carousel to all real humans and enforces atomic first-come-first-served hero claims', () => {
    const store = createStore();
    const room = store.createRoom(alice, '共享选秀同步测试', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);
    const { match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    store.syncLiveMatchPlayer(matchId, alice.accountId, { readyForMatch: true }, t0 + 100);
    store.syncLiveMatchPlayer(matchId, bob.accountId, { readyForMatch: true }, t0 + 200);

    // Jump into Carousel round (roundIndex = 6 => Stage 2-4 Carousel)
    match.roundIndex = 6;
    match.phase = 'carousel';
    match.phaseEndsAt = t0 + 30_000;

    const sAlice = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 500);
    const sBob = store.syncLiveMatchPlayer(matchId, bob.accountId, {}, t0 + 510);

    expect(sAlice.carouselSlots).toBeDefined();
    expect(sAlice.carouselSlots!.length).toBe(9);
    // Exact same 9 champions & items on BOTH human clients!
    expect(sAlice.carouselSlots!.map((s) => `${s.configId}:${s.itemId}`)).toEqual(
      sBob.carouselSlots!.map((s) => `${s.configId}:${s.itemId}`),
    );

    // Alice claims slot 3 first -> succeeds!
    const claimA = store.syncLiveMatchPlayer(matchId, alice.accountId, { carouselClaimSlot: 3 }, t0 + 800);
    expect(claimA.carouselSlots![3].claimedBy).toBe(alice.accountId);

    // Bob tries to claim the SAME slot 3 -> MUST stay owned by Alice (atomic first-come-first-served)!
    const claimBConflict = store.syncLiveMatchPlayer(matchId, bob.accountId, { carouselClaimSlot: 3 }, t0 + 850);
    expect(claimBConflict.carouselSlots![3].claimedBy).toBe(alice.accountId);

    // Bob claims free slot 5 -> succeeds!
    const claimB = store.syncLiveMatchPlayer(matchId, bob.accountId, { carouselClaimSlot: 5 }, t0 + 900);
    expect(claimB.carouselSlots![3].claimedBy).toBe(alice.accountId);
    expect(claimB.carouselSlots![5].claimedBy).toBe(bob.accountId);
  });

  it('ranks early Stage 1-3 surrender strictly at #8 (NEVER #1 Chicken Dinner) and accounts for prior eliminations', () => {
    const store = createStore();
    const room = store.createRoom(alice, '投降排名校验房', 'ranked');
    store.toggleReady(room.roomCode, alice.accountId);
    const { match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    // Initial sync at Stage 1-2/1-3: all 8 players alive at 100 HP
    const preSync = store.syncLiveMatchPlayer(matchId, alice.accountId, { readyForMatch: true }, t0 + 500);
    expect(preSync.players.filter((p) => p.alive)).toHaveLength(8);

    // Alice surrenders early while all 7 bots are still alive -> MUST be ranked #8 (last), NEVER #1!
    const ok = store.surrenderMatch(matchId, alice.accountId);
    expect(ok).toBe(true);
    const postSync = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, t0 + 900);
    const aliceRow = postSync.players.find((p) => p.accountId === alice.accountId)!;
    expect(aliceRow.alive).toBe(false);
    expect(aliceRow.hp).toBe(0);
    expect(aliceRow.placement).toBe(8);
  });

  it('deducts defeated AI bot HP IMMEDIATELY upon receiving PvP battleReport (never stuck at 100 HP until next Prep)', () => {
    const store = createStore();
    const room = store.createRoom(alice, '即时扣血验证房', 'ranked');
    store.toggleReady(room.roomCode, alice.accountId);
    const { match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    store.syncLiveMatchPlayer(matchId, alice.accountId, { readyForMatch: true }, t0 + 200);
    // Jump to Stage 2-1 PvP (roundIndex = 3)
    match.roundIndex = 3;
    match.phase = 'combat';
    match.phaseEndsAt = t0 + 40_000;
    const targetBot = Array.from(match.players.values()).find((p) => !p.isHuman)!;
    expect(targetBot.hp).toBe(100);

    // Human wins PvP and sends battleReport dealing 22 damage -> bot HP MUST drop to 78 IMMEDIATELY in the same sync response!
    const res = store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      {
        roundIndex: 3,
        battleReport: {
          roundIndex: 3,
          opponentId: targetBot.accountId,
          won: true,
          survivingAllies: 5,
          survivingEnemies: 0,
          damageDealtToOpponent: 22,
          damageTakenBySelf: 0,
        },
      },
      t0 + 15_000,
    );
    const updatedBot = res.players.find((p) => p.accountId === targetBot.accountId)!;
    expect(updatedBot.hp).toBe(78);
  });

  it('authoritative Shared Carousel: resets all 8 players to distinct gates, enforces 3s lock, streams human movement & atomic claims, and persists Bot drafted heroes & items into bench + itemInventory', () => {
    const store = createStore();
    const room = store.createRoom(alice, '选秀全员联机与Bot真入库房', 'ranked');
    store.joinRoom(room.roomCode, bob);
    store.toggleReady(room.roomCode, alice.accountId);
    store.toggleReady(room.roomCode, bob.accountId);
    const { match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    const pushedFrames: Array<{ participants: Array<{ id: string; x: number; z: number; released: boolean }> }> = [];
    store.onCarouselPush = (_mid, payload) => {
      pushedFrames.push(payload);
    };

    // Finish loading
    store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 100);
    store.syncLiveMatchPlayer(matchId, bob.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 200);

    // Jump into Stage 2-4 Carousel (roundIndex = 6) cleanly via transition
    match.roundIndex = 5;
    match.phase = 'transition';
    match.phaseStartedAt = t0 + 10_000;
    match.phaseEndsAt = t0 + 12_000;
    const carouselStart = t0 + 12_100;
    const enterRes = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, carouselStart);
    expect(enterRes.clock.roundIndex).toBe(6);
    expect(getStageRoundDef(6).kind).toBe('carousel');
    expect(enterRes.carouselSlots?.length).toBe(9);

    // 1. All 8 players MUST be reset to distinct perimeter gates (~radius 10.6), NOT stale chessboard (-8.55, -7.15)
    const gateCoords = new Set(
      enterRes.players.map((p) => `${p.littleLegendPos?.x},${p.littleLegendPos?.z}`),
    );
    expect(gateCoords.size).toBe(8);

    // 2. Before 3s lock expires, human movement & claim attempts MUST be rejected!
    const earlyMove = store.handleCarouselInput(
      matchId,
      alice.accountId,
      { x: 0, z: 0, claimSlot: 0 },
      carouselStart + 1500,
    );
    expect(earlyMove?.slots.find((s) => s.slotIndex === 0)?.claimedBy).toBeNull();

    // 3. After 3s release, Alice moves & claims an available slot -> Bob sees Alice's live movement & slot locked; Bob cannot double-claim it!
    const aliceTargetSlot = earlyMove!.slots.find((s) => s.claimedBy === null)!.slotIndex;
    const aliceClaim = store.handleCarouselInput(
      matchId,
      alice.accountId,
      { x: 3.2, z: -2.4, claimSlot: aliceTargetSlot },
      carouselStart + 3200,
    );
    expect(aliceClaim?.slots.find((s) => s.slotIndex === aliceTargetSlot)?.claimedBy).toBe(alice.accountId);
    expect(aliceClaim?.participants.find((p) => p.id === alice.accountId)?.x).toBe(3.2);
    expect(pushedFrames.length).toBeGreaterThan(0);

    // Bob tries to steal Alice's slot -> rejected; claims an available unclaimed slot -> succeeds!
    const bobStealAttempt = store.handleCarouselInput(
      matchId,
      bob.accountId,
      { x: 2.1, z: 1.5, claimSlot: aliceTargetSlot },
      carouselStart + 3300,
    );
    expect(bobStealAttempt?.slots.find((s) => s.slotIndex === aliceTargetSlot)?.claimedBy).toBe(alice.accountId);
    const freeSlotForBob = bobStealAttempt!.slots.find((s) => s.claimedBy === null)!;
    const bobClaim = store.handleCarouselInput(
      matchId,
      bob.accountId,
      { x: 2.1, z: 1.5, claimSlot: freeSlotForBob.slotIndex },
      carouselStart + 3400,
    );
    expect(bobClaim?.slots.find((s) => s.slotIndex === freeSlotForBob.slotIndex)?.claimedBy).toBe(bob.accountId);

    // 4. Advance Carousel through Bot picking & completion -> EVERY alive Bot MUST genuinely have drafted hero & item in bench/itemInventory!
    const botsBefore = new Map(
      enterRes.players
        .filter((p) => !p.isHuman)
        .map((b) => [b.accountId, (b.itemInventory?.length ?? 0)]),
    );
    let tickT = carouselStart + 4600;
    for (let i = 0; i < 40; i++) {
      tickT += 400;
      store.syncLiveMatchPlayer(matchId, alice.accountId, {}, tickT);
    }
    const postCarousel = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, tickT + 5000);
    const aliveBotsAfter = postCarousel.players.filter((p) => !p.isHuman && p.alive);
    expect(aliveBotsAfter.length).toBeGreaterThan(0);
    for (const bot of aliveBotsAfter) {
      // Every Bot MUST have received its Carousel item into `itemInventory` (or equipped onto board during next prep)
      const totalItems =
        (bot.itemInventory?.length ?? 0) +
        bot.board.reduce((s, u) => s + u.items.length, 0) +
        (bot.bench?.reduce((s, u) => s + u.items.length, 0) ?? 0);
      expect(totalItems).toBeGreaterThan(botsBefore.get(bot.accountId) ?? 0);
    }
  });

  it('never cuts off ongoing Bot-vs-Bot battles when all humans finish early, and strips unused liveCombatUnits from /sync payload', () => {
    const store = createStore();
    const room = store.createRoom(alice, 'Bot真实战斗完结与瘦身房', 'ranked');
    store.toggleReady(room.roomCode, alice.accountId);
    const { match } = store.startRoomMatch(room.roomCode, alice.accountId);
    const matchId = match.matchId;
    const t0 = match.createdAt;

    store.syncLiveMatchPlayer(matchId, alice.accountId, { loadProgress: 100, readyForMatch: true }, t0 + 100);
    // Advance to Stage 2-1 PvP (roundIndex = 3) prep -> combat
    match.roundIndex = 2;
    match.phase = 'transition';
    match.phaseStartedAt = t0 + 1000;
    match.phaseEndsAt = t0 + 2000;
    const prepT = t0 + 2100;
    const prepRes = store.syncLiveMatchPlayer(matchId, alice.accountId, {}, prepT);
    expect(prepRes.clock.roundIndex).toBe(3);
    expect(prepRes.poolRemaining).toBeDefined();

    const r3 = getStageRoundDef(3);
    const combatStart = prepT + r3.prepSeconds * 1000 + 100;
    // Alice finishes her PvP battle very early (only 3 seconds into combat!)
    const earlyFinish = store.syncLiveMatchPlayer(
      matchId,
      alice.accountId,
      { roundIndex: 3, combatFinishedRound: 3 },
      combatStart + 3000,
    );
    // MUST stay in 'combat' while real simulated Bot-vs-Bot battles are still fighting!
    expect(earlyFinish.clock.phase).toBe('combat');
    expect(earlyFinish.poolRemaining).toBeUndefined();
    expect(match.roundScheduledBotBattles.get(3)?.length).toBeGreaterThan(0);

    // Once past the last scheduled Bot battle's true `finishAt`, combat transitions cleanly!
    const afterAllBots = Math.max(match.botBattlesFinishAt + 200, combatStart + 3500);
    const doneRes = store.syncLiveMatchPlayer(matchId, alice.accountId, { roundIndex: 3 }, afterAllBots);
    expect(doneRes.clock.phase).toBe('transition');
  });
});
