import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GACHA_CONFIG,
  LITTLE_LEGEND_RARITY_ORDER,
  LITTLE_LEGENDS,
  PACK_ITEMS_COUNT,
  rollSingleSummonPack,
  STARTER_LITTLE_LEGEND_ID,
  type GachaPityState,
} from '../../data/littleLegends';
import { CHAMPION_SKINS } from '../../data/championSkins';
import { applyRankedEloChange, computeSeasonSoftResetElo, eloToRank, RANK_TIERS } from '../rankSystem';
import { BillingStore, isValidTronAddress, USDT_TRC20_CONTRACT_BASE58 } from '../../../../server/billingStore';
import { pickMatchmakingBotDifficulty } from '../../../../server/matchmaking';
import { createInitialBots, receiveBotCarouselDraft } from '../botBrain';
import { SharedChampionPool } from '../shopSystem';
import { BUYABLE_CHAMPIONS } from '../../../game/units';

describe('Little Legends 28-Species & 5-Item Pack Gacha', () => {
  it('contains 28 Little Legends across all 5 rarity tiers including starter yuntuan', () => {
    expect(LITTLE_LEGENDS.length).toBe(28);
    expect(LITTLE_LEGENDS.some((l) => l.id === STARTER_LITTLE_LEGEND_ID)).toBe(true);
    for (const r of LITTLE_LEGEND_RARITY_ORDER) {
      expect(LITTLE_LEGENDS.filter((l) => l.rarity === r).length).toBeGreaterThanOrEqual(3);
    }
    expect(CHAMPION_SKINS.length).toBe(16);
  });

  it('always yields exactly 5 items per pack with at most 1 full Little Legend and enforces triple pity', () => {
    let pity: GachaPityState = {
      packsSinceLegend: 0,
      packsSinceEpic: 0,
      packsSinceLegendary: 0,
      totalPacksOpened: 0,
    };
    let sawLegend = false;
    let sawEpicOrHigher = false;
    let sawLegendary = false;

    for (let i = 0; i < 60; i++) {
      // Force worst-case rng=0.9999 to verify pity guarantees fire on exact thresholds
      const { items, nextPity } = rollSingleSummonPack(pity, DEFAULT_GACHA_CONFIG, () => 0.9999);
      expect(items.length).toBe(PACK_ITEMS_COUNT);
      const legendCount = items.filter((it) => it.kind === 'legend').length;
      expect(legendCount).toBeLessThanOrEqual(1);
      for (const it of items) {
        if (it.kind === 'legend') {
          sawLegend = true;
          if (it.rarity === 'epic' || it.rarity === 'legendary') sawEpicOrHigher = true;
          if (it.rarity === 'legendary') sawLegendary = true;
        }
      }
      pity = nextPity;
    }

    expect(sawLegend).toBe(true);
    expect(sawEpicOrHigher).toBe(true);
    expect(sawLegendary).toBe(true);
  });
});

describe('Authentic JinChanChan Ranked Protection & Soft Reset', () => {
  it('protects major tier 0 LP (Gold IV 0 LP cannot drop to Silver I)', () => {
    expect(RANK_TIERS.length).toBe(10);
    const goldFloor = 1200; // Gold IV 0 LP
    const res = applyRankedEloChange(goldFloor, 8, goldFloor);
    expect(res.eloAfter).toBe(goldFloor);
    expect(res.demotionProtected).toBe(true);
    expect(eloToRank(res.eloAfter).tierName).toBe('黄金');
  });

  it('clamps non-IV division loss to 0 LP once before demoting to 75 LP', () => {
    const goldIII15 = 1315; // Gold III 15 LP
    const firstLoss = applyRankedEloChange(goldIII15, 8, goldIII15);
    expect(firstLoss.eloAfter).toBe(1300); // Clamped to Gold III 0 LP
    expect(firstLoss.demotionProtected).toBe(true);

    const secondLoss = applyRankedEloChange(1300, 8, 1300);
    expect(secondLoss.eloAfter).toBe(1275); // Demoted to Gold IV 75 LP
  });

  it('soft-resets Master+ to Platinum IV (1600)', () => {
    expect(computeSeasonSoftResetElo(3100)).toBe(1600);
    expect(computeSeasonSoftResetElo(1250)).toBe(600);
  });
});

