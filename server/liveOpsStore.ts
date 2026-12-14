import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_GACHA_CONFIG, type GachaConfig } from '../src/shared/data/littleLegends';
import { DEFAULT_USDT_TO_VOUCHERS_RATE } from '../src/shared/data/liveOpsCatalog';

export interface LiveEventRecord {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  enabled: boolean;
  startAt: string;
  endAt: string;
  bonusGoldPct: number;
  bonusVouchersPct: number;
}

export interface CdkCodeRecord {
  code: string;
  label: string;
  rewardVouchers: number;
  rewardGold: number;
  rewardShards: number;
  rewardPacks: number;
  maxUses: number;
  usedCount: number;
  expiresAt?: string;
  enabled: boolean;
  createdAt: string;
}

export interface SeasonArchiveRecord {
  id: string;
  seasonTitle: string;
  patchVersion: string;
  endedAt: string;
  totalPlayers: number;
  topPlayers: Array<{ displayName: string; elo: number; tierName: string }>;
}

export interface NewsArticleRecord {
  id: string;
  title: string;
  category: '公告' | '版本' | '活动' | '攻略';
  summary: string;
  content: string;
  coverUrl: string;
  pinned: boolean;
  enabled: boolean;
  authorName: string;
  publishedAt: string;
}

export interface LiveOpsConfig {
  announcementEnabled: boolean;
  announcement: string;
  announcementText?: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowBoardCameraOrbit: boolean;
  keepCombatCorpses: boolean;
  seasonTitle: string;
  patchVersion: string;
  usdtToVouchersRate: number;
  firstTopUpDoubleEnabled: boolean;
  newbieFreePacks: number;
  gachaConfig: GachaConfig;
  activeEvents: LiveEventRecord[];
  cdkCodes: CdkCodeRecord[];
  seasonHistory: SeasonArchiveRecord[];
  disabledShopItemIds: string[];
  disabledSkinIds: string[];
  newsArticles: NewsArticleRecord[];
  updatedAt: string;
}

export interface ChatMessageEntry {
  id: string;
  channel: 'lobby' | string;
  accountId: string;
  displayName: string;
  role: 'player' | 'gm' | 'admin';
  rankTier: string;
  rankColor: string;
  text: string;
  timestamp: string;
}

