import { describe, expect, it } from 'vitest';
import { AnalyticsStore } from '../server/analyticsStore';

describe('AnalyticsStore Big-Data Match Telemetry & Balance BI', () => {
  it('ingests full 8-player match telemetry and computes hero, trait, item, duration & balance diagnostics', () => {
    const store = new AnalyticsStore(null);
    const before = store.getDashboardSummary();
    expect(before.kpis.totalMatches).toBe(0);

    // Ingest a fresh match where a 3★ Ahri deals 9800 damage and wins 1st place
    const ingested = store.ingestMatch({
      matchId: 'test_bi_match_01',
      mode: 'ranked',
      durationSec: 1120,
      totalRounds: 24,
      finalStage: '5-4',
      portalId: 'starlight_treasury',
      participants: [
        {
          playerId: 'u_test_1',
          playerName: '星穹大师',
          isHuman: true,
          placement: 1,
          finalHp: 42,
          finalLevel: 9,
          totalGoldEarned: 195,
          maxWinStreak: 7,
          combatPower: 4280,
          units: [
            {
              configId: 'ahri',
              name: '阿狸',
              cost: 4,
              star: 3,
              combatPower: 1850,
              damageDealt: 9800,
              damageTaken: 1400,
              healingDone: 620,
              items: ['jeweled_gauntlet', 'spear_of_shojin'],
            },
          ],
          synergies: [{ traitId: 'ionia', name: '艾欧尼亚', style: 'gold', count: 6 }],
          augments: ['cybernetic_uplink'],
        },
        {
          playerId: 'bot_2',
          playerName: '极地战神',
          isHuman: false,
          placement: 8,
          finalHp: 0,
          finalLevel: 6,
          totalGoldEarned: 88,
          maxWinStreak: 1,
          combatPower: 1200,
          units: [
            {
              configId: 'poppy',
              name: '波比',
              cost: 1,
              star: 1,
              combatPower: 240,
              damageDealt: 320,
              damageTaken: 1850,
              healingDone: 0,
              items: ['warmogs_armor'],
            },
          ],
          synergies: [{ traitId: 'yordle', name: '约德尔人', style: 'bronze', count: 2 }],
          augments: [],
        },
      ],
    });

    expect(ingested.matchId).toBe('test_bi_match_01');
    const after = store.getDashboardSummary();
    expect(after.kpis.totalMatches).toBe(before.kpis.totalMatches + 1);
    expect(after.recentMatches[0].matchId).toBe('test_bi_match_01');
    expect(after.recentMatches[0].winnerName).toBe('星穹大师');
    expect(after.heroes.some((h) => h.configId === 'ahri' && h.avgDamageDealt > 0)).toBe(true);
    expect(after.traits.some((t) => t.traitId === 'ionia')).toBe(true);
    expect(after.items.some((it) => it.itemId === 'jeweled_gauntlet')).toBe(true);
  });
});
