import React, { useCallback, useEffect, useState } from 'react';
import { eloToRank } from '../shared/core/rankSystem';
import { GoldenSpatulaLogoSvg } from '../ui/TftVectors';
import {
  adminApi,
  getStoredAdminToken,
  setStoredAdminToken,
  type AdminAccountStatus,
  type AdminAnalyticsSummary,
  type AdminAuditLog,
  type AdminMatchRecord,
  type AdminOverviewData,
  type AdminUserItem,
  type AdminUserRole,
} from './adminApi';
import { AnalyticsBiPanel } from './AnalyticsBiPanel';
import {
  AdminCashierPanel,
  AdminEventsWelfarePanel,
  AdminMechanicsSeasonPanel,
} from './AdminCommercePanels';
import './admin.css';

type AdminNavTab =
  | 'overview'
  | 'cashier'
  | 'events_welfare'
  | 'mechanics_season'
  | 'analytics'
  | 'users'
  | 'matches'
  | 'audit'
  | 'liveops';

function formatTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function AdminApp() {
  const [operator, setOperator] = useState<AdminUserItem | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loginUser, setLoginUser] = useState('');
  const [loginPwd, setLoginPwd] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminNavTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [analyticsData, setAnalyticsData] = useState<AdminAnalyticsSummary | null>(null);
  const [analyticsCostFilter, setAnalyticsCostFilter] = useState(0);
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [matches, setMatches] = useState<AdminMatchRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [liveOpsDraft, setLiveOpsDraft] = useState({
    announcementEnabled: true,
    announcementText: '',
    maintenanceMode: false,
    maintenanceMessage: '',
    allowBoardCameraOrbit: false,
    keepCombatCorpses: false,
    seasonTitle: 'S1 · 星穹弈境',
    patchVersion: 'v1.5.0 正式公测版',
    updatedAt: '',
  });
  const [liveOpsSaving, setLiveOpsSaving] = useState(false);
  const [mailForm, setMailForm] = useState({
    targetAccountId: 'all',
    title: '🎁 版本更新与停机维护感谢礼',
    body: '感谢各位弈士支持《金卜卜 · 星穹弈境》，特奉上星钻与星币福利补给，请前往大厅邮箱查收！',
    rewardGems: 200,
    rewardGold: 1200,
  });
  const [mailSending, setMailSending] = useState(false);
  const [clientErrors, setClientErrors] = useState<
    Array<{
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
    }>
  >([]);
  const [telemetryStats, setTelemetryStats] = useState<{
    totalReports: number;
    maxReports: number;
    retentionDays: number;
    screenshotFiles: number;
    diskUsedBytes: number;
    maxDiskBytes: number;
  } | null>(null);
  const [previewShot, setPreviewShot] = useState<{ title: string; url: string; stack?: string } | null>(null);

  // Slide-over GM Edit User Drawer & Create User Modal
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [editDraft, setEditDraft] = useState<{
    displayName: string;
    email: string;
    phone: string;
    role: AdminUserRole;
    status: AdminAccountStatus;
    banReason: string;
    elo: number;
    gems: number;
    goldCoins: number;
    newPassword: string;
  } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: '',
    displayName: '',
    email: '',
    password: '',
    role: 'player' as AdminUserRole,
    elo: 1200,
    gems: 1280,
  });

  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    document.title = '金卜卜 · 星穹弈境 — 游戏运营与用户管理后台';
    const token = getStoredAdminToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    void adminApi
      .me()
      .then(({ profile }) => {
        if (profile.role === 'admin' || profile.role === 'gm') {
          setOperator(profile);
        } else {
          setStoredAdminToken('');
        }
      })
      .catch(() => setStoredAdminToken(''))
      .finally(() => setCheckingAuth(false));
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const data = await adminApi.overview();
      setOverview(data);
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  }, [showToast]);

  const loadUsers = useCallback(async () => {
    try {
      const data = await adminApi.listUsers({
        search,
        status: statusFilter,
        role: roleFilter,
        page: 1,
        pageSize: 50,
      });
      setUsers(data.items);
      setUsersTotal(data.total);
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  }, [search, statusFilter, roleFilter, showToast]);

  const loadMatches = useCallback(async () => {
    try {
      const data = await adminApi.listMatches(80);
      setMatches(data.matches);
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  }, [showToast]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const data = await adminApi.listAuditLogs(120);
      setAuditLogs(data.logs);
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  }, [showToast]);

  const loadLiveOps = useCallback(async () => {
    try {
      const [cfg, errFeed] = await Promise.all([
        adminApi.getLiveOpsConfig(),
        adminApi.listClientErrors(30),
      ]);
      setLiveOpsDraft(cfg);
      setClientErrors(errFeed.errors);
      setTelemetryStats(errFeed.stats ?? null);
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  }, [showToast]);

  const loadAnalytics = useCallback(
    async (cost = analyticsCostFilter) => {
      try {
        const res = await adminApi.getAnalyticsSummary({ cost });
        setAnalyticsData(res);
      } catch (err) {
        showToast('err', (err as Error).message);
      }
    },
    [analyticsCostFilter, showToast],
  );

  const handleSendSystemMail = async () => {
    setMailSending(true);
    try {
      const res = await adminApi.sendSystemMail(mailForm);
      showToast('ok', `📬 系统福利邮件已成功投递至 ${res.recipientCount} 位弈士的邮箱！`);
    } catch (err) {
      showToast('err', (err as Error).message);
    } finally {
      setMailSending(false);
    }
  };

  const handleSaveLiveOps = async () => {
    setLiveOpsSaving(true);
    try {
      const { config } = await adminApi.updateLiveOpsConfig({
        announcementEnabled: liveOpsDraft.announcementEnabled,
        announcementText: liveOpsDraft.announcementText,
        maintenanceMode: liveOpsDraft.maintenanceMode,
        maintenanceMessage: liveOpsDraft.maintenanceMessage,
        allowBoardCameraOrbit: liveOpsDraft.allowBoardCameraOrbit,
        keepCombatCorpses: liveOpsDraft.keepCombatCorpses,
        seasonTitle: liveOpsDraft.seasonTitle,
        patchVersion: liveOpsDraft.patchVersion,
      });
      setLiveOpsDraft(config);
      showToast('ok', '📢 运营公告与服务器配置已实时下发至全服客户端！');
    } catch (err) {
      showToast('err', (err as Error).message);
    } finally {
      setLiveOpsSaving(false);
    }
  };

  useEffect(() => {
    if (!operator) return;
    if (activeTab === 'overview') void loadOverview();
    else if (activeTab === 'analytics') void loadAnalytics();
    else if (activeTab === 'users') void loadUsers();
    else if (activeTab === 'matches') void loadMatches();
    else if (activeTab === 'audit') void loadAuditLogs();
    else if (activeTab === 'liveops') void loadLiveOps();
  }, [operator, activeTab, loadOverview, loadAnalytics, loadUsers, loadMatches, loadAuditLogs, loadLiveOps]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    setLoginBusy(true);
    try {
      const { profile } = await adminApi.login(loginUser, loginPwd);
      setOperator(profile);
    } catch (err) {
      setLoginErr((err as Error).message);
    } finally {
      setLoginBusy(false);
    }
  };

  const openEditDrawer = (u: AdminUserItem) => {
    setEditingUser(u);
    setEditDraft({
      displayName: u.displayName,
      email: u.email,
      phone: u.phone || '',
      role: u.role,
      status: u.status,
      banReason: u.banReason || '',
      elo: u.elo,
      gems: u.gems,
      goldCoins: u.goldCoins,
      newPassword: '',
    });
  };

  const handleSaveUser = async () => {
    if (!editingUser || !editDraft) return;
    try {
      await adminApi.updateUser(editingUser.id, {
        displayName: editDraft.displayName,
        email: editDraft.email,
        phone: editDraft.phone,
        role: editDraft.role,
        status: editDraft.status,
        banReason: editDraft.banReason,
        elo: editDraft.elo,
        gems: editDraft.gems,
        goldCoins: editDraft.goldCoins,
      });
      if (editDraft.newPassword.trim().length >= 6) {
        await adminApi.resetUserPassword(editingUser.id, editDraft.newPassword.trim());
      }
      showToast('ok', `已成功更新玩家 ${editDraft.displayName} 的档案数据`);
      setEditingUser(null);
      setEditDraft(null);
      void loadUsers();
      void loadOverview();
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  };

  const handleQuickToggleBan = async (u: AdminUserItem) => {
    const nextStatus: AdminAccountStatus = u.status === 'banned' ? 'active' : 'banned';
    try {
      await adminApi.updateUser(u.id, {
        status: nextStatus,
        banReason: nextStatus === 'banned' ? '后台巡检违规封禁' : '',
      });
      showToast('ok', nextStatus === 'banned' ? `已封禁账号 @${u.username}` : `已解除账号 @${u.username} 的封禁`);
      void loadUsers();
      void loadOverview();
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  };

  const handleDeleteUser = async (u: AdminUserItem) => {
    if (!window.confirm(`确定要永久删除账号「${u.displayName} (@${u.username})」吗？此操作不可撤销！`)) return;
    try {
      await adminApi.deleteUser(u.id);
      showToast('ok', `已永久删除账号 @${u.username}`);
      if (editingUser?.id === u.id) setEditingUser(null);
      void loadUsers();
      void loadOverview();
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.createUser(createForm);
      showToast('ok', `已创建新账号 @${createForm.username}`);
      setCreateOpen(false);
      setCreateForm({ username: '', displayName: '', email: '', password: '', role: 'player', elo: 1200, gems: 1280 });
      void loadUsers();
      void loadOverview();
    } catch (err) {
      showToast('err', (err as Error).message);
    }
  };

  const handleExportCsv = () => {
    const header = ['UID', '用户名', '昵称', '邮箱', '角色', '状态', '段位', 'Elo', '对局数', '吃鸡数', '星钻', '星币', '最后登录'];
    const rows = users.map((u) => [
      u.id,
      u.username,
      u.displayName,
      u.email,
      u.role,
      u.status,
      `${u.rank.tierName}${u.rank.division}`,
      u.elo,
      u.gamesPlayed,
      u.wins,
      u.gems,
      u.goldCoins,
      u.lastLoginAt,
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jinbubu_users_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('ok', `已导出 ${users.length} 条玩家数据至 CSV`);
  };

  if (checkingAuth) {
    return <div className="adm-loading-full">正在验证 LiveOps 管理员凭证…</div>;
  }

  // === ENTERPRISE ADMIN SIGN-IN GATE ===
  if (!operator) {
    return (
      <div className="adm-login-shell">
        <div className="adm-login-card">
          <div className="adm-login-brand">
            <GoldenSpatulaLogoSvg size={46} />
            <div>
              <h1>金卜卜 · 星穹弈境</h1>
              <span>GAME LIVEOPS & GM CONSOLE</span>
            </div>
          </div>

          <form className="adm-login-form" onSubmit={(e) => void handleAdminLogin(e)}>
            {loginErr && <div className="adm-err-banner">⚠️ {loginErr}</div>}
            <label>
              <span>管理员账号 / 邮箱</span>
              <input value={loginUser} onChange={(e) => setLoginUser(e.target.value)} required />
            </label>
            <label>
              <span>安全口令</span>
              <input type="password" value={loginPwd} onChange={(e) => setLoginPwd(e.target.value)} required />
            </label>
            <button type="submit" className="adm-btn-primary" disabled={loginBusy}>
              {loginBusy ? '正在校验 RBAC 权限…' : '🛡️ 安全登录运营后台'}
            </button>
          </form>

          <div className="adm-login-foot">
            <a href="/" className="adm-back-game">← 返回《金卜卜 · 星穹弈境》游戏首页</a>
          </div>
        </div>
      </div>
    );
  }

  const maxTierCount = Math.max(1, ...(overview?.tierDistribution.map((t) => t.count) ?? [1]));

  return (
    <div className="adm-shell">
      {toast && <div className={`adm-toast ${toast.kind}`}>{toast.text}</div>}

      {/* LEFT ENTERPRISE SIDEBAR */}
      <aside className="adm-sidebar">
        <div className="adm-side-brand">
          <GoldenSpatulaLogoSvg size={36} />
          <div>
            <strong>金卜卜 LiveOps</strong>
            <span>星穹弈境运营中台</span>
          </div>
        </div>

        <nav className="adm-nav">
          <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => setActiveTab('overview')}>
            <span>📊</span> 运营数据总览
          </button>
          <button className={activeTab === 'cashier' ? 'active' : ''} onClick={() => setActiveTab('cashier')}>
            <span>💳</span> 收银与 TRC20 钱包池
          </button>
          <button className={activeTab === 'events_welfare' ? 'active' : ''} onClick={() => setActiveTab('events_welfare')}>
            <span>🎁</span> 活动 / CDK / 福利邮件
          </button>
          <button className={activeTab === 'mechanics_season' ? 'active' : ''} onClick={() => setActiveTab('mechanics_season')}>
            <span>⚙️</span> 机制概率与赛季管理
          </button>
          <button className={activeTab === 'analytics' ? 'active' : ''} onClick={() => setActiveTab('analytics')}>
            <span>📈</span> 大数据平衡分析
          </button>
          <button className={activeTab === 'users' ? 'active' : ''} onClick={() => setActiveTab('users')}>
            <span>👥</span> 用户管理系统
          </button>
          <button className={activeTab === 'matches' ? 'active' : ''} onClick={() => setActiveTab('matches')}>
            <span>⚔️</span> 对局数据监控
          </button>
          <button className={activeTab === 'audit' ? 'active' : ''} onClick={() => setActiveTab('audit')}>
            <span>🛡️</span> 安全审计日志
          </button>
          <button className={activeTab === 'liveops' ? 'active' : ''} onClick={() => setActiveTab('liveops')}>
            <span>📢</span> 运营公告与异常监控
            {clientErrors.length > 0 && (
              <span
                style={{
                  marginLeft: 6,
                  padding: '1px 6px',
                  borderRadius: 999,
                  background: '#ef4444',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                {clientErrors.length}
              </span>
            )}
          </button>
        </nav>

        <div className="adm-side-footer">
          <a className="adm-client-link" href="/">🎮 返回游戏客户端</a>
          <div className="adm-operator-box">
            <div className="adm-op-name">{operator.displayName}</div>
            <div className="adm-op-role">
              <span className={`adm-role-tag role-${operator.role}`}>
                {operator.role === 'admin' ? '超级管理员' : '运营 GM'}
              </span>
              <button
                className="adm-logout-btn"
                onClick={() => {
                  setStoredAdminToken('');
                  setOperator(null);
                }}
              >
                登出
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="adm-main">
        <header className="adm-topbar">
          <div>
            <h2>
              {activeTab === 'overview'
                ? '运营数据总览 · LiveOps Telemetry'
                : activeTab === 'cashier'
                  ? 'TRC20 USDT 自动收银与多钱包池管理'
                  : activeTab === 'events_welfare'
                    ? '活动管理、CDK 兑换码、福利邮件与玩家资产调账'
                    : activeTab === 'mechanics_season'
                      ? '抽卡机制概率热调与赛季归档软重置'
                      : activeTab === 'analytics'
                        ? '全服大数据平衡性分析 · Game Balance BI'
                        : activeTab === 'users'
                          ? `用户管理系统 · 共 ${usersTotal} 位弈士`
                          : activeTab === 'matches'
                            ? '全服排位对局数据监控'
                            : activeTab === 'liveops'
                              ? '全服运营公告、赛季版本与停机维护控制'
                              : '安全与 GM 操作审计日志'}
            </h2>
          </div>
          <div className="adm-topbar-right">
            {overview?.serverInfo && (
              <span className="adm-srv-pill">
                <i className="adm-dot-live" />
                权威服在线 · 内存 {overview.serverInfo.memoryMb} MB · 运行 {overview.serverInfo.uptimeSec}s
              </span>
            )}
            <button
              className="adm-btn-ghost"
              onClick={() => {
                if (activeTab === 'overview') void loadOverview();
                else if (activeTab === 'users') void loadUsers();
                else if (activeTab === 'matches') void loadMatches();
                else void loadAuditLogs();
                showToast('ok', '已刷新最新实时数据');
              }}
            >
              🔄 刷新数据
            </button>
          </div>
        </header>

        {/* === TAB 1: OVERVIEW DASHBOARD === */}
        {activeTab === 'overview' && overview && (
          <div className="adm-content">
            <div className="adm-kpi-grid">
              <div className="adm-kpi-card">
                <span>总用户数 (注册 {overview.kpis.registeredUsers})</span>
                <strong>{overview.kpis.totalUsers}</strong>
              </div>
              <div className="adm-kpi-card accent-cyan">
                <span>24h 活跃用户 (DAU)</span>
                <strong>{overview.kpis.dau24h}</strong>
              </div>
              <div className="adm-kpi-card accent-gold">
                <span>累计排位对局</span>
                <strong>{overview.kpis.totalMatches}</strong>
              </div>
              <div className="adm-kpi-card accent-purple">
                <span>全服平均 Elo</span>
                <strong>{overview.kpis.avgElo}</strong>
              </div>
              <div className="adm-kpi-card accent-emerald">
                <span>全服星钻存量</span>
                <strong>{overview.kpis.totalGems.toLocaleString()}</strong>
              </div>
              <div className="adm-kpi-card accent-rose">
                <span>封禁 / 禁言管控</span>
                <strong>
                  {overview.kpis.bannedCount} / {overview.kpis.mutedCount}
                </strong>
              </div>
            </div>

            <div className="adm-charts-row">
              {/* 10-Tier Rank Distribution Bar Chart */}
              <section className="adm-panel">
                <div className="adm-panel-title">🏆 全服 10 段位玩家分布（黑铁 → 最强王者）</div>
                <div className="adm-bar-chart">
                  {overview.tierDistribution.map((t) => {
                    const pct = Math.max(6, Math.round((t.count / maxTierCount) * 100));
                    return (
                      <div key={t.tierId} className="adm-bar-col">
                        <span className="adm-bar-val">{t.count}</span>
                        <div className="adm-bar-track">
                          <div className="adm-bar-fill" style={{ height: `${pct}%`, background: t.color }} />
                        </div>
                        <span className="adm-bar-lbl">{t.tierName}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 7-Day Registration & Match Trend */}
              <section className="adm-panel">
                <div className="adm-panel-title">📈 近 7 日新增账号与排位对局趋势</div>
                <div className="adm-trend-grid">
                  {overview.trend7d.map((d) => (
                    <div key={d.date} className="adm-trend-day">
                      <div className="adm-trend-bars">
                        <span
                          className="tb-users"
                          style={{ height: `${Math.min(100, 12 + d.newUsers * 22)}%` }}
                          title={`新增 ${d.newUsers} 人`}
                        />
                        <span
                          className="tb-matches"
                          style={{ height: `${Math.min(100, 12 + d.matches * 16)}%` }}
                          title={`对局 ${d.matches} 场`}
                        />
                      </div>
                      <div className="adm-trend-lbl">{d.label}</div>
                      <div className="adm-trend-sub">
                        +{d.newUsers} / {d.matches}局
                      </div>
                    </div>
                  ))}
                </div>
                <div className="adm-legend">
                  <span><i className="lg-c" /> 新增注册</span>
                  <span><i className="lg-g" /> 排位对局</span>
                </div>
              </section>
            </div>

            <div className="adm-charts-row">
              <section className="adm-panel">
                <div className="adm-panel-title">⚔️ 最新排位对局战报</div>
                <div className="adm-mini-list">
                  {overview.recentMatches.slice(0, 6).map((m) => (
                    <div key={m.id} className="adm-mini-item">
                      <span className={`adm-place p-${Math.min(m.placement, 5)}`}>#{m.placement}</span>
                      <strong>{m.playerName}</strong>
                      <span className={m.eloDelta >= 0 ? 'txt-pos' : 'txt-neg'}>
                        {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta} Elo
                      </span>
                      <span className="adm-muted">{formatTime(m.playedAt)}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="adm-panel">
                <div className="adm-panel-title">🛡️ 最新安全与 GM 审计动态</div>
                <div className="adm-mini-list">
                  {overview.recentAudits.slice(0, 6).map((a) => (
                    <div key={a.id} className="adm-mini-item">
                      <span className="adm-action-chip">{a.action}</span>
                      <span className="adm-mini-detail">{a.detail}</span>
                      <span className="adm-muted">{formatTime(a.timestamp)}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* === TAB 1.5: ENTERPRISE BIG-DATA BALANCE ANALYTICS BI === */}
        {activeTab === 'cashier' && <AdminCashierPanel />}
        {activeTab === 'events_welfare' && <AdminEventsWelfarePanel />}
        {activeTab === 'mechanics_season' && <AdminMechanicsSeasonPanel />}
        {activeTab === 'analytics' && (
          <AnalyticsBiPanel
            data={analyticsData}
            costFilter={analyticsCostFilter}
            onChangeCostFilter={(c) => {
              setAnalyticsCostFilter(c);
              void loadAnalytics(c);
            }}
            onRefresh={() => void loadAnalytics(analyticsCostFilter)}
            onToast={showToast}
          />
        )}

        {/* === TAB 2: ENTERPRISE USER MANAGEMENT === */}
        {activeTab === 'users' && (
          <div className="adm-content">
            <div className="adm-toolbar">
              <input
                className="adm-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索 UID / 用户名 / 昵称 / 安全邮箱…"
              />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">全部状态</option>
                <option value="active">正常活跃</option>
                <option value="muted">禁言中</option>
                <option value="banned">已封禁</option>
              </select>
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="all">全部角色</option>
                <option value="player">普通玩家</option>
                <option value="gm">运营 GM</option>
                <option value="admin">超级管理员</option>
              </select>
              <button className="adm-btn-ghost" onClick={handleExportCsv}>⬇ 导出 CSV</button>
              <button className="adm-btn-primary" onClick={() => setCreateOpen(true)}>+ 新建账号</button>
            </div>

            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>玩家档案 / UID</th>
                    <th>角色</th>
                    <th>段位 / Elo</th>
                    <th>战绩 (场 / 吃鸡 / 前四)</th>
                    <th>资产 (星钻 / 星币)</th>
                    <th>状态</th>
                    <th>最近登录 / IP</th>
                    <th>GM 管控操作</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className="adm-user-cell">
                          <span className="adm-user-dot" style={{ background: u.avatarColor }} />
                          <div>
                            <div className="adm-u-name">
                              {u.displayName} {u.isGuest && <em className="adm-guest-tag">游客</em>}
                            </div>
                            <div className="adm-u-sub">
                              @{u.username} · {u.email}{u.phone ? ` · 📱${u.phone}` : ''}
                            </div>
                            <div className="adm-u-id">{u.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`adm-role-tag role-${u.role}`}>
                          {u.role === 'admin' ? '超管' : u.role === 'gm' ? 'GM' : '玩家'}
                        </span>
                      </td>
                      <td>
                        <div style={{ color: u.rank.color, fontWeight: 800 }}>
                          {u.rank.icon} {u.rank.tierName} {u.rank.division}
                        </div>
                        <div className="adm-u-sub">Elo {u.elo}</div>
                      </td>
                      <td>
                        <div>
                          {u.gamesPlayed} 场 · <strong className="txt-gold">{u.wins} 吃鸡</strong> · {u.top4} 前四
                        </div>
                        <div className="adm-u-sub">
                          吃鸡率 {u.gamesPlayed > 0 ? `${Math.round((u.wins / u.gamesPlayed) * 100)}%` : '0%'}
                        </div>
                      </td>
                      <td>
                        <div>💎 {u.gems.toLocaleString()}</div>
                        <div className="adm-u-sub">🪙 {u.goldCoins.toLocaleString()}</div>
                      </td>
                      <td>
                        <span className={`adm-status-pill st-${u.status}`}>
                          {u.status === 'active' ? '正常' : u.status === 'muted' ? '禁言' : '封禁'}
                        </span>
                      </td>
                      <td>
                        <div>{formatTime(u.lastLoginAt)}</div>
                        <div className="adm-u-sub">{u.lastLoginIp || '127.0.0.1'}</div>
                      </td>
                      <td>
                        <div className="adm-row-actions">
                          <button className="adm-act-btn" onClick={() => openEditDrawer(u)}>
                            编辑
                          </button>
                          <button
                            className={`adm-act-btn ${u.status === 'banned' ? 'ok' : 'warn'}`}
                            onClick={() => void handleQuickToggleBan(u)}
                          >
                            {u.status === 'banned' ? '解封' : '封禁'}
                          </button>
                          {operator.role === 'admin' && u.id !== operator.id && (
                            <button className="adm-act-btn danger" onClick={() => void handleDeleteUser(u)}>
                              删除
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* === TAB 3: MATCH TELEMETRY === */}
        {activeTab === 'matches' && (
          <div className="adm-content">
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>对局 ID</th>
                    <th>玩家</th>
                    <th>名次</th>
                    <th>Elo 变动</th>
                    <th>最终吃鸡/结算阵容</th>
                    <th>结算时间</th>
                  </tr>
                </thead>
                <tbody>
                  {matches.map((m) => (
                    <tr key={m.id}>
                      <td className="adm-mono">{m.id}</td>
                      <td><strong>{m.playerName}</strong></td>
                      <td><span className={`adm-place p-${Math.min(m.placement, 5)}`}>第 {m.placement} 名</span></td>
                      <td>
                        {m.eloBefore} → <strong>{m.eloAfter}</strong>{' '}
                        <span className={m.eloDelta >= 0 ? 'txt-pos' : 'txt-neg'}>
                          ({m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta})
                        </span>
                      </td>
                      <td>
                        <div className="adm-comp-chips">
                          {m.topComp.map((h, i) => (
                            <span key={i}>{h}</span>
                          ))}
                        </div>
                      </td>
                      <td className="adm-muted">{formatTime(m.playedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* === TAB 4: SECURITY AUDIT LOGS === */}
        {activeTab === 'audit' && (
          <div className="adm-content">
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>事件类型</th>
                    <th>操作人</th>
                    <th>目标对象</th>
                    <th>详细审计记录</th>
                    <th>来源 IP</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="adm-muted">{formatTime(log.timestamp)}</td>
                      <td><span className="adm-action-chip">{log.action}</span></td>
                      <td><strong>{log.actorName}</strong></td>
                      <td>{log.targetName || '-'}</td>
                      <td>{log.detail}</td>
                      <td className="adm-mono">{log.ip || '127.0.0.1'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* === TAB 5: LIVEOPS ANNOUNCEMENT & MAINTENANCE CONSOLE === */}
        {activeTab === 'liveops' && (
          <div className="adm-content">
            <section className="adm-panel" style={{ maxWidth: 820 }}>
              <div className="adm-panel-title">📢 全服大厅公告栏与停机维护热更新</div>
              <div className="adm-form-grid" style={{ marginTop: 14 }}>
                <label>
                  <span>当前赛季名称</span>
                  <input
                    value={liveOpsDraft.seasonTitle}
                    onChange={(e) => setLiveOpsDraft({ ...liveOpsDraft, seasonTitle: e.target.value })}
                  />
                </label>
                <label>
                  <span>客户端版本号标签</span>
                  <input
                    value={liveOpsDraft.patchVersion}
                    onChange={(e) => setLiveOpsDraft({ ...liveOpsDraft, patchVersion: e.target.value })}
                  />
                </label>
              </div>

              <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={liveOpsDraft.announcementEnabled}
                    onChange={(e) =>
                      setLiveOpsDraft({ ...liveOpsDraft, announcementEnabled: e.target.checked })
                    }
                  />
                  <strong>启用大厅顶部滚动公告栏</strong>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 12, color: '#9ab4cf' }}>全服公告内容（最多 240 字，实时推送至所有大厅玩家）</span>
                  <textarea
                    rows={3}
                    value={liveOpsDraft.announcementText}
                    onChange={(e) => setLiveOpsDraft({ ...liveOpsDraft, announcementText: e.target.value })}
                    style={{
                      background: 'rgba(6, 14, 28, 0.88)',
                      border: '1px solid rgba(110, 155, 200, 0.3)',
                      borderRadius: 10,
                      padding: 10,
                      color: '#eef6ff',
                      fontSize: 13,
                    }}
                  />
                </label>

                <hr style={{ borderColor: 'rgba(120, 160, 210, 0.16)', width: '100%' }} />

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', color: '#8ee4ff' }}>
                  <input
                    type="checkbox"
                    checked={liveOpsDraft.allowBoardCameraOrbit}
                    onChange={(e) =>
                      setLiveOpsDraft({ ...liveOpsDraft, allowBoardCameraOrbit: e.target.checked })
                    }
                  />
                  <strong>
                    🎥 允许玩家在棋盘内左右 3D 平移与旋转镜头（默认关闭；关闭后仅支持滚轮/双指拉近与拉远棋盘）
                  </strong>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', color: '#a8f0c6' }}>
                  <input
                    type="checkbox"
                    checked={liveOpsDraft.keepCombatCorpses}
                    onChange={(e) =>
                      setLiveOpsDraft({ ...liveOpsDraft, keepCombatCorpses: e.target.checked })
                    }
                  />
                  <strong>
                    💀 战斗中保留阵亡英雄尸体（默认关闭；关闭后英雄阵亡倒地 2 秒内平滑消失，大幅降低后期 WebGL 渲染负载）
                  </strong>
                </label>

                <hr style={{ borderColor: 'rgba(120, 160, 210, 0.16)', width: '100%' }} />

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', color: '#ff9090' }}>
                  <input
                    type="checkbox"
                    checked={liveOpsDraft.maintenanceMode}
                    onChange={(e) =>
                      setLiveOpsDraft({ ...liveOpsDraft, maintenanceMode: e.target.checked })
                    }
                  />
                  <strong>🛠️ 开启全服停机维护模式（普通玩家大厅将显示维护阻断页，管理员不受影响）</strong>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 12, color: '#9ab4cf' }}>维护提示文案</span>
                  <input
                    value={liveOpsDraft.maintenanceMessage}
                    onChange={(e) => setLiveOpsDraft({ ...liveOpsDraft, maintenanceMessage: e.target.value })}
                    style={{
                      background: 'rgba(6, 14, 28, 0.88)',
                      border: '1px solid rgba(110, 155, 200, 0.3)',
                      borderRadius: 10,
                      padding: '10px 12px',
                      color: '#eef6ff',
                    }}
                  />
                </label>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                  <span className="adm-muted">上次下发时间：{formatTime(liveOpsDraft.updatedAt)}</span>
                  <button
                    className="adm-btn-primary"
                    disabled={liveOpsSaving}
                    onClick={() => void handleSaveLiveOps()}
                  >
                    {liveOpsSaving ? '正在下发…' : '💾 保存并实时下发全服'}
                  </button>
                </div>
              </div>
            </section>

            {/* GM System Mail & Compensation Broadcaster */}
            <section className="adm-panel" style={{ maxWidth: 820, marginTop: 18 }}>
              <div className="adm-panel-title">📬 全服 / 定向系统邮件与福利补偿发放台</div>
              <div className="adm-form-grid" style={{ marginTop: 14 }}>
                <label>
                  <span>收件范围（填 all 为全服，或填用户名 / UID）</span>
                  <input
                    value={mailForm.targetAccountId}
                    onChange={(e) => setMailForm({ ...mailForm, targetAccountId: e.target.value })}
                  />
                </label>
                <label>
                  <span>邮件标题</span>
                  <input
                    value={mailForm.title}
                    onChange={(e) => setMailForm({ ...mailForm, title: e.target.value })}
                  />
                </label>
                <label>
                  <span>附赠星钻 💎</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={mailForm.rewardGems}
                    onChange={(e) => setMailForm({ ...mailForm, rewardGems: Number(e.target.value) })}
                  />
                </label>
                <label>
                  <span>附赠星币 🪙</span>
                  <input
                    type="number"
                    min={0}
                    max={500000}
                    value={mailForm.rewardGold}
                    onChange={(e) => setMailForm({ ...mailForm, rewardGold: Number(e.target.value) })}
                  />
                </label>
              </div>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 12 }}>
                <span style={{ fontSize: 12, color: '#9ab4cf' }}>邮件正文说明</span>
                <textarea
                  rows={2}
                  value={mailForm.body}
                  onChange={(e) => setMailForm({ ...mailForm, body: e.target.value })}
                  style={{
                    background: 'rgba(6, 14, 28, 0.88)',
                    border: '1px solid rgba(110, 155, 200, 0.3)',
                    borderRadius: 10,
                    padding: 10,
                    color: '#eef6ff',
                    fontSize: 13,
                  }}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                <button
                  className="adm-btn-primary"
                  disabled={mailSending}
                  onClick={() => void handleSendSystemMail()}
                >
                  {mailSending ? '发放中…' : '📬 立即投递奖励邮件'}
                </button>
              </div>
            </section>

            {/* Live Client Error & Screenshot Telemetry Feed (APM / Crash Reporter with Auto-GC) */}
            <section className="adm-panel" style={{ maxWidth: 940, marginTop: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div className="adm-panel-title" style={{ margin: 0 }}>
                  🚨 云端异常监控与截屏中心（{clientErrors.length} / {telemetryStats?.maxReports ?? 100} 条）
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#9ab6d8' }}>
                  {telemetryStats && (
                    <span>
                      💾 截图占用 {(telemetryStats.diskUsedBytes / 1024 / 1024).toFixed(2)} /{' '}
                      {(telemetryStats.maxDiskBytes / 1024 / 1024).toFixed(0)} MB · 自动回收（{telemetryStats.retentionDays}天 / 100条上限）
                    </span>
                  )}
                  <button className="adm-btn-ghost" onClick={() => void loadLiveOps()}>
                    🔄 刷新
                  </button>
                  {clientErrors.length > 0 && (
                    <button
                      className="adm-btn-ghost"
                      onClick={() => {
                        if (!window.confirm('确认清空全部已收集的异常记录与截图？')) return;
                        void adminApi.clearClientErrors().then(() => {
                          showToast('ok', '已清空异常记录并释放磁盘空间');
                          void loadLiveOps();
                        });
                      }}
                    >
                      🗑️ 清空全部
                    </button>
                  )}
                </div>
              </div>
              {clientErrors.length === 0 ? (
                <div className="adm-muted" style={{ padding: '14px 4px' }}>
                  ✅ 当前线上客户端 0 报错，运行状态极佳！
                </div>
              ) : (
                <div className="adm-mini-list" style={{ marginTop: 10 }}>
                  {clientErrors.slice(0, 30).map((er) => (
                    <div key={er.id} className="adm-mini-item" style={{ alignItems: 'center', gap: 8 }}>
                      <span className="adm-action-chip">{formatTime(er.lastSeenAt || er.timestamp)}</span>
                      <span className="adm-action-chip" style={{ background: er.kind === 'manual' ? 'rgba(56,189,248,0.22)' : 'rgba(248,113,113,0.2)' }}>
                        {er.kind || 'error'}{(er.occurrences ?? 1) > 1 ? ` ×${er.occurrences}` : ''}
                      </span>
                      <span className="adm-mini-detail" title={er.stack || er.url} style={{ flex: 1 }}>
                        {er.message}
                        {(er.playerName || er.roundLabel) && (
                          <em style={{ marginLeft: 8, opacity: 0.72, fontStyle: 'normal', fontSize: 11 }}>
                            [{er.playerName || '游客'} · {er.roundLabel || '-'} · {er.phase || '-'}]
                          </em>
                        )}
                      </span>
                      {er.screenshotFile && (
                        <button
                          className="adm-btn-ghost"
                          style={{ padding: '3px 8px', fontSize: 12 }}
                          onClick={() => {
                            void adminApi
                              .fetchTelemetryShotBlobUrl(er.screenshotFile!)
                              .then((url) => setPreviewShot({ title: er.message, url, stack: er.stack }))
                              .catch((e) => showToast('err', (e as Error).message));
                          }}
                        >
                          📷 截图 ({Math.round((er.screenshotBytes ?? 0) / 1024)}KB)
                        </button>
                      )}
                      <button
                        className="adm-btn-ghost"
                        style={{ padding: '3px 7px', fontSize: 12 }}
                        onClick={() => {
                          void adminApi.deleteClientError(er.id).then(() => void loadLiveOps());
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {previewShot && (
                <div
                  className="adm-drawer-backdrop"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999 }}
                  onClick={() => {
                    URL.revokeObjectURL(previewShot.url);
                    setPreviewShot(null);
                  }}
                >
                  <div
                    style={{
                      background: '#0d1b33',
                      border: '1px solid rgba(255,214,102,0.45)',
                      borderRadius: 14,
                      padding: 18,
                      maxWidth: 620,
                      width: '92vw',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                      <strong style={{ color: '#ffe599' }}>📷 异常现场截图</strong>
                      <button
                        className="adm-btn-ghost"
                        onClick={() => {
                          URL.revokeObjectURL(previewShot.url);
                          setPreviewShot(null);
                        }}
                      >
                        关闭 ✕
                      </button>
                    </div>
                    <div style={{ fontSize: 13, color: '#dbeafe', marginBottom: 10 }}>{previewShot.title}</div>
                    <img
                      src={previewShot.url}
                      alt="crash screenshot"
                      style={{ width: '100%', borderRadius: 10, border: '1px solid rgba(255,255,255,0.14)' }}
                    />
                    {previewShot.stack && (
                      <pre
                        style={{
                          marginTop: 10,
                          maxHeight: 160,
                          overflow: 'auto',
                          fontSize: 11,
                          background: 'rgba(0,0,0,0.45)',
                          padding: 10,
                          borderRadius: 8,
                          color: '#fca5a5',
                        }}
                      >
                        {previewShot.stack}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* === SLIDE-OVER GM USER EDIT DRAWER === */}
      {editingUser && editDraft && (
        <div className="adm-drawer-backdrop" onClick={() => setEditingUser(null)}>
          <div className="adm-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="adm-drawer-head">
              <div>
                <h3>玩家档案与 GM 调控 · {editingUser.displayName}</h3>
                <span>@{editingUser.username} · {editingUser.id}</span>
              </div>
              <button className="adm-btn-ghost" onClick={() => setEditingUser(null)}>✕</button>
            </div>

            <div className="adm-drawer-body">
              <div className="adm-form-grid">
                <label>
                  <span>游戏昵称</span>
                  <input
                    value={editDraft.displayName}
                    onChange={(e) => setEditDraft({ ...editDraft, displayName: e.target.value })}
                  />
                </label>
                <label>
                  <span>安全邮箱</span>
                  <input
                    value={editDraft.email}
                    onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })}
                  />
                </label>
                <label>
                  <span>绑定手机号（短信预留）</span>
                  <input
                    value={editDraft.phone}
                    placeholder="未绑定"
                    onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })}
                  />
                </label>
                <label>
                  <span>权限角色</span>
                  <select
                    value={editDraft.role}
                    disabled={operator.role !== 'admin'}
                    onChange={(e) => setEditDraft({ ...editDraft, role: e.target.value as AdminUserRole })}
                  >
                    <option value="player">普通玩家 (player)</option>
                    <option value="gm">运营 GM (gm)</option>
                    <option value="admin">超级管理员 (admin)</option>
                  </select>
                </label>
                <label>
                  <span>账号状态</span>
                  <select
                    value={editDraft.status}
                    onChange={(e) => setEditDraft({ ...editDraft, status: e.target.value as AdminAccountStatus })}
                  >
                    <option value="active">正常 (active)</option>
                    <option value="muted">禁言 (muted)</option>
                    <option value="banned">封禁 (banned)</option>
                  </select>
                </label>
                <label>
                  <span>
                    排位 Elo（当前：{eloToRank(editDraft.elo).tierName} {eloToRank(editDraft.elo).division}）
                  </span>
                  <input
                    type="number"
                    value={editDraft.elo}
                    onChange={(e) => setEditDraft({ ...editDraft, elo: Number(e.target.value) })}
                  />
                </label>
                <label>
                  <span>星钻 (Gems)</span>
                  <input
                    type="number"
                    value={editDraft.gems}
                    onChange={(e) => setEditDraft({ ...editDraft, gems: Number(e.target.value) })}
                  />
                </label>
                <label>
                  <span>星币 (Gold Coins)</span>
                  <input
                    type="number"
                    value={editDraft.goldCoins}
                    onChange={(e) => setEditDraft({ ...editDraft, goldCoins: Number(e.target.value) })}
                  />
                </label>
                <label>
                  <span>强制重置登录密码（留空不修改）</span>
                  <input
                    type="password"
                    placeholder="输入 6 位以上新密码"
                    value={editDraft.newPassword}
                    onChange={(e) => setEditDraft({ ...editDraft, newPassword: e.target.value })}
                  />
                </label>
              </div>

              {editDraft.status === 'banned' && (
                <label className="adm-full-field">
                  <span>封禁原因（玩家登录时可见）</span>
                  <input
                    value={editDraft.banReason}
                    onChange={(e) => setEditDraft({ ...editDraft, banReason: e.target.value })}
                    placeholder="例如：使用第三方非法外挂脚本"
                  />
                </label>
              )}

              <div className="adm-drawer-section">
                <div className="adm-panel-title">近期排位历史 ({editingUser.history.length})</div>
                {editingUser.history.length === 0 ? (
                  <div className="adm-muted">暂无排位记录</div>
                ) : (
                  <div className="adm-mini-list">
                    {editingUser.history.slice(0, 6).map((h) => (
                      <div key={h.id} className="adm-mini-item">
                        <span className={`adm-place p-${Math.min(h.placement, 5)}`}>#{h.placement}</span>
                        <span>{h.topComp.join(' / ') || '标准排位'}</span>
                        <span className={h.eloDelta >= 0 ? 'txt-pos' : 'txt-neg'}>
                          {h.eloDelta >= 0 ? `+${h.eloDelta}` : h.eloDelta}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="adm-drawer-foot">
              <button className="adm-btn-ghost" onClick={() => setEditingUser(null)}>取消</button>
              <button className="adm-btn-primary" onClick={() => void handleSaveUser()}>💾 保存更改并写入审计</button>
            </div>
          </div>
        </div>
      )}

      {/* === CREATE NEW USER MODAL === */}
      {createOpen && (
        <div className="adm-drawer-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="adm-create-modal" onClick={(e) => e.stopPropagation()}>
            <h3>+ 创建新玩家 / 内部测试账号</h3>
            <form className="adm-form-grid" onSubmit={(e) => void handleCreateUser(e)}>
              <label>
                <span>用户名 *</span>
                <input
                  value={createForm.username}
                  onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                  required
                />
              </label>
              <label>
                <span>昵称 *</span>
                <input
                  value={createForm.displayName}
                  onChange={(e) => setCreateForm({ ...createForm, displayName: e.target.value })}
                  required
                />
              </label>
              <label>
                <span>安全邮箱 *</span>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  required
                />
              </label>
              <label>
                <span>初始密码（至少6位）*</span>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  required
                />
              </label>
              <label>
                <span>权限角色</span>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as AdminUserRole })}
                >
                  <option value="player">普通玩家</option>
                  <option value="gm">运营 GM</option>
                  {operator.role === 'admin' && <option value="admin">超级管理员</option>}
                </select>
              </label>
              <label>
                <span>初始 Elo</span>
                <input
                  type="number"
                  value={createForm.elo}
                  onChange={(e) => setCreateForm({ ...createForm, elo: Number(e.target.value) })}
                />
              </label>
              <div className="adm-modal-actions">
                <button type="button" className="adm-btn-ghost" onClick={() => setCreateOpen(false)}>取消</button>
                <button type="submit" className="adm-btn-primary">确认创建</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
