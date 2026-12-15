import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { applyRankedEloChange, calculatePlacementEloDelta, computeSeasonSoftResetElo, eloToRank, RANK_TIERS, type RankTierInfo } from '../src/shared/core/rankSystem';
import { ARENA_SCENES, ARENA_SCENE_MAP } from '../src/shared/data/arenaScenes';
import {
  DAILY_QUESTS,
  DUAL_SIGN_IN_REWARDS,
  FIRST_TOPUP_BONUS,
  PLAYER_TITLES,
  REFERRAL_INVITER_PER_JOIN_REWARD,
  REFERRAL_MILESTONES,
  REFERRAL_NEWBIE_REWARD,
  SHOP_CATALOG,
  SIGN_IN_REWARDS,
  SUMMON_PACK_BUNDLES,
  VIP_PLANS,
  type VipTierId,
} from '../src/shared/data/liveOpsCatalog';
import {
  DEFAULT_GACHA_CONFIG,
  getCopiesNeededForNextStar,
  isValidLittleLegendId,
  LITTLE_LEGEND_MAP,
  LITTLE_LEGEND_RARITY_META,
  LITTLE_LEGENDS,
  NEW_ACCOUNT_FREE_PACKS,
  rollSingleSummonPack,
  STARTER_LITTLE_LEGEND_ID,
  type GachaConfig,
  type GachaPityState,
  type LittleLegendSpeciesId,
  type OwnedLegendEntry,
  type PackDropItem,
} from '../src/shared/data/littleLegends';
import { CHAMPION_SKIN_MAP, CHAMPION_SKINS } from '../src/shared/data/championSkins';

export interface MailMessage {
  id: string;
  title: string;
  body: string;
  senderName: string;
  rewardGems: number;
  rewardGold: number;
  rewardVouchers?: number;
  rewardShards?: number;
  rewardPacks?: number;
  rewardLegendId?: LittleLegendSpeciesId;
  claimed: boolean;
  sentAt: string;
}

export type UserRole = 'player' | 'gm' | 'admin';
export type AccountStatus = 'active' | 'muted' | 'banned';

const RESERVED_STAFF_NAME_PATTERNS: RegExp[] = [
  /admin/i,
  /\bgm\b/i,
  /staff/i,
  /moderator/i,
  /support/i,
  /kefu/i,
  /官方/,
  /客服/,
  /管理员/,
  /总策划/,
  /策划/,
  /总督察/,
  /督察/,
  /运营/,
  /系统/,
  /版主/,
  /超管/,
  /巡查/,
];

function assertNotReservedStaffName(raw: string): void {
  const normalized = raw.replace(/[\s·._\-|【】[\]()（）]/g, '');
  if (!normalized) return;
  for (const rx of RESERVED_STAFF_NAME_PATTERNS) {
    if (rx.test(raw) || rx.test(normalized)) {
      throw new Error('该名称包含受保护的官方/工作人员关键词，为防范冒充请更换其他昵称');
    }
  }
}

export interface MatchRecord {
  id: string;
  accountId: string;
  playerName: string;
  playedAt: string;
  placement: number;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  mode: 'ranked' | 'normal' | 'double_joy';
  topComp: string[];
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  action: string;
  actorId: string;
  actorName: string;
  targetId?: string;
  targetName?: string;
  detail: string;
  ip?: string;
}

export interface AccountRecord {
  id: string;
  username: string;
  email: string;
  phone?: string;
  phoneVerified?: boolean;
  displayName: string;
  passwordHash: string;
  salt: string;
  role: UserRole;
  status: AccountStatus;
  banReason?: string;
  isGuest: boolean;
  avatarId: string;
  avatarColor: string;
  customAvatarUrl?: string;
  renameCount?: number;
  renameCards?: number;
  littleLegendId?: string;
  elo: number;
  peakElo?: number;
  gems: number;
  vouchers?: number; // 星券 (点券)
  shards?: number;   // 星灵碎片
  summonPacks?: number; // 小小英雄召唤包数量
  goldCoins: number;
  ownedLegends?: Record<string, OwnedLegendEntry>;
  gachaPity?: GachaPityState;
  starterGrantDone?: boolean;
  legendRevokeV2Done?: boolean;
  vipExpiresAt?: string;
  svipExpiresAt?: string;
  lastVipClaimDate?: string;
  lastSvipClaimDate?: string;
  vipSignInClaimedDate?: string;
  ownedSkins?: string[];
  equippedSkins?: Record<string, string>; // championId -> skinId
  ownedArenas?: string[];
  equippedArenaId?: string;
  firstTopUpClaimed?: boolean;
  totalUsdtRecharged?: number;
  redeemedCdks?: string[];
  gamesPlayed: number;
  wins: number;
  top4: number;
  ownedCosmetics?: string[];
  equippedFrameId?: string;
  questProgress?: Record<string, number>;
  claimedQuests?: string[];
  signInStreak?: number;
  lastSignInDate?: string;
  unlockedTitles?: string[];
  equippedTitleId?: string;
  mailbox?: MailMessage[];
  inviteCode?: string;
  referredByAccountId?: string;
  referredByName?: string;
  referredAccountIds?: string[];
  claimedReferralMilestones?: number[];
  lastMatchRecordedAt?: number;
  history: MatchRecord[];
  createdAt: string;
  lastLoginAt: string;
  lastLoginIp?: string;
}

export interface PublicProfile {
  id: string;
  username: string;
  email: string;
  phone?: string;
  phoneVerified?: boolean;
  displayName: string;
  role: UserRole;
  status: AccountStatus;
  banReason?: string;
  isGuest: boolean;
  avatarId: string;
  avatarColor: string;
  customAvatarUrl?: string;
  renameCount?: number;
  renameCards?: number;
  littleLegendId?: string;
  elo: number;
  peakElo: number;
  rank: RankTierInfo;
  gems: number;
  vouchers: number;
  shards: number;
  summonPacks: number;
  goldCoins: number;
  littleLegendStar: 1 | 2 | 3;
  ownedLegends: Record<string, OwnedLegendEntry>;
  gachaPity: GachaPityState;
  vipActive: boolean;
  vipExpiresAt?: string;
  vipDaysLeft: number;
  canClaimVipDaily: boolean;
  svipActive: boolean;
  svipExpiresAt?: string;
  svipDaysLeft: number;
  canClaimSvipDaily: boolean;
  canClaimVipSignInToday: boolean;
  ownedSkins: string[];
  equippedSkins: Record<string, string>;
  ownedArenas: string[];
  equippedArenaId: string;
  firstTopUpClaimed: boolean;
  totalUsdtRecharged: number;
  gamesPlayed: number;
  wins: number;
  top4: number;
  ownedCosmetics: string[];
  equippedFrameId?: string;
  questProgress: Record<string, number>;
  claimedQuests: string[];
  signInStreak: number;
  lastSignInDate: string;
  canSignInToday: boolean;
  unlockedTitles: string[];
  equippedTitleId: string;
  unreadMailCount: number;
  mailbox: MailMessage[];
  inviteCode: string;
  referredByName?: string;
  invitedCount: number;
  createdAt: string;
  lastLoginAt: string;
  history: MatchRecord[];
}

interface ResetCodeEntry {
  accountId: string;
  code: string;
  expiresAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_FILE = path.join(DATA_DIR, 'accounts.json');
const MATCHES_FILE = path.join(DATA_DIR, 'matches.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit_logs.json');
const TOKEN_SECRET = process.env.TFT_TOKEN_SECRET || 'jinbubu-starlight-secret-key-2026';
const TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90-day persistent game login with sliding refresh
const TOKEN_REFRESH_GRACE_MS = 30 * 24 * 60 * 60 * 1000; // Allow seamless renewal within 30d past old 7d expiry

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function verifyPasswordHash(password: string, salt: string, storedHex: string): boolean {
  if (!salt || !storedHex) return false;
  const computed = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(storedHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

const ALPHA_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateAlphaCode(seed: string): string {
  const digest = crypto.createHash('sha256').update(seed).digest();
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += ALPHA_CODE_CHARS[digest[i] % ALPHA_CODE_CHARS.length];
  }
  return out;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***@jinbubu.gg';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function signToken(accountId: string, role: UserRole): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: accountId, role, iat: Date.now(), exp: Date.now() + TOKEN_TTL_MS }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string, allowRefreshGrace = false): { sub: string; role: UserRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: UserRole;
      exp?: number;
    };
    const maxExp = (parsed.exp ?? 0) + (allowRefreshGrace ? TOKEN_REFRESH_GRACE_MS : 0);
    if (!parsed.sub || (parsed.exp && Date.now() > maxExp)) return null;
    return { sub: parsed.sub, role: parsed.role || 'player' };
  } catch {
    return null;
  }
}

export class AccountStore {
  private accounts = new Map<string, AccountRecord>();
  private globalMatches: MatchRecord[] = [];
  private auditLogs: AuditLogRecord[] = [];
  private resetCodes = new Map<string, ResetCodeEntry>();

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      if (fs.existsSync(DB_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Array<Partial<AccountRecord>>;
        for (const item of raw) {
          if (!item.id || !item.username) continue;
          const rawName = item.displayName || item.username;
          const cleanName = rawName.includes('???') ? `金卜卜弈士_${item.username.slice(-4)}` : rawName;
          const normalized: AccountRecord = {
            id: item.id,
            username: item.username,
            email: item.email || `${item.username}@jinbubu.gg`,
            phone: item.phone || '',
            phoneVerified: Boolean(item.phoneVerified),
            displayName: cleanName,
            passwordHash: item.passwordHash || '',
            salt: item.salt || '',
            role: item.role || 'player',
            status: item.status || 'active',
            banReason: item.banReason,
            isGuest: Boolean(item.isGuest),
            avatarId: item.avatarId || 'av_ahri',
            avatarColor: item.avatarColor || '#4ce6ff',
            elo: typeof item.elo === 'number' ? item.elo : 1200,
            gems: typeof item.gems === 'number' ? item.gems : 1280,
            goldCoins: typeof item.goldCoins === 'number' ? item.goldCoins : 6800,
            gamesPlayed: item.gamesPlayed || 0,
            wins: item.wins || 0,
            top4: item.top4 || 0,
            ownedCosmetics: Array.isArray(item.ownedCosmetics) ? item.ownedCosmetics : [],
            equippedFrameId: item.equippedFrameId || '',
            questProgress: item.questProgress && typeof item.questProgress === 'object' ? item.questProgress : {},
            claimedQuests: Array.isArray(item.claimedQuests) ? item.claimedQuests : [],
            inviteCode: item.inviteCode || undefined,
            referredByAccountId: item.referredByAccountId || undefined,
            referredByName: item.referredByName || undefined,
            referredAccountIds: Array.isArray(item.referredAccountIds) ? item.referredAccountIds : [],
            claimedReferralMilestones: Array.isArray(item.claimedReferralMilestones)
              ? item.claimedReferralMilestones
              : [],
            history: Array.isArray(item.history) ? item.history : [],
            createdAt: item.createdAt || new Date().toISOString(),
            lastLoginAt: item.lastLoginAt || item.createdAt || new Date().toISOString(),
            lastLoginIp: item.lastLoginIp || '127.0.0.1',
          };
          this.accounts.set(normalized.id, normalized);
        }
      }
      if (fs.existsSync(MATCHES_FILE)) {
        this.globalMatches = JSON.parse(fs.readFileSync(MATCHES_FILE, 'utf8')) as MatchRecord[];
      }
      if (fs.existsSync(AUDIT_FILE)) {
        this.auditLogs = JSON.parse(fs.readFileSync(AUDIT_FILE, 'utf8')) as AuditLogRecord[];
      }
    } catch {
      // Start fresh on parse error
    }

