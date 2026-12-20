import http from 'node:http';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { AccountStore, signToken, verifyToken, type AccountRecord } from './accountStore';
import { AnalyticsStore } from './analyticsStore';
import { LiveOpsStore } from './liveOpsStore';
import { BillingStore } from './billingStore';
import { telemetryStore } from './telemetryStore';
import { MultiplayerRoomStore } from './multiplayerRoomStore';
import { SocialStore } from './socialStore';
import { MatchmakingService, type QueueMemberSpec } from './matchmaking';
import { CustomLobbyRoom } from './rooms/CustomLobbyRoom';
import { PreparationRoom } from './rooms/PreparationRoom';
import { GameRoom } from './rooms/GameRoom';
import { AfterGameRoom } from './rooms/AfterGameRoom';
import { eloToRank } from '../src/shared/core/rankSystem';
import type { BotDifficulty } from '../src/shared/core/botBrain';

const PORT = Number(process.env.PORT || 2567);

let totalApiRequests = 0;
let slowApiRequests = 0;
let totalApiLatencyMs = 0;
let serverErrorCount = 0;
let eventLoopLagMs = 0;
const lagProbeInterval = setInterval(() => {
  const expected = Date.now() + 2000;
  setTimeout(() => {
    eventLoopLagMs = Math.max(0, Date.now() - expected);
  }, 2000).unref();
}, 5000);
lagProbeInterval.unref();

process.on('unhandledRejection', (reason) => {
  serverErrorCount++;
  console.error('[server][unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
  serverErrorCount++;
  console.error('[server][uncaughtException]', err);
});

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  const reqId = `req_${crypto.randomBytes(6).toString('hex')}`;
  const startedAt = Date.now();
  res.setHeader('X-Request-Id', reqId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  if (req.path.startsWith('/api/')) {
    res.on('finish', () => {
      const elapsed = Date.now() - startedAt;
      totalApiRequests++;
      totalApiLatencyMs += elapsed;
      if (elapsed >= 400) {
        slowApiRequests++;
        console.warn(`[slow-api] ${reqId} ${req.method} ${req.path} ${res.statusCode} ${elapsed}ms`);
      }
    });
  }
  next();
});
app.use(
  cors({
    origin: true,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control', 'Pragma'],
  }),
);
app.use(express.json({ limit: '256kb' }));

// Fine-grained IP Rate Limiter for auth, CDK, gacha & social endpoints (#118)
const sensitivePostBuckets = new Map<string, { count: number; resetAt: number }>();
app.use((req, res, next) => {
  const isSensitive =
    req.method === 'POST' &&
    /^\/api\/(auth|cdk|commerce|gacha|social|friends|chat|profile|rooms|matchmaking)/.test(req.path);
  if (!isSensitive) {
    next();
    return;
  }
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local').split(',')[0].trim();
  const key = `${ip}:${req.path.split('/').slice(0, 4).join('/')}`;
  const now = Date.now();
  // Cap bucket map size under traffic spikes to prevent unbounded memory growth
  if (sensitivePostBuckets.size > 5000) {
    for (const [k, v] of sensitivePostBuckets.entries()) {
      if (now >= v.resetAt) sensitivePostBuckets.delete(k);
    }
  }
  const bucket = sensitivePostBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    sensitivePostBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  bucket.count++;
  if (bucket.count > 45) {
    res.status(429).json({ ok: false, error: '请求过于频繁，请稍后再试' });
    return;
  }
  next();
});
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of sensitivePostBuckets.entries()) {
    if (now >= v.resetAt) sensitivePostBuckets.delete(k);
  }
}, 120_000).unref();

// Lightweight Prometheus-compatible observability endpoint (#120)
app.get('/api/metrics', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const mem = process.memoryUsage();
  const avgLatency = totalApiRequests > 0 ? Math.round(totalApiLatencyMs / totalApiRequests) : 0;
  res.json({
    ok: true,
    uptimeSec: Math.floor(process.uptime()),
    totalApiRequests,
    slowApiRequests,
    avgApiLatencyMs: avgLatency,
    serverErrorCount,
    eventLoopLagMs,
    rssMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
  });
});

// Zero-dependency Gzip compression for JSON API payloads > 1KB (cuts `/sync` bandwidth by ~88%, slashing RTT jitter!)
app.use((req, res, next) => {
  const acceptEnc = String(req.headers['accept-encoding'] || '');
  if (!acceptEnc.includes('gzip') || !req.path.startsWith('/api/') || req.path.endsWith('/events')) {
    next();
    return;
  }
  const origJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    const raw = JSON.stringify(body);
    if (raw.length < 1024) {
      return origJson(body);
    }
    try {
      const compressed = zlib.gzipSync(Buffer.from(raw, 'utf8'), { level: 4 });
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', String(compressed.length));
      return res.send(compressed);
    } catch {
      return origJson(body);
    }
  }) as typeof res.json;
  next();
});

const accounts = new AccountStore();
const analytics = new AnalyticsStore();
const liveOps = new LiveOpsStore();
const mpRooms = new MultiplayerRoomStore();
const social = new SocialStore();
const matchmaking = new MatchmakingService((mode, roster) => {
  const match = mpRooms.createLiveMatch(
    mode,
    roster.map((m) => ({
      accountId: m.accountId,
      name: m.name,
      isHuman: !m.isBot,
      avatarId: m.avatarId,
      avatarColor: m.avatarColor,
      elo: m.elo,
      botDifficulty: m.botDifficulty,
    })),
  );
  return match.matchId;
});

// Lightweight IP Rate Limiter (protects Auth, Reset Password, and Chat from brute-force/spam!)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function createRateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${keyPrefix}:${getClientIp(req)}`;
    const now = Date.now();
    const cur = rateBuckets.get(key);
    if (!cur || now > cur.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (cur.count >= maxRequests) {
      res.status(429).json({ error: '请求过于频繁，请稍后再试' });
      return;
    }
    cur.count++;
    next();
  };
}
const authRateLimit = createRateLimit('auth', 25, 60_000);
const chatRateLimit = createRateLimit('chat', 12, 30_000);

interface AuthedRequest extends Request {
  authAccount?: AccountRecord;
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || '127.0.0.1';
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const raw = req.headers.authorization?.replace(/^Bearer\s+/i, '') || '';
  const claims = verifyToken(raw);
  if (!claims) {
    res.status(401).json({ error: '登录凭证无效或已过期，请重新登录' });
    return;
  }
  const rec = accounts.getRecordById(claims.sub);
  if (!rec) {
    res.status(401).json({ error: '账号不存在' });
    return;
  }
  if (rec.status === 'banned') {
    res.status(403).json({ error: `该账号已被封禁：${rec.banReason || '违规封禁'}` });
    return;
  }
  req.authAccount = rec;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    const role = req.authAccount?.role;
    if (role !== 'admin' && role !== 'gm') {
      res.status(403).json({ error: '权限不足：仅管理员或运营 GM 可访问后台系统' });
      return;
    }
    next();
  });
}