describe('TRC20 USDT Watch-Only Multi-Wallet Pool & Idempotent Crediting', () => {
  it('validates Base58Check TRON addresses strictly', () => {
    expect(isValidTronAddress(USDT_TRC20_CONTRACT_BASE58)).toBe(true);
    expect(isValidTronAddress('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6X')).toBe(false); // bad checksum
    expect(isValidTronAddress('0x1234567890abcdef')).toBe(false);
  });

  it('allocates unique 3-decimal suffixes and prevents double-crediting the same txId', () => {
    const store = new BillingStore(null); // in-memory test instance
    store.addWallet(USDT_TRC20_CONTRACT_BASE58, 'Test Watch Wallet');

    const ord1 = store.createOrder({
      accountId: 'acc_1',
      playerName: 'Player1',
      tierId: 'usdt_5',
      usdtToVouchersRate: 70,
    });
    const ord2 = store.createOrder({
      accountId: 'acc_2',
      playerName: 'Player2',
      tierId: 'usdt_5',
      usdtToVouchersRate: 70,
    });

    expect(ord1.exactUsdt).toBe(5.001);
    expect(ord2.exactUsdt).toBe(5.002);

    let credits = 0;
    const onCredit = () => {
      credits += 1;
      return { totalVouchersCredited: 350, firstTopUpTriggered: false };
    };

    // Fake contract must be ignored
    const fakeRes = store.ingestChainTransfer(
      {
        txId: 'tx_fake_1',
        contractAddress: 'TFakeContractAddress11111111111111',
        decimals: 6,
        fromAddress: 'TFrom1',
        toAddress: ord1.walletAddress,
        tokenUnits: ord1.exactTokenUnits,
        blockTimestampMs: Date.now(),
        solidified: true,
        receiptSuccess: true,
      },
      onCredit,
    );
    expect(fakeRes.state).toBe('ignored');
    expect(credits).toBe(0);

    // Real official USDT solidified transfer credits once
    const realTransfer = {
      txId: 'tx_real_001',
      contractAddress: USDT_TRC20_CONTRACT_BASE58,
      decimals: 6,
      fromAddress: 'TFrom1',
      toAddress: ord1.walletAddress,
      tokenUnits: ord1.exactTokenUnits,
      blockTimestampMs: Date.now(),
      solidified: true,
      receiptSuccess: true,
    };
    const res1 = store.ingestChainTransfer(realTransfer, onCredit);
    expect(res1.state).toBe('credited');
    expect(credits).toBe(1);

    // Replaying the exact same txId must be idempotently ignored
    const res2 = store.ingestChainTransfer(realTransfer, onCredit);
    expect(res2.state).toBe('duplicate');
    expect(credits).toBe(1);
  });
});

describe('Matchmaking Bot Quality & Real Carousel Draft Retention', () => {
  it('never spawns novice or hell bots in matchmaking (strictly master/challenger only)', () => {
    for (let elo = 400; elo <= 3000; elo += 200) {
      for (let i = 0; i < 40; i++) {
        const diff = pickMatchmakingBotDifficulty(elo, () => i / 40);
        expect(['master', 'challenger']).toContain(diff);
      }
    }
  });

  it('retains Carousel drafted champion + item on bot bench/board and auto-merges 3-of-a-kind', () => {
    const pool = new SharedChampionPool(BUYABLE_CHAMPIONS);
    const bots = createInitialBots(pool);
    const bot = bots[0];
    bot.economy.level = 5;
    receiveBotCarouselDraft(bot, 'ahri', 'rod', undefined, 3);
    receiveBotCarouselDraft(bot, 'ahri', 'tear', undefined, 3);
    receiveBotCarouselDraft(bot, 'ahri', 'bf_sword', undefined, 3);
    const allUnits = [...bot.board, ...bot.bench];
    const ahri = allUnits.find((u) => u.configId === 'ahri');
    expect(ahri).toBeDefined();
    expect(ahri!.star).toBe(2);
    // Identical to human players, Carousel drafted items enter Bot's itemInventory (equipment tray)!
    expect(bot.itemInventory.length + ahri!.items.length).toBeGreaterThanOrEqual(1);
  });
});
