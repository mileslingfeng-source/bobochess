import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getStoredAdminToken } from './adminApi';
import { LITTLE_LEGENDS } from '../shared/data/littleLegends';

const API_BASE = typeof window !== 'undefined' ? window.location.origin : '';

async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredAdminToken();
  const resp = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = (await resp.json().catch(() => ({}))) as T & { error?: string };
  if (!resp.ok) throw new Error(data.error || `请求失败 (${resp.status})`);
  return data;
}

/* ==================== SHARED ENTERPRISE ADMIN PRIMITIVES ==================== */

function AdmPagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  return (
    <div className="adm-pagination">
      <span className="adm-pg-info">
        共 <strong>{total}</strong> 条记录 · 第 <strong>{safePage}</strong> / {totalPages} 页
      </span>
      <div className="adm-pg-controls">
        <select
          className="adm-pg-select"
          value={pageSize}
          onChange={(e) => {
            onPageSizeChange(Number(e.target.value));
            onPageChange(1);
          }}
        >
          <option value={10}>10 条/页</option>
          <option value={20}>20 条/页</option>
          <option value={50}>50 条/页</option>
        </select>
        <button type="button" className="adm-btn-sm" disabled={safePage <= 1} onClick={() => onPageChange(1)}>
          首页
        </button>
        <button type="button" className="adm-btn-sm" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)}>
          上一页
        </button>
        <button type="button" className="adm-btn-sm" disabled={safePage >= totalPages} onClick={() => onPageChange(safePage + 1)}>
          下一页
        </button>
        <button type="button" className="adm-btn-sm" disabled={safePage >= totalPages} onClick={() => onPageChange(totalPages)}>
          末页
        </button>
      </div>
    </div>
  );
}