    this.ensureDefaultAdminAndSeeds();
  }

  private ensureDefaultAdminAndSeeds(): void {
    let dirty = false;

    // 1. Always guarantee Super Admin operator account exists (zero fake stats)
    const hasAdmin = [...this.accounts.values()].some((a) => a.username === 'admin');
    if (!hasAdmin) {
      const salt = crypto.randomBytes(16).toString('hex');
      const now = new Date().toISOString();
      this.accounts.set('sys_admin_001', {
        id: 'sys_admin_001',
        username: 'admin',
        email: 'admin@jinbubu.gg',
        displayName: '系统管理员',
        passwordHash: hashPassword('Admin@123456', salt),
        salt,
        role: 'admin',
        status: 'active',
        isGuest: false,
        avatarId: 'av_starter_crest',
        avatarColor: '#ffd866',
        elo: 1200,
        gems: 0,
        goldCoins: 0,
        gamesPlayed: 0,
        wins: 0,
        top4: 0,
        history: [],
        createdAt: now,
        lastLoginAt: now,
        lastLoginIp: '127.0.0.1',
      });
      dirty = true;
    }

    // 2. Provision & maintain full-privilege QA Admin account (tyyangzong / tyangzong@gmail.com)
    const nowIso = new Date().toISOString();
    const tenYearsLater = new Date(Date.now() + 3650 * 86400_000).toISOString();
    const allLegendsFull: Record<string, OwnedLegendEntry> = {};
    for (const l of LITTLE_LEGENDS) {
      allLegendsFull[l.id] = {
        speciesId: l.id,
        star: 3,
        count: 9,
        unlockedAt: nowIso,
      };
    }
    const allSkinIds = CHAMPION_SKINS.map((s) => s.id);
    const allTitleIds = PLAYER_TITLES.map((t) => t.id);
    const allCosmeticIds = SHOP_CATALOG.map((c) => c.id);

    const existingQa = [...this.accounts.values()].find(
      (a) =>
        a.username.toLowerCase() === 'tyyangzong' ||
        a.email.toLowerCase() === 'tyangzong@gmail.com',
    );
    if (!existingQa) {
      const qaSalt = crypto.randomBytes(16).toString('hex');
      this.accounts.set('sys_qa_tyyangzong', {
        id: 'sys_qa_tyyangzong',
        username: 'tyyangzong',
        email: 'tyangzong@gmail.com',
        displayName: 'tyyangzong',
        passwordHash: hashPassword('yangzong0626', qaSalt),
        salt: qaSalt,
        role: 'admin',
        status: 'active',
        isGuest: false,
        avatarId: 'av_starter_crest',
        avatarColor: '#ffd866',
        elo: 2600,
        gems: 999_999,
        goldCoins: 9_999_999,
        vouchers: 9_999_999,
        starShards: 99_999,
        summonPacks: 999,
        renameCards: 99,
        vipExpiresAt: tenYearsLater,
        svipExpiresAt: tenYearsLater,
        ownedLegends: allLegendsFull,
        equippedLegendId: 'xingqiong_long',
        ownedSkins: allSkinIds,
        equippedSkins: {},
        ownedArenas: ARENA_SCENES.map((a) => a.id),
        equippedArenaId: 'starlight',
        unlockedTitles: allTitleIds,
        ownedCosmetics: allCosmeticIds,
        legendRevokeV2Done: true,
        gamesPlayed: 0,
        wins: 0,
        top4: 0,
        history: [],
        createdAt: nowIso,
        lastLoginAt: nowIso,
        lastLoginIp: '127.0.0.1',
      });
      dirty = true;
    } else {
      // Upgrade existing tyyangzong account to full-privilege QA Admin with unlimited resources & all items
      const qaSalt = existingQa.salt || crypto.randomBytes(16).toString('hex');
      existingQa.salt = qaSalt;
      existingQa.passwordHash = hashPassword('yangzong0626', qaSalt);
      existingQa.email = 'tyangzong@gmail.com';
      existingQa.role = 'admin';
      existingQa.status = 'active';
      existingQa.vouchers = Math.max(existingQa.vouchers ?? 0, 9_999_999);
      existingQa.gems = Math.max(existingQa.gems ?? 0, 999_999);
      existingQa.goldCoins = Math.max(existingQa.goldCoins ?? 0, 9_999_999);
      existingQa.starShards = Math.max(existingQa.starShards ?? 0, 99_999);
      existingQa.summonPacks = Math.max(existingQa.summonPacks ?? 0, 999);
      existingQa.renameCards = Math.max(existingQa.renameCards ?? 0, 99);
      existingQa.vipExpiresAt = tenYearsLater;
      existingQa.svipExpiresAt = tenYearsLater;
      existingQa.ownedLegends = allLegendsFull;
      existingQa.ownedSkins = allSkinIds;
      existingQa.ownedArenas = ARENA_SCENES.map((a) => a.id);
      if (!existingQa.equippedArenaId) existingQa.equippedArenaId = 'starlight';
      existingQa.unlockedTitles = allTitleIds;
      existingQa.ownedCosmetics = allCosmeticIds;
      existingQa.legendRevokeV2Done = true;
      dirty = true;
    }

    // 3. Purge all legacy virtual/seeded/smoke-test accounts and virtual matches so Admin Console shows 100% real data
    for (const [id, acc] of [...this.accounts.entries()]) {
      const isVirtual =
        id.startsWith('seed_') ||
        id === 'sys_gm_002' ||
        /^(SmokeAlice|SmokeBob|测试房主|测试队友)/i.test(acc.displayName || '') ||
        /^(freljord_king|noxus_blade|demacia_lux|shadow_zed|yordle_trist|zaun_jinx|gm_star)$/i.test(acc.username || '');
      if (isVirtual) {
        this.accounts.delete(id);
        dirty = true;
      }
    }

    const beforeMatches = this.globalMatches.length;
    this.globalMatches = this.globalMatches.filter((m) => !m.id.startsWith('m_seed_'));
    if (this.globalMatches.length !== beforeMatches) {
      dirty = true;
    }

    if (dirty) this.save();
  }

  private atomicWrite(filePath: string, payload: unknown): void {
    const tmpPath = `${filePath}.tmp.${process.pid}`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  }

  private save(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      this.atomicWrite(DB_FILE, [...this.accounts.values()]);
      this.atomicWrite(MATCHES_FILE, this.globalMatches.slice(0, 200));
      this.atomicWrite(AUDIT_FILE, this.auditLogs.slice(0, 300));
    } catch {
      // Ignore write failures
    }
  }

  public appendAudit(
    action: string,
    actorId: string,
    actorName: string,
    detail: string,
    targetId?: string,
    targetName?: string,
    ip?: string,
  ): void {
    this.auditLogs.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      action,
      actorId,
      actorName,
      targetId,
      targetName,
      detail,
      ip: ip || '127.0.0.1',
    });
    if (this.auditLogs.length > 300) this.auditLogs.length = 300;
  }

  private todayDateStr(): string {
    // Use Asia/Shanghai (UTC+8) calendar date so daily sign-in & quests reset cleanly at 00:00 Beijing time!
    return new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  }

  private ensureAccountExtras(acc: AccountRecord): void {
    if (!acc.inviteCode || !/^[A-Z]{6}$/.test(acc.inviteCode)) {
      let attempt = 0;
      let candidate = generateAlphaCode(`${acc.id}:${acc.username}:jbb`);
      while (
        [...this.accounts.values()].some((other) => other.id !== acc.id && other.inviteCode === candidate) &&
        attempt < 20
      ) {
        attempt++;
        candidate = generateAlphaCode(`${acc.id}:${acc.username}:jbb:${attempt}`);
      }
      acc.inviteCode = candidate;
    }
    if (!Array.isArray(acc.referredAccountIds)) {
      acc.referredAccountIds = [];
    }
    if (!Array.isArray(acc.claimedReferralMilestones)) {
      acc.claimedReferralMilestones = [];
    }
    if (!acc.unlockedTitles || acc.unlockedTitles.length === 0) {
      acc.unlockedTitles = ['title_rookie'];
    }
    if (!acc.equippedTitleId) {
      acc.equippedTitleId = 'title_rookie';
    }
    if (!acc.mailbox) {
      acc.mailbox = [
        {
          id: `mail_welcome_${acc.id.slice(-6)}`,
          title: '🎉 欢迎来到《金卜卜 · 星穹弈境》公测盛典！',
          body: '感谢弈士加入星穹弈境！特为您奉上公测启航礼包，可用于在【星穹商城】解锁限定头像框与典藏外观，祝您把把三星五费、光速登顶吃鸡！',
          senderName: '星穹弈境运营团队',
          rewardGems: 280,
          rewardGold: 1600,
          claimed: false,
          sentAt: acc.createdAt || new Date().toISOString(),
        },
      ];
    }
    if (typeof acc.vouchers !== 'number' || !Number.isFinite(acc.vouchers)) acc.vouchers = 0;
    if (typeof acc.shards !== 'number' || !Number.isFinite(acc.shards)) acc.shards = 0;
    if (typeof acc.peakElo !== 'number' || !Number.isFinite(acc.peakElo)) acc.peakElo = acc.elo;
    if (!acc.ownedLegends || typeof acc.ownedLegends !== 'object') {
      acc.ownedLegends = {};
    }
    if (!acc.starterGrantDone) {
      acc.starterGrantDone = true;
      acc.ownedLegends = {
        [STARTER_LITTLE_LEGEND_ID]: {
          speciesId: STARTER_LITTLE_LEGEND_ID,
          star: 1,
          copies: 0,
        },
      };
      acc.summonPacks = NEW_ACCOUNT_FREE_PACKS;
    }
    // One-time revocation of previously auto-granted legacy legends:
    // Every player strictly starts with ONLY the 1 default Little Legend (云团河灵 1★) + 3 starter Summon Packs!
    if (!acc.legendRevokeV2Done) {
      acc.legendRevokeV2Done = true;
      const openedAny = (acc.gachaPity?.totalPacksOpened ?? 0) > 0;
      if (!openedAny) {
        acc.ownedLegends = {
          [STARTER_LITTLE_LEGEND_ID]: {
            speciesId: STARTER_LITTLE_LEGEND_ID,
            star: 1,
            copies: 0,
          },
        };
        acc.littleLegendId = STARTER_LITTLE_LEGEND_ID;
        if ((acc.summonPacks ?? 0) < NEW_ACCOUNT_FREE_PACKS) {
          acc.summonPacks = NEW_ACCOUNT_FREE_PACKS;
        }
      }
    }
    if (!acc.ownedLegends[STARTER_LITTLE_LEGEND_ID]) {
      acc.ownedLegends[STARTER_LITTLE_LEGEND_ID] = {
        speciesId: STARTER_LITTLE_LEGEND_ID,
        star: 1,
        copies: 0,
      };
    }
    if (!acc.littleLegendId || !isValidLittleLegendId(acc.littleLegendId) || !acc.ownedLegends[acc.littleLegendId]) {
      acc.littleLegendId = STARTER_LITTLE_LEGEND_ID;
    }
    if (typeof acc.summonPacks !== 'number' || !Number.isFinite(acc.summonPacks)) acc.summonPacks = 0;
    if (!acc.gachaPity) {
      acc.gachaPity = {
        packsSinceLegend: 0,
        packsSinceEpic: 0,
        packsSinceLegendary: 0,
        totalPacksOpened: 0,
      };
    }
    if (!Array.isArray(acc.ownedSkins)) acc.ownedSkins = [];
    if (!acc.equippedSkins || typeof acc.equippedSkins !== 'object') acc.equippedSkins = {};
    if (!Array.isArray(acc.ownedArenas) || acc.ownedArenas.length === 0) acc.ownedArenas = ['starlight'];
    if (!acc.ownedArenas.includes('starlight')) acc.ownedArenas.unshift('starlight');
    if (!acc.equippedArenaId || !ARENA_SCENE_MAP[acc.equippedArenaId]) acc.equippedArenaId = 'starlight';
    if (!Array.isArray(acc.redeemedCdks)) acc.redeemedCdks = [];
    if (typeof acc.totalUsdtRecharged !== 'number') acc.totalUsdtRecharged = 0;

    // Auto-unlock eligible honor titles
    const unlock = (tid: string) => {
      if (!acc.unlockedTitles!.includes(tid)) acc.unlockedTitles!.push(tid);
    };
    if (acc.wins >= 1) unlock('title_chicken_king');
    if (acc.top4 >= 3) unlock('title_top4_master');
    if (acc.gamesPlayed >= 5) unlock('title_veteran');
    if (acc.elo >= 1600) unlock('title_ladder_king');
    if ((acc.questProgress?.reach_3_star ?? 0) >= 1) unlock('title_three_star');
    if ((acc.questProgress?.craft_3_items ?? 0) >= 3) unlock('title_forge_master');
    if ((acc.signInStreak ?? 0) >= 7) unlock('title_seven_day');
  }

  public toPublic(acc: AccountRecord): PublicProfile {
    this.ensureAccountExtras(acc);
    const today = this.todayDateStr();
    const mailbox = acc.mailbox ?? [];
    const nowMs = Date.now();
    const vipExpMs = acc.vipExpiresAt ? Date.parse(acc.vipExpiresAt) : 0;
    const svipExpMs = acc.svipExpiresAt ? Date.parse(acc.svipExpiresAt) : 0;
    const vipActive = Number.isFinite(vipExpMs) && vipExpMs > nowMs;
    const svipActive = Number.isFinite(svipExpMs) && svipExpMs > nowMs;
    const vipDaysLeft = vipActive ? Math.max(1, Math.ceil((vipExpMs - nowMs) / 86_400_000)) : 0;
    const svipDaysLeft = svipActive ? Math.max(1, Math.ceil((svipExpMs - nowMs) / 86_400_000)) : 0;
    const activeLegendId = (acc.littleLegendId && isValidLittleLegendId(acc.littleLegendId)
      ? acc.littleLegendId
      : STARTER_LITTLE_LEGEND_ID) as LittleLegendSpeciesId;
    const activeLegendStar: 1 | 2 | 3 = acc.ownedLegends?.[activeLegendId]?.star ?? 1;

    return {
      id: acc.id,
      username: acc.username,
      email: acc.email,
      phone: acc.phone || '',
      phoneVerified: Boolean(acc.phoneVerified),
      displayName: acc.displayName,
      role: acc.role,
      status: acc.status,
      banReason: acc.banReason,
      isGuest: acc.isGuest,
      avatarId: acc.avatarId || 'av_starter_crest',
      avatarColor: acc.avatarColor,
      customAvatarUrl: acc.customAvatarUrl || '',
      renameCount: acc.renameCount ?? 0,
      renameCards: acc.renameCards ?? 0,
      littleLegendId: activeLegendId,
      littleLegendStar: activeLegendStar,
      elo: acc.elo,
      peakElo: Math.max(acc.elo, acc.peakElo ?? acc.elo),
      rank: eloToRank(acc.elo),
      gems: acc.gems,
      vouchers: acc.vouchers ?? 0,
      shards: acc.shards ?? 0,
      summonPacks: acc.summonPacks ?? 0,
      goldCoins: acc.goldCoins,
      ownedLegends: acc.ownedLegends ?? {},
      gachaPity: acc.gachaPity ?? {
        packsSinceLegend: 0,
        packsSinceEpic: 0,
        packsSinceLegendary: 0,
        totalPacksOpened: 0,
      },
      vipActive,
      vipExpiresAt: vipActive ? acc.vipExpiresAt : undefined,
      vipDaysLeft,
      canClaimVipDaily: vipActive && acc.lastVipClaimDate !== today,
      svipActive,
      svipExpiresAt: svipActive ? acc.svipExpiresAt : undefined,
      svipDaysLeft,
      canClaimSvipDaily: svipActive && acc.lastSvipClaimDate !== today,
      canClaimVipSignInToday:
        (vipActive || svipActive) && acc.lastSignInDate === today && acc.vipSignInClaimedDate !== today,
      ownedSkins: acc.ownedSkins ?? [],
      equippedSkins: acc.equippedSkins ?? {},
      ownedArenas: acc.ownedArenas ?? ['starlight'],
      equippedArenaId: acc.equippedArenaId || 'starlight',
      firstTopUpClaimed: Boolean(acc.firstTopUpClaimed),
      totalUsdtRecharged: acc.totalUsdtRecharged ?? 0,
      gamesPlayed: acc.gamesPlayed,
      wins: acc.wins,
      top4: acc.top4,
      ownedCosmetics: acc.ownedCosmetics ?? [],
      equippedFrameId: acc.equippedFrameId || '',
      questProgress: acc.questProgress ?? {},
      claimedQuests: acc.claimedQuests ?? [],
      signInStreak: acc.signInStreak ?? 0,
      lastSignInDate: acc.lastSignInDate ?? '',
      canSignInToday: acc.lastSignInDate !== today,
      unlockedTitles: acc.unlockedTitles ?? ['title_rookie'],
      equippedTitleId: acc.equippedTitleId || 'title_rookie',
      unreadMailCount: mailbox.filter((m) => !m.claimed).length,
      mailbox: mailbox.slice(0, 20),
      inviteCode:
        acc.inviteCode && /^[A-Z]{6}$/.test(acc.inviteCode)
          ? acc.inviteCode
          : generateAlphaCode(`${acc.id}:${acc.username}:jbb`),
      referredByName: acc.referredByName,
      invitedCount: (acc.referredAccountIds ?? []).length,
      createdAt: acc.createdAt,
      lastLoginAt: acc.lastLoginAt,
      history: acc.history.slice(0, 20),
    };
  }

  public register(
    username: string,
    password: string,
    displayName?: string,
    email?: string,
    ip?: string,
  ): { token: string; profile: PublicProfile } {
    const cleanUser = username.trim().toLowerCase();
    const cleanEmail = (email || `${cleanUser}@jinbubu.gg`).trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUser)) {
      throw new Error('用户名需为 3~20 位字母、数字或下划线');
    }
    const cleanDisplay = (displayName?.trim() || username.trim()).slice(0, 16);
    assertNotReservedStaffName(cleanUser);
    assertNotReservedStaffName(cleanDisplay);
    if (password.length < 6) {
      throw new Error('密码长度至少为 6 位');
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      throw new Error('请输入有效的安全邮箱地址');
    }

    for (const acc of this.accounts.values()) {
      if (acc.username === cleanUser) throw new Error('该用户名已被注册');
      if (acc.email.toLowerCase() === cleanEmail) throw new Error('该邮箱已被绑定注册');
    }

    const id = `acc_${crypto.randomUUID().slice(0, 8)}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const now = new Date().toISOString();
    const acc: AccountRecord = {
      id,
      username: cleanUser,
      email: cleanEmail,
      displayName: (displayName?.trim() || username.trim()).slice(0, 16),
      passwordHash: hashPassword(password, salt),
      salt,
      role: 'player',
      status: 'active',
      isGuest: false,
      avatarId: 'av_ahri',
      avatarColor: '#4ce6ff',
      phone: '',
      phoneVerified: false,
      elo: 1200,
      gems: 1280,
      goldCoins: 6800,
      gamesPlayed: 0,
      wins: 0,
      top4: 0,
      history: [],
      createdAt: now,
      lastLoginAt: now,
      lastLoginIp: ip || '127.0.0.1',
    };
    this.accounts.set(id, acc);
    this.appendAudit('USER_REGISTER', id, acc.displayName, `新玩家注册账号 @${acc.username} (${acc.email})`, id, acc.displayName, ip);
    this.save();
    return { token: signToken(id, acc.role), profile: this.toPublic(acc) };
  }

  public login(identifier: string, password: string, ip?: string): { token: string; profile: PublicProfile } {
    const clean = identifier.trim().toLowerCase();
    const acc = [...this.accounts.values()].find(
      (a) => a.username.toLowerCase() === clean || a.email.toLowerCase() === clean,
    );
    if (!acc || !verifyPasswordHash(password, acc.salt, acc.passwordHash)) {
      throw new Error('账号或密码错误，请核对后重试');
    }
    if (acc.status === 'banned') {
      throw new Error(`该账号已被封禁：${acc.banReason || '违反公平游戏规范'}`);
    }
    acc.lastLoginAt = new Date().toISOString();
    acc.lastLoginIp = ip || '127.0.0.1';
    this.appendAudit('USER_LOGIN', acc.id, acc.displayName, `账号 @${acc.username} 登录成功`, acc.id, acc.displayName, ip);
    this.save();
    return { token: signToken(acc.id, acc.role), profile: this.toPublic(acc) };
  }

  public requestPasswordReset(
    identifier: string,
    ip?: string,
  ): { ok: boolean; maskedEmail: string; expiresInSeconds: number; devCode: string } {
    const clean = identifier.trim().toLowerCase();
    const acc = [...this.accounts.values()].find(
      (a) => !a.isGuest && (a.username.toLowerCase() === clean || a.email.toLowerCase() === clean),
    );
    if (!acc) {
      throw new Error('未找到匹配的注册账号或绑定邮箱');
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    this.resetCodes.set(acc.id, {
      accountId: acc.id,
      code,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    this.appendAudit('PASSWORD_RESET_REQUEST', acc.id, acc.displayName, `申请找回密码，验证码已发送至 ${maskEmail(acc.email)}`, acc.id, acc.displayName, ip);
    this.save();
    return {
      ok: true,
      maskedEmail: maskEmail(acc.email),
      expiresInSeconds: 600,
      devCode: code,
    };
  }

  public resetPassword(identifier: string, code: string, newPassword: string, ip?: string): { ok: boolean } {
    const clean = identifier.trim().toLowerCase();
    const acc = [...this.accounts.values()].find(
      (a) => !a.isGuest && (a.username.toLowerCase() === clean || a.email.toLowerCase() === clean),
    );
    if (!acc) throw new Error('账号不存在');
    if (newPassword.length < 6) throw new Error('新密码长度至少为 6 位');

    const entry = this.resetCodes.get(acc.id);
    if (!entry || entry.code !== code.trim() || Date.now() > entry.expiresAt) {
      throw new Error('验证码无效或已过期，请重新获取');
    }

    const salt = crypto.randomBytes(16).toString('hex');
    acc.salt = salt;
    acc.passwordHash = hashPassword(newPassword, salt);
    this.resetCodes.delete(acc.id);
    this.appendAudit('PASSWORD_RESET_DONE', acc.id, acc.displayName, `账号 @${acc.username} 通过验证码重置密码成功`, acc.id, acc.displayName, ip);
    this.save();
    return { ok: true };
  }

  public createGuest(nickname?: string, ip?: string): { token: string; profile: PublicProfile } {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const id = `guest_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const rawNick = nickname?.trim();
    if (rawNick) assertNotReservedStaffName(rawNick);
    const acc: AccountRecord = {
      id,
      username: `guest_${suffix}`,
      email: `guest_${suffix}@jinbubu.gg`,
      displayName: (rawNick || `星穹旅者_${suffix}`).slice(0, 16),
      passwordHash: '',
      salt: '',
      role: 'player',
      status: 'active',
      isGuest: true,
      avatarId: 'av_ahri',
      avatarColor: '#4ce6ff',
      phone: '',
      phoneVerified: false,
      elo: 1200,
      gems: 600,
      goldCoins: 2000,
      gamesPlayed: 0,
      wins: 0,
      top4: 0,
      history: [],
      createdAt: now,
      lastLoginAt: now,
      lastLoginIp: ip || '127.0.0.1',
    };
    this.accounts.set(id, acc);
    this.save();
    return { token: signToken(id, acc.role), profile: this.toPublic(acc) };
  }

  public getRecordById(id: string): AccountRecord | null {
    return this.accounts.get(id) ?? null;
  }

  public getById(id: string): PublicProfile | null {
    const acc = this.accounts.get(id);
    return acc ? this.toPublic(acc) : null;
  }

  public updateProfile(
    accountId: string,
    patch: { displayName?: string; avatarId?: string; avatarColor?: string; customAvatarUrl?: string; phone?: string; littleLegendId?: string },
    ip?: string,
  ): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');

    const changes: string[] = [];
    if (patch.displayName !== undefined) {
      const clean = patch.displayName.replace(/[<>]/g, '').trim();
      if (clean.length < 2 || clean.length > 16) {
        throw new Error('昵称长度需为 2~16 个字符');
      }
      assertNotReservedStaffName(clean);
      if (clean !== acc.displayName) {
        const used = acc.renameCount ?? 0;
        if (used >= 1) {
          if ((acc.renameCards ?? 0) < 1) {
            throw new Error('免费改名次数已用完（每账号仅限免费改名 1 次），请先在商城购买【改名卡】（99 星券/张）！');
          }
          acc.renameCards = (acc.renameCards ?? 0) - 1;
          changes.push('消耗改名卡×1');
        }
        acc.renameCount = used + 1;
        acc.displayName = clean;
        changes.push(`昵称=${clean}`);
      }
    }
    if (patch.avatarId !== undefined && patch.avatarId.trim()) {
      acc.avatarId = patch.avatarId.trim().slice(0, 64);
      changes.push(`头像=${acc.avatarId}`);
    }
    if (patch.customAvatarUrl !== undefined) {
      const rawUrl = String(patch.customAvatarUrl || '').trim();
      if (!rawUrl) {
        acc.customAvatarUrl = '';
      } else {
        if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(rawUrl)) {
          throw new Error('自定义头像格式无效，仅支持 PNG / JPG / WebP 图片');
        }
        if (rawUrl.length > 140_000) {
          throw new Error('自定义头像图片过大，请重新选择（系统会自动压缩）');
        }
        acc.customAvatarUrl = rawUrl;
        acc.avatarId = 'custom';
        changes.push('更新自定义头像');
      }
    }
    if (patch.avatarColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(patch.avatarColor)) {
      acc.avatarColor = patch.avatarColor;
    }
    if (patch.littleLegendId !== undefined) {
      const cleanLl = patch.littleLegendId.trim();
      if (!isValidLittleLegendId(cleanLl)) {
        throw new Error('无效的小小英雄 ID');
      }
      if (!acc.ownedLegends?.[cleanLl]) {
        throw new Error('尚未拥有该小小英雄，请先通过盲盒抽卡或碎片合成解锁');
      }
      acc.littleLegendId = cleanLl;
      changes.push(`小小英雄=${cleanLl}`);
    }
    if (patch.phone !== undefined) {
      const cleanPhone = patch.phone.trim();
      if (cleanPhone.length === 0) {
        acc.phone = '';
        acc.phoneVerified = false;
        changes.push('解绑手机号');
      } else {
        if (!/^(1[3-9]\d{9}|\+?\d{7,15})$/.test(cleanPhone)) {
          throw new Error('请输入有效的手机号码（如 13800138000）');
        }
        // Check duplicate phone across other accounts
        for (const other of this.accounts.values()) {
          if (other.id !== acc.id && other.phone && other.phone === cleanPhone) {
            throw new Error('该手机号已被其他账号绑定');
          }
        }
        acc.phone = cleanPhone;
        // Placeholder pre-binding until SMS gateway is hooked up
        acc.phoneVerified = false;
        changes.push(`预绑定手机=${cleanPhone.slice(0, 3)}****${cleanPhone.slice(-4)}`);
      }
    }

    if (changes.length > 0) {
      this.appendAudit(
        patch.phone !== undefined ? 'USER_BIND_PHONE' : 'USER_UPDATE_PROFILE',
        acc.id,
        acc.displayName,
        `玩家更新个人资料: ${changes.join(', ')}`,
        acc.id,
        acc.displayName,
        ip,
      );
      this.save();
    }
    return this.toPublic(acc);
  }

  public changePassword(
    accountId: string,
    oldPassword: string,
    newPassword: string,
    ip?: string,
  ): { ok: boolean } {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    if (acc.isGuest) throw new Error('游客账号请先注册正式账号后再修改密码');
    if (!verifyPasswordHash(oldPassword, acc.salt, acc.passwordHash)) {
      throw new Error('原密码不正确');
    }
    if (newPassword.length < 6) {
      throw new Error('新密码长度至少为 6 位');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    acc.salt = salt;
    acc.passwordHash = hashPassword(newPassword, salt);
    this.appendAudit(
      'USER_CHANGE_PWD',
      acc.id,
      acc.displayName,
      `玩家 @${acc.username} 主动修改登录密码`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return { ok: true };
  }

  public recordMatch(
    accountId: string,
    placement: number,
    lobbyAvgElo = 1280,
    mode: 'ranked' | 'normal' | 'double_joy' = 'ranked',
    topComp: string[] = [],
    ip?: string,
  ): { profile: PublicProfile; eloDelta: number } | null {
    const acc = this.accounts.get(accountId);
    if (!acc) return null;
    // Anti-cheat validation: clamp placement 1..8 and enforce 15s minimum interval between match records
    const safePlacement = Math.min(8, Math.max(1, Math.round(placement)));
    const nowMs = Date.now();
    if (acc.lastMatchRecordedAt && nowMs - acc.lastMatchRecordedAt < 15_000) {
      this.appendAudit(
        'ANTICHEAT_RATE_ALERT',
        acc.id,
        acc.displayName,
        `拦截高频异常战绩上报（间隔 ${Math.round((nowMs - acc.lastMatchRecordedAt) / 1000)}s）`,
        acc.id,
        acc.displayName,
        ip,
      );
      this.save();
      return { profile: this.toPublic(acc), eloDelta: 0 };
    }
    acc.lastMatchRecordedAt = nowMs;

    const eloBefore = acc.elo;
    const rankedRes = mode === 'ranked' ? applyRankedEloChange(eloBefore, safePlacement, lobbyAvgElo) : null;
    const eloDelta = rankedRes ? rankedRes.eloDelta : 0;
    acc.elo = rankedRes ? rankedRes.eloAfter : eloBefore;
    acc.peakElo = Math.max(acc.peakElo ?? eloBefore, acc.elo);
    acc.gamesPlayed += 1;
    if (safePlacement === 1) {
      acc.wins += 1;
      acc.gems += 120;
      acc.goldCoins += 800;
    } else if (safePlacement <= 4) {
      acc.top4 += 1;
      acc.goldCoins += 400;
    } else {
      acc.goldCoins += 150;
    }
    if (safePlacement === 1) acc.top4 += 1;

    // Auto-increment Season Daily Quest progress!
    acc.questProgress = acc.questProgress ?? {};
    acc.questProgress.play_1_match = (acc.questProgress.play_1_match ?? 0) + 1;
    acc.questProgress.play_3_matches = (acc.questProgress.play_3_matches ?? 0) + 1;
    if (safePlacement <= 4) {
      acc.questProgress.top4_finish = (acc.questProgress.top4_finish ?? 0) + 1;
    }
    if (safePlacement === 1) {
      acc.questProgress.win_champion = (acc.questProgress.win_champion ?? 0) + 1;
    }

    const rec: MatchRecord = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      accountId: acc.id,
      playerName: acc.displayName,
      playedAt: new Date().toISOString(),
      placement: safePlacement,
      eloBefore,
      eloAfter: acc.elo,
      eloDelta,
      mode,
      topComp: topComp.slice(0, 8),
    };
    acc.history.unshift(rec);
    acc.history = acc.history.slice(0, 20);
    this.globalMatches.unshift(rec);
    this.globalMatches = this.globalMatches.slice(0, 200);
    this.save();
    return { profile: this.toPublic(acc), eloDelta };
  }

  public reportQuestProgress(accountId: string, questId: string, delta = 1): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    const q = DAILY_QUESTS.find((item) => item.id === questId);
    if (!q) throw new Error('任务不存在');
    acc.questProgress = acc.questProgress ?? {};
    acc.questProgress[questId] = Math.min(q.target, (acc.questProgress[questId] ?? 0) + Math.max(1, Math.min(5, delta)));
    this.save();
    return this.toPublic(acc);
  }

  public claimQuestReward(accountId: string, questId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    const q = DAILY_QUESTS.find((item) => item.id === questId);
    if (!q) throw new Error('任务不存在');
    acc.questProgress = acc.questProgress ?? {};
    acc.claimedQuests = acc.claimedQuests ?? [];
    if (acc.claimedQuests.includes(questId)) throw new Error('该任务奖励已领取');
    if ((acc.questProgress[questId] ?? 0) < q.target) throw new Error('任务尚未完成');

    acc.claimedQuests.push(questId);
    acc.gems += q.rewardGems;
    acc.goldCoins += q.rewardGold;
    this.appendAudit(
      'QUEST_CLAIM',
      acc.id,
      acc.displayName,
      `领取任务【${q.title}】奖励：+${q.rewardGems}星钻 +${q.rewardGold}星币`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public purchaseShopItem(accountId: string, itemId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    const item = SHOP_CATALOG.find((s) => s.id === itemId);
    if (!item) throw new Error('商品不存在');
    acc.ownedCosmetics = acc.ownedCosmetics ?? [];

    if (acc.ownedCosmetics.includes(itemId)) {
      // Already owned -> equip if it's a frame!
      if (item.category === 'frame') {
        acc.equippedFrameId = itemId;
        this.save();
      }
      return this.toPublic(acc);
    }

    if (item.currency === 'gems') {
      if (acc.gems < item.price) throw new Error(`星钻不足（需要 ${item.price} 💎）`);
      acc.gems -= item.price;
    } else {
      if (acc.goldCoins < item.price) throw new Error(`星币不足（需要 ${item.price} 🪙）`);
      acc.goldCoins -= item.price;
    }

    acc.ownedCosmetics.push(itemId);
    if (item.category === 'frame') {
      acc.equippedFrameId = itemId;
    }
    this.appendAudit(
      'SHOP_PURCHASE',
      acc.id,
      acc.displayName,
      `星穹商城购买【${item.name}】消耗 ${item.price} ${item.currency === 'gems' ? '星钻' : '星币'}`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public claimDailySignIn(accountId: string, ip?: string): { profile: PublicProfile; dayClaimed: number } {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const today = this.todayDateStr();
    if (acc.lastSignInDate === today) {
      throw new Error('今日已完成签到，请明日再来领取！');
    }
    const nextDay = ((acc.signInStreak ?? 0) % 31) + 1;
    const reward = DUAL_SIGN_IN_REWARDS.find((r) => r.day === nextDay) ?? DUAL_SIGN_IN_REWARDS[0];
    const legacy = SIGN_IN_REWARDS.find((r) => r.day === ((nextDay - 1) % 7) + 1) ?? SIGN_IN_REWARDS[0];
    acc.signInStreak = nextDay;
    acc.lastSignInDate = today;
    acc.goldCoins += reward.freeGold;
    acc.shards = (acc.shards ?? 0) + reward.freeShards;
    acc.summonPacks = (acc.summonPacks ?? 0) + reward.freePacks;
    acc.gems += legacy.rewardGems;
    if (reward.freeTitleId && !acc.unlockedTitles!.includes(reward.freeTitleId)) {
      acc.unlockedTitles!.push(reward.freeTitleId);
      acc.equippedTitleId = reward.freeTitleId;
    }

    const nowMs = Date.now();
    const hasMonthlyCard =
      (acc.vipExpiresAt ? Date.parse(acc.vipExpiresAt) > nowMs : false) ||
      (acc.svipExpiresAt ? Date.parse(acc.svipExpiresAt) > nowMs : false);
    let vipBonusApplied = false;
    if (hasMonthlyCard) {
      acc.vipSignInClaimedDate = today;
      acc.shards = (acc.shards ?? 0) + reward.vipExtraShards;
      acc.vouchers = (acc.vouchers ?? 0) + reward.vipExtraVouchers;
      acc.summonPacks = (acc.summonPacks ?? 0) + reward.vipExtraPacks;
      vipBonusApplied = true;
    }

    this.appendAudit(
      'DAILY_SIGNIN',
      acc.id,
      acc.displayName,
      `完成第 ${nextDay} 日双轨签到（${vipBonusApplied ? '含月卡尊享轨' : '普通轨'}）：+${reward.freeGold}星币 +${reward.freeShards + (vipBonusApplied ? reward.vipExtraShards : 0)}碎片 +${reward.freePacks + (vipBonusApplied ? reward.vipExtraPacks : 0)}包`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return { profile: this.toPublic(acc), dayClaimed: nextDay };
  }

  public equipTitle(accountId: string, titleId: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    if (!PLAYER_TITLES.some((t) => t.id === titleId)) throw new Error('称号不存在');
    if (!acc.unlockedTitles!.includes(titleId)) throw new Error('尚未解锁该荣誉称号');
    acc.equippedTitleId = titleId;
    this.save();
    return this.toPublic(acc);
  }

  public claimMail(accountId: string, mailId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const mail = acc.mailbox!.find((m) => m.id === mailId);
    if (!mail) throw new Error('邮件不存在');
    if (mail.claimed) throw new Error('该邮件附件已领取');
    mail.claimed = true;
    acc.gems += mail.rewardGems || 0;
    acc.goldCoins += mail.rewardGold || 0;
    acc.vouchers = (acc.vouchers ?? 0) + (mail.rewardVouchers ?? 0);
    acc.shards = (acc.shards ?? 0) + (mail.rewardShards ?? 0);
    acc.summonPacks = (acc.summonPacks ?? 0) + (mail.rewardPacks ?? 0);
    if (mail.rewardLegendId && isValidLittleLegendId(mail.rewardLegendId)) {
      this.grantLegendCopyInternal(acc, mail.rewardLegendId);
    }
    this.appendAudit(
      'MAIL_CLAIM',
      acc.id,
      acc.displayName,
      `领取邮件【${mail.title}】附件：+${mail.rewardGems}星钻 +${mail.rewardGold}星币`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public sendSystemMail(params: {
    targetAccountId?: string; // 'all' or specific account id
    title: string;
    body: string;
    rewardGems: number;
    rewardGold: number;
    senderName: string;
    actorId: string;
    ip?: string;
  }): { recipientCount: number } {
    const cleanTitle = String(params.title || '').trim().slice(0, 64);
    const cleanBody = String(params.body || '').trim().slice(0, 360);
    if (!cleanTitle || !cleanBody) throw new Error('邮件标题与正文不能为空');
    const gems = Math.max(0, Math.min(100000, Math.round(Number(params.rewardGems) || 0)));
    const gold = Math.max(0, Math.min(500000, Math.round(Number(params.rewardGold) || 0)));

    const targets: AccountRecord[] =
      !params.targetAccountId || params.targetAccountId === 'all'
        ? [...this.accounts.values()].filter((a) => a.status !== 'banned')
        : (() => {
            const one =
              this.accounts.get(params.targetAccountId!) ??
              [...this.accounts.values()].find(
                (a) =>
                  a.username.toLowerCase() === params.targetAccountId!.toLowerCase() ||
                  a.displayName === params.targetAccountId,
              );
            if (!one) throw new Error('未找到指定收件玩家');
            return [one];
          })();

    const now = new Date().toISOString();
    for (const acc of targets) {
      this.ensureAccountExtras(acc);
      acc.mailbox!.unshift({
        id: `mail_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
        title: cleanTitle,
        body: cleanBody,
        senderName: params.senderName,
        rewardGems: gems,
        rewardGold: gold,
        claimed: false,
        sentAt: now,
      });
      acc.mailbox = acc.mailbox!.slice(0, 30);
    }

    this.appendAudit(
      'ADMIN_SEND_MAIL',
      params.actorId,
      params.senderName,
      `发放系统邮件【${cleanTitle}】至 ${targets.length} 名玩家（💎+${gems} / 🪙+${gold}）`,
      params.targetAccountId || 'all',
      targets.length === 1 ? targets[0].displayName : `全服(${targets.length}人)`,
      params.ip,
    );
    this.save();
    return { recipientCount: targets.length };
  }

  public getLeaderboard(limit = 50): PublicProfile[] {
    return [...this.accounts.values()]
      .filter((a) => a.status !== 'banned' && a.role === 'player')
      .sort((a, b) => b.elo - a.elo)
      .slice(0, limit)
      .map((a) => this.toPublic(a));
  }

  // === ENTERPRISE ADMIN CONSOLE DATA & MANAGEMENT SERVICES ===

  public getAdminOverview() {
    const all = [...this.accounts.values()];
    const now = Date.now();
    const dau24h = all.filter((a) => now - new Date(a.lastLoginAt).getTime() <= 24 * 3600000).length;
    const bannedCount = all.filter((a) => a.status === 'banned').length;
    const mutedCount = all.filter((a) => a.status === 'muted').length;
    const registeredCount = all.filter((a) => !a.isGuest).length;
    const avgElo = all.length > 0 ? Math.round(all.reduce((s, a) => s + a.elo, 0) / all.length) : 1200;
    const totalGems = all.reduce((s, a) => s + a.gems, 0);

    // 10-Tier Rank Distribution
    const tierCounts = RANK_TIERS.map((t) => ({
      tierId: t.tierId,
      tierName: t.tierName,
      color: t.color,
      count: 0,
    }));
    for (const a of all) {
      const r = eloToRank(a.elo);
      const bucket = tierCounts.find((b) => b.tierName === r.tierName);
      if (bucket) bucket.count++;
    }

    // 7-Day Registrations & Matches Trend
    const trend7d = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now - (6 - i) * 86400000);
      const dayKey = d.toISOString().slice(0, 10);
      const label = `${d.getMonth() + 1}/${d.getDate()}`;
      const newUsers = all.filter((a) => a.createdAt.slice(0, 10) === dayKey).length;
      const matches = this.globalMatches.filter((m) => m.playedAt.slice(0, 10) === dayKey).length;
      return { date: dayKey, label, newUsers, matches };
    });

    return {
      kpis: {
        totalUsers: all.length,
        registeredUsers: registeredCount,
        dau24h,
        totalMatches: this.globalMatches.length,
        bannedCount,
        mutedCount,
        avgElo,
        totalGems,
      },
      tierDistribution: tierCounts,
      trend7d,
      recentMatches: this.globalMatches.slice(0, 10),
      recentAudits: this.auditLogs.slice(0, 12),
    };
  }

  public queryUsers(params: {
    search?: string;
    status?: string;
    role?: string;
    page?: number;
    pageSize?: number;
  }) {
    let list = [...this.accounts.values()];
    if (params.search?.trim()) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (u) =>
          u.username.toLowerCase().includes(q) ||
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q),
      );
    }
    if (params.status && params.status !== 'all') {
      list = list.filter((u) => u.status === params.status);
    }
    if (params.role && params.role !== 'all') {
      list = list.filter((u) => u.role === params.role);
    }
    list.sort((a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime());

    const total = list.length;
    const page = Math.max(1, params.page || 1);
    const pageSize = Math.min(100, Math.max(5, params.pageSize || 20));
    const items = list.slice((page - 1) * pageSize, page * pageSize).map((u) => ({
      ...this.toPublic(u),
      lastLoginIp: u.lastLoginIp || '127.0.0.1',
    }));

    return { items, total, page, pageSize };
  }

  public adminCreateUser(
    actor: AccountRecord,
    payload: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
      role?: UserRole;
      elo?: number;
      gems?: number;
    },
    ip?: string,
  ): PublicProfile {
    const { profile } = this.register(payload.username, payload.password, payload.displayName, payload.email, ip);
    const rec = this.accounts.get(profile.id)!;
    if (payload.role && actor.role === 'admin') rec.role = payload.role;
    if (typeof payload.elo === 'number') rec.elo = Math.max(0, Math.round(payload.elo));
    if (typeof payload.gems === 'number') rec.gems = Math.max(0, Math.round(payload.gems));
    this.appendAudit(
      'ADMIN_CREATE_USER',
      actor.id,
      actor.displayName,
      `后台创建账号 @${rec.username} (角色: ${rec.role}, Elo: ${rec.elo})`,
      rec.id,
      rec.displayName,
      ip,
    );
    this.save();
    return this.toPublic(rec);
  }

  public adminUpdateUser(
    actor: AccountRecord,
    targetId: string,
    patch: {
      displayName?: string;
      email?: string;
      phone?: string;
      role?: UserRole;
      status?: AccountStatus;
      banReason?: string;
      elo?: number;
      gems?: number;
      goldCoins?: number;
    },
    ip?: string,
  ): PublicProfile {
    const rec = this.accounts.get(targetId);
    if (!rec) throw new Error('目标用户不存在');

    const changes: string[] = [];
    if (patch.displayName !== undefined && patch.displayName.trim()) {
      rec.displayName = patch.displayName.trim().slice(0, 16);
      changes.push(`昵称=${rec.displayName}`);
    }
    if (patch.email !== undefined && patch.email.includes('@')) {
      rec.email = patch.email.trim().toLowerCase();
      changes.push(`邮箱=${rec.email}`);
    }
    if (patch.phone !== undefined) {
      rec.phone = patch.phone.trim();
      changes.push(`手机=${rec.phone || '空'}`);
    }
    if (patch.role !== undefined && actor.role === 'admin') {
      if (rec.id === actor.id && patch.role !== 'admin') {
        throw new Error('不能降级当前登录的超级管理员权限');
      }
      rec.role = patch.role;
      changes.push(`角色=${rec.role}`);
    }
    if (patch.status !== undefined) {
      if (rec.id === actor.id && patch.status === 'banned') {
        throw new Error('不能封禁当前登录管理员账号');
      }
      rec.status = patch.status;
      rec.banReason = patch.status === 'banned' ? patch.banReason || '后台违规封禁' : undefined;
      changes.push(`状态=${rec.status}`);
    }
    if (typeof patch.elo === 'number' && !Number.isNaN(patch.elo)) {
      rec.elo = Math.max(0, Math.min(4000, Math.round(patch.elo)));
      changes.push(`Elo=${rec.elo}`);
    }
    if (typeof patch.gems === 'number' && !Number.isNaN(patch.gems)) {
      rec.gems = Math.max(0, Math.round(patch.gems));
      changes.push(`星钻=${rec.gems}`);
    }
    if (typeof patch.goldCoins === 'number' && !Number.isNaN(patch.goldCoins)) {
      rec.goldCoins = Math.max(0, Math.round(patch.goldCoins));
      changes.push(`星币=${rec.goldCoins}`);
    }

    this.appendAudit(
      patch.status === 'banned' ? 'ADMIN_BAN_USER' : 'ADMIN_UPDATE_USER',
      actor.id,
      actor.displayName,
      `修改玩家 @${rec.username}: ${changes.join(', ') || '保存档案'}`,
      rec.id,
      rec.displayName,
      ip,
    );
    this.save();
    return this.toPublic(rec);
  }

  public adminResetPassword(actor: AccountRecord, targetId: string, newPassword: string, ip?: string): void {
    const rec = this.accounts.get(targetId);
    if (!rec) throw new Error('目标用户不存在');
    if (newPassword.length < 6) throw new Error('新密码长度至少 6 位');
    const salt = crypto.randomBytes(16).toString('hex');
    rec.salt = salt;
    rec.passwordHash = hashPassword(newPassword, salt);
    rec.isGuest = false;
    this.appendAudit('ADMIN_RESET_PWD', actor.id, actor.displayName, `强制重置玩家 @${rec.username} 登录密码`, rec.id, rec.displayName, ip);
    this.save();
  }

  public adminDeleteUser(actor: AccountRecord, targetId: string, ip?: string): void {
    if (actor.role !== 'admin') throw new Error('仅超级管理员可执行删除操作');
    if (targetId === actor.id) throw new Error('不能删除当前登录管理员账号');
    const rec = this.accounts.get(targetId);
    if (!rec) throw new Error('目标用户不存在');
    this.accounts.delete(targetId);
    this.appendAudit('ADMIN_DELETE_USER', actor.id, actor.displayName, `永久删除账号 @${rec.username} (${rec.id})`, rec.id, rec.displayName, ip);
    this.save();
  }

  public getGlobalMatches(limit = 60): MatchRecord[] {
    return this.globalMatches.slice(0, limit);
  }

  public getAuditLogs(limit = 100): AuditLogRecord[] {
    return this.auditLogs.slice(0, limit);
  }

  public findByIdOrName(idOrName: string): AccountRecord | undefined {
    const raw = String(idOrName || '').trim();
    if (!raw) return undefined;
    const byId = this.accounts.get(raw);
    if (byId) return byId;
    const lower = raw.toLowerCase();
    for (const acc of this.accounts.values()) {
      if (acc.username.toLowerCase() === lower || acc.displayName.toLowerCase() === lower) {
        return acc;
      }
    }
    return undefined;
  }

  public searchPublicContacts(query: string, excludeId: string, limit = 24): AccountRecord[] {
    const q = String(query || '').trim().toLowerCase();
    const list: AccountRecord[] = [];
    for (const acc of this.accounts.values()) {
      if (acc.id === excludeId || acc.status === 'banned') continue;
      if (q) {
        const hit =
          acc.username.toLowerCase().includes(q) ||
          acc.displayName.toLowerCase().includes(q) ||
          acc.id.toLowerCase().includes(q);
        if (!hit) continue;
      }
      list.push(acc);
    }
    list.sort((a, b) => b.elo - a.elo);
    return list.slice(0, Math.min(40, Math.max(1, limit)));
  }

  public getReferralSummary(accountId: string, origin = 'https://game.salinna001.top') {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const inviteCode = acc.inviteCode!;
    const cleanOrigin = String(origin || 'https://game.salinna001.top').replace(/\/+$/, '');
    const invitedIds = acc.referredAccountIds ?? [];
    const invitedUsers = invitedIds
      .map((id) => this.accounts.get(id))
      .filter((u): u is AccountRecord => Boolean(u))
      .map((u) => {
        const rk = eloToRank(u.elo);
        return {
          id: u.id,
          displayName: u.displayName,
          rankTitle: `${rk.tierName}${rk.division ? ` ${rk.division}` : ''}`,
          joinedAt: u.createdAt,
        };
      })
      .reverse();

    return {
      inviteCode,
      shareUrl: `${cleanOrigin}/?ref=${encodeURIComponent(inviteCode)}`,
      invitedCount: invitedIds.length,
      invitedUsers,
      referredByName: acc.referredByName ?? null,
      claimedMilestones: acc.claimedReferralMilestones ?? [],
      milestones: REFERRAL_MILESTONES,
      newbieReward: REFERRAL_NEWBIE_REWARD,
      inviterPerJoinReward: REFERRAL_INVITER_PER_JOIN_REWARD,
    };
  }

  public bindReferralCode(accountId: string, rawCode: string, ip?: string) {
    const me = this.accounts.get(accountId);
    if (!me) throw new Error('账号不存在');
    this.ensureAccountExtras(me);
    if (me.referredByAccountId) {
      throw new Error(`你已绑定过邀请人【${me.referredByName || '星穹弈士'}】，每个账号仅可领取一次新人受邀礼`);
    }
    const code = String(rawCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, '');
    if (code.length !== 6) throw new Error('请输入 6 位大写英文字母邀请码');

    let inviter: AccountRecord | undefined;
    for (const candidate of this.accounts.values()) {
      this.ensureAccountExtras(candidate);
      if (candidate.inviteCode?.toUpperCase() === code) {
        inviter = candidate;
        break;
      }
    }
    if (!inviter) throw new Error('未找到该邀请码，请核对后重试');
    if (inviter.id === me.id) throw new Error('不能填写自己的邀请码');
    if ((me.referredAccountIds ?? []).includes(inviter.id)) {
      throw new Error('无法与已受你邀请的好友互相绑定');
    }

    me.referredByAccountId = inviter.id;
    me.referredByName = inviter.displayName;
    me.gems += REFERRAL_NEWBIE_REWARD.gems;
    me.goldCoins += REFERRAL_NEWBIE_REWARD.gold;

    if (!inviter.referredAccountIds!.includes(me.id)) {
      inviter.referredAccountIds!.push(me.id);
    }
    inviter.gems += REFERRAL_INVITER_PER_JOIN_REWARD.gems;
    inviter.goldCoins += REFERRAL_INVITER_PER_JOIN_REWARD.gold;
    inviter.mailbox = inviter.mailbox ?? [];
    inviter.mailbox.unshift({
      id: `mail_ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `🎉 好友【${me.displayName}】通过你的邀请加入星穹弈境！`,
      body: `你已成功邀请 ${inviter.referredAccountIds!.length} 位新弈士！系统已即时发放 +${REFERRAL_INVITER_PER_JOIN_REWARD.gems} 星钻与 +${REFERRAL_INVITER_PER_JOIN_REWARD.gold} 星币，快去「邀新有礼」领取阶梯里程碑大奖吧！`,
      senderName: '星穹拉新大使',
      rewardGems: 0,
      rewardGold: 0,
      claimed: true,
      sentAt: new Date().toISOString(),
    });
    if (inviter.mailbox.length > 40) inviter.mailbox.length = 40;

    this.appendAudit(
      'REFERRAL_BIND',
      me.id,
      me.displayName,
      `通过邀请码 ${code} 绑定邀请人 ${inviter.displayName}`,
      inviter.id,
      inviter.displayName,
      ip,
    );
    this.save();
    return {
      profile: this.toPublic(me),
      inviterName: inviter.displayName,
      rewardGems: REFERRAL_NEWBIE_REWARD.gems,
      rewardGold: REFERRAL_NEWBIE_REWARD.gold,
    };
  }

  public claimReferralMilestone(accountId: string, targetCount: number) {
    const me = this.accounts.get(accountId);
    if (!me) throw new Error('账号不存在');
    this.ensureAccountExtras(me);
    const milestone = REFERRAL_MILESTONES.find((m) => m.targetCount === targetCount);
    if (!milestone) throw new Error('无效的拉新里程碑档位');
    const invitedCount = (me.referredAccountIds ?? []).length;
    if (invitedCount < milestone.targetCount) {
      throw new Error(`还需邀请 ${milestone.targetCount - invitedCount} 位新弈士才可领取该档位奖励`);
    }
    if (me.claimedReferralMilestones!.includes(milestone.targetCount)) {
      throw new Error('该档位奖励已领取过');
    }
    me.claimedReferralMilestones!.push(milestone.targetCount);
    me.gems += milestone.rewardGems;
    me.goldCoins += milestone.rewardGold;
    if (milestone.rewardTitleId && !me.unlockedTitles!.includes(milestone.rewardTitleId)) {
      me.unlockedTitles!.push(milestone.rewardTitleId);
    }
    this.save();
    return {
      profile: this.toPublic(me),
      milestone,
    };
  }

  // ==================== Little Legends, Gacha, 3-into-1 Star-Up & Shards ====================

  private grantLegendCopyInternal(
    acc: AccountRecord,
    speciesId: LittleLegendSpeciesId,
  ): { isNew: boolean; convertedToShards?: number; autoStarredUpTo?: 2 | 3 } {
    this.ensureAccountExtras(acc);
    const owned = acc.ownedLegends!;
    const spec = LITTLE_LEGEND_MAP[speciesId];
    const rarityMeta = LITTLE_LEGEND_RARITY_META[spec.rarity];
    const existing = owned[speciesId];

    if (!existing) {
      owned[speciesId] = { speciesId, star: 1, copies: 0 };
      return { isNew: true };
    }

    if (existing.star >= 3) {
      // Max 3★ already owned -> auto-convert duplicate to Star Shards!
      acc.shards = (acc.shards ?? 0) + rarityMeta.duplicateShards;
      return { isNew: false, convertedToShards: rarityMeta.duplicateShards };
    }

    existing.copies += 1;
    const needed = getCopiesNeededForNextStar(existing.star);
    if (existing.copies >= needed) {
      existing.copies -= needed;
      existing.star = (existing.star + 1) as 2 | 3;
      return { isNew: false, autoStarredUpTo: existing.star };
    }
    return { isNew: false };
  }

  public openSummonPacks(
    accountId: string,
    count: number,
    gachaConfig: GachaConfig = DEFAULT_GACHA_CONFIG,
    ip?: string,
  ): { profile: PublicProfile; packsOpened: number; results: PackDropItem[][] } {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const safeCount = Math.max(1, Math.min(10, Math.round(count)));
    if ((acc.summonPacks ?? 0) < safeCount) {
      throw new Error(`召唤包不足（当前拥有 ${acc.summonPacks ?? 0} 个，需要 ${safeCount} 个）`);
    }

    acc.summonPacks = (acc.summonPacks ?? 0) - safeCount;
    const results: PackDropItem[][] = [];
    let totalShardsGained = 0;
    const legendsObtained: string[] = [];

    for (let p = 0; p < safeCount; p++) {
      const rolled = rollSingleSummonPack(acc.gachaPity!, gachaConfig);
      acc.gachaPity = rolled.nextPity;
      const packDrops: PackDropItem[] = [];
      for (const drop of rolled.items) {
        if (drop.kind === 'legend' && drop.speciesId) {
          const outcome = this.grantLegendCopyInternal(acc, drop.speciesId);
          legendsObtained.push(`${drop.speciesName}(${LITTLE_LEGEND_RARITY_META[drop.rarity].label})`);
          if (outcome.convertedToShards) totalShardsGained += outcome.convertedToShards;
          packDrops.push({
            ...drop,
            isNew: outcome.isNew,
            convertedToShards: outcome.convertedToShards,
            autoStarredUpTo: outcome.autoStarredUpTo,
          });
        } else if (drop.kind === 'shards' && drop.shardAmount) {
          acc.shards = (acc.shards ?? 0) + drop.shardAmount;
          totalShardsGained += drop.shardAmount;
          packDrops.push(drop);
        }
      }
      results.push(packDrops);
    }

    this.appendAudit(
      'OPEN_SUMMON_PACKS',
      acc.id,
      acc.displayName,
      `开启 ${safeCount} 个小小英雄召唤包：获得碎片 +${totalShardsGained}${legendsObtained.length > 0 ? `，整卡：${legendsObtained.join('、')}` : ''}`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return { profile: this.toPublic(acc), packsOpened: safeCount, results };
  }

  public craftLittleLegend(accountId: string, speciesId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    if (!isValidLittleLegendId(speciesId)) throw new Error('未知的小小英雄');
    const spec = LITTLE_LEGEND_MAP[speciesId];
    const cost = LITTLE_LEGEND_RARITY_META[spec.rarity].craftShards;
    if ((acc.shards ?? 0) < cost) {
      throw new Error(`星灵碎片不足（需要 ${cost} 碎片，当前拥有 ${acc.shards ?? 0}）`);
    }
    const existing = acc.ownedLegends![speciesId];
    if (existing && existing.star >= 3) {
      throw new Error(`【${spec.name}】已达到最高 3★ 形态，无需再合成`);
    }
    acc.shards = (acc.shards ?? 0) - cost;
    this.grantLegendCopyInternal(acc, speciesId);
    this.appendAudit(
      'CRAFT_LITTLE_LEGEND',
      acc.id,
      acc.displayName,
      `消耗 ${cost} 星灵碎片合成/增星【${spec.name}】`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public starUpLittleLegendWithShards(accountId: string, speciesId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    if (!isValidLittleLegendId(speciesId)) throw new Error('未知的小小英雄');
    const existing = acc.ownedLegends![speciesId];
    if (!existing) throw new Error('尚未拥有该小小英雄，请先使用碎片合成 1★');
    if (existing.star >= 3) throw new Error('已达最高 3★ 形态');
    const spec = LITTLE_LEGEND_MAP[speciesId];
    const neededCopies = Math.max(1, getCopiesNeededForNextStar(existing.star) - existing.copies);
    const shardCost = neededCopies * LITTLE_LEGEND_RARITY_META[spec.rarity].craftShards;
    if ((acc.shards ?? 0) < shardCost) {
      throw new Error(`升至 ${existing.star + 1}★ 还需 ${neededCopies} 只本体或 ${shardCost} 星灵碎片（当前 ${acc.shards ?? 0}）`);
    }
    acc.shards = (acc.shards ?? 0) - shardCost;
    existing.copies = 0;
    existing.star = (existing.star + 1) as 2 | 3;
    this.appendAudit(
      'STAR_UP_LITTLE_LEGEND',
      acc.id,
      acc.displayName,
      `消耗 ${shardCost} 碎片将【${spec.name}】升星至 ${existing.star}★`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public buySummonPackBundle(
    accountId: string,
    bundleId: string,
    quantity = 1,
    ip?: string,
  ): { profile: PublicProfile; packsAdded: number; totalCost: number } {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const bundle = SUMMON_PACK_BUNDLES.find((b) => b.id === bundleId);
    if (!bundle) throw new Error('未找到对应的召唤包商品');
    const safeQty = Math.max(1, Math.min(20, Math.round(quantity)));
    const totalCost = bundle.priceVouchers * safeQty;
    const packsAdded = bundle.packCount * safeQty;
    if ((acc.vouchers ?? 0) < totalCost) {
      throw new Error(`星券不足（需要 ${totalCost} 星券，当前拥有 ${acc.vouchers ?? 0} 星券）`);
    }
    acc.vouchers = (acc.vouchers ?? 0) - totalCost;
    acc.summonPacks = (acc.summonPacks ?? 0) + packsAdded;
    this.appendAudit(
      'BUY_SUMMON_PACKS',
      acc.id,
      acc.displayName,
      `消耗 ${totalCost} 星券购买【${bundle.name}】×${safeQty}（共 +${packsAdded} 包）`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return { profile: this.toPublic(acc), packsAdded, totalCost };
  }

  public buyRenameCard(
    accountId: string,
    quantity = 1,
    ip?: string,
  ): { profile: PublicProfile; cardsAdded: number; totalCost: number } {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const safeQty = Math.max(1, Math.min(10, Math.round(quantity)));
    const unitPrice = 99; // 99 星券 / 张
    const totalCost = unitPrice * safeQty;
    if ((acc.vouchers ?? 0) < totalCost) {
      throw new Error(`星券不足（购买改名卡需 ${totalCost} 星券，当前拥有 ${acc.vouchers ?? 0} 星券）`);
    }
    acc.vouchers = (acc.vouchers ?? 0) - totalCost;
    acc.renameCards = (acc.renameCards ?? 0) + safeQty;
    this.appendAudit(
      'BUY_RENAME_CARD',
      acc.id,
      acc.displayName,
      `消耗 ${totalCost} 星券购买【改名卡】×${safeQty}`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return { profile: this.toPublic(acc), cardsAdded: safeQty, totalCost };
  }

  // ==================== VIP / SVIP Monthly Cards & Dual-Track Sign-In ====================

  public activateVipPlan(accountId: string, planId: VipTierId, ip?: string): { profile: PublicProfile; planName: string } {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const plan = VIP_PLANS[planId];
    if (!plan) throw new Error('无效的月卡方案');
    if ((acc.vouchers ?? 0) < plan.priceVouchers) {
      throw new Error(`星券不足（开通【${plan.name}】需 ${plan.priceVouchers} 星券，当前 ${acc.vouchers ?? 0} 星券，请先前往充值中心）`);
    }

    acc.vouchers = (acc.vouchers ?? 0) - plan.priceVouchers + plan.instantVouchers;
    if (plan.weeklyBonusPacks > 0) {
      acc.summonPacks = (acc.summonPacks ?? 0) + plan.weeklyBonusPacks;
    }

    const nowMs = Date.now();
    const curExpStr = planId === 'vip' ? acc.vipExpiresAt : acc.svipExpiresAt;
    const curExpMs = curExpStr ? Math.max(nowMs, Date.parse(curExpStr) || nowMs) : nowMs;
    const maxCapMs = nowMs + 365 * 86_400_000;
    const nextExpMs = Math.min(maxCapMs, curExpMs + plan.durationDays * 86_400_000);
    const nextExpIso = new Date(nextExpMs).toISOString();

    if (planId === 'vip') {
      acc.vipExpiresAt = nextExpIso;
    } else {
      acc.svipExpiresAt = nextExpIso;
    }

    this.appendAudit(
      'ACTIVATE_VIP_PLAN',
      acc.id,
      acc.displayName,
      `开通【${plan.name}】30天：消耗 ${plan.priceVouchers} 星券，立返 ${plan.instantVouchers} 星券，到期至 ${nextExpIso.slice(0, 10)}`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return { profile: this.toPublic(acc), planName: plan.name };
  }

  public claimDailyVipReward(accountId: string, planId: VipTierId, ip?: string): {
    profile: PublicProfile;
    vouchersGained: number;
    shardsGained: number;
  } {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const plan = VIP_PLANS[planId];
    if (!plan) throw new Error('无效的月卡方案');

    const today = this.todayDateStr();
    const nowMs = Date.now();
    const expStr = planId === 'vip' ? acc.vipExpiresAt : acc.svipExpiresAt;
    if (!expStr || Date.parse(expStr) <= nowMs) {
      throw new Error(`您尚未开通或已过期【${plan.name}】`);
    }
    const lastClaim = planId === 'vip' ? acc.lastVipClaimDate : acc.lastSvipClaimDate;
    if (lastClaim === today) {
      throw new Error(`今日已领取【${plan.name}】每日登录福利，请明日再来！`);
    }

    if (planId === 'vip') acc.lastVipClaimDate = today;
    else acc.lastSvipClaimDate = today;

    acc.vouchers = (acc.vouchers ?? 0) + plan.dailyVouchers;
    acc.shards = (acc.shards ?? 0) + plan.dailyBonusShards;

    this.appendAudit(
      'CLAIM_VIP_DAILY',
      acc.id,
      acc.displayName,
      `领取【${plan.name}】每日登录福利：+${plan.dailyVouchers} 星券${plan.dailyBonusShards > 0 ? ` +${plan.dailyBonusShards} 碎片` : ''}`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return {
      profile: this.toPublic(acc),
      vouchersGained: plan.dailyVouchers,
      shardsGained: plan.dailyBonusShards,
    };
  }

  public claimVipSignInBonus(accountId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const today = this.todayDateStr();
    const nowMs = Date.now();
    const hasMonthlyCard =
      (acc.vipExpiresAt ? Date.parse(acc.vipExpiresAt) > nowMs : false) ||
      (acc.svipExpiresAt ? Date.parse(acc.svipExpiresAt) > nowMs : false);
    if (!hasMonthlyCard) throw new Error('需先开通 VIP 或 SVIP 月卡才可领取月卡尊享签到奖励');
    if (acc.lastSignInDate !== today) throw new Error('请先完成今日普通签到');
    if (acc.vipSignInClaimedDate === today) throw new Error('今日月卡尊享签到奖励已领取');

    const day = Math.max(1, Math.min(31, acc.signInStreak ?? 1));
    const reward = DUAL_SIGN_IN_REWARDS.find((r) => r.day === day) ?? DUAL_SIGN_IN_REWARDS[0];
    acc.vipSignInClaimedDate = today;
    acc.shards = (acc.shards ?? 0) + reward.vipExtraShards;
    acc.vouchers = (acc.vouchers ?? 0) + reward.vipExtraVouchers;
    acc.summonPacks = (acc.summonPacks ?? 0) + reward.vipExtraPacks;

    this.appendAudit(
      'CLAIM_VIP_SIGNIN_BONUS',
      acc.id,
      acc.displayName,
      `补领第 ${day} 日月卡尊享签到：+${reward.vipExtraShards}碎片 +${reward.vipExtraVouchers}星券 +${reward.vipExtraPacks}包`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  // ==================== 3D Champion Skins ====================

  public buyChampionSkin(accountId: string, skinId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const skin = CHAMPION_SKIN_MAP[skinId];
    if (!skin) throw new Error('英雄皮肤不存在');
    if (acc.ownedSkins!.includes(skinId)) throw new Error('您已拥有该英雄皮肤');
    if ((acc.vouchers ?? 0) < skin.priceVouchers) {
      throw new Error(`星券不足（需要 ${skin.priceVouchers} 星券，当前 ${acc.vouchers ?? 0} 星券）`);
    }
    acc.vouchers = (acc.vouchers ?? 0) - skin.priceVouchers;
    acc.ownedSkins!.push(skinId);
    acc.equippedSkins![skin.championId] = skinId;
    this.appendAudit(
      'BUY_CHAMPION_SKIN',
      acc.id,
      acc.displayName,
      `消耗 ${skin.priceVouchers} 星券购买并装备皮肤【${skin.skinName}】`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public equipChampionSkin(accountId: string, championId: string, skinId: string | null): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    if (!skinId) {
      delete acc.equippedSkins![championId];
    } else {
      const skin = CHAMPION_SKIN_MAP[skinId];
      if (!skin || skin.championId !== championId) throw new Error('皮肤与英雄不匹配');
      if (!acc.ownedSkins!.includes(skinId)) throw new Error('尚未拥有该皮肤');
      acc.equippedSkins![championId] = skinId;
    }
    this.save();
    return this.toPublic(acc);
  }

  // ==================== 3D Arena Scenes ====================

  public buyArenaScene(accountId: string, arenaId: string, ip?: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const arena = ARENA_SCENE_MAP[arenaId];
    if (!arena) throw new Error('棋盘场景不存在');
    if (acc.ownedArenas!.includes(arenaId)) throw new Error('您已拥有该棋盘场景');
    if ((acc.vouchers ?? 0) < arena.priceVouchers) {
      throw new Error(`星券不足（需要 ${arena.priceVouchers} 星券，当前 ${acc.vouchers ?? 0} 星券）`);
    }
    acc.vouchers = (acc.vouchers ?? 0) - arena.priceVouchers;
    acc.ownedArenas!.push(arenaId);
    this.appendAudit(
      'BUY_ARENA_SCENE',
      acc.id,
      acc.displayName,
      `消耗 ${arena.priceVouchers} 星券购买棋盘场景【${arena.name}】`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public equipArenaScene(accountId: string, arenaId: string): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    const arena = ARENA_SCENE_MAP[arenaId];
    if (!arena) throw new Error('棋盘场景不存在');
    if (!acc.ownedArenas!.includes(arenaId)) throw new Error('尚未拥有该棋盘场景');
    acc.equippedArenaId = arenaId;
    this.save();
    return this.toPublic(acc);
  }

  // ==================== Recharge Crediting, CDK & Admin Tools ====================

  public creditRechargeVouchers(params: {
    accountId: string;
    usdtAmount: number;
    baseVouchers: number;
    bonusVouchers: number;
    orderId: string;
    txId: string;
    firstTopUpDoubleEnabled: boolean;
    ip?: string;
  }): { profile: PublicProfile; totalVouchersCredited: number; firstTopUpTriggered: boolean } {
    const acc = this.accounts.get(params.accountId);
    if (!acc) throw new Error('充值目标账号不存在');
    this.ensureAccountExtras(acc);

    let totalVouchers = Math.max(1, Math.round(params.baseVouchers + params.bonusVouchers));
    let firstTopUpTriggered = false;

    if (!acc.firstTopUpClaimed && params.firstTopUpDoubleEnabled) {
      acc.firstTopUpClaimed = true;
      firstTopUpTriggered = true;
      totalVouchers += Math.round(params.baseVouchers); // First top-up 2x base vouchers!
      acc.summonPacks = (acc.summonPacks ?? 0) + FIRST_TOPUP_BONUS.bonusPacks;
      this.grantLegendCopyInternal(acc, FIRST_TOPUP_BONUS.bonusLegendId);
      if (!acc.ownedCosmetics!.includes(FIRST_TOPUP_BONUS.bonusFrameId)) {
        acc.ownedCosmetics!.push(FIRST_TOPUP_BONUS.bonusFrameId);
      }
    }

    acc.vouchers = (acc.vouchers ?? 0) + totalVouchers;
    acc.totalUsdtRecharged = Math.round(((acc.totalUsdtRecharged ?? 0) + params.usdtAmount) * 1000) / 1000;

    acc.mailbox!.unshift({
      id: `mail_pay_${Date.now()}_${crypto.randomUUID().slice(0, 5)}`,
      title: `💎 TRC20 充值到账：+${totalVouchers} 星券`,
      body: `订单 ${params.orderId}（实收 ${params.usdtAmount.toFixed(3)} USDT，Tx: ${params.txId.slice(0, 12)}...）已自动核验上分！${firstTopUpTriggered ? '同时已触发首充双倍豪礼：额外赠送稀有【青丘九尾狐 1★】+ 3 个小小英雄召唤包！' : ''}`,
      senderName: '星穹收银系统',
      rewardGems: 0,
      rewardGold: 0,
      claimed: true,
      sentAt: new Date().toISOString(),
    });

    this.appendAudit(
      'TRC20_RECHARGE_CREDIT',
      'system_billing',
      'TRC20自动收银',
      `订单 ${params.orderId} 到账 ${params.usdtAmount.toFixed(3)} USDT -> 入账 +${totalVouchers} 星券${firstTopUpTriggered ? '（含首充双倍+九尾狐+3包）' : ''}，Tx=${params.txId}`,
      acc.id,
      acc.displayName,
      params.ip,
    );
    this.save();
    return { profile: this.toPublic(acc), totalVouchersCredited: totalVouchers, firstTopUpTriggered };
  }

  public redeemCdkReward(
    accountId: string,
    cdk: { code: string; label: string; rewardVouchers: number; rewardGold: number; rewardShards: number; rewardPacks: number },
    ip?: string,
  ): PublicProfile {
    const acc = this.accounts.get(accountId);
    if (!acc) throw new Error('账号不存在');
    this.ensureAccountExtras(acc);
    if (acc.redeemedCdks!.includes(cdk.code)) {
      throw new Error('您已经兑换过该礼包码，每个账号仅限兑换一次');
    }
    acc.redeemedCdks!.push(cdk.code);
    acc.vouchers = (acc.vouchers ?? 0) + cdk.rewardVouchers;
    acc.goldCoins += cdk.rewardGold;
    acc.shards = (acc.shards ?? 0) + cdk.rewardShards;
    acc.summonPacks = (acc.summonPacks ?? 0) + cdk.rewardPacks;
    this.appendAudit(
      'REDEEM_CDK',
      acc.id,
      acc.displayName,
      `兑换码 ${cdk.code}（${cdk.label}）：+${cdk.rewardVouchers}星券 +${cdk.rewardGold}星币 +${cdk.rewardShards}碎片 +${cdk.rewardPacks}包`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public adminAdjustAssets(
    actor: AccountRecord,
    targetId: string,
    patch: {
      vouchersDelta?: number;
      shardsDelta?: number;
      packsDelta?: number;
      goldDelta?: number;
      vipDaysDelta?: number;
      svipDaysDelta?: number;
      grantLegendId?: string;
      reason?: string;
    },
    ip?: string,
  ): PublicProfile {
    const acc = this.accounts.get(targetId);
    if (!acc) throw new Error('目标用户不存在');
    this.ensureAccountExtras(acc);
    const changes: string[] = [];

    if (typeof patch.vouchersDelta === 'number' && patch.vouchersDelta !== 0) {
      acc.vouchers = Math.max(0, (acc.vouchers ?? 0) + Math.round(patch.vouchersDelta));
      changes.push(`星券${patch.vouchersDelta > 0 ? '+' : ''}${Math.round(patch.vouchersDelta)}`);
    }
    if (typeof patch.shardsDelta === 'number' && patch.shardsDelta !== 0) {
      acc.shards = Math.max(0, (acc.shards ?? 0) + Math.round(patch.shardsDelta));
      changes.push(`碎片${patch.shardsDelta > 0 ? '+' : ''}${Math.round(patch.shardsDelta)}`);
    }
    if (typeof patch.packsDelta === 'number' && patch.packsDelta !== 0) {
      acc.summonPacks = Math.max(0, (acc.summonPacks ?? 0) + Math.round(patch.packsDelta));
      changes.push(`召唤包${patch.packsDelta > 0 ? '+' : ''}${Math.round(patch.packsDelta)}`);
    }
    if (typeof patch.goldDelta === 'number' && patch.goldDelta !== 0) {
      acc.goldCoins = Math.max(0, acc.goldCoins + Math.round(patch.goldDelta));
      changes.push(`星币${patch.goldDelta > 0 ? '+' : ''}${Math.round(patch.goldDelta)}`);
    }
    if (typeof patch.vipDaysDelta === 'number' && patch.vipDaysDelta > 0) {
      const base = acc.vipExpiresAt ? Math.max(Date.now(), Date.parse(acc.vipExpiresAt) || Date.now()) : Date.now();
      acc.vipExpiresAt = new Date(base + patch.vipDaysDelta * 86_400_000).toISOString();
      changes.push(`VIP月卡+${patch.vipDaysDelta}天`);
    }
    if (typeof patch.svipDaysDelta === 'number' && patch.svipDaysDelta > 0) {
      const base = acc.svipExpiresAt ? Math.max(Date.now(), Date.parse(acc.svipExpiresAt) || Date.now()) : Date.now();
      acc.svipExpiresAt = new Date(base + patch.svipDaysDelta * 86_400_000).toISOString();
      changes.push(`SVIP月卡+${patch.svipDaysDelta}天`);
    }
    if (patch.grantLegendId && isValidLittleLegendId(patch.grantLegendId)) {
      this.grantLegendCopyInternal(acc, patch.grantLegendId);
      changes.push(`发放小小英雄【${LITTLE_LEGEND_MAP[patch.grantLegendId].name}】`);
    }

    this.appendAudit(
      'ADMIN_ADJUST_ASSETS',
      actor.id,
      actor.displayName,
      `${changes.join('，') || '无变更'}${patch.reason ? `（原因：${patch.reason}）` : ''}`,
      acc.id,
      acc.displayName,
      ip,
    );
    this.save();
    return this.toPublic(acc);
  }

  public sendEnhancedSystemMail(params: {
    targetAccountId?: string;
    title: string;
    body: string;
    rewardVouchers?: number;
    rewardGold?: number;
    rewardShards?: number;
    rewardPacks?: number;
    rewardLegendId?: string;
    senderName: string;
    actorId: string;
    ip?: string;
  }): { recipientCount: number } {
    const cleanTitle = String(params.title || '').trim().slice(0, 64);
    const cleanBody = String(params.body || '').trim().slice(0, 360);
    if (!cleanTitle || !cleanBody) throw new Error('邮件标题与正文不能为空');
    const targets: AccountRecord[] =
      !params.targetAccountId || params.targetAccountId === 'all'
        ? [...this.accounts.values()].filter((a) => a.status !== 'banned')
        : (() => {
            const one =
              this.accounts.get(params.targetAccountId!) ??
              [...this.accounts.values()].find(
                (a) =>
                  a.username.toLowerCase() === params.targetAccountId!.toLowerCase() ||
                  a.displayName === params.targetAccountId,
              );
            if (!one) throw new Error('未找到指定收件玩家');
            return [one];
          })();

    const now = new Date().toISOString();
    const rewardLegendId =
      params.rewardLegendId && isValidLittleLegendId(params.rewardLegendId) ? params.rewardLegendId : undefined;

    for (const acc of targets) {
      this.ensureAccountExtras(acc);
      acc.mailbox!.unshift({
        id: `mail_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`,
        title: cleanTitle,
        body: cleanBody,
        senderName: params.senderName || '星穹弈境运营团队',
        rewardGems: 0,
        rewardGold: Math.max(0, Math.round(Number(params.rewardGold) || 0)),
        rewardVouchers: Math.max(0, Math.round(Number(params.rewardVouchers) || 0)),
        rewardShards: Math.max(0, Math.round(Number(params.rewardShards) || 0)),
        rewardPacks: Math.max(0, Math.min(50, Math.round(Number(params.rewardPacks) || 0))),
        rewardLegendId,
        claimed: false,
        sentAt: now,
      });
      if (acc.mailbox!.length > 40) acc.mailbox!.length = 40;
    }

    this.appendAudit(
      'ADMIN_SEND_ENHANCED_MAIL',
      params.actorId,
      params.senderName,
      `发送运营福利邮件【${cleanTitle}】至 ${targets.length} 人`,
      params.targetAccountId || 'all',
      params.targetAccountId || '全服玩家',
      params.ip,
    );
    this.save();
    return { recipientCount: targets.length };
  }

  public runSeasonSoftReset(
    actor: AccountRecord,
    endingSeasonTitle: string,
    ip?: string,
  ): {
    totalPlayers: number;
    topPlayers: Array<{ displayName: string; elo: number; tierName: string }>;
  } {
    const active = [...this.accounts.values()].filter((a) => a.status !== 'banned');
    const sorted = [...active].sort((a, b) => b.elo - a.elo);
    const topPlayers = sorted.slice(0, 10).map((a) => ({
      displayName: a.displayName,
      elo: a.elo,
      tierName: eloToRank(a.elo).tierName,
    }));

    const now = new Date().toISOString();
    for (const acc of active) {
      this.ensureAccountExtras(acc);
      const peakRank = eloToRank(Math.max(acc.elo, acc.peakElo ?? acc.elo));
      const tierMeta = RANK_TIERS[peakRank.tierIndex] ?? RANK_TIERS[0];
      if (acc.gamesPlayed > 0) {
        acc.mailbox!.unshift({
          id: `mail_season_${Date.now()}_${crypto.randomUUID().slice(0, 5)}`,
          title: `🏆 【${endingSeasonTitle}】赛季段位结算奖励`,
          body: `恭喜您在上赛季达到【${peakRank.tierName}${peakRank.division ? ' ' + peakRank.division : ''}】！特发放赛季结算奖励，新赛季排位分已按官方规则软重置，祝您新赛季再攀巅峰！`,
          senderName: '星穹赛季委员会',
          rewardGems: 0,
          rewardGold: tierMeta.seasonRewardGold,
          rewardShards: tierMeta.seasonRewardShards,
          rewardPacks: tierMeta.seasonRewardPacks,
          claimed: false,
          sentAt: now,
        });
      }
      acc.elo = computeSeasonSoftResetElo(acc.elo);
      acc.peakElo = acc.elo;
    }

    this.appendAudit(
      'ADMIN_SEASON_RESET',
      actor.id,
      actor.displayName,
      `归档赛季【${endingSeasonTitle}】并对 ${active.length} 名弈士发放段位奖励与软重置`,
      'all',
      '全服赛季',
      ip,
    );
    this.save();
    return { totalPlayers: active.length, topPlayers };
  }
}
