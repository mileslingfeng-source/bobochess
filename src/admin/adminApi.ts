import type { RankTierInfo } from '../shared/core/rankSystem';

export type AdminUserRole = 'player' | 'gm' | 'admin';
export type AdminAccountStatus = 'active' | 'muted' | 'banned';

export interface AdminMatchRecord {
  id: string;
  accountId: string;
  playerName: string;
  playedAt: string;
  placement: number;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  mode: 'ranked' | 'normal';
  topComp: string[];
}

export interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  phone?: string;
  phoneVerified?: boolean;
  displayName: string;
  role: AdminUserRole;
  status: AdminAccountStatus;
  banReason?: string;
  isGuest: boolean;
  avatarId?: string;
  avatarColor: string;
  elo: number;
  rank: RankTierInfo;
  gems: number;
  goldCoins: number;
  gamesPlayed: number;
  wins: number;
  top4: number;
  createdAt: string;
  lastLoginAt: string;
  lastLoginIp?: string;
  history: AdminMatchRecord[];
}

export interface AdminAuditLog {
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

export interface AdminBalanceInsight {
  severity: 'nerf' | 'buff' | 'watch';
  domain: 'hero' | 'trait' | 'item';
  targetName: string;
  metricSummary: string;
  advice: string;
}

export interface AdminHeroAnalyticsRow {
  configId: string;
  name: string;
  cost: number;
  picks: number;
  pickRatePct: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
  threeStarRatePct: number;
  avgCombatPower: number;
  avgDamageDealt: number;
  avgDamageTaken: number;
  avgHealingDone: number;
  topItems: string[];
  balanceStatus: 'overpowered' | 'balanced' | 'underpowered';
  recommendation: string;
}

export interface AdminTraitAnalyticsRow {
  traitId: string;
  name: string;
  activations: number;
  playRatePct: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
  avgUnitCount: number;
  highTierWinRatePct: number;
  balanceStatus: 'overpowered' | 'balanced' | 'underpowered';
  recommendation: string;
}

export interface AdminItemAnalyticsRow {
  itemId: string;
  name: string;
  category: string;
  equips: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
  topHeroName: string;
  balanceStatus: 'overpowered' | 'balanced' | 'underpowered';
}

export interface AdminAugmentAnalyticsRow {
  augmentId: string;
  name: string;
  tier: string;
  picks: number;
  avgPlacement: number;
  winRatePct: number;
  top4RatePct: number;
}

export interface AdminAnalyticsSummary {
  kpis: {
    totalMatches: number;
    totalCompositions: number;
    avgDurationSec: number;
    medianDurationSec: number;
    avgRounds: number;
    totalHeroSamples: number;
    totalDamageRecorded: number;
    avgBoardPower: number;
    imbalanceAlerts: number;
  };
  durationBuckets: Array<{ label: string; count: number }>;
  balanceInsights: AdminBalanceInsight[];
  heroes: AdminHeroAnalyticsRow[];
  traits: AdminTraitAnalyticsRow[];
  items: AdminItemAnalyticsRow[];
  augments: AdminAugmentAnalyticsRow[];
  recentMatches: Array<{
    matchId: string;
    playedAt: string;
    patchVersion: string;
    mode: string;
    durationSec: number;
    totalRounds: number;
    finalStage: string;
    winnerName: string;
    winnerPower: number;
    winnerTraits: string[];
    winnerUnits: string[];
  }>;
}

export interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    registeredUsers: number;
    dau24h: number;
    totalMatches: number;
    bannedCount: number;
    mutedCount: number;
    avgElo: number;
    totalGems: number;
  };
  tierDistribution: Array<{ tierId: string; tierName: string; color: string; count: number }>;
  trend7d: Array<{ date: string; label: string; newUsers: number; matches: number }>;
  recentMatches: AdminMatchRecord[];
  recentAudits: AdminAuditLog[];
  serverInfo: {
    service: string;
    uptimeSec: number;
    nodeVersion: string;
    memoryMb: number;
  };
}

const API_BASE =
  typeof window !== 'undefined'
    ? window.location.port === '5173' || window.location.port === '4173'
      ? `${window.location.protocol}//${window.location.hostname}:2567`
      : ''
    : 'http://localhost:2567';

const ADMIN_TOKEN_KEY = 'jinbubu_admin_jwt_v1';