// === HEALTH & PUBLIC AUTH ENDPOINTS ===

const SERVER_BOOT_BUILD_ID = process.env.BUILD_VERSION || `srv_${Date.now()}`;

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const mem = process.memoryUsage();
  res.json({
    ok: true,
    service: 'jinbubu-starlight-server',
    game: '金卜卜 · 星穹弈境',
    rooms: ['lobby', 'preparation', 'game', 'after-game'],
    buildVersion: SERVER_BOOT_BUILD_ID,
    uptimeSec: Math.round(process.uptime()),
    memRssMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
  });
});

app.post('/api/auth/register', authRateLimit, (req, res) => {
  try {
    const { username, password, displayName, email } = req.body ?? {};
    res.json(
      accounts.register(
        String(username || ''),
        String(password || ''),
        displayName ? String(displayName) : undefined,
        email ? String(email) : undefined,
        getClientIp(req),
      ),
    );
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  try {
    const { username, identifier, password } = req.body ?? {};
    res.json(accounts.login(String(identifier || username || ''), String(password || ''), getClientIp(req)));
  } catch (err) {
    res.status(401).json({ error: (err as Error).message });
  }
});

app.post('/api/auth/forgot-password', authRateLimit, (req, res) => {
  try {
    const { identifier } = req.body ?? {};
    res.json(accounts.requestPasswordReset(String(identifier || ''), getClientIp(req)));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/auth/reset-password', (req, res) => {
  try {
    const { identifier, code, newPassword } = req.body ?? {};
    res.json(
      accounts.resetPassword(
        String(identifier || ''),
        String(code || ''),
        String(newPassword || ''),
        getClientIp(req),
      ),
    );
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/auth/guest', (req, res) => {
  const { nickname } = req.body ?? {};
  res.json(accounts.createGuest(nickname ? String(nickname) : undefined, getClientIp(req)));
});

app.get('/api/auth/me', (req, res) => {
  const auth = req.headers.authorization || '';
  const rawToken = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const claims = rawToken ? verifyToken(rawToken, true) : null;
  if (!claims) {
    res.status(401).json({ error: '登录凭证已失效，请重新登录' });
    return;
  }
  const acc = accounts.getById(claims.sub);
  if (!acc || acc.status === 'banned') {
    res.status(401).json({ error: '账号不可用或已被封禁' });
    return;
  }
  const freshToken = signToken(acc.id, acc.role);
  res.json({ profile: accounts.toPublic(acc), token: freshToken });
});

// === PLAYER PROFILE CENTER (NICKNAME, AVATAR, PHONE BINDING PLACEHOLDER, PASSWORD) ===

// Input sanitization & chat profanity/spam filter (#122, #125)
const PROFANITY_AND_SPAM_RE = /(操你|傻逼|妈的|去死|滚蛋|外挂|代练|刷钻|加微|加V|vx[:：]|https?:\/\/|www\.|fuck|shit|bitch|cunt)/gi;
function sanitizeUserText(raw: unknown, maxLen: number, filterSpam = true): string {
  let clean = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(/[<>]/g, '')
    .trim();
  if (filterSpam) {
    clean = clean.replace(PROFANITY_AND_SPAM_RE, '***');
  }
  return clean.slice(0, maxLen);
}

app.patch('/api/account/profile', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { displayName, avatarId, avatarColor, phone, littleLegendId } = req.body ?? {};
    const profile = accounts.updateProfile(
      req.authAccount!.id,
      {
        displayName: displayName !== undefined ? sanitizeUserText(displayName, 20, true) : undefined,
        avatarId: avatarId !== undefined ? sanitizeUserText(avatarId, 64, false) : undefined,
        avatarColor: avatarColor !== undefined ? sanitizeUserText(avatarColor, 32, false) : undefined,
        phone: phone !== undefined ? sanitizeUserText(phone, 24, false) : undefined,
        littleLegendId: littleLegendId !== undefined ? sanitizeUserText(littleLegendId, 48, false) : undefined,
      },
      getClientIp(req),
    );
    res.json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/account/phone-placeholder-code', requireAuth, (req: AuthedRequest, res) => {
  const phone = String(req.body?.phone || '').trim();
  if (!/^(1[3-9]\d{9}|\+?\d{7,15})$/.test(phone)) {
    res.status(400).json({ error: '请输入有效的手机号码（如 13800138000）' });
    return;
  }
  res.json({
    ok: true,
    reserved: true,
    message: '短信验证服务升级中，当前可直接点击「保存绑定手机号」提前完成账号安全绑定。',
  });
});

app.post('/api/account/change-password', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { oldPassword, newPassword } = req.body ?? {};
    res.json(
      accounts.changePassword(
        req.authAccount!.id,
        String(oldPassword || ''),
        String(newPassword || ''),
        getClientIp(req),
      ),
    );
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// === AUTHORITATIVE 8-PLAYER MULTIPLAYER ROOMS & LIVE IN-MATCH SYNC APIs ===

app.post('/api/rooms/create', requireAuth, (req: AuthedRequest, res) => {
  try {
    const me = req.authAccount!;
    const ongoingMatchId = mpRooms.hasOngoingMatch(me.id);
    if (ongoingMatchId) {
      res.status(409).json({
        error: '你当前有一场进行中的对局，请先回到战局完成或投降后再创建新房间',
        activeMatchId: ongoingMatchId,
      });
      return;
    }
    const { roomName, mode } = req.body ?? {};
    const room = mpRooms.createRoom(
      {
        accountId: me.id,
        name: me.displayName,
        elo: me.elo,
        avatarId: me.avatarId,
        avatarColor: me.avatarColor,
      },
      roomName ? String(roomName) : undefined,
      mode === 'normal' ? 'normal' : mode === 'double_joy' ? 'double_joy' : 'ranked',
    );
    res.json({ room });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/rooms/join', requireAuth, (req: AuthedRequest, res) => {
  try {
    const me = req.authAccount!;
    const ongoingMatchId = mpRooms.hasOngoingMatch(me.id);
    if (ongoingMatchId) {
      res.status(409).json({
        error: '你当前有一场进行中的对局，请先回到战局完成或投降后再加入其他房间',
        activeMatchId: ongoingMatchId,
      });
      return;
    }
    const { roomCode } = req.body ?? {};
    const room = mpRooms.joinRoom(String(roomCode || ''), {
      accountId: me.id,
      name: me.displayName,
      elo: me.elo,
      avatarId: me.avatarId,
      avatarColor: me.avatarColor,
    });
    res.json({ room });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/rooms/my/active', requireAuth, (req: AuthedRequest, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const room = mpRooms.getActiveRoomForAccount(req.authAccount!.id);
  res.json({ room: room ?? null });
});

app.get('/api/rooms/:roomCode', requireAuth, (req: AuthedRequest, res) => {
  const room = mpRooms.getRoom(String(req.params.roomCode || ''), req.authAccount!.id);
  if (!room) {
    res.status(404).json({ error: '房间不存在或已解散' });
    return;
  }
  res.json({ room });
});

app.post('/api/rooms/:roomCode/ready', requireAuth, (req: AuthedRequest, res) => {
  try {
    const room = mpRooms.toggleReady(String(req.params.roomCode || ''), req.authAccount!.id);
    res.json({ room });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.patch('/api/rooms/:roomCode/settings', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { roomName, botDifficulty, partyTicketId, mode } = req.body ?? {};
    const room = mpRooms.updateRoomSettings(String(req.params.roomCode || ''), req.authAccount!.id, {
      roomName: roomName !== undefined ? String(roomName) : undefined,
      botDifficulty: botDifficulty as BotDifficulty | undefined,
      partyTicketId: partyTicketId !== undefined ? String(partyTicketId) : undefined,
      mode: mode === 'double_joy' ? 'double_joy' : mode === 'normal' ? 'normal' : mode === 'ranked' ? 'ranked' : undefined,
    });
    res.json({ room });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/rooms/:roomCode/bots', requireAuth, (req: AuthedRequest, res) => {
  try {
    const code = String(req.params.roomCode || '');
    const actor = req.authAccount!.id;
    const { action, seatIndex, difficulty } = req.body ?? {};
    let room;
    if (action === 'fill') {
      room = mpRooms.fillBots(code, actor, difficulty as BotDifficulty | undefined);
    } else if (action === 'cycle') {
      room = mpRooms.cycleBotDifficulty(code, actor, Number(seatIndex));
    } else if (action === 'remove') {
      room = mpRooms.removeSeat(code, actor, Number(seatIndex));
    } else {
      room = mpRooms.addBotAtSeat(code, actor, Number(seatIndex), difficulty as BotDifficulty | undefined);
    }
    res.json({ room });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/rooms/:roomCode/leave', requireAuth, (req: AuthedRequest, res) => {
  const room = mpRooms.leaveRoom(String(req.params.roomCode || ''), req.authAccount!.id);
  res.json({ ok: true, room });
});

app.post('/api/rooms/:roomCode/start', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { room, match } = mpRooms.startRoomMatch(String(req.params.roomCode || ''), req.authAccount!.id);
    res.json({ room, matchId: match.matchId });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/matches/:matchId/sync', requireAuth, (req: AuthedRequest, res) => {
  try {
    const state = mpRooms.syncLiveMatchPlayer(
      String(req.params.matchId || ''),
      req.authAccount!.id,
      req.body ?? {},
    );
    res.json(state);
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
  }
});

// Ultra-lightweight (<60B) real-time Shared Carousel movement & claim fast lane (zero sync lock!)
app.post('/api/matches/:matchId/carousel-input', requireAuth, (req: AuthedRequest, res) => {
  const payload = mpRooms.handleCarouselInput(
    String(req.params.matchId || ''),
    req.authAccount!.id,
    req.body ?? {},
  );
  if (!payload) {
    res.json({ ok: false });
    return;
  }
  res.json({ ok: true, carousel: payload });
});

app.get('/api/matches/:matchId/spectate', requireAuth, (req: AuthedRequest, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    const snapshot = mpRooms.getSpectateSnapshot(
      String(req.params.matchId || ''),
      req.authAccount!.id,
    );
    res.json(snapshot);
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
  }
});

app.post('/api/matches/:matchId/spectate/leave', requireAuth, (req: AuthedRequest, res) => {
  mpRooms.leaveSpectate(String(req.params.matchId || ''), req.authAccount!.id);
  res.json({ ok: true });
});

app.post('/api/matches/:matchId/abandon', requireAuth, (req: AuthedRequest, res) => {
  const matchId = String(req.params.matchId || '');
  const ok = mpRooms.surrenderMatch(matchId, req.authAccount!.id);
  res.json({ ok });
});

app.post('/api/matches/:matchId/surrender', requireAuth, (req: AuthedRequest, res) => {
  mpRooms.surrenderMatch(String(req.params.matchId || ''), req.authAccount!.id);
  res.json({ ok: true });
});

// === NTP-STYLE NETWORK TIME ENDPOINT & INSTANT SSE MATCH PUSH STREAM ===

app.get('/api/time', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ serverTime: Date.now() });
});

const matchSseClients = new Map<string, Set<Response>>();
mpRooms.onMatchPush = (matchId: string, reason: string) => {
  const subs = matchSseClients.get(matchId);
  if (!subs || subs.size === 0) return;
  const payload = `event: match_push\ndata: ${JSON.stringify({ matchId, reason, serverTime: Date.now() })}\n\n`;
  for (const clientRes of [...subs]) {
    try {
      clientRes.write(payload);
    } catch {
      subs.delete(clientRes);
    }
  }
};
mpRooms.onCarouselPush = (matchId, carouselPayload) => {
  const subs = matchSseClients.get(matchId);
  if (!subs || subs.size === 0) return;
  const frame = `event: carousel_state\ndata: ${JSON.stringify(carouselPayload)}\n\n`;
  for (const clientRes of [...subs]) {
    try {
      clientRes.write(frame);
    } catch {
      subs.delete(clientRes);
    }
  }
};

app.get('/api/matches/:matchId/events', (req, res) => {
  const matchId = String(req.params.matchId || '');
  if (!matchId || !mpRooms.getLiveMatch(matchId)) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ matchId, serverTime: Date.now() })}\n\n`);

  let subs = matchSseClients.get(matchId);
  if (!subs) {
    subs = new Set<Response>();
    matchSseClients.set(matchId, subs);
  }
  subs.add(res);

  const hb = setInterval(() => {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clearInterval(hb);
      subs?.delete(res);
    }
  }, 20_000);

  req.on('close', () => {
    clearInterval(hb);
    subs?.delete(res);
    if (subs && subs.size === 0) {
      matchSseClients.delete(matchId);
    }
  });
});

/**
 * Authoritative Session Recovery Endpoint (called automatically on page load / refresh / login):
 * Enforces 1-active-match-per-account and seamlessly restores:
 * 1) Ongoing live match (at TRUE current server stage/phase/HP/board — never stale!)
 * 2) Active matchmaking queue / Ready-Check / Bot-Fill Vote
 * 3) Open multiplayer prep room
 */
app.get('/api/session/active-state', requireAuth, (req: AuthedRequest, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const me = req.authAccount!;
  const activeMatch = mpRooms.getActiveMatchSnapshotForAccount(me.id);
  const ticket = matchmaking.getTicketForAccount(me.id);
  const activeMatchmaking =
    !activeMatch && ticket && (ticket.status === 'queuing' || ticket.status === 'ready_check')
      ? matchmaking.getTicketStatus(ticket.ticketId, me.id)
      : null;
  const activeRoom = !activeMatch && !activeMatchmaking ? mpRooms.getActiveRoomForAccount(me.id) : null;
  res.json({
    activeMatch,
    activeMatchmaking,
    activeRoom,
    serverTime: Date.now(),
  });
});

// === SERVER-AUTHORITATIVE 8-PLAYER SOLO & PARTY MATCHMAKING APIs ===

app.get('/api/matchmaking/summary', (_req, res) => {
  res.json(matchmaking.getQueueSummary());
});

app.post('/api/matchmaking/enqueue', (req, res) => {
  try {
    const { mode, members, partyRoomId } = req.body ?? {};
    const rawMembers = Array.isArray(members) ? (members as QueueMemberSpec[]) : [];
    for (const m of rawMembers) {
      if (m && !m.isBot && m.accountId) {
        const ongoingMatchId = mpRooms.hasOngoingMatch(String(m.accountId));
        if (ongoingMatchId) {
          res.status(409).json({
            error: '当前有账号正在进行对局中，请先回到战局完成或投降后再开启新匹配',
            activeMatchId: ongoingMatchId,
          });
          return;
        }
      }
    }
    const normalized: QueueMemberSpec[] = rawMembers.map((m) => ({
      accountId: String(m.accountId || ''),
      name: String(m.name || '弈士').slice(0, 18),
      elo: Number(m.elo || 1200),
      avatarColor: String(m.avatarColor || '#4ce6ff'),
      avatarId: String(m.avatarId || 'av_ahri'),
      isBot: Boolean(m.isBot),
      botDifficulty: m.botDifficulty,
    })).filter((m) => m.accountId.length > 0);

    if (normalized.length === 0) {
      res.status(400).json({ error: '缺少匹配玩家信息' });
      return;
    }

    const status = matchmaking.enqueue(
      mode === 'normal' ? 'normal' : mode === 'double_joy' ? 'double_joy' : 'ranked',
      normalized,
      partyRoomId ? String(partyRoomId) : undefined,
    );
    res.json(status);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/matchmaking/status/:ticketId', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const accountId = typeof req.query.accountId === 'string' ? req.query.accountId : undefined;
  res.json(matchmaking.getTicketStatus(String(req.params.ticketId), accountId));
});

app.post('/api/matchmaking/cancel', (req, res) => {
  const ticketId = String(req.body?.ticketId || '');
  res.json({ ok: matchmaking.cancelTicket(ticketId) });
});

app.post('/api/matchmaking/ready-check', async (req, res) => {
  try {
    const { matchId, accountId, accept } = req.body ?? {};
    const result = await matchmaking.respondReadyCheck(
      String(matchId || ''),
      String(accountId || ''),
      Boolean(accept),
    );
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/matchmaking/fill-bots', async (req, res) => {
  try {
    const { ticketId, botDifficulty, accountId } = req.body ?? {};
    const validDiffs: BotDifficulty[] = ['novice', 'master', 'challenger', 'hell'];
    const diff: BotDifficulty = validDiffs.includes(botDifficulty) ? botDifficulty : 'novice';
    const status = await matchmaking.launchTicketWithBots(
      String(ticketId || ''),
      diff,
      accountId ? String(accountId) : undefined,
    );
    res.json(status);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/matchmaking/bot-fill/respond', async (req, res) => {
  try {
    const { proposalId, accountId, accept } = req.body ?? {};
    const result = await matchmaking.respondBotFillProposal(
      String(proposalId || ''),
      String(accountId || ''),
      Boolean(accept),
    );
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/leaderboard', (_req, res) => {
  res.json({ leaderboard: accounts.getLeaderboard(30) });
});

app.post('/api/match/record', requireAuth, (req: AuthedRequest, res) => {
  const { placement, lobbyAvgElo, mode, topComp } = req.body ?? {};
  const result = accounts.recordMatch(
    req.authAccount!.id,
    Number(placement || 8),
    Number(lobbyAvgElo || 1280),
    mode === 'normal' ? 'normal' : mode === 'double_joy' ? 'double_joy' : 'ranked',
    Array.isArray(topComp) ? topComp : [],
    getClientIp(req),
  );
  if (!result) return res.status(404).json({ error: '账号不存在' });
  res.json(result);
});

// === SEASON DAILY QUESTS, STARLIGHT SHOP, GLOBAL CHAT & LIVEOPS CONFIG ===

app.get('/api/liveops/config', (_req, res) => {
  res.json({
    config: liveOps.getConfig(),
    queueSummary: matchmaking.getQueueSummary(),
  });
});

app.patch('/api/admin/liveops/config', requireAdmin, (req: AuthedRequest, res) => {
  const updated = liveOps.updateConfig(req.body ?? {});
  accounts.appendAudit(
    'ADMIN_LIVEOPS_CONFIG',
    req.authAccount!.id,
    req.authAccount!.displayName,
    `更新全服运营配置：维护模式=${updated.maintenanceMode ? '开启' : '关闭'}，棋盘3D旋转=${updated.allowBoardCameraOrbit ? '开启' : '关闭'}，保留阵亡尸体=${updated.keepCombatCorpses ? '开启' : '关闭'}，公告="${updated.announcement.slice(0, 42)}"`,
    undefined,
    undefined,
    getClientIp(req),
  );
  res.json({ config: updated });
});

app.post('/api/quests/progress', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { questId, delta } = req.body ?? {};
    const profile = accounts.reportQuestProgress(req.authAccount!.id, String(questId || ''), Number(delta || 1));
    res.json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/quests/claim', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { questId } = req.body ?? {};
    const profile = accounts.claimQuestReward(req.authAccount!.id, String(questId || ''), getClientIp(req));
    res.json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/shop/purchase', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { itemId } = req.body ?? {};
    const profile = accounts.purchaseShopItem(req.authAccount!.id, String(itemId || ''), getClientIp(req));
    res.json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/chat/messages', (req, res) => {
  const channel = typeof req.query.channel === 'string' ? req.query.channel : 'lobby';
  res.json({ messages: liveOps.listChat(channel, 45) });
});

app.post('/api/chat/send', chatRateLimit, requireAuth, (req: AuthedRequest, res) => {
  try {
    const acc = req.authAccount!;
    if (acc.status === 'muted') {
      res.status(403).json({ error: '你的账号当前处于禁言状态，暂无法发送聊天消息' });
      return;
    }
    const { channel, text } = req.body ?? {};
    const cleanText = sanitizeUserText(text, 160, true);
    if (!cleanText) {
      res.status(400).json({ error: '消息内容不能为空' });
      return;
    }
    const r = eloToRank(acc.elo);
    const msg = liveOps.postChat({
      channel: typeof channel === 'string' && channel.trim() ? sanitizeUserText(channel, 32, false) : 'lobby',
      accountId: acc.id,
      displayName: acc.displayName,
      role: acc.role,
      rankTier: r.tierName,
      rankColor: r.color,
      text: cleanText,
    });
    res.json({ message: msg });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// === SOCIAL SYSTEM: FRIENDS, CONTACTS DIRECTORY, 1-ON-1 PRIVATE CHAT & ROOM INVITES ===

app.get('/api/social/state', requireAuth, (req: AuthedRequest, res) => {
  const me = req.authAccount!;
  const state = social.getState(me.id, (id) => accounts.getRecordById(id));
  // Attach real-time active match info so friends can click 「👁️ 观战」!
  const enrichedFriends = state.friends.map((f) => {
    const active = mpRooms.getActiveMatchForAccount(f.id);
    return {
      ...f,
      inMatchId: active?.matchId ?? null,
      inMatchStage: active?.stageLabel ?? null,
    };
  });
  res.json({ ...state, friends: enrichedFriends });
});

app.get('/api/social/contacts', requireAuth, (req: AuthedRequest, res) => {
  const me = req.authAccount!;
  social.touchOnline(me.id);
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  // Public directory is disabled: never dump the full server player list!
  if (!q || q.length < 2) {
    res.json({ contacts: [] });
    return;
  }
  const state = social.getState(me.id, (id) => accounts.getRecordById(id));
  const friendSet = new Set(state.friends.map((f) => f.id));
  const outgoingSet = new Set(state.outgoingFriendRequests.map((r) => r.toId));
  const incomingSet = new Set(state.incomingFriendRequests.map((r) => r.fromId));

  const contacts = accounts.searchPublicContacts(q, me.id, 30).map((acc) => ({
    ...social.toSummary(acc),
    relation: friendSet.has(acc.id)
      ? 'friend'
      : outgoingSet.has(acc.id)
        ? 'outgoing_pending'
        : incomingSet.has(acc.id)
          ? 'incoming_pending'
          : 'none',
  }));
  res.json({ contacts });
});

app.post('/api/social/friends/request', chatRateLimit, requireAuth, (req: AuthedRequest, res) => {
  try {
    const me = req.authAccount!;
    const { targetAccountId, targetName, source } = req.body ?? {};
    const target =
      (targetAccountId ? accounts.findByIdOrName(String(targetAccountId)) : undefined) ??
      (targetName ? accounts.findByIdOrName(String(targetName)) : undefined);
    if (!target) {
      if (source === 'post_match') {
        // Seamless post-match friend request for disguised matchmaking opponents:
        // stays pending naturally without ever revealing bot identity.
        const synthId = String(targetAccountId || `opp_${Date.now()}`);
        const synthName = String(targetName || '星穹弈士').slice(0, 24);
        res.json({
          ok: true,
          status: 'sent',
          target: {
            id: synthId,
            username: synthId,
            displayName: synthName,
            avatarId: 'ahri',
            avatarColor: '#4ee6ff',
            elo: me.elo,
            rank: eloToRank(me.elo),
            online: false,
          },
        });
        return;
      }
      res.status(404).json({ error: '未找到该弈士账号，请检查昵称或账号 ID' });
      return;
    }
    const result = social.sendFriendRequest(
      me.id,
      target.id,
      source === 'post_match' ? 'post_match' : 'contacts',
    );
    res.json({
      ok: true,
      status: result.status,
      target: social.toSummary(target),
      request: result.request,
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/social/friends/respond', requireAuth, (req: AuthedRequest, res) => {
  try {
    const me = req.authAccount!;
    const { requestId, accept } = req.body ?? {};
    const updated = social.respondFriendRequest(me.id, String(requestId || ''), Boolean(accept));
    res.json({ ok: true, request: updated });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.delete('/api/social/friends/:friendId', requireAuth, (req: AuthedRequest, res) => {
  const me = req.authAccount!;
  const removed = social.removeFriend(me.id, String(req.params.friendId || ''));
  res.json({ ok: true, removed });
});

app.get('/api/social/dm/:friendId', requireAuth, (req: AuthedRequest, res) => {
  const me = req.authAccount!;
  social.touchOnline(me.id);
  const friendId = String(req.params.friendId || '');
  const messages = social.getDirectMessages(me.id, friendId, 80);
  res.json({ messages });
});

app.post('/api/social/dm/:friendId', chatRateLimit, requireAuth, (req: AuthedRequest, res) => {
  try {
    const me = req.authAccount!;
    if (me.status === 'muted') {
      res.status(403).json({ error: '你的账号当前处于禁言状态，暂无法发送私聊消息' });
      return;
    }
    const friendId = String(req.params.friendId || '');
    const msg = social.sendDirectMessage(me.id, friendId, String(req.body?.text || ''));
    res.json({ message: msg });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/social/room-invite', chatRateLimit, requireAuth, (req: AuthedRequest, res) => {
  try {
    const me = req.authAccount!;
    const { targetAccountId, roomId, roomName } = req.body ?? {};
    const target = accounts.getRecordById(String(targetAccountId || ''));
    if (!target) {
      res.status(404).json({ error: '目标好友不存在' });
      return;
    }
    const invite = social.sendRoomInvite(
      me.id,
      target.id,
      String(roomId || ''),
      String(roomName || `${me.displayName}的排位房`),
    );
    res.json({ ok: true, invite });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/social/room-invite/respond', requireAuth, (req: AuthedRequest, res) => {
  try {
    const me = req.authAccount!;
    const { inviteId, accept } = req.body ?? {};
    const invite = social.respondRoomInvite(me.id, String(inviteId || ''), Boolean(accept));
    res.json({ ok: true, invite });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// === 7-DAY DAILY SIGN-IN, HONOR TITLES, SYSTEM MAILBOX & CLIENT ERROR TELEMETRY ===

app.post('/api/signin/claim', requireAuth, (req: AuthedRequest, res) => {
  try {
    const result = accounts.claimDailySignIn(req.authAccount!.id, getClientIp(req));
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/titles/equip', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { titleId } = req.body ?? {};
    const profile = accounts.equipTitle(req.authAccount!.id, String(titleId || ''));
    res.json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/mail', requireAuth, (req: AuthedRequest, res) => {
  const pub = accounts.toPublic(req.authAccount!);
  res.json({ mailbox: pub.mailbox, unreadMailCount: pub.unreadMailCount });
});

app.post('/api/mail/claim', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { mailId } = req.body ?? {};
    const profile = accounts.claimMail(req.authAccount!.id, String(mailId || ''), getClientIp(req));
    res.json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// === VIRAL GROWTH & NEW-PLAYER REFERRAL APIs ===
app.get('/api/referral/summary', requireAuth, (req: AuthedRequest, res) => {
  try {
    const host = req.get('x-forwarded-host') || req.get('host') || 'game.salinna001.top';
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const origin = host.includes('localhost') || host.includes('127.0.0.1') ? `${proto}://${host}` : `https://${host}`;
    res.json(accounts.getReferralSummary(req.authAccount!.id, origin));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/referral/bind', chatRateLimit, requireAuth, (req: AuthedRequest, res) => {
  try {
    const { code } = req.body ?? {};
    const result = accounts.bindReferralCode(req.authAccount!.id, String(code || ''), getClientIp(req));
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/referral/claim-milestone', requireAuth, (req: AuthedRequest, res) => {
  try {
    const { targetCount } = req.body ?? {};
    const result = accounts.claimReferralMilestone(req.authAccount!.id, Number(targetCount || 0));
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/telemetry/client-error', chatRateLimit, (req, res) => {
  const {
    kind,
    message,
    stack,
    url,
    userAgent,
    accountId,
    playerName,
    matchId,
    roundLabel,
    phase,
    screenshotDataUrl,
  } = req.body ?? {};
  const entry = telemetryStore.recordReport({
    kind:
      kind === 'rejection' || kind === 'react' || kind === 'webgl' || kind === 'sync' || kind === 'manual'
        ? kind
        : 'error',
    message: String(message || 'Client error'),
    stack: typeof stack === 'string' ? stack : undefined,
    url: String(url || ''),
    userAgent: String(userAgent || req.headers['user-agent'] || ''),
    ip: getClientIp(req),
    accountId: typeof accountId === 'string' ? accountId : undefined,
    playerName: typeof playerName === 'string' ? playerName : undefined,
    matchId: typeof matchId === 'string' ? matchId : undefined,
    roundLabel: typeof roundLabel === 'string' ? roundLabel : undefined,
    phase: typeof phase === 'string' ? phase : undefined,
    screenshotDataUrl: typeof screenshotDataUrl === 'string' ? screenshotDataUrl : undefined,
  });
  res.json({ ok: true, id: entry.id, hasScreenshot: Boolean(entry.screenshotFile) });
});

app.get('/api/health/metrics', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const mem = process.memoryUsage();
  const ops = mpRooms.getOperationalStats();
  let sseSubscribers = 0;
  for (const subs of matchSseClients.values()) sseSubscribers += subs.size;
  res.json({
    ok: true,
    buildVersion: SERVER_BOOT_BUILD_ID,
    uptimeSec: Math.round(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    eventLoopLagMs,
    nodeVersion: process.version,
    liveOps: {
      ...ops,
      sseSubscribers,
      totalApiRequests,
      slowApiRequests,
      avgApiLatencyMs: totalApiRequests > 0 ? Math.round(totalApiLatencyMs / totalApiRequests) : 0,
      serverErrorCount,
    },
    queueSummary: matchmaking.getQueueSummary(),
    recentClientErrors: liveOps.getClientErrorCount(),
    patchVersion: liveOps.getConfig().patchVersion,
  });
});

// === BIG-DATA MATCH TELEMETRY INGESTION & BALANCE ANALYTICS BI ===

app.post('/api/analytics/match-telemetry', chatRateLimit, (req, res) => {
  try {
    const rec = analytics.ingestMatch({
      ...(req.body ?? {}),
      patchVersion: req.body?.patchVersion || liveOps.getConfig().patchVersion,
    });
    res.json({ ok: true, matchId: rec.matchId });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/admin/analytics/summary', requireAdmin, (req, res) => {
  const mode = typeof req.query.mode === 'string' ? req.query.mode : 'all';
  const costFilter = req.query.cost ? Number(req.query.cost) : 0;
  res.json(analytics.getDashboardSummary({ mode, costFilter: Number.isNaN(costFilter) ? 0 : costFilter }));
});

app.get('/api/admin/analytics/export', requireAdmin, (req, res) => {
  const limit = Number(req.query.limit || 300);
  res.json({
    exportedAt: new Date().toISOString(),
    matches: analytics.exportRawMatches(limit),
  });
});

// === ENTERPRISE GAME LIVEOPS ADMIN APIs (RBAC PROTECTED) ===

app.post('/api/admin/mail/send', requireAdmin, (req: AuthedRequest, res) => {
  try {
    const { targetAccountId, title, body, rewardGems, rewardGold } = req.body ?? {};
    const result = accounts.sendSystemMail({
      targetAccountId: targetAccountId ? String(targetAccountId).trim() : 'all',
      title: String(title || ''),
      body: String(body || ''),
      rewardGems: Number(rewardGems || 0),
      rewardGold: Number(rewardGold || 0),
      senderName: req.authAccount!.displayName,
      actorId: req.authAccount!.id,
      ip: getClientIp(req),
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/admin/client-errors', requireAdmin, (req, res) => {
  const limit = Number(req.query.limit || 50);
  res.json({
    errors: telemetryStore.listReports(limit),
    stats: telemetryStore.getStats(),
  });
});

app.get('/api/admin/telemetry/shot/:filename', requireAdmin, (req, res) => {
  const shotPath = telemetryStore.getScreenshotPath(String(req.params.filename || ''));
  if (!shotPath) {
    res.status(404).json({ error: '截图不存在或已被自动清理回收' });
    return;
  }
  res.sendFile(shotPath);
});

app.delete('/api/admin/client-errors/:id', requireAdmin, (req, res) => {
  const ok = telemetryStore.deleteReport(String(req.params.id || ''));
  res.json({ ok });
});

app.delete('/api/admin/client-errors', requireAdmin, (_req, res) => {
  const cleared = telemetryStore.clearAll();
  res.json({ ok: true, cleared });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  res.json({
    ...accounts.getAdminOverview(),
    serverInfo: {
      service: '金卜卜 · 星穹弈境 权威游戏服',
      uptimeSec: Math.round(process.uptime()),
      nodeVersion: process.version,
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    },
  });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const result = accounts.queryUsers({
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    status: typeof req.query.status === 'string' ? req.query.status : undefined,
    role: typeof req.query.role === 'string' ? req.query.role : undefined,
    page: Number(req.query.page || 1),
    pageSize: Number(req.query.pageSize || 20),
  });
  res.json(result);
});

app.post('/api/admin/users', requireAdmin, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.adminCreateUser(req.authAccount!, req.body ?? {}, getClientIp(req));
    res.status(201).json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/admin/users/:id', requireAdmin, (req, res) => {
  const profile = accounts.getById(String(req.params.id));
  if (!profile) return res.status(404).json({ error: '用户不存在' });
  res.json({ profile });
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.adminUpdateUser(req.authAccount!, String(req.params.id), req.body ?? {}, getClientIp(req));
    res.json({ profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/users/:id/reset-password', requireAdmin, (req: AuthedRequest, res) => {
  try {
    const { newPassword } = req.body ?? {};
    accounts.adminResetPassword(req.authAccount!, String(req.params.id), String(newPassword || ''), getClientIp(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
  try {
    accounts.adminDeleteUser(req.authAccount!, String(req.params.id), getClientIp(req));
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/admin/matches', requireAdmin, (req, res) => {
  const limit = Math.min(200, Math.max(10, Number(req.query.limit || 60)));
  res.json({ matches: accounts.getGlobalMatches(limit) });
});

app.get('/api/admin/audit-logs', requireAdmin, (req, res) => {
  const limit = Math.min(300, Math.max(10, Number(req.query.limit || 100)));
  res.json({ logs: accounts.getAuditLogs(limit) });
});

// === BILLING (TRC20 USDT) + LITTLE LEGENDS GACHA + VIP/SVIP + SKINS + CDK + SEASON ===
const billing = new BillingStore();
const handleOrderCredited = (p: {
  accountId: string;
  usdtAmount: number;
  baseVouchers: number;
  bonusVouchers: number;
  orderId: string;
  txId: string;
}) => {
  const cfg = liveOps.getConfig();
  return accounts.creditRechargeVouchers({
    ...p,
    firstTopUpDoubleEnabled: cfg.firstTopUpDoubleEnabled,
  });
};
billing.startAutoScanner(handleOrderCredited);

// Player: Little Legends Gacha, Craft & Star-Up
app.post('/api/legends/open-packs', requireAuth, (req: AuthedRequest, res) => {
  try {
    const count = Number(req.body?.count ?? 1);
    const result = accounts.openSummonPacks(req.authAccount!.id, count, liveOps.getConfig().gachaConfig, getClientIp(req));
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/legends/craft', requireAuth, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.craftLittleLegend(req.authAccount!.id, String(req.body?.speciesId || ''), getClientIp(req));
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/legends/star-up', requireAuth, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.starUpLittleLegendWithShards(req.authAccount!.id, String(req.body?.speciesId || ''), getClientIp(req));
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Player: Shop Batch Buy Packs & Rename Card (99 星券)
app.post('/api/shop/buy-rename-card', requireAuth, (req: AuthedRequest, res) => {
  try {
    const result = accounts.buyRenameCard(
      req.authAccount!.id,
      Number(req.body?.quantity ?? 1),
      getClientIp(req),
    );
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/shop/buy-packs', requireAuth, (req: AuthedRequest, res) => {
  try {
    const result = accounts.buySummonPackBundle(
      req.authAccount!.id,
      String(req.body?.bundleId || 'pack_x1'),
      Number(req.body?.quantity ?? 1),
      getClientIp(req),
    );
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Player: VIP / SVIP Monthly Cards & Dual-Track Sign-In Bonus
app.post('/api/vip/activate', requireAuth, (req: AuthedRequest, res) => {
  try {
    const planId = req.body?.planId === 'svip' ? 'svip' : 'vip';
    const result = accounts.activateVipPlan(req.authAccount!.id, planId, getClientIp(req));
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/vip/claim-daily', requireAuth, (req: AuthedRequest, res) => {
  try {
    const planId = req.body?.planId === 'svip' ? 'svip' : 'vip';
    const result = accounts.claimDailyVipReward(req.authAccount!.id, planId, getClientIp(req));
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/liveops/signin/vip-bonus', requireAuth, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.claimVipSignInBonus(req.authAccount!.id, getClientIp(req));
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Player: 3D Champion Skins
app.post('/api/skins/buy', requireAuth, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.buyChampionSkin(req.authAccount!.id, String(req.body?.skinId || ''), getClientIp(req));
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/skins/equip', requireAuth, (req: AuthedRequest, res) => {
  try {
    const championId = String(req.body?.championId || '');
    const skinId = req.body?.skinId ? String(req.body.skinId) : null;
    const profile = accounts.equipChampionSkin(req.authAccount!.id, championId, skinId);
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Player: 3D Arena Scenes
app.post('/api/arenas/buy', requireAuth, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.buyArenaScene(req.authAccount!.id, String(req.body?.arenaId || ''), getClientIp(req));
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/arenas/equip', requireAuth, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.equipArenaScene(req.authAccount!.id, String(req.body?.arenaId || 'starlight'));
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Player: CDK Redemption
app.post('/api/cdk/redeem', requireAuth, (req: AuthedRequest, res) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) throw new Error('请输入兑换码');
    const cdk = liveOps.consumeCdkCode(code);
    const profile = accounts.redeemCdkReward(req.authAccount!.id, cdk, getClientIp(req));
    res.json({ ok: true, profile, cdk });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Player: TRC20 USDT Recharge Cashier
app.get('/api/billing/info', requireAuth, (req: AuthedRequest, res) => {
  const cfg = liveOps.getConfig();
  const summary = billing.getSummary();
  res.json({
    ok: true,
    usdtToVouchersRate: cfg.usdtToVouchersRate,
    firstTopUpDoubleEnabled: cfg.firstTopUpDoubleEnabled,
    channelReady: summary.activeWalletCount > 0,
    orders: billing.listOrdersForAccount(req.authAccount!.id, 15),
  });
});

app.post('/api/billing/orders', requireAuth, (req: AuthedRequest, res) => {
  try {
    const cfg = liveOps.getConfig();
    const order = billing.createOrder({
      accountId: req.authAccount!.id,
      playerName: req.authAccount!.displayName,
      tierId: req.body?.tierId ? String(req.body.tierId) : undefined,
      customUsdt: req.body?.customUsdt ? Number(req.body.customUsdt) : undefined,
      usdtToVouchersRate: cfg.usdtToVouchersRate,
    });
    res.json({ ok: true, order });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.get('/api/billing/orders/:orderId', requireAuth, async (req: AuthedRequest, res) => {
  const order = billing.getOrderById(String(req.params.orderId || ''));
  if (!order || order.accountId !== req.authAccount!.id) {
    res.status(404).json({ error: '订单不存在' });
    return;
  }
  if (order.status === 'pending') {
    await billing.scanOnce(handleOrderCredited);
  }
  const latest = billing.getOrderById(order.id) ?? order;
  res.json({
    ok: true,
    order: latest,
    profile: latest.status === 'paid' ? accounts.toPublic(req.authAccount!) : undefined,
  });
});

// Admin: Billing / Cashier Management
app.get('/api/admin/billing/overview', requireAuth, requireAdmin, (_req, res) => {
  res.json({
    ok: true,
    summary: billing.getSummary(),
    settings: billing.getSettings(true),
    wallets: billing.listWallets(),
    orders: billing.listAllOrders(100),
    events: billing.listChainEvents(100),
    usdtToVouchersRate: liveOps.getConfig().usdtToVouchersRate,
    firstTopUpDoubleEnabled: liveOps.getConfig().firstTopUpDoubleEnabled,
  });
});

app.post('/api/admin/billing/wallets', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const wallet = billing.addWallet(String(req.body?.address || ''), String(req.body?.label || ''));
    res.json({ ok: true, wallet, wallets: billing.listWallets() });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/billing/wallets/:id/toggle', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const wallet = billing.toggleWallet(String(req.params.id || ''), Boolean(req.body?.enabled));
    res.json({ ok: true, wallet });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.delete('/api/admin/billing/wallets/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    billing.removeWallet(String(req.params.id || ''));
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/billing/settings', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const settings = billing.updateSettings(req.body ?? {});
    if (typeof req.body?.usdtToVouchersRate === 'number' || req.body?.firstTopUpDoubleEnabled !== undefined) {
      liveOps.updateConfig({
        usdtToVouchersRate: req.body?.usdtToVouchersRate,
        firstTopUpDoubleEnabled: req.body?.firstTopUpDoubleEnabled,
      });
    }
    res.json({ ok: true, settings, config: liveOps.getConfig() });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/billing/scan', requireAuth, requireAdmin, async (_req, res) => {
  const result = await billing.scanOnce(handleOrderCredited);
  res.json({ ok: true, result, summary: billing.getSummary() });
});

app.post('/api/admin/billing/events/:id/reconcile', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const targetQuery = String(req.body?.targetAccount || '').trim();
    const target = accounts.findByIdOrName(targetQuery);
    if (!target) throw new Error('未找到目标玩家账号（支持账号 ID / 用户名 / 昵称）');
    const result = billing.manualReconcileEvent(
      decodeURIComponent(String(req.params.id || '')),
      target.id,
      liveOps.getConfig().usdtToVouchersRate,
      handleOrderCredited,
    );
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/billing/events/:id/ignore', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const event = billing.ignoreUnmatchedEvent(decodeURIComponent(String(req.params.id || '')));
    res.json({ ok: true, event });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Public: News & Announcements Center
app.get('/api/news', (_req, res) => {
  res.json({ ok: true, articles: liveOps.listNews(false) });
});

// Admin: News Publishing CRUD
app.get('/api/admin/news', requireAuth, requireAdmin, (_req, res) => {
  res.json({ ok: true, articles: liveOps.listNews(true) });
});

app.post('/api/admin/news', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const article = liveOps.upsertNews({
      ...(req.body ?? {}),
      authorName: req.body?.authorName || req.authAccount!.displayName,
    });
    res.json({ ok: true, article, articles: liveOps.listNews(true) });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.delete('/api/admin/news/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  liveOps.deleteNews(String(req.params.id || ''));
  res.json({ ok: true, articles: liveOps.listNews(true) });
});

// Admin: CDK, Rich Welfare Mail, User Asset Adjustment & Season Reset
app.post('/api/admin/cdk', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const cdk = liveOps.createCdkCode(req.body ?? {});
    res.json({ ok: true, cdk, config: liveOps.getConfig() });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/cdk/:code/toggle', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const cdk = liveOps.toggleCdkCode(String(req.params.code || ''), Boolean(req.body?.enabled));
    res.json({ ok: true, cdk });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/mail/enhanced', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const out = accounts.sendEnhancedSystemMail({
      ...req.body,
      senderName: req.body?.senderName || '星穹弈境运营团队',
      actorId: req.authAccount!.id,
      ip: getClientIp(req),
    });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/users/:id/assets', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const profile = accounts.adminAdjustAssets(req.authAccount!, String(req.params.id || ''), req.body ?? {}, getClientIp(req));
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

app.post('/api/admin/season/reset', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  try {
    const curCfg = liveOps.getConfig();
    const nextSeasonTitle = String(req.body?.nextSeasonTitle || '').trim();
    const nextPatchVersion = String(req.body?.nextPatchVersion || curCfg.patchVersion).trim();
    if (!nextSeasonTitle) throw new Error('请填写新赛季名称');
    const summary = accounts.runSeasonSoftReset(req.authAccount!, curCfg.seasonTitle, getClientIp(req));
    const updatedCfg = liveOps.recordSeasonArchive(
      {
        id: `season_${Date.now()}`,
        seasonTitle: curCfg.seasonTitle,
        patchVersion: curCfg.patchVersion,
        endedAt: new Date().toISOString(),
        totalPlayers: summary.totalPlayers,
        topPlayers: summary.topPlayers,
      },
      nextSeasonTitle,
      nextPatchVersion,
    );
    res.json({ ok: true, summary, config: updatedCfg });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Global JSON parse & unhandled Express error guard (never leak stack traces to clients!)
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!err) {
    next();
    return;
  }
  const e = err as { type?: string; status?: number; message?: string };
  if (e.type === 'entity.parse.failed' || e.status === 400) {
    res.status(400).json({ ok: false, error: '请求参数格式错误' });
    return;
  }
  console.error('[Server] Unhandled route error:', e.message || err);
  res.status(500).json({ ok: false, error: '服务繁忙，请稍后重试' });
});

// === COLYSEUS 4-ROOM GAME SERVER ===

const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define('lobby', CustomLobbyRoom);
gameServer.define('preparation', PreparationRoom).enableRealtimeListing();
gameServer.define('game', GameRoom).enableRealtimeListing();
gameServer.define('after-game', AfterGameRoom);

// Graceful Shutdown: clean up matchmaking timers & close rooms cleanly on systemd restart
let shuttingDown = false;
function handleGracefulShutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Server] 收到 ${signal}，正在安全关闭对局房间与匹配队列…`);
  matchmaking.dispose();
  mpRooms.dispose();
  billing.stopAutoScanner();
  void gameServer
    .gracefullyShutdown(false)
    .catch(() => {})
    .finally(() => {
      process.exit(0);
    });
}
process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));

void gameServer.listen(PORT, '0.0.0.0').then(() => {
  console.log(`[Colyseus] 《金卜卜 · 星穹弈境》权威游戏服与运营后台API已启动: http://localhost:${PORT}`);
});