export interface ClientErrorEntry {
  id: string;
  timestamp: string;
  message: string;
  stack?: string;
  url: string;
  userAgent: string;
  ip?: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const LIVEOPS_FILE = path.join(DATA_DIR, 'liveops.json');

function atomicWriteJson(filePath: string, data: unknown): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

const DEFAULT_CONFIG: LiveOpsConfig = {
  announcementEnabled: true,
  announcement: '🎉 《金卜卜 · 星穹弈境》新版本上线！28 只 5 阶小小英雄 · 16 款 3D 英雄皮肤 · VIP/SVIP 月卡双轨签到与 TRC20 自动收银现已开放！',
  maintenanceMode: false,
  maintenanceMessage: '星穹弈境服务器正在进行例行热更新维护，预计 10 分钟内恢复开放。',
  allowBoardCameraOrbit: false,
  keepCombatCorpses: false,
  seasonTitle: 'S1 · 星穹弈境公测赛季',
  patchVersion: 'v2.0.0 星穹典藏版',
  usdtToVouchersRate: DEFAULT_USDT_TO_VOUCHERS_RATE,
  firstTopUpDoubleEnabled: true,
  newbieFreePacks: 3,
  gachaConfig: { ...DEFAULT_GACHA_CONFIG, rarityWeights: { ...DEFAULT_GACHA_CONFIG.rarityWeights } },
  activeEvents: [
    {
      id: 'evt_launch_double',
      title: '首充双倍星券 · 赠青丘九尾狐',
      subtitle: '首次充值任意 USDT 档位享双倍星券 + 稀有小小英雄 + 3 个召唤包',
      badge: '首充特惠',
      enabled: true,
      startAt: '2026-01-01T00:00:00Z',
      endAt: '2027-12-31T23:59:59Z',
      bonusGoldPct: 0,
      bonusVouchersPct: 100,
    },
  ],
  cdkCodes: [
    {
      code: 'JINBUBU2026',
      label: '公测启航礼包码',
      rewardVouchers: 60,
      rewardGold: 500,
      rewardShards: 15,
      rewardPacks: 1,
      maxUses: 10000,
      usedCount: 0,
      enabled: true,
      createdAt: new Date().toISOString(),
    },
  ],
  seasonHistory: [],
  disabledShopItemIds: [],
  disabledSkinIds: [],
  newsArticles: [
    {
      id: 'news_v2_launch',
      title: '《金卜卜 · 星穹弈境》v2.0 星穹典藏版正式上线！',
      category: '版本',
      summary: '28 只五阶 3★ 进化小小英雄、16 款局内实装 3D 英雄皮肤、VIP/SVIP 双轨福利与 8 人公平排位全面开启！',
      content: '各位星穹弈士：\n\n欢迎来到《金卜卜 · 星穹弈境》v2.0 典藏版！本次更新全面上线了 28 只五阶稀有度（白普通至金传说）小小英雄与星穹盲盒召唤仪式，新弈士登录即赠默认小小英雄与 3 个星穹召唤盲盒。\n\n同时新增 16 款局内 3D 英雄皮肤、背包双击使用系统、十大段位官方大段不掉段保护与全服 60 FPS 流畅观战，祝您把把三星五费、光速登顶吃鸡！',
      coverUrl: '/assets/images/official-hero.jpg',
      pinned: true,
      enabled: true,
      authorName: '星穹官方运营团队',
      publishedAt: new Date().toISOString(),
    },
    {
      id: 'news_gacha_guide',
      title: '星穹召唤盲盒概率与三重保底机制全解析',
      category: '公告',
      summary: '每包固定产出 5 件战利品（至多 1 只整卡 + 4~5 份星灵碎片），享 5 包小保底、15 包史诗保底、50 包传说大保底！',
      content: '为了保障每一位弈士的抽卡体验，星穹召唤盲盒严格执行公开透明的三重保底规则：\n\n1. 每包必出 5 件战利品（至多 1 只完整小小英雄，其余全为星灵碎片）；\n2. 连续 5 包必出至少 1 只完整小小英雄，15 包必出史诗或以上，50 包必出金色传说；\n3. 同款小小英雄三合一自动升星（1★→2★→3★ 专属 3D 进化形态），满 3★ 重复自动折算为高额星灵碎片！',
      coverUrl: '/assets/images/summon-pack-box.jpg',
      pinned: false,
      enabled: true,
      authorName: '星穹策划组',
      publishedAt: new Date(Date.now() - 3600_000).toISOString(),
    },
    {
      id: 'news_ranked_rules',
      title: 'S1 赛季排位赛规则与十大段位结算奖励一览',
      category: '攻略',
      summary: '青铜 IV 至超凡大师享大段位 0 胜点不掉段保护，小段 0 胜点享首次缓冲，冲击黄金及以上即领赛季限定奖励！',
      content: 'S1 赛季排位赛全面对标《星穹弈境》正式服段位机制：\n\n- 10 大段位：黑铁、青铜、白银、黄金、铂金、翡翠、钻石、超凡大师、傲世宗师、最强王者；\n- 大段位 0 LP 保护：青铜 IV ~ 超凡大师处于 0 胜点时落败绝不掉大段；\n- 前四名必加 ≥10 胜点，后四名按对局均分动态结算，段位锁分确保公平竞技！',
      coverUrl: '/assets/images/avatar-starter-crest.jpg',
      pinned: false,
      enabled: true,
      authorName: '星穹赛事委员会',
      publishedAt: new Date(Date.now() - 7200_000).toISOString(),
    },
  ],
  updatedAt: new Date().toISOString(),
};

export class LiveOpsStore {
  private config: LiveOpsConfig = { ...DEFAULT_CONFIG };
  private chatMessages: ChatMessageEntry[] = [];
  private clientErrors: ClientErrorEntry[] = [];

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(LIVEOPS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(LIVEOPS_FILE, 'utf8')) as Partial<LiveOpsConfig>;
        this.config = {
          ...DEFAULT_CONFIG,
          ...parsed,
          gachaConfig: {
            ...DEFAULT_GACHA_CONFIG,
            ...(parsed.gachaConfig ?? {}),
            rarityWeights: {
              ...DEFAULT_GACHA_CONFIG.rarityWeights,
              ...(parsed.gachaConfig?.rarityWeights ?? {}),
            },
          },
          activeEvents: Array.isArray(parsed.activeEvents) ? parsed.activeEvents : DEFAULT_CONFIG.activeEvents,
          cdkCodes: Array.isArray(parsed.cdkCodes) ? parsed.cdkCodes : DEFAULT_CONFIG.cdkCodes,
          seasonHistory: Array.isArray(parsed.seasonHistory) ? parsed.seasonHistory : [],
          disabledShopItemIds: Array.isArray(parsed.disabledShopItemIds) ? parsed.disabledShopItemIds : [],
          disabledSkinIds: Array.isArray(parsed.disabledSkinIds) ? parsed.disabledSkinIds : [],
          newsArticles:
            Array.isArray(parsed.newsArticles) && parsed.newsArticles.length > 0
              ? parsed.newsArticles
              : DEFAULT_CONFIG.newsArticles,
        };
      } else {
        this.save();
      }
    } catch {
      this.config = { ...DEFAULT_CONFIG };
    }

    if (this.chatMessages.length === 0) {
      this.chatMessages.push({
        id: 'sys_welcome_chat',
        channel: 'lobby',
        accountId: 'sys_notice',
        displayName: '星穹播报',
        role: 'player',
        rankTier: '星穹大厅',
        rankColor: '#ffd866',
        text: '欢迎来到《金卜卜 · 星穹弈境》！新玩家登录即赠 3 个小小英雄召唤包，兑换码 JINBUBU2026 可领额外启航好礼！',
        timestamp: new Date().toISOString(),
      });
    }
  }

  private save(): void {
    try {
      atomicWriteJson(LIVEOPS_FILE, this.config);
    } catch {
      // ignore disk errors
    }
  }

  public getConfig(): LiveOpsConfig {
    return {
      ...this.config,
      announcementEnabled: this.config.announcementEnabled ?? true,
      announcementText: this.config.announcement,
      allowBoardCameraOrbit: Boolean(this.config.allowBoardCameraOrbit),
      keepCombatCorpses: Boolean(this.config.keepCombatCorpses),
      usdtToVouchersRate: Math.max(1, Math.round(this.config.usdtToVouchersRate || DEFAULT_USDT_TO_VOUCHERS_RATE)),
      firstTopUpDoubleEnabled: this.config.firstTopUpDoubleEnabled ?? true,
      newbieFreePacks: Math.max(0, Math.min(20, Math.round(this.config.newbieFreePacks ?? 3))),
      gachaConfig: {
        ...DEFAULT_GACHA_CONFIG,
        ...this.config.gachaConfig,
        rarityWeights: { ...DEFAULT_GACHA_CONFIG.rarityWeights, ...(this.config.gachaConfig?.rarityWeights ?? {}) },
      },
    };
  }

  public updateConfig(patch: Partial<LiveOpsConfig>): LiveOpsConfig {
    if (patch.announcementEnabled !== undefined) {
      this.config.announcementEnabled = Boolean(patch.announcementEnabled);
    }
    const nextAnn = patch.announcementText !== undefined ? patch.announcementText : patch.announcement;
    if (nextAnn !== undefined) {
      this.config.announcement = String(nextAnn).trim().slice(0, 240);
    }
    if (patch.maintenanceMode !== undefined) {
      this.config.maintenanceMode = Boolean(patch.maintenanceMode);
    }
    if (patch.maintenanceMessage !== undefined) {
      this.config.maintenanceMessage = String(patch.maintenanceMessage).trim().slice(0, 220);
    }
    if (patch.allowBoardCameraOrbit !== undefined) {
      this.config.allowBoardCameraOrbit = Boolean(patch.allowBoardCameraOrbit);
    }
    if (patch.keepCombatCorpses !== undefined) {
      this.config.keepCombatCorpses = Boolean(patch.keepCombatCorpses);
    }
    if (patch.seasonTitle !== undefined && patch.seasonTitle.trim()) {
      this.config.seasonTitle = String(patch.seasonTitle).trim().slice(0, 48);
    }
    if (patch.patchVersion !== undefined && patch.patchVersion.trim()) {
      this.config.patchVersion = String(patch.patchVersion).trim().slice(0, 32);
    }
    if (typeof patch.usdtToVouchersRate === 'number' && Number.isFinite(patch.usdtToVouchersRate)) {
      this.config.usdtToVouchersRate = Math.max(1, Math.min(10000, Math.round(patch.usdtToVouchersRate)));
    }
    if (patch.firstTopUpDoubleEnabled !== undefined) {
      this.config.firstTopUpDoubleEnabled = Boolean(patch.firstTopUpDoubleEnabled);
    }
    if (typeof patch.newbieFreePacks === 'number' && Number.isFinite(patch.newbieFreePacks)) {
      this.config.newbieFreePacks = Math.max(0, Math.min(20, Math.round(patch.newbieFreePacks)));
    }
    if (patch.gachaConfig) {
      const gc = patch.gachaConfig;
      this.config.gachaConfig = {
        fullLegendRate:
          typeof gc.fullLegendRate === 'number'
            ? Math.max(0.05, Math.min(1, gc.fullLegendRate))
            : this.config.gachaConfig.fullLegendRate,
        smallPityPacks:
          typeof gc.smallPityPacks === 'number'
            ? Math.max(1, Math.min(20, Math.round(gc.smallPityPacks)))
            : this.config.gachaConfig.smallPityPacks,
        epicPityPacks:
          typeof gc.epicPityPacks === 'number'
            ? Math.max(5, Math.min(50, Math.round(gc.epicPityPacks)))
            : this.config.gachaConfig.epicPityPacks,
        legendaryPityPacks:
          typeof gc.legendaryPityPacks === 'number'
            ? Math.max(10, Math.min(200, Math.round(gc.legendaryPityPacks)))
            : this.config.gachaConfig.legendaryPityPacks,
        rarityWeights: {
          ...this.config.gachaConfig.rarityWeights,
          ...(gc.rarityWeights ?? {}),
        },
      };
    }
    if (Array.isArray(patch.activeEvents)) {
      this.config.activeEvents = patch.activeEvents.slice(0, 30);
    }
    if (Array.isArray(patch.disabledShopItemIds)) {
      this.config.disabledShopItemIds = patch.disabledShopItemIds.map(String);
    }
    if (Array.isArray(patch.disabledSkinIds)) {
      this.config.disabledSkinIds = patch.disabledSkinIds.map(String);
    }
    this.config.updatedAt = new Date().toISOString();
    this.save();
    return this.getConfig();
  }

  public createCdkCode(input: {
    code?: string;
    label: string;
    rewardVouchers: number;
    rewardGold: number;
    rewardShards: number;
    rewardPacks: number;
    maxUses: number;
    expiresAt?: string;
  }): CdkCodeRecord {
    const cleanCode = (input.code?.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || `STAR${crypto.randomBytes(3).toString('hex').toUpperCase()}`).slice(0, 24);
    if (this.config.cdkCodes.some((c) => c.code === cleanCode)) {
      throw new Error(`兑换码 ${cleanCode} 已存在`);
    }
    const rec: CdkCodeRecord = {
      code: cleanCode,
      label: String(input.label || '活动礼包码').trim().slice(0, 40),
      rewardVouchers: Math.max(0, Math.round(Number(input.rewardVouchers) || 0)),
      rewardGold: Math.max(0, Math.round(Number(input.rewardGold) || 0)),
      rewardShards: Math.max(0, Math.round(Number(input.rewardShards) || 0)),
      rewardPacks: Math.max(0, Math.min(50, Math.round(Number(input.rewardPacks) || 0))),
      maxUses: Math.max(1, Math.round(Number(input.maxUses) || 100)),
      usedCount: 0,
      expiresAt: input.expiresAt || undefined,
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    this.config.cdkCodes.unshift(rec);
    this.save();
    return rec;
  }

  public consumeCdkCode(rawCode: string): CdkCodeRecord {
    const code = String(rawCode || '').trim().toUpperCase();
    const rec = this.config.cdkCodes.find((c) => c.code === code);
    if (!rec || !rec.enabled) throw new Error('兑换码无效或已停用');
    if (rec.expiresAt && Date.now() > Date.parse(rec.expiresAt)) {
      throw new Error('该兑换码已过期');
    }
    if (rec.usedCount >= rec.maxUses) {
      throw new Error('该兑换码已被领完');
    }
    rec.usedCount += 1;
    this.save();
    return rec;
  }

  public toggleCdkCode(code: string, enabled: boolean): CdkCodeRecord {
    const rec = this.config.cdkCodes.find((c) => c.code === code.toUpperCase());
    if (!rec) throw new Error('兑换码不存在');
    rec.enabled = enabled;
    this.save();
    return rec;
  }

  public recordSeasonArchive(archive: SeasonArchiveRecord, nextSeasonTitle: string, nextPatchVersion: string): LiveOpsConfig {
    this.config.seasonHistory.unshift(archive);
    this.config.seasonHistory = this.config.seasonHistory.slice(0, 20);
    if (nextSeasonTitle.trim()) this.config.seasonTitle = nextSeasonTitle.trim().slice(0, 48);
    if (nextPatchVersion.trim()) this.config.patchVersion = nextPatchVersion.trim().slice(0, 32);
    this.config.updatedAt = new Date().toISOString();
    this.save();
    return this.getConfig();
  }

  public listChat(channel = 'lobby', limit = 40): ChatMessageEntry[] {
    return this.chatMessages
      .filter((m) => m.channel === channel)
      .slice(-Math.min(80, Math.max(5, limit)));
  }

  public postChat(entry: Omit<ChatMessageEntry, 'id' | 'timestamp'>): ChatMessageEntry {
    const cleanText = entry.text.replace(/[<>]/g, '').replace(/[\r\n]+/g, ' ').trim().slice(0, 140);
    if (!cleanText) throw new Error('消息内容不能为空');

    const msg: ChatMessageEntry = {
      ...entry,
      text: cleanText,
      id: `chat_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
    };
    this.chatMessages.push(msg);
    if (this.chatMessages.length > 200) {
      this.chatMessages = this.chatMessages.slice(-200);
    }
    return msg;
  }

  public recordClientError(entry: Omit<ClientErrorEntry, 'id' | 'timestamp'>): ClientErrorEntry {
    const rec: ClientErrorEntry = {
      id: `err_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      message: String(entry.message || 'Unknown client error').slice(0, 320),
      stack: entry.stack ? String(entry.stack).slice(0, 900) : undefined,
      url: String(entry.url || '').slice(0, 200),
      userAgent: String(entry.userAgent || '').slice(0, 200),
      ip: entry.ip,
    };
    this.clientErrors.unshift(rec);
    if (this.clientErrors.length > 100) {
      this.clientErrors = this.clientErrors.slice(0, 100);
    }
    return rec;
  }

  public listClientErrors(limit = 50): ClientErrorEntry[] {
    return this.clientErrors.slice(0, Math.min(100, Math.max(1, limit)));
  }

  public listNews(includeDisabled = false): NewsArticleRecord[] {
    const list = includeDisabled
      ? this.config.newsArticles
      : this.config.newsArticles.filter((a) => a.enabled);
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    });
  }

  public upsertNews(input: Partial<NewsArticleRecord> & { title: string; content: string }): NewsArticleRecord {
    const title = String(input.title || '').trim().slice(0, 80);
    const content = String(input.content || '').trim().slice(0, 4000);
    if (!title || !content) throw new Error('新闻标题与正文不能为空');
    const summary = String(input.summary || content.slice(0, 90)).trim().slice(0, 140);
    const category = (['公告', '版本', '活动', '攻略'].includes(String(input.category))
      ? input.category
      : '公告') as NewsArticleRecord['category'];
    const coverUrl = String(input.coverUrl || '/assets/images/official-hero.jpg').trim().slice(0, 240);

    if (input.id) {
      const existing = this.config.newsArticles.find((a) => a.id === input.id);
      if (existing) {
        existing.title = title;
        existing.category = category;
        existing.summary = summary;
        existing.content = content;
        existing.coverUrl = coverUrl;
        existing.pinned = Boolean(input.pinned);
        existing.enabled = input.enabled !== false;
        this.save();
        return existing;
      }
    }

    const rec: NewsArticleRecord = {
      id: `news_${Date.now()}_${crypto.randomUUID().slice(0, 5)}`,
      title,
      category,
      summary,
      content,
      coverUrl,
      pinned: Boolean(input.pinned),
      enabled: input.enabled !== false,
      authorName: String(input.authorName || '星穹官方运营团队').slice(0, 32),
      publishedAt: new Date().toISOString(),
    };
    this.config.newsArticles.unshift(rec);
    this.save();
    return rec;
  }

  public deleteNews(id: string): void {
    this.config.newsArticles = this.config.newsArticles.filter((a) => a.id !== id);
    this.save();
  }
}