interface ActionMenuItem {
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

function AdmActionMenu({ items }: { items: ActionMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div className="adm-action-menu" ref={wrapRef}>
      <button type="button" className="adm-btn-sm adm-menu-trigger" onClick={() => setOpen((v) => !v)}>
        操作 ▾
      </button>
      {open && (
        <div className="adm-menu-dropdown">
          {items.map((it, idx) => (
            <button
              key={idx}
              type="button"
              disabled={it.disabled}
              className={`adm-menu-item ${it.danger ? 'is-danger' : ''}`}
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AdmConfigModal({
  open,
  title,
  subtitle,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="adm-modal-backdrop" onClick={onClose}>
      <div className="adm-config-modal" onClick={(e) => e.stopPropagation()}>
        <div className="adm-cm-header">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="adm-cm-close" onClick={onClose} aria-label="关闭弹窗">
            ✕
          </button>
        </div>
        <div className="adm-cm-body">{children}</div>
        {footer && <div className="adm-cm-footer">{footer}</div>}
      </div>
    </div>
  );
}

/* ==================== 1. TRC20 CASHIER & WALLET POOL PANEL ==================== */

interface BillingOverviewDto {
  summary: {
    activeWalletCount: number;
    totalWalletCount: number;
    pendingOrdersCount: number;
    paidOrdersCount: number;
    unmatchedEventsCount: number;
    totalUsdt: number;
    todayUsdt: number;
    lastScanAt?: string;
    lastScanError?: string;
  };
  settings: {
    tronGridApiKey: string;
    tronGridBaseUrl: string;
    requireSolidityConfirm: boolean;
    scanIntervalSec: number;
  };
  wallets: Array<{
    id: string;
    address: string;
    label: string;
    enabled: boolean;
    totalReceivedUsdt: number;
    totalOrdersMatched: number;
    lastScannedAt?: string;
  }>;
  orders: Array<{
    id: string;
    accountId: string;
    playerName: string;
    walletAddress: string;
    exactUsdt: number;
    expectedVouchers: number;
    bonusVouchers: number;
    creditedVouchers?: number;
    status: string;
    txId?: string;
    createdAt: string;
    paidAt?: string;
  }>;
  events: Array<{
    id: string;
    txId: string;
    fromAddress: string;
    toAddress: string;
    usdtAmount: number;
    state: 'credited' | 'unmatched' | 'ignored';
    matchedOrderId?: string;
    note?: string;
    observedAt: string;
  }>;
  usdtToVouchersRate: number;
  firstTopUpDoubleEnabled: boolean;
}

export function AdminCashierPanel() {
  const [data, setData] = useState<BillingOverviewDto | null>(null);
  const [subTab, setSubTab] = useState<'orders' | 'wallets' | 'unmatched'>('orders');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Pagination & Search
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [reconcileEvent, setReconcileEvent] = useState<BillingOverviewDto['events'][number] | null>(null);
  const [reconcileAccountId, setReconcileAccountId] = useState('');

  // Form states
  const [newAddr, setNewAddr] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [rateDraft, setRateDraft] = useState('70');
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [solidityDraft, setSolidityDraft] = useState(true);
  const [firstDoubleDraft, setFirstDoubleDraft] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await adminFetch<BillingOverviewDto>('/api/admin/billing/overview');
      setData(res);
      setRateDraft(String(res.usdtToVouchersRate));
      setSolidityDraft(res.settings.requireSolidityConfirm);
      setFirstDoubleDraft(res.firstTopUpDoubleEnabled);
    } catch (err) {
      setMsg(`⚠️ ${(err as Error).message}`);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      await load();
    } catch (err) {
      setMsg(`⚠️ ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.orders ?? [];
    if (!q) return list;
    return list.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.playerName.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q),
    );
  }, [data?.orders, search]);

  const filteredWallets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.wallets ?? [];
    if (!q) return list;
    return list.filter((w) => w.address.toLowerCase().includes(q) || w.label.toLowerCase().includes(q));
  }, [data?.wallets, search]);

  const unmatchedEvents = useMemo(
    () => (data?.events ?? []).filter((e) => e.state === 'unmatched'),
    [data?.events],
  );

  const activeRowsCount =
    subTab === 'orders' ? filteredOrders.length : subTab === 'wallets' ? filteredWallets.length : unmatchedEvents.length;
  const pagedOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);
  const pagedWallets = filteredWallets.slice((page - 1) * pageSize, page * pageSize);
  const pagedEvents = unmatchedEvents.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="adm-section-stack">
      {msg && <div className="adm-info-banner">{msg}</div>}

      {/* Summary KPI Row */}
      {data && (
        <div className="adm-kpi-grid">
          <div className="adm-kpi-card">
            <span className="adm-kpi-label">累计实收 USDT</span>
            <strong className="adm-kpi-val is-green">{data.summary.totalUsdt.toFixed(3)}</strong>
            <span className="adm-kpi-sub">今日实收：{data.summary.todayUsdt.toFixed(3)} USDT</span>
          </div>
          <div className="adm-kpi-card">
            <span className="adm-kpi-label">活跃收款钱包池</span>
            <strong className="adm-kpi-val is-cyan">
              {data.summary.activeWalletCount} / {data.summary.totalWalletCount}
            </strong>
            <span className="adm-kpi-sub">Watch-Only 纯观察地址（零私钥风险）</span>
          </div>
          <div className="adm-kpi-card">
            <span className="adm-kpi-label">订单统计</span>
            <strong className="adm-kpi-val is-gold">
              已付 {data.summary.paidOrdersCount} · 待付 {data.summary.pendingOrdersCount}
            </strong>
            <span className="adm-kpi-sub">当前汇率：1 USDT = {data.usdtToVouchersRate} 星券</span>
          </div>
          <div className="adm-kpi-card">
            <span className="adm-kpi-label">链上未匹配工单</span>
            <strong className={`adm-kpi-val ${data.summary.unmatchedEventsCount > 0 ? 'is-red' : ''}`}>
              {data.summary.unmatchedEventsCount}
            </strong>
            <span className="adm-kpi-sub">
              上次扫链：{data.summary.lastScanAt ? data.summary.lastScanAt.slice(11, 19) : '待触发'}
            </span>
          </div>
        </div>
      )}

      {/* Unified Sub-Tabs + Action Toolbar */}
      <div className="adm-subtab-bar">
        <div className="adm-subtabs">
          <button
            type="button"
            className={subTab === 'orders' ? 'active' : ''}
            onClick={() => {
              setSubTab('orders');
              setPage(1);
            }}
          >
            📜 充值订单流水 ({data?.orders.length ?? 0})
          </button>
          <button
            type="button"
            className={subTab === 'wallets' ? 'active' : ''}
            onClick={() => {
              setSubTab('wallets');
              setPage(1);
            }}
          >
            🏦 TRC20 收款钱包池 ({data?.wallets.length ?? 0})
          </button>
          <button
            type="button"
            className={subTab === 'unmatched' ? 'active' : ''}
            onClick={() => {
              setSubTab('unmatched');
              setPage(1);
            }}
          >
            ⚠️ 未匹配链上工单 ({unmatchedEvents.length})
          </button>
        </div>
        <div className="adm-toolbar-actions">
          <input
            className="adm-search-input"
            placeholder={subTab === 'wallets' ? '搜索钱包地址 / 备注…' : '搜索订单号 / 玩家名…'}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <button type="button" className="adm-btn-secondary" onClick={() => setSettingsModalOpen(true)}>
            ⚙ 汇率与扫链配置
          </button>
          <button type="button" className="adm-btn-secondary" onClick={() => setWalletModalOpen(true)}>
            + 导入观察钱包
          </button>
          <button
            type="button"
            className="adm-btn-primary"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                const res = await adminFetch<{ scannedWallets: number; creditedOrders: number }>('/api/admin/billing/scan', {
                  method: 'POST',
                });
                setMsg(`✓ 扫链完成：扫描 ${res.scannedWallets} 个钱包，自动入账 ${res.creditedOrders} 笔订单`);
              })
            }
          >
            ⟳ 立即扫链查账
          </button>
        </div>
      </div>

      {/* Tab 1: Orders Table */}
      {subTab === 'orders' && (
        <div className="adm-card adm-table-card">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>订单号</th>
                  <th>玩家</th>
                  <th>精确应付 USDT</th>
                  <th>预计 / 实发星券</th>
                  <th>收款钱包</th>
                  <th>状态</th>
                  <th>创建时间</th>
                </tr>
              </thead>
              <tbody>
                {pagedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="adm-empty-cell">
                      暂无充值订单记录
                    </td>
                  </tr>
                ) : (
                  pagedOrders.map((o) => (
                    <tr key={o.id}>
                      <td><code>{o.id}</code></td>
                      <td><strong>{o.playerName}</strong></td>
                      <td className="adm-num-green">{o.exactUsdt.toFixed(3)} USDT</td>
                      <td className="adm-num-gold">{o.creditedVouchers ?? o.expectedVouchers + o.bonusVouchers} 星券</td>
                      <td><code>{o.walletAddress.slice(0, 8)}…{o.walletAddress.slice(-6)}</code></td>
                      <td>
                        <span className={`adm-status-pill st-${o.status}`}>
                          {o.status === 'paid' ? '已入账' : o.status === 'pending' ? '待付款' : o.status}
                        </span>
                      </td>
                      <td className="adm-muted-cell">{o.createdAt.slice(0, 19).replace('T', ' ')}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <AdmPagination
            page={page}
            pageSize={pageSize}
            total={activeRowsCount}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* Tab 2: Wallets Pool Table */}
      {subTab === 'wallets' && (
        <div className="adm-card adm-table-card">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>钱包备注</th>
                  <th>TRC20 收款地址</th>
                  <th>累计实收 USDT</th>
                  <th>已匹配订单</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedWallets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="adm-empty-cell">
                      暂无收款钱包地址，请点击右上角「+ 导入观察钱包」添加
                    </td>
                  </tr>
                ) : (
                  pagedWallets.map((w) => (
                    <tr key={w.id}>
                      <td><strong>{w.label}</strong></td>
                      <td><code>{w.address}</code></td>
                      <td className="adm-num-green">{w.totalReceivedUsdt.toFixed(3)} USDT</td>
                      <td>{w.totalOrdersMatched} 笔</td>
                      <td>
                        <span className={`adm-status-pill ${w.enabled ? 'st-paid' : 'st-disabled'}`}>
                          {w.enabled ? '启用中' : '已停用'}
                        </span>
                      </td>
                      <td>
                        <AdmActionMenu
                          items={[
                            {
                              label: w.enabled ? '停用此收款地址' : '启用此收款地址',
                              onClick: () =>
                                void act(async () => {
                                  await adminFetch(`/api/admin/billing/wallets/${w.id}/toggle`, {
                                    method: 'POST',
                                    body: JSON.stringify({ enabled: !w.enabled }),
                                  });
                                  setMsg(`✓ 钱包「${w.label}」状态已更新`);
                                }),
                            },
                            {
                              label: '复制钱包地址',
                              onClick: () => {
                                void navigator.clipboard?.writeText(w.address);
                                setMsg(`✓ 已复制地址：${w.address}`);
                              },
                            },
                            {
                              label: '删除钱包地址',
                              danger: true,
                              onClick: () => {
                                if (!window.confirm(`确定移除钱包「${w.label}」？`)) return;
                                void act(async () => {
                                  await adminFetch(`/api/admin/billing/wallets/${w.id}`, { method: 'DELETE' });
                                  setMsg(`✓ 已移除钱包「${w.label}」`);
                                });
                              },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <AdmPagination
            page={page}
            pageSize={pageSize}
            total={activeRowsCount}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* Tab 3: Unmatched On-Chain Events */}
      {subTab === 'unmatched' && (
        <div className="adm-card adm-table-card">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>链上交易哈希 (TxID)</th>
                  <th>实付金额</th>
                  <th>收款地址</th>
                  <th>原因备注</th>
                  <th>观测时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedEvents.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="adm-empty-cell">
                      当前无异常未匹配的链上转账记录
                    </td>
                  </tr>
                ) : (
                  pagedEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td><code>{ev.txId.slice(0, 14)}…</code></td>
                      <td className="adm-num-green">{ev.usdtAmount.toFixed(3)} USDT</td>
                      <td><code>{ev.toAddress.slice(0, 8)}…{ev.toAddress.slice(-6)}</code></td>
                      <td>{ev.note || '金额未命中待付订单'}</td>
                      <td className="adm-muted-cell">{ev.observedAt.slice(0, 19).replace('T', ' ')}</td>
                      <td>
                        <AdmActionMenu
                          items={[
                            {
                              label: '人工补单入账',
                              onClick: () => {
                                setReconcileEvent(ev);
                                setReconcileAccountId('');
                              },
                            },
                            {
                              label: '忽略此笔工单',
                              danger: true,
                              onClick: () =>
                                void act(async () => {
                                  await adminFetch(`/api/admin/billing/events/${encodeURIComponent(ev.id)}/ignore`, {
                                    method: 'POST',
                                  });
                                  setMsg('✓ 已标记忽略该笔链上记录');
                                }),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <AdmPagination
            page={page}
            pageSize={pageSize}
            total={activeRowsCount}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* Modal 1: Rate & Scanner Settings */}
      <AdmConfigModal
        open={settingsModalOpen}
        title="⚙ TRC20 汇率与链上扫账配置"
        subtitle="调整 USDT 兑换星券汇率、首充双倍开关与波场节点参数"
        onClose={() => setSettingsModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setSettingsModalOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  await adminFetch('/api/admin/billing/settings', {
                    method: 'POST',
                    body: JSON.stringify({
                      usdtToVouchersRate: Number(rateDraft),
                      tronGridApiKey: apiKeyDraft.trim() || undefined,
                      requireSolidityConfirm: solidityDraft,
                      firstTopUpDoubleEnabled: firstDoubleDraft,
                    }),
                  });
                  setMsg('✓ 收银汇率与扫链配置已保存并生效');
                  setSettingsModalOpen(false);
                })
              }
            >
              保存配置
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <label>
            1 USDT 兑换星券数
            <input type="number" min={1} value={rateDraft} onChange={(e) => setRateDraft(e.target.value)} />
          </label>
          <label>
            TronGrid API Key（可选，留空使用公共节点）
            <input
              type="text"
              placeholder="输入 TronGrid Key 提升扫链限频"
              value={apiKeyDraft}
              onChange={(e) => setApiKeyDraft(e.target.value)}
            />
          </label>
          <label className="adm-check-row">
            <input type="checkbox" checked={solidityDraft} onChange={(e) => setSolidityDraft(e.target.checked)} />
            <span>启用 Solidity 固化块二次确认（防回滚）</span>
          </label>
          <label className="adm-check-row">
            <input type="checkbox" checked={firstDoubleDraft} onChange={(e) => setFirstDoubleDraft(e.target.checked)} />
            <span>开启首充双倍星券 + 专属礼赠活动</span>
          </label>
        </div>
      </AdmConfigModal>

      {/* Modal 2: Add Watch-Only Wallet */}
      <AdmConfigModal
        open={walletModalOpen}
        title="🏦 导入波场 TRC20 观察收款钱包"
        subtitle="仅录入公开收款地址（Watch-Only），系统绝不存储私钥"
        onClose={() => setWalletModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setWalletModalOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy || !newAddr.trim()}
              onClick={() =>
                void act(async () => {
                  await adminFetch('/api/admin/billing/wallets', {
                    method: 'POST',
                    body: JSON.stringify({ address: newAddr.trim(), label: newLabel.trim() || 'TRC20 收款钱包' }),
                  });
                  setNewAddr('');
                  setNewLabel('');
                  setMsg('✓ 收款观察地址已导入钱包池');
                  setWalletModalOpen(false);
                })
              }
            >
              确认导入
            </button>
          </>
        }
      >
        <div className="adm-form-stack">
          <label className="adm-full-field">
            波场 TRC20 收款地址（T 开头 34 位）
            <input placeholder="例如：Txxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" value={newAddr} onChange={(e) => setNewAddr(e.target.value)} />
          </label>
          <label className="adm-full-field">
            钱包备注名称
            <input placeholder="例如：主收款钱包 #1" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
          </label>
        </div>
      </AdmConfigModal>

      {/* Modal 3: Manual Reconcile */}
      <AdmConfigModal
        open={Boolean(reconcileEvent)}
        title="🔧 链上转账人工补单入账"
        subtitle={reconcileEvent ? `交易金额：${reconcileEvent.usdtAmount.toFixed(3)} USDT` : ''}
        onClose={() => setReconcileEvent(null)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setReconcileEvent(null)}>
              取消
            </button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy || !reconcileAccountId.trim()}
              onClick={() => {
                if (!reconcileEvent) return;
                void act(async () => {
                  await adminFetch(`/api/admin/billing/events/${encodeURIComponent(reconcileEvent.id)}/reconcile`, {
                    method: 'POST',
                    body: JSON.stringify({ accountId: reconcileAccountId.trim() }),
                  });
                  setMsg('✓ 人工补单完成，星券已发放至目标玩家账户');
                  setReconcileEvent(null);
                });
              }}
            >
              确认补发入账
            </button>
          </>
        }
      >
        <label className="adm-full-field">
          目标玩家账号 ID
          <input
            placeholder="输入玩家 accountId（可在用户管理列表复制）"
            value={reconcileAccountId}
            onChange={(e) => setReconcileAccountId(e.target.value)}
          />
        </label>
      </AdmConfigModal>
    </div>
  );
}

/* ==================== 2. EVENTS / CDK / MAIL / NEWS PANEL ==================== */

export function AdminEventsWelfarePanel() {
  const [subTab, setSubTab] = useState<'cdk' | 'news'>('cdk');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [cdkModalOpen, setCdkModalOpen] = useState(false);
  const [mailModalOpen, setMailModalOpen] = useState(false);
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [newsModalOpen, setNewsModalOpen] = useState(false);

  const [cdkList, setCdkList] = useState<
    Array<{
      code: string;
      label: string;
      rewardVouchers: number;
      rewardShards: number;
      rewardPacks: number;
      rewardGold: number;
      usedCount: number;
      maxUses: number;
      enabled: boolean;
    }>
  >([]);
  const [newsList, setNewsList] = useState<
    Array<{
      id: string;
      title: string;
      category: string;
      summary: string;
      content: string;
      coverUrl?: string;
      pinned?: boolean;
      publishedAt: string;
    }>
  >([]);

  const [cdkForm, setCdkForm] = useState({
    code: '',
    label: '节日庆典福利码',
    rewardVouchers: 60,
    rewardShards: 15,
    rewardPacks: 1,
    rewardGold: 500,
    maxUses: 500,
  });
  const [mailForm, setMailForm] = useState({
    target: 'all',
    title: '🎁 星穹赛季运营福利补给',
    body: '感谢各位弈士支持，特奉上星券、星灵碎片与小小英雄召唤包，请查收附件！',
    rewardVouchers: 50,
    rewardShards: 15,
    rewardPacks: 1,
    rewardLegendSpeciesId: '',
  });
  const [assetForm, setAssetForm] = useState({
    targetId: '',
    vouchersDelta: 0,
    shardsDelta: 0,
    packsDelta: 0,
    vipDaysDelta: 0,
    svipDaysDelta: 0,
    reason: '运营人工调账',
  });
  const [newsForm, setNewsForm] = useState({
    title: '',
    category: '公告',
    summary: '',
    content: '',
    coverUrl: '/assets/images/official-hero.jpg',
    pinned: false,
  });

  const loadConfig = useCallback(async () => {
    try {
      const [cfg, newsRes] = await Promise.all([
        adminFetch<{ cdkCodes?: typeof cdkList }>('/api/liveops/config'),
        adminFetch<{ articles?: typeof newsList }>('/api/admin/news'),
      ]);
      if (Array.isArray(cfg.cdkCodes)) setCdkList(cfg.cdkCodes);
      if (Array.isArray(newsRes.articles)) setNewsList(newsRes.articles);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const filteredCdks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cdkList;
    return cdkList.filter((c) => c.code.toLowerCase().includes(q) || c.label.toLowerCase().includes(q));
  }, [cdkList, search]);

  const filteredNews = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return newsList;
    return newsList.filter((n) => n.title.toLowerCase().includes(q) || n.category.toLowerCase().includes(q));
  }, [newsList, search]);

  const totalRows = subTab === 'cdk' ? filteredCdks.length : filteredNews.length;
  const pagedCdks = filteredCdks.slice((page - 1) * pageSize, page * pageSize);
  const pagedNews = filteredNews.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="adm-section-stack">
      {msg && <div className="adm-info-banner">{msg}</div>}

      {/* Sub-Tabs + Action Toolbar */}
      <div className="adm-subtab-bar">
        <div className="adm-subtabs">
          <button
            type="button"
            className={subTab === 'cdk' ? 'active' : ''}
            onClick={() => {
              setSubTab('cdk');
              setPage(1);
            }}
          >
            🎁 活动兑换码 CDK ({cdkList.length})
          </button>
          <button
            type="button"
            className={subTab === 'news' ? 'active' : ''}
            onClick={() => {
              setSubTab('news');
              setPage(1);
            }}
          >
            📰 新闻资讯中心 ({newsList.length})
          </button>
        </div>

        <div className="adm-toolbar-actions">
          <input
            className="adm-search-input"
            placeholder={subTab === 'cdk' ? '搜索兑换码 / 活动名称…' : '搜索新闻标题 / 分类…'}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <button type="button" className="adm-btn-secondary" onClick={() => setMailModalOpen(true)}>
            ✉ 发送福利邮件
          </button>
          <button type="button" className="adm-btn-secondary" onClick={() => setAssetModalOpen(true)}>
            💎 玩家资产调账
          </button>
          {subTab === 'cdk' ? (
            <button type="button" className="adm-btn-primary" onClick={() => setCdkModalOpen(true)}>
              + 创建 CDK
            </button>
          ) : (
            <button type="button" className="adm-btn-primary" onClick={() => setNewsModalOpen(true)}>
              + 发布新闻公告
            </button>
          )}
        </div>
      </div>

      {/* Sub-Tab 1: CDK List */}
      {subTab === 'cdk' && (
        <div className="adm-card adm-table-card">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>兑换码</th>
                  <th>活动名称</th>
                  <th>奖励内容</th>
                  <th>已领 / 限量</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedCdks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="adm-empty-cell">
                      暂无兑换码，请点击右上角「+ 创建 CDK」新建活动礼包码
                    </td>
                  </tr>
                ) : (
                  pagedCdks.map((c) => (
                    <tr key={c.code}>
                      <td><code>{c.code}</code></td>
                      <td><strong>{c.label}</strong></td>
                      <td>
                        {c.rewardVouchers}星券 · {c.rewardShards}碎片 · {c.rewardPacks}盲盒 · {c.rewardGold}星币
                      </td>
                      <td>{c.usedCount} / {c.maxUses}</td>
                      <td>
                        <span className={`adm-status-pill ${c.enabled ? 'st-paid' : 'st-disabled'}`}>
                          {c.enabled ? '启用中' : '已停用'}
                        </span>
                      </td>
                      <td>
                        <AdmActionMenu
                          items={[
                            {
                              label: '复制兑换码',
                              onClick: () => {
                                void navigator.clipboard?.writeText(c.code);
                                setMsg(`✓ 已复制兑换码：${c.code}`);
                              },
                            },
                            {
                              label: c.enabled ? '停用兑换码' : '重新启用',
                              danger: c.enabled,
                              onClick: async () => {
                                await adminFetch(`/api/admin/cdk/${encodeURIComponent(c.code)}/toggle`, {
                                  method: 'POST',
                                  body: JSON.stringify({ enabled: !c.enabled }),
                                });
                                setMsg(`✓ 兑换码 ${c.code} 已${c.enabled ? '停用' : '启用'}`);
                                await loadConfig();
                              },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <AdmPagination
            page={page}
            pageSize={pageSize}
            total={totalRows}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* Sub-Tab 2: News List */}
      {subTab === 'news' && (
        <div className="adm-card adm-table-card">
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>分类</th>
                  <th>文章标题</th>
                  <th>置顶</th>
                  <th>发布时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedNews.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="adm-empty-cell">
                      暂无已发布的新闻文章，请点击右上角「+ 发布新闻公告」
                    </td>
                  </tr>
                ) : (
                  pagedNews.map((n) => (
                    <tr key={n.id}>
                      <td><span className="adm-status-pill st-cyan">{n.category}</span></td>
                      <td><strong>{n.title}</strong></td>
                      <td>{n.pinned ? '📌 置顶' : '—'}</td>
                      <td className="adm-muted-cell">{n.publishedAt.slice(0, 16).replace('T', ' ')}</td>
                      <td>
                        <AdmActionMenu
                          items={[
                            {
                              label: '删除文章',
                              danger: true,
                              onClick: async () => {
                                if (!window.confirm(`确定删除文章「${n.title}」？`)) return;
                                await adminFetch(`/api/admin/news/${encodeURIComponent(n.id)}`, { method: 'DELETE' });
                                setMsg(`✓ 已删除文章「${n.title}」`);
                                await loadConfig();
                              },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <AdmPagination
            page={page}
            pageSize={pageSize}
            total={totalRows}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}

      {/* Modal: Create CDK */}
      <AdmConfigModal
        open={cdkModalOpen}
        title="🎁 创建活动兑换码 (CDK)"
        subtitle="支持自定义兑换码或留空自动生成，配置奖励与限量次数"
        onClose={() => setCdkModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setCdkModalOpen(false)}>取消</button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await adminFetch<{ cdk: { code: string } }>('/api/admin/cdk', {
                    method: 'POST',
                    body: JSON.stringify(cdkForm),
                  });
                  setMsg(`✓ 已创建兑换码：${res.cdk.code}`);
                  setCdkForm((p) => ({ ...p, code: '' }));
                  setCdkModalOpen(false);
                  await loadConfig();
                } catch (err) {
                  setMsg(`⚠️ ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              确认创建
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <label>
            自定义兑换码（留空自动生成）
            <input placeholder="例如：STAR2026" value={cdkForm.code} onChange={(e) => setCdkForm((p) => ({ ...p, code: e.target.value }))} />
          </label>
          <label>
            活动备注名称
            <input value={cdkForm.label} onChange={(e) => setCdkForm((p) => ({ ...p, label: e.target.value }))} />
          </label>
          <label>
            奖励星券
            <input type="number" value={cdkForm.rewardVouchers} onChange={(e) => setCdkForm((p) => ({ ...p, rewardVouchers: Number(e.target.value) }))} />
          </label>
          <label>
            奖励星灵碎片
            <input type="number" value={cdkForm.rewardShards} onChange={(e) => setCdkForm((p) => ({ ...p, rewardShards: Number(e.target.value) }))} />
          </label>
          <label>
            奖励召唤盲盒数
            <input type="number" value={cdkForm.rewardPacks} onChange={(e) => setCdkForm((p) => ({ ...p, rewardPacks: Number(e.target.value) }))} />
          </label>
          <label>
            限量可兑换次数
            <input type="number" value={cdkForm.maxUses} onChange={(e) => setCdkForm((p) => ({ ...p, maxUses: Number(e.target.value) }))} />
          </label>
        </div>
      </AdmConfigModal>

      {/* Modal: Send Enhanced Mail */}
      <AdmConfigModal
        open={mailModalOpen}
        title="✉ 发送全服 / 定向福利邮件"
        subtitle="支持附带星券、星灵碎片、召唤盲盒或指定小小英雄"
        onClose={() => setMailModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setMailModalOpen(false)}>取消</button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await adminFetch<{ recipientCount: number }>('/api/admin/mail/enhanced', {
                    method: 'POST',
                    body: JSON.stringify(mailForm),
                  });
                  setMsg(`✓ 福利邮件已成功送达 ${res.recipientCount} 名玩家邮箱`);
                  setMailModalOpen(false);
                } catch (err) {
                  setMsg(`⚠️ ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              立即发送
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <label>
            收件对象（all 为全服，或填用户名/ID）
            <input value={mailForm.target} onChange={(e) => setMailForm((p) => ({ ...p, target: e.target.value }))} />
          </label>
          <label>
            邮件标题
            <input value={mailForm.title} onChange={(e) => setMailForm((p) => ({ ...p, title: e.target.value }))} />
          </label>
          <label>
            附带星券
            <input type="number" value={mailForm.rewardVouchers} onChange={(e) => setMailForm((p) => ({ ...p, rewardVouchers: Number(e.target.value) }))} />
          </label>
          <label>
            附带星灵碎片
            <input type="number" value={mailForm.rewardShards} onChange={(e) => setMailForm((p) => ({ ...p, rewardShards: Number(e.target.value) }))} />
          </label>
          <label>
            附带召唤盲盒
            <input type="number" value={mailForm.rewardPacks} onChange={(e) => setMailForm((p) => ({ ...p, rewardPacks: Number(e.target.value) }))} />
          </label>
          <label>
            附带小小英雄（可选）
            <select value={mailForm.rewardLegendSpeciesId} onChange={(e) => setMailForm((p) => ({ ...p, rewardLegendSpeciesId: e.target.value }))}>
              <option value="">不附带</option>
              {LITTLE_LEGENDS.map((l) => (
                <option key={l.id} value={l.id}>{l.name} ({l.rarity})</option>
              ))}
            </select>
          </label>
        </div>
        <label className="adm-full-field" style={{ marginTop: 12 }}>
          邮件正文内容
          <textarea rows={3} value={mailForm.body} onChange={(e) => setMailForm((p) => ({ ...p, body: e.target.value }))} />
        </label>
      </AdmConfigModal>

      {/* Modal: Player Asset Adjustment */}
      <AdmConfigModal
        open={assetModalOpen}
        title="💎 指定玩家资产与月卡调账"
        subtitle="所有增减操作均自动写入安全审计日志留痕"
        onClose={() => setAssetModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setAssetModalOpen(false)}>取消</button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy || !assetForm.targetId.trim()}
              onClick={async () => {
                setBusy(true);
                try {
                  await adminFetch(`/api/admin/users/${encodeURIComponent(assetForm.targetId.trim())}/assets`, {
                    method: 'POST',
                    body: JSON.stringify(assetForm),
                  });
                  setMsg(`✓ 已为账号 ${assetForm.targetId} 完成资产调账`);
                  setAssetModalOpen(false);
                } catch (err) {
                  setMsg(`⚠️ ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              确认执行调账
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <label>
            目标账号 ID
            <input placeholder="输入玩家 accountId" value={assetForm.targetId} onChange={(e) => setAssetForm((p) => ({ ...p, targetId: e.target.value }))} />
          </label>
          <label>
            操作原因备注
            <input value={assetForm.reason} onChange={(e) => setAssetForm((p) => ({ ...p, reason: e.target.value }))} />
          </label>
          <label>
            星券增减（可为负）
            <input type="number" value={assetForm.vouchersDelta} onChange={(e) => setAssetForm((p) => ({ ...p, vouchersDelta: Number(e.target.value) }))} />
          </label>
          <label>
            星灵碎片增减
            <input type="number" value={assetForm.shardsDelta} onChange={(e) => setAssetForm((p) => ({ ...p, shardsDelta: Number(e.target.value) }))} />
          </label>
          <label>
            召唤盲盒增减
            <input type="number" value={assetForm.packsDelta} onChange={(e) => setAssetForm((p) => ({ ...p, packsDelta: Number(e.target.value) }))} />
          </label>
          <label>
            赠送 VIP 天数
            <input type="number" value={assetForm.vipDaysDelta} onChange={(e) => setAssetForm((p) => ({ ...p, vipDaysDelta: Number(e.target.value) }))} />
          </label>
          <label>
            赠送 SVIP 天数
            <input type="number" value={assetForm.svipDaysDelta} onChange={(e) => setAssetForm((p) => ({ ...p, svipDaysDelta: Number(e.target.value) }))} />
          </label>
        </div>
      </AdmConfigModal>

      {/* Modal: Publish News */}
      <AdmConfigModal
        open={newsModalOpen}
        title="📰 发布游戏新闻与版本公告"
        subtitle="发布后实时同步至游戏内新闻资讯中心与官方网站"
        onClose={() => setNewsModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setNewsModalOpen(false)}>取消</button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy || !newsForm.title.trim() || !newsForm.content.trim()}
              onClick={async () => {
                setBusy(true);
                try {
                  await adminFetch('/api/admin/news', {
                    method: 'POST',
                    body: JSON.stringify(newsForm),
                  });
                  setNewsForm({
                    title: '',
                    category: '公告',
                    summary: '',
                    content: '',
                    coverUrl: '/assets/images/official-hero.jpg',
                    pinned: false,
                  });
                  setMsg('✓ 新闻文章已发布并同步上线');
                  setNewsModalOpen(false);
                  await loadConfig();
                } catch (err) {
                  setMsg(`⚠️ ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              立即发布
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <label>
            文章标题
            <input placeholder="输入新闻或版本公告标题" value={newsForm.title} onChange={(e) => setNewsForm((p) => ({ ...p, title: e.target.value }))} />
          </label>
          <label>
            分类标签
            <select value={newsForm.category} onChange={(e) => setNewsForm((p) => ({ ...p, category: e.target.value }))}>
              <option value="公告">公告</option>
              <option value="版本">版本</option>
              <option value="活动">活动</option>
              <option value="攻略">攻略</option>
            </select>
          </label>
          <label>
            封面图 URL
            <input value={newsForm.coverUrl} onChange={(e) => setNewsForm((p) => ({ ...p, coverUrl: e.target.value }))} />
          </label>
          <label className="adm-check-row" style={{ alignSelf: 'end', paddingBottom: 8 }}>
            <input type="checkbox" checked={newsForm.pinned} onChange={(e) => setNewsForm((p) => ({ ...p, pinned: e.target.checked }))} />
            <span>置顶展示在资讯中心顶部</span>
          </label>
        </div>
        <label className="adm-full-field" style={{ marginTop: 12 }}>
          正文内容（支持换行排版）
          <textarea rows={5} placeholder="输入完整公告正文…" value={newsForm.content} onChange={(e) => setNewsForm((p) => ({ ...p, content: e.target.value }))} />
        </label>
      </AdmConfigModal>
    </div>
  );
}

/* ==================== 3. MECHANICS & SEASON MANAGEMENT PANEL ==================== */

export function AdminMechanicsSeasonPanel() {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [gachaModalOpen, setGachaModalOpen] = useState(false);
  const [seasonModalOpen, setSeasonModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [gacha, setGacha] = useState({
    fullLegendRate: 0.35,
    smallPityPacks: 5,
    epicPityPacks: 15,
    legendaryPityPacks: 50,
    rarityWeights: { common: 48, uncommon: 28, rare: 15, epic: 7.2, legendary: 1.8 },
  });
  const [newbiePacks, setNewbiePacks] = useState(3);
  const [seasonTitle, setSeasonTitle] = useState('');
  const [nextSeasonTitle, setNextSeasonTitle] = useState('S2 · 星穹耀世新赛季');
  const [nextPatchVersion, setNextPatchVersion] = useState('v2.1.0');
  const [seasonHistory, setSeasonHistory] = useState<
    Array<{ id: string; seasonTitle: string; endedAt: string; totalPlayers: number }>
  >([]);

  const load = useCallback(async () => {
    try {
      const cfg = await adminFetch<{
        seasonTitle?: string;
        newbieFreePacks?: number;
        gachaConfig?: typeof gacha;
        seasonHistory?: typeof seasonHistory;
      }>('/api/liveops/config');
      if (cfg.gachaConfig) setGacha(cfg.gachaConfig);
      if (typeof cfg.newbieFreePacks === 'number') setNewbiePacks(cfg.newbieFreePacks);
      if (cfg.seasonTitle) setSeasonTitle(cfg.seasonTitle);
      if (Array.isArray(cfg.seasonHistory)) setSeasonHistory(cfg.seasonHistory);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pagedHistory = seasonHistory.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="adm-section-stack">
      {msg && <div className="adm-info-banner">{msg}</div>}

      {/* Current Mechanics & Season KPI Overview */}
      <div className="adm-kpi-grid">
        <div className="adm-kpi-card">
          <span className="adm-kpi-label">单包整卡概率</span>
          <strong className="adm-kpi-val is-gold">{Math.round(gacha.fullLegendRate * 100)}%</strong>
          <span className="adm-kpi-sub">其余格位产出星灵碎片</span>
        </div>
        <div className="adm-kpi-card">
          <span className="adm-kpi-label">三重保底阈值</span>
          <strong className="adm-kpi-val is-cyan">
            {gacha.smallPityPacks} / {gacha.epicPityPacks} / {gacha.legendaryPityPacks}
          </strong>
          <span className="adm-kpi-sub">整卡小保底 · 史诗保底 · 传说大保底</span>
        </div>
        <div className="adm-kpi-card">
          <span className="adm-kpi-label">新号默认赠包</span>
          <strong className="adm-kpi-val is-green">{newbiePacks} 包</strong>
          <span className="adm-kpi-sub">新注册账号初始盲盒数量</span>
        </div>
        <div className="adm-kpi-card">
          <span className="adm-kpi-label">当前运行赛季</span>
          <strong className="adm-kpi-val" style={{ fontSize: 16 }}>{seasonTitle || 'S1 · 星穹弈境'}</strong>
          <span className="adm-kpi-sub">已归档历史赛季：{seasonHistory.length} 届</span>
        </div>
      </div>

      {/* Action Bar */}
      <div className="adm-subtab-bar">
        <div className="adm-subtabs">
          <button type="button" className="active">🏆 历史赛季归档记录 ({seasonHistory.length})</button>
        </div>
        <div className="adm-toolbar-actions">
          <button type="button" className="adm-btn-secondary" onClick={() => setGachaModalOpen(true)}>
            ⚙ 调整抽卡与保底参数
          </button>
          <button type="button" className="adm-btn-danger" onClick={() => setSeasonModalOpen(true)}>
            🚀 归档并开启新赛季
          </button>
        </div>
      </div>

      {/* Season History Table */}
      <div className="adm-card adm-table-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>归档编号</th>
                <th>赛季名称</th>
                <th>结算归档时间</th>
                <th>参与结算玩家数</th>
              </tr>
            </thead>
            <tbody>
              {pagedHistory.length === 0 ? (
                <tr>
                  <td colSpan={4} className="adm-empty-cell">
                    当前为首个运行赛季，尚无历史归档记录
                  </td>
                </tr>
              ) : (
                pagedHistory.map((s) => (
                  <tr key={s.id}>
                    <td><code>{s.id}</code></td>
                    <td><strong>{s.seasonTitle}</strong></td>
                    <td className="adm-muted-cell">{s.endedAt.slice(0, 19).replace('T', ' ')}</td>
                    <td>{s.totalPlayers} 人</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdmPagination
          page={page}
          pageSize={pageSize}
          total={seasonHistory.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Modal: Gacha Mechanics Config */}
      <AdmConfigModal
        open={gachaModalOpen}
        title="🎲 抽卡概率、保底阈值与新号福利热调"
        subtitle="修改后立即生效，无需重启服务器"
        onClose={() => setGachaModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setGachaModalOpen(false)}>取消</button>
            <button
              type="button"
              className="adm-btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await adminFetch('/api/admin/liveops/config', {
                    method: 'POST',
                    body: JSON.stringify({ gachaConfig: gacha, newbieFreePacks: newbiePacks }),
                  });
                  setMsg('✓ 抽卡机制与保底参数已保存生效');
                  setGachaModalOpen(false);
                } catch (err) {
                  setMsg(`⚠️ ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              保存配置
            </button>
          </>
        }
      >
        <div className="adm-form-grid">
          <label>
            单包整卡掉率 (0.05 ~ 1.0)
            <input
              type="number"
              step="0.01"
              min={0.05}
              max={1}
              value={gacha.fullLegendRate}
              onChange={(e) => setGacha((p) => ({ ...p, fullLegendRate: Number(e.target.value) }))}
            />
          </label>
          <label>
            小保底包数（必出整卡）
            <input
              type="number"
              min={1}
              value={gacha.smallPityPacks}
              onChange={(e) => setGacha((p) => ({ ...p, smallPityPacks: Number(e.target.value) }))}
            />
          </label>
          <label>
            史诗保底包数
            <input
              type="number"
              min={1}
              value={gacha.epicPityPacks}
              onChange={(e) => setGacha((p) => ({ ...p, epicPityPacks: Number(e.target.value) }))}
            />
          </label>
          <label>
            传说大保底包数
            <input
              type="number"
              min={1}
              value={gacha.legendaryPityPacks}
              onChange={(e) => setGacha((p) => ({ ...p, legendaryPityPacks: Number(e.target.value) }))}
            />
          </label>
          <label>
            新账号默认赠召唤包数
            <input type="number" min={0} value={newbiePacks} onChange={(e) => setNewbiePacks(Number(e.target.value))} />
          </label>
        </div>
      </AdmConfigModal>

      {/* Modal: Season Reset */}
      <AdmConfigModal
        open={seasonModalOpen}
        title="🏆 结算当前赛季并开启新赛季"
        subtitle="将自动归档本赛季排行榜、按最高段位邮件发奖并执行排位软重置"
        onClose={() => setSeasonModalOpen(false)}
        footer={
          <>
            <button type="button" className="adm-btn-secondary" onClick={() => setSeasonModalOpen(false)}>取消</button>
            <button
              type="button"
              className="adm-btn-danger"
              disabled={busy || !nextSeasonTitle.trim()}
              onClick={async () => {
                if (!window.confirm(`确认结束【${seasonTitle}】并开启【${nextSeasonTitle}】？此操作将执行全服排位结算与软重置！`)) {
                  return;
                }
                setBusy(true);
                try {
                  const res = await adminFetch<{ summary: { totalPlayers: number } }>('/api/admin/season/reset', {
                    method: 'POST',
                    body: JSON.stringify({ nextSeasonTitle, nextPatchVersion }),
                  });
                  setMsg(`🏆 新赛季【${nextSeasonTitle}】已开启！已为 ${res.summary.totalPlayers} 名玩家完成结算发奖`);
                  setSeasonModalOpen(false);
                  await load();
                } catch (err) {
                  setMsg(`⚠️ ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              确认归档并开启新赛季
            </button>
          </>
        }
      >
        <div className="adm-form-stack">
          <div className="adm-warn-box">
            当前运行赛季：<strong>{seasonTitle}</strong>。开启新赛季不可逆，请确认新赛季名称与版本号无误。
          </div>
          <label className="adm-full-field">
            新赛季名称
            <input value={nextSeasonTitle} onChange={(e) => setNextSeasonTitle(e.target.value)} />
          </label>
          <label className="adm-full-field">
            新版本号
            <input value={nextPatchVersion} onChange={(e) => setNextPatchVersion(e.target.value)} />
          </label>
        </div>
      </AdmConfigModal>
    </div>
  );
}