export function getStoredAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminToken(token: string): void {
  try {
    if (token) localStorage.setItem(ADMIN_TOKEN_KEY, token);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredAdminToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

export const adminApi = {
  async login(identifier: string, password: string): Promise<{ token: string; profile: AdminUserItem }> {
    const res = await adminFetch<{ token: string; profile: AdminUserItem }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    if (res.profile.role !== 'admin' && res.profile.role !== 'gm') {
      throw new Error('该账号无运营后台权限（仅限 admin / gm 角色登录）');
    }
    setStoredAdminToken(res.token);
    return res;
  },

  async me(): Promise<{ profile: AdminUserItem }> {
    return adminFetch('/api/auth/me');
  },

  async overview(): Promise<AdminOverviewData> {
    return adminFetch('/api/admin/overview');
  },

  async listUsers(params: { search?: string; status?: string; role?: string; page?: number; pageSize?: number }) {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.status) q.set('status', params.status);
    if (params.role) q.set('role', params.role);
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    return adminFetch<{ items: AdminUserItem[]; total: number; page: number; pageSize: number }>(
      `/api/admin/users?${q.toString()}`,
    );
  },

  async createUser(payload: {
    username: string;
    email: string;
    password: string;
    displayName: string;
    role: AdminUserRole;
    elo: number;
    gems: number;
  }) {
    return adminFetch<{ profile: AdminUserItem }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateUser(id: string, patch: Partial<AdminUserItem>) {
    return adminFetch<{ profile: AdminUserItem }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async resetUserPassword(id: string, newPassword: string) {
    return adminFetch<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  },

  async deleteUser(id: string) {
    return adminFetch<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listMatches(limit = 60) {
    return adminFetch<{ matches: AdminMatchRecord[] }>(`/api/admin/matches?limit=${limit}`);
  },

  async listAuditLogs(limit = 100) {
    return adminFetch<{ logs: AdminAuditLog[] }>(`/api/admin/audit-logs?limit=${limit}`);
  },

  async getLiveOpsConfig() {
    const raw = await adminFetch<{
      config?: {
        announcementEnabled?: boolean;
        announcement?: string;
        announcementText?: string;
        maintenanceMode?: boolean;
        maintenanceMessage?: string;
        allowBoardCameraOrbit?: boolean;
        keepCombatCorpses?: boolean;
        seasonTitle?: string;
        patchVersion?: string;
        updatedAt?: string;
      };
      announcementEnabled?: boolean;
      announcement?: string;
      announcementText?: string;
      maintenanceMode?: boolean;
      maintenanceMessage?: string;
      allowBoardCameraOrbit?: boolean;
      keepCombatCorpses?: boolean;
      seasonTitle?: string;
      patchVersion?: string;
      updatedAt?: string;
    }>('/api/liveops/config');
    const c = raw.config ?? raw;
    const text = c.announcementText ?? c.announcement ?? '';
    return {
      announcementEnabled: c.announcementEnabled ?? true,
      announcementText: text,
      maintenanceMode: Boolean(c.maintenanceMode),
      maintenanceMessage: c.maintenanceMessage ?? '',
      allowBoardCameraOrbit: Boolean(c.allowBoardCameraOrbit),
      keepCombatCorpses: Boolean(c.keepCombatCorpses),
      seasonTitle: c.seasonTitle ?? 'S1 · 星穹弈境',
      patchVersion: c.patchVersion ?? 'v1.5.0 正式公测版',
      updatedAt: c.updatedAt ?? '',
    };
  },

  async updateLiveOpsConfig(patch: {
    announcementEnabled?: boolean;
    announcementText?: string;
    maintenanceMode?: boolean;
    maintenanceMessage?: string;
    allowBoardCameraOrbit?: boolean;
    keepCombatCorpses?: boolean;
    seasonTitle?: string;
    patchVersion?: string;
  }) {
    const res = await adminFetch<{
      config: {
        announcementEnabled?: boolean;
        announcement?: string;
        announcementText?: string;
        maintenanceMode?: boolean;
        maintenanceMessage?: string;
        allowBoardCameraOrbit?: boolean;
        keepCombatCorpses?: boolean;
        seasonTitle?: string;
        patchVersion?: string;
        updatedAt?: string;
      };
    }>('/api/admin/liveops/config', {
      method: 'PATCH',
      body: JSON.stringify({
        ...patch,
        announcement: patch.announcementText,
      }),
    });
    const c = res.config;
    return {
      config: {
        announcementEnabled: c.announcementEnabled ?? true,
        announcementText: c.announcementText ?? c.announcement ?? '',
        maintenanceMode: Boolean(c.maintenanceMode),
        maintenanceMessage: c.maintenanceMessage ?? '',
        allowBoardCameraOrbit: Boolean(c.allowBoardCameraOrbit),
        keepCombatCorpses: Boolean(c.keepCombatCorpses),
        seasonTitle: c.seasonTitle ?? 'S1 · 星穹弈境',
        patchVersion: c.patchVersion ?? 'v1.5.0 正式公测版',
        updatedAt: c.updatedAt ?? '',
      },
    };
  },

  async sendSystemMail(payload: {
    targetAccountId: string;
    title: string;
    body: string;
    rewardGems: number;
    rewardGold: number;
  }) {
    return adminFetch<{ ok: boolean; recipientCount: number }>('/api/admin/mail/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async listClientErrors(limit = 50) {
    return adminFetch<{
      errors: Array<{
        id: string;
        timestamp: string;
        lastSeenAt?: string;
        occurrences?: number;
        kind?: string;
        message: string;
        stack?: string;
        url: string;
        userAgent: string;
        ip?: string;
        playerName?: string;
        roundLabel?: string;
        phase?: string;
        screenshotFile?: string;
        screenshotBytes?: number;
      }>;
      stats?: {
        totalReports: number;
        maxReports: number;
        retentionDays: number;
        screenshotFiles: number;
        diskUsedBytes: number;
        maxDiskBytes: number;
      };
    }>(`/api/admin/client-errors?limit=${limit}`);
  },

  async deleteClientError(id: string) {
    return adminFetch<{ ok: boolean }>(`/api/admin/client-errors/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async clearClientErrors() {
    return adminFetch<{ ok: boolean; cleared: number }>('/api/admin/client-errors', {
      method: 'DELETE',
    });
  },

  async fetchTelemetryShotBlobUrl(filename: string): Promise<string> {
    const token = getStoredAdminToken();
    const res = await fetch(`/api/admin/telemetry/shot/${encodeURIComponent(filename)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('截图已过期或不存在');
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async getAnalyticsSummary(params?: { mode?: string; cost?: number }) {
    const q = new URLSearchParams();
    if (params?.mode) q.set('mode', params.mode);
    if (params?.cost) q.set('cost', String(params.cost));
    return adminFetch<AdminAnalyticsSummary>(`/api/admin/analytics/summary?${q.toString()}`);
  },

  async exportAnalyticsRaw(limit = 300) {
    return adminFetch<{ exportedAt: string; matches: unknown[] }>(
      `/api/admin/analytics/export?limit=${limit}`,
    );
  },
};
