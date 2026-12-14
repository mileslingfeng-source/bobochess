import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { RECHARGE_TIERS } from '../src/shared/data/liveOpsCatalog';

/**
 * Production-grade Watch-Only TRC20 USDT Billing & Auto-Crediting Store.
 * Modeled after proven fintech principles from autoiphone:
 *  - Watch-only addresses ONLY (zero private keys / seeds ever stored).
 *  - Strict official Tether TRC20 contract validation (TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t, 6 decimals).
 *  - Multi-wallet pool rotation + 3-decimal unique USDT amount suffix (0.001..0.999) in integer token units.
 *  - Dual-source confirmation (TronGrid TRC20 discovery + Tron Solidity solidified receipt check).
 *  - Idempotent chain event ledger keyed by (txId, eventIndex) — impossible to double-credit.
 *  - Unmatched / amount-mismatch inbound transfers captured for 1-click Admin manual reconciliation.
 */

export const USDT_TRC20_CONTRACT_BASE58 = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
export const USDT_DECIMALS = 6;
export const USDT_UNIT_SCALE = 1_000_000; // 1 USDT = 1,000,000 token units
export const ORDER_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes
export const ORDER_TIME_SKEW_MS = 2 * 60 * 1000; // 2 min clock skew tolerance

const B58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const BILLING_FILE = path.join(DATA_DIR, 'billing.json');

function atomicWriteJson(filePath: string, data: unknown): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Validate a TRON Base58Check address (T..., 34 chars, valid double-SHA256 checksum).
 */
export function isValidTronAddress(address: string): boolean {
  const s = String(address || '').trim();
  if (!s.startsWith('T') || s.length !== 34) return false;
  let num = 0n;
  for (const ch of s) {
    const idx = B58_ALPHABET.indexOf(ch);
    if (idx < 0) return false;
    num = num * 58n + BigInt(idx);
  }
  const hex = num.toString(16).padStart(50, '0');
  if (hex.length !== 50) return false;
  const raw = Buffer.from(hex, 'hex');
  const body = raw.subarray(0, 21);
  const checksum = raw.subarray(21, 25);
  if (body[0] !== 0x41) return false;
  const h1 = crypto.createHash('sha256').update(body).digest();
  const h2 = crypto.createHash('sha256').update(h1).digest();
  return h2.subarray(0, 4).equals(checksum);
}

export interface WalletPoolEntry {
  id: string;
  address: string; // Base58 T...
  label: string;
  enabled: boolean;
  totalReceivedUsdt: number;
  totalOrdersMatched: number;
  lastScannedAt?: string;
  createdAt: string;
}

export type RechargeOrderStatus = 'pending' | 'paid' | 'expired' | 'cancelled';

export interface RechargeOrderRecord {
  id: string;
  accountId: string;
  playerName: string;
  tierId: string;
  walletId: string;
  walletAddress: string;
  baseUsdt: number;
  suffixMilli: number; // 1..999 (0.001..0.999)
  exactUsdt: number;   // baseUsdt + suffixMilli / 1000
  exactTokenUnits: number; // integer units (exactUsdt * 1_000_000)
  rateSnapshot: number; // 1 USDT = N 星券
  expectedVouchers: number;
  bonusVouchers: number;
  status: RechargeOrderStatus;
  txId?: string;
  creditedVouchers?: number;
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
}

export interface ChainDepositEventRecord {
  id: string; // `trc20:${txId}:${eventIndex}`
  txId: string;
  eventIndex: number;
  fromAddress: string;
  toAddress: string;
  tokenUnits: number;
  usdtAmount: number;
  blockTimestampMs: number;
  solidified: boolean;
  receiptSuccess: boolean;
  state: 'credited' | 'unmatched' | 'ignored';
  matchedOrderId?: string;
  creditedAccountId?: string;
  note?: string;
  observedAt: string;
}

export interface BillingSettings {
  tronGridApiKey: string;
  tronGridBaseUrl: string;
  requireSolidityConfirm: boolean;
  scanIntervalSec: number;
}

interface PersistedBillingData {
  settings: BillingSettings;
  wallets: WalletPoolEntry[];
  orders: RechargeOrderRecord[];
  events: ChainDepositEventRecord[];
  lastScanAt?: string;
  lastScanError?: string;
  rrIndex: number;
}

