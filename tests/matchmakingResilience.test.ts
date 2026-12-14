import { afterEach, describe, expect, it } from 'vitest';
import { MatchmakingService, type QueueMemberSpec } from '../server/matchmaking';

function mkPlayer(id: string, elo = 1400): QueueMemberSpec {
  return {
    accountId: id,
    name: `Player_${id}`,
    elo,
    avatarColor: '#4ce6ff',
    avatarId: 'av_ahri',
  };
}

describe('MatchmakingService Network & Concurrency Resilience', () => {
  const activeServices: MatchmakingService[] = [];
  let matchSeq = 1;
  const createSvc = () => {
    const s = new MatchmakingService(() => `live_match_${matchSeq++}`);
    activeServices.push(s);
    return s;
  };

  afterEach(() => {
    while (activeServices.length > 0) {
      activeServices.pop()?.dispose();
    }
  });

  it('deduplicates duplicate accountId within a party enqueue payload', () => {
    const mm = createSvc();
    const status = mm.enqueue('ranked', [mkPlayer('u1'), mkPlayer('u1'), mkPlayer('u2')]);
    expect(status.partySize).toBe(2);
    expect(status.queuedPlayersInMode).toBe(2);
  });

  it('packs solo + multi-player room parties atomically into an exact 8-player ready check', () => {
    const mm = createSvc();
    const tParty3 = mm.enqueue('ranked', [mkPlayer('p1'), mkPlayer('p2'), mkPlayer('p3')], 'ROOM_A');
    const tParty2 = mm.enqueue('ranked', [mkPlayer('p4'), mkPlayer('p5')], 'ROOM_B');
    mm.enqueue('ranked', [mkPlayer('s1')]);
    mm.enqueue('ranked', [mkPlayer('s2')]);
    const tLast = mm.enqueue('ranked', [mkPlayer('s3')]);

    expect(tLast.status).toBe('ready_check');
    expect(tLast.readyCheck?.totalHumans).toBe(8);
    expect(mm.getTicketStatus(tParty3.ticketId, 'p1').status).toBe('ready_check');
    expect(mm.getTicketStatus(tParty2.ticketId, 'p4').status).toBe('ready_check');
  });

  it('re-queues accepting players at front of queue when one player declines ready check', async () => {
    const mm = createSvc();
    const tickets = [];
    for (let i = 1; i <= 8; i++) {
      tickets.push(mm.enqueue('ranked', [mkPlayer(`acc_${i}`, 1500)]));
    }
    const readyStatus = mm.getTicketStatus(tickets[0].ticketId, 'acc_1');
    expect(readyStatus.status).toBe('ready_check');
    const matchId = readyStatus.readyCheck!.matchId;

    // Player 1 accepts, Player 8 declines
    await mm.respondReadyCheck(matchId, 'acc_1', true);
    await mm.respondReadyCheck(matchId, 'acc_8', false);

    // Decliner is removed; accepting player returns cleanly to queuing!
    expect(mm.getTicketStatus(tickets[7].ticketId, 'acc_8').status).toBe('cancelled');
    expect(mm.getTicketStatus(tickets[0].ticketId, 'acc_1').status).toBe('queuing');
  });

  it('launches immediately with 7 bots when only 1 human is in the queue', async () => {
    const mm = createSvc();
    const solo = mm.enqueue('ranked', [mkPlayer('solo_1')]);
    const launched = await mm.launchTicketWithBots(solo.ticketId, 'master', 'solo_1');

    expect(launched.status).toBe('matched');
    expect(launched.matched?.roster).toHaveLength(8);
    expect(launched.matched?.roster.filter((m) => !m.isBot)).toHaveLength(1);
    expect(launched.matched?.roster.filter((m) => m.isBot)).toHaveLength(7);
  });

  it('requires unanimous consent when multiple humans are queued and launches ALL humans + bots into ONE shared 8P match', async () => {
    const mm = createSvc();
    const t1 = mm.enqueue('ranked', [mkPlayer('h1')]);
    const t2 = mm.enqueue('ranked', [mkPlayer('h2')]);
    const t3 = mm.enqueue('ranked', [mkPlayer('h3')]);

    // h1 proposes bot-fill -> MUST NOT start a 1-human + 7-bot solo match!
    const propStatus = await mm.launchTicketWithBots(t1.ticketId, 'challenger', 'h1');
    expect(propStatus.status).toBe('queuing');
    expect(propStatus.botFillProposal).toBeDefined();
    expect(propStatus.botFillProposal!.totalHumans).toBe(3);
    expect(propStatus.botFillProposal!.botCount).toBe(5);
    expect(propStatus.botFillProposal!.acceptedCount).toBe(1);
    expect(propStatus.botFillProposal!.hasAccepted).toBe(true);

    // h2 and h3 both receive the exact same proposal
    const st2 = mm.getTicketStatus(t2.ticketId, 'h2');
    const st3 = mm.getTicketStatus(t3.ticketId, 'h3');
    expect(st2.botFillProposal?.proposalId).toBe(propStatus.botFillProposal!.proposalId);
    expect(st2.botFillProposal?.hasAccepted).toBe(false);
    expect(st3.botFillProposal?.proposalId).toBe(propStatus.botFillProposal!.proposalId);

    const pid = propStatus.botFillProposal!.proposalId;

    // h2 agrees -> still waiting for h3 (2/3)
    const r2 = await mm.respondBotFillProposal(pid, 'h2', true);
    expect(r2.status).toBe('accepted');
    expect(mm.getTicketStatus(t1.ticketId, 'h1').status).toBe('queuing');
    expect(mm.getTicketStatus(t1.ticketId, 'h1').botFillProposal?.acceptedCount).toBe(2);

    // h3 agrees -> ALL 3 humans enter ONE shared matchId with 3 humans + 5 challenger bots!
    const r3 = await mm.respondBotFillProposal(pid, 'h3', true);
    expect(r3.status).toBe('matched');

    const m1 = mm.getTicketStatus(t1.ticketId, 'h1');
    const m2 = mm.getTicketStatus(t2.ticketId, 'h2');
    const m3 = mm.getTicketStatus(t3.ticketId, 'h3');
    expect(m1.status).toBe('matched');
    expect(m2.status).toBe('matched');
    expect(m3.status).toBe('matched');
    expect(m1.matched?.gameRoomId).toBe(m2.matched?.gameRoomId);
    expect(m2.matched?.gameRoomId).toBe(m3.matched?.gameRoomId);
    expect(m1.matched?.roster).toHaveLength(8);
    expect(m1.matched?.roster.filter((m) => !m.isBot).map((m) => m.accountId)).toEqual(['h1', 'h2', 'h3']);
    expect(m1.matched?.roster.filter((m) => m.isBot)).toHaveLength(5);
  });

  it('voids the bot-fill proposal and keeps ALL humans queuing when any player declines', async () => {
    const mm = createSvc();
    const t1 = mm.enqueue('ranked', [mkPlayer('h1')]);
    const t2 = mm.enqueue('ranked', [mkPlayer('h2')]);

    const propStatus = await mm.launchTicketWithBots(t1.ticketId, 'novice', 'h1');
    const pid = propStatus.botFillProposal!.proposalId;

    // h2 declines -> proposal immediately voided, BOTH players stay in queue matching real humans!
    const rejectRes = await mm.respondBotFillProposal(pid, 'h2', false);
    expect(rejectRes.ok).toBe(true);
    expect(rejectRes.status).toBe('rejected');

    const s1 = mm.getTicketStatus(t1.ticketId, 'h1');
    const s2 = mm.getTicketStatus(t2.ticketId, 'h2');
    expect(s1.status).toBe('queuing');
    expect(s2.status).toBe('queuing');
    expect(s1.botFillProposal).toBeUndefined();
    expect(s2.botFillProposal).toBeUndefined();
    expect(s1.queuedPlayersInMode).toBe(2);
    expect(s1.proposalNotice?.text).toContain('不同意补齐 AI');
    expect(s2.proposalNotice?.text).toContain('不同意补齐 AI');
  });

  it('aborts pending bot-fill proposal cleanly if a participant leaves the queue', async () => {
    const mm = createSvc();
    const t1 = mm.enqueue('ranked', [mkPlayer('h1')]);
    const t2 = mm.enqueue('ranked', [mkPlayer('h2')]);

    await mm.launchTicketWithBots(t1.ticketId, 'novice', 'h1');
    mm.cancelTicket(t2.ticketId);

    const s1 = mm.getTicketStatus(t1.ticketId, 'h1');
    expect(s1.status).toBe('queuing');
    expect(s1.botFillProposal).toBeUndefined();
    expect(s1.queuedPlayersInMode).toBe(1);
    expect(s1.proposalNotice?.text).toContain('提议已失效');
  });
});
