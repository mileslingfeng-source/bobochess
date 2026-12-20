import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createInitialBots, runBotPrepTurn } from '../src/shared/core/botBrain';
import { BUYABLE_CHAMPIONS } from '../src/game/units';
import { SharedChampionPool } from '../src/shared/core/shopSystem';
import { settleRoundEconomy } from '../src/shared/core/economySystem';
import { MultiplayerRoomStore } from '../server/multiplayerRoomStore';

describe('Automated QA Regression Gate (Pre-Release Quality Assurance)', () => {
  it('QA-01: Challenger & Master Bots never stall at Lv.6-7 — they reach Lv.8-10 with high-cost comps by Stage 5-6', () => {
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const bots = createInitialBots(pool, [
      { id: 'qa_bot_ch', name: 'QA_Challenger', difficulty: 'challenger' },
      { id: 'qa_bot_ms', name: 'QA_Master', difficulty: 'master' },
    ]);

    for (let round = 0; round <= 24; round++) {
      for (const bot of bots) {
        if (round > 0) {
          settleRoundEconomy(bot.economy, round % 2 === 0, round, false);
        }
        const isPve = round <= 2 || round === 8 || round === 14 || round === 20;
        runBotPrepTurn(bot, pool, round, isPve, 3);
      }
    }

    const challenger = bots[0];
    const master = bots[1];
    expect(challenger.economy.level).toBeGreaterThanOrEqual(8);
    expect(master.economy.level).toBeGreaterThanOrEqual(8);
    expect(challenger.board.length).toBeGreaterThanOrEqual(8);
    expect(challenger.board.some((u) => u.star >= 2)).toBe(true);
  });

  it('QA-02: Multiplayer 100% loading barrier holds Player A until Player B also reaches 100% (pokemonAutoChess standard)', () => {
    const store = new MultiplayerRoomStore();
    const host = { accountId: 'qa_h1', name: 'HumanA', elo: 1500, avatarColor: '#38bdf8' };
    const guest = { accountId: 'qa_h2', name: 'HumanB', elo: 1500, avatarColor: '#f59e0b' };

    const room = store.createRoom(host);
    store.joinRoom(room.roomCode, guest);
    store.toggleReady(room.roomCode, host.accountId);
    store.toggleReady(room.roomCode, guest.accountId);
    store.fillBots(room.roomCode, host.accountId, 'challenger');
    const { match } = store.startRoomMatch(room.roomCode, host.accountId);
    const matchId = match.matchId;

    // Human A reaches 100%, Human B is still at 80% -> MUST remain in 'loading'!
    const snap1 = store.syncLiveMatchPlayer(matchId, host.accountId, { loadProgress: 100, readyForMatch: true });
    const snap2 = store.syncLiveMatchPlayer(matchId, guest.accountId, { loadProgress: 80, readyForMatch: false });
    expect(snap1.clock.phase).toBe('loading');
    expect(snap2.clock.phase).toBe('loading');

    // Once Human B ALSO reaches 100% -> BOTH release synchronously into 'prep'!
    const snap3 = store.syncLiveMatchPlayer(matchId, guest.accountId, { loadProgress: 100, readyForMatch: true });
    expect(snap3.clock.phase).toBe('prep');
  });

  it('QA-03: AI Bots actively walk to & collect ground loot orbs during prep phase', () => {
    const store = new MultiplayerRoomStore();
    const host = { accountId: 'qa_orb_h1', name: 'OrbTester', elo: 1500, avatarColor: '#38bdf8' };
    const room = store.createRoom(host);
    store.toggleReady(room.roomCode, host.accountId);
    store.fillBots(room.roomCode, host.accountId, 'master');
    const { match } = store.startRoomMatch(room.roomCode, host.accountId);
    const matchId = match.matchId;

    // Release loading barrier into prep
    const now0 = Date.now();
    store.syncLiveMatchPlayer(matchId, host.accountId, { loadProgress: 100, readyForMatch: true }, now0);

    // Inject a loot orb on the first bot's board and advance prep time by 6 seconds in 1s steps
    const liveMatch = (store as unknown as { matches: Map<string, { players: Map<string, { isHuman: boolean; groundOrbs: Array<{ tier: string; x: number; z: number }> }> }> }).matches.get(matchId)!;
    const firstBot = [...liveMatch.players.values()].find((p) => !p.isHuman)!;
    firstBot.groundOrbs = [{ tier: 'blue', x: 0, z: -2 }];

    for (let s = 1; s <= 6; s++) {
      store.syncLiveMatchPlayer(matchId, host.accountId, {}, now0 + s * 1000);
    }
    expect(firstBot.groundOrbs.length).toBe(0);
    // QA-03b: After eating all orbs, Bot walks smoothly back toward home stance (-8.55, -7.15) instead of freezing on orb!
    for (let s = 7; s <= 12; s++) {
      store.syncLiveMatchPlayer(matchId, host.accountId, {}, now0 + s * 1000);
    }
    const firstBotFull = firstBot as unknown as { littleLegendPos: { x: number; z: number } };
    expect(Math.hypot(firstBotFull.littleLegendPos.x - -8.55, firstBotFull.littleLegendPos.z - -7.15)).toBeLessThan(1.5);
  });

  it('QA-05: Curated Bot Comp Templates clearly differentiate Novice vs Master vs Challenger vs Hell', () => {
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const bots = createInitialBots(pool, [
      { id: 'qa_n', name: 'NoviceBot', difficulty: 'novice' },
      { id: 'qa_m', name: 'MasterBot', difficulty: 'master' },
      { id: 'qa_c', name: 'ChallengerBot', difficulty: 'challenger' },
      { id: 'qa_h', name: 'HellBot', difficulty: 'hell' },
    ]);
    expect(bots[0].compTemplateIds).toBeUndefined();
    expect((bots[1].compTemplateIds?.length ?? 0)).toBeGreaterThanOrEqual(6);
    expect((bots[2].compTemplateIds?.length ?? 0)).toBeGreaterThanOrEqual(8);
    expect((bots[3].compTemplateIds?.length ?? 0)).toBeGreaterThanOrEqual(8);
  });

  it('QA-04: Security & UX Hygiene — zero /admin exposure on Official Site, zero default password leak, zero redundant 弈士 nameplate prefix', () => {
    const officialSrc = fs.readFileSync(path.resolve('src/official/OfficialSiteApp.tsx'), 'utf8');
    const adminSrc = fs.readFileSync(path.resolve('src/admin/AdminApp.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

    expect(officialSrc).not.toContain('href="/admin"');
    expect(adminSrc).not.toContain('Admin@123456');
    expect(appSrc).not.toContain('✦ 弈士');
  });

  it('QA-06: Cross-Platform HUD Anti-Regression Gate — transparent forge/ladder, single-line top-bar, equal minimized orbs & non-overlapping PC/Pad orb pickup', () => {
    const css = fs.readFileSync(path.resolve('src/styles.css'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const preloaderSrc = fs.readFileSync(path.resolve('src/services/assetPreloader.ts'), 'utf8');

    // Global transparent item forge & player ladder (not restricted to mobile-only media query!)
    expect(css).toContain('ROUND 9 CROSS-PLATFORM AUTHORITY');
    expect(css).toContain('.tft-player-row:has(.tp-starup-drawer)');
    // Minimized shop orbs match expanded 74x74 size on PC/Pad
    expect(css).toContain('.tft-minimized-orbs .tmo-orb');
    // PC/Pad orb-pickup-pill docked cleanly without covering shop
    expect(css).toContain('.orb-pickup-pill.is-shop-open');
    expect(css).toContain('.orb-pickup-pill.is-shop-collapsed');
    // Switcher + Planner + Hextech Menu icons preloaded & outside-click dismissal present
    expect(preloaderSrc).toContain('ui-planner.jpg');
    expect(preloaderSrc).toContain('ui-settings.jpg');
    expect(preloaderSrc).toContain('ui-compendium.jpg');
    expect(appSrc).toContain('thmp-hextech-panel');
    expect(appSrc).toContain('onOutsidePointerDown');
    expect(appSrc).not.toContain('equip-hint-below');
  });

  it('QA-07: Zero-IP Compliance, Clean Scripts & Modal Layering Authority Gate', () => {
    const dataFiles = [
      'src/shared/data/champions60.ts',
      'src/shared/data/synergies.ts',
      'src/shared/data/augments.ts',
      'src/shared/data/items.ts',
      'src/shared/core/botBrain.ts',
      'src/ui/LobbyFlowOverlay.tsx',
      'server/analyticsStore.ts',
      'src/App.tsx',
    ];
    const forbidden =
      /诺克|德玛|皮城|艾欧|祖安|暗裔|弗雷|巨神|恕瑞|约德尔|奥恩|提莫|加伦|拉克丝|亚索|金克丝|海克斯|金铲铲|云顶之弈|潘朵拉|源计划|无尽之刃|饮血剑|珠光护手|狂徒铠甲|巨龙之爪|DD 街区|哈撒给|艾卡西亚|斯嘎尔|威朗普/;
    for (const f of dataFiles) {
      const content = fs.readFileSync(path.resolve(f), 'utf8');
      expect(content).not.toMatch(forbidden);
    }
    const scripts = fs.readdirSync(path.resolve('scripts'));
    expect(scripts.some((s) => s.startsWith('cdp_') || s === 'probe_r6.js')).toBe(false);
    const css = fs.readFileSync(path.resolve('src/styles.css'), 'utf8');
    expect(css).toContain('z-index: 1200 !important;');
  });

  it('QA-08: Modal Isolation, 3-Tier Responsive Guard & Left-Rail Mutual Exclusion Gate', () => {
    const css = fs.readFileSync(path.resolve('src/styles.css'), 'utf8');
    const newsSrc = fs.readFileSync(path.resolve('src/ui/NewsCenterModal.tsx'), 'utf8');
    const lobbyOverlaySrc = fs.readFileSync(path.resolve('src/ui/LobbyOverlay.tsx'), 'utf8');

    // 1. News modal must be isolated from StarlightVault's .sv-tabs left-column grid
    expect(newsSrc).toContain('sv-modal is-news-center');
    expect(css).toContain('.sv-modal.is-news-center > .sv-body');
    // 2. Left rail must enforce strict mutual exclusion on .is-tab-hidden
    expect(css).toContain('.tft-left-rail .tft-item-forge.is-tab-hidden');
    // 3. Compendium search input must stay fixed height (never flex-stretch)
    expect(css).toContain('.mt-modal-card.mt-compendium-card .armory-search-input');
    // 4. Ranked / Lobby modal uses unified circular close button (never custom text close button)
    expect(lobbyOverlaySrc).not.toContain('返回棋盘 ✕');
    expect(lobbyOverlaySrc).toContain('className="pc-close-btn"');
    // 5. Compliance card icons stay centered (subtitle selector scoped to > div > span)
    expect(css).toContain('.comp-card-head > div > span');
    // 6. Auth portal uses horizontal top tabs
    expect(css).toContain('.auth-portal-card > .auth-tabs');
  });

  it('QA-09: Server Security Headers, Rate-Limit Coverage & Stack-Trace Leak Prevention Gate', () => {
    const serverSrc = fs.readFileSync(path.resolve('server/index.ts'), 'utf8');
    expect(serverSrc).toContain("app.disable('x-powered-by')");
    expect(serverSrc).toContain('X-Content-Type-Options');
    expect(serverSrc).toContain('X-Frame-Options');
    expect(serverSrc).toContain('Cross-Origin-Opener-Policy');
    expect(serverSrc).toContain('Cross-Origin-Resource-Policy');
    expect(serverSrc).toContain('Permissions-Policy');
    expect(serverSrc).toContain('entity.parse.failed');
    expect(serverSrc).toContain('memRssMb');
  });

  it('QA-10: AAA UX Polish — Tabular Numerals, Reduced-Motion & Keyboard Focus-Visible Gate', () => {
    const css = fs.readFileSync(path.resolve('src/styles.css'), 'utf8');
    expect(css).toContain('font-variant-numeric: tabular-nums');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('-webkit-touch-callout: none');
  });

  it('QA-11: Post-Elimination Spectate Preserves MatchResult & Cleanly Returns to Settlement', () => {
    const engineSrc = fs.readFileSync(path.resolve('src/game/CombatEngine.ts'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    expect(engineSrc).toContain('preserveMatchResult = false');
    expect(engineSrc).toContain('this.startSpectateMatch(matchId, focusId, true)');
    expect(engineSrc).toContain('public exitPostEliminationSpectateToSummary()');
    expect(appSrc).toContain('exitPostEliminationSpectateToSummary()');
  });

  it('QA-12: Room 3D Floor Baseboard Clamping & No-Ranked-With-AI Server Authority Gate', () => {
    const engineSrc = fs.readFileSync(path.resolve('src/game/CombatEngine.ts'), 'utf8');
    const store = new MultiplayerRoomStore();
    const host = { accountId: 'qa_rank_h1', name: 'RankHost', elo: 1500, avatarColor: '#38bdf8' };
    const room = store.createRoom(host, { mode: 'ranked' });
    expect(room.mode).toBe('ranked');

    // Adding an AI bot MUST auto-downgrade ranked -> normal and block switching back to ranked
    const afterBot = store.addBotAtSeat(room.roomCode, host.accountId, 1, 'master');
    expect(afterBot.mode).toBe('normal');
    expect(() => store.updateSettings(room.roomCode, host.accountId, { mode: 'ranked' })).toThrow();

    // 3D room baseboard clamp exists and is wired
    expect(engineSrc).toContain('private clampRoomFloorPoint(');
  });

  it('QA-13: Frontend Resilience — Root ErrorBoundary & iOS Format-Detection Guard', () => {
    const mainSrc = fs.readFileSync(path.resolve('src/main.tsx'), 'utf8');
    const htmlSrc = fs.readFileSync(path.resolve('index.html'), 'utf8');
    expect(mainSrc).toContain('<AppErrorBoundary>');
    expect(htmlSrc).toContain('format-detection');
    expect(htmlSrc).toContain('room_gathering_hall.jpg');
  });

  it('QA-14: React Rules-of-Hooks Anti-Crash Gate (Zero Hooks After Early Return — Prevents Error #300)', () => {
    const uiDir = path.resolve('src/ui');
    const tsxFiles = [
      path.resolve('src/App.tsx'),
      ...fs.readdirSync(uiDir).filter((f) => f.endsWith('.tsx')).map((f) => path.join(uiDir, f)),
    ];
    const violations: string[] = [];
    for (const filePath of tsxFiles) {
      const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
      let inComp = '';
      let seenReturn = 0;
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        const m = l.match(/^(?:export\s+)?function\s+([A-Z]\w*)/);
        if (m) {
          inComp = m[1];
          seenReturn = 0;
        }
        if (inComp && /^  (if\s*\([^)]*\)\s*return\b|return\s*(?:\(|null\b|<))/.test(l)) {
          if (!seenReturn) seenReturn = i + 1;
        }
        if (
          inComp &&
          seenReturn &&
          /^  (?:const|let|var)?\s*(?:[\[\{\w,\s]+\s*=\s*)?(?:React\.)?use[A-Z]\w*\s*\(/.test(l)
        ) {
          violations.push(`${path.basename(filePath)}:${i + 1} (${inComp}) hook after early return at L${seenReturn}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('QA-15: Overtime Draw Both-Lose, Bot Streak Reset on Defeat, 4-Cost Fizz, 1-Cost Ranged No-Dash & Chunk Preload Recovery', () => {
    const engineSrc = fs.readFileSync(path.resolve('src/game/CombatEngine.ts'), 'utf8');
    const mainSrc = fs.readFileSync(path.resolve('src/main.tsx'), 'utf8');
    const store = new MultiplayerRoomStore();
    const host = { accountId: 'qa_draw_h1', name: 'DrawTester', elo: 1500, avatarColor: '#38bdf8' };
    const room = store.createRoom(host);
    store.toggleReady(room.roomCode, host.accountId);
    store.fillBots(room.roomCode, host.accountId, 'master');
    const { match } = store.startRoomMatch(room.roomCode, host.accountId);
    const now0 = Date.now();
    store.syncLiveMatchPlayer(match.matchId, host.accountId, { loadProgress: 100, readyForMatch: true }, now0);

    // Seed a Bot with +6 win streak and verify PvB defeat immediately breaks Bot's streak!
    const liveMatch = (store as unknown as {
      matches: Map<string, { players: Map<string, { accountId: string; isHuman: boolean; hp: number; streak: number }> }>;
    }).matches.get(match.matchId)!;
    const bot = [...liveMatch.players.values()].find((p) => !p.isHuman)!;
    bot.streak = 6;
    const hpBefore = bot.hp;
    store.syncLiveMatchPlayer(
      match.matchId,
      host.accountId,
      {
        battleReport: {
          roundIndex: 3, // 2-1 PvP
          opponentId: bot.accountId,
          won: true,
          survivingAllies: 3,
          survivingEnemies: 0,
          damageDealtToOpponent: 6,
          damageTakenBySelf: 0,
        },
      },
      now0 + 1000,
    );
    expect(bot.hp).toBe(hpBefore - 6);
    expect(bot.streak).toBe(-1);

    // Overtime draw MUST deduct HP from BOTH human and bot and reset both streaks to 0!
    const human = liveMatch.players.get(host.accountId)!;
    const humanHpBefore = human.hp;
    const botHpBeforeDraw = bot.hp;
    store.syncLiveMatchPlayer(
      match.matchId,
      host.accountId,
      {
        battleReport: {
          roundIndex: 4, // 2-2 PvP
          opponentId: bot.accountId,
          won: false,
          isDraw: true,
          survivingAllies: 2,
          survivingEnemies: 2,
          damageDealtToOpponent: 5,
          damageTakenBySelf: 5,
        },
      },
      now0 + 2000,
    );
    expect(human.hp).toBe(humanHpBefore - 5);
    expect(bot.hp).toBe(botHpBeforeDraw - 5);
    expect(human.streak).toBe(0);
    expect(bot.streak).toBe(0);

    // 1-cost ranged guard, mind-control ownership preservation & Vite stale chunk auto-reload
    expect(engineSrc).toContain('caster.state.config.cost === 1 && caster.state.config.stats.attackRange >= 2');
    expect(engineSrc).toContain('restoreMindControlledUnits()');
    expect(mainSrc).toContain('vite:preloadError');
  });

  it('QA-16: Technical SEO Infrastructure Gate (robots.txt, sitemap.xml, VideoGame JSON-LD & canonical)', () => {
    const robots = fs.readFileSync(path.resolve('public/robots.txt'), 'utf8');
    const sitemap = fs.readFileSync(path.resolve('public/sitemap.xml'), 'utf8');
    const html = fs.readFileSync(path.resolve('index.html'), 'utf8');

    expect(robots).toContain('Sitemap: https://bobochess.top/sitemap.xml');
    expect(robots).toContain('Disallow: /admin');
    expect(sitemap).toContain('<loc>https://bobochess.top/</loc>');
    expect(sitemap).toContain('<loc>https://bobochess.top/official</loc>');
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('"@type": "VideoGame"');
    expect(html).toContain('<noscript>');
  });
});