export interface CreditCallbackResult {
  totalVouchersCredited: number;
  firstTopUpTriggered: boolean;
}

export type OnOrderCreditedCallback = (params: {
  accountId: string;
  usdtAmount: number;
  baseVouchers: number;
  bonusVouchers: number;
  orderId: string;
  txId: string;
}) => CreditCallbackResult;

export class BillingStore {
  private settings: BillingSettings = {
    tronGridApiKey: process.env.TRONGRID_API_KEY || '',
    tronGridBaseUrl: process.env.TRONGRID_BASE_URL || 'https://api.trongrid.io',
    requireSolidityConfirm: true,
    scanIntervalSec: 15,
  };
  private wallets: WalletPoolEntry[] = [];
  private orders: RechargeOrderRecord[] = [];
  private events: ChainDepositEventRecord[] = [];
  private lastScanAt?: string;
  private lastScanError?: string;
  private rrIndex = 0;
  private scanBusy = false;
  private scanTimer: ReturnType<typeof setInterval> | null = null;
  private persistPath: string | null;

  constructor(persistPath: string | null = BILLING_FILE) {
    this.persistPath = persistPath;
    this.load();
  }

  private load(): void {
    if (!this.persistPath) return;
    try {
      if (fs.existsSync(this.persistPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as Partial<PersistedBillingData>;
        if (parsed.settings) this.settings = { ...this.settings, ...parsed.settings };
        if (Array.isArray(parsed.wallets)) this.wallets = parsed.wallets;
        if (Array.isArray(parsed.orders)) this.orders = parsed.orders;
        if (Array.isArray(parsed.events)) this.events = parsed.events;
        this.lastScanAt = parsed.lastScanAt;
        this.lastScanError = parsed.lastScanError;
        this.rrIndex = Number(parsed.rrIndex) || 0;
      }
    } catch {
      // start fresh on corrupt file
    }
  }

  private save(): void {
    if (!this.persistPath) return;
    try {
      const payload: PersistedBillingData = {
        settings: this.settings,
        wallets: this.wallets,
        orders: this.orders.slice(0, 1000),
        events: this.events.slice(0, 1500),
        lastScanAt: this.lastScanAt,
        lastScanError: this.lastScanError,
        rrIndex: this.rrIndex,
      };
      atomicWriteJson(this.persistPath, payload);
    } catch {
      // ignore disk errors
    }
  }

  // ==================== Settings & Wallet Pool Management ====================

  public getSettings(maskApiKey = true): BillingSettings {
    return {
      ...this.settings,
      tronGridApiKey:
        maskApiKey && this.settings.tronGridApiKey
          ? `${this.settings.tronGridApiKey.slice(0, 6)}***${this.settings.tronGridApiKey.slice(-4)}`
          : this.settings.tronGridApiKey,
    };
  }

  public updateSettings(patch: Partial<BillingSettings>): BillingSettings {
    if (patch.tronGridApiKey !== undefined && !patch.tronGridApiKey.includes('***')) {
      this.settings.tronGridApiKey = String(patch.tronGridApiKey).trim();
    }
    if (patch.tronGridBaseUrl !== undefined && patch.tronGridBaseUrl.trim()) {
      this.settings.tronGridBaseUrl = String(patch.tronGridBaseUrl).trim().replace(/\/+$/, '');
    }
    if (patch.requireSolidityConfirm !== undefined) {
      this.settings.requireSolidityConfirm = Boolean(patch.requireSolidityConfirm);
    }
    if (typeof patch.scanIntervalSec === 'number' && Number.isFinite(patch.scanIntervalSec)) {
      this.settings.scanIntervalSec = Math.max(8, Math.min(120, Math.round(patch.scanIntervalSec)));
    }
    this.save();
    return this.getSettings(true);
  }

  public listWallets(): WalletPoolEntry[] {
    return this.wallets;
  }

  public addWallet(address: string, label = ''): WalletPoolEntry {
    const clean = String(address || '').trim();
    if (!isValidTronAddress(clean)) {
      throw new Error('无效的波场 TRC20 地址（必须是以 T 开头的 34 位合法 Base58Check 地址）');
    }
    if (this.wallets.some((w) => w.address === clean)) {
      throw new Error('该收款地址已在钱包池中');
    }
    const entry: WalletPoolEntry = {
      id: `w_${crypto.randomUUID().slice(0, 8)}`,
      address: clean,
      label: String(label || `收款钱包 #${this.wallets.length + 1}`).trim().slice(0, 40),
      enabled: true,
      totalReceivedUsdt: 0,
      totalOrdersMatched: 0,
      createdAt: new Date().toISOString(),
    };
    this.wallets.push(entry);
    this.save();
    return entry;
  }

  public toggleWallet(walletId: string, enabled: boolean): WalletPoolEntry {
    const w = this.wallets.find((x) => x.id === walletId);
    if (!w) throw new Error('钱包地址不存在');
    w.enabled = enabled;
    this.save();
    return w;
  }

  public removeWallet(walletId: string): void {
    const idx = this.wallets.findIndex((x) => x.id === walletId);
    if (idx < 0) throw new Error('钱包地址不存在');
    const hasPending = this.orders.some((o) => o.walletId === walletId && o.status === 'pending');
    if (hasPending) throw new Error('该地址当前存在待支付订单，请先停用并等待订单过期后再移除');
    this.wallets.splice(idx, 1);
    this.save();
  }

  // ==================== Order Creation (Multi-Wallet + 3-Decimal Unique Suffix) ====================

  public expireStaleOrders(nowMs = Date.now()): number {
    let changed = 0;
    for (const o of this.orders) {
      if (o.status === 'pending' && Date.parse(o.expiresAt) <= nowMs) {
        o.status = 'expired';
        changed += 1;
      }
    }
    if (changed > 0) this.save();
    return changed;
  }

  public createOrder(params: {
    accountId: string;
    playerName: string;
    tierId?: string;
    customUsdt?: number;
    usdtToVouchersRate: number;
  }): RechargeOrderRecord {
    this.expireStaleOrders();

    const activeWallets = this.wallets.filter((w) => w.enabled);
    if (activeWallets.length === 0) {
      throw new Error('暂未配置可用的 TRC20 收款钱包地址，请联系管理员在后台【收银管理】导入收款地址');
    }

    // Cancel any existing open pending order by the same player to avoid hoarding slots
    for (const old of this.orders) {
      if (old.accountId === params.accountId && old.status === 'pending') {
        old.status = 'cancelled';
      }
    }

    const tier = params.tierId ? RECHARGE_TIERS.find((t) => t.id === params.tierId) : undefined;
    const baseUsdt = tier
      ? tier.usdtAmount
      : Math.max(1, Math.min(5000, Math.round(Number(params.customUsdt || 5))));
    const bonusVouchers = tier ? tier.bonusVouchers : 0;

    // Pick wallet via round-robin across enabled pool
    const wallet = activeWallets[this.rrIndex % activeWallets.length];
    this.rrIndex = (this.rrIndex + 1) % 100_000;

    // Allocate unique 3-decimal suffix (0.001..0.999) unused among pending orders on this wallet + baseUsdt
    const usedUnits = new Set(
      this.orders
        .filter((o) => o.status === 'pending' && o.walletAddress === wallet.address)
        .map((o) => o.exactTokenUnits),
    );

    let chosenMilli = -1;
    // Prefer small suffixes 1..199 first (<= 0.199 USDT), then expand to 999 under high concurrency
    for (let m = 1; m <= 999; m++) {
      const candidateUnits = Math.round(baseUsdt * USDT_UNIT_SCALE) + m * 1000;
      if (!usedUnits.has(candidateUnits)) {
        chosenMilli = m;
        break;
      }
    }
    if (chosenMilli < 0) {
      throw new Error('当前通道并发已满，请稍后 1 分钟再试或联系客服');
    }

    const exactTokenUnits = Math.round(baseUsdt * USDT_UNIT_SCALE) + chosenMilli * 1000;
    const exactUsdt = exactTokenUnits / USDT_UNIT_SCALE;
    const expectedVouchers = Math.round(exactUsdt * params.usdtToVouchersRate);
    const now = Date.now();

    const order: RechargeOrderRecord = {
      id: `ORD${now.toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      accountId: params.accountId,
      playerName: params.playerName,
      tierId: tier ? tier.id : `custom_${baseUsdt}`,
      walletId: wallet.id,
      walletAddress: wallet.address,
      baseUsdt,
      suffixMilli: chosenMilli,
      exactUsdt,
      exactTokenUnits,
      rateSnapshot: params.usdtToVouchersRate,
      expectedVouchers,
      bonusVouchers,
      status: 'pending',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ORDER_EXPIRY_MS).toISOString(),
    };

    this.orders.unshift(order);
    this.save();
    return order;
  }

  public getOrderById(orderId: string): RechargeOrderRecord | undefined {
    this.expireStaleOrders();
    return this.orders.find((o) => o.id === orderId);
  }

  public listOrdersForAccount(accountId: string, limit = 20): RechargeOrderRecord[] {
    this.expireStaleOrders();
    return this.orders.filter((o) => o.accountId === accountId).slice(0, limit);
  }

  public listAllOrders(limit = 100): RechargeOrderRecord[] {
    this.expireStaleOrders();
    return this.orders.slice(0, limit);
  }

  public listChainEvents(limit = 100): ChainDepositEventRecord[] {
    return this.events.slice(0, limit);
  }

  public getSummary() {
    this.expireStaleOrders();
    const paidOrders = this.orders.filter((o) => o.status === 'paid');
    const totalUsdt = paidOrders.reduce((s, o) => s + o.exactUsdt, 0);
    const todayPrefix = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    const todayUsdt = paidOrders
      .filter((o) => (o.paidAt || '').startsWith(todayPrefix))
      .reduce((s, o) => s + o.exactUsdt, 0);
    return {
      activeWalletCount: this.wallets.filter((w) => w.enabled).length,
      totalWalletCount: this.wallets.length,
      pendingOrdersCount: this.orders.filter((o) => o.status === 'pending').length,
      paidOrdersCount: paidOrders.length,
      unmatchedEventsCount: this.events.filter((e) => e.state === 'unmatched').length,
      totalUsdt: Math.round(totalUsdt * 1000) / 1000,
      todayUsdt: Math.round(todayUsdt * 1000) / 1000,
      lastScanAt: this.lastScanAt,
      lastScanError: this.lastScanError,
    };
  }

  // ==================== Idempotent Chain Event Ingestion ====================

  public ingestChainTransfer(
    transfer: {
      txId: string;
      eventIndex?: number;
      contractAddress: string;
      decimals: number;
      fromAddress: string;
      toAddress: string;
      tokenUnits: number;
      blockTimestampMs: number;
      solidified: boolean;
      receiptSuccess: boolean;
    },
    onCredit: OnOrderCreditedCallback,
  ): { state: 'duplicate' | 'ignored' | 'credited' | 'unmatched'; order?: RechargeOrderRecord } {
    // 1. Strict official USDT TRC20 contract check
    if (transfer.contractAddress !== USDT_TRC20_CONTRACT_BASE58 || transfer.decimals !== USDT_DECIMALS) {
      return { state: 'ignored' };
    }
    if (!transfer.txId || transfer.tokenUnits <= 0) {
      return { state: 'ignored' };
    }
    if (!transfer.receiptSuccess || (this.settings.requireSolidityConfirm && !transfer.solidified)) {
      return { state: 'ignored' };
    }

    const eventIndex = transfer.eventIndex ?? 0;
    const eventKey = `trc20:${transfer.txId}:${eventIndex}`;
    // 2. Idempotency guard: never process the same on-chain event twice
    if (this.events.some((e) => e.id === eventKey)) {
      return { state: 'duplicate' };
    }

    this.expireStaleOrders();
    const usdtAmount = transfer.tokenUnits / USDT_UNIT_SCALE;

    // 3. Match pending order by exact destination wallet + exact 3-decimal token units + valid time window
    const matchedOrder = this.orders.find(
      (o) =>
        o.status === 'pending' &&
        o.walletAddress === transfer.toAddress &&
        o.exactTokenUnits === transfer.tokenUnits &&
        transfer.blockTimestampMs >= Date.parse(o.createdAt) - ORDER_TIME_SKEW_MS,
    );

    if (matchedOrder) {
      const creditRes = onCredit({
        accountId: matchedOrder.accountId,
        usdtAmount,
        baseVouchers: matchedOrder.expectedVouchers,
        bonusVouchers: matchedOrder.bonusVouchers,
        orderId: matchedOrder.id,
        txId: transfer.txId,
      });

      matchedOrder.status = 'paid';
      matchedOrder.txId = transfer.txId;
      matchedOrder.creditedVouchers = creditRes.totalVouchersCredited;
      matchedOrder.paidAt = new Date().toISOString();

      const wallet = this.wallets.find((w) => w.address === transfer.toAddress);
      if (wallet) {
        wallet.totalReceivedUsdt = Math.round((wallet.totalReceivedUsdt + usdtAmount) * 1000) / 1000;
        wallet.totalOrdersMatched += 1;
      }

      this.events.unshift({
        id: eventKey,
        txId: transfer.txId,
        eventIndex,
        fromAddress: transfer.fromAddress,
        toAddress: transfer.toAddress,
        tokenUnits: transfer.tokenUnits,
        usdtAmount,
        blockTimestampMs: transfer.blockTimestampMs,
        solidified: transfer.solidified,
        receiptSuccess: transfer.receiptSuccess,
        state: 'credited',
        matchedOrderId: matchedOrder.id,
        creditedAccountId: matchedOrder.accountId,
        note: `自动匹配订单 ${matchedOrder.id}，入账 +${creditRes.totalVouchersCredited} 星券`,
        observedAt: new Date().toISOString(),
      });
      this.save();
      return { state: 'credited', order: matchedOrder };
    }

    // 4. Unmatched real USDT transfer (e.g. CEX fee deducted or arrived after expiry) -> save for Admin 1-click reconciliation
    if (transfer.tokenUnits >= 100_000) {
      // Ignore sub-0.1 USDT dust
      this.events.unshift({
        id: eventKey,
        txId: transfer.txId,
        eventIndex,
        fromAddress: transfer.fromAddress,
        toAddress: transfer.toAddress,
        tokenUnits: transfer.tokenUnits,
        usdtAmount,
        blockTimestampMs: transfer.blockTimestampMs,
        solidified: transfer.solidified,
        receiptSuccess: transfer.receiptSuccess,
        state: 'unmatched',
        note: '未匹配到待支付订单（可能金额偏差或超时到账），可人工补单入账',
        observedAt: new Date().toISOString(),
      });
      this.save();
      return { state: 'unmatched' };
    }

    return { state: 'ignored' };
  }

  public manualReconcileEvent(
    eventId: string,
    targetAccountId: string,
    usdtToVouchersRate: number,
    onCredit: OnOrderCreditedCallback,
  ): { event: ChainDepositEventRecord; totalVouchersCredited: number } {
    const ev = this.events.find((e) => e.id === eventId);
    if (!ev) throw new Error('链上交易记录不存在');
    if (ev.state === 'credited') throw new Error('该笔交易已经入账过，不可重复入账');
    const baseVouchers = Math.max(1, Math.round(ev.usdtAmount * usdtToVouchersRate));
    const res = onCredit({
      accountId: targetAccountId,
      usdtAmount: ev.usdtAmount,
      baseVouchers,
      bonusVouchers: 0,
      orderId: `MANUAL_${ev.txId.slice(0, 8)}`,
      txId: ev.txId,
    });
    ev.state = 'credited';
    ev.creditedAccountId = targetAccountId;
    ev.note = `管理员人工补单入账 +${res.totalVouchersCredited} 星券`;
    this.save();
    return { event: ev, totalVouchersCredited: res.totalVouchersCredited };
  }

  public ignoreUnmatchedEvent(eventId: string): ChainDepositEventRecord {
    const ev = this.events.find((e) => e.id === eventId);
    if (!ev) throw new Error('链上交易记录不存在');
    if (ev.state === 'credited') throw new Error('已入账交易不可忽略');
    ev.state = 'ignored';
    ev.note = '管理员已标记忽略';
    this.save();
    return ev;
  }

  // ==================== TronGrid + Solidity Background Scanner ====================

  private async confirmTransactionOnSolidity(txId: string): Promise<{ solidified: boolean; receiptSuccess: boolean }> {
    const baseUrl = this.settings.tronGridBaseUrl || 'https://api.trongrid.io';
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (this.settings.tronGridApiKey) headers['TRON-PRO-API-KEY'] = this.settings.tronGridApiKey;
    const resp = await fetch(`${baseUrl}/walletsolidity/gettransactioninfobyid`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ value: txId }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!resp.ok) {
      throw new Error(`Solidity node HTTP ${resp.status}`);
    }
    const info = (await resp.json()) as {
      id?: string;
      blockNumber?: number;
      receipt?: { result?: string };
    };
    if (!info || !info.id || !info.blockNumber) {
      return { solidified: false, receiptSuccess: false };
    }
    const receiptSuccess = info.receipt?.result === 'SUCCESS';
    return { solidified: true, receiptSuccess };
  }

  public async scanOnce(onCredit: OnOrderCreditedCallback): Promise<{
    scannedWallets: number;
    credited: number;
    unmatched: number;
    error?: string;
  }> {
    if (this.scanBusy) return { scannedWallets: 0, credited: 0, unmatched: 0 };
    this.scanBusy = true;
    this.expireStaleOrders();

    let credited = 0;
    let unmatched = 0;
    let scannedWallets = 0;
    const baseUrl = this.settings.tronGridBaseUrl || 'https://api.trongrid.io';
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (this.settings.tronGridApiKey) headers['TRON-PRO-API-KEY'] = this.settings.tronGridApiKey;

    try {
      const watchList = this.wallets.filter((w) => w.enabled);
      const minTs = Date.now() - 2 * 60 * 60 * 1000; // 2-hour sliding lookback window
      for (const wallet of watchList) {
        scannedWallets += 1;
        const url = `${baseUrl}/v1/accounts/${wallet.address}/transactions/trc20?only_to=true&limit=40&min_timestamp=${minTs}&contract_address=${USDT_TRC20_CONTRACT_BASE58}`;
        const resp = await fetch(url, { headers, signal: AbortSignal.timeout(12_000) });
        if (!resp.ok) {
          throw new Error(`TronGrid HTTP ${resp.status} for ${wallet.address.slice(0, 8)}`);
        }
        const body = (await resp.json()) as {
          success?: boolean;
          data?: Array<{
            transaction_id?: string;
            from?: string;
            to?: string;
            value?: string;
            block_timestamp?: number;
            token_info?: { address?: string; decimals?: number };
          }>;
        };
        const rows = Array.isArray(body.data) ? body.data : [];
        for (let idx = 0; idx < rows.length; idx++) {
          const row = rows[idx];
          const txId = String(row.transaction_id || '').trim();
          const tokenUnits = Number.parseInt(String(row.value || '0'), 10);
          if (!txId || !Number.isFinite(tokenUnits) || tokenUnits <= 0) continue;
          const eventKey = `trc20:${txId}:0`;
          if (this.events.some((e) => e.id === eventKey)) continue;

          let solidified = true;
          let receiptSuccess = true;
          if (this.settings.requireSolidityConfirm) {
            const conf = await this.confirmTransactionOnSolidity(txId);
            solidified = conf.solidified;
            receiptSuccess = conf.receiptSuccess;
          }

          const res = this.ingestChainTransfer(
            {
              txId,
              eventIndex: 0,
              contractAddress: String(row.token_info?.address || ''),
              decimals: Number(row.token_info?.decimals ?? 0),
              fromAddress: String(row.from || ''),
              toAddress: String(row.to || ''),
              tokenUnits,
              blockTimestampMs: Number(row.block_timestamp || Date.now()),
              solidified,
              receiptSuccess,
            },
            onCredit,
          );
          if (res.state === 'credited') credited += 1;
          else if (res.state === 'unmatched') unmatched += 1;
        }
        wallet.lastScannedAt = new Date().toISOString();
      }
      this.lastScanAt = new Date().toISOString();
      this.lastScanError = undefined;
      this.save();
      return { scannedWallets, credited, unmatched };
    } catch (err) {
      const msg = (err as Error).message || '链上扫描异常';
      this.lastScanError = msg;
      this.save();
      return { scannedWallets, credited, unmatched, error: msg };
    } finally {
      this.scanBusy = false;
    }
  }

  public startAutoScanner(onCredit: OnOrderCreditedCallback): void {
    if (this.scanTimer) return;
    this.scanTimer = setInterval(() => {
      if (this.wallets.some((w) => w.enabled)) {
        const hasPending = this.orders.some((o) => o.status === 'pending');
        // Always scan when pending orders exist; otherwise quiet 1-in-4 heartbeat
        if (hasPending || Math.random() < 0.25) {
          void this.scanOnce(onCredit);
        }
      }
    }, Math.max(8, this.settings.scanIntervalSec) * 1000);
  }

  public stopAutoScanner(): void {
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
  }
}
